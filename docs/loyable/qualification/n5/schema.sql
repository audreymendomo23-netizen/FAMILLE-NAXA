-- B5 CAP-23/27: isolated candidate, existing tenant identity and lease remain authoritative.
begin;
create table public.ly_n5_maintenance_request(
 id uuid primary key, org_id uuid not null, lease_id uuid not null,
 tenant_id uuid not null references public.ly_auth_accounts(id),
 title text not null check(length(trim(title)) between 1 and 120),
 description text not null check(length(trim(description)) between 10 and 2000),
 state text not null check(state in ('received','awaiting_landlord_reactivation')),
 created_at timestamptz not null default now(),
 foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id)
);
alter table public.ly_n5_maintenance_request enable row level security;
revoke all on public.ly_n5_maintenance_request from public,anon,authenticated;
grant select,insert on public.ly_n5_maintenance_request to service_role;
create function public.ly_n5_tenant_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $n5$
declare l record; existing public.ly_n5_maintenance_request%rowtype; eid uuid; ttl text; descr text; next_state text;
begin
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants t on t.account_id=a.id and t.personal_org_id=a.org_id join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1']) then return null; end if;
 if p_operation='dossiers' then
  return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('lease_id',x.id,'membership_id',m.id,'unit',u.label,'landlord',o.name,'site',s.name,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'subscription_active',public.ly_bill_active(x.org_id),'closed',exists(select 1 from public.ly_property_lease_close c where c.lease_id=x.id)) order by x.id) from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where m.tenant_id=p_actor and m.state='active'),'[]'::jsonb));
 end if;
 if p_operation not in ('maintenance_create','maintenance_list') or jsonb_typeof(p_input) is distinct from 'object' then return null; end if;
 if coalesce(p_input->>'lease_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 select x.id,x.org_id,x.ends_on,x.starts_on into l from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where x.id=(p_input->>'lease_id')::uuid and m.tenant_id=p_actor and m.state='active';
 if not found then return null; end if;
 if p_operation='maintenance_list' then return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'state',r.state,'created_at',r.created_at) order by r.created_at,r.id) from public.ly_n5_maintenance_request r where r.lease_id=l.id and r.org_id=l.org_id and r.tenant_id=p_actor),'[]'::jsonb)); end if;
 if l.starts_on>(now() at time zone 'Africa/Douala')::date or l.ends_on<(now() at time zone 'Africa/Douala')::date or exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id) then return null; end if;
 if coalesce(p_input->>'event_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 eid:=(p_input->>'event_id')::uuid; ttl:=trim(p_input->>'title'); descr:=trim(p_input->>'description');
 if ttl is null or descr is null or length(ttl) not between 1 and 120 or length(descr) not between 10 and 2000 then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5:'||eid::text,0));
 select * into existing from public.ly_n5_maintenance_request where id=eid;
 if found then
  if existing.tenant_id<>p_actor or existing.lease_id<>l.id or existing.title<>ttl or existing.description<>descr then return null; end if;
  return jsonb_build_object('ok',true,'id',existing.id,'state',existing.state);
 end if;
 next_state:=case when public.ly_bill_active(l.org_id) then 'received' else 'awaiting_landlord_reactivation' end;
 insert into public.ly_n5_maintenance_request(id,org_id,lease_id,tenant_id,title,description,state) values(eid,l.org_id,l.id,p_actor,ttl,descr,next_state);
 return jsonb_build_object('ok',true,'id',eid,'state',next_state);
exception when invalid_text_representation then return null;
end $n5$;
revoke all on function public.ly_n5_tenant_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_n5_tenant_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
commit;
