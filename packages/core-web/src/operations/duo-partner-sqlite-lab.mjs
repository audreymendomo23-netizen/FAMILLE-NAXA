import {DatabaseSync} from 'node:sqlite';
// Local qualification only. Not a hosted database or authoritative business ledger.
// A single writer and unique business reference prevent repeated staging of one order.
export function openPartnerLab({path,loadContext,loadActiveKey,lockVerifiedContext}={}){
 if(typeof path!=='string'||typeof loadContext!=='function')throw Error('LAB_CONFIG');
 const db=new DatabaseSync(path);db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS partner_inbox(source TEXT NOT NULL,target TEXT NOT NULL,org TEXT NOT NULL,site TEXT NOT NULL,event TEXT NOT NULL,digest TEXT NOT NULL,reference TEXT NOT NULL,kind TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(source,target,org,site,event),UNIQUE(source,target,org,site,kind,reference)); CREATE TABLE IF NOT EXISTS security_review(target TEXT NOT NULL,org TEXT NOT NULL,site TEXT NOT NULL,event TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(target,org,site,event));');
 let busy=false;
 const scope=e=>[e.sourceApp,e.targetApp,e.organizationId,e.siteId,e.id];
 const sscope=e=>[e.targetApp,e.organizationId,e.siteId,e.id];
 return {
  close(){if(busy)throw Error('BUSY');db.close()},
  count(){return {partners:db.prepare('SELECT count(*) AS n FROM partner_inbox').get().n,reviews:db.prepare('SELECT count(*) AS n FROM security_review').get().n}},
  async transaction(run){
   if(busy)throw Error('BUSY');busy=true;let began=false;
   try{db.exec('BEGIN IMMEDIATE');began=true;
    const tx={
     loadContext,
     find:async e=>db.prepare('SELECT digest,reference FROM partner_inbox WHERE source=? AND target=? AND org=? AND site=? AND event=?').get(...scope(e)),
     findReference:async(e,r)=>db.prepare('SELECT 1 FROM partner_inbox WHERE source=? AND target=? AND org=? AND site=? AND kind=? AND reference=?').get(...scope(e).slice(0,4),r.kind,r.reference),
     append:async(e,digest,result)=>{db.prepare('INSERT INTO partner_inbox VALUES(?,?,?,?,?,?,?,?,?)').run(...scope(e),digest,result.reference,result.kind,JSON.stringify(result.candidate));return {reference:result.reference}},
     loadActiveKey,
     lockVerifiedContext:async(e,k)=>{const ctx=await lockVerifiedContext(e,k);if(!ctx)return null;const prior=db.prepare('SELECT event FROM security_review WHERE target=? AND org=? AND site=? AND event=?').get(...sscope(e));return {...ctx,priorRefs:[...(ctx.priorRefs??[]),...(prior?[prior.event]:[])]}},
     appendUniqueReview:async d=>{db.prepare('INSERT INTO security_review VALUES(?,?,?,?,?)').run(d.appId,d.organizationId,d.siteId,d.sourceRef,JSON.stringify(d));return {sourceRef:d.sourceRef}}
    };
    const result=await run(tx);db.exec('COMMIT');began=false;return result;
   }catch(e){if(began)db.exec('ROLLBACK');throw e}finally{busy=false}
  }
 };
}
