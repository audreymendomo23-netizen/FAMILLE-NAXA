// REV-02: exact shared allocation of an existing estimated commission, plus separate fixed remuneration preview.
// No payroll, payment or implicit FX. Prorata uses explicitly approved UTC civil-day intervals.
import {roundRatio} from '../domain/domain.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const money=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,39})$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00.000Z'))&&new Date(v+'T00:00:00.000Z').toISOString().slice(0,10)===v;
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const need=(v,e='INVALID_ALLOCATION_CONFIGURATION')=>{if(!v)throw Error(e)};
export function validateAllocation(v){
 need(exact(v,['commercialId','productId','currency','periodStart','periodEnd','fixedMinor','eligibleIntervals','rounding','shares'])&&id(v.commercialId)&&id(v.productId)&&/^[A-Z]{3}$/.test(v.currency)&&day(v.periodStart)&&day(v.periodEnd)&&v.periodStart<v.periodEnd&&money(v.fixedMinor)&&['down','half_up'].includes(v.rounding)&&Array.isArray(v.eligibleIntervals)&&v.eligibleIntervals.length<=366&&Array.isArray(v.shares)&&v.shares.length>0&&v.shares.length<=100);
 let previous=v.periodStart;for(const x of v.eligibleIntervals){need(exact(x,['start','end'])&&day(x.start)&&day(x.end)&&x.start>=previous&&x.start<x.end&&x.end<=v.periodEnd);previous=x.end}
 let total=0;const seen=new Set();for(const x of v.shares){need(exact(x,['beneficiaryId','weightBps'])&&id(x.beneficiaryId)&&!seen.has(x.beneficiaryId)&&Number.isSafeInteger(x.weightBps)&&x.weightBps>0&&x.weightBps<=10000);seen.add(x.beneficiaryId);total+=x.weightBps}need(total===10000);
}
export function allocateCommission({commercialId,productId,estimate,configuration:v}){
 validateAllocation(v);
 need(commercialId===v.commercialId&&productId===v.productId&&estimate?.status==='OK'&&estimate.currency===v.currency&&estimate.periodStart===v.periodStart+'T00:00:00.000Z'&&estimate.periodEnd===v.periodEnd+'T00:00:00.000Z'&&money(estimate.estimatedMinor),'ALLOCATION_SCOPE_MISMATCH');
 const pool=BigInt(estimate.estimatedMinor),days=(a,b)=>BigInt((Date.parse(b)-Date.parse(a))/86400000);
 const totalDays=days(v.periodStart,v.periodEnd),eligibleDays=v.eligibleIntervals.reduce((n,x)=>n+days(x.start,x.end),0n);
 const fixed=roundRatio(BigInt(v.fixedMinor)*eligibleDays,totalDays,v.rounding);
 const rows=v.shares.map(x=>{const raw=pool*BigInt(x.weightBps);return {...x,amount:raw/10000n,remainder:raw%10000n}});
 let residual=pool-rows.reduce((n,x)=>n+x.amount,0n);
 rows.sort((a,b)=>a.remainder===b.remainder?(a.beneficiaryId<b.beneficiaryId?-1:1):a.remainder>b.remainder?-1:1);
 for(const row of rows){if(residual===0n)break;row.amount++;residual--}
 rows.sort((a,b)=>a.beneficiaryId<b.beneficiaryId?-1:1);
 return {status:'OK',classification:'ALLOCATION_PREVIEW',currency:v.currency,commissionPoolMinor:pool.toString(),fixedProratedMinor:fixed.toString(),eligibleDays:eligibleDays.toString(),periodDays:totalDays.toString(),beneficiaries:rows.map(({beneficiaryId,weightBps,amount})=>({beneficiaryId,weightBps,amountMinor:amount.toString()})),requiresApproval:true};
}
