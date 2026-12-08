-- BOOTIK F01/F03: read-only hosted preflight, not a migration or a GO decision.
-- Run as an authorized database auditor. No credentials or individual data returned.
begin transaction read only;
with tables as (
 select c.oid,c.relname,c.relrowsecurity,c.relforcerowsecurity
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='bootik' and c.relkind='r'
), funcs as (
 select p.oid,p.proname,p.proconfig,p.prosecdef,oidvectortypes(p.proargtypes) as args,pg_get_functiondef(p.oid) as definition
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='bootik' and p.prokind='f'
 and p.proname in ('bk_apply_stock_import','bk_network_trade','bk_network_invitation','bk_complete_setup','bk_reserve_activation_attempt','bk_consignment_return')
), network_functions as (
 select * from funcs where proname in ('bk_network_invitation','bk_network_trade','bk_consignment_return')
), network_tables as (
 select * from tables where relname in ('bk_network_invitations','bk_trade_settlements','bk_consignment_returns')
), checks as (
 select 'schema_present' as control,exists(select 1 from tables) as passed
 union all select 'all_tables_force_rls',exists(select 1 from tables) and not exists(select 1 from tables where not relrowsecurity or not relforcerowsecurity)
 union all select 'identity_v2_activation',exists(select 1 from funcs where proname='bk_reserve_activation_attempt') and exists(select 1 from funcs where proname='bk_complete_setup')
 union all select 'identity_v2_retired_identifiers',exists(select 1 from tables where relname='bk_retired_identifiers')
 union all select 'stock_import_opening_value',exists(select 1 from funcs where proname='bk_apply_stock_import' and definition like '%opening_value_fcfa%')
 union all select 'network_invitation',exists(select 1 from funcs where proname='bk_network_invitation')
 union all select 'network_trade',exists(select 1 from funcs where proname='bk_network_trade')
 union all select 'network_settlements',exists(select 1 from tables where relname='bk_trade_settlements')
 union all select 'consignment_table_and_function',exists(select 1 from network_tables where relname='bk_consignment_returns') and exists(select 1 from network_functions where proname='bk_consignment_return')
 union all select 'network_function_contract',(select count(*)=3 and count(distinct proname)=3 and coalesce(bool_and(args='uuid, uuid, uuid, uuid, uuid, jsonb' and prosecdef and exists(select 1 from unnest(proconfig) v where replace(v,' ','')='search_path=pg_catalog,bootik')),false) from network_functions)
 union all select 'network_execute_scope',(select count(*)=3 from network_functions) and (select count(*)=8 from pg_roles where rolname in ('bootik_runtime','bootik_security_runtime','bootik_provision_runtime','bootik_payment_runtime','bootik_refund_runtime','anon','authenticated','service_role')) and not exists(
  select 1 from network_functions f cross join pg_roles r
  where r.rolname in ('bootik_runtime','bootik_security_runtime','bootik_provision_runtime','bootik_payment_runtime','bootik_refund_runtime','anon','authenticated','service_role')
  and has_function_privilege(r.oid,f.oid,'EXECUTE') is distinct from (r.rolname='bootik_runtime')
 )
 union all select 'network_table_client_isolation',(select count(*)=3 from network_tables) and (select count(*)=3 from pg_roles where rolname in ('anon','authenticated','service_role')) and not exists(
  select 1 from network_tables t cross join pg_roles r
  where r.rolname in ('anon','authenticated','service_role') and
  (not t.relrowsecurity or not t.relforcerowsecurity or has_table_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,REFERENCES'))
 )
 union all select 'runtime_roles_no_elevated_privileges',(select count(*)=5 from pg_roles where rolname in ('bootik_runtime','bootik_security_runtime','bootik_provision_runtime','bootik_payment_runtime','bootik_refund_runtime') and not rolsuper and not rolcreatedb and not rolcreaterole and not rolreplication and not rolbypassrls and not rolinherit)
)
select control,passed from checks order by control;
rollback;
