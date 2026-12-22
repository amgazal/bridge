create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  instance_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  scheduled_local timestamp without time zone not null,
  time_zone text not null check (char_length(time_zone) between 1 and 64),
  scheduled_at timestamptz not null,
  notification_consent boolean not null,
  consented_at timestamptz,
  consent_version text,
  revision bigint not null default 1 check (revision > 0),
  status text not null check (status in ('scheduled','delivered','cancelled','failed')),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique(owner_id,id),
  foreign key(owner_id,instance_id)
    references public.workflow_instances(owner_id,id) deferrable initially deferred,
  check (
    (notification_consent and consented_at is not null and consent_version='bridge-reminder-v1')
    or (not notification_consent and consented_at is null and consent_version is null)
  )
);
create index reminders_owner_schedule on public.reminders(owner_id,scheduled_at);
create trigger reminder_immutable before update on public.reminders for each row
  execute function bridge_private.immutable_key('id','owner_id','instance_id');
alter table public.reminders enable row level security;
revoke all on public.reminders from public,anon,authenticated;
grant select on public.reminders to authenticated;
create policy reminder_owner on public.reminders for select to authenticated
  using (owner_id=(select auth.uid()) and (select public.bridge_active()));

-- Phase 3 replaces instance rows on each aggregate write. Check the deferred FK
-- after replacement and prune only attempts that genuinely disappeared.
alter function public.bridge_write(uuid,uuid,jsonb,uuid,boolean) rename to write_snapshot;
alter function public.write_snapshot(uuid,uuid,jsonb,uuid,boolean) set schema bridge_private;
revoke all on function bridge_private.write_snapshot from public,anon,authenticated;
create function public.bridge_write(actor uuid,expected uuid,payload jsonb,
  request_id uuid default null,importing boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
  token:=bridge_private.write_snapshot(actor,expected,payload,request_id,importing);
  delete from public.reminders r where r.owner_id=actor and not exists(
    select from public.workflow_instances w where w.owner_id=actor and w.id=r.instance_id);
  return token;
end $$;
revoke all on function public.bridge_write from public,anon;
grant execute on function public.bridge_write to authenticated;

create table bridge_private.reminder_events (
  event_id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  reminder_id uuid not null,
  revision bigint not null,
  state text not null check (state in (
    'pending','dispatching','submitted','reconciling','cancel_requested',
    'cancelled','delivered','suppressed','failed'
  )),
  attempts integer not null default 0 check (attempts between 0 and 8),
  cancel_attempts integer not null default 0 check (cancel_attempts between 0 and 8),
  next_attempt_at timestamptz not null default clock_timestamp(),
  lease_token uuid,
  lease_until timestamptz,
  delay_seconds integer check (delay_seconds between 0 and 31536000),
  relay_job_id uuid,
  reconcile_at timestamptz,
  last_error_category text check (last_error_category in (
    'transport','timeout','rate_limit','authentication','authorization',
    'validation','protocol','api','conflict','missing','internal','missing_inbox'
  )),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique(reminder_id,revision),
  foreign key(owner_id,reminder_id)
    references public.reminders(owner_id,id) on delete cascade
);
create index reminder_events_ready on bridge_private.reminder_events(state,next_attempt_at);
create index reminder_events_lease on bridge_private.reminder_events(lease_until)
  where lease_until is not null;
alter table bridge_private.reminder_events enable row level security;
revoke all on bridge_private.reminder_events from public,anon,authenticated;

create table bridge_private.relay_inbox (
  event_id uuid primary key,
  body_hash bytea not null check (octet_length(body_hash)=32),
  outcome text not null check (outcome in ('received','deferred','delivered','suppressed')),
  received_at timestamptz not null default clock_timestamp(),
  processed_at timestamptz
);
create index relay_inbox_retention on bridge_private.relay_inbox(received_at);
alter table bridge_private.relay_inbox enable row level security;
revoke all on bridge_private.relay_inbox from public,anon,authenticated;

create table public.reminder_notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique,
  owner_id uuid not null,
  reminder_id uuid not null,
  delivered_at timestamptz not null default clock_timestamp(),
  foreign key(owner_id,reminder_id)
    references public.reminders(owner_id,id) on delete cascade
);
create index reminder_notifications_owner on public.reminder_notifications(owner_id,delivered_at desc);
alter table public.reminder_notifications enable row level security;
revoke all on public.reminder_notifications from public,anon,authenticated;
grant select on public.reminder_notifications to authenticated;
create policy reminder_notification_owner on public.reminder_notifications for select to authenticated
  using (owner_id=(select auth.uid()) and (select public.bridge_active()));

-- Enumerate possible instants so daylight-saving gaps and repeated wall times fail closed.
create function bridge_private.resolve_reminder_time(
  local_time timestamp without time zone,
  zone text
) returns timestamptz language plpgsql set search_path='' as $$
declare
  candidate timestamptz;
  matches integer;
begin
  if local_time is null or zone is null or length(zone) not between 1 and 64
    or date_trunc('minute',local_time)<>local_time
    or not exists(select from pg_catalog.pg_timezone_names where name=zone)
  then raise sqlstate 'PT422' using message='Invalid reminder time'; end if;
  select count(*),min(instant) into matches,candidate
  from generate_series(
    (local_time at time zone 'UTC')-interval '16 hours',
    (local_time at time zone 'UTC')+interval '16 hours',
    interval '1 minute'
  ) as choices(instant)
  where instant at time zone zone=local_time;
  if matches<>1 or candidate<=clock_timestamp()
    then raise sqlstate 'PT422' using message='Reminder time is invalid or ambiguous'; end if;
  return candidate;
end $$;

create function public.bridge_reminder_list(actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  perform bridge_private.authorize(actor);
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'instance_id',r.instance_id,'title',r.title,
    'scheduled_local',r.scheduled_local,'time_zone',r.time_zone,
    'scheduled_at',r.scheduled_at,'notification_consent',r.notification_consent,
    'revision',r.revision,
    'status',case
      when r.status<>'scheduled' then r.status
      when not r.notification_consent then 'notifications_off'
      when n.event_id is not null then 'delivered'
      when e.state in ('failed','cancelled') then 'failed'
      when e.state='cancel_requested' then 'cancelling'
      when e.state in ('dispatching','reconciling') then 'dispatching'
      when e.state='submitted' then 'queued'
      when e.state='suppressed' then 'notifications_off'
      else 'scheduled' end
  ) order by r.scheduled_at desc),'[]'::jsonb)
  into result
  from public.reminders r
  left join bridge_private.reminder_events e
    on e.reminder_id=r.id and e.revision=r.revision
  left join public.reminder_notifications n
    on n.event_id=e.event_id and n.owner_id=actor
  where r.owner_id=actor;
  return result;
end $$;

create function public.bridge_reminder_save(
  actor uuid,
  reminder_id uuid,
  expected_revision bigint,
  instance_id uuid,
  title text,
  local_time timestamp without time zone,
  time_zone text,
  consent boolean
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  prior public.reminders;
  saved public.reminders;
  instant timestamptz;
begin
  perform bridge_private.authorize(actor);
  if title is null or char_length(btrim(title)) not between 1 and 120
    or consent is null or instance_id is null
    or not exists(select from public.workflow_instances w
      where w.owner_id=actor and w.id=instance_id and w.definition_id='cpt')
  then raise sqlstate 'PT422' using message='Invalid reminder'; end if;
  -- Withdrawal must still work after the due instant, even during a delivery retry.
  if reminder_id is not null and not consent then
    select * into prior from public.reminders r where r.id=reminder_id and r.owner_id=actor for update;
    if not found then raise insufficient_privilege; end if;
    instant:=prior.scheduled_at;
    local_time:=prior.scheduled_local;
    time_zone:=prior.time_zone;
  else
    instant:=bridge_private.resolve_reminder_time(local_time,time_zone);
  end if;
  if instant>clock_timestamp()+interval '365 days' then
    raise sqlstate 'PT422' using message='Reminder time is beyond the supported scheduling window';
  end if;
  if reminder_id is null then
    if expected_revision is not null or not consent then
      raise sqlstate 'PT409' using message='Reminder changed'; end if;
    insert into public.reminders(
      owner_id,instance_id,title,scheduled_local,time_zone,scheduled_at,
      notification_consent,consented_at,consent_version,revision,status
    ) values (
      actor,bridge_reminder_save.instance_id,btrim(bridge_reminder_save.title),
      bridge_reminder_save.local_time,bridge_reminder_save.time_zone,instant,
      bridge_reminder_save.consent,case when consent then clock_timestamp() end,
      case when consent then 'bridge-reminder-v1' end,1,'scheduled'
    ) returning * into saved;
  else
    select * into prior from public.reminders r
      where r.id=reminder_id and r.owner_id=actor for update;
    if not found then raise insufficient_privilege; end if;
    if expected_revision is null or prior.revision<>expected_revision then
      raise sqlstate 'PT409' using message='Reminder changed'; end if;
    if prior.instance_id<>bridge_reminder_save.instance_id or prior.status='delivered' then
      raise sqlstate 'PT409' using message='Reminder already delivered'; end if;
    update bridge_private.reminder_events e set
      state=case when e.state in ('dispatching','submitted','reconciling','cancel_requested')
        then 'cancel_requested' else 'suppressed' end,
      next_attempt_at=clock_timestamp(),updated_at=clock_timestamp()
      where e.reminder_id=prior.id and e.revision=prior.revision
        and e.state not in ('cancelled','delivered','suppressed','failed');
    update public.reminders r set
      title=btrim(bridge_reminder_save.title),
      scheduled_local=bridge_reminder_save.local_time,
      time_zone=bridge_reminder_save.time_zone,scheduled_at=instant,
      notification_consent=bridge_reminder_save.consent,
      consented_at=case when bridge_reminder_save.consent then clock_timestamp() end,
      consent_version=case when bridge_reminder_save.consent then 'bridge-reminder-v1' end,
      revision=prior.revision+1,status='scheduled',updated_at=clock_timestamp()
      where r.id=prior.id and r.owner_id=actor returning * into saved;
  end if;
  if consent then
    insert into bridge_private.reminder_events(owner_id,reminder_id,revision,state)
      values(actor,saved.id,saved.revision,'pending');
  end if;
  return jsonb_build_object('id',saved.id,'revision',saved.revision,'status',saved.status);
end $$;

create function public.bridge_reminder_cancel(actor uuid,reminder_id uuid,expected_revision bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare prior public.reminders;
begin
  perform bridge_private.authorize(actor);
  select * into prior from public.reminders r
    where r.id=reminder_id and r.owner_id=actor for update;
  if not found then raise insufficient_privilege; end if;
  if expected_revision is null or prior.revision<>expected_revision then
    raise sqlstate 'PT409' using message='Reminder changed'; end if;
  if prior.status='delivered' or prior.status='cancelled' then return true; end if;
  update bridge_private.reminder_events e set
    state=case when e.state in ('dispatching','submitted','reconciling','cancel_requested')
      then 'cancel_requested' else 'suppressed' end,
    next_attempt_at=clock_timestamp(),updated_at=clock_timestamp()
    where e.reminder_id=prior.id and e.revision=prior.revision
      and e.state not in ('cancelled','delivered','suppressed','failed');
  update public.reminders r set status='cancelled',revision=prior.revision+1,
    notification_consent=false,consented_at=null,consent_version=null,
    updated_at=clock_timestamp() where r.id=prior.id and r.owner_id=actor;
  return true;
end $$;

create function public.bridge_reminder_claim(limit_rows integer default 25,lease_seconds integer default 60)
returns table(event_id uuid,action text,lease_token uuid,delay_seconds integer,relay_job_id uuid,attempts integer)
language plpgsql security definer set search_path='' as $$
begin
  if limit_rows is null or limit_rows not between 1 and 100
    or lease_seconds is null or lease_seconds not between 10 and 300 then
    raise check_violation; end if;
  -- Reclaim interrupted work without exceeding the attempt constraint. Never
  -- submit a new job just to cancel an unacknowledged, revoked submission.
  update bridge_private.reminder_events e set
    state=case when e.state='cancel_requested' then 'suppressed' else 'failed' end,
    lease_token=null,lease_until=null,last_error_category='timeout',updated_at=clock_timestamp()
  where (e.lease_until is null or e.lease_until<=clock_timestamp()) and (
    (e.state='dispatching' and e.attempts>=8)
    or (e.state='cancel_requested' and (e.relay_job_id is null or e.cancel_attempts>=8)));
  return query
  with ready as (
    select e.event_id,
      case
        when e.state='cancel_requested' and e.relay_job_id is not null then 'cancel'
        when e.state in ('submitted','reconciling') then 'reconcile'
        else 'submit'
      end as operation
    from bridge_private.reminder_events e
    left join public.reminders r on r.id=e.reminder_id and r.owner_id=e.owner_id
    where
      (e.state='pending' and e.next_attempt_at<=clock_timestamp()
        and r.status='scheduled' and r.notification_consent and r.revision=e.revision
        and r.scheduled_at<=clock_timestamp()+interval '365 days')
      or (e.state='dispatching' and (e.lease_until is null or e.lease_until<=clock_timestamp()))
      or (e.state='cancel_requested' and e.relay_job_id is not null and e.next_attempt_at<=clock_timestamp()
        and (e.lease_until is null or e.lease_until<=clock_timestamp()))
      or (e.state='submitted' and e.reconcile_at<=clock_timestamp())
      or (e.state='reconciling' and (e.lease_until is null or e.lease_until<=clock_timestamp()))
    order by e.next_attempt_at,e.created_at
    limit limit_rows
    for update of e skip locked
  ), claimed as (
    update bridge_private.reminder_events e set
      state=case ready.operation when 'submit' then 'dispatching'
        when 'reconcile' then 'reconciling' else 'cancel_requested' end,
      lease_token=gen_random_uuid(),
      lease_until=clock_timestamp()+make_interval(secs=>lease_seconds),
      attempts=case when ready.operation='submit' then e.attempts+1 else e.attempts end,
      cancel_attempts=case when ready.operation='cancel' then e.cancel_attempts+1 else e.cancel_attempts end,
      delay_seconds=case when ready.operation='submit' then coalesce(e.delay_seconds,
        (select least(31536000,greatest(0,
          ceil(extract(epoch from (scheduled_at-clock_timestamp())))::integer))
          from public.reminders r where r.id=e.reminder_id and r.owner_id=e.owner_id))
        else e.delay_seconds end,
      updated_at=clock_timestamp()
    from ready
    where e.event_id=ready.event_id
    returning e.event_id,e.lease_token,e.delay_seconds,e.relay_job_id,e.attempts,e.cancel_attempts
  )
  select claimed.event_id,ready.operation,claimed.lease_token,
    claimed.delay_seconds,claimed.relay_job_id,
    case when ready.operation='cancel' then claimed.cancel_attempts else claimed.attempts end
    from claimed join ready using(event_id);
end $$;

create function public.bridge_reminder_submission_succeeded(
  event_id uuid,lease_token uuid,relay_job_id uuid
) returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
  update bridge_private.reminder_events e set
    relay_job_id=bridge_reminder_submission_succeeded.relay_job_id,
    state=case
      when e.state='cancel_requested' or not exists(
        select from public.reminders r where r.id=e.reminder_id and r.owner_id=e.owner_id
          and r.revision=e.revision and r.status='scheduled' and r.notification_consent
      ) then 'cancel_requested'
      else 'submitted' end,
    reconcile_at=greatest(clock_timestamp()+interval '15 seconds',
      (select scheduled_at from public.reminders r where r.id=e.reminder_id)),
    lease_token=null,lease_until=null,next_attempt_at=clock_timestamp(),updated_at=clock_timestamp()
    where e.event_id=bridge_reminder_submission_succeeded.event_id
      and e.lease_token=bridge_reminder_submission_succeeded.lease_token
      and e.lease_until>clock_timestamp() and e.state in ('dispatching','cancel_requested')
    returning e.state into result;
  return coalesce(result,'lease_lost');
end $$;

create function public.bridge_reminder_submission_failed(
  event_id uuid,lease_token uuid,error_category text,retry_seconds integer,permanent boolean
) returns text language plpgsql security definer set search_path='' as $$
declare current_attempts integer; next_state text;
begin
  if error_category is null or error_category not in ('transport','timeout','rate_limit','authentication',
      'authorization','validation','protocol','api','conflict','missing','internal')
    or retry_seconds is null or retry_seconds not between 1 and 3600
    or permanent is null then raise check_violation; end if;
  select e.attempts into current_attempts from bridge_private.reminder_events e
    where e.event_id=bridge_reminder_submission_failed.event_id
      and e.lease_token=bridge_reminder_submission_failed.lease_token
      and e.lease_until>clock_timestamp() and e.state='dispatching' for update;
  if not found then return 'lease_lost'; end if;
  if permanent or current_attempts>=8 then
    next_state:='failed';
    update bridge_private.reminder_events set state=next_state,last_error_category=error_category,
      lease_token=null,lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=bridge_reminder_submission_failed.event_id;

  else
    next_state:='pending';
    update bridge_private.reminder_events set state=next_state,last_error_category=error_category,
      next_attempt_at=clock_timestamp()+make_interval(secs=>retry_seconds),
      lease_token=null,lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=bridge_reminder_submission_failed.event_id;
  end if;
  return next_state;
end $$;

create function public.bridge_reminder_cancel_succeeded(event_id uuid,lease_token uuid)
returns text language plpgsql security definer set search_path='' as $$
declare result text;
begin
  update bridge_private.reminder_events e set state='cancelled',lease_token=null,
    lease_until=null,updated_at=clock_timestamp()
    where e.event_id=bridge_reminder_cancel_succeeded.event_id
      and e.lease_token=bridge_reminder_cancel_succeeded.lease_token
      and e.lease_until>clock_timestamp() and e.state='cancel_requested'
    returning e.state into result;
  return coalesce(result,'lease_lost');
end $$;

create function public.bridge_reminder_cancel_failed(
  event_id uuid,lease_token uuid,error_category text,retry_seconds integer,permanent boolean
) returns text language plpgsql security definer set search_path='' as $$
declare current_attempts integer; next_state text;
begin
  if error_category is null or error_category not in ('transport','timeout','rate_limit','authentication',
      'authorization','validation','protocol','api','conflict','missing','internal')
    or retry_seconds is null or retry_seconds not between 1 and 3600
    or permanent is null then raise check_violation; end if;
  select e.cancel_attempts into current_attempts from bridge_private.reminder_events e
    where e.event_id=bridge_reminder_cancel_failed.event_id
      and e.lease_token=bridge_reminder_cancel_failed.lease_token
      and e.lease_until>clock_timestamp() and e.state='cancel_requested' for update;
  if not found then return 'lease_lost'; end if;
  if permanent or current_attempts>=8 then
    next_state:='suppressed';
    update bridge_private.reminder_events set state=next_state,last_error_category=error_category,
      lease_token=null,lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=bridge_reminder_cancel_failed.event_id;
  else
    next_state:='cancel_requested';
    update bridge_private.reminder_events set last_error_category=error_category,
      next_attempt_at=clock_timestamp()+make_interval(secs=>retry_seconds),
      lease_token=null,lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=bridge_reminder_cancel_failed.event_id;
  end if;
  return next_state;
end $$;

create function public.bridge_reminder_reconciled(
  event_id uuid,lease_token uuid,relay_status text
) returns text language plpgsql security definer set search_path='' as $$
declare
  current_event bridge_private.reminder_events;
  next_state text;
begin
  if relay_status is null or relay_status not in ('queued','running','succeeded','dead','cancelled','missing') then
    raise check_violation; end if;
  select * into current_event from bridge_private.reminder_events e
    where e.event_id=bridge_reminder_reconciled.event_id and e.lease_token=bridge_reminder_reconciled.lease_token
      and e.lease_until>clock_timestamp() and e.state='reconciling' for update;
  if not found then return 'lease_lost'; end if;
  if relay_status in ('queued','running') then
    next_state:='submitted';
    update bridge_private.reminder_events set state=next_state,
      reconcile_at=clock_timestamp()+interval '30 seconds',
      lease_token=null,lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=current_event.event_id;
  elsif relay_status='succeeded' then
    select case when i.outcome='delivered' then 'delivered'
      when i.outcome='suppressed' then 'suppressed' end
      into next_state from bridge_private.relay_inbox i where i.event_id=current_event.event_id;
    if next_state is null then
      next_state:='failed';

    end if;
    update bridge_private.reminder_events set state=next_state,
      last_error_category=case when next_state='failed' then 'missing_inbox' end,
      lease_token=null,lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=current_event.event_id;
  else
    next_state:=case when relay_status in ('dead','missing') then 'failed' else 'cancelled' end;
    update bridge_private.reminder_events set state=next_state,
      last_error_category=case when relay_status='dead' then 'api'
        when relay_status='missing' then 'missing' end,
      lease_token=null,lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=current_event.event_id;

  end if;
  return next_state;
end $$;

create function public.bridge_process_reminder_event(
  event_id uuid,event_type text,contract_version integer,body_hash text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  previous bridge_private.relay_inbox;
  event bridge_private.reminder_events;
  reminder public.reminders;
  inserted boolean;
begin
  if event_type is distinct from 'bridge.reminder.due.v1'
    or contract_version is distinct from 1
    or body_hash is null or body_hash !~ '^[0-9a-f]{64}$'
  then raise check_violation; end if;
  insert into bridge_private.relay_inbox(event_id,body_hash,outcome)
    values(bridge_process_reminder_event.event_id,pg_catalog.decode(
      bridge_process_reminder_event.body_hash,'hex'),'received')
    on conflict do nothing returning true into inserted;
  select * into previous from bridge_private.relay_inbox i
    where i.event_id=bridge_process_reminder_event.event_id for update;
  if previous.body_hash<>pg_catalog.decode(bridge_process_reminder_event.body_hash,'hex') then
    return jsonb_build_object('outcome','conflict');
  end if;
  if not coalesce(inserted,false) and previous.outcome not in ('received','deferred') then
    return jsonb_build_object('outcome','duplicate');
  end if;
  select * into event from bridge_private.reminder_events e
    where e.event_id=bridge_process_reminder_event.event_id;
  if not found then
    update bridge_private.relay_inbox set outcome='suppressed',processed_at=clock_timestamp()
      where relay_inbox.event_id=bridge_process_reminder_event.event_id;
    return jsonb_build_object('outcome','suppressed');
  end if;
  select * into reminder from public.reminders r
    where r.id=event.reminder_id and r.owner_id=event.owner_id for update;
  if not found then
    update bridge_private.relay_inbox set outcome='suppressed',processed_at=clock_timestamp()
      where relay_inbox.event_id=bridge_process_reminder_event.event_id;
    return jsonb_build_object('outcome','suppressed');
  end if;
  select * into event from bridge_private.reminder_events e
    where e.event_id=bridge_process_reminder_event.event_id for update;
  if not found then
    update bridge_private.relay_inbox set outcome='suppressed',processed_at=clock_timestamp()
      where relay_inbox.event_id=bridge_process_reminder_event.event_id;
    return jsonb_build_object('outcome','suppressed');
  end if;
  if not exists(select from auth.users u join public.profiles p on p.id=u.id
      where u.id=event.owner_id)
    or reminder.revision<>event.revision or reminder.status<>'scheduled'
    or not reminder.notification_consent
    or (event.state='pending' and event.attempts=0)
    or event.state not in ('pending','dispatching','submitted','reconciling')
  then
    update bridge_private.reminder_events set state='suppressed',lease_token=null,
      lease_until=null,updated_at=clock_timestamp()
      where reminder_events.event_id=bridge_process_reminder_event.event_id
        and state not in ('delivered','failed','cancelled','cancel_requested');
    update bridge_private.relay_inbox set outcome='suppressed',processed_at=clock_timestamp()
      where relay_inbox.event_id=bridge_process_reminder_event.event_id;
    return jsonb_build_object('outcome','suppressed');
  end if;
  if reminder.scheduled_at>clock_timestamp() then
    update bridge_private.relay_inbox set outcome='deferred'
      where relay_inbox.event_id=bridge_process_reminder_event.event_id;
    return jsonb_build_object('outcome','deferred');
  end if;
  insert into public.reminder_notifications(event_id,owner_id,reminder_id)
    values(event.event_id,event.owner_id,event.reminder_id)
    on conflict do nothing;
  update public.reminders set status='delivered',updated_at=clock_timestamp()
    where id=event.reminder_id and owner_id=event.owner_id and revision=event.revision;
  update bridge_private.reminder_events set state='delivered',lease_token=null,
    lease_until=null,updated_at=clock_timestamp() where reminder_events.event_id=event.event_id;
  update bridge_private.relay_inbox set outcome='delivered',processed_at=clock_timestamp()
    where relay_inbox.event_id=event.event_id;
  return jsonb_build_object('outcome','delivered');
end $$;

create function public.bridge_prune_reminder_inbox()
returns integer language plpgsql security definer set search_path='' as $$
declare deleted integer;
begin
  delete from bridge_private.relay_inbox where received_at<clock_timestamp()-interval '90 days';
  get diagnostics deleted=row_count;
  return deleted;
end $$;

revoke all on function bridge_private.resolve_reminder_time(timestamp without time zone,text)
  from public,anon,authenticated;
revoke all on function public.bridge_reminder_list(uuid),
  public.bridge_reminder_save(uuid,uuid,bigint,uuid,text,timestamp without time zone,text,boolean),
  public.bridge_reminder_cancel(uuid,uuid,bigint)
  from public,anon;
grant execute on function public.bridge_reminder_list(uuid),
  public.bridge_reminder_save(uuid,uuid,bigint,uuid,text,timestamp without time zone,text,boolean),
  public.bridge_reminder_cancel(uuid,uuid,bigint)
  to authenticated;
revoke all on function public.bridge_reminder_claim(integer,integer),
  public.bridge_reminder_submission_succeeded(uuid,uuid,uuid),
  public.bridge_reminder_submission_failed(uuid,uuid,text,integer,boolean),
  public.bridge_reminder_cancel_succeeded(uuid,uuid),
  public.bridge_reminder_cancel_failed(uuid,uuid,text,integer,boolean),
  public.bridge_reminder_reconciled(uuid,uuid,text),
  public.bridge_process_reminder_event(uuid,text,integer,text),
  public.bridge_prune_reminder_inbox() from public,anon,authenticated;
grant execute on function public.bridge_reminder_claim(integer,integer),
  public.bridge_reminder_submission_succeeded(uuid,uuid,uuid),
  public.bridge_reminder_submission_failed(uuid,uuid,text,integer,boolean),
  public.bridge_reminder_cancel_succeeded(uuid,uuid),
  public.bridge_reminder_cancel_failed(uuid,uuid,text,integer,boolean),
  public.bridge_reminder_reconciled(uuid,uuid,text),
  public.bridge_process_reminder_event(uuid,text,integer,text),
  public.bridge_prune_reminder_inbox() to service_role;
