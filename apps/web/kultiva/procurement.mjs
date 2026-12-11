import {untrackedQuantity,applyInputLots,nextLot,locationWithdrawalAllowed} from './input-lots.mjs';
import {applyOperations} from './operations.mjs';
import {applyLedger} from './ledger.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const text=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const no=reason=>({ok:false,reason});
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export function procurementProgress(s,p){
 const rows=(s.procurementReceipts??[]).filter(r=>r.farmId===p.farmId&&r.purchaseId===p.id);
 const received=rows.reduce((n,r)=>n+BigInt(r.quantityG),0n),spent=rows.reduce((n,r)=>n+BigInt(r.amountXaf),0n);
 return {receivedG:Number(received),remainingG:Number(BigInt(p.fields.f2)-received),spentXaf:Number(spent),remainingXaf:Number(BigInt(p.fields.f3)-spent),rows};
}
export function procurementSources(s,farmId){
 return (s.launchDossiers??[]).filter(x=>x.farmId===farmId&&x.domain==='purchase'&&x.status==='reviewed_local'&&x.decision==='approved_local'&&procurementProgress(s,x).remainingG>0&&procurementProgress(s,x).remainingXaf>0);
}
export function applyProcurement(s,c){
 if(s?.schema!==1||![c?.id,c?.entityId,c?.farmId].every(id)||c.expectedVersion!==0||!['procurement.receive','procurement.allocate'].includes(c.kind))return no('INVALID_PROCUREMENT_COMMAND');
 const prior=s.outbox.find(x=>x.id===c.id);if(prior)return JSON.stringify(stable(prior.command))===JSON.stringify(stable(c))?{ok:true,state:s,duplicate:true}:no('EVENT_ID_COLLISION');
 const p=c.payload??{},receipts=s.procurementReceipts??[];
 if(c.kind==='procurement.allocate'){
  const receipt=receipts.find(x=>x.id===p.receiptId&&x.farmId===c.farmId);
  const purchase=receipt&&(s.launchDossiers??[]).find(x=>x.id===receipt.purchaseId&&x.farmId===c.farmId&&x.domain==='purchase');
  const member=purchase&&(s.members??[]).find(x=>x.id===p.memberId&&x.farmId===c.farmId&&x.groupId===purchase.fields.f0&&x.status==='active');
  const item=receipt&&(s.inputs??[]).find(x=>x.id===receipt.inputId&&x.farmId===c.farmId&&x.unit==='g');
  const rows=s.procurementAllocations??[];
  const allocated=rows.filter(x=>x.farmId===c.farmId&&x.receiptId===p.receiptId).reduce((n,x)=>n+BigInt(x.quantityG),0n);
  const physical=receipt?.lotId?(s.inputLots??[]).find(x=>x.id===receipt.lotId&&x.farmId===c.farmId&&x.inputId===item?.id):null;
  const dateOk=typeof p.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(Date.parse(p.date))&&new Date(p.date).toISOString().slice(0,10)===p.date;
  if(!receipt||!purchase||!member||!item||!dateOk||p.date<receipt.date||member.statusDate&&p.date<member.statusDate||item.version!==p.inputVersion||!Number.isSafeInteger(item.version+1)||!Number.isSafeInteger(p.quantityG)||p.quantityG<=0||p.quantityG>(receipt.lotId?(physical?.remaining??0):untrackedQuantity(s,item))||allocated+BigInt(p.quantityG)>BigInt(receipt.quantityG)||!text(p.reference)||rows.some(x=>x.id===c.entityId||x.farmId===c.farmId&&x.reference.toUpperCase()===p.reference.trim().toUpperCase()))return no('INVALID_ALLOCATION');
  if(receipt.lotId&&(!physical||p.date<physical.received||p.date>physical.expiry||nextLot(s,item,p.date)?.id!==physical.id||(s.inputLotMoves??[]).some(x=>x.farmId===c.farmId&&x.inputId===item.id&&(x.date>p.date||x.reference.toUpperCase()===p.reference.trim().toUpperCase()))))return no('EXPIRED_OR_FEFO_REQUIRED');
  if(physical&&!locationWithdrawalAllowed(s,physical,p.quantityG,Object.hasOwn(p,'origin'),p.origin))return no('INVALID_DISTRIBUTION_LOCATION');
  const row={id:c.entityId,farmId:c.farmId,receiptId:receipt.id,memberId:member.id,inputId:item.id,date:p.date,quantityG:p.quantityG,reference:p.reference.trim(),paymentState:'unverified'};
  const movement={id:c.id,farmId:c.farmId,inputId:item.id,type:'distribution',quantity:p.quantityG,unit:'g',date:p.date,reference:row.reference,cycleId:null,supplier:null,receiptId:receipt.id,memberId:member.id};
  const lotProjection=physical?{inputLots:s.inputLots.map(x=>x.id===physical.id?{...x,remaining:x.remaining-p.quantityG}:x),inputLotMoves:[...(s.inputLotMoves??[]),{...movement,lotId:physical.id,...(Object.hasOwn(p,'origin')?{origin:p.origin}:{})}]}:{};
  if(physical)movement.lotId=physical.id;
  return {ok:true,state:{...s,...lotProjection,inputs:s.inputs.map(x=>x.id===item.id&&x.farmId===c.farmId?{...x,quantity:x.quantity-p.quantityG,version:x.version+1}:x),movements:[...(s.movements??[]),movement],procurementAllocations:[...rows,row],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
 }
 const purchase=procurementSources(s,c.farmId).find(x=>x.id===p.purchaseId);
 const item=(s.inputs??[]).find(x=>x.id===p.inputId&&x.farmId===c.farmId);
 if(!purchase||!item||item.unit!=='g'||item.name.trim().toUpperCase()!==purchase.fields.f1.trim().toUpperCase()||receipts.some(r=>r.id===c.entityId)||!text(p.supplier)||!text(p.reference)||!Number.isSafeInteger(p.amountXaf)||p.amountXaf<1||typeof p.date!=='string'||p.date<purchase.fields.f4||p.date<(purchase.decisionDate??purchase.fields.f4))return no('INVALID_PURCHASE_RECEIPT');
 const progress=procurementProgress(s,purchase);
 // Legacy full-receipt commands retain their exact replay semantics.
 const quantity=p.quantityG===undefined?purchase.fields.f2:p.quantityG;
 if(!Number.isSafeInteger(quantity)||quantity<=0||quantity>progress.remainingG||p.amountXaf>progress.remainingXaf||quantity<progress.remainingG&&p.amountXaf===progress.remainingXaf||progress.rows.some(r=>r.inputId!==item.id||r.date>p.date))return no('PURCHASE_QUANTITY_OR_BUDGET');
 // Stage both pure reducers; publish neither if one fails. The compound command is the only outbox event.
 const tracked=p.lotCode!==undefined||p.expiry!==undefined;
 const moved=tracked?applyInputLots(s,{id:c.id,kind:'inputlot.receive',farmId:c.farmId,entityId:c.entityId,expectedVersion:p.inputVersion,payload:{inputId:item.id,code:p.lotCode,expiry:p.expiry,quantity,date:p.date,reference:p.reference,supplier:p.supplier}}):applyOperations(s,{id:c.id,kind:'input.move',farmId:c.farmId,entityId:item.id,expectedVersion:p.inputVersion,payload:{type:'receipt',quantity,date:p.date,reference:p.reference,supplier:p.supplier}});
 if(!moved.ok||moved.duplicate)return no(moved.reason??'INVALID_MOVEMENT');
 const posted=applyLedger({...moved.state,outbox:s.outbox},{id:c.id,kind:'ledger.post',farmId:c.farmId,entityId:c.entityId,expectedVersion:0,payload:{date:p.date,reference:p.reference,debit:p.debit,credit:p.credit,amountXaf:p.amountXaf}});
 if(!posted.ok||posted.duplicate)return no(posted.reason??'INVALID_LEDGER');
 return {ok:true,state:{...posted.state,procurementReceipts:[...receipts,{id:c.entityId,purchaseId:purchase.id,farmId:c.farmId,inputId:item.id,quantityG:quantity,date:p.date,supplier:p.supplier.trim(),reference:p.reference.trim(),amountXaf:p.amountXaf,paymentState:'unverified',...(tracked?{lotId:c.entityId}:{})}],outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
