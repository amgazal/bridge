-- Legacy findings remain unversioned. No text, quotes or provider payloads.
alter table public.document_analyses
  add column contract_version smallint check (contract_version=2),
  add column implementation_version smallint check (implementation_version=2),
  add check ((contract_version is null)=(implementation_version is null));

-- Replace only the read projection and inner writer. Keep receipt and reminder wrappers.
create or replace function public.bridge_load(actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.profiles; items jsonb; selected boolean;
begin
  perform bridge_private.authorize(actor);
  select * into p from public.profiles where id=actor;
  select jsonb_agg(jsonb_build_object(
    'instanceId',w.id,'ownerId',actor,'definitionId',w.definition_id,
    'documentRevision',c.document_revision,'inputRevision',c.input_revision,
    'reviewedRequirements',c.reviewed_requirements,
    'internship',coalesce((to_jsonb(i)-'owner_id'-'instance_id') ||
      jsonb_build_object('hoursPerWeek',i."hoursPerWeek"::text),'{}'),
    'worksheet',coalesce(a.answers,'{}'),'flaggedForAdviser',coalesce(a.flags,'[]'),
    'resolvedQuestions',coalesce(a.resolved,'[]'),
    'result',case when d.source is not null then
      jsonb_strip_nulls(jsonb_build_object('contractVersion',d.contract_version,
        'implementationVersion',d.implementation_version)) || jsonb_build_object(
      'source',d.source,'usedDemoLetter',false,'mismatch',d.mismatch,
      'documentRevision',d.document_revision,'inputRevision',d.input_revision,
      'analyzedAt',to_char(d.analyzed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'statuses',(select jsonb_object_agg(requirement_id,status) from public.document_findings
        where owner_id=actor and instance_id=w.id)) end
  ) order by w.position),bool_or(w.is_selected) into items,selected
  from public.workflow_instances w
  join public.cpt_preparation c on c.owner_id=actor and c.instance_id=w.id
  left join public.internship_details i on i.owner_id=actor and i.instance_id=w.id
  left join public.document_analyses d on d.owner_id=actor and d.instance_id=w.id
  cross join lateral (
    select jsonb_object_agg(question_id,answer) filter(where answer is not null) answers,
      jsonb_agg(question_id) filter(where follow_up='flagged') flags,
      jsonb_agg(question_id) filter(where follow_up='resolved') resolved
    from public.worksheet_answers where owner_id=actor and instance_id=w.id
  ) a where w.owner_id=actor;
  return jsonb_build_object('revision',p.token,'snapshot',case when items is not null then
    jsonb_build_object('version',5,'profileId',actor,
      'profile',(to_jsonb(p)-'id'-'revision'-'updated_at'-'token') ||
        jsonb_build_object('fullTimeSemestersCompleted',p."fullTimeSemestersCompleted"::text),
      'activeWorkflow',case when selected then 'cpt' end,
      'cpt',items->0,'otherInstances',items-0) end);
end $$;

create or replace function bridge_private.bridge_write(actor uuid, expected uuid, payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  current_token uuid; next_token uuid := gen_random_uuid();
  p jsonb := payload->'profile'; item jsonb; i jsonb; r jsonb;
  pos integer := 0; iid uuid;
begin
  perform bridge_private.authorize(actor);
  select token into current_token from public.profiles where id=actor for update;
  if expected is distinct from current_token then
    raise sqlstate 'PT409' using message='Progress changed';
  end if;
  if payload is not null and (
    payload->>'version' is distinct from '5' or (payload->>'profileId')::uuid is distinct from actor
    or payload ? 'demoMode' or jsonb_typeof(p) is distinct from 'object'
    or jsonb_typeof(payload->'cpt') is distinct from 'object'
    or jsonb_typeof(payload->'otherInstances') is distinct from 'array'
    or payload->>'activeWorkflow' <> 'cpt') then raise check_violation; end if;

  insert into public.profiles(id) values(actor) on conflict do nothing;
  update public.profiles set token=next_token, revision=revision+1, updated_at=now(),
    university=nullif(p->>'university',''), major=nullif(p->>'major',''),
    "degreeLevel"=nullif(p->>'degreeLevel',''), "academicYear"=nullif(p->>'academicYear',''),
    "immigrationStatus"=nullif(p->>'immigrationStatus',''),
    "fullTimeSemestersCompleted"=nullif(p->>'fullTimeSemestersCompleted','')::smallint,
    "expectedGraduation"=bridge_private.calendar_day(p->>'expectedGraduation') where id=actor;
  -- A stale analysis cannot be carried forward across an internship edit.
  if payload is not null then
    for item in select value from jsonb_array_elements(jsonb_build_array(payload->'cpt') || (payload->'otherInstances')) loop
      i := item->'internship';
      if exists (
        select from public.cpt_preparation c
        left join public.internship_details prior using(owner_id,instance_id)
        where c.owner_id=actor and c.instance_id=(item->>'instanceId')::uuid and (
          c.document_revision>(item->>'documentRevision')::bigint or
          c.input_revision>(item->>'inputRevision')::bigint or
          (c.input_revision=(item->>'inputRevision')::bigint and exists (
            select from jsonb_each_text(i) field where
              nullif(field.value,'') is distinct from (to_jsonb(prior)->>field.key)
          ))
        )
      ) then raise check_violation; end if;
    end loop;
  end if;
  delete from public.workflow_instances where owner_id=actor;
  if payload is null then return next_token; end if;
  for item in select value from jsonb_array_elements(jsonb_build_array(payload->'cpt') || (payload->'otherInstances')) loop
    if (item->>'ownerId')::uuid is distinct from actor or item ? 'offerLetter' then raise check_violation; end if;
    iid := (item->>'instanceId')::uuid;
    insert into public.workflow_instances values(actor,iid,item->>'definitionId',pos,
      pos=0 and coalesce(payload->>'activeWorkflow'='cpt',false));
    pos := pos+1;
    insert into public.cpt_preparation values(actor,iid,(item->>'reviewedRequirements')::boolean,
      (item->>'documentRevision')::bigint,(item->>'inputRevision')::bigint);
    i := item->'internship';
    if exists(select from jsonb_each_text(i) where value <> '') then
      insert into public.internship_details values(actor,iid,nullif(i->>'employer',''),nullif(i->>'role',''),
        nullif(i->>'addressStreet',''),nullif(i->>'addressCity',''),nullif(i->>'addressState',''),
        nullif(i->>'addressZip',''),bridge_private.calendar_day(i->>'startDate'),bridge_private.calendar_day(i->>'endDate'),
        nullif(i->>'hoursPerWeek','')::smallint,nullif(i->>'roleDescription',''),nullif(i->>'offerLetterReceived',''));
    end if;
    insert into public.worksheet_answers
      select actor,iid,q,item->'worksheet'->>q,case
        when item->'flaggedForAdviser' ? q then 'flagged'
        when item->'resolvedQuestions' ? q then 'resolved' else 'none' end
      from (select jsonb_object_keys(item->'worksheet') q
        union select jsonb_array_elements_text(item->'flaggedForAdviser')
        union select jsonb_array_elements_text(item->'resolvedQuestions')) ids;
    r := item->'result';
    if r is not null and r <> 'null'::jsonb then
      if r->'usedDemoLetter' is distinct from 'false'::jsonb or
         ((r ? 'contractVersion' or r ? 'implementationVersion') and
           not (r @> '{"contractVersion":2,"implementationVersion":2}')) or
         r - array['contractVersion','implementationVersion','usedDemoLetter','source','analyzedAt','mismatch','documentRevision','inputRevision','statuses'] <> '{}'
        then raise check_violation; end if;
      insert into public.document_analyses values(actor,iid,(r->>'documentRevision')::bigint,
        (r->>'inputRevision')::bigint,r->>'source',(r->>'analyzedAt')::timestamptz,(r->>'mismatch')::boolean,
        (r->>'contractVersion')::smallint,(r->>'implementationVersion')::smallint);
      insert into public.document_findings select actor,iid,key,value from jsonb_each_text(r->'statuses');
    end if;
  end loop;
  return next_token;
exception when integrity_constraint_violation or data_exception then
  raise sqlstate 'PT422' using message='Invalid progress';
end $$;

revoke all on function bridge_private.bridge_write(uuid,uuid,jsonb) from public,anon,authenticated;

-- Both reads authorize the live session and take the same account transaction lock.
create function public.bridge_export(actor uuid) returns jsonb
language sql security definer set search_path='' as $$
  select public.bridge_load(actor) ||
    jsonb_build_object('reminders',public.bridge_reminder_list(actor))
$$;
revoke all on function public.bridge_export(uuid) from public,anon;
grant execute on function public.bridge_export(uuid) to authenticated;
