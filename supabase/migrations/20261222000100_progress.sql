create schema bridge_private;
revoke all on schema bridge_private from public, anon, authenticated;

-- An empty profile keeps a tombstone token after clear. NULL is only valid before first save.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  token uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  university text, major text,
  "immigrationStatus" text check ("immigrationStatus" in ('F-1','J-1','Other / not sure')),
  "degreeLevel" text check ("degreeLevel" in ('bachelors','masters','phd','other')),
  "academicYear" text check ("academicYear" in ('first-year','sophomore','junior','senior','masters-1','masters-2','doctoral','other')),
  "fullTimeSemestersCompleted" smallint check ("fullTimeSemestersCompleted" between 0 and 20),
  "expectedGraduation" date
);
create table public.workflow_instances (
  owner_id uuid not null references public.profiles on delete cascade,
  id uuid primary key,
  definition_id text not null check (definition_id='cpt'),
  position integer not null check (position >= 0),
  is_selected boolean not null check (not is_selected or position=0),
  unique(owner_id,id), unique(owner_id,position)
);
create unique index selected on public.workflow_instances(owner_id) where is_selected;

create table public.cpt_preparation (
  owner_id uuid, instance_id uuid,
  reviewed_requirements boolean not null,
  document_revision bigint not null check (document_revision between 0 and 9007199254740990),
  input_revision bigint not null check (input_revision between 0 and 9007199254740990),
  primary key(owner_id,instance_id),
  unique(owner_id,instance_id,document_revision,input_revision),
  foreign key(owner_id,instance_id) references public.workflow_instances(owner_id,id) on delete cascade
);
create table public.internship_details (
  owner_id uuid, instance_id uuid,
  employer text, role text, "addressStreet" text, "addressCity" text, "addressState" text,
  "addressZip" text check ("addressZip" ~ '^[0-9]{5}(-[0-9]{4})?$'),
  "startDate" date, "endDate" date check ("endDate" > "startDate"),
  "hoursPerWeek" smallint check ("hoursPerWeek" between 1 and 60),
  "roleDescription" text, "offerLetterReceived" text check ("offerLetterReceived" in ('yes','no')),
  primary key(owner_id,instance_id),
  foreign key(owner_id,instance_id) references public.cpt_preparation on delete cascade
);
create table public.worksheet_answers (
  owner_id uuid, instance_id uuid, question_id text,
  answer text,
  follow_up text not null check (follow_up in ('none','flagged','resolved')),
  primary key(owner_id,instance_id,question_id),
  foreign key(owner_id,instance_id) references public.workflow_instances(owner_id,id) on delete cascade,
  check (question_id in ('academic-connection','course-or-requirement','registering-for-credit',
    'semesters-completed','cpt-type','requested-dates','prior-cpt','employer-legal-name',
    'work-address','supervisor','academic-adviser')),
  check (case question_id
    when 'registering-for-credit' then answer in ('yes','no','not-sure')
    when 'prior-cpt' then answer in ('no','yes-part-time','yes-full-time','not-sure')
    when 'cpt-type' then answer in ('part-time','full-time')
    else true end),
  check (follow_up <> 'resolved' or
    (answer is not null and answer ~ '[^[:space:]]' and answer !~* '\m(not[ -]sure|unsure|don.t know|idk)\M'))
);
create table public.document_analyses (
  owner_id uuid, instance_id uuid, document_revision bigint not null, input_revision bigint not null,
  source text not null check (source in ('local','claude')),
  analyzed_at timestamptz not null, mismatch boolean not null,
  primary key(owner_id,instance_id),
  foreign key(owner_id,instance_id,document_revision,input_revision)
    references public.cpt_preparation(owner_id,instance_id,document_revision,input_revision) on delete cascade
);
create table public.document_findings (
  owner_id uuid, instance_id uuid,
  requirement_id text check (requirement_id in ('employer-document','start-date','end-date',
    'hours-per-week','duties','employer-address','signature')),
  status text not null check (status in ('present','missing','unclear')),
  primary key(owner_id,instance_id,requirement_id),
  foreign key(owner_id,instance_id) references public.document_analyses on delete cascade
);

create function bridge_private.complete_set() returns trigger language plpgsql set search_path='' as $$
declare
  who uuid := coalesce(old.owner_id,new.owner_id);
  item uuid := coalesce(old.instance_id,new.instance_id);
begin
  if exists(select from public.document_analyses where owner_id=who and instance_id=item)
    and (select count(*) from public.document_findings where owner_id=who and instance_id=item) <> 7
  then raise check_violation; end if;
  return null;
end $$;
create constraint trigger complete_set after insert on public.document_analyses
  deferrable initially deferred for each row execute function bridge_private.complete_set();
create constraint trigger keep_set after delete or update on public.document_findings
  deferrable initially deferred for each row execute function bridge_private.complete_set();

create function bridge_private.immutable_key() returns trigger language plpgsql set search_path='' as $$
declare k text;
begin
  foreach k in array tg_argv loop
    if to_jsonb(old)->k is distinct from to_jsonb(new)->k then raise check_violation; end if;
  end loop;
  return new;
end $$;

-- JWT lifetime can outlast logout. Check live membership for direct reads too.
create function public.bridge_active() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(auth.jwt()->>'is_anonymous','false')='false' and exists(select from auth.sessions where id=(auth.jwt()->>'session_id')::uuid
    and user_id=auth.uid() and (not_after is null or not_after>now()))
$$;
revoke all on function public.bridge_active from public,anon;
grant execute on function public.bridge_active to authenticated;

do $$
declare t text; owner_col text;
begin
  foreach t in array array['profiles','workflow_instances','cpt_preparation','internship_details',
      'worksheet_answers','document_analyses','document_findings'] loop
    owner_col := case when t='profiles' then 'id' else 'owner_id' end;
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy own on public.%I for all to authenticated
      using (%I=(select auth.uid()) and (select public.bridge_active()))
      with check (%I=(select auth.uid()) and (select public.bridge_active()))',t,owner_col,owner_col);
    execute format('create trigger immutable before update on public.%I for each row
      execute function bridge_private.immutable_key(''id'',''owner_id'',''instance_id'',''question_id'',''requirement_id'')',t);
  end loop;
end $$;
