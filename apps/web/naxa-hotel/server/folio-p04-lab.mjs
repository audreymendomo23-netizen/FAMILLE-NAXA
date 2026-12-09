import {DatabaseSync} from 'node:sqlite';
import {executeZippleFolio} from './zipple-folio-transaction.mjs';
import {prepareFolioCharge} from '../src/folio-policy.mjs';
import {commercialDocument} from '../src/commercial-document.mjs';
import {folioBalance} from '../src/folio-balance.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
// Isolated candidate adapter. Trusted resolver supplies live grant/order/stay/authorization.
// The lab does not consume live P03 journal events or mutate ZIPPLE.
export function openFolioP04Lab({filename,resolveContext,failBeforeOutbox=false}={}){
 if(typeof resolveContext!=='function')throw Error('TRUSTED_RESOLVER_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS folio(org TEXT NOT NULL,site TEXT NOT NULL,stay TEXT NOT NULL,ref TEXT NOT NULL,command TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,ref),UNIQUE(org,site,command)); CREATE TABLE IF NOT EXISTS invoices(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,stay TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id),UNIQUE(org,site,stay)); CREATE TABLE IF NOT EXISTS folio_outbox(org TEXT NOT NULL,site TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,ref))');
 let queue=Promise.resolve();
 const keys=c=>[c.organizationId,c.siteId,c.orderRef];
 const find=c=>db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND ref=?').get(...keys(c));
 const repository={transaction(fn){
  const run=async()=>{db.exec('BEGIN IMMEDIATE');try{
   const result=await fn({
    async loadVerifiedFolioContext(c){
     if(![c.id,c.orderRef,c.stayId,c.organizationId,c.siteId].every(id))return null;
     const ctx=await resolveContext(c);if(db.prepare('SELECT id FROM invoices WHERE org=? AND site=? AND stay=?').get(c.organizationId,c.siteId,c.stayId)&&!find(c))return null;if(ctx?.integrationAuthorized!==true||prepareFolioCharge({...ctx,existingOrderRefs:[]}).status!=='ready_for_server_transaction')return null;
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
 const rows=stay=>db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND stay=? ORDER BY rowid').all(stay.organizationId,stay.siteId,stay.id).map(r=>JSON.parse(r.body));
 const serial=fn=>{const p=queue.then(()=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}});queue=p.catch(()=>{});return p};
 const authorized=(stay,actor)=>stay&&stay.status==='open'&&actor?.verified===true&&actor.organizationId===stay.organizationId&&actor.siteId===stay.siteId&&['manager','accountant','finance_manager'].includes(actor.role)&&id(actor.id);
 return {postCash({stay,actor,command,proof}={}){
  if(!authorized(stay,actor)||!id(command?.id)||!proof||proof.verified!==true||proof.stayId!==stay.id||proof.organizationId!==stay.organizationId||proof.siteId!==stay.siteId||proof.commandId!==command.id||!['charge','payment','deposit_held','deposit_returned','refund','discount'].includes(proof.kind)||!id(proof.reference)||!Number.isSafeInteger(proof.amount)||proof.amount<=0)return Promise.resolve({status:'rejected',reason:'SCOPE_OR_PROOF'});
  return serial(()=>{const k=[stay.organizationId,stay.siteId],ref='cash:'+proof.reference,prior=db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND ref=?').get(...k,ref);if(prior){const e=JSON.parse(prior.body);return e.stayId===stay.id&&e.kind===proof.kind&&e.amount===proof.amount&&e.targetId===(proof.targetId??null)&&e.approvalId===(proof.approvalId??null)?{status:'committed',replayed:true}:{status:'rejected',reason:'REFERENCE_COLLISION'}}
   if(db.prepare('SELECT id FROM invoices WHERE org=? AND site=? AND stay=?').get(...k,stay.id))return {status:'rejected',reason:'INVOICED_STAY'};
   if(db.prepare('SELECT command FROM folio WHERE org=? AND site=? AND command=?').get(...k,command.id))return {status:'rejected',reason:'COMMAND_COLLISION'};
   const e={id:'cash:'+command.id,organizationId:stay.organizationId,siteId:stay.siteId,stayId:stay.id,sourceApp:'naxa-hotel',sourceRef:proof.reference,kind:proof.kind,amount:proof.amount,status:'confirmed',currency:'XAF',actorId:actor.id,departmentId:'cash',approvalId:proof.approvalId??null,reason:proof.reason??null,targetId:proof.targetId??null};
   const balance=folioBalance({stay,entries:[...rows(stay),e]});if(balance.status!=='calculated')return {status:'rejected',reason:balance.reason};
   db.prepare('INSERT INTO folio VALUES(?,?,?,?,?,?)').run(...k,stay.id,ref,command.id,JSON.stringify(e));if(failBeforeOutbox)throw Error('INJECTED_OUTBOX_FAILURE');db.prepare('INSERT INTO folio_outbox VALUES(?,?,?,?)').run(...k,ref,JSON.stringify({type:'cash_entry_committed',entryId:e.id}));return {status:'committed',balance,replayed:false};
  });
 },issueLabInvoice({stay,actor,document,policy,now}={}){
  if(!authorized(stay,actor)||document?.kind!=='invoice'||document.organizationId!==stay.organizationId||document.siteId!==stay.siteId||document.customerRef!==stay.customerRef||document.stayId!==stay.id)return Promise.resolve({status:'rejected',reason:'SCOPE'});
  return serial(()=>{const k=[stay.organizationId,stay.siteId],existing=db.prepare('SELECT body FROM invoices WHERE org=? AND site=? AND stay=?').get(...k,stay.id);if(existing)return {status:'rejected',reason:'ALREADY_INVOICED'};
   const ledger=folioBalance({stay,entries:rows(stay)}),quote=commercialDocument({document,policy,actor,now});if(ledger.status!=='calculated'||quote.status!=='ready_for_server_document_review'||ledger.balance!==0||ledger.depositOutstanding!==0||quote.totalXaf!==ledger.netCharges||!rows(stay).length)return {status:'rejected',reason:'LEDGER_OR_DOCUMENT_MISMATCH'};
   const body={status:'committed',labOnly:true,officialInvoiceIssued:false,documentId:document.id,totalXaf:quote.totalXaf,stayId:stay.id};db.prepare('INSERT INTO invoices VALUES(?,?,?,?,?)').run(...k,document.id,stay.id,JSON.stringify(body));return body;
  });
 },execute:command=>executeZippleFolio({command,repository}),balance(stay){const entries=db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND stay=? ORDER BY rowid').all(stay.organizationId,stay.siteId,stay.id).map(r=>JSON.parse(r.body));return folioBalance({stay,entries})},inspect(org,site){return {entries:db.prepare('SELECT body FROM folio WHERE org=? AND site=?').all(org,site).map(r=>JSON.parse(r.body)),outbox:db.prepare('SELECT body FROM folio_outbox WHERE org=? AND site=?').all(org,site).map(r=>JSON.parse(r.body))}},close(){db.close()}};
}
