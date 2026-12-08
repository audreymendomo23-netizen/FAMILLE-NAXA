// Exact FCFA totals; incomplete reads never look like a complete organization total.
export function summarizeSites(rows,expected,universe,days){
 if(!Array.isArray(rows)||!Array.isArray(expected)||new Set(expected).size!==expected.length||rows.length!==expected.length||new Set(rows.map(x=>x.site)).size!==rows.length||rows.some(x=>!expected.includes(x.site)))throw Error('INVALID_SITE_SUMMARY');
 const valid=r=>r&&r.universe===universe&&r.days===days&&typeof r.revenue_fcfa==='string'&&/^\d+$/.test(r.revenue_fcfa)&&typeof r.sales_lines==='string'&&/^\d+$/.test(r.sales_lines)&&Number.isInteger(r.activity_count)&&r.activity_count>=0&&typeof r.as_of==='string'&&Number.isFinite(Date.parse(r.as_of));
 const complete=rows.every(x=>valid(x.result));const eligible=rows.filter(x=>valid(x.result)&&x.result.activity_count>0);
 return {complete,covered:eligible.length,revenue:complete?eligible.reduce((a,x)=>a+BigInt(x.result.revenue_fcfa),0n).toString():null,lines:complete?eligible.reduce((a,x)=>a+BigInt(x.result.sales_lines),0n).toString():null};
}

 // Advanced metrics are separate from sales and never mix quantities or unknown costs.
 export function summarizeConsolidation(rows,expected,universe,days){
 const sales=summarizeSites(rows,expected,universe,days);
 const uint=x=>typeof x==='string'&&/^\d+$/.test(x);
 const amount=x=>typeof x==='string'&&/^\d+(?:\.\d+)?$/.test(x);
 const add=xs=>xs.reduce((n,x)=>n+BigInt(x),0n).toString();
 const sumMoney=xs=>{if(xs.some(x=>x===null))return null;const scale=Math.max(0,...xs.map(x=>(x.split('.')[1]??'').length));if(scale>12)return null;const n=xs.reduce((a,x)=>{const [whole,frac='']=x.split('.');return a+BigInt(whole+frac.padEnd(scale,'0'))},0n);if(!scale)return n.toString();const s=n.toString().padStart(scale+1,'0');return (s.slice(0,-scale)+'.'+s.slice(-scale)) .replace(/0+$/,'').replace(/\.$/,'')||'0'};
 if(!sales.complete||!sales.covered)return null;
 const active=rows.filter(x=>x.result.activity_count>0).map(x=>x.result.consolidation);
 if(!active.every(x=>x&&uint(x.posted_entries)))return null;
 const stock=active.map(x=>x.inventory);
 const valid=stock.every(x=>x&&['stocked_references','unknown_cost_balances','outgoing_open_transfers','unknown_cost_transfers'].every(k=>uint(x[k]))&&['physical_value_fcfa','transit_value_fcfa'].every(k=>x[k]===null||amount(x[k]))&&(x.unknown_cost_balances==='0')===(x.physical_value_fcfa!==null)&&(x.unknown_cost_transfers==='0')===(x.transit_value_fcfa!==null));
 return {posted_entries:add(active.map(x=>x.posted_entries)),inventory:valid?{site_reference_count:add(stock.map(x=>x.stocked_references)),outgoing_open_transfers:add(stock.map(x=>x.outgoing_open_transfers)),physical_value_fcfa:sumMoney(stock.map(x=>x.physical_value_fcfa)),transit_value_fcfa:sumMoney(stock.map(x=>x.transit_value_fcfa))}:null};
 }
