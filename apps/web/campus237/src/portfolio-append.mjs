// CDC §40.4. Append-only candidate; trusted backend must verify actual signature/hash, issuer and retention obligations.
export function portfolioAppend({portfolio,actor,event,previousEvents}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/i.test(x);
 if(!portfolio||!id(portfolio.id)||!id(portfolio.studentId)||!actor||!id(actor.id)||!id(actor.schoolId)||actor.role!=='director'||!event||!id(event.id)||event.portfolioId!==portfolio.id||event.studentId!==portfolio.studentId||event.issuerSchoolId!==actor.schoolId||!id(event.documentRef)||!id(event.periodId)||!hash(event.integrityHash)||!id(event.signatureRef)||event.signatureVerified!==true||event.issuerAuthorized!==true||!Number.isSafeInteger(event.issuedAt)||event.issuedAt<0||!Array.isArray(previousEvents))return fail('INVALID_ISSUANCE');
 if(previousEvents.some(x=>!x||x.portfolioId!==portfolio.id||x.studentId!==portfolio.studentId||!id(x.id)))return fail('INVALID_HISTORY');
 if(previousEvents.some(x=>x.id===event.id))return fail('DUPLICATE_EVENT');
 if(event.kind==='rectification'){const original=previousEvents.find(x=>x.id===event.targetEventId);if(!original||original.issuerSchoolId!==actor.schoolId||!id(event.reasonRef)||!Number.isSafeInteger(original.issuedAt)||event.issuedAt<=original.issuedAt)return fail('INVALID_RECTIFICATION')}
 else if(event.kind!=='issuance')return fail('INVALID_KIND');
 return {status:'ready_for_append_only_transaction',portfolioId:portfolio.id,studentId:portfolio.studentId,eventId:event.id,issuerSchoolId:actor.schoolId,actorId:actor.id,kind:event.kind,documentRef:event.documentRef,periodId:event.periodId,integrityHash:event.integrityHash,signatureRef:event.signatureRef,issuedAt:event.issuedAt,targetEventId:event.kind==='rectification'?event.targetEventId:null,reasonRef:event.kind==='rectification'?event.reasonRef:null};
}
