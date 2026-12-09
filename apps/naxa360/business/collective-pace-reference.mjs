// Collective working-day baseline: use the authorized full cascade, not independently summed forecasts.
import {calculateWorkingPace} from '../bi/working-pace.mjs';
import {validatePaceConfig} from './personal-pace-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const uint=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,39})$/.test(v);
const profiles=['supervisor','manager','director'];
export function validateCollectivePace(v){
 if(!v||!profiles.includes(v.profile)||!id(v.rootId))throw Error('INVALID_CONFIGURATION');
 const {rootId,profile,...calendar}=v;validatePaceConfig(calendar);
}
export async function readCollectivePace({ctx,configuration:v,calendarId,calendarVersion,asOf,knownAt,read}){
 validateCollectivePace(v);
 if(!ctx.capabilities.includes(v.profile))throw Error('FORBIDDEN');
 if(!iso(asOf)||!iso(knownAt)||!asOf.endsWith('T00:00:00.000Z')||asOf>knownAt||knownAt>ctx.now)throw Error('INVALID_INPUT');
 const localDay=asOf.slice(0,10),start=v.start+'T00:00:00.000Z',end=v.end+'T00:00:00.000Z';
 if(localDay<v.start||localDay>v.end)throw Error('INVALID_INPUT');
 if(localDay===v.start)return {status:'DATA_UNAVAILABLE',reason:'NO_ELAPSED_PERIOD'};
 const r=await read({rootId:v.rootId,productId:v.productId,asOf});
 if(['FORBIDDEN','FORBIDDEN_OR_UNCONFIGURED'].includes(r?.status))return {status:'FORBIDDEN'};
 if(r?.status!=='OK')return {status:['ALLOCATION_MISMATCH','CONFIGURATION_REQUIRED','DATA_UNAVAILABLE'].includes(r?.status)?r.status:'DATA_UNAVAILABLE'};
 if(r.rootId!==v.rootId||r.consistency!=='REPEATABLE_READ'||r.asOf!==asOf||r.knownAt!==knownAt||r.periodStart!==start||r.periodEnd!==asOf||r.metric!==v.metric||r.currency!==v.currency||!Array.isArray(r.rows))return {status:'DATA_UNAVAILABLE',reason:'COHORT_MISMATCH'};
 // Require all allocations stable throughout the declared horizon; never infer an upcoming target.
 if(!r.rows.length||r.rows.some(row=>{const p=row.calculation?.policy;return !p||p.tenantId!==ctx.tenantId||p.type!=='target'||p.status!=='published'||p.scope?.productId!==v.productId||p.scope?.[row.kind==='unit'?'unitId':'assignmentId']!==row.id||p.payload?.direction!=='higher'||!iso(p.validFrom)||p.validFrom>start||p.validTo!==null&&(!iso(p.validTo)||p.validTo<=end)||!uint(row.target)||String(p.payload.target)!==row.target}))return {status:'CONFIGURATION_REQUIRED',reason:'HORIZON_NOT_COVERED'};
 const root=r.rows.find(row=>row.kind==='unit'&&row.id===v.rootId);
 if(!root||!uint(root.actual)||BigInt(root.actual)>BigInt(Number.MAX_SAFE_INTEGER)||!id(root.coverageId))return {status:'DATA_UNAVAILABLE'};
 const calendar={tenantId:ctx.tenantId,id:calendarId,version:calendarVersion,status:'published',start:v.start,end:v.end,days:v.days};
 const pace=calculateWorkingPace({tenantId:ctx.tenantId,subjectId:v.rootId,subjectKind:'unit',policy:root.calculation.policy,calendar,asOf,localDay,fact:{tenantId:ctx.tenantId,subjectId:v.rootId,productId:v.productId,calendarId,calendarVersion,periodStart:v.start,throughExclusive:localDay,asOf,status:'VERIFIED',coverageId:root.coverageId,actual:Number(root.actual)}});
 if(pace.status!=='OK')return {status:pace.status};
 const {linearForecast:f}=pace,target=BigInt(root.target),actual=BigInt(root.actual);
 const alert=localDay===v.end?(actual<target?'CLOSED_BELOW_TARGET':'CLOSED_MET'):!f?'INSUFFICIENT_ELAPSED_DAYS':BigInt(f.numerator)*10000n<target*BigInt(f.denominator)*BigInt(v.alertBelowBps)?'BELOW_CONFIGURED_BASELINE':'NO_THRESHOLD_ALERT';
 return {...pace,actual:root.actual,target:root.target,productId:v.productId,rootId:v.rootId,profile:v.profile,metric:v.metric,currency:v.currency,asOf,knownAt,alert,alertBelowBps:v.alertBelowBps,classification:'COLLECTIVE_LINEAR_BASELINE',calendarTimeZone:'UTC'};
}
