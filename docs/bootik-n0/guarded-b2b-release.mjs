import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const source=readFileSync(new URL("./b2b-delivery-documents.candidate.sql",import.meta.url),"utf8");
const sha=createHash("sha256").update(source).digest("hex");
if(sha!=="b23aff401729c85a258a2feb2e32cf04977a989dad17bcd64351173a1f9f6468")throw Error("Unreviewed B2B candidate");
if(process.argv.length!==2)throw Error("No arguments expected");
const begin=/^begin;$/m, end=/^commit;$/m;
if(source.split(begin).length!==2||source.split(end).length!==2)throw Error("Expected unique transaction");
const before=`
set local lock_timeout='5s';
set local statement_timeout='90s';
do $guard$
begin
 if current_user<>'postgres' or current_setting('server_version_num')::int/10000<>17 then raise exception 'BOOTIK_OPERATOR_VERSION';end if;
 if not has_schema_privilege(current_user,'bootik_rpc_private','CREATE WITH GRANT OPTION')
    or not has_table_privilege(current_user,'bootik.bk_trade_fulfillment','TRIGGER')
    or pg_has_role(current_user,'bootik_runtime','SET') or has_schema_privilege('bootik_runtime','bootik_rpc_private','CREATE')
    or not exists(select 1 from pg_auth_members where roleid='bootik_runtime'::regrole and member=current_user::regrole
       and grantor='supabase_admin'::regrole and admin_option and not inherit_option and not set_option)
    or (select count(*) from pg_auth_members where roleid='bootik_runtime'::regrole and member=current_user::regrole)<>1
    or not exists(select 1 from pg_roles where rolname='bootik_runtime' and not rolsuper and not rolbypassrls)
 then raise exception 'BOOTIK_ROLE_BASELINE';end if;
 if not exists(select 1 from pg_proc where oid=to_regprocedure('bootik_rpc_private.bk_r129(uuid,uuid,uuid,uuid)') and proowner='bootik_runtime'::regrole and prosecdef)
    or to_regprocedure('bootik.bk_resource_activity_access(uuid,uuid,uuid,uuid,uuid)') is null
    or not has_function_privilege('bootik_runtime','bootik.bk_resource_activity_access(uuid,uuid,uuid,uuid,uuid)','EXECUTE')
    or exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='bootik' and c.relkind='r' and c.relname like 'bk_b2b_%')
    or (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname ~ '^bootik_rpc_bk_r[0-9]+$')<>129
    or to_regprocedure('bootik_rpc_private.bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb)') is not null
 then raise exception 'BOOTIK_SCHEMA_BASELINE';end if;
end $guard$;
grant bootik_runtime to postgres with admin false, inherit false, set true granted by postgres;
grant create on schema bootik_rpc_private to bootik_runtime;
`;
const after=`
revoke create on schema bootik_rpc_private from bootik_runtime;
revoke bootik_runtime from postgres granted by postgres;
do $guard$
declare pub oid:=to_regprocedure('public.bootik_rpc_bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb)');
priv oid:=to_regprocedure('bootik_rpc_private.bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb)');
begin
 if pg_has_role(current_user,'bootik_runtime','SET') or has_schema_privilege('bootik_runtime','bootik_rpc_private','CREATE')
    or not exists(select 1 from pg_auth_members where roleid='bootik_runtime'::regrole and member=current_user::regrole
       and grantor='supabase_admin'::regrole and admin_option and not inherit_option and not set_option)
    or (select count(*) from pg_auth_members where roleid='bootik_runtime'::regrole and member=current_user::regrole)<>1
 then raise exception 'BOOTIK_TRANSIENT_GRANT_NOT_RESTORED';end if;
 if not exists(select 1 from pg_proc where oid=priv and proowner='bootik_runtime'::regrole and prosecdef)
    or not exists(select 1 from pg_roles where rolname='bootik_runtime' and not rolsuper and not rolbypassrls)
    or not exists(select 1 from pg_proc where oid=pub and not prosecdef)
    or not (has_function_privilege('service_role',pub,'EXECUTE') and has_function_privilege('service_role',priv,'EXECUTE'))
    or has_function_privilege('anon',pub,'EXECUTE') or has_function_privilege('authenticated',pub,'EXECUTE')
    or has_function_privilege('anon',priv,'EXECUTE') or has_function_privilege('authenticated',priv,'EXECUTE')
 then raise exception 'BOOTIK_RPC_BOUNDARY';end if;
 if not coalesce((select array_agg(c.relname::text order by c.relname)=array[
 'bk_b2b_billing_documents','bk_b2b_delivery_proofs','bk_b2b_delivery_routes','bk_b2b_delivery_stops',
 'bk_b2b_logistics_discrepancies','bk_b2b_logistics_documents','bk_b2b_logistics_headers',
 'bk_b2b_logistics_paper_copies','bk_b2b_logistics_signatures'] and bool_and(c.relrowsecurity and c.relforcerowsecurity)
 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='bootik' and c.relkind='r' and c.relname like 'bk_b2b_%'),false)
 then raise exception 'BOOTIK_RLS_INVENTORY';end if;
end $guard$;
notify pgrst, 'reload schema';
`;
process.stdout.write(source.replace(begin,()=>"begin;\n"+before).replace(end,()=>after+"\ncommit;"));
