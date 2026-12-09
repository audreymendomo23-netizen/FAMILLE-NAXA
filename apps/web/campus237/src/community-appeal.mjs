import {communityModeration} from './community-moderation.mjs';
// Human adjudication only. Evidence and role assignments must be server-resolved.
export function communityAppeal({post,decision,appeal,actor,event}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,deny=reason=>({status:'rejected',reason});
 if(!post||!decision||decision.postId!==post.id||decision.schoolId!==post.schoolId||decision.groupId!==post.groupId||decision.outcome!=='removed'||!id(decision.id)||!id(decision.moderatorId)||!Number.isSafeInteger(post.version)||post.version<0||!actor||actor.verified!==true||actor.schoolId!==post.schoolId||!Array.isArray(actor.groupIds)||!actor.groupIds.includes(post.groupId)||!event||!id(event.id)||event.expectedVersion!==post.version||!Number.isSafeInteger(event.at)||event.at<0||post.state!=='removed')return deny('SCOPE');
 if(event.action==='appeal'){
  if(actor.role!=='parent'||actor.id!==post.authorId||appeal||!id(event.reasonRef))return deny('APPEAL_SCOPE');
  return {status:'ready_for_server_transaction',postId:post.id,decisionId:decision.id,appealId:event.id,authorId:actor.id,reasonRef:event.reasonRef,state:'pending',publicationChanged:false};
 }
 if(!appeal||appeal.state!=='pending'||appeal.postId!==post.id||appeal.decisionId!==decision.id||appeal.authorId!==post.authorId||actor.role!=='moderator'||actor.id===decision.moderatorId||actor.id===post.authorId||!id(event.reviewRef)||!id(event.reasonRef))return deny('INDEPENDENT_REVIEW_REQUIRED');
 if(event.action==='uphold'){
  if(!['child_privacy','harassment','illegal_content','spam','verified_policy_violation'].includes(event.policyReason)||event.violationVerified!==true)return deny('POLICY_EVIDENCE_REQUIRED');
  return {status:'ready_for_server_transaction',appealId:appeal.appealId,state:'upheld',publicationChanged:false,reviewRef:event.reviewRef};
 }
 if(event.action==='restore'){
  const review=communityModeration({post:{...post,state:'pending_review'},actor,event:{...event,action:'approve'}});
  if(review.status!=='ready_for_server_transaction')return deny('CONTENT_REVIEW_REQUIRED');
  return {status:'ready_for_server_transaction',appealId:appeal.appealId,state:'accepted',publicationChanged:true,to:'published',reviewRef:event.reviewRef};
 }
 return deny('ACTION');
}
