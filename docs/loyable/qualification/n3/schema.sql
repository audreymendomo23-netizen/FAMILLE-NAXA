begin;
create table public.ly_sync_receipt (
 org_id uuid not null references public.ly_auth_orgs(id),
 member_id uuid not null references public.ly_auth_accounts(id),
 device_id uuid not null references public.ly_auth_devices(id),
 event_id uuid not null,
 deadline timestamptz not null,
 state text not null check(state in ('acknowledged','rejected')),
 created_at timestamptz not null default now(),
 primary key(org_id,member_id,device_id,event_id)
);
alter table public.ly_sync_receipt enable row level security;
revoke all on public.ly_sync_receipt from public,anon,authenticated;
grant select,insert on public.ly_sync_receipt to service_role;
create function public.ly_sync_reminder_read(p_actor uuid,p_org uuid,p_device uuid,p_event uuid,p_deadline timestamptz) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare previous public.ly_sync_receipt%rowtype; outcome text;
begin
 if p_event is null or p_deadline is null or not public.ly_bill_owner(p_actor,p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_device::text||':'||p_event::text,0));
 select * into previous from public.ly_sync_receipt where org_id=p_org and member_id=p_actor and device_id=p_device and event_id=p_event;
 if found then outcome=case when previous.deadline=p_deadline then previous.state else 'conflict' end;
 else
  outcome=case when public.ly_bill_reminder_read(p_actor,p_org,p_deadline) then 'acknowledged' else 'rejected' end;
  insert into public.ly_sync_receipt(org_id,member_id,device_id,event_id,deadline,state) values(p_org,p_actor,p_device,p_event,p_deadline,outcome);
 end if;
 return jsonb_build_object('app_id','LOYABLE','event_id',p_event,'organization_id',p_org,'member_id',p_actor,'device_id',p_device,'state',outcome);
end
$ly$;
revoke all on function public.ly_sync_reminder_read(uuid,uuid,uuid,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.ly_sync_reminder_read(uuid,uuid,uuid,uuid,timestamptz) to service_role;
commit;
