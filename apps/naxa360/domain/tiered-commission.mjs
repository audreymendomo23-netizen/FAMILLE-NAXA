// REV-02 reference calculator: marginal bands, explicit per-band rounding, count gate, fixed bonus and cap.
// Server-side pure calculation; input facts/configuration must be obtained from trusted repositories.
// This is an estimate, never a payroll instruction or proof of payment.
import {roundRatio} from '../domain/domain.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const money=v=>typeof v==='string'&&/^(0|[1-9][0-9]{0,39})$/.test(v);
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const uint=v=>Number.isSafeInteger(v)&&v>=0;
export function estimateTieredCommission({tenantId,commercialId,productId,periodStart,periodEnd,asOf,knownAt,configuration,fact}){
 if(![tenantId,commercialId,productId].every(id)||![periodStart,periodEnd,asOf,knownAt].every(iso)||!(periodStart<periodEnd&&periodEnd<=asOf&&asOf<=knownAt))throw Error('INVALID_COMMISSION_CONTEXT');
 if(!configuration)return {status:'CONFIGURATION_REQUIRED'};
 const p=configuration;
 if(!exact(p,['tenantId','commercialId','productId','policyId','version','status','validFrom','validTo','currency','rounding','bands','minimumNetCount','bonusMinor','bonusNetCount','capMinor'])||p.tenantId!==tenantId||p.commercialId!==commercialId||p.productId!==productId||!id(p.policyId)||!uint(p.version)||p.version===0||p.status!=='published'||!iso(p.validFrom)||(p.validTo!==null&&(!iso(p.validTo)||p.validTo<=p.validFrom))||!/^[A-Z]{3}$/.test(p.currency)||!['down','half_up'].includes(p.rounding)||!money(p.minimumNetCount)||!money(p.bonusMinor)||!money(p.bonusNetCount)||(p.capMinor!==null&&!money(p.capMinor))||!Array.isArray(p.bands)||!p.bands.length||p.bands.length>100)throw Error('INVALID_COMMISSION_CONFIGURATION');
 if(p.validFrom>periodStart||(p.validTo!==null&&p.validTo<=asOf))return {status:'CONFIGURATION_REQUIRED'};
 let lower=0n;
 for(let i=0;i<p.bands.length;i++){const b=p.bands[i];if(!exact(b,['upToMinor','rateBps'])||!uint(b.rateBps)||b.rateBps>10000||(i===p.bands.length-1?b.upToMinor!==null:!money(b.upToMinor)||BigInt(b.upToMinor)<=lower))throw Error('INVALID_COMMISSION_BANDS');if(b.upToMinor!==null)lower=BigInt(b.upToMinor);}
 if(!fact||fact.status==='DATA_UNAVAILABLE')return {status:'DATA_UNAVAILABLE'};
 if(fact.status!=='OK'||fact.tenantId!==tenantId||fact.commercialId!==commercialId||fact.productId!==productId||fact.currency!==p.currency||fact.periodStart!==periodStart||fact.periodEnd!==periodEnd||fact.asOf!==asOf||fact.knownAt!==knownAt||!id(fact.coverageId)||!money(fact.netMinor)||!money(fact.netCount)||!Array.isArray(fact.eventRefs))throw Error('INVALID_COMMISSION_FACT');
 const keys=new Set();for(const r of fact.eventRefs){if(!Array.isArray(r)||r.length!==3||!r.every(id)||!['sale.confirmed','sale.reversed'].includes(r[2])||keys.has(JSON.stringify(r)))throw Error('INVALID_COMMISSION_PROVENANCE');keys.add(JSON.stringify(r));}
 const net=BigInt(fact.netMinor),count=BigInt(fact.netCount);
 const confirmed=fact.eventRefs.filter(r=>r[2]==='sale.confirmed').length,reversed=fact.eventRefs.filter(r=>r[2]==='sale.reversed').length;
 if(count!==BigInt(confirmed)-BigInt(reversed)||(count===0n&&net!==0n)||(count>0n&&net===0n))throw Error('INVALID_COMMISSION_PROVENANCE');
 const eligible=count>=BigInt(p.minimumNetCount);
 const rows=[];let start=0n,total=0n;
 for(const band of p.bands){const limit=band.upToMinor===null?net:BigInt(band.upToMinor),end=net<limit?net:limit,base=end>start?end-start:0n;
 const amount=eligible?roundRatio(base*BigInt(band.rateBps),10000n,p.rounding):0n;total+=amount;rows.push({fromMinor:start.toString(),upToMinor:band.upToMinor,eligibleMinor:base.toString(),rateBps:band.rateBps,estimatedMinor:amount.toString()});if(band.upToMinor!==null)start=limit;}
 const bonus=eligible&&count>=BigInt(p.bonusNetCount)?BigInt(p.bonusMinor):0n;
 const beforeCap=total+bonus,cap=p.capMinor===null?null:BigInt(p.capMinor),estimated=cap!==null&&beforeCap>cap?cap:beforeCap;
 return {status:'OK',classification:'ESTIMATED',requiresApproval:true,policyId:p.policyId,policyVersion:p.version,currency:p.currency,periodStart,periodEnd,asOf,knownAt,coverageId:fact.coverageId,eventRefs:structuredClone(fact.eventRefs),netMinor:fact.netMinor,netCount:fact.netCount,eligible,bands:rows,variableMinor:total.toString(),bonusMinor:bonus.toString(),beforeCapMinor:beforeCap.toString(),capApplied:estimated!==beforeCap,estimatedMinor:estimated.toString()};
}
