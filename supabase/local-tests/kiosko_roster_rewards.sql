\set ON_ERROR_STOP on
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare o uuid:='92000000-0000-0000-0000-000000000001';a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';h uuid:='99000000-0000-0000-0000-000000000050';p uuid:='99000000-0000-0000-0000-000000000051';q uuid:='99000000-0000-0000-0000-000000000052';c uuid:='99000000-0000-0000-0000-000000000053';l uuid:='99000000-0000-0000-0000-000000000054';e uuid:='99000000-0000-0000-0000-000000000055';r jsonb;t jsonb;
begin
 t:=kiosko_private.read_treasury(o,a,s);
 perform kiosko_private.create_staff_profile(o,a,s,h,'Agent planning fictif');
 r:=kiosko_private.publish_shift(o,a,s,p,h,'2026-12-10 08:00+01','2026-12-10 16:00+01',30);
 if r is distinct from kiosko_private.publish_shift(o,a,s,p,h,'2026-12-10 08:00+01','2026-12-10 16:00+01',30) then raise exception 'shift replay';end if;
 begin perform kiosko_private.publish_shift(o,a,s,q,h,'2026-12-10 12:00+01','2026-12-10 17:00+01',0);raise exception 'overlap accepted';exception when invalid_parameter_value then null;end;
 r:=kiosko_private.cancel_shift(o,a,s,p,'Changement planning');
 if r->>'status'<>'cancelled' then raise exception 'cancel invariant';end if;
 perform kiosko_private.publish_shift(o,a,s,q,h,'2026-12-10 12:00+01','2026-12-10 17:00+01',0);
 r:=kiosko_private.prepare_pay(o,a,s,e,h,'bonus',3000,'prime-test');
 if r->>'status'<>'prepared' then raise exception 'prepare invariant';end if;
 begin perform kiosko_private.approve_pay(o,a,s,e);raise exception 'self approval accepted';exception when insufficient_privilege then null;end;
 perform kiosko_private.create_customer(o,a,s,c,'Client fidélité fictif',0);
 r:=kiosko_private.define_loyalty(o,a,s,l,1000,1,90,'test-v1');
 if r->>'status'<>'candidate_no_award' then raise exception 'loyalty prematurely active';end if;
 r:=kiosko_private.record_loyalty_consent(o,a,s,'99000000-0000-0000-0000-000000000056',c,l,true);
 if r->>'consent'<>'true' then raise exception 'consent invariant';end if;
 perform kiosko_private.record_loyalty_consent(o,a,s,'99000000-0000-0000-0000-000000000057',c,l,false);
 if t is distinct from kiosko_private.read_treasury(o,a,s) then raise exception 'planning or reward altered funds';end if;
 begin perform amount from kiosko_private.pay_preparations;raise exception 'direct pay access';exception when insufficient_privilege then null;end;
end;
$test$;
reset role;
insert into famille_core.client_app_access(user_id,app_id,status) select '91000000-0000-0000-0000-000000000002',id,'granted' from famille_core.applications where code='kiosko';
insert into famille_core.memberships(id,user_id,organization_id,app_id,status) select '94000000-0000-0000-0000-000000000005','91000000-0000-0000-0000-000000000002','92000000-0000-0000-0000-000000000001',id,'active' from famille_core.applications where code='kiosko';
insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code) select id,app_id,organization_id,'owner' from famille_core.memberships where id='94000000-0000-0000-0000-000000000005';
insert into auth.sessions(id,user_id) values('97000000-0000-0000-0000-000000000005','91000000-0000-0000-0000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000005','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $approval$
declare o uuid:='92000000-0000-0000-0000-000000000001';a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';e uuid:='99000000-0000-0000-0000-000000000055';r jsonb;t jsonb;
begin
 t:=kiosko_private.read_treasury(o,a,s);
 r:=kiosko_private.approve_pay(o,a,s,e);
 if r->>'status'<>'approved' or r->>'reviewer'<>'91000000-0000-0000-0000-000000000002' then raise exception 'approval invariant';end if;
 if r is distinct from kiosko_private.approve_pay(o,a,s,e) then raise exception 'approval replay';end if;
 if t is distinct from kiosko_private.read_treasury(o,a,s) then raise exception 'approval paid money';end if;
end;
$approval$;
reset role;
rollback;
