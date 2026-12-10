import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import {roomPortalResolve} from '../src/room-portal-resolve.mjs';
import {hotelPortal} from '../src/guest-portal.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const hash=x=>createHash('sha256').update(x).digest('hex');
const denied=reason=>({status:'denied',reason});
// Isolated server-side candidate: caller provides trusted room/actor, never HTTP input.
export function openRoomQrLab({filename,clock=Date.now,resolveCatalogue}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS qr(org TEXT NOT NULL,site TEXT NOT NULL,room TEXT NOT NULL,version INTEGER NOT NULL,digest TEXT UNIQUE,status TEXT NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(org,site,room)); CREATE TABLE IF NOT EXISTS qr_audit(event TEXT PRIMARY KEY,org TEXT NOT NULL,site TEXT NOT NULL,room TEXT NOT NULL,version INTEGER NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,at INTEGER NOT NULL)');
 return {
  change({room,actor,event}={}){
   const now=clock();
   if(!room||![room.id,room.organizationId,room.siteId,actor?.id,event?.id].every(id)||room.status!=='active'||actor.organizationId!==room.organizationId||actor.siteId!==room.siteId||actor.verified!==true||actor.role!=='manager'||!['rotate','revoke'].includes(event.action)||!Number.isSafeInteger(event.expectedVersion)||event.expectedVersion<0||event.expectedVersion>=Number.MAX_SAFE_INTEGER||!Number.isSafeInteger(now)||now<0||event.action==='rotate'&&(!Number.isSafeInteger(event.expiresAt)||event.expiresAt<=now))return denied('SCOPE_OR_POLICY');
   const k=[room.organizationId,room.siteId,room.id];db.exec('BEGIN IMMEDIATE');
   try{
    if(db.prepare('SELECT event FROM qr_audit WHERE event=?').get(event.id)){db.exec('ROLLBACK');return denied('REPLAY')}
    const prior=db.prepare('SELECT version FROM qr WHERE org=? AND site=? AND room=?').get(...k);
    if((prior?.version??0)!==event.expectedVersion||event.action==='revoke'&&!prior){db.exec('ROLLBACK');return denied('VERSION')}
    const token=event.action==='rotate'?randomBytes(32).toString('base64url'):null,version=event.expectedVersion+1;
    db.prepare('INSERT INTO qr VALUES(?,?,?,?,?,?,?) ON CONFLICT(org,site,room) DO UPDATE SET version=excluded.version,digest=excluded.digest,status=excluded.status,expires=excluded.expires').run(...k,version,token?hash(token):null,token?'active':'revoked',token?event.expiresAt:now);
    db.prepare('INSERT INTO qr_audit VALUES(?,?,?,?,?,?,?,?)').run(event.id,...k,version,actor.id,event.action,now);
    db.exec('COMMIT');return {status:'committed',version,...(token?{token}:{})};
   }catch(e){db.exec('ROLLBACK');throw e}
  },
  resolvePublic(token){if(typeof resolveCatalogue!=='function'||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return denied('UNKNOWN_PORTAL');const r=db.prepare('SELECT * FROM qr WHERE digest=?').get(hash(token));if(!r||r.status!=='active'||r.expires<=clock())return denied('UNKNOWN_PORTAL');const ctx=resolveCatalogue({organizationId:r.org,siteId:r.site,roomId:r.room});if(!ctx||ctx.hotel?.organizationId!==r.org||ctx.hotel?.siteId!==r.site)return denied('UNKNOWN_PORTAL');const result=this.resolve({token,...ctx});return result.status==='public_catalogue'?{...result,establishment:typeof ctx.hotel.publicName==='string'&&ctx.hotel.publicName.length<=120?ctx.hotel.publicName:null}:result},
  resolve({token,hotel,internal,external}={}){
   if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||!hotel)return denied('UNKNOWN_PORTAL');
   const r=db.prepare('SELECT * FROM qr WHERE digest=?').get(hash(token));if(!r)return denied('UNKNOWN_PORTAL');
   const now=clock(),access=roomPortalResolve({token,registry:[{id:'public-portal',opaqueToken:token,organizationId:r.org,siteId:r.site,roomId:r.room,status:r.status,expiresAt:r.expires}],hotel,now});
   if(access.status!=='public_catalogue_only')return denied('UNKNOWN_PORTAL');
   return hotelPortal({hotel,internal,external,asOf:now});
  },
  close(){db.close()}
 }
}
