import {DatabaseSync} from 'node:sqlite';
import {executeZippleFolio} from './zipple-folio-transaction.mjs';
import {prepareFolioCharge} from '../src/folio-policy.mjs';
import {commercialDocument} from '../src/commercial-document.mjs';
import {prepareNightClosure} from '../src/night-closure.mjs';
import {hotelBriefing} from '../src/hotel-briefing.mjs';
import {hotelReportBytes} from './report-p04-formats.mjs';
import {receptionDecision} from '../src/reception-decision.mjs';
import {prepareRoomTransition} from '../src/room-operations.mjs';
import {folioBalance} from '../src/folio-balance.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
// Isolated candidate adapter. Trusted resolver supplies live grant/order/stay/authorization.
// The lab does not consume live P03 journal events or mutate ZIPPLE.
export function openFolioP04Lab({filename,resolveContext,failBeforeOutbox=false,cashControl=false}={}){
 if(typeof resolveContext!=='function')throw Error('TRUSTED_RESOLVER_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS reception_stays(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS reception_rooms(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS checkout_events(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS cash_sessions(org TEXT NOT NULL,site TEXT NOT NULL,date TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,date),UNIQUE(org,site,id)); CREATE TABLE IF NOT EXISTS cash_movements(org TEXT NOT NULL,site TEXT NOT NULL,date TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,ref)); CREATE TABLE IF NOT EXISTS cash_reports(org TEXT NOT NULL,site TEXT NOT NULL,date TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,date)); CREATE TABLE IF NOT EXISTS folio(org TEXT NOT NULL,site TEXT NOT NULL,stay TEXT NOT NULL,ref TEXT NOT NULL,command TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,ref),UNIQUE(org,site,command)); CREATE TABLE IF NOT EXISTS invoices(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,stay TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id),UNIQUE(org,site,stay)); CREATE TABLE IF NOT EXISTS folio_outbox(org TEXT NOT NULL,site TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,ref))');
 let queue=Promise.resolve();
 const keys=c=>[c.organizationId,c.siteId,c.orderRef];
 const find=c=>db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND ref=?').get(...keys(c));
 const repository={transaction(fn){
  const run=async()=>{db.exec('BEGIN IMMEDIATE');try{
   const result=await fn({
    async loadVerifiedFolioContext(c){
     if(![c.id,c.orderRef,c.stayId,c.organizationId,c.siteId].every(id))return null;
     const ctx=await resolveContext(c);if(closedStay([c.organizationId,c.siteId],c.stayId)&&!find(c))return null;if(db.prepare('SELECT id FROM invoices WHERE org=? AND site=? AND stay=?').get(c.organizationId,c.siteId,c.stayId)&&!find(c))return null;if(ctx?.integrationAuthorized!==true||prepareFolioCharge({...ctx,existingOrderRefs:[]}).status!=='ready_for_server_transaction')return null;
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
 const persisted=(table,k,ref)=>{const r=db.prepare('SELECT body FROM '+table+' WHERE org=? AND site=? AND id=?').get(...k,ref);return r?JSON.parse(r.body):null};
 const closedStay=(k,ref)=>persisted('reception_stays',k,ref)?.status==='closed';
 const authorized=(stay,actor)=>stay&&stay.status==='open'&&actor?.verified===true&&actor.organizationId===stay.organizationId&&actor.siteId===stay.siteId&&['manager','accountant','finance_manager'].includes(actor.role)&&id(actor.id);
 const cashSession=(k,date)=>{const r=db.prepare('SELECT body FROM cash_sessions WHERE org=? AND site=? AND date=?').get(...k,date);return r?JSON.parse(r.body):null};
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
 const postCashLocked=({stay,actor,command,proof}={})=>{if(!authorized(stay,actor)||!id(command?.id)||!proof||proof.verified!==true||proof.stayId!==stay.id||proof.organizationId!==stay.organizationId||proof.siteId!==stay.siteId||proof.commandId!==command.id||!['charge','payment','deposit_held','deposit_returned','refund','discount'].includes(proof.kind)||!id(proof.reference)||!Number.isSafeInteger(proof.amount)||proof.amount<=0)return {status:'rejected',reason:'SCOPE_OR_PROOF'};
const k=[stay.organizationId,stay.siteId],ref='cash:'+proof.reference,prior=db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND ref=?').get(...k,ref);if(prior){const e=JSON.parse(prior.body);return e.stayId===stay.id&&e.kind===proof.kind&&e.amount===proof.amount&&e.targetId===(proof.targetId??null)&&e.approvalId===(proof.approvalId??null)&&(!cashControl||e.businessDate===proof.businessDate&&e.sessionId===proof.sessionId&&e.method===proof.method)?{status:'committed',replayed:true}:{status:'rejected',reason:'REFERENCE_COLLISION'}}
   if(closedStay(k,stay.id))return {status:'rejected',reason:'STAY_CLOSED'};
   const physicalKinds=['payment','deposit_held','deposit_returned','refund'];let session=null;
   if(cashControl){session=cashSession(k,proof.businessDate);if(!session||session.state!=='open'||session.id!==proof.sessionId||session.version!==proof.expectedSessionVersion||!date(proof.businessDate)||!(physicalKinds.includes(proof.kind)?['cash','noncash'].includes(proof.method):proof.method==='none'))return {status:'rejected',reason:'CASH_SESSION_OR_METHOD'}}
   if(db.prepare('SELECT id FROM invoices WHERE org=? AND site=? AND stay=?').get(...k,stay.id))return {status:'rejected',reason:'INVOICED_STAY'};
   if(db.prepare('SELECT command FROM folio WHERE org=? AND site=? AND command=?').get(...k,command.id))return {status:'rejected',reason:'COMMAND_COLLISION'};
   const e={id:'cash:'+command.id,organizationId:stay.organizationId,siteId:stay.siteId,stayId:stay.id,sourceApp:'naxa-hotel',sourceRef:proof.reference,kind:proof.kind,amount:proof.amount,status:'confirmed',currency:'XAF',actorId:actor.id,departmentId:'cash',approvalId:proof.approvalId??null,reason:proof.reason??null,targetId:proof.targetId??null,...(cashControl?{businessDate:proof.businessDate,sessionId:proof.sessionId,method:proof.method}:{})};
   const balance=folioBalance({stay,entries:[...rows(stay),e]});if(balance.status!=='calculated')return {status:'rejected',reason:balance.reason};
   db.prepare('INSERT INTO folio VALUES(?,?,?,?,?,?)').run(...k,stay.id,ref,command.id,JSON.stringify(e));if(cashControl&&physicalKinds.includes(proof.kind)&&proof.method==='cash'){const movement={id:e.id,organizationId:stay.organizationId,siteId:stay.siteId,sessionId:session.id,businessDate:session.businessDate,status:'confirmed',direction:['payment','deposit_held'].includes(proof.kind)?'cash_in':'cash_out',currency:'XAF',amountXaf:proof.amount,evidenceRef:proof.reference};db.prepare('INSERT INTO cash_movements VALUES(?,?,?,?,?)').run(...k,session.businessDate,ref,JSON.stringify(movement))}if(failBeforeOutbox)throw Error('INJECTED_OUTBOX_FAILURE');db.prepare('INSERT INTO folio_outbox VALUES(?,?,?,?)').run(...k,ref,JSON.stringify({type:'cash_entry_committed',entryId:e.id}));return {status:'committed',balance,replayed:false};
  
 };
 return {seedReception({stay,room}={}){
  if(!cashControl||!stay||!room||![stay.id,stay.organizationId,stay.siteId,room.id].every(id)||stay.roomId!==room.id||room.organizationId!==stay.organizationId||room.siteId!==stay.siteId||stay.status!=='open'||room.status!=='occupied'||!Number.isSafeInteger(stay.version)||!Number.isSafeInteger(room.version))throw Error('FIXTURE');
  return serial(()=>{const k=[stay.organizationId,stay.siteId];db.prepare('INSERT INTO reception_stays VALUES(?,?,?,?)').run(...k,stay.id,JSON.stringify(stay));db.prepare('INSERT INTO reception_rooms VALUES(?,?,?,?)').run(...k,room.id,JSON.stringify(room));return {status:'committed'}});
 },
 checkout({organizationId,siteId,stayId,roomId,actor,event,key,settlements=[]}={}){
  if(!cashControl||actor?.verified!==true||actor.role!=='manager'||actor.organizationId!==organizationId||actor.siteId!==siteId||![stayId,roomId,event?.id].every(id)||event.action!=='checkout'||!Array.isArray(settlements)||settlements.length>10)return Promise.resolve({status:'rejected',reason:'SCOPE'});
  // A rejected settlement or checkout throws a private sentinel, so every write rolls back.
  const stop=reason=>{const e=Error('CHECKOUT_REJECTED');e.checkoutReason=reason;throw e};
  return serial(()=>{const k=[organizationId,siteId],prior=persisted('checkout_events',k,event.id);
   if(prior)return prior.stayId===stayId&&prior.roomId===roomId&&prior.actorId===actor.id&&prior.expectedVersion===event.expectedVersion&&prior.roomVersion===event.roomVersion&&JSON.stringify(prior.settlements)===JSON.stringify(settlements)?{status:'committed',replayed:true}:{status:'rejected',reason:'COMMAND_COLLISION'};
   const stay=persisted('reception_stays',k,stayId),room=persisted('reception_rooms',k,roomId);
   if(!stay||!room||stay.status!=='open'||stay.roomId!==roomId||stay.version!==event.expectedVersion||room.version!==event.roomVersion||stay.version>=Number.MAX_SAFE_INTEGER||room.version>=Number.MAX_SAFE_INTEGER)return {status:'rejected',reason:'SCOPE_OR_VERSION'};
   for(const proof of settlements){if(!proof||!['payment','deposit_returned','refund'].includes(proof.kind))stop('SETTLEMENT_KIND');const r=postCashLocked({stay,actor,command:{id:proof.commandId},proof});if(r.status!=='committed')stop(r.reason??'SETTLEMENT');}
   const entries=rows(stay),b=folioBalance({stay,entries});if(!entries.length||b.status!=='calculated'||b.balance!==0||b.credit!==0||b.depositOutstanding!==0||entries.some(e=>e.status!=='confirmed'))stop('FOLIO_OR_DEPOSIT_REVIEW');
   const f={stayId,organizationId,siteId,status:'verified',balanceXaf:0},d=receptionDecision({stay,room,actor,event,folio:f,deposit:{...f,status:'settled'},key});
   const transition=prepareRoomTransition({room,actor,action:'checkout',stay:{...stay,status:'checkout_authorized'},expectedVersion:event.roomVersion});if(d.status!=='ready_for_atomic_server_transaction'||transition.status!=='ready_for_server_transaction'||transition.to!==d.roomTo)stop(d.reason??'ROOM_TRANSITION');
   db.prepare('UPDATE reception_stays SET body=? WHERE org=? AND site=? AND id=?').run(JSON.stringify({...stay,status:'closed',version:stay.version+1}),...k,stayId);
   db.prepare('UPDATE reception_rooms SET body=? WHERE org=? AND site=? AND id=?').run(JSON.stringify({...room,status:d.roomTo,version:room.version+1}),...k,roomId);
   db.prepare('INSERT INTO checkout_events VALUES(?,?,?,?)').run(...k,event.id,JSON.stringify({stayId,roomId,actorId:actor.id,expectedVersion:event.expectedVersion,roomVersion:event.roomVersion,settlements}));
   if(failBeforeOutbox)throw Error('INJECTED_OUTBOX_FAILURE');
   db.prepare('INSERT INTO folio_outbox VALUES(?,?,?,?)').run(...k,'checkout:'+event.id,JSON.stringify({type:'checkout_committed',stayId,roomId,housekeepingRequired:true}));
   return {status:'committed',stayStatus:'closed',roomStatus:d.roomTo,replayed:false};
  }).catch(e=>{if(e.checkoutReason)return {status:'rejected',reason:e.checkoutReason};throw e});
 },
 receptionView({organizationId,siteId,stayId,roomId,actor}={}){if(actor?.verified!==true||actor.organizationId!==organizationId||actor.siteId!==siteId||!['manager','reception'].includes(actor.role))return {status:'rejected',reason:'SCOPE'};const k=[organizationId,siteId];return {status:'available',stay:persisted('reception_stays',k,stayId),room:persisted('reception_rooms',k,roomId)}},
 openCashSession({session,opening,actor}={}){
  if(!cashControl||actor?.verified!==true||actor.role!=='manager'||actor.organizationId!==session?.organizationId||actor.siteId!==session?.siteId||!id(session?.id)||!date(session.businessDate)||session.state!=='open'||session.version!==0||opening?.verified!==true||opening.sessionId!==session.id||opening.organizationId!==session.organizationId||opening.siteId!==session.siteId||opening.businessDate!==session.businessDate||opening.status!=='confirmed'||!Number.isSafeInteger(opening.amountXaf)||opening.amountXaf<0||!id(opening.ref))return Promise.resolve({status:'rejected',reason:'OPENING_PROOF'});
  return serial(()=>{const k=[session.organizationId,session.siteId];if(cashSession(k,session.businessDate)||db.prepare('SELECT id FROM cash_sessions WHERE org=? AND site=? AND id=?').get(...k,session.id))return {status:'rejected',reason:'SESSION_EXISTS'};db.prepare('INSERT INTO cash_sessions VALUES(?,?,?,?,?)').run(...k,session.businessDate,session.id,JSON.stringify({...session,opening}));return {status:'committed'}});
 },closeCashSession({organizationId,siteId,businessDate,actor,count,snapshot,exceptions,expectedVersion,at,maxAgeMs}={}){
  if(!cashControl||actor?.verified!==true||actor.role!=='manager'||actor.organizationId!==organizationId||actor.siteId!==siteId||count?.verified!==true||!date(businessDate))return Promise.resolve({status:'rejected',reason:'SCOPE_OR_COUNT'});
  return serial(()=>{const k=[organizationId,siteId],session=cashSession(k,businessDate);if(!session||session.state!=='open')return {status:'rejected',reason:'SESSION_CLOSED_OR_UNKNOWN'};
   const movements=db.prepare('SELECT body FROM cash_movements WHERE org=? AND site=? AND date=? ORDER BY rowid').all(...k,businessDate).map(r=>JSON.parse(r.body));
   const r=prepareNightClosure({session:{...session,movementsComplete:true},actor,opening:session.opening,movements,count,exceptions,expectedVersion,at});if(r.status!=='ready_for_atomic_daily_closure')return r;
   const report=hotelBriefing({snapshot,actor:{...actor,siteIds:[siteId]},now:at,maxAgeMs});if(report.status!=='prepared'||report.date!==businessDate||report.siteId!==siteId)return {status:'rejected',reason:'REPORT_REVIEW'};
   db.prepare('UPDATE cash_sessions SET body=? WHERE org=? AND site=? AND date=?').run(JSON.stringify({...session,state:'closed',version:session.version+1,closure:r}),...k,businessDate);if(failBeforeOutbox)throw Error('INJECTED_OUTBOX_FAILURE');db.prepare('INSERT INTO cash_reports VALUES(?,?,?,?)').run(...k,businessDate,JSON.stringify({...report,siteName:snapshot.siteName??null}));return {status:'committed',expectedCash:r.expectedCash,movementCount:movements.length,deliveryConfirmed:false};
  });
 },exportCashReport({organizationId,siteId,businessDate,actor,format}={}){if(actor?.verified!==true||actor.organizationId!==organizationId||!Array.isArray(actor.siteIds)||!actor.siteIds.includes(siteId)||!['manager','group_director','owner'].includes(actor.role))return {status:'rejected',reason:'SCOPE'};const row=db.prepare('SELECT body FROM cash_reports WHERE org=? AND site=? AND date=?').get(organizationId,siteId,businessDate);return row?hotelReportBytes(JSON.parse(row.body),format):{status:'unavailable'}},postCash(input){return serial(()=>postCashLocked(input));
 },issueLabInvoice({stay,actor,document,policy,now}={}){
  if(!authorized(stay,actor)||document?.kind!=='invoice'||document.organizationId!==stay.organizationId||document.siteId!==stay.siteId||document.customerRef!==stay.customerRef||document.stayId!==stay.id)return Promise.resolve({status:'rejected',reason:'SCOPE'});
  return serial(()=>{const k=[stay.organizationId,stay.siteId],existing=db.prepare('SELECT body FROM invoices WHERE org=? AND site=? AND stay=?').get(...k,stay.id);if(existing)return {status:'rejected',reason:'ALREADY_INVOICED'};
   const ledger=folioBalance({stay,entries:rows(stay)}),quote=commercialDocument({document,policy,actor,now});if(ledger.status!=='calculated'||quote.status!=='ready_for_server_document_review'||ledger.balance!==0||ledger.depositOutstanding!==0||quote.totalXaf!==ledger.netCharges||!rows(stay).length)return {status:'rejected',reason:'LEDGER_OR_DOCUMENT_MISMATCH'};
   const body={status:'committed',labOnly:true,officialInvoiceIssued:false,documentId:document.id,totalXaf:quote.totalXaf,stayId:stay.id};db.prepare('INSERT INTO invoices VALUES(?,?,?,?,?)').run(...k,document.id,stay.id,JSON.stringify(body));return body;
  });
 },execute:command=>executeZippleFolio({command,repository}),balance(stay){const entries=db.prepare('SELECT body FROM folio WHERE org=? AND site=? AND stay=? ORDER BY rowid').all(stay.organizationId,stay.siteId,stay.id).map(r=>JSON.parse(r.body));return folioBalance({stay,entries})},inspect(org,site){return {entries:db.prepare('SELECT body FROM folio WHERE org=? AND site=?').all(org,site).map(r=>JSON.parse(r.body)),outbox:db.prepare('SELECT body FROM folio_outbox WHERE org=? AND site=?').all(org,site).map(r=>JSON.parse(r.body))}},close(){db.close()}};
}
