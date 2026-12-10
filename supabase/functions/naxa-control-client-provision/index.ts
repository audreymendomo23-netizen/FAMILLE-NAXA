import {createClientProvisionHandler} from './handler.mjs';
import {configureGrilladV2Issuer} from './identity-v2-runtime.mjs';
const previousApps=(Deno.env.get('NAXA_CONTROL_CLIENT_APPS')??'naxa-services')
 .split(',').map(code=>code.trim()).filter(code=>code==='naxa-services');
const nativeApps=(Deno.env.get('NAXA_CONTROL_NATIVE_CLIENT_APPS')??'')
 .split(',').map(code=>code.trim());
const grilladAlias=Deno.env.get('NAXA_CONTROL_GRILLAD_ALIAS')==='true';
// The independent end-user gateway and recovery must be qualified before enabling this flag.
// A malformed or unavailable V2 configuration must never affect historical provisioning.
const requireGrilladV2=Deno.env.get('NAXA_CONTROL_IDENTITY_V2_GRILLAD')==='true';
let identityV2Adapters = {};
if(requireGrilladV2&&grilladAlias&&nativeApps.includes('grillad')){
 let close: (()=>Promise<unknown>)|undefined;
 try{
  const connection=Deno.env.get('NAXA_GRILLAD_V2_ISSUER_DB_URL');
  const keyHex=Deno.env.get('NAXA_GRILLAD_V2_HMAC_KEY');
  if(!connection||!keyHex)throw Error('V2_CONFIG');
  const dsn=new URL(connection);
  if(!['postgres:','postgresql:'].includes(dsn.protocol)||!/^naxa_grillad_v2_issuer_runtime(?:\.[a-z0-9]+)?$/.test(decodeURIComponent(dsn.username)))throw Error('V2_ROLE_CONFIG');
  const {default:postgres}=await import('npm:postgres@3.4.7');
  const sql=postgres(connection,{max:1,prepare:false,ssl:{rejectUnauthorized:true},connect_timeout:5,idle_timeout:10});
  close=()=>sql.end({timeout:1});
  const rows=await sql`select current_user='naxa_grillad_v2_issuer_runtime' and
    has_function_privilege(current_user,'naxa_control_private.gr_v2_prepare_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute') and
    has_function_privilege(current_user,'naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute') and
    not has_function_privilege(current_user,'naxa_control_private.activation_v2_exchange(text,text,text)','execute') and
    not has_function_privilege(current_user,'naxa_control_private.gr_v2_finish_verified(uuid)','execute') and
    not has_table_privilege(current_user,'auth.users','select') and
    not has_table_privilege(current_user,'naxa_control_private.activation_v2','select') as ready`;
  if(rows.length!==1||rows[0].ready!==true)throw Error('V2_ROLE_NOT_READY');
  identityV2Adapters=configureGrilladV2Issuer({enabled:true,keyHex,query:async(statement:string,args:string[])=>await sql.unsafe(statement,args)});
 }catch{
  await close?.().catch(()=>{});
  console.warn('Identity V2 GRILLAD issuance unavailable; historical access unchanged.');
 }
}
Deno.serve(createClientProvisionHandler({
 url:Deno.env.get('SUPABASE_URL'),
 anon:Deno.env.get('SUPABASE_ANON_KEY'),
 service:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
 enabledApps:[...previousApps,...nativeApps.filter(code=>code==='bootik'||code==='zipple'||(code==='grillad'&&grilladAlias))],
 bootikConfig:{origin:Deno.env.get('BOOTIK_PROVISION_ORIGIN'),token:Deno.env.get('BOOTIK_FAMILY_PROVISION_TOKEN')},
 grilladAlias,
 identityV2Adapters,
 requiredIdentityV2Apps:requireGrilladV2?['grillad']:[],
}));
