// D02: combine published capacity and matrix configurations; require a complete trusted recurring-revenue snapshot.
import {simulateCapacity} from './capacity-allocation.mjs';
import {matrixRead} from './d01-completion.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const money=x=>typeof x==='string'&&/^(0|[1-9]\d{0,29})$/.test(x);
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const need=(x,e='INVALID_INPUT')=>{if(!x)throw Error(e)};
const unavailable=()=>({status:'DATA_UNAVAILABLE'});
export function matrixCapacity(s,ctx,d,capacity,matrix){
 need(exact(d,['policyId','version','matrixId','matrixVersion','total'])&&money(d.total));
 need(capacity.value.assignmentsId===matrix.value.assignmentsId&&capacity.value.assignmentsVersion===matrix.value.assignmentsVersion,'CONFIGURATION_REQUIRED');
 const v=capacity.value;need(v.periodStart<=ctx.now,'CONFIGURATION_REQUIRED');
 const members=new Set(v.members.map(x=>x.actorId));
 // A mid-period secondary mutation must not be hidden in a point-in-time matrix.
 need(matrix.value.links.filter(x=>members.has(x.actorId)&&x.start<v.periodEnd&&(x.end===null||v.periodStart<x.end)).every(x=>x.start<=v.periodStart&&(x.end===null||x.end>=v.periodEnd)),'CONFIGURATION_REQUIRED');
 const calc=simulateCapacity(s,ctx,{policyId:capacity.id,version:capacity.version,total:d.total},capacity),m=matrixRead(s,ctx,{policyId:matrix.id,version:matrix.version,asOf:v.periodStart},matrix);
 const plan=s.policies.find(x=>x.id===v.assignmentsId&&x.version===v.assignmentsVersion&&x.kind==='organization-assignments');
 const nodes=new Map(s.policies.find(x=>x.id===plan.value.planId&&x.version===plan.value.planVersion&&x.kind==='organization-plan').value.nodes.map(x=>[x.id,x]));
 const inRoot=x=>{let n=nodes.get(x);while(n){if(n.id===v.rootId)return true;n=nodes.get(n.parentId)}return false};
 const groups=new Map(),rows=[];
 for(const x of calc.rows){
  const r=m.rows.find(y=>y.actorId===x.actorId&&y.profile==='commercial');need(r,'CONFIGURATION_REQUIRED');
  const weights=[r.primary,...r.secondary];need(weights.every(y=>inRoot(y.unitId)),'CONFIGURATION_REQUIRED');
  const total=BigInt(x.target),split=weights.map(y=>({...y,amount:total*BigInt(y.weightBps)/10000n,remainder:total*BigInt(y.weightBps)%10000n}));
  let remaining=total-split.reduce((a,y)=>a+y.amount,0n);
  split.sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:a.unitId<b.unitId?-1:a.unitId>b.unitId?1:0);
  for(const y of split){if(remaining>0n){y.amount++;remaining--}groups.set(y.unitId,(groups.get(y.unitId)??0n)+y.amount)}
  need(remaining===0n,'DATA_UNAVAILABLE');rows.push({actorId:x.actorId,target:x.target,units:split.map(y=>({unitId:y.unitId,weightBps:y.weightBps,target:y.amount.toString()}))});
 }
 need([...groups.values()].reduce((a,b)=>a+b,0n)===BigInt(d.total),'DATA_UNAVAILABLE');
 return {status:'OK',classification:'MATRIX_CAPACITY_DIRECT_UNIT_SIMULATION_NOT_PUBLISHED_TARGET',capacity:{id:capacity.id,version:capacity.version},matrix:{id:matrix.id,version:matrix.version},productId:v.productId,rootId:v.rootId,total:d.total,rows,units:[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([unitId,target])=>({unitId,target:target.toString()}))};
}
export const recurringKinds=['recurring-revenue'];
export function validateRecurring(kind,v){
 need(kind==='recurring-revenue'&&exact(v,['productId','currency','maxAgeMinutes'])&&id(v.productId)&&typeof v.currency==='string'&&/^[A-Z]{3}$/.test(v.currency)&&uint(v.maxAgeMinutes)&&v.maxAgeMinutes>=1&&v.maxAgeMinutes<=1440);
}
export async function recurringRevenue(ctx,d,p,read){
 need(ctx.accessMode==='scoped'&&ctx.capabilities.includes('finance-estimate'),'FORBIDDEN');
 need(exact(d,['policyId','version','asOf'])&&iso(d.asOf)&&d.asOf<=ctx.now);
 if(typeof read!=='function')return unavailable();
 const q={productId:p.value.productId,currency:p.value.currency,asOf:d.asOf};let r;
 try{r=await read(ctx,q)}catch{return unavailable()}
 if(r?.status==='FORBIDDEN')return {status:'FORBIDDEN'};
 if(!exact(r,['status','tenantId','workspaceId','actorId','productId','currency','asOf','observedAt','coverageId','complete','consistency','subscriptions'])||r.status!=='OK'||r.tenantId!==ctx.tenantId||r.workspaceId!==ctx.workspaceId||r.actorId!==ctx.actorId||Object.entries(q).some(([k,v])=>r[k]!==v)||r.complete!==true||r.consistency!=='REPEATABLE_READ'||!id(r.coverageId)||!iso(r.observedAt)||r.observedAt<d.asOf||r.observedAt>ctx.now||Date.parse(ctx.now)-Date.parse(r.observedAt)>p.value.maxAgeMinutes*60000||!Array.isArray(r.subscriptions)||r.subscriptions.length>10000)return unavailable();
 const seen=new Set();let annual=0n;
 for(const x of r.subscriptions){
  if(!exact(x,['subscriptionId','revision','status','recurringNetMinor','intervalMonths','effectiveFrom','effectiveUntil'])||!id(x.subscriptionId)||seen.has(x.subscriptionId)||!uint(x.revision)||x.revision<1||x.status!=='ACTIVE_RECURRING'||!money(x.recurringNetMinor)||![1,2,3,4,6,12].includes(x.intervalMonths)||!iso(x.effectiveFrom)||x.effectiveFrom>d.asOf||!(x.effectiveUntil===null||iso(x.effectiveUntil)&&d.asOf<x.effectiveUntil))return unavailable();
  seen.add(x.subscriptionId);annual+=BigInt(x.recurringNetMinor)*BigInt(12/x.intervalMonths);
 }
 // Exact annualized run rate; retain the fractional monthly remainder instead of silently rounding per subscription.
 return {status:'OK',classification:'SCOPED_RECURRING_RUN_RATE_NOT_INVOICED_OR_COLLECTED',policyId:p.id,version:p.version,productId:q.productId,currency:q.currency,asOf:d.asOf,observedAt:r.observedAt,coverageId:r.coverageId,subscriptionCount:seen.size,arrMinor:annual.toString(),mrrMinorFloor:(annual/12n).toString(),mrrRemainderTwelfths:Number(annual%12n)};
}
