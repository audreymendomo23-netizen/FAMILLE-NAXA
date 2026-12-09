import {ledgerSummary} from './duo-ledger-summary.mjs';
// Reuse verified ledgerSummary; exact opening, movement and closing balances.
export function trialBalanceCore({period,actor,accounts,entries,opening}={},summarize){
 const fail=reason=>({status:'review_required',reason});
 if(!period||!opening||opening.periodId!==period.id||opening.status!=='approved'||!['appId','organizationId','siteId'].every(k=>opening[k]===period[k])||!Array.isArray(opening.balances)||!Array.isArray(accounts)||typeof summarize!=='function')return fail('OPENING_REQUIRED');
 const summary=summarize({period,actor,accounts,entries});if(summary.status!=='calculated_period_movements')return summary;
 const map=new Map(summary.accounts.map(a=>[a.accountId,a])),seen=new Set(),balances=new Map();let total=0n;
 for(const b of opening.balances){if(!b||!map.has(b.accountId)||seen.has(b.accountId)||typeof b.netDebitXaf!=='string'||! /^-?(0|[1-9]\d{0,30})$/.test(b.netDebitXaf))return fail('INVALID_OPENING');seen.add(b.accountId);const n=BigInt(b.netDebitXaf);balances.set(b.accountId,n);total+=n}
 if(total!==0n||seen.size!==map.size)return fail('UNBALANCED_OR_INCOMPLETE_OPENING');
 const rows=summary.accounts.map(a=>{const o=balances.get(a.accountId),end=o+BigInt(a.netDebitXaf);return {...a,openingNetDebitXaf:o.toString(),closingNetDebitXaf:end.toString()}});
 const closing=rows.reduce((s,r)=>s+BigInt(r.closingNetDebitXaf),0n);if(closing!==0n)return fail('UNBALANCED_CLOSING');
 return {status:'calculated_trial_balance',periodId:period.id,accounts:rows,closingBalanced:true,openingRef:opening.ref??null,officialStatements:false};
}
export const trialBalance=input=>trialBalanceCore(input,ledgerSummary);
