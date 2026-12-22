-- No snapshots in the receipt log. Clear discards receipts and rotates the root token.
create table bridge_private.receipts (
  owner_id uuid references public.profiles on delete cascade,
  request_id uuid,
  fingerprint bytea not null,
  token uuid not null,
  imported boolean not null,
  created_at timestamptz not null default now(),
  primary key(owner_id,request_id)
);
alter table bridge_private.receipts enable row level security;
revoke all on bridge_private.receipts from public,anon,authenticated;

alter function public.bridge_write(uuid,uuid,jsonb) set schema bridge_private;
revoke all on function bridge_private.bridge_write(uuid,uuid,jsonb) from public,anon,authenticated;
create function public.bridge_write(actor uuid,expected uuid,payload jsonb,
  request_id uuid default null, importing boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  receipt bridge_private.receipts;
  fingerprint bytea := sha256(convert_to(coalesce(payload::text,'null'),'UTF8'));
  committed uuid;
begin
  perform bridge_private.authorize(actor);
  if importing and (request_id is null or payload is null) then raise check_violation; end if;
  if request_id is not null then
    select * into receipt from bridge_private.receipts r where r.owner_id=actor and r.request_id=$4;
    if found then
      if fingerprint<>receipt.fingerprint or importing<>receipt.imported
        or receipt.token is distinct from (select token from public.profiles where id=actor)
      then raise sqlstate 'PT409' using message='Review current progress'; end if;
      return receipt.token;
    end if;
  end if;
  committed := bridge_private.bridge_write(actor,expected,payload);
  delete from bridge_private.receipts where owner_id=actor and
    (payload is null or (not imported and created_at < now()-interval '1 day'));
  if request_id is not null then
    insert into bridge_private.receipts values(actor,request_id,fingerprint,committed,importing,now());
  end if;
  return committed;
end $$;
revoke all on function public.bridge_write from public,anon;
grant execute on function public.bridge_write to authenticated;

-- A live original session must start deletion. A second, newer password login
-- for the same account must complete it before the short challenge expires.
create table bridge_private.deletion_requests (
  owner_id uuid primary key references auth.users on delete cascade,
  original_session uuid not null references auth.sessions on delete cascade,
  nonce uuid not null default gen_random_uuid(),
  requested_at timestamptz not null default clock_timestamp()
);
alter table bridge_private.deletion_requests enable row level security;
revoke all on bridge_private.deletion_requests from public,anon,authenticated;

create function public.bridge_begin_deletion() returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); challenge uuid;
begin
  perform bridge_private.authorize(actor);
  delete from bridge_private.deletion_requests where owner_id=actor;
  insert into bridge_private.deletion_requests(owner_id,original_session)
    values(actor,(auth.jwt()->>'session_id')::uuid) returning nonce into challenge;
  return challenge;
end $$;

create function public.bridge_delete_account(challenge uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  perform bridge_private.authorize(actor);
  perform from bridge_private.deletion_requests r
    join auth.sessions first_session on first_session.id=r.original_session and first_session.user_id=actor
    join auth.sessions fresh on fresh.id=(auth.jwt()->>'session_id')::uuid and fresh.user_id=actor
    where r.owner_id=actor and nonce=challenge and r.original_session<>fresh.id
      and (first_session.not_after is null or first_session.not_after>clock_timestamp())
      and r.requested_at>clock_timestamp()-interval '2 minutes'
      and fresh.created_at>=r.requested_at
      and exists(select from jsonb_array_elements(auth.jwt()->'amr') m where m->>'method'='password')
    for update of r,first_session;
  if not found then raise insufficient_privilege; end if;
  delete from auth.users where id=actor;
  return found;
end $$;
revoke all on function public.bridge_begin_deletion,public.bridge_delete_account from public,anon;
grant execute on function public.bridge_begin_deletion,public.bridge_delete_account to authenticated;
