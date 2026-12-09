import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x);
const denied=reason=>({status:'denied',reason});
// Isolated synthetic lab. Host must resolve verified identity, per-site role and approved policy.
// Key is injected by server, never persisted or exposed to a client.
export function openIdentityVaultP04Lab({filename,key,clock=Date.now}={}){
 if(!Buffer.isBuffer(key)||key.length!==32)throw Error('KEY_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS identity_files(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,nonce BLOB NOT NULL,tag BLOB NOT NULL,cipher BLOB NOT NULL,expires INTEGER NOT NULL,policy TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS identity_audit(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,action TEXT NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL)');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const allowed=(scope,actor,permission)=>scope&&[scope.organizationId,scope.siteId,actor?.id].every(id)&&actor.verified===true&&actor.organizationId===scope.organizationId&&actor.siteId===scope.siteId&&Array.isArray(actor.permissions)&&actor.permissions.includes(permission)&&['manager','reception_supervisor','privacy_officer'].includes(actor.role);
 const k=(scope,ref)=>[scope.organizationId,scope.siteId,ref];
 const aad=(scope,ref,expiry,policy)=>Buffer.from(JSON.stringify([...k(scope,ref),expiry,policy]));
 const audit=(scope,ref,action,actor,at)=>db.prepare('INSERT INTO identity_audit VALUES(?,?,?,?,?,?)').run(...k(scope,ref),action,actor,at);
 return {
  store({scope,ref,actor,policy,bytes}={}){
   const now=clock();if(!id(ref)||!allowed(scope,actor,'identity.write')||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>5*1024*1024||!policy||policy.approved!==true||policy.organizationId!==scope.organizationId||policy.siteId!==scope.siteId||!id(policy.version)||!Number.isSafeInteger(policy.retentionMs)||policy.retentionMs<=0||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(now+policy.retentionMs))return denied('SCOPE_OR_POLICY');
   return atomic(()=>{if(db.prepare('SELECT id FROM identity_files WHERE org=? AND site=? AND id=?').get(...k(scope,ref))||db.prepare('SELECT id FROM identity_audit WHERE org=? AND site=? AND id=? AND action=?').get(...k(scope,ref),'store'))return denied('DUPLICATE');const expiry=now+policy.retentionMs,nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce);cipher.setAAD(aad(scope,ref,expiry,policy.version));const encrypted=Buffer.concat([cipher.update(bytes),cipher.final()]);db.prepare('INSERT INTO identity_files VALUES(?,?,?,?,?,?,?,?)').run(...k(scope,ref),nonce,cipher.getAuthTag(),encrypted,expiry,policy.version);audit(scope,ref,'store',actor.id,now);return {status:'committed',expiresAt:expiry}});
  },
  read({scope,ref,actor}={}){
   if(!id(ref)||!allowed(scope,actor,'identity.read'))return denied('SCOPE');
   return atomic(()=>{const now=clock(),r=db.prepare('SELECT nonce,tag,cipher,expires,policy FROM identity_files WHERE org=? AND site=? AND id=?').get(...k(scope,ref));if(!r||r.expires<=now)return denied('UNAVAILABLE');let bytes;try{const decipher=createDecipheriv('aes-256-gcm',key,r.nonce);decipher.setAAD(aad(scope,ref,r.expires,r.policy));decipher.setAuthTag(r.tag);bytes=Buffer.concat([decipher.update(r.cipher),decipher.final()])}catch{return denied('INTEGRITY')};audit(scope,ref,'read',actor.id,now);return {status:'available',bytes}});
  },
  purgeExpired({scope,actor}={}){
   if(!allowed(scope,actor,'identity.purge')||actor.role!=='privacy_officer')return denied('SCOPE');
   return atomic(()=>{const now=clock(),rows=db.prepare('SELECT id FROM identity_files WHERE org=? AND site=? AND expires<=?').all(scope.organizationId,scope.siteId,now);for(const r of rows){db.prepare('DELETE FROM identity_files WHERE org=? AND site=? AND id=?').run(...k(scope,r.id));audit(scope,r.id,'purge',actor.id,now)}return {status:'committed',removed:rows.length}});
  },
  close(){db.close()}
 }
}
