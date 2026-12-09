import {DatabaseSync} from 'node:sqlite';
import {executeZippleFolio} from './zipple-folio-transaction.mjs';
import {prepareFolioCharge} from '../src/folio-policy.mjs';
import {folioBalance} from '../src/folio-balance.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
// Isolated candidate adapter. Trusted resolver supplies live grant/order/stay/authorization.
// The lab does not consume live P03 journal events or mutate ZIPPLE.
export function openFolioP04Lab({filename,resolveContext,failBeforeOutbox=false}={}){
 if(typeof resolveContext!=='function')throw Error('TRUSTED_RESOLVER_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS folio(org TEXT NOT NULL,site TEXT NOT NULL,stay TEXT NOT NULL,ref TEXT NOT NULL,command TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,ref),UNIQUE(org,site,command)); CREATE TABLE IF NOT EXISTS folio_outbox(org TEXT NOT NULL,site TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,ref))');
 let queue=Promise.resolve();
 const keys=c=>[c.organizationId,c.siteId,c.orderRef];
 const find=c=>db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND ref=?').get(...keys(c));
 const repository={transaction(fn){
  const run=async()=>{db.exec('BEGIN IMMEDIATE');try{
   const result=await fn({
    async loadVerifiedFolioContext(c){
     if(![c.id,c.orderRef,c.stayId,c.organizationId,c.siteId].every(id))return null;
     const ctx=await resolveContext(c);if(ctx?.integrationAuthorized!==true||prepareFolioCharge({...ctx,existingOrderRefs:[]}).status!=='ready_for_server_transaction')return null;
     const refs=db.prepare('SELECT ref FROM folio WHERE org=? AND site=?').all(c.organizationId,c.siteId).map(r=>r.ref);
     return {...ctx,existingOrderRefs:refs};
    },
    async findCommittedOrder(c){const r=find(c);return r?JSON.parse(r.body):null},
    async appendChargeAndOutbox({command,candidate}){
     const entry={id:'zipple:'+command.id,organizationId:candidate.organizationId,siteId:candidate.siteId,stayId:candidate.stayId,orderRef:candidate.orderRef,sourceRef:candidate.orderRef,sourceApp:'zipple',currency:'XAF',kind:'charge',amount:candidate.amount,status:'confirmed',actorId:candidate.staffId,departmentId:candidate.servicePointId};
     db.prepare('INSERT INTO folio VALUES(?,?,?,?,?,?)').run(...[entry.organizationId,entry.siteId,entry.stayId,entry.orderRef,command.id,JSON.stringify(entry)]);
     if(failBeforeOutbox)throw Error('INJECTED_OUTBOX_FAILURE');
     db.prepare('INSERT INTO folio_outbox VALUES(?,?,?,?)').run(...keys(command),JSON.stringify({type:'folio_charge_committed',entryId:entry.id,sourceRef:entry.orderRef}));return {folioEntryId:entry.id};
    }
   });db.exec('COMMIT');return result;
  }catch(e){db.exec('ROLLBACK');throw e}};
  const p=queue.then(run);queue=p.catch(()=>{});return p;
 }};
 return {execute:command=>executeZippleFolio({command,repository}),balance(stay){const entries=db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND stay=? ORDER BY rowid').all(stay.organizationId,stay.siteId,stay.id).map(r=>JSON.parse(r.body));return folioBalance({stay,entries})},inspect(org,site){return {entries:db.prepare('SELECT body FROM folio WHERE org=? AND site=?').all(org,site).map(r=>JSON.parse(r.body)),outbox:db.prepare('SELECT body FROM folio_outbox WHERE org=? AND site=?').all(org,site).map(r=>JSON.parse(r.body))}},close(){db.close()}};
}
