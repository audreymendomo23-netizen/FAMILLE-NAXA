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
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $$
declare a uuid:=(select id from famille_core.applications where code='kiosko');o uuid:='92000000-0000-0000-0000-000000000001';s uuid:='93000000-0000-0000-0000-000000000001';e uuid:='99000000-0000-0000-0000-000000000002';r jsonb;
begin
 perform kiosko_private.post_manual(o,a,s,'99000000-0000-0000-0000-000000000001','open',null,0,0);
 r:=kiosko_private.post_manual(o,a,s,e,'deposit','OM',5000,1);
 if (r->>'cash_after')::bigint<>55000 or (r->>'om_after')::bigint<>45000 or r->>'status'<>'recorded_unverified' then raise exception 'deposit invariant';end if;
 if r is distinct from kiosko_private.post_manual(o,a,s,e,'deposit','OM',5000,1) then raise exception 'replay invariant';end if;
 begin perform kiosko_private.post_manual(o,a,s,e,'deposit','OM',5001,1);raise exception 'expected conflict';exception when unique_violation then null;end;
 begin perform kiosko_private.post_manual(o,a,s,'99000000-0000-0000-0000-000000000003','withdrawal','MTN',999999,2);raise exception 'expected insufficiency';exception when invalid_parameter_value then null;end;
 begin perform kiosko_private.post_manual(o,a,s,'99000000-0000-0000-0000-000000000004','withdrawal','MTN',10,1);raise exception 'expected stale version';exception when serialization_failure then null;end;
 r:=kiosko_private.read_treasury(o,a,s);if (r->>'version')::bigint<>2 or (r->>'cash')::bigint<>55000 then raise exception 'rollback invariant';end if;
 begin perform kiosko_private.post_manual(o,a,s,'99000000-0000-0000-0000-000000000005','close',null,54900,2);raise exception 'expected variance reason';exception when invalid_parameter_value then null;end;
 begin perform kiosko_private.close_with_reason(o,a,s,'99000000-0000-0000-0000-000000000005',54900,2,'invalid');raise exception 'expected invalid reason';exception when invalid_parameter_value then null;end;
 r:=kiosko_private.close_with_reason(o,a,s,'99000000-0000-0000-0000-000000000005',54900,2,'investigation_pending');
 if r->>'variance_reason'<>'investigation_pending' or r is distinct from kiosko_private.close_with_reason(o,a,s,'99000000-0000-0000-0000-000000000005',54900,2,'investigation_pending') then raise exception 'reason replay invariant';end if;
 begin perform kiosko_private.close_with_reason(o,a,s,'99000000-0000-0000-0000-000000000005',54900,2,'count_error');raise exception 'expected reason conflict';exception when unique_violation then null;end;
 if (r->>'variance')::bigint<>-100 or (r->>'cash_after')::bigint<>55000 then raise exception 'count invariant';end if;
 begin perform kiosko_private.read_treasury(o,a,'93000000-0000-0000-0000-000000000099');raise exception 'expected site denial';exception when insufficient_privilege then null;end;
 begin perform cash from kiosko_private.treasury;raise exception 'expected direct access denial';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{}',true);
 begin perform kiosko_private.read_treasury(o,a,s);raise exception 'expected claim denial';exception when insufficient_privilege then null;end;
end $$;
reset role;
delete from auth.sessions where id='97000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $revocation$
begin
 begin
  perform kiosko_private.read_treasury('92000000-0000-0000-0000-000000000001',(select id from famille_core.applications where code='kiosko'),'93000000-0000-0000-0000-000000000001');
  raise exception 'expected revoked session denial';
 exception when insufficient_privilege then null;
 end;
end;
$revocation$;
reset role;
rollback;
