// CDC §14.4. Préparation modération humaine, aucune analyse automatique ni publication réelle.
export function communityModeration({post,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const fail=reason=>({status:'rejected',reason});
 if(!post||!id(post.id)||!id(post.schoolId)||!id(post.groupId)||!id(post.authorId)||!Number.isSafeInteger(post.version)||post.version<0||!actor||!id(actor.id)||actor.schoolId!==post.schoolId||!Array.isArray(actor.groupIds)||!actor.groupIds.includes(post.groupId)||!event||!id(event.id)||event.expectedVersion!==post.version||!Number.isSafeInteger(event.at)||event.at<0)return fail('INVALID_SCOPE');
 if(event.action==='submit'){if(actor.id!==post.authorId||!['parent','teacher','school_staff'].includes(actor.role)||post.state!=='draft'||!id(event.contentRef))return fail('TRANSITION_DENIED');return {status:'ready_for_server_transaction',postId:post.id,eventId:event.id,actorId:actor.id,expectedVersion:post.version,to:'pending_review',contentRef:event.contentRef}}
 if(!['approve','remove'].includes(event.action)||actor.role!=='moderator'||!id(event.reviewRef)||!id(event.reasonRef))return fail('HUMAN_REVIEW_REQUIRED');
 if(event.action==='approve'&&(post.state!=='pending_review'||event.safeContentVerified!==true))return fail('CONTENT_REVIEW_REQUIRED');
 if(event.action==='remove'&&!['pending_review','published'].includes(post.state))return fail('TRANSITION_DENIED');
 return {status:'ready_for_server_transaction',postId:post.id,eventId:event.id,actorId:actor.id,expectedVersion:post.version,to:event.action==='approve'?'published':'removed',reviewRef:event.reviewRef,reasonRef:event.reasonRef};
}
