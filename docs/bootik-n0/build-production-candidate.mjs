// Deterministic release candidate assembled from the existing qualified SQL order.
import {readFileSync} from 'node:fs';
import {splitNetworkSource} from './network-incremental.mjs';
import {splitIdentitySource} from './identity-incremental.mjs';
const mode=process.argv.slice(2);
if(mode.length&&!(mode.length===1&&['--rehearse-pre-network','--rehearse-pre-identity'].includes(mode[0])))throw Error('INVALID_BUILD_MODE');
const preNetwork=mode[0]==='--rehearse-pre-network'?splitNetworkSource(readFileSync(new URL('../../supabase/drafts/bootik_stock_events.sql',import.meta.url),'utf8'),readFileSync(new URL('./stock-event-grants.sql',import.meta.url),'utf8')):null;
const preIdentity=mode[0]==='--rehearse-pre-identity'?splitIdentitySource(readFileSync(new URL('../../supabase/drafts/bootik_auth.sql',import.meta.url),'utf8'),readFileSync(new URL('./runtime-grants.sql',import.meta.url),'utf8')):null;
const files=[
  "supabase/drafts/bootik_v1.sql",
  "supabase/drafts/bootik_operations.sql",
  "supabase/drafts/bootik_auth.sql",
  "docs/bootik-n0/runtime-grants.sql",
  "supabase/drafts/bootik_payments.sql",
  "docs/bootik-n0/payment-grants.sql",
  "supabase/drafts/bootik_stock_events.sql",
  "docs/bootik-n0/stock-event-grants.sql",
  "supabase/drafts/bootik_finance.sql",
  "supabase/drafts/bootik_management.sql",
  "supabase/drafts/bootik_people.sql",
  "supabase/drafts/bootik_credit.sql",
  "supabase/drafts/bootik_returns.sql",
  "supabase/drafts/bootik_loyalty.sql",
  "supabase/drafts/bootik_staff.sql",
  "supabase/drafts/bootik_engagement.sql"
];
const roles=new Set(["bootik_runtime","bootik_security_runtime","bootik_provision_runtime","bootik_payment_runtime","bootik_refund_runtime"]);
const seen=new Set();
const parts=files.map(path=>{
 let sql=preIdentity&&path==='supabase/drafts/bootik_auth.sql'?preIdentity.baseSql:preIdentity&&path==='docs/bootik-n0/runtime-grants.sql'?preIdentity.baseGrants:preNetwork&&path==='supabase/drafts/bootik_stock_events.sql'?preNetwork.baseSql:preNetwork&&path==='docs/bootik-n0/stock-event-grants.sql'?preNetwork.baseGrants:readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 if(path.startsWith('supabase/drafts/')){
  if((sql.match(/^begin;\s*$/gmi)||[]).length!==1||(sql.match(/^commit;\s*$/gmi)||[]).length!==1)throw Error('Unexpected transaction: '+path);
  sql=sql.replace(/^begin;\s*$/mi,'').replace(/^commit;\s*$/mi,'');
 }else{
  sql=sql.replace(/^create role (bootik_[a-z_]+) login password '[^']+';\s*$/gmi,(_,role)=>{
   if(!roles.has(role)||seen.has(role))throw Error('Unexpected role: '+role);
   seen.add(role);
   return 'create role '+role+' nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;';
  });
 }
 if(/^\s*(?:create|alter)\s+role\s+.*\bpassword\b/im.test(sql)||/bootik-[a-z-]*test-only/i.test(sql))throw Error('Fixture credential found in '+path);
 return '-- Source: '+path+'\n'+sql;
});
if(seen.size!==roles.size)throw Error('Role set changed');
let checks=readFileSync(new URL('./production-isolation.sql',import.meta.url),'utf8');
if(preIdentity){
 // Legacy fixture lacks Identity V2 objects by design. Retain all other isolation checks.
 checks=checks.replace(/^ if not has_function_privilege\('bootik_runtime','bootik\.bk_reserve_activation_attempt[^\n]*\n/m,'')
 .replace(/^ if has_any_column_privilege\('bootik_runtime','bootik\.bk_retired_identifiers[^\n]*\n/m," if has_column_privilege('bootik_security_runtime','bootik.bk_credentials','verifier_hex','SELECT') then raise exception 'BOOTIK_ALIAS_ROLE_SCOPE';end if;\n");
 if(checks.includes('bk_reserve_activation_attempt')||checks.includes('bk_retired_identifiers'))throw Error('LEGACY_ISOLATION_FIXTURE_DRIFT');
}
process.stdout.write('begin;\n'+parts.join('\n\n')+'\n'+checks+'\ncommit;\n');
