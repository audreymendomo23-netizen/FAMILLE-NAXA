// §15: parent-staff thread only, authorization and generic notification.
export function schoolMessage({thread,actor,message,grant}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'rejected',reason});
 if(!thread||!['id','schoolId','studentId','parentId','staffId'].every(k=>id(thread[k]))||thread.status!=='active'||!actor||!id(actor.id)||!['parent','teacher','school_staff'].includes(actor.role)||!message||!id(message.id)||message.threadId!==thread.id||!id(message.contentRef)||!grant||grant.threadId!==thread.id||grant.schoolId!==thread.schoolId||grant.studentId!==thread.studentId||grant.actorId!==actor.id||grant.active!==true||grant.authorizationVerified!==true)return fail('THREAD_SCOPE');
 if(actor.role==='parent'?actor.id!==thread.parentId:actor.id!==thread.staffId||actor.schoolId!==thread.schoolId)return fail('PARTICIPANT_REQUIRED');
 return {status:'ready_for_server_transaction',threadId:thread.id,schoolId:thread.schoolId,messageId:message.id,senderId:actor.id,recipientId:actor.role==='parent'?thread.staffId:thread.parentId,contentRef:message.contentRef,notification:{afterCommit:true,template:'new_school_message',containsContent:false}};
}
