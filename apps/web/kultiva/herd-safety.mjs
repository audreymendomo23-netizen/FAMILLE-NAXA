// Conservative local herd-level health hold. No medical advice or inferred withdrawal duration.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const fail=reason=>({ok:false,reason});
export function herdBlocked(s,farmId,herdId,date){
 return (s.healthHolds??[]).some(h=>h.farmId===farmId&&h.herdId===herdId&&(h.releaseDate===null||date<h.releaseDate));
}
export function applyHerdSafety(s,c){
 if(s?.schema!==1||![c?.id,c?.farmId,c?.entityId].every(id)||c.expectedVersion!==0)return fail('INVALID_COMMAND');
 const prev=s.outbox.find(x=>x.id===c.id);if(prev)return JSON.stringify(prev.command)===JSON.stringify(c)?{ok:true,state:s,duplicate:true}:fail('EVENT_ID_COLLISION');
 const p=c.payload??{},holds=s.healthHolds??[],products=s.animalProducts??[];
 if(!day(p.date)||!label(p.reference))return fail('INVALID_HEALTH_RECORD');
 let n;
 if(c.kind==='health.hold'){
  const h=(s.herds??[]).find(x=>x.farmId===c.farmId&&x.id===p.herdId);
  if(!h||p.date<h.start||holds.some(x=>x.id===c.entityId)||!['quarantine','withdrawal'].includes(p.type)||!day(p.notBefore)||p.notBefore<p.date||!label(p.reason))return fail('INVALID_HOLD');
  n={...s,healthHolds:[...holds,{id:c.entityId,farmId:c.farmId,herdId:h.id,date:p.date,notBefore:p.notBefore,type:p.type,reason:p.reason.trim(),reference:p.reference.trim(),releaseDate:null}]};
 }else if(c.kind==='health.release'){
  const h=holds.find(x=>x.id===c.entityId&&x.farmId===c.farmId);
  if(!h||h.releaseDate!==null||p.date<h.notBefore||p.confirm!==true)return fail('INVALID_RELEASE');
  n={...s,healthHolds:holds.map(x=>x.id===h.id?{...x,releaseDate:p.date,releaseReference:p.reference.trim()}:x)};
 }else if(c.kind==='health.product'){
  const h=(s.herds??[]).find(x=>x.farmId===c.farmId&&x.id===p.herdId);
  if(!h||h.count===0||p.date<h.start||products.some(x=>x.id===c.entityId)||!['eggs','milk'].includes(p.type)||!Number.isSafeInteger(p.quantity)||p.quantity<=0)return fail('INVALID_PRODUCT');
  n={...s,animalProducts:[...products,{id:c.entityId,farmId:c.farmId,herdId:h.id,date:p.date,type:p.type,unit:p.type==='eggs'?'piece':'ml',quantity:p.quantity,reference:p.reference.trim(),heldAtRecord:herdBlocked(s,c.farmId,h.id,p.date)}]};
 }else return fail('UNKNOWN_KIND');
 return {ok:true,state:{...n,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
