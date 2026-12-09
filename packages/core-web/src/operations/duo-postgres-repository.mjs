import {projectDuoTransition} from './duo-project-transition.mjs';
import {resolveIdentity} from './duo-identity-postgres.mjs';
// Request-bound adapter. Host must use a dedicated least-privilege pool; no service role in browser.
const keys=c=>[c.appId,c.organizationId,c.siteId,c.commandId];
const same=(a,b)=>['appId','organizationId','siteId','commandId','aggregateId','action','expectedVersion'].every(k=>a[k]===b[k]);
const one=r=>r.rows[0]??null;
export function createPostgresRepository({pool,claims,clock=Date.now}={}){
 if(!pool||typeof pool.connect!=='function'||claims?.verified!==true)throw Error('POSTGRES_CONFIGURATION');
 return {async transaction(run){
  const db=await pool.connect();let started=false,active=false,authorized=null,session=null,released=false;
  const check=()=>{if(!active)throw Error('TRANSACTION_EXPIRED')};
  const bound=c=>{check();if(!authorized||!same(c,authorized))throw Error('COMMAND_SCOPE')};
  const table='duo_command_candidate.';
  try{await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');started=true;active=true;
   const tx={
    async authorize(actor,c){check();const s=await resolveIdentity(db,claims,c,clock());if(!s||s.userId!==actor.userId||s.deviceId!==actor.deviceId)return null;authorized={...c};session=s;return s},
    async lockCommand(c){check();if(!authorized||!['appId','organizationId','siteId','commandId'].every(k=>c[k]===authorized[k]))throw Error('COMMAND_SCOPE');await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[JSON.stringify(keys(c))]);return one(await db.query('SELECT actor_id::text AS "actorId",device_id::text AS "deviceId",action,aggregate_id::text AS "aggregateId",expected_version::float8 AS "expectedVersion",committed_version::float8 AS version FROM '+table+'committed_commands WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND command_id=$4 FOR UPDATE',keys(c)))},
    async lockAggregate(c){bound(c);return one(await db.query('SELECT body AS aggregate FROM '+table+'aggregate_versions WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND aggregate_id=$4 FOR UPDATE',[...keys(c).slice(0,3),c.aggregateId]))?.aggregate??null},
    async loadVerifiedIntent(c,actor){bound(c);if(actor.userId!==session.userId||actor.deviceId!==session.deviceId)throw Error('ACTOR_SCOPE');const i=one(await db.query('SELECT body FROM '+table+'verified_intents WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND command_id=$4 FOR UPDATE',keys(c)))?.body;return i&&session.roles.includes(i.role)?i:null},
    async commitTransition({scope,command:c,actor,result,version}){bound(c);if(!['appId','organizationId','siteId','commandId'].every(k=>scope[k]===c[k])||actor.userId!==session.userId||actor.deviceId!==session.deviceId||clock()>=session.expiresAt)throw Error('ACTOR_SCOPE');const current=await tx.lockAggregate(c),next=projectDuoTransition(current,c,result,version);const k=keys(c);const updated=await db.query('UPDATE '+table+'aggregate_versions SET version=$5,body=$6::jsonb WHERE app_id=$1 AND organization_id=$2 AND site_id=$3 AND aggregate_id=$4 AND version=$7',[...k.slice(0,3),c.aggregateId,version,JSON.stringify(next),c.expectedVersion]);if(updated.rowCount!==1)throw Error('STALE_AGGREGATE');await db.query('INSERT INTO '+table+'committed_commands(app_id,organization_id,site_id,command_id,aggregate_id,actor_id,device_id,action,expected_version,committed_version) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[...k,c.aggregateId,actor.userId,actor.deviceId,c.action,c.expectedVersion,version]);await db.query('INSERT INTO '+table+'command_audit(app_id,organization_id,site_id,command_id,committed_version) VALUES($1,$2,$3,$4,$5)',[...k,version]);}
   };const result=await run(tx);active=false;await db.query('COMMIT');started=false;return result;
  }catch(e){active=false;if(started){try{await db.query('ROLLBACK')}catch{released=true;db.release(e);throw e}}throw e}finally{if(active)active=false;if(!released)db.release()}
 }};
}
