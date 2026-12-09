import {DatabaseSync} from 'node:sqlite';
import {bookingRequest} from '../src/booking-request.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const deny=reason=>({status:'rejected',reason});
// Trusted synthetic administration/licence/moderation resolver, not live LOYABLE.
export function openMarketplaceP04Lab({filename,resolveEligibility,clock=Date.now}={}){
 if(typeof resolveEligibility!=='function')throw Error('RESOLVER_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS offers(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS inquiries(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS events(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(org,site,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const eligible=(org,site,offerId)=>{const x=resolveEligibility(org,site,offerId),now=clock();return !!x&&x.organizationId===org&&x.siteId===site&&x.offerId===offerId&&x.active===true&&x.moderation==='approved'&&Number.isSafeInteger(x.expiresAt)&&x.expiresAt>now&&(x.source==='naxa-hotel'&&x.subscriptionActive===true||x.source==='external'&&x.administrationApproved===true&&x.monthlyPaymentConfirmed===true)};
 const read=(org,site,ref)=>{const x=db.prepare('SELECT body FROM offers WHERE org=? AND site=? AND id=?').get(org,site,ref);return x?JSON.parse(x.body):null};
 return {
 publish({offer,actor,eventId,expectedVersion}={}){
  if(!offer||![offer.id,offer.organizationId,offer.siteId,actor?.id,eventId].every(id)||actor.verified!==true||actor.organizationId!==offer.organizationId||actor.siteId!==offer.siteId||!['manager','marketplace_admin'].includes(actor.role)||!Number.isSafeInteger(offer.capacity)||offer.capacity<1||!Number.isSafeInteger(offer.validUntil)||offer.validUntil<=clock()||!eligible(offer.organizationId,offer.siteId,offer.id))return deny('ELIGIBILITY');
  return atomic(()=>{const k=[offer.organizationId,offer.siteId],prior=read(...k,offer.id);if((prior?.version??0)!==expectedVersion||db.prepare('SELECT id FROM events WHERE org=? AND site=? AND id=?').get(...k,eventId))return deny('VERSION_OR_REPLAY');
   const row={id:offer.id,organizationId:offer.organizationId,siteId:offer.siteId,capacity:offer.capacity,validUntil:offer.validUntil,status:'published',version:expectedVersion+1};
   db.prepare('INSERT INTO offers VALUES(?,?,?,?,?) ON CONFLICT(org,site,id) DO UPDATE SET version=excluded.version,body=excluded.body').run(...k,offer.id,row.version,JSON.stringify(row));db.prepare('INSERT INTO events VALUES(?,?,?)').run(...k,eventId);return {status:'committed',version:row.version};
  });
 },
 view({organizationId,siteId,offerId}={}){const row=read(organizationId,siteId,offerId);return row&&row.validUntil>clock()&&eligible(organizationId,siteId,offerId)?{status:'available',offerId:row.id,capacity:row.capacity,availability:'unconfirmed'}:{status:'unavailable'}},
 inquire({organizationId,siteId,offerId,request}={}){
  return atomic(()=>{const row=read(organizationId,siteId,offerId);if(!row||!eligible(organizationId,siteId,offerId))return deny('ELIGIBILITY');const priorIds=db.prepare('SELECT id FROM inquiries WHERE org=? AND site=?').all(organizationId,siteId).map(x=>x.id);
   const r=bookingRequest({hotel:{organizationId,siteId,publicBookingEnabled:true},offer:row,request,now:clock(),priorIds});if(r.status!=='ready_for_server_request')return r;
   db.prepare('INSERT INTO inquiries VALUES(?,?,?,?)').run(organizationId,siteId,request.id,JSON.stringify(r));return {status:'committed',requestId:r.requestId,reservationConfirmed:false,paymentRequired:false};
  });
 },close(){db.close()}
 }
}
