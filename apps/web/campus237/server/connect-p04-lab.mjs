import {DatabaseSync} from 'node:sqlite';
import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
import {connectProjection} from '../src/connect-projection.mjs';
import {connectRevocation} from '../src/connect-revocation.mjs';
import {parentAccess} from '../src/parent-access.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===[...keys].sort().join(',');
const deny=reason=>({status:'rejected',reason});
const categoryPermission={attendance:'attendance',timetable:'timetable',published_grade:'grades',canteen:'canteen'};
// Lab transport: authenticated raw bytes, private isolated SQLite. Secrets supplied only by server resolver.
export function openConnectP04Lab({filename,resolveKey,resolveStudent,clock=Date.now}={}){
 if(typeof resolveKey!=='function'||typeof resolveStudent!=='function')throw Error('TRUSTED_RESOLVERS_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS grants(id TEXT PRIMARY KEY,school TEXT NOT NULL,provider TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS events(grant_id TEXT NOT NULL,event_id TEXT NOT NULL,digest TEXT NOT NULL,source_ref TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(grant_id,event_id),UNIQUE(grant_id,source_ref,version)); CREATE TABLE IF NOT EXISTS audit(grant_id TEXT NOT NULL,action TEXT NOT NULL,ref TEXT NOT NULL,at INTEGER NOT NULL)');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const getGrant=g=>{const r=db.prepare('SELECT version,body FROM grants WHERE id=?').get(g);if(!r)return null;const body=JSON.parse(r.body);if(body.version!==r.version)throw Error('GRANT_VERSION');return body};
 const audit=(g,a,r,now)=>db.prepare('INSERT INTO audit VALUES(?,?,?,?)').run(g,a,r,now);
 return {
  // Fixtures only: no onboarding or authorization from clients.
  seedGrant(grant){if(!id(grant?.id)||!id(grant.schoolId)||!id(grant.providerId)||!Number.isSafeInteger(grant.version)||grant.version<0)throw Error('FIXTURE');db.prepare('INSERT INTO grants VALUES(?,?,?,?,?)').run(grant.id,grant.schoolId,grant.providerId,grant.version,JSON.stringify(grant))},
  async ingest({raw,signature,keyId}={}){
   const now=clock();if(!Buffer.isBuffer(raw)||raw.length<1||raw.length>8192||!/^v1=[a-f0-9]{64}$/.test(signature??'')||!id(keyId)||!Number.isSafeInteger(now)||now<0)return deny('TRANSPORT');
   const key=await resolveKey(keyId);if(!key||key.active!==true||!id(key.grantId)||!Buffer.isBuffer(key.secret)||key.secret.length<32||!Number.isSafeInteger(key.expiresAt)||key.expiresAt<=now||!Number.isSafeInteger(key.maxAgeMs)||key.maxAgeMs<1)return deny('KEY');
   if(!timingSafeEqual(createHmac('sha256',key.secret).update(raw).digest(),Buffer.from(signature.slice(3),'hex')))return deny('SIGNATURE');
   let event;try{event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}catch{return deny('JSON')}
   if(!exact(event,['id','version','record'])||!id(event.id)||!Number.isSafeInteger(event.version)||event.version<1||event.version>=Number.MAX_SAFE_INTEGER||!event.record||!id(event.record.sourceRef)||!Number.isSafeInteger(event.record.sourceAt)||event.record.sourceAt>now||now-event.record.sourceAt>key.maxAgeMs)return deny('FRESHNESS_OR_FORMAT');
   const link=await resolveStudent(event.record,key.grantId); // Authoritative lookup; no merging by name.
   if(!link||link.identityVerified!==true||link.conflict!==false)return deny('IDENTITY_REVIEW');
   const digest=createHash('sha256').update(raw).digest('hex');
   return atomic(()=>{
    const g=getGrant(key.grantId);if(!g||g.status!=='active'||g.providerId!==key.providerId||g.schoolId!==key.schoolId||g.expiresAt<=now)return deny('GRANT');
    if(['attendance','published_grade'].includes(event.record.category)&&event.record.publicationVerified!==true)return deny('NOT_PUBLISHED');
    const projection=connectProjection({grant:g,record:event.record,studentLink:link,now,seenRefs:[]});if(projection.status!=='ready_for_server_ingestion')return deny(projection.reason);
    // A replay is acknowledged only while the current mapping and publication remain valid.
    const prior=db.prepare('SELECT digest,body FROM events WHERE grant_id=? AND event_id=?').get(g.id,event.id);
    if(prior){const old=JSON.parse(prior.body);if(prior.digest!==digest)return deny('EVENT_COLLISION');return old.studentId===projection.studentId&&old.schoolId===projection.schoolId&&old.category===projection.category?{status:'recorded',replayed:true}:deny('REFERENCE_SCOPE')}
    const latest=db.prepare('SELECT version,body FROM events WHERE grant_id=? AND source_ref=? ORDER BY version DESC LIMIT 1').get(g.id,projection.sourceRef);
    if(event.version!==(latest?.version??0)+1)return deny('VERSION_GAP_OR_REPLAY');
    if(latest){const old=JSON.parse(latest.body);if(old.studentId!==projection.studentId||old.category!==projection.category||old.sourceAt>projection.sourceAt)return deny('REFERENCE_SCOPE')}
    db.prepare('INSERT INTO events VALUES(?,?,?,?,?,?)').run(g.id,event.id,digest,projection.sourceRef,event.version,JSON.stringify({...projection,version:event.version}));
    audit(g.id,'ingest',event.id,now);return {status:'recorded',replayed:false};
   });
  },
  view({grantId,context,child,category,maxAgeMs}={}){
   const now=clock();if(!id(grantId)||!Object.hasOwn(categoryPermission,category)||!Number.isSafeInteger(maxAgeMs)||maxAgeMs<1||!parentAccess(context,categoryPermission[category],child,now))return deny('PARENT_SCOPE');
   return atomic(()=>{const g=getGrant(grantId);if(!g||g.status!=='active'||g.expiresAt<=now||g.schoolId!==child.schoolId||!Array.isArray(g.scopes)||!g.scopes.includes(category))return deny('GRANT');
    const rows=db.prepare('SELECT e.body FROM events e WHERE e.grant_id=? AND e.version=(SELECT MAX(v.version) FROM events v WHERE v.grant_id=e.grant_id AND v.source_ref=e.source_ref)').all(g.id).map(x=>JSON.parse(x.body)).filter(x=>x.studentId===child.id&&x.schoolId===child.schoolId&&x.category===category);
    audit(g.id,'parent_read',category,now);return {status:'available',records:rows.map(x=>({...x,freshness:now-x.receivedAt<=maxAgeMs?'fresh':'stale'}))};
   });
  },
  revoke({grantId,actor,event}={}){
   return atomic(()=>{const g=getGrant(grantId);if(!g)return deny('GRANT');const now=clock(),r=connectRevocation({connector:{id:g.connectorId,schoolId:g.schoolId,providerId:g.providerId},grant:g,actor,event,now});if(r.status!=='ready_for_atomic_revocation')return deny(r.reason);
    const next={...g,status:'revoked',version:g.version+1};db.prepare('UPDATE grants SET version=?,body=? WHERE id=? AND version=?').run(next.version,JSON.stringify(next),g.id,g.version);audit(g.id,'revoke',event.id,now);return {status:'committed'};
   });
  },
  close(){db.close()}
 }
}
