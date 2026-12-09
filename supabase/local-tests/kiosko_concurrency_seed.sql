\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email) values
 ('91000000-0000-0000-0000-000000000001','kiosko-user@x.invalid'),
 ('91000000-0000-0000-0000-000000000002','campus237-user@x.invalid')
on conflict(id) do nothing;
insert into famille_core.identities(user_id,display_name)
 values('91000000-0000-0000-0000-000000000001','Kiosko User'),
       ('91000000-0000-0000-0000-000000000002','Campus237 User')
on conflict(user_id) do nothing;

insert into famille_core.organizations(id,legal_name,organization_type,created_by)
 values('92000000-0000-0000-0000-000000000001','Multi App Org','retail','91000000-0000-0000-0000-000000000001')
on conflict(id) do nothing;

insert into famille_core.organization_apps(organization_id,app_id,status)
 select '92000000-0000-0000-0000-000000000001',id,'active'
 from famille_core.applications where code in ('kiosko','campus237')
on conflict do nothing;

insert into famille_core.locations(id,organization_id,code,name)
 values('93000000-0000-0000-0000-000000000001','92000000-0000-0000-0000-000000000001','MAIN','Main location')
on conflict(id) do nothing;

insert into famille_core.client_app_access(user_id,app_id,status)
 select x.uid,a.id,'granted' from (values
  ('91000000-0000-0000-0000-000000000001'::uuid,'kiosko'::text),
  ('91000000-0000-0000-0000-000000000002'::uuid,'campus237'::text)
 ) x(uid,code) join famille_core.applications a on a.code=x.code
on conflict(user_id,app_id) do nothing;

insert into famille_core.memberships(id,user_id,organization_id,app_id,status,joined_at)
 select x.mid,x.uid,'92000000-0000-0000-0000-000000000001',a.id,'active',now()
 from (values
  ('94000000-0000-0000-0000-000000000001'::uuid,'91000000-0000-0000-0000-000000000001'::uuid,'kiosko'::text),
  ('94000000-0000-0000-0000-000000000002'::uuid,'91000000-0000-0000-0000-000000000002'::uuid,'campus237'::text)
 ) x(mid,uid,code) join famille_core.applications a on a.code=x.code
on conflict(user_id,organization_id,app_id) do nothing;

insert into famille_core.role_assignments(id,membership_id,app_id,organization_id,role_code,status)
 select x.aid,m.id,m.app_id,m.organization_id,'owner','active'
 from (values
  ('95000000-0000-0000-0000-000000000001'::uuid,'94000000-0000-0000-0000-000000000001'::uuid),
  ('95000000-0000-0000-0000-000000000002'::uuid,'94000000-0000-0000-0000-000000000002'::uuid)
 ) x(aid,mid) join famille_core.memberships m on m.id=x.mid
on conflict(id) do nothing;

insert into famille_core.plans(app_id,code,name,amount_fcfa,billing_period)
 select id,'test-plan','Test plan',1000,'monthly' from famille_core.applications
 where code in ('kiosko','campus237') on conflict(app_id,code) do nothing;
insert into famille_core.subscriptions(id,organization_id,app_id,plan_id,status,starts_at,ends_at)
 select case a.code when 'kiosko' then '96000000-0000-0000-0000-000000000001'::uuid else '96000000-0000-0000-0000-000000000002'::uuid end,
 '92000000-0000-0000-0000-000000000001',a.id,p.id,'active',now()-interval '1 day',now()+interval '30 days'
 from famille_core.applications a join famille_core.plans p on p.app_id=a.id and p.code='test-plan'
 where a.code in ('kiosko','campus237') on conflict(id) do nothing;

update famille_core.applications set status='active' where code in ('kiosko','campus237');


update famille_core.organizations set status='active' where id='92000000-0000-0000-0000-000000000001';
insert into kiosko_private.treasury(org_id,app_id,site_id,cash,om,mtn)
 select '92000000-0000-0000-0000-000000000001',id,'93000000-0000-0000-0000-000000000001',50000,50000,50000 from famille_core.applications where code='kiosko';
insert into auth.sessions(id,user_id) values('97000000-0000-0000-0000-000000000001','91000000-0000-0000-0000-000000000001');
commit;
