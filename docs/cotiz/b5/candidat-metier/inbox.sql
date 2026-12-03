-- Candidate only. CDC §21. No external delivery, no push or scheduler.
begin;
create table public.cz_b5_notifications(
 id uuid primary key default gen_random_uuid(),
 recipient uuid not null references public.cz_b1_profiles(id),
 group_id uuid references public.cz_b1_groups(id),
 event_key uuid not null,
 kind text not null check(kind in ('invitation','membership','kyc','mandate','contribution','draw','meeting','vote','minutes','case','subscription','referral','moderation','security')),
 object_id uuid not null,
 created_at timestamptz not null default now(),
 read_at timestamptz,
 unique(recipient,event_key)
);
alter table public.cz_b5_notifications enable row level security;
revoke all on public.cz_b5_notifications from public,anon,authenticated;
grant select,insert,update on public.cz_b5_notifications to service_role;
create index cz_b5_notifications_recipient_idx on public.cz_b5_notifications(recipient,created_at desc,id);
-- Internal producer: never route this function to a client. No personal or financial content in event body.
create function public.cz_b5_enqueue(p_recipient uuid,p_group uuid,p_event uuid,p_kind text,p_object uuid) returns uuid
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare r public.cz_b5_notifications%rowtype;
begin
 if p_group is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_groups g on g.id=m.group_id where m.group_id=p_group and m.member_id=p_recipient and m.active and g.state='active') then raise exception 'forbidden';end if;
 insert into public.cz_b5_notifications(recipient,group_id,event_key,kind,object_id) values(p_recipient,p_group,p_event,p_kind,p_object) on conflict(recipient,event_key) do nothing;
 select * into r from public.cz_b5_notifications where recipient=p_recipient and event_key=p_event;
 if r.group_id is distinct from p_group or r.kind is distinct from p_kind or r.object_id is distinct from p_object then raise exception 'idempotency_conflict';end if;
 return r.id;
end $body$;
create function public.cz_b5_inbox(p_actor uuid,p_session uuid,p_action text,p_id uuid default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare result jsonb; stamp timestamptz;
begin
 if public.cz_b1_session_valid(p_actor,p_session) is not true or not exists(select 1 from public.cz_b1_profiles where id=p_actor) then raise exception 'unauthorized';end if;
 if p_action='list' then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into result from (
   select n.id,n.group_id,n.kind,n.object_id,n.created_at,n.read_at from public.cz_b5_notifications n where n.recipient=p_actor
   and (n.group_id is null or exists(select 1 from public.cz_b1_memberships m join public.cz_b1_groups g on g.id=m.group_id where m.group_id=n.group_id and m.member_id=p_actor and m.active and g.state='active'))
   order by n.created_at desc,n.id limit 100) x;
  return result;
 elsif p_action='read' then
  update public.cz_b5_notifications n set read_at=coalesce(n.read_at,now()) where n.id=p_id and n.recipient=p_actor
  and (n.group_id is null or exists(select 1 from public.cz_b1_memberships m join public.cz_b1_groups g on g.id=m.group_id where m.group_id=n.group_id and m.member_id=p_actor and m.active and g.state='active'))
  returning n.read_at into stamp;
  if not found then raise exception 'forbidden';end if;
  return jsonb_build_object('id',p_id,'read_at',stamp);
 else raise exception 'unknown_action';end if;
end $body$;
revoke all on function public.cz_b5_enqueue(uuid,uuid,uuid,text,uuid),public.cz_b5_inbox(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.cz_b5_enqueue(uuid,uuid,uuid,text,uuid),public.cz_b5_inbox(uuid,uuid,text,uuid) to service_role;
commit;
