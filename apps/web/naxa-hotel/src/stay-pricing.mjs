// Prompt 7.1. Candidate: configured per-night rates, no hard-coded tax/discount.
// Priority is explicit; ties or missing rules require review, never guessed.
const money=n=>Number.isSafeInteger(n)&&n>=0;
const day=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const t=Date.parse(s+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t:NaN;};
export function quoteStay(request,rules) {
 if(!request||typeof request.roomType!=='string'||!request.roomType||!Array.isArray(rules))return {status:'invalid'};
 const start=day(request.arrival),end=day(request.departure),nights=(end-start)/86400000;
 if(!Number.isInteger(nights)||nights<1||nights>366)return {status:'invalid'};
 for(const r of rules){if(!r||typeof r.id!=='string'||!r.id||typeof r.roomType!=='string'||!(day(r.from)<day(r.until))||!Number.isInteger(r.priority)||!money(r.amount)||!Number.isInteger(r.minNights)||r.minNights<1||!Array.isArray(r.weekdays)||!r.weekdays.length||!r.weekdays.every(x=>Number.isInteger(x)&&x>=0&&x<=6))return {status:'invalid'};}
 const lines=[];let total=0;
 for(let t=start;t<end;t+=86400000){
  const matching=rules.filter(r=>r.roomType===request.roomType&&day(r.from)<=t&&t<day(r.until)&&nights>=r.minNights&&r.weekdays.includes(new Date(t).getUTCDay())).sort((a,b)=>b.priority-a.priority);
  if(!matching.length||(matching.length>1&&matching[0].priority===matching[1].priority))return {status:'manual_review'};
  const r=matching[0];total+=r.amount;if(!money(total))return {status:'invalid'};
  lines.push({date:new Date(t).toISOString().slice(0,10),ruleId:r.id,amount:r.amount});
 }
 return {status:'base_quote',nights,lines,baseTotal:total,taxesIncluded:false};
}
