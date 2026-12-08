// F01/F02: assemble the existing network tail without recreating BOOTIK.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const marker='create function bootik.bk_network_links(';
export const newTables=['bk_network_invitations','bk_trade_publication_balance','bk_trade_fulfillment','bk_trade_action_receipts','bk_trade_batches','bk_trade_returns','bk_trade_settlements','bk_consignment_returns'];
export const newFunctions=['bk_network_links','bk_network_invitation','bk_network_trade','bk_empty_container_identity','bk_consignment_return'];
const dependencies=['bk_activities','bk_activity_locations','bk_catalog_items','bk_inventory_balances','bk_inventory_movements','bk_members','bk_profile_compatibility_rules','bk_trade_catalog_exposure','bk_trade_links','bk_trade_order_lines','bk_trade_orders'];
const requiredFunctions=['bk_assert_business_scope(uuid,uuid,uuid,uuid,uuid,text)','bk_has_capability(uuid,uuid,text,text)','bk_has_entitlement(uuid,uuid,text)','bk_resource_catalog(uuid,uuid,uuid,uuid,uuid,uuid)'];
const exposed=['bk_network_links(uuid,uuid,uuid,uuid,uuid)','bk_network_invitation(uuid,uuid,uuid,uuid,uuid,jsonb)','bk_network_trade(uuid,uuid,uuid,uuid,uuid,jsonb)','bk_consignment_return(uuid,uuid,uuid,uuid,uuid,jsonb)'];
const arr=v=>'array['+v.map(x=>"'"+x+"'").join(',')+']';
export function splitNetworkSource(sql,grants){
 const i=sql.indexOf(marker);
 if(i<0||i!==sql.lastIndexOf(marker)||!/^commit;\s*$/im.test(sql.slice(i)))throw Error('NETWORK_SOURCE_DRIFT');
 const tail=sql.slice(i).replace(/^commit;\s*$/im,'').trim();
 if(!newTables.every(t=>tail.includes('create table bootik.'+t+'('))||!newFunctions.every(f=>tail.includes('create function bootik.'+f+'(')))throw Error('NETWORK_OBJECT_DRIFT');
 const lines=grants.split('\n'),selected=lines.filter(l=>exposed.some(f=>l==='grant execute on function bootik.'+f+' to bootik_runtime;'));
 if(selected.length!==exposed.length||new Set(selected).size!==exposed.length)throw Error('NETWORK_GRANT_DRIFT');
 return {baseSql:sql.slice(0,i)+'\ncommit;\n',baseGrants:lines.filter(l=>!selected.includes(l)).join('\n'),tail,networkGrants:selected.join('\n')};
}
export function buildNetworkIncremental(sql,grants){
 const {tail,networkGrants}=splitNetworkSource(sql,grants);
 // Deliberately reject mixed/partially installed states. Never drop, rewrite historical rows, or grant table access.
 return `begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $guard$
declare n text;
begin
 foreach n in array ${arr(dependencies)} loop
  if to_regclass('bootik.'||n) is null then raise exception 'BOOTIK_NETWORK_DEPENDENCY_MISSING: %',n; end if;
 end loop;
 foreach n in array ${arr(requiredFunctions)} loop
  if to_regprocedure('bootik.'||n) is null then raise exception 'BOOTIK_NETWORK_DEPENDENCY_MISSING: %',n; end if;
 end loop;
 foreach n in array ${arr(newTables)} loop
  if to_regclass('bootik.'||n) is not null then raise exception 'BOOTIK_NETWORK_ALREADY_OR_PARTIALLY_INSTALLED: %',n; end if;
 end loop;
 if exists(select 1 from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='bootik' and p.proname=any(${arr(newFunctions)})) then raise exception 'BOOTIK_NETWORK_FUNCTION_DRIFT';end if;
 if (select count(*) from pg_roles where rolname in ('bootik_runtime','bootik_security_runtime','bootik_provision_runtime','bootik_payment_runtime','bootik_refund_runtime') and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolreplication and not rolinherit)<>5 then raise exception 'BOOTIK_NETWORK_RUNTIME_DRIFT';end if;
 if exists(select 1 from bootik.bk_trade_orders) then raise exception 'BOOTIK_NETWORK_LEGACY_ORDERS_REQUIRE_RECONCILIATION';end if;
end $guard$;
${tail}
${networkGrants}
do $check$
declare n text; r text; o oid;
begin
 foreach n in array ${arr(newTables)} loop
  o:=to_regclass('bootik.'||n);
  if not exists(select 1 from pg_class where oid=o and relrowsecurity and relforcerowsecurity) then raise exception 'BOOTIK_NETWORK_RLS_MISSING: %',n;end if;
  foreach r in array array['anon','authenticated','service_role','bootik_runtime'] loop
   if has_table_privilege(r,o,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege(r,o,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'BOOTIK_NETWORK_TABLE_EXPOSED: %',n;end if;
  end loop;
 end loop;
 foreach n in array ${arr(exposed)} loop
  o:=to_regprocedure('bootik.'||n);
  if not exists(select 1 from pg_proc where oid=o and prosecdef and exists(select 1 from unnest(proconfig) v where replace(v,' ','')='search_path=pg_catalog,bootik')) then raise exception 'BOOTIK_NETWORK_FUNCTION_CONFIG: %',n;end if;
  foreach r in array array['anon','authenticated','service_role','bootik_runtime','bootik_security_runtime','bootik_provision_runtime','bootik_payment_runtime','bootik_refund_runtime'] loop
   if has_function_privilege(r,o,'EXECUTE') is distinct from (r='bootik_runtime') then raise exception 'BOOTIK_NETWORK_FUNCTION_EXPOSED: %',n;end if;
  end loop;
 end loop;
end $check$;
commit;
`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const sql=readFileSync(new URL('../../supabase/drafts/bootik_stock_events.sql',import.meta.url),'utf8');
 const grants=readFileSync(new URL('./stock-event-grants.sql',import.meta.url),'utf8');
 process.stdout.write(buildNetworkIncremental(sql,grants));
}
