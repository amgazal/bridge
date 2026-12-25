#!/usr/bin/env bash
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted ]]
docker exec -i supabase_db_bridge-phase3 bash -seu <<'INNER'
set -o pipefail
export PGUSER=supabase_admin PGDATABASE=postgres
archive=$(mktemp)
target=restore_bridge_${RANDOM}_$$
createdb -T template0 "$target"
trap 'rm -f "$archive"; dropdb "$target"' EXIT
psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
do $$
declare
  a uuid := '10000000-0000-4000-8000-000000000008';
  item uuid := gen_random_uuid();
  reminder uuid := gen_random_uuid();
begin
  insert into auth.users(id) values(a);
  insert into public.profiles(id) values(a);
  insert into public.workflow_instances values(a,item,'cpt',0,true);
  insert into public.cpt_preparation values(a,item,false,0,0);
  insert into public.internship_details(owner_id,instance_id) values(a,item);
  insert into public.worksheet_answers values(a,item,'work-address',null,'flagged');
  insert into public.document_analyses values(a,item,0,0,'local',now(),false);
  insert into public.document_findings
    select a,item,r,'missing' from unnest(array['employer-document','start-date','end-date',
      'hours-per-week','duties','employer-address','signature']) r;
  insert into public.reminders(id,owner_id,instance_id,title,scheduled_local,time_zone,scheduled_at,
    notification_consent,consented_at,consent_version,status)
    values(reminder,a,item,'Synthetic recovery',now() at time zone 'UTC','UTC',now(),
    true,now(),'bridge-reminder-v1','scheduled');
  insert into bridge_private.reminder_events(owner_id,reminder_id,revision,state)
    values(a,reminder,1,'pending');
end $$;
SQL
pg_dump -Fc -n public -n auth -n bridge_private -f "$archive"
# template0 supplies an empty public schema. The archive owns its definition.
# Only touch the newly created target. No CASCADE, so unexpected contents fail.
psql -Xq -v ON_ERROR_STOP=1 -d "$target" -c 'drop schema public'
pg_restore --single-transaction --exit-on-error -d "$target" "$archive"
psql -Xq -v ON_ERROR_STOP=1 -d "$target" <<'SQL'
do $$
declare a uuid := '10000000-0000-4000-8000-000000000008';
begin
  if (select count(*) from public.document_findings where owner_id=a and status='missing')<>7
    or not exists(select from public.reminders where owner_id=a and title='Synthetic recovery')
    or not exists(select from bridge_private.reminder_events where owner_id=a and state='pending')
    or exists(select from pg_class where relnamespace='public'::regnamespace and relkind='r'
      and (not relrowsecurity or has_table_privilege('anon',oid,'select')))
    then raise exception 'Restored data or access controls differ'; end if;
  delete from auth.users where id=a;
  if exists(select from public.profiles where id=a) or exists(select from public.reminders where owner_id=a)
    or exists(select from bridge_private.reminder_events where owner_id=a)
    or exists(select from public.document_findings where owner_id=a)
    then raise exception 'Restored cascade failed'; end if;
end $$;
SQL
echo 'Synthetic restore passed: seven findings, scheduled reminder, pending event, RLS, anonymous grants and Auth deletion cascade'
INNER
