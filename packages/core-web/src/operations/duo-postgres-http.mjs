import {createCommandHttp} from './duo-command-http.mjs';
import {executeCommand} from './duo-command-executor.mjs';
import {resolveIdentity} from './duo-identity-postgres.mjs';
import {createPostgresRepository} from './duo-postgres-repository.mjs';
// Dedicated server-side Supabase Auth client and least-privilege PostgreSQL pool are host dependencies.
export async function verifySupabaseClaims({client,token,issuer,now}={}){
 if(!client||typeof client.auth?.getClaims!=='function'||typeof token!=='string'||!token||typeof issuer!=='string'||!issuer.startsWith('https://')||!Number.isSafeInteger(now)||now<0)return null;
 const {data,error}=await client.auth.getClaims(token);const c=data?.claims;
 const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
 if(error||!c||c.iss!==issuer||!(c.aud==='authenticated'||Array.isArray(c.aud)&&c.aud.includes('authenticated'))||c.role!=='authenticated'||c.is_anonymous!==false||!uuid(c.sub)||!uuid(c.session_id)||!Number.isSafeInteger(c.exp)||c.exp<=Math.floor(now/1000))return null;
 return {verified:true,sub:c.sub,session_id:c.session_id,exp:c.exp};
}
export function createIdentityBoundCommandHttp({appId,authClient,pool,issuer,handlers,clock=Date.now}={}){
 if(!['naxa-hotel','campus237'].includes(appId)||typeof authClient?.auth?.getClaims!=='function'||typeof pool?.connect!=='function'||typeof issuer!=='string'||!handlers)throw Error('IDENTITY_HTTP_CONFIGURATION');
 return req=>{
  // All mutable authentication context is request-local, not shared between concurrent requests.
  let claims=null;
  const authenticate=async(token,app,command)=>{
   if(app!==appId)return null;claims=await verifySupabaseClaims({client:authClient,token,issuer,now:clock()});if(!claims)return null;
   const db=await pool.connect();try{return await resolveIdentity(db,claims,command,clock())}finally{db.release()}
  };
  const repository={transaction(run){if(!claims)throw Error('AUTH_REQUIRED');return createPostgresRepository({pool,claims,clock}).transaction(run)}};
  return createCommandHttp({appId,authenticate,execute:executeCommand,repository,handlers,clock})(req);
 };
}
