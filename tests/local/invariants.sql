-- Disposable fixtures, including the Auth deletion test. Never target a linked database.
begin;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  item uuid := gen_random_uuid();
begin
  insert into auth.users(id) values(a),(b);
  insert into public.profiles(id) values(a),(b);
  insert into public.workflow_instances values(a,item,'cpt',0,true);
  insert into public.cpt_preparation values(a,item,false,0,0);
  insert into public.internship_details(owner_id,instance_id) values(a,item);
  insert into public.worksheet_answers values(a,item,'work-address',null,'flagged');
  insert into public.document_analyses values(a,item,0,0,'local',now(),false);
  insert into public.document_findings
    select a,item,r,'missing' from unnest(array['employer-document','start-date','end-date',
      'hours-per-week','duties','employer-address','signature']) r;
  set constraints all immediate;
  begin
    update public.workflow_instances set owner_id=b where id=item;
    raise exception 'mutable owner';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set id=gen_random_uuid() where id=a;
    raise exception 'mutable profile';
  exception when check_violation then null;
  end;
  begin
    insert into public.worksheet_answers values(b,item,'supervisor','Example','none');
    raise exception 'foreign parent accepted';
  exception when foreign_key_violation then null;
  end;
  begin
    delete from public.document_findings where owner_id=a and requirement_id='signature';
    raise exception 'incomplete result accepted';
  exception when check_violation then null;
  end;
  delete from auth.users where id=a;
  if exists(select from public.profiles where id=a)
    or exists(select from public.workflow_instances where owner_id=a)
    or exists(select from public.cpt_preparation where owner_id=a)
    or exists(select from public.internship_details where owner_id=a)
    or exists(select from public.worksheet_answers where owner_id=a)
    or exists(select from public.document_analyses where owner_id=a)
    or exists(select from public.document_findings where owner_id=a)
    or not exists(select from public.profiles where id=b)
  then raise exception 'incorrect cascade'; end if;
end $$;
rollback;
