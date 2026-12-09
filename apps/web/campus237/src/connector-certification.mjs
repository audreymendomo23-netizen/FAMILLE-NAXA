// §30.4: connector certification workflow, production grant separate.
export function connectorCertification({connector,actor,event,evidence}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'review_required',reason});
 if(!connector||!['id','providerId','schoolId','mappingVersion'].every(k=>id(connector[k]))||!Number.isSafeInteger(connector.version)||connector.version<0||!actor||!id(actor.id)||actor.role!=='connect_certifier'||actor.schoolId!==connector.schoolId||!event||!id(event.id)||event.expectedVersion!==connector.version||!evidence||evidence.connectorId!==connector.id||evidence.mappingVersion!==connector.mappingVersion||!id(evidence.ref))return fail('INVALID_CERTIFICATION');
 const rules={sandbox:['registered','sandbox',['syntheticOnly']],test:['sandbox','tested',['syntheticOnly','mappingPassed','identityPassed','permissionsPassed','resiliencePassed']],certify:['tested','certified',['securityPassed','contractVerified','schoolAuthorized','supportVerified','versionCompatible']],suspend:['certified','suspended',['incidentVerified']],retest:['suspended','sandbox',['syntheticOnly']]};
 if(!Object.hasOwn(rules,event.action))return fail('TRANSITION_DENIED');const [from,to,proofs]=rules[event.action];
 if(connector.state!==from||!proofs.every(k=>evidence[k]===true))return fail('EVIDENCE_REQUIRED');
 return {status:'ready_for_server_transaction',connectorId:connector.id,expectedVersion:connector.version,to,evidenceRef:evidence.ref,productionAccessGranted:false,revokeProductionGrant:event.action==='suspend'};
}
