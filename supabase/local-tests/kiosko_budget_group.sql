\set ON_ERROR_STOP on
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare o uuid:='92000000-0000-0000-0000-000000000001';a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';e uuid:='99000000-0000-0000-0000-000000000070';d date:=(now() at time zone 'Africa/Douala')::date;m date:=date_trunc('month',d)::date;r jsonb;
begin
 r:=kiosko_private.create_budget(o,a,s,e,m,'transport',10000);
 if r is distinct from kiosko_private.create_budget(o,a,s,e,m,'transport',10000) then raise exception 'budget replay';end if;
 begin perform kiosko_private.create_budget(o,a,s,e,m,'transport',20000);raise exception 'changed budget replay';exception when unique_violation then null;end;
 perform kiosko_private.declare_expense(o,a,s,'99000000-0000-0000-0000-000000000071',3000,'budget-test','transport');
 r:=kiosko_private.budget_report(o,a,s,m);
 if not exists(select 1 from jsonb_array_elements(r->'lines') x where x->>'category'='transport' and x->>'remaining_xaf'='7000') then raise exception 'budget variance';end if;
 if not exists(select 1 from jsonb_array_elements(r->'lines') x where x->>'category'='rent' and x->>'budget_xaf' is null) then raise exception 'missing budget fabricated';end if;
 r:=kiosko_private.group_summary(o,a,d,d);
 if r->>'complete_scope'<>'true' or r->>'declared_expenses_xaf'<>'3000' or r->>'profit_xaf' is not null then raise exception 'group invariant: %',r;end if;
end;
$test$;
reset role;
insert into famille_core.locations(id,organization_id,code,name) values('93000000-0000-0000-0000-000000000099','92000000-0000-0000-0000-000000000001','UNCONFIG','Unconfigured test');
set role authenticated;
do $test$
declare r jsonb;d date:=(now() at time zone 'Africa/Douala')::date;
begin
 r:=kiosko_private.group_summary('92000000-0000-0000-0000-000000000001',(select id from famille_core.applications where code='kiosko'),d,d);
 if r->>'complete_scope'<>'false' or r->>'declared_sales_xaf' is not null or r->>'sites_covered'<>'1' then raise exception 'partial group fabricated: %',r;end if;
end;
$test$;
reset role;
rollback;
