// §5.4: session fratrie, dossiers/frais séparés.
export function siblingSession({parent,children,year,grants,actor}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!parent||!id(parent.id)||parent.status!=='active'||!actor||actor.id!==parent.id||actor.role!=='parent'||!year||!id(year.id)||!id(year.schoolId)||year.open!==true||!Array.isArray(children)||!children.length||!Array.isArray(grants))return fail('INVALID_SESSION');
 const seen=new Set(),records=[];
 for(const child of children){if(!child||!id(child.id)||seen.has(child.id)||child.schoolId!==year.schoolId||!id(child.dossierRef)||!id(child.feeStatementId)||!grants.some(g=>g&&g.parentId===parent.id&&g.childId===child.id&&g.schoolId===year.schoolId&&g.status==='verified'&&g.enrolmentAllowed===true))return fail('CHILD_SCOPE');seen.add(child.id);records.push({studentId:child.id,dossierRef:child.dossierRef,feeStatementId:child.feeStatementId,yearId:year.id})}
 return {status:'ready_for_individual_drafts',schoolId:year.schoolId,parentId:parent.id,records,mergedMatricule:false,mergedPayment:false};
}
