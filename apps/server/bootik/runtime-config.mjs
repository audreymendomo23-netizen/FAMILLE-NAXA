// Runtime boundary: no secret generation, secret logging, database role changes or cloud allocation.
const roleEnv=Object.freeze({runtime:['BOOTIK_DATABASE_URL','bootik_runtime',8],security:['BOOTIK_SECURITY_DATABASE_URL','bootik_security_runtime',2],provision:['BOOTIK_PROVISION_DATABASE_URL','bootik_provision_runtime',2]});
function fail(code){throw Error(code)}
export function runtimeConfig(env){
 const production=env.NODE_ENV==='production';
 const host=env.BOOTIK_BIND_HOST||'127.0.0.1';
 if(!['127.0.0.1','0.0.0.0','::1','::'].includes(host))fail('INVALID_BIND_HOST');
 const port=Number(env.PORT||8787);if(!Number.isInteger(port)||port<1||port>65535)fail('INVALID_PORT');
 const pools={};
 for(const [kind,[key,role,max]] of Object.entries(roleEnv)){
  if(!env[key]){if(production||kind==='runtime')fail('BOOTIK_POOL_REQUIRED_'+kind);continue}
  if(production){
   let url;try{url=new URL(env[key])}catch{fail('BOOTIK_POOL_INVALID_'+kind)}
   if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname||!url.username||!url.password||!url.pathname||url.pathname==='/')fail('BOOTIK_POOL_INVALID_'+kind);
   // Never permit URL options to override our certificate verification or connection identity.
   if([...url.searchParams.keys()].some(k=>/^(ssl|options|user|password|host|hostaddr|port|dbname|database|service|replication)/i.test(k)))fail('BOOTIK_POOL_OPTIONS_'+kind);
  }
  pools[kind]={role,options:{connectionString:env[key],max,connectionTimeoutMillis:8000,idleTimeoutMillis:30000,...(production?{ssl:{rejectUnauthorized:true}}:{})}};
 }
 if(production&&new Set(Object.values(pools).map(p=>p.options.connectionString)).size!==3)fail('BOOTIK_POOL_SEPARATION');
 const token=env.BOOTIK_FAMILY_PROVISION_TOKEN||'';
 const activationKey=env.BOOTIK_ACTIVATION_KEY||null;
 if(activationKey!==null&&!/^[a-f0-9]{64}$/i.test(activationKey))fail('INVALID_BOOTIK_ACTIVATION_KEY');
 const origin=env.BOOTIK_WEB_ORIGIN||'';
 if(production){
  let u;try{u=new URL(origin)}catch{fail('BOOTIK_HTTPS_ORIGIN_REQUIRED')}
  if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password)fail('BOOTIK_HTTPS_ORIGIN_REQUIRED');
  if(token.length<32)fail('BOOTIK_PROVISION_TOKEN_REQUIRED');
 }
 let legalDocuments;try{legalDocuments=JSON.parse(env.BOOTIK_LEGAL_DOCUMENTS_JSON||'[]')}catch{fail('INVALID_LEGAL_CONFIGURATION')}
 if(production&&(!Array.isArray(legalDocuments)||legalDocuments.length!==2))fail('BOOTIK_APPROVED_DOCUMENTS_REQUIRED');
 return {production,host,port,pools,origin,token,activationKey,legalDocuments};
}
export async function verifyRuntimePools(pools,config){
 // All three independently authenticated roles must be exact; no admin or service-role fallback.
 for(const [kind,spec] of Object.entries(config.pools)){
  const pool=pools[kind];if(!pool)fail('BOOTIK_POOL_UNAVAILABLE_'+kind);
  let rows;try{({rows}=await pool.query('select current_user::text as role, has_schema_privilege(current_user, \'bootik\', \'USAGE\') as schema_usage, (select not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb from pg_roles where rolname=current_user) as restricted'))}catch{fail('BOOTIK_POOL_UNAVAILABLE_'+kind)}
  if(rows?.length!==1||rows[0].role!==spec.role||rows[0].schema_usage!==true||rows[0].restricted!==true)fail('BOOTIK_POOL_ROLE_MISMATCH_'+kind);
 }
}
