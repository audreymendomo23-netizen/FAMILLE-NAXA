import {DatabaseSync} from 'node:sqlite';
import {communityModeration} from '../src/community-moderation.mjs';
import {communityAppeal} from '../src/community-appeal.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const denied=reason=>({status:'rejected',reason});
// Synthetic laboratory. The host resolves identity, membership and review evidence.
export function openCommunityP04Lab({filename,failBeforeNotice=false}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS reports(school TEXT NOT NULL,id TEXT NOT NULL,post TEXT NOT NULL,reporter TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id),UNIQUE(school,post,reporter)); CREATE TABLE IF NOT EXISTS posts(school TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS decisions(school TEXT NOT NULL,id TEXT NOT NULL,post TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS appeals(school TEXT NOT NULL,decision TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,decision)); CREATE TABLE IF NOT EXISTS audit(school TEXT NOT NULL,event TEXT NOT NULL,post TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,event)); CREATE TABLE IF NOT EXISTS notices(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(sql,...args)=>{const r=db.prepare(sql).get(...args);return r?JSON.parse(r.body):null};
 const scoped=(school,actor)=>id(school)&&id(actor?.id)&&actor.verified===true&&actor.schoolId===school;
 function save(school,post,next,event,actor,kind){
  const changed=db.prepare('UPDATE posts SET version=?,body=? WHERE school=? AND id=? AND version=?').run(next.version,JSON.stringify(next),school,post.id,post.version);if(changed.changes!==1)throw Error('VERSION');
  db.prepare('INSERT INTO audit VALUES(?,?,?,?)').run(school,event.id,post.id,JSON.stringify({kind,actorId:actor.id,from:post.state,to:next.state,version:next.version,at:event.at,reasonRef:event.reasonRef??null,reviewRef:event.reviewRef??null}));
  if(failBeforeNotice)throw Error('INJECTED_NOTICE_FAILURE');
  db.prepare('INSERT INTO notices VALUES(?,?,?)').run(school,event.id,JSON.stringify({recipientId:post.authorId,template:'community_'+kind,lockScreenText:'Nouvelle information disponible dans CAMPUS237.'}));
 }
 return {
  seedPost(post){if(!id(post?.schoolId)||!id(post.id)||!id(post.authorId)||!id(post.groupId)||post.state!=='draft'||post.version!==0)throw Error('FIXTURE');db.prepare('INSERT INTO posts VALUES(?,?,?,?)').run(post.schoolId,post.id,post.version,JSON.stringify(post))},
  moderate({schoolId,postId,actor,event}={}){
   if(!scoped(schoolId,actor)||!id(postId)||!id(event?.id))return denied('SCOPE');
   return atomic(()=>{if(db.prepare('SELECT event FROM audit WHERE school=? AND event=?').get(schoolId,event.id))return denied('REPLAY');
    const post=read('SELECT body FROM posts WHERE school=? AND id=?',schoolId,postId);if(!post||post.version>=Number.MAX_SAFE_INTEGER)return denied('POST');
    if(event.action==='remove'&&(!['child_privacy','harassment','illegal_content','spam','verified_policy_violation'].includes(event.policyReason)||event.violationVerified!==true))return denied('POLICY_EVIDENCE_REQUIRED');
    const r=communityModeration({post,actor,event});if(r.status!=='ready_for_server_transaction')return r;
    const next={...post,state:r.to,version:post.version+1,...(r.contentRef?{contentRef:r.contentRef}:{})};
    if(r.to==='removed'){const d={id:event.id,postId,schoolId,groupId:post.groupId,outcome:'removed',moderatorId:actor.id,reviewRef:event.reviewRef,reasonRef:event.reasonRef};db.prepare('INSERT INTO decisions VALUES(?,?,?,?)').run(schoolId,d.id,postId,JSON.stringify(d));next.lastDecisionId=d.id}
    save(schoolId,post,next,event,actor,event.action);return {status:'committed',state:next.state,version:next.version};
   });
  },
  appeal({schoolId,postId,actor,event}={}){
   if(!scoped(schoolId,actor)||!id(postId)||!id(event?.id))return denied('SCOPE');
   return atomic(()=>{if(db.prepare('SELECT event FROM audit WHERE school=? AND event=?').get(schoolId,event.id))return denied('REPLAY');
    const post=read('SELECT body FROM posts WHERE school=? AND id=?',schoolId,postId);if(!post||post.version>=Number.MAX_SAFE_INTEGER)return denied('POST');
    const decision=read('SELECT body FROM decisions WHERE school=? AND id=?',schoolId,post.lastDecisionId??'');
    const prior=read('SELECT body FROM appeals WHERE school=? AND decision=?',schoolId,post.lastDecisionId??'');
    const r=communityAppeal({post,decision,appeal:prior,actor,event});if(r.status!=='ready_for_server_transaction')return r;
    const next={...post,version:post.version+1,state:r.publicationChanged?r.to:post.state};
    const body={...(prior??r),state:r.state,reviewRef:r.reviewRef??null,reviewerId:prior?actor.id:null};
    db.prepare('INSERT INTO appeals VALUES(?,?,?) ON CONFLICT(school,decision) DO UPDATE SET body=excluded.body').run(schoolId,decision.id,JSON.stringify(body));
    save(schoolId,post,next,event,actor,event.action);return {status:'committed',state:r.state,postState:next.state,version:next.version};
   });
  },
  report({schoolId,postId,actor,event}={}){
   if(!scoped(schoolId,actor)||!id(postId)||!id(event?.id)||!id(event.reasonRef)||!Number.isSafeInteger(event.at)||event.at<0||!['parent','teacher','school_staff'].includes(actor.role))return denied('SCOPE');
   return atomic(()=>{if(db.prepare('SELECT event FROM audit WHERE school=? AND event=?').get(schoolId,event.id))return denied('REPLAY');
    const post=read('SELECT body FROM posts WHERE school=? AND id=?',schoolId,postId);if(!post||post.state!=='published'||!Array.isArray(actor.groupIds)||!actor.groupIds.includes(post.groupId))return denied('SCOPE');
    if(db.prepare('SELECT id FROM reports WHERE school=? AND post=? AND reporter=?').get(schoolId,postId,actor.id))return denied('ALREADY_REPORTED');
    const body={id:event.id,postId,schoolId,reporterId:actor.id,state:'pending',version:0,reasonRef:event.reasonRef,at:event.at};
    db.prepare('INSERT INTO reports VALUES(?,?,?,?,?,?)').run(schoolId,event.id,postId,actor.id,0,JSON.stringify(body));
    db.prepare('INSERT INTO audit VALUES(?,?,?,?)').run(schoolId,event.id,postId,JSON.stringify({kind:'report',actorId:actor.id,at:event.at,reasonRef:event.reasonRef}));
    return {status:'committed',reference:event.id,state:'pending',publicationChanged:false};
   });
  },
  reviewReport({schoolId,reference,actor,event}={}){
   if(!scoped(schoolId,actor)||actor.role!=='moderator'||!id(reference)||!id(event?.id)||!id(event.reviewRef)||!id(event.reasonRef)||!Number.isSafeInteger(event.at)||event.at<0||!['dismissed','action_required'].includes(event.outcome))return denied('SCOPE');
   return atomic(()=>{if(db.prepare('SELECT event FROM audit WHERE school=? AND event=?').get(schoolId,event.id))return denied('REPLAY');
    const report=read('SELECT body FROM reports WHERE school=? AND id=?',schoolId,reference);
    const post=report&&read('SELECT body FROM posts WHERE school=? AND id=?',schoolId,report.postId);
    if(!report||!post||report.state!=='pending'||report.version!==event.expectedVersion||event.at<report.at||actor.id===report.reporterId||!Array.isArray(actor.groupIds)||!actor.groupIds.includes(post.groupId))return denied('REPORT_SCOPE');
    const next={...report,state:event.outcome,version:report.version+1,reviewRef:event.reviewRef,reviewedAt:event.at};
    db.prepare('UPDATE reports SET version=?,body=? WHERE school=? AND id=? AND version=?').run(next.version,JSON.stringify(next),schoolId,reference,report.version);
    db.prepare('INSERT INTO audit VALUES(?,?,?,?)').run(schoolId,event.id,post.id,JSON.stringify({kind:'report_review',actorId:actor.id,at:event.at,reviewRef:event.reviewRef,reasonRef:event.reasonRef}));
    if(failBeforeNotice)throw Error('INJECTED_NOTICE_FAILURE');
    db.prepare('INSERT INTO notices VALUES(?,?,?)').run(schoolId,event.id,JSON.stringify({recipientId:report.reporterId,template:'community_report_review',lockScreenText:'Nouvelle information disponible dans CAMPUS237.'}));
    return {status:'committed',state:next.state,version:next.version,publicationChanged:false};
   });
  },
  reportStatus({schoolId,reference,actor}={}){
   if(!scoped(schoolId,actor)||!id(reference))return denied('SCOPE');const r=read('SELECT body FROM reports WHERE school=? AND id=?',schoolId,reference);if(!r||r.reporterId!==actor.id)return denied('SCOPE');const post=read('SELECT body FROM posts WHERE school=? AND id=?',schoolId,r.postId);if(!post||!Array.isArray(actor.groupIds)||!actor.groupIds.includes(post.groupId))return denied('SCOPE');return {status:'available',reference,state:r.state,version:r.version,updatedAt:r.reviewedAt??r.at};
  },
  view({schoolId,postId,actor}={}){
   if(!scoped(schoolId,actor)||!id(postId))return denied('SCOPE');
   const post=read('SELECT body FROM posts WHERE school=? AND id=?',schoolId,postId);
   if(!post||!Array.isArray(actor.groupIds)||!actor.groupIds.includes(post.groupId)||actor.id!==post.authorId&&actor.role!=='moderator')return denied('SCOPE');
   return {status:'available',post,appeal:read('SELECT body FROM appeals WHERE school=? AND decision=?',schoolId,post.lastDecisionId??'')};
  },
  inspect(school){return {audit:db.prepare('SELECT body FROM audit WHERE school=? ORDER BY rowid').all(school).map(x=>JSON.parse(x.body)),notices:db.prepare('SELECT body FROM notices WHERE school=?').all(school).map(x=>JSON.parse(x.body))}},
  close(){db.close()}
 }
}
