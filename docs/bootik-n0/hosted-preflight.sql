-- BOOTIK F01: read-only hosted preflight, not a migration or a GO decision.
-- Run as an authorized database auditor. No credentials or individual data returned.
begin transaction read only;
with tables as (
 select c.relname,c.relrowsecurity,c.relforcerowsecurity
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='bootik' and c.relkind='r'
), funcs as (
 select p.proname,pg_get_functiondef(p.oid) as definition
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='bootik' and p.prokind='f'
 and p.proname in ('bk_apply_stock_import','bk_network_trade','bk_network_invitation','bk_complete_setup','bk_reserve_activation_attempt')
), checks as (
 select 'schema_present' as control,exists(select 1 from tables) as passed
 union all select 'all_tables_force_rls',exists(select 1 from tables) and not exists(select 1 from tables where not relrowsecurity or not relforcerowsecurity)
 union all select 'identity_v2_activation',exists(select 1 from funcs where proname='bk_reserve_activation_attempt') and exists(select 1 from funcs where proname='bk_complete_setup')
 union all select 'identity_v2_retired_identifiers',exists(select 1 from tables where relname='bk_retired_identifiers')
 union all select 'stock_import_opening_value',exists(select 1 from funcs where proname='bk_apply_stock_import' and definition like '%opening_value_fcfa%')
 union all select 'network_invitation',exists(select 1 from funcs where proname='bk_network_invitation')
 union all select 'network_trade',exists(select 1 from funcs where proname='bk_network_trade')
 union all select 'network_settlements',exists(select 1 from tables where relname='bk_trade_settlements')
 union all select 'runtime_roles_no_elevated_privileges',(select count(*)=5 from pg_roles where rolname in ('bootik_runtime','bootik_security_runtime','bootik_provision_runtime','bootik_payment_runtime','bootik_refund_runtime') and not rolsuper and not rolcreatedb and not rolcreaterole and not rolreplication and not rolbypassrls and not rolinherit)
)
select control,passed from checks order by control;
rollback;
