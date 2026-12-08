-- Candidate recovery and reconciliation; never changes order ownership or financial history.
begin;
grant update(organizer_guest_id) on public.zp_table_collaboration to service_role;
create table public.zp_collaboration_recovery_events(
 member_id uuid not null,request_id uuid not null,org_id uuid not null,site_id uuid not null,table_session_id uuid not null,
 previous_guest_id uuid not null,replacement_guest_id uuid not null,reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default now(),
 primary key(member_id,request_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(previous_guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id),
 foreign key(replacement_guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id)
);
alter table public.zp_collaboration_recovery_events enable row level security;
revoke all on public.zp_collaboration_recovery_events from public,anon,authenticated;
grant select,insert on public.zp_collaboration_recovery_events to service_role;
create function public.zp_collaboration_recover(p_access text,p_site uuid,p_session uuid,p_challenge uuid,p_request uuid,p_reason text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;c public.zp_table_collaboration;a public.zp_collaboration_admission;e public.zp_collaboration_recovery_events;why text:=trim(coalesce(p_reason,''));
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code not in ('promoteur','manager') or not public.zp_can_operate(m.id,p_site,'table') or p_request is null or length(why) not between 5 and 500 then raise exception 'DENIED';end if;
 perform 1 from public.zp_table_sessions where id=p_session and org_id=m.org_id and site_id=p_site and closed_at is null for update;
 if not found then raise exception 'DENIED';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 select * into a from public.zp_collaboration_admission where challenge=p_challenge and table_session_id=p_session and org_id=m.org_id and site_id=p_site;
 if a.guest_id is null then raise exception 'DENIED';end if;
 select * into e from public.zp_collaboration_recovery_events where member_id=m.id and request_id=p_request;
 if e.request_id is not null then
  if (e.site_id,e.table_session_id,e.replacement_guest_id,e.reason) is distinct from (p_site,p_session,a.guest_id,why) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return true;
 end if;
 select * into c from public.zp_table_collaboration where table_session_id=p_session and org_id=m.org_id and site_id=p_site;
 if c.mode is distinct from 'M3' or c.organizer_guest_id=a.guest_id or not exists(select 1 from public.zp_collaboration_activation where table_session_id=p_session) then raise exception 'DENIED';end if;
 -- After any order, preserve ownership, receipts and payer privacy; staff settles existing orders.
 if exists(select 1 from public.zp_orders where org_id=m.org_id and site_id=p_site and (table_session_id=p_session or billing_session_id=p_session)) then raise exception 'COLLABORATION_RECOVERY_REVIEW';end if;
 if a.approved_at is null or a.expires_at<=now() or not exists(select 1 from public.zp_guest_sessions where id=a.guest_id and table_session_id=p_session and org_id=m.org_id and site_id=p_site and expires_at>now()) then raise exception 'DENIED';end if;
 update public.zp_guest_sessions set expires_at=least(expires_at,now()) where id=c.organizer_guest_id and org_id=m.org_id and site_id=p_site;
 update public.zp_table_collaboration set organizer_guest_id=a.guest_id where table_session_id=p_session;
 insert into public.zp_collaboration_recovery_events(member_id,request_id,org_id,site_id,table_session_id,previous_guest_id,replacement_guest_id,reason) values(m.id,p_request,m.org_id,p_site,p_session,c.organizer_guest_id,a.guest_id,why);
 return true;
end $f$;
-- Durable reconciliation from committed ledger, including closed table/cash sessions.
-- Absence is not proof of failed payment or permission to collect again.
create function public.zp_collaboration_collection_history(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;rows jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') then raise exception 'DENIED';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.settled_at desc,x.group_id),'[]'::jsonb) into rows from (
 select g.id group_id,g.request_id,g.table_session_id,g.amount_xaf,g.method,g.created_at settled_at,t.label table_label
 from public.zp_payment_groups g join public.zp_table_sessions ts on ts.id=g.table_session_id and ts.org_id=g.org_id and ts.site_id=g.site_id
 join public.zp_tables t on t.id=ts.table_id and t.org_id=g.org_id and t.site_id=g.site_id
 join public.zp_collaboration_activation a on a.table_session_id=g.table_session_id and a.org_id=g.org_id and a.site_id=g.site_id
 where g.member_id=m.id and g.org_id=m.org_id and g.site_id=p_site
 order by g.created_at desc,g.id limit 100)x;
 return jsonb_build_object('collections',rows);
end $f$;
revoke all on function public.zp_collaboration_recover(text,uuid,uuid,uuid,uuid,text),public.zp_collaboration_collection_history(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_collaboration_recover(text,uuid,uuid,uuid,uuid,text),public.zp_collaboration_collection_history(text,uuid) to service_role;
-- Approve and replace in one transaction; failure rolls back new admission too.
create function public.zp_collaboration_recover_atomic(p_access text,p_site uuid,p_session uuid,p_challenge uuid,p_request uuid,p_reason text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if not public.zp_collaboration_approve(p_access,p_site,p_session,p_challenge) then raise exception 'DENIED';end if;
 return public.zp_collaboration_recover(p_access,p_site,p_session,p_challenge,p_request,p_reason);
end $f$;
revoke all on function public.zp_collaboration_recover_atomic(text,uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.zp_collaboration_recover_atomic(text,uuid,uuid,uuid,uuid,text) to service_role;
-- Exact scoped lookup of a committed operation, even after cash/table closure.
-- No new collection, no reference disclosure, no assertion of failure when missing.
create function public.zp_collaboration_collection_status(p_access text,p_site uuid,p_request uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;v jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') or p_request is null then raise exception 'DENIED';end if;
 select jsonb_build_object('status','confirmed','request_id',c.request_id,'group_id',g.id,'table_session_id',c.table_session_id,'amount_xaf',g.amount_xaf,'method',g.method)
 into v from public.zp_collaboration_collections c
 join public.zp_payment_groups g on g.id=c.group_id and g.org_id=c.org_id and g.site_id=c.site_id and g.member_id=c.member_id and g.request_id=c.request_id and g.table_session_id=c.table_session_id
 where c.member_id=m.id and c.org_id=m.org_id and c.site_id=p_site and c.request_id=p_request;
 return coalesce(v,jsonb_build_object('status','unknown'));
end $f$;
revoke all on function public.zp_collaboration_collection_status(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.zp_collaboration_collection_status(text,uuid,uuid) to service_role;
commit;
