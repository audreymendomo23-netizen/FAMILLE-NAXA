// Versioned HR contract lifecycle, approved legal template.
export function personnelContract({employee,contract,actor,event,model,now}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!employee||!['naxa-hotel','campus237'].includes(employee.appId)||!['id','organizationId','siteId'].every(k=>id(employee[k]))||!contract||!id(contract.id)||contract.employeeId!==employee.id||!['appId','organizationId','siteId'].every(k=>contract[k]===employee[k]&&actor?.[k]===employee[k])||!['CDI','CDD','vacation','external'].includes(contract.kind)||!Number.isSafeInteger(contract.version)||contract.version<0||!actor||!id(actor.id)||!['hr_manager','director'].includes(actor.role)||!event||!id(event.id)||event.expectedVersion!==contract.version||!Number.isSafeInteger(now)||now<0)return fail('INVALID_SCOPE');
 if(!model||model.id!==contract.modelId||model.kind!==contract.kind||model.status!=='approved'||model.appId!==employee.appId||model.organizationId!==employee.organizationId||!id(model.legalReviewRef)||!id(model.version))return fail('LEGAL_MODEL_REQUIRED');
 let to;
 if(event.action==='review'&&contract.state==='draft'&&id(event.hrReviewRef)&&id(contract.documentRef))to='reviewed';
 else if(event.action==='activate'&&contract.state==='reviewed'&&actor.role==='director'&&event.employeeSignatureVerified===true&&event.employerSignatureVerified===true&&id(event.signedDocumentRef)&&Number.isSafeInteger(contract.startAt)&&now>=contract.startAt&&(contract.kind==='CDI'||Number.isSafeInteger(contract.endAt)&&contract.endAt>now))to='active';
 else if(event.action==='end'&&contract.state==='active'&&actor.role==='director'&&id(event.reasonRef)&&id(event.settlementReviewRef))to='ended';
 else return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',contractId:contract.id,employeeId:employee.id,eventId:event.id,expectedVersion:contract.version,to,modelVersion:model.version,legalComplianceGuaranteed:false,payrollConfirmed:false};
}
