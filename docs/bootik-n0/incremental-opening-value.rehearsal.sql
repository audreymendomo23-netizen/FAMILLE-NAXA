-- CI only: simulate the verified old function on an isolated database.
\set ON_ERROR_STOP on
create temporary table f01_import_before as
select oid,proowner,proacl,prosecdef,proconfig,prosrc from pg_proc where oid='bootik.bk_apply_stock_import(uuid,uuid,uuid,uuid,uuid,uuid,jsonb)'::regprocedure;
create temporary table f01_rows_before as select count(*) as total,coalesce(md5(string_agg(to_jsonb(t)::text,',' order by id)),md5('')) as fingerprint from bootik.bk_stock_imports t;
create or replace function bootik.bk_apply_stock_import(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_batch uuid,p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare previous bootik.bk_stock_imports%rowtype;j jsonb;item uuid;balance uuid;version text;qty numeric;report jsonb:='[]'::jsonb;u text;
begin
 perform bootik.bk_assert_scope(p_org,p_app,p_actor,p_site,true);
 if not bootik.bk_can_access_activity(p_org,p_app,p_actor,p_site,p_activity) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 select a.universe_code into u from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.id=p_activity and a.organization_id=p_org and a.app_id=p_app and a.status='active' and al.location_id=p_site;
 if not found or not bootik.bk_has_entitlement(p_org,p_app,u) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 if p_batch is null or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 30 then raise exception 'BOOTIK_IMPORT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':import:'||p_batch::text,0));
 select * into previous from bootik.bk_stock_imports where id=p_batch and organization_id=p_org and app_id=p_app;
 if found then
  if (previous.actor,previous.location_id,previous.activity_id,previous.rows) is distinct from (p_actor,p_site,p_activity,p_rows) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;
  return previous.result;
 end if;
 for j in select value from jsonb_array_elements(p_rows) loop
  qty:=(j->>'quantity')::numeric;
  if j->>'status' is distinct from 'create' or qty is null or qty<0 or qty>1000000000 or qty<>round(qty,6) then raise exception 'BOOTIK_IMPORT_INVALID';end if;
  item:=bootik.bk_create_master(p_org,p_app,p_actor,p_site,p_activity,gen_random_uuid(),'item',j->'data');
  select id,updated_at::text into balance,version from bootik.bk_inventory_balances where item_id=item and organization_id=p_org and app_id=p_app and location_id=p_site;
  if not found then raise exception 'BOOTIK_IMPORT_INVALID';end if;
  if qty>0 then perform bootik.bk_record_stock_event(p_org,p_app,p_actor,p_site,balance,gen_random_uuid(),'opening',qty,version,'Import initial '||p_batch::text);end if;
  report:=report||jsonb_build_array(jsonb_build_object('row',j->'row','item_id',item,'balance_id',balance,'quantity',qty));
 end loop;
 insert into bootik.bk_stock_imports(id,organization_id,app_id,actor,location_id,activity_id,rows,result) values(p_batch,p_org,p_app,p_actor,p_site,p_activity,p_rows,report);
 return report;
end $$;
\ir incremental-opening-value.candidate.sql
\ir incremental-opening-value.candidate.sql
do $verify$
begin
 if not exists(select 1 from pg_proc p join f01_import_before b on p.oid=b.oid where p.proowner=b.proowner and p.proacl is not distinct from b.proacl and p.prosecdef=b.prosecdef and p.proconfig=b.proconfig and p.prosrc=b.prosrc) then raise exception 'BOOTIK_INCREMENTAL_RESTORE_MISMATCH';end if;
 if not exists(select 1 from f01_rows_before b cross join (select count(*) as total,coalesce(md5(string_agg(to_jsonb(t)::text,',' order by id)),md5('')) as fingerprint from bootik.bk_stock_imports t) a where a.total=b.total and a.fingerprint=b.fingerprint) then raise exception 'BOOTIK_IMPORT_HISTORY_CHANGED';end if;
end $verify$;
select 'BOOTIK_OPENING_INCREMENTAL_REHEARSAL_PASS' as proof;
