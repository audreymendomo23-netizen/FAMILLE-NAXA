// Adaptation NAXA historique calculs.ts blob 636550aa8f683c344841776a88775a8b0ec61cc1, moteur.ts blob 4665c291487b0fef82f691611a7a38e58b2808cd: dates, mapping validé unique, débit/crédit exact, périmètre renforcé. Pas de compte ni taux fiscal supposé, pas d'écriture définitive.
export function prepareJournal({event,period,actor,mappings,accounts,priorRefs}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const no=reason=>({status:'review_required',reason});
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
 if(!event||!['naxa-hotel','campus237'].includes(event.appId)||!['id','organizationId','siteId','type','sourceRef','departmentId'].every(k=>id(event[k]))||event.status!=='confirmed'||event.currency!=='XAF'||!Number.isSafeInteger(event.amount)||event.amount<=0||!date(event.date)||!period||!id(period.id)||period.status!=='open'||!date(period.from)||!date(period.until)||event.date<period.from||event.date>period.until||!actor||!id(actor.id)||!['accountant','finance_manager'].includes(actor.role)||!['appId','organizationId','siteId'].every(k=>period[k]===event[k]&&actor[k]===event[k])||!Array.isArray(priorRefs)||priorRefs.includes(event.sourceRef)||!Array.isArray(mappings)||!Array.isArray(accounts))return no('INVALID_SCOPE_PERIOD_OR_SOURCE');
 const scoped=x=>x&&['appId','organizationId','siteId'].every(k=>x[k]===event[k]);
 const validAccounts=new Set();
 for(const a of accounts){if(!scoped(a)||!id(a.id))return no('ACCOUNT_SCOPE');if(a.status==='validated'){if(validAccounts.has(a.id))return no('DUPLICATE_ACCOUNT');validAccounts.add(a.id)}}
 if(mappings.some(m=>!scoped(m)||!date(m.from)||!date(m.until)||m.from>m.until))return no('INVALID_MAPPING');
 const eligible=mappings.filter(m=>m.type===event.type&&m.status==='validated'&&m.from<=event.date&&event.date<=m.until);
 const lines=[];
 for(const side of ['debit','credit']){const selected=eligible.filter(m=>m.side===side);if(selected.length!==1||!id(selected[0].id)||!validAccounts.has(selected[0].accountId))return no('MAPPING_REVIEW');lines.push({accountId:selected[0].accountId,mappingId:selected[0].id,debitXaf:side==='debit'?event.amount:0,creditXaf:side==='credit'?event.amount:0})}
 if(lines[0].accountId===lines[1].accountId)return no('SAME_ACCOUNT');
 const debit=lines.reduce((s,l)=>s+BigInt(l.debitXaf),0n),credit=lines.reduce((s,l)=>s+BigInt(l.creditXaf),0n);
 if(debit!==credit||debit===0n)return no('UNBALANCED');
 return {status:'ready_for_server_review',eventId:event.id,sourceRef:event.sourceRef,appId:event.appId,organizationId:event.organizationId,siteId:event.siteId,departmentId:event.departmentId,periodId:period.id,actorId:actor.id,date:event.date,currency:'XAF',lines,totalXaf:debit.toString()};
}
