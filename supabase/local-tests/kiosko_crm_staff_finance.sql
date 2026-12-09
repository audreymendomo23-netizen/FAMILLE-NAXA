\set ON_ERROR_STOP on
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare o uuid:='92000000-0000-0000-0000-000000000001';a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';c uuid:='99000000-0000-0000-0000-000000000040';e uuid:='99000000-0000-0000-0000-000000000041';p uuid:='99000000-0000-0000-0000-000000000042';h uuid:='99000000-0000-0000-0000-000000000043';i uuid:='99000000-0000-0000-0000-000000000044';x uuid:='99000000-0000-0000-0000-000000000045';r jsonb;t jsonb;
begin
 t:=kiosko_private.read_treasury(o,a,s);
 perform kiosko_private.create_customer(o,a,s,c,'Client fictif',10000);
 r:=kiosko_private.post_credit(o,a,s,e,c,'credit',6000,'credit-1',0);
 if (r->>'balance_after')::bigint<>6000 then raise exception 'credit balance';end if;
 if r is distinct from kiosko_private.post_credit(o,a,s,e,c,'credit',6000,'credit-1',0) then raise exception 'credit replay';end if;
 begin perform kiosko_private.post_credit(o,a,s,p,c,'credit',5000,'credit-2',1);raise exception 'limit accepted';exception when invalid_parameter_value then null;end;
 begin perform kiosko_private.post_credit(o,a,s,p,c,'repay',7000,'repay-1',1);raise exception 'overpayment accepted';exception when invalid_parameter_value then null;end;
 r:=kiosko_private.post_credit(o,a,s,p,c,'repay',2000,'repay-1',1);
 if (r->>'balance_after')::bigint<>4000 then raise exception 'repayment balance';end if;
 perform kiosko_private.create_staff_profile(o,a,s,h,'Agent fictif');
 begin perform kiosko_private.post_attendance(o,a,s,i,h,'out',0);raise exception 'out before in';exception when invalid_parameter_value then null;end;
 r:=kiosko_private.post_attendance(o,a,s,i,h,'in',0);
 if r is distinct from kiosko_private.post_attendance(o,a,s,i,h,'in',0) then raise exception 'attendance replay';end if;
 perform kiosko_private.post_attendance(o,a,s,'99000000-0000-0000-0000-000000000046',h,'out',1);
 perform kiosko_private.declare_expense(o,a,s,x,300,'expense-1','transport');
 r:=kiosko_private.management_summary(o,a,s);
 if r->>'outstanding_credit_xaf'<>'4000' or r->>'declared_expenses_xaf'<>'300' or r->>'profit_xaf' is not null then raise exception 'management summary';end if;
 if t is distinct from kiosko_private.read_treasury(o,a,s) then raise exception 'declarations altered float';end if;
 begin perform outstanding from kiosko_private.customers;raise exception 'direct data access';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{}',true);
 begin perform kiosko_private.management_summary(o,a,s);raise exception 'scope denied expected';exception when insufficient_privilege then null;end;
end;
$test$;
reset role;
rollback;
