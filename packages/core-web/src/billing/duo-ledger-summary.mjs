// H12/Campus §20.3: posted balanced entries; exact period movements and departmental P&L, not statutory balance sheet.
export function ledgerSummary({period,actor,accounts,entries}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
 if(!period||!['campus237','naxa-hotel'].includes(period.appId)||!['id','organizationId','siteId'].every(k=>id(period[k]))||!date(period.from)||!date(period.until)||period.from>period.until||!actor||!id(actor.id)||!['accountant','finance_manager'].includes(actor.role)||!['appId','organizationId','siteId'].every(k=>actor[k]===period[k])||!Array.isArray(accounts)||!Array.isArray(entries))return fail('INVALID_CONTEXT');
 const scope=x=>x&&['appId','organizationId','siteId'].every(k=>x[k]===period[k]);
 const map=new Map(),refs=new Set(),sourceRefs=new Set(),departments=new Map();let totalDebit=0n,totalCredit=0n;
 for(const a of accounts){if(!scope(a)||!id(a.id)||map.has(a.id)||a.status!=='validated'||!['asset','liability','equity','income','expense'].includes(a.kind))return fail('INVALID_ACCOUNT');map.set(a.id,{kind:a.kind,debit:0n,credit:0n})}
 for(const e of entries){if(!scope(e)||!id(e.id)||refs.has(e.id)||!id(e.sourceRef)||sourceRefs.has(e.sourceRef)||!id(e.departmentId)||e.periodId!==period.id||e.status!=='posted'||e.currency!=='XAF'||!date(e.date)||e.date<period.from||e.date>period.until||!Array.isArray(e.lines)||e.lines.length<2)return fail('INVALID_ENTRY');refs.add(e.id);sourceRefs.add(e.sourceRef);
 let d=0n,c=0n;const lines=[];
 for(const l of e.lines){const a=map.get(l?.accountId);if(!a||!Number.isSafeInteger(l.debitXaf)||!Number.isSafeInteger(l.creditXaf)||l.debitXaf<0||l.creditXaf<0||(l.debitXaf===0)===(l.creditXaf===0))return fail('INVALID_LINE');const ld=BigInt(l.debitXaf),lc=BigInt(l.creditXaf);d+=ld;c+=lc;lines.push({a,ld,lc})}
 if(d!==c||d===0n)return fail('UNBALANCED_ENTRY');
 let dep=departments.get(e.departmentId)||{income:0n,expense:0n};
 for(const {a,ld,lc} of lines){a.debit+=ld;a.credit+=lc;if(a.kind==='income')dep.income+=lc-ld;if(a.kind==='expense')dep.expense+=ld-lc;}
 departments.set(e.departmentId,dep);totalDebit+=d;totalCredit+=c;
 }
 return {status:'calculated_period_movements',periodId:period.id,currency:'XAF',totalDebitXaf:totalDebit.toString(),totalCreditXaf:totalCredit.toString(),accounts:[...map].map(([accountId,a])=>({accountId,kind:a.kind,debitXaf:a.debit.toString(),creditXaf:a.credit.toString(),netDebitXaf:(a.debit-a.credit).toString()})),departments:[...departments].map(([departmentId,d])=>({departmentId,incomeXaf:d.income.toString(),expenseXaf:d.expense.toString(),resultXaf:(d.income-d.expense).toString()})),officialFinancialStatements:false};
}
