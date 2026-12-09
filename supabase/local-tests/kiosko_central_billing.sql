\set ON_ERROR_STOP on
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare a uuid:=(select id from famille_core.applications where code='kiosko');o uuid:='92000000-0000-0000-0000-000000000001';r jsonb;
begin
 r:=kiosko_private.billing_snapshot(o,a);
 if r->>'source'<>'famille_core' or r->>'workspace_allowed'<>'true' or jsonb_array_length(r->'subscriptions')<>1 then raise exception 'billing snapshot: %',r;end if;
 begin perform kiosko_private.billing_snapshot('92000000-0000-0000-0000-000000000099',a);raise exception 'foreign org accepted';exception when insufficient_privilege then null;end;
end;
$test$;
reset role;
update famille_core.subscriptions set status='expired' where app_id=(select id from famille_core.applications where code='kiosko');
set role authenticated;
do $test$
declare a uuid:=(select id from famille_core.applications where code='kiosko');o uuid:='92000000-0000-0000-0000-000000000001';r jsonb;
begin
 r:=kiosko_private.billing_snapshot(o,a);
 if r->>'workspace_allowed'<>'false' or r->'subscriptions'->0->>'status'<>'expired' then raise exception 'expired snapshot: %',r;end if;
 begin perform kiosko_private.read_treasury(o,a,'93000000-0000-0000-0000-000000000001');raise exception 'expired access accepted';exception when insufficient_privilege then null;end;
end;
$test$;
reset role;
rollback;
