// Read-only isolated finance replica; never overwrites local declarations or asserts payment.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const seq=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(v)&&BigInt(v)<=9223372036854775807n;
const label=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=120;
const kinds=['income','expense','budget','receivable','payable'];
const scopeOk=s=>uuid(s?.siteId)&&uuid(s?.organizationId);
export const emptyFinanceReplica=scope=>{if(!scopeOk(scope))throw Error('INVALID_SCOPE');return {schema:1,siteId:scope.siteId,organizationId:scope.organizationId,cursor:'0',entries:[],verifiedPayment:false,posted:false}};
export function projectFinancePage(state,page){
 if(!scopeOk(state)||state.schema!==1||!seq(state.cursor)||!Array.isArray(state.entries)||!page||page.siteId!==state.siteId||page.organizationId!==state.organizationId||!Array.isArray(page.events)||page.events.length>100||typeof page.hasMore!=='boolean'||page.hasMore&&page.events.length!==100||!seq(page.next))return null;
 let cursor=BigInt(state.cursor),entries=state.entries.map(e=>({...e}));const events=new Set();
 for(const item of page.events){
  const r=item?.receipt,c=item?.command,p=c?.payload;
  if(!r||r.siteId!==state.siteId||r.organizationId!==state.organizationId||!uuid(r.entryId)||!uuid(r.eventId)||events.has(r.eventId)||!seq(r.sequence)||BigInt(r.sequence)<=cursor||r.state!=='acknowledged'||r.posted!==false||r.verifiedPayment!==false||!Number.isSafeInteger(r.version)||r.version!==c?.expectedVersion+1||!p||!date(p.date)||!label(p.reference))return null;
  const i=entries.findIndex(e=>e.id===r.entryId);
  if(p.kind==='record'){
   if(i>=0||r.version!==1||!kinds.includes(p.nature)||!Number.isSafeInteger(p.amountXaf)||p.amountXaf<=0||entries.some(e=>e.reference.toLowerCase()===p.reference.trim().toLowerCase())||Object.keys(p).length!==5)return null;
   entries.push({id:r.entryId,date:p.date,nature:p.nature,amountXaf:p.amountXaf,reference:p.reference.trim(),locked:false,version:1});
  }else if(p.kind==='lock'){
   if(i<0||entries[i].locked||entries[i].version!==c.expectedVersion||p.date<entries[i].date||Object.keys(p).length!==3)return null;
   entries[i]={...entries[i],locked:true,version:r.version,lockReference:p.reference.trim(),lockDate:p.date};
  }else return null;
  events.add(r.eventId);cursor=BigInt(r.sequence);
 }
 if(cursor!==BigInt(page.next))return null;
 return {...state,cursor:page.next,entries,verifiedPayment:false,posted:false};
}
export function replicaTotals(state){
 if(!scopeOk(state)||!Array.isArray(state.entries))return null;
 const totals=Object.fromEntries(kinds.map(k=>[k,0n]));for(const e of state.entries)totals[e.nature]+=BigInt(e.amountXaf);
 return Object.fromEntries(kinds.map(k=>[k,totals[k].toString()]));
}
// Convert only explicit local finance declarations and locks. Local review is not a server event.
export function financeEventsFromLocal(s,scope){
 if(!scopeOk(scope))return null;return preflightFinanceLocal(s,scope.siteId);
}
export function preflightFinanceLocal(s,siteId){
 if(!uuid(siteId)||!Array.isArray(s?.outbox))return null;
 const out=[],known=new Set(),cancelled=new Set((s.launchDossiers??[]).filter(x=>x.farmId===siteId&&x.domain==='journal'&&x.status==='cancelled').map(x=>x.id));
 for(const row of s.outbox){const c=row.command,p=c?.payload;if(c?.farmId!==siteId||p?.domain!=='journal'||cancelled.has(c.entityId))continue;
  if(c.kind==='launch.create'){const f=p.fields;if(!uuid(c.id)||!uuid(c.entityId)||!f||!date(f.f0)||!kinds.includes(f.f1)||!Number.isSafeInteger(f.f2)||f.f2<=0||!label(f.f3)||known.has(c.entityId))return null;known.add(c.entityId);out.push({eventId:c.id,entryId:c.entityId,expectedVersion:0,command:{kind:'record',date:f.f0,nature:f.f1,amountXaf:f.f2,reference:f.f3.trim()}})}
  else if(c.kind==='launch.decide'&&p.action==='lock_journal'){if(!uuid(c.id)||!known.has(c.entityId)||!date(p.date)||!label(p.reference)||p.confirm!==true)return null;out.push({eventId:c.id,entryId:c.entityId,expectedVersion:1,command:{kind:'lock',date:p.date,reference:p.reference.trim()}})}
 }
 return {events:out,localOnly:true,acknowledged:0};
}
