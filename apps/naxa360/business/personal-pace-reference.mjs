// Personal commercial forecast: published calendar, canonical target and attested partial projection.
import {calculateWorkingPace} from '../bi/working-pace.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00.000Z'))&&new Date(v+'T00:00:00.000Z').toISOString().slice(0,10)===v;
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const need=(v,e='INVALID_CONFIGURATION')=>{if(!v)throw Error(e)};
export function validatePaceConfig(v){
 need(exact(v,['productId','currency','metric','start','end','days','alertBelowBps'])&&id(v.productId)&&/^[A-Z]{3}$/.test(v.currency)&&['net_count','net_minor'].includes(v.metric)&&day(v.start)&&day(v.end)&&v.start<v.end&&Number.isSafeInteger(v.alertBelowBps)&&v.alertBelowBps>=0&&v.alertBelowBps<=10000&&Array.isArray(v.days)&&v.days.length<=3660);
 const span=(Date.parse(v.end)-Date.parse(v.start))/86400000;need(span===v.days.length&&v.days.some(x=>x?.working===true));
 for(let i=0;i<span;i++)need(exact(v.days[i],['date','working'])&&v.days[i].date===new Date(Date.parse(v.start)+i*86400000).toISOString().slice(0,10)&&typeof v.days[i].working==='boolean');
}
export async function readPersonalPace({ctx,configuration,calendarId,calendarVersion,asOf,knownAt,read}){
 validatePaceConfig(configuration);need(iso(asOf)&&iso(knownAt)&&asOf.endsWith('T00:00:00.000Z')&&asOf<=knownAt&&knownAt<=ctx.now,'INVALID_INPUT');
 const v=configuration,localDay=asOf.slice(0,10);need(localDay>=v.start&&localDay<=v.end,'INVALID_INPUT');
 if(localDay===v.start)return {status:'DATA_UNAVAILABLE',reason:'NO_ELAPSED_PERIOD'};
 const q={subjectId:ctx.actorId,productId:v.productId,currency:v.currency,metric:v.metric,periodStart:v.start+'T00:00:00.000Z',periodEnd:asOf,calendarEnd:v.end+'T00:00:00.000Z',asOf,knownAt};
 const r=await read(ctx,q);if(r?.status!=='OK')return {status:['FORBIDDEN','CONFIGURATION_REQUIRED','DATA_UNAVAILABLE'].includes(r?.status)?r.status:'DATA_UNAVAILABLE'};
 const policy=r.policy,f=r.fact;
 need(policy?.scope?.assignmentId===ctx.actorId&&policy.scope.productId===v.productId&&policy.validFrom<=q.periodStart&&(policy.validTo===null||policy.validTo>=q.calendarEnd),'INVALID_PACE_POLICY');
 if(!f||f.status!=='OK'||f.tenantId!==ctx.tenantId||f.commercialId!==ctx.actorId||f.productId!==v.productId||f.currency!==v.currency||!id(f.coverageId))return {status:'DATA_UNAVAILABLE'};
 const raw=v.metric==='net_count'?f.netCount:f.netMinor;
 if(typeof raw!=='string'||!/^(0|[1-9][0-9]{0,39})$/.test(raw)||BigInt(raw)>BigInt(Number.MAX_SAFE_INTEGER))return {status:'DATA_UNAVAILABLE'};
 const calendar={tenantId:ctx.tenantId,id:calendarId,version:calendarVersion,status:'published',start:v.start,end:v.end,days:v.days};
 const pace=calculateWorkingPace({tenantId:ctx.tenantId,subjectId:ctx.actorId,policy,calendar,asOf,localDay,fact:{tenantId:ctx.tenantId,subjectId:ctx.actorId,productId:v.productId,calendarId,calendarVersion,periodStart:v.start,throughExclusive:localDay,asOf,status:'VERIFIED',coverageId:f.coverageId,actual:Number(raw)}});
 if(pace.status!=='OK')return pace;
 const forecast=pace.linearForecast,target=BigInt(policy.payload.target);
 const alert=localDay===v.end?(BigInt(raw)<target?'CLOSED_BELOW_TARGET':'CLOSED_MET'):!forecast?'INSUFFICIENT_ELAPSED_DAYS':BigInt(forecast.numerator)*10000n<target*BigInt(forecast.denominator)*BigInt(v.alertBelowBps)?'BELOW_CONFIGURED_BASELINE':'NO_THRESHOLD_ALERT';
 return {...pace,alert,alertBelowBps:v.alertBelowBps,actual:raw,target:target.toString(),productId:v.productId,currency:v.currency,metric:v.metric,asOf,knownAt,classification:'PERSONAL_LINEAR_BASELINE',calendarTimeZone:'UTC'};
}
