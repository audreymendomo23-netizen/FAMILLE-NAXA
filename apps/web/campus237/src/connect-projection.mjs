// CDC §30.2–4. Sous-ensemble canonique, projection limitée, quarantaine. Entrées pré-authentifiées par backend; pas de client API ni accès parent.
export function connectProjection({grant,record,studentLink,now,seenRefs}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'quarantined',reason});
 const schemas={attendance:['state','occurredAt'],timetable:['subjectRef','startsAt','endsAt'],published_grade:['evaluationRef','score','maximum'],canteen:['menuRef','serviceState']};
 if(!grant||grant.status!=='active'||grant.environment!=='production'||grant.certified!==true||grant.schoolAuthorized!==true||!['providerId','schoolId','contractRef','mappingVersion'].every(k=>id(grant[k]))||!Number.isSafeInteger(grant.expiresAt)||!Number.isSafeInteger(now)||now<0||grant.expiresAt<=now||!record||!id(record.sourceRef)||record.providerId!==grant.providerId||record.schoolId!==grant.schoolId||record.mappingVersion!==grant.mappingVersion||!Array.isArray(grant.scopes)||!grant.scopes.includes(record.category)||!Object.hasOwn(schemas,record.category)||!Number.isSafeInteger(record.sourceAt)||record.sourceAt<0||record.sourceAt>now||!studentLink||studentLink.active!==true||studentLink.schoolId!==grant.schoolId||studentLink.providerId!==grant.providerId||studentLink.externalStudentRef!==record.externalStudentRef||!id(studentLink.studentId)||!Array.isArray(seenRefs))return fail('SCOPE_OR_MAPPING');
 if(seenRefs.includes(record.sourceRef))return fail('DUPLICATE_SOURCE');
 if(!record.data||typeof record.data!=='object'||Array.isArray(record.data))return fail('INVALID_PAYLOAD');
 const d=record.data,fields=schemas[record.category];
 if(Object.keys(d).some(k=>!fields.includes(k))||fields.some(k=>!Object.hasOwn(d,k)))return fail('UNSUPPORTED_FIELDS');
 const time=x=>Number.isSafeInteger(x)&&x>=0;
 if(record.category==='attendance'&&(!['present','absent','late','excused'].includes(d.state)||!time(d.occurredAt)))return fail('INVALID_PAYLOAD');
 if(record.category==='timetable'&&(!id(d.subjectRef)||!time(d.startsAt)||!time(d.endsAt)||d.endsAt<=d.startsAt))return fail('INVALID_PAYLOAD');
 if(record.category==='published_grade'&&(!id(d.evaluationRef)||record.publicationVerified!==true||!Number.isFinite(d.score)||!Number.isFinite(d.maximum)||d.maximum<=0||d.score<0||d.score>d.maximum))return fail('INVALID_PAYLOAD');
 if(record.category==='canteen'&&(!id(d.menuRef)||!['planned','served','unavailable'].includes(d.serviceState)))return fail('INVALID_PAYLOAD');
 return {status:'ready_for_server_ingestion',providerId:grant.providerId,schoolId:grant.schoolId,studentId:studentLink.studentId,sourceRef:record.sourceRef,mappingVersion:grant.mappingVersion,category:record.category,sourceAt:record.sourceAt,receivedAt:now,data:Object.fromEntries(fields.map(k=>[k,d[k]]))};
}
