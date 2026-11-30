-- Candidate migration only. Apply to isolated laboratory; hosted application needs separate authorization.
begin;
create table public.cz_b1_invitation_links(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id),
 issuer uuid not null references public.cz_b1_profiles(id), token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),
 version int not null, expires_at timestamptz not null, created_at timestamptz not null default now(),
 revoked_at timestamptz, accepted_by uuid references public.cz_b1_profiles(id), accepted_at timestamptz,
 check ((accepted_by is null)=(accepted_at is null)));
alter table public.cz_b1_invitation_links enable row level security;
revoke all on public.cz_b1_invitation_links from public,anon,authenticated;
grant select,insert,update on public.cz_b1_invitation_links to service_role;
create index cz_b1_invitation_links_group_idx on public.cz_b1_invitation_links(group_id,expires_at);
create function public.cz_b1_invitation_link(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $$
declare u public.cz_b1_profiles%rowtype; g public.cz_b1_groups%rowtype; l public.cz_b1_invitation_links%rowtype; old public.cz_b1_receipts%rowtype; outj jsonb; gid uuid; tid uuid; digest text; expiry timestamptz;
begin
 if p_actor is null or p_request is null or not public.cz_b1_session_valid(p_actor,p_session) then raise exception 'unauthorized'; end if;
 select * into u from public.cz_b1_profiles where id=p_actor;
 if not found then raise exception 'forbidden'; end if;
 if p_action='invite_link_list' then
  gid=(p_payload->>'group_id')::uuid;
  if not u.verified or not u.organizer or not exists(select 1 from public.cz_b1_groups where id=gid and creator=p_actor) then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'version',version,'expires_at',expires_at,'revoked_at',revoked_at,'accepted_at',accepted_at) order by created_at desc) from public.cz_b1_invitation_links where group_id=gid),'[]'::jsonb);
 end if;
 if p_action='invite_link_resolve' then
  digest=p_payload->>'hash';
  if digest is null or digest !~ '^[0-9a-f]{64}$' then raise exception 'unavailable'; end if;
  select * into l from public.cz_b1_invitation_links where token_hash=digest and revoked_at is null and accepted_at is null and expires_at>now();
  if not found then raise exception 'unavailable'; end if;
  select * into g from public.cz_b1_groups where id=l.group_id and state='active' and creator=l.issuer and version=l.version;
  if not found or not exists(select 1 from public.cz_b1_profiles where id=l.issuer and verified and organizer) then raise exception 'unavailable'; end if;
  if not u.verified then return jsonb_build_object('state','verification_required'); end if;
  return jsonb_build_object('state','available','group_name',g.dossier->>'name','rules',g.dossier->>'rules','version',g.version,'expires_at',l.expires_at);
 end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict'; end if; return old.result; end if;
 if not u.verified then raise exception 'forbidden'; end if;
 case p_action
 when 'invite_link_create' then
  if not u.organizer then raise exception 'forbidden'; end if;
  gid=(p_payload->>'group_id')::uuid;digest=p_payload->>'hash';expiry=(p_payload->>'expires_at')::timestamptz;
  if digest is null or digest !~ '^[0-9a-f]{64}$' or expiry is null or expiry<=now() or expiry>now()+interval '24 hours' then raise exception 'invalid'; end if;
  select * into g from public.cz_b1_groups where id=gid and creator=p_actor and state='active' for update;
  if not found then raise exception 'forbidden'; end if;
  insert into public.cz_b1_invitation_links(group_id,issuer,token_hash,version,expires_at) values(gid,p_actor,digest,g.version,expiry) returning id into tid;
 when 'invite_link_accept' then
  digest=p_payload->>'hash';if digest is null or digest !~ '^[0-9a-f]{64}$' then raise exception 'unavailable'; end if;
  select * into l from public.cz_b1_invitation_links where token_hash=digest for update;
  if not found or l.revoked_at is not null or l.accepted_at is not null or l.expires_at<=now() then raise exception 'unavailable'; end if;
  select * into g from public.cz_b1_groups where id=l.group_id and state='active' and creator=l.issuer and version=l.version for update;
  if not found or not exists(select 1 from public.cz_b1_profiles where id=l.issuer and verified and organizer) or p_payload->>'accept_rules' is distinct from 'true' or (p_payload->>'version')::int is distinct from l.version then raise exception 'forbidden'; end if;
  if exists(select 1 from public.cz_b1_memberships where group_id=g.id and member_id=p_actor and active) then raise exception 'already member'; end if;
  insert into public.cz_b1_memberships values(g.id,p_actor,true) on conflict(group_id,member_id) do update set active=true;
  update public.cz_b1_invitation_links set accepted_by=p_actor,accepted_at=now() where id=l.id returning id into tid;
 when 'invite_link_revoke' then
  if not u.organizer then raise exception 'forbidden'; end if;
  update public.cz_b1_invitation_links set revoked_at=now() where id=(p_payload->>'id')::uuid and issuer=p_actor and revoked_at is null and accepted_at is null returning id into tid;
 else raise exception 'forbidden'; end case;
 if tid is null then raise exception 'forbidden'; end if;
 outj=jsonb_build_object('id',tid,'state','acknowledged');
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,p_action,tid,p_request);
 insert into public.cz_b1_receipts values(p_actor,p_request,p_action,p_payload,outj);
 return outj;
end $$;
revoke all on function public.cz_b1_invitation_link(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b1_invitation_link(uuid,uuid,text,jsonb,uuid) to service_role;
commit;
