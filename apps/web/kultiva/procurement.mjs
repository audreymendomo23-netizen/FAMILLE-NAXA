import {applyOperations} from './operations.mjs';
import {applyLedger} from './ledger.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const text=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const no=reason=>({ok:false,reason});
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export function procurementSources(s,farmId){
 return (s.launchDossiers??[]).filter(x=>x.farmId===farmId&&x.domain==='purchase'&&x.status==='reviewed_local'&&x.decision==='approved_local'&&!(s.procurementReceipts??[]).some(r=>r.farmId===farmId&&r.purchaseId===x.id));
}
export function applyProcurement(s,c){
 if(s?.schema!==1||![c?.id,c?.entityId,c?.farmId].every(id)||c.expectedVersion!==0||c.kind!=='procurement.receive')return no('INVALID_PROCUREMENT_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(stable(prior.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},receipts=s.procurementReceipts??[];
 const purchase=procurementSources(s,c.farmId).find(x=>x.id===p.purchaseId);
 const item=(s.inputs??[]).find(x=>x.id===p.inputId&&x.farmId===c.farmId);
 if(!purchase||!item||item.unit!=='g'||item.name.trim().toUpperCase()!==purchase.fields.f1.trim().toUpperCase()||receipts.some(r=>r.id===c.entityId)||!text(p.supplier)||!text(p.reference)||!Number.isSafeInteger(p.amountXaf)||p.amountXaf<1||p.amountXaf>purchase.fields.f3||typeof p.date!=='string'||p.date<purchase.fields.f4||p.date<(purchase.decisionDate??purchase.fields.f4))return no('INVALID_PURCHASE_RECEIPT');
 // Stage both pure reducers; publish neither if one fails. The compound command is the only outbox event.
 const moved=applyOperations(s,{id:c.id,kind:'input.move',farmId:c.farmId,entityId:item.id,expectedVersion:p.inputVersion,payload:{type:'receipt',quantity:purchase.fields.f2,date:p.date,reference:p.reference,supplier:p.supplier}});
 if(!moved.ok||moved.duplicate)return no(moved.reason??'INVALID_MOVEMENT');
 const posted=applyLedger({...moved.state,outbox:s.outbox},{id:c.id,kind:'ledger.post',farmId:c.farmId,entityId:c.entityId,expectedVersion:0,payload:{date:p.date,reference:p.reference,debit:p.debit,credit:p.credit,amountXaf:p.amountXaf}});
 if(!posted.ok||posted.duplicate)return no(posted.reason??'INVALID_LEDGER');
 return {ok:true,state:{...posted.state,procurementReceipts:[...receipts,{id:c.entityId,purchaseId:purchase.id,farmId:c.farmId,inputId:item.id,quantityG:purchase.fields.f2,date:p.date,supplier:p.supplier.trim(),reference:p.reference.trim(),amountXaf:p.amountXaf,paymentState:'unverified'}],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
