// Candidate RPC-only BOOTIK gateway. Exact origin remains mandatory.
import {createHash} from 'node:crypto';
import {createBootikService,verifier} from './service.mjs';
import {createEdgeHandler} from './edge-handler.mjs';
import {bootikLegalDocuments} from './legal-documents.mjs';
import {createFixedRpcPool} from './fixed-rpc-pool.mjs';
import catalog from './native-query-catalog.mjs';
const url=Deno.env.get('SUPABASE_URL')??'';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
// Verified BOOTIK production origin. No wildcard or preview origin.
const origin='https://bootik-d7k.pages.dev';
const enabled=Deno.env.get('BOOTIK_RPC_ENABLED')!=='false';
let instance:Promise<any>|null=null;
async function init(){
 const runtime=createFixedRpcPool({role:'runtime',catalog,url,service});
 const security=createFixedRpcPool({role:'security',catalog,url,service});
 await runtime.query("select s.organization_id,s.app_id,s.user_id,m.role,s.expires_at,s.device_session_id,coalesce(pc.requires_change,false) as requires_change from bootik.bk_sessions s join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where s.token_hash=$1 and s.revoked_at is null and s.expires_at>now() and m.active",['0'.repeat(64)]);
 const nil='00000000-0000-0000-0000-000000000000';
 await security.query("select activity_id,kind,threshold_fcfa from bootik.bk_approval_policies where organization_id=$1 and app_id=$2 and location_id=$3 order by activity_id,kind",[nil,nil,nil]);
 await verifier('bootik-runtime-probe','00000000000000000000000000000000');
 return createBootikService(runtime,{enableB2BDeliveryDocs:Deno.env.get('BOOTIK_B2B_DELIVERY_DOCS_ENABLED')==='true',securityDb:security,activationKey:Deno.env.get('BOOTIK_ACTIVATION_KEY')??null,legalDocuments:bootikLegalDocuments,requireLegalDocuments:true,authThrottle:async(identifier:string)=>{
  const bucket=parseInt(createHash('sha256').update(identifier).digest('hex').slice(0,4),16)%4096;
  return (await runtime.query('select bootik.bk_edge_auth_attempt($1) as allowed',[bucket])).rows[0]?.allowed===true;
 }});
}
const getService=()=>{if(!instance)instance=init().catch(e=>{instance=null;throw e});return instance};
const handle=createEdgeHandler({enabled,origin,getService});
Deno.serve(async req=>{
 const path=new URL(req.url).pathname;
 // The central organization RPC replaces only the initial owner route.
 // Do not silently enable the unported legacy family mutation routes.
 if(/\/bootik-gateway\/family-(?:provision|pending|readiness)$/.test(path))return Response.json({error:'ROUTE_CLOSED'},{status:503,headers:{'Cache-Control':'no-store'}});
 if(path.endsWith('/bootik-gateway/healthz')&&req.method==='GET'){
  const incoming=req.headers.get('origin');if(incoming&&incoming!==origin)return Response.json({status:'closed'},{status:403});
  try{if(!enabled)throw Error('closed');await getService();return Response.json({status:'ready',transport:'fixed-rpc-v2-candidate'},{headers:{'Cache-Control':'no-store','Vary':'Origin',...(incoming===origin?{'Access-Control-Allow-Origin':origin}:{})}})}catch{return Response.json({status:'closed'},{status:503,headers:{'Cache-Control':'no-store'}})}
 }
 return handle(req)
});
