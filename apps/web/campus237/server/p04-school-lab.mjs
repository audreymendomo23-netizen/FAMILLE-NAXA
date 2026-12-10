import {DatabaseSync} from 'node:sqlite';
import {admissionVisit} from '../src/admission-visit.mjs';
import {visitReschedule} from '../src/visit-reschedule.mjs';
import {canteenMenuPublication} from '../src/canteen-menu-publication.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const deny=reason=>({status:'rejected',reason});
// SQLite lab only. Authoritative scope, slots and recipients are injected by trusted lab host.
export function openSchoolP04Lab({filename,clock=Date.now}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS slots(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS visit_seats(school TEXT NOT NULL,slot TEXT NOT NULL,visit TEXT NOT NULL,PRIMARY KEY(school,visit)); CREATE TABLE IF NOT EXISTS visits(school TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS menus(school TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS events(school TEXT NOT NULL,event TEXT NOT NULL,kind TEXT NOT NULL,ref TEXT NOT NULL,version INTEGER NOT NULL,PRIMARY KEY(school,event)); CREATE TABLE IF NOT EXISTS notices(school TEXT NOT NULL,dedupe TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,dedupe))');
 const atomic=run=>{db.exec('BEGIN IMMEDIATE');try{const result=run();db.exec(result.status==='committed'?'COMMIT':'ROLLBACK');return result}catch(e){db.exec('ROLLBACK');throw e}};
 const lookup=(table,school,ref)=>{const r=db.prepare('SELECT version,body FROM '+table+' WHERE school=? AND id=?').get(school,ref);if(!r)return null;const body=JSON.parse(r.body);if(body.version!==r.version)throw Error('VERSION_DIVERGENCE');return body};
 const scope=(school,actor)=>id(school)&&id(actor?.id)&&actor.verified===true&&actor.schoolId===school;
 const seen=(school,event)=>!!db.prepare('SELECT event FROM events WHERE school=? AND event=?').get(school,event);
 const slot=(school,ref)=>{const row=db.prepare('SELECT body FROM slots WHERE school=? AND id=?').get(school,ref);if(!row)return null;const data=JSON.parse(row.body);const count=db.prepare('SELECT count(*) AS n FROM visit_seats WHERE school=? AND slot=?').get(school,ref).n;return {...data,confirmedCount:count}};
 const record=(school,event,kind,ref,version)=>db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(school,event,kind,ref,version);
 return {
  // Fixtures only, not public enrollment API.
  seedSlot(s){if(!id(s?.id)||!id(s.schoolId)||!Number.isSafeInteger(s.start)||!Number.isSafeInteger(s.end)||s.end<=s.start||!Number.isSafeInteger(s.capacity)||s.capacity<1||s.status!=='published')throw Error('SLOT_FIXTURE');db.prepare('INSERT INTO slots VALUES(?,?,?)').run(s.schoolId,s.id,JSON.stringify(s))},
  transitionVisit({schoolId,visitId,actor,event}={}){
   if(!scope(schoolId,actor)||!id(visitId)||!id(event?.id))return deny('SCOPE');
   return atomic(()=>{if(seen(schoolId,event.id))return deny('REPLAY');const visit=lookup('visits',schoolId,visitId);if(!visit||visit.version>=Number.MAX_SAFE_INTEGER)return deny('UNKNOWN_VISIT');
    const current=slot(schoolId,visit.slotId);const r=admissionVisit({visit,slot:current,actor,event,now:clock()});if(r.status!=='ready_for_server_transaction')return r;
    const next={...visit,state:r.to,version:visit.version+1};
    if(r.to==='confirmed')db.prepare('INSERT INTO visit_seats VALUES(?,?,?)').run(schoolId,visit.slotId,visitId);
    if(event.action==='cancel_confirmed')db.prepare('DELETE FROM visit_seats WHERE school=? AND visit=?').run(schoolId,visitId);
    const changed=db.prepare('UPDATE visits SET version=?,body=? WHERE school=? AND id=? AND version=?').run(next.version,JSON.stringify(next),schoolId,visitId,visit.version);if(changed.changes!==1)return deny('VERSION');
    record(schoolId,event.id,'visit',visitId,next.version);
    const notice={recipientId:visit.parentId,dedupeKey:'visit:'+visitId+':'+next.version,template:'visit_'+next.state,lockScreenText:'Nouvelle information disponible dans CAMPUS237.'};
    db.prepare('INSERT INTO notices VALUES(?,?,?)').run(schoolId,notice.dedupeKey,JSON.stringify(notice));
    return {status:'committed',state:next.state,version:next.version,admissionGuaranteed:false,notifyCurrentSchool:false};
   });
  },
  seedVisit(visit){if(!id(visit?.schoolId)||!id(visit.id)||!Number.isSafeInteger(visit.version)||visit.version<0)throw Error('FIXTURE');db.prepare('INSERT INTO visits VALUES(?,?,?,?)').run(visit.schoolId,visit.id,visit.version,JSON.stringify(visit))},
  reschedule({schoolId,visitId,oldSlot,newSlot,actor,event}={}){
   if(!scope(schoolId,actor)||!id(visitId)||!id(event?.id))return deny('SCOPE');
   return atomic(()=>{if(seen(schoolId,event.id))return deny('REPLAY');const visit=lookup('visits',schoolId,visitId);if(!visit)return deny('UNKNOWN_VISIT');
    const result=visitReschedule({visit,oldSlot:slot(schoolId,visit.slotId),newSlot:slot(schoolId,newSlot?.id),actor,event,now:clock()});if(result.status!=='ready_for_atomic_server_transaction')return result;
    if(visit.version>=Number.MAX_SAFE_INTEGER)return deny('VERSION');
    const next={...visit,version:visit.version+1,state:result.to,slotId:result.slotId??visit.slotId,proposedSlotId:result.to==='reschedule_proposed'?result.newSlotId:null};
    const changed=db.prepare('UPDATE visits SET version=?,body=? WHERE school=? AND id=? AND version=?').run(next.version,JSON.stringify(next),schoolId,visitId,visit.version);if(changed.changes!==1)return deny('VERSION');
    record(schoolId,event.id,'visit',visitId,next.version);const notice={recipientId:visit.parentId,dedupeKey:'visit:'+visitId+':'+next.version,template:'visit_'+next.state,lockScreenText:'Nouvelle information disponible dans CAMPUS237.'};db.prepare('INSERT INTO notices VALUES(?,?,?)').run(schoolId,notice.dedupeKey,JSON.stringify(notice));return {status:'committed',version:next.version,state:next.state,admissionGuaranteed:false};
   });
  },
  visitReview({schoolId,actor}={}){
   if(!scope(schoolId,actor)||!['parent','admissions','director'].includes(actor.role))return deny('SCOPE');
   const rows=db.prepare('SELECT body FROM visits WHERE school=? ORDER BY id').all(schoolId).map(r=>JSON.parse(r.body)).filter(v=>actor.role!=='parent'||v.parentId===actor.id);
   return {status:'available',visits:rows.map(v=>{
    const target=v.proposedSlotId?slot(schoolId,v.proposedSlotId):null;
    const proposedAvailable=!!target&&target.status==='published'&&target.start>clock()&&target.confirmedCount<target.capacity;
    return {id:v.id,slotId:v.slotId,proposedSlotId:v.proposedSlotId??null,state:v.state,version:v.version,needsNewProposal:v.state==='reschedule_proposed'&&!proposedAvailable,confirmed:v.state==='confirmed'};
   })};
  },
  publishMenu({schoolId,menu,actor,eventId,recipients,schoolToday}={}){
   if(!scope(schoolId,actor)||!id(menu?.id)||menu.schoolId!==schoolId||!id(eventId))return deny('SCOPE');
   return atomic(()=>{if(seen(schoolId,eventId))return deny('REPLAY');const prior=lookup('menus',schoolId,menu.id);
    const result=canteenMenuPublication({menu,prior:prior&&{...prior,officialGroupId:prior.groupId},actor,recipients,schoolToday,now:clock()});if(result.status!=='ready_for_atomic_server_transaction')return result;
    const next=result.post;if(prior){const change=db.prepare('UPDATE menus SET version=?,body=? WHERE school=? AND id=? AND version=?').run(next.version,JSON.stringify(next),schoolId,menu.id,prior.version);if(change.changes!==1)return deny('VERSION')}else db.prepare('INSERT INTO menus VALUES(?,?,?,?)').run(schoolId,menu.id,next.version,JSON.stringify(next));
    for(const n of result.notices)db.prepare('INSERT INTO notices VALUES(?,?,?)').run(schoolId,n.dedupeKey,JSON.stringify(n));
    record(schoolId,eventId,'menu',menu.id,next.version);return {status:'committed',version:next.version,notices:result.notices.length,deliveryConfirmed:false};
   });
  },
  // Lab inspection only, explicit site; not user-facing authorization.
  inspect(school){if(!id(school))throw Error('SCOPE');return {seats:db.prepare('SELECT slot,visit FROM visit_seats WHERE school=?').all(school),visits:db.prepare('SELECT body FROM visits WHERE school=?').all(school).map(x=>JSON.parse(x.body)),menus:db.prepare('SELECT body FROM menus WHERE school=?').all(school).map(x=>JSON.parse(x.body)),notices:db.prepare('SELECT body FROM notices WHERE school=?').all(school).map(x=>JSON.parse(x.body)),events:db.prepare('SELECT event,kind,version FROM events WHERE school=?').all(school)}},
  close(){db.close()}
 }
}
