// §4: versioned configurable pedagogical reference, school extensions separate.
export function curriculumConfiguration({programme,actor,previous}={}){
 const fail=reason=>({status:'review_required',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 if(!programme||!['id','schoolId','sectionId','cycleId','levelId','subjectId','referenceAuthority','sourceRef','yearId'].every(k=>id(programme[k]))||!Number.isSafeInteger(programme.version)||programme.version<1||programme.status!=='draft'||!['official_reference','school_extension'].includes(programme.kind)||!actor||actor.schoolId!==programme.schoolId||!id(actor.id)||!['director','curriculum_admin'].includes(actor.role)||!Array.isArray(programme.objectives)||!programme.objectives.length||!Array.isArray(programme.periods)||!programme.periods.length)return fail('INVALID_PROGRAMME');
 if(programme.kind==='school_extension'&&(!id(programme.baseProgrammeId)||!Number.isSafeInteger(programme.baseVersion)||programme.baseVersion<1||programme.baseVerified!==true))return fail('OFFICIAL_BASE_REQUIRED');
 if(previous&&(previous.id!==programme.id||previous.schoolId!==programme.schoolId||previous.kind!==programme.kind||programme.version!==previous.version+1||!id(programme.reasonRef)))return fail('VERSION_REVIEW');
 if(!previous&&programme.version!==1)return fail('VERSION_REVIEW');
 const seen=new Set();for(const o of programme.objectives){if(!o||!id(o.id)||seen.has(o.id)||!id(o.chapterRef)||!id(o.competencyRef)||!Number.isSafeInteger(o.minutes)||o.minutes<=0)return fail('INVALID_OBJECTIVE');seen.add(o.id)}
 const periods=new Set();for(const p of programme.periods){if(!p||!id(p.id)||periods.has(p.id)||!id(p.kind)||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)||p.start>=p.end)return fail('INVALID_PERIOD');periods.add(p.id)}
 return {status:'ready_for_pedagogical_approval',programmeId:programme.id,version:programme.version,objectiveIds:[...seen],periodIds:[...periods],preserveOfficialReference:true,activated:false};
}
