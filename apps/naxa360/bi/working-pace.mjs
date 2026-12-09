// Reference PERF-04/PERF-07: explicit published calendar, verified fact and existing target engine.
// Dates are tenant-local civil dates already mapped by the trusted server, not browser timezone.
import {snapshot} from '../domain/domain.mjs';
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00.000Z'))&&new Date(v+'T00:00:00.000Z').toISOString().slice(0,10)===v;
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const uint=v=>Number.isSafeInteger(v)&&v>=0;
const ratio=(n,d)=>d===0n?null:{numerator:n.toString(),denominator:d.toString()};
export function calculateWorkingPace({tenantId,subjectId,policy,calendar,fact,asOf,localDay,subjectKind='personal'}){
 if(!id(tenantId)||!id(subjectId)||!iso(asOf)||!day(localDay))throw Error('INVALID_PACE_CONTEXT');
 if(!policy||!calendar)return {status:'CONFIGURATION_REQUIRED'};
 if(policy.tenantId!==tenantId||policy.type!=='target'||policy.status!=='published'||!['personal','unit'].includes(subjectKind)||policy.scope?.[subjectKind==='unit'?'unitId':'assignmentId']!==subjectId||policy.payload?.direction!=='higher')throw Error('INVALID_PACE_POLICY');
 if(calendar.tenantId!==tenantId||calendar.status!=='published'||!id(calendar.id)||!uint(calendar.version)||calendar.version<1||!day(calendar.start)||!day(calendar.end)||calendar.start>=calendar.end||localDay<calendar.start||localDay>calendar.end||!Array.isArray(calendar.days)||calendar.days.length>3660)throw Error('INVALID_CALENDAR');
 const span=(Date.parse(calendar.end)-Date.parse(calendar.start))/86400000;
 if(span!==calendar.days.length)throw Error('INCOMPLETE_CALENDAR');
 let elapsed=0,total=0;
 for(let i=0;i<span;i++){
  const d=calendar.days[i],expected=new Date(Date.parse(calendar.start)+i*86400000).toISOString().slice(0,10);
  if(!d||d.date!==expected||typeof d.working!=='boolean')throw Error('INVALID_CALENDAR_DAY');
  if(d.working){total++;if(d.date<localDay)elapsed++;}
 }
 if(total===0)return {status:'CONFIGURATION_REQUIRED'};
 if(!fact||fact.status!=='VERIFIED'||!id(fact.coverageId))return {status:'DATA_UNAVAILABLE'};
 if(fact.tenantId!==tenantId||fact.subjectId!==subjectId||fact.productId!==policy.scope.productId||fact.calendarId!==calendar.id||fact.calendarVersion!==calendar.version||fact.periodStart!==calendar.start||fact.throughExclusive!==localDay||fact.asOf!==asOf||!uint(fact.actual))throw Error('INVALID_PACE_FACT');
 const calculation=snapshot(policy,{actual:fact.actual},asOf);
 if(calculation.result.status!=='OK')return {status:calculation.result.status};
 const actual=BigInt(fact.actual),remaining=BigInt(calculation.result.remaining),e=BigInt(elapsed),t=BigInt(total),left=t-e;
 return {status:'OK',calendarId:calendar.id,calendarVersion:calendar.version,coverageId:fact.coverageId,calculation,elapsedWorkingDays:elapsed,remainingWorkingDays:Number(left),currentDailyPace:ratio(actual,e),requiredDailyPace:ratio(remaining,left),linearForecast:ratio(actual*t,e),forecastMethod:'LINEAR_WORKING_DAY_BASELINE',confidence:'NOT_ESTIMATED'};
}
