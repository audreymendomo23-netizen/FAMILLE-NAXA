// Node 22 SQLite, disposable synthetic laboratory only. Never use this database for real users.
import {DatabaseSync} from 'node:sqlite';
import {collaborationActions,prepareLabReferral} from './collaboration-lab.mjs';
import {createAuthenticatedCollaborationLab} from './collaboration-authenticated-lab.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const scopeKeys=['organizationId','farmId','actorId','destination','resourceId'];
function scope(s){if(!s||!scopeKeys.every(k=>id(s[k]))||!Object.hasOwn(collaborationActions,s.destination))throw Error('SCOPE');return JSON.stringify(scopeKeys.map(k=>s[k]))}
export function openPersistentCollaborationLab({path,environment,identityConfig,receiptKeys,clock=()=>new Date().toISOString(),maxRecords=1000}={}){
 if(environment!=='synthetic_lab'||typeof path!=='string'||!path||path===':memory:'||!identityConfig||!Array.isArray(receiptKeys))throw Error('LAB_CONFIGURATION_REQUIRED');
 const db=new DatabaseSync(path);
 try{
 db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF;');
 db.exec(`CREATE TABLE IF NOT EXISTS lab_grants(scope TEXT PRIMARY KEY,version INTEGER NOT NULL CHECK(version>0),value TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS lab_requests(key TEXT PRIMARY KEY,envelope TEXT NOT NULL,digest TEXT NOT NULL CHECK(length(digest)=64),prepared_at TEXT NOT NULL,receipt TEXT CHECK(receipt IS NULL OR length(receipt)=64)) STRICT;
 CREATE TABLE IF NOT EXISTS lab_grant_events(scope TEXT NOT NULL,version INTEGER NOT NULL,changed_at TEXT NOT NULL,action TEXT NOT NULL,PRIMARY KEY(scope,version)) STRICT;`);
 const getGrant=db.prepare('SELECT version,value FROM lab_grants WHERE scope=?');
 const writeGrant=db.prepare('INSERT INTO lab_grants(scope,version,value) VALUES(?,?,?) ON CONFLICT(scope) DO UPDATE SET version=excluded.version,value=excluded.value WHERE lab_grants.version=excluded.version-1');
 const grantEvent=db.prepare('INSERT INTO lab_grant_events(scope,version,changed_at,action) VALUES(?,?,?,?)');
 const read=db.prepare('SELECT envelope,digest,prepared_at,receipt FROM lab_requests WHERE key=?');
 const count=db.prepare('SELECT count(*) AS n FROM lab_requests');
 const insert=db.prepare('INSERT INTO lab_requests(key,envelope,digest,prepared_at,receipt) VALUES(?,?,?,?,NULL)');
 const save=db.prepare('UPDATE lab_requests SET receipt=? WHERE key=? AND receipt IS NULL');
 const transaction=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}};
 const lookupGrant=s=>{const row=getGrant.get(scope(s));return row?JSON.parse(row.value):null};
 const store={transaction,get:k=>{const r=read.get(k);return r?{envelope:JSON.parse(r.envelope),digest:r.digest,preparedAt:r.prepared_at,receipt:r.receipt}:undefined},count:()=>count.get().n,insert:(k,r)=>{if(insert.run(k,JSON.stringify(r.envelope),r.digest,r.preparedAt).changes!==1)throw Error('INSERT')},saveReceipt:(k,hash)=>{if(save.run(hash,k).changes!==1)throw Error('ACK_WRITE')}};
 // Trusted fixture operator only: not exposed as an HTTP endpoint, not a user role API.
 function provisionGrant(s,{expectedVersion,active,consent}={}){
  const k=scope(s),now=clock();if(s.organizationId!==identityConfig.organizationId||!iso(now)||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||expectedVersion>=2147483647||typeof active!=='boolean'||!consent||consent.revoked!==false||consent.granted!==true)throw Error('GRANT');
  const clean=Object.fromEntries(scopeKeys.map(k=>[k,s[k]]));const c={...clean,id:consent.id,action:collaborationActions[s.destination],granted:true,revoked:false,grantedAt:consent.grantedAt,expiresAt:consent.expiresAt};
  if(scopeKeys.some(k=>consent[k]!==s[k])||consent.action!==c.action||!prepareLabReferral({scope:{...clean,environment:'synthetic_lab'},request:{...clean,id:'validation',action:c.action},consent:c,now}).ok)throw Error('CONSENT');
  return transaction(()=>{const old=getGrant.get(k);if((old?.version??0)!==expectedVersion)throw Error('VERSION');if(old&&JSON.parse(old.value).consent.id===c.id)throw Error('NEW_CONSENT_ID_REQUIRED');const version=expectedVersion+1;const value={...clean,active,allowedDestinations:[s.destination],consent:c};if(writeGrant.run(k,version,JSON.stringify(value)).changes!==1)throw Error('WRITE');grantEvent.run(k,version,now,'provision');return version});
 }
 function revokeGrant(s,expectedVersion){
  const k=scope(s),now=clock();if(s.organizationId!==identityConfig.organizationId||!iso(now)||!Number.isSafeInteger(expectedVersion)||expectedVersion<1||expectedVersion>=2147483647)throw Error('VERSION');
  return transaction(()=>{const row=getGrant.get(k);if(!row||row.version!==expectedVersion)throw Error('VERSION');const value=JSON.parse(row.value);if(value.consent.revoked)throw Error('ALREADY_REVOKED');value.active=false;value.consent.revoked=true;const version=expectedVersion+1;if(writeGrant.run(k,version,JSON.stringify(value)).changes!==1)throw Error('WRITE');grantEvent.run(k,version,now,'revoke');return version});
 }
 const gateway=createAuthenticatedCollaborationLab({environment,identityConfig,receiptKeys,clock,maxRecords,lookupGrant,store});
 return Object.freeze({gateway,provisionGrant,revokeGrant,close:()=>db.close()});
 }catch(e){db.close();throw e}
}
