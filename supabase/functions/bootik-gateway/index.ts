// Candidate, closed unless explicitly configured. Runtime files generated from canonical server source.
import pg from 'npm:pg@8.16.3';
import {createBootikService,verifier} from './service.mjs';
import {runtimeConfig,verifyRuntimePools} from './runtime-config.mjs';
import {createEdgeHandler} from './edge-handler.mjs';
import {createHash} from 'node:crypto';
const enabled=Deno.env.get('BOOTIK_EDGE_ENABLED')==='true';
const origin=Deno.env.get('BOOTIK_WEB_ORIGIN')??'';
let servicePromise:Promise<any>|null=null;
async function init(){
 const c=runtimeConfig({NODE_ENV:'production',BOOTIK_WEB_ORIGIN:origin,BOOTIK_DATABASE_URL:Deno.env.get('BOOTIK_DATABASE_URL'),BOOTIK_SECURITY_DATABASE_URL:Deno.env.get('BOOTIK_SECURITY_DATABASE_URL'),BOOTIK_PROVISION_DATABASE_URL:Deno.env.get('BOOTIK_PROVISION_DATABASE_URL'),BOOTIK_FAMILY_PROVISION_TOKEN:Deno.env.get('BOOTIK_FAMILY_PROVISION_TOKEN'),BOOTIK_ACTIVATION_KEY:Deno.env.get('BOOTIK_ACTIVATION_KEY'),BOOTIK_LEGAL_DOCUMENTS_JSON:Deno.env.get('BOOTIK_LEGAL_DOCUMENTS_JSON')});
 const pools:any=Object.fromEntries(Object.entries(c.pools).map(([kind,p]:any)=>[kind,new pg.Pool({...p.options,max:1})]));
 for(const pool of Object.values(pools) as any[])pool.on('error',()=>{});
 try{
  await verifyRuntimePools(pools,c);
  // Probe compatibility of existing scrypt; never weaken credential algorithm.
  await verifier('bootik-runtime-probe','00000000000000000000000000000000');
  return createBootikService(pools.runtime,{securityDb:pools.security,provisionDb:pools.provision,provisionToken:c.token,activationKey:c.activationKey,legalDocuments:c.legalDocuments,requireLegalDocuments:true,authThrottle:async(identifier:string)=>{
   const bucket=parseInt(createHash('sha256').update(identifier).digest('hex').slice(0,4),16)%4096;
   const result=await pools.runtime.query('select bootik.bk_edge_auth_attempt($1) as allowed',[bucket]);
   return result.rows[0]?.allowed===true;
  }});
 }catch(e){await Promise.allSettled((Object.values(pools) as any[]).map(p=>p.end()));throw e}
}
Deno.serve(createEdgeHandler({enabled,origin,getService:()=>{if(!servicePromise)servicePromise=init().catch(e=>{servicePromise=null;throw e});return servicePromise}}));
