// Exact FCFA totals; incomplete reads never look like a complete organization total.
export function summarizeSites(rows,expected,universe,days){
 if(!Array.isArray(rows)||!Array.isArray(expected)||new Set(expected).size!==expected.length||rows.length!==expected.length||new Set(rows.map(x=>x.site)).size!==rows.length||rows.some(x=>!expected.includes(x.site)))throw Error('INVALID_SITE_SUMMARY');
 const valid=r=>r&&r.universe===universe&&r.days===days&&typeof r.revenue_fcfa==='string'&&/^\d+$/.test(r.revenue_fcfa)&&typeof r.sales_lines==='string'&&/^\d+$/.test(r.sales_lines)&&Number.isInteger(r.activity_count)&&r.activity_count>=0&&typeof r.as_of==='string'&&Number.isFinite(Date.parse(r.as_of));
 const complete=rows.every(x=>valid(x.result));const eligible=rows.filter(x=>valid(x.result)&&x.result.activity_count>0);
 return {complete,covered:eligible.length,revenue:complete?eligible.reduce((a,x)=>a+BigInt(x.result.revenue_fcfa),0n).toString():null,lines:complete?eligible.reduce((a,x)=>a+BigInt(x.result.sales_lines),0n).toString():null};
}
