import {DatabaseSync} from 'node:sqlite';
import {eventQuote} from '../src/event-quote.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const deny=reason=>({status:'rejected',reason});
// Lab only. Venue, prices, role, commercial approvals and signed contract evidence are trusted fixtures.
export function openEventP04Lab({filename,clock=Date.now}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS event_holds(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,venue TEXT NOT NULL,start INTEGER NOT NULL,end INTEGER NOT NULL,state TEXT NOT NULL,expiry INTEGER NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS event_audit(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,ref TEXT NOT NULL,action TEXT NOT NULL,PRIMARY KEY(org,site,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const allowed=(v,a)=>v&&[v.id,v.organizationId,v.siteId,a?.id].every(id)&&a.verified===true&&a.organizationId===v.organizationId&&a.siteId===v.siteId&&['manager','group_sales'].includes(a.role);
 const scope=v=>[v.organizationId,v.siteId];
 return {
  hold({venue,actor,request,document,policy,financeActor,holdUntil,eventId}={}){
   const now=clock();if(!allowed(venue,actor)||financeActor?.verified!==true||!id(eventId)||!Number.isSafeInteger(holdUntil)||holdUntil<=now||!Number.isSafeInteger(request?.start)||request.start<=now||holdUntil>request.start)return deny('SCOPE_OR_EXPIRY');
   return atomic(()=>{const k=scope(venue);if(db.prepare('SELECT id FROM event_audit WHERE org=? AND site=? AND id=?').get(...k,eventId))return deny('REPLAY');
    const rows=db.prepare("SELECT id,start,end,state AS status FROM event_holds WHERE org=? AND site=? AND venue=? AND (state='confirmed' OR (state='provisional' AND expiry>?))").all(...k,venue.id,now).map(x=>({...x,organizationId:venue.organizationId,siteId:venue.siteId,venueId:venue.id}));
    const result=eventQuote({venue,actor,request,existing:rows,document,policy,financeActor,now});if(result.status!=='ready_for_atomic_server_review')return result;
    if(db.prepare('SELECT id FROM event_holds WHERE org=? AND site=? AND id=?').get(...k,request.id))return deny('REFERENCE_COLLISION');
    const body={reservation:result.reservation,quote:result.quote,state:'provisional',version:1,contractRef:null};db.prepare('INSERT INTO event_holds VALUES(?,?,?,?,?,?,?,?,?,?)').run(...k,request.id,venue.id,request.start,request.end,'provisional',holdUntil,1,JSON.stringify(body));db.prepare('INSERT INTO event_audit VALUES(?,?,?,?,?)').run(...k,eventId,request.id,'hold');return {status:'committed',state:'provisional',version:1,confirmed:false};
   });
  },
  confirm({venue,actor,reference,eventId,expectedVersion,contract}={}){
   if(!allowed(venue,actor)||actor.role!=='manager'||![reference,eventId].every(id))return deny('SCOPE');
   return atomic(()=>{const k=scope(venue),now=clock();if(db.prepare('SELECT id FROM event_audit WHERE org=? AND site=? AND id=?').get(...k,eventId))return deny('REPLAY');
    const row=db.prepare('SELECT * FROM event_holds WHERE org=? AND site=? AND id=? AND venue=?').get(...k,reference,venue.id);if(!row||row.state!=='provisional'||row.expiry<=now||row.version!==expectedVersion||venue.status!=='active')return deny('HOLD_EXPIRED_OR_VERSION');
    const body=JSON.parse(row.body);if(!contract||contract.verified!==true||contract.organizationId!==venue.organizationId||contract.siteId!==venue.siteId||contract.reservationId!==reference||contract.quoteId!==body.quote.documentId||contract.customerRef!==body.reservation.customerRef||contract.totalXaf!==body.quote.totalXaf||!id(contract.ref)||!Number.isSafeInteger(venue.capacity)||venue.capacity<body.reservation.attendees)return deny('CONTRACT_REQUIRED');
    const conflict=db.prepare("SELECT id FROM event_holds WHERE org=? AND site=? AND venue=? AND id<>? AND start<? AND end>? AND (state='confirmed' OR (state='provisional' AND expiry>?))").get(...k,venue.id,reference,row.end,row.start,now);if(conflict)return deny('CONFLICT');
    body.state='confirmed';body.version++;body.contractRef=contract.ref;db.prepare("UPDATE event_holds SET state='confirmed',version=?,body=? WHERE org=? AND site=? AND id=?").run(body.version,JSON.stringify(body),...k,reference);db.prepare('INSERT INTO event_audit VALUES(?,?,?,?,?)').run(...k,eventId,reference,'confirm');return {status:'committed',state:'confirmed',version:body.version,confirmed:true};
   });
  },
  release({venue,actor,reference,eventId,expectedVersion,reasonRef}={}){
   if(!allowed(venue,actor)||actor.role!=='manager'||![reference,eventId,reasonRef].every(id))return deny('SCOPE');
   return atomic(()=>{const k=scope(venue),now=clock();if(db.prepare('SELECT id FROM event_audit WHERE org=? AND site=? AND id=?').get(...k,eventId))return deny('REPLAY');
    const row=db.prepare('SELECT * FROM event_holds WHERE org=? AND site=? AND id=? AND venue=?').get(...k,reference,venue.id);
    if(!row||row.version!==expectedVersion||row.version>=Number.MAX_SAFE_INTEGER||!['provisional','confirmed'].includes(row.state)||row.start<=now)return deny('STATE_OR_VERSION');
    const body=JSON.parse(row.body);body.state='cancelled';body.version++;body.cancellationReasonRef=reasonRef;body.cancelledAt=now;
    db.prepare("UPDATE event_holds SET state='cancelled',version=?,body=? WHERE org=? AND site=? AND id=?").run(body.version,JSON.stringify(body),...k,reference);
    db.prepare('INSERT INTO event_audit VALUES(?,?,?,?,?)').run(...k,eventId,reference,'cancel');return {status:'committed',state:'cancelled',version:body.version,refundConfirmed:false,automaticPenalty:false};
   });
  },
  expire({venue,actor,eventId}={}){
   if(!allowed(venue,actor)||actor.role!=='manager'||!id(eventId))return deny('SCOPE');
   return atomic(()=>{const k=scope(venue),now=clock();if(db.prepare('SELECT id FROM event_audit WHERE org=? AND site=? AND id=?').get(...k,eventId))return deny('REPLAY');
    const rows=db.prepare("SELECT id,body,version FROM event_holds WHERE org=? AND site=? AND venue=? AND state='provisional' AND expiry<=?").all(...k,venue.id,now);
    for(const row of rows){const body=JSON.parse(row.body);body.state='expired';body.version=row.version+1;body.expiredAt=now;db.prepare("UPDATE event_holds SET state='expired',version=?,body=? WHERE org=? AND site=? AND id=?").run(body.version,JSON.stringify(body),...k,row.id)}
    db.prepare('INSERT INTO event_audit VALUES(?,?,?,?,?)').run(...k,eventId,venue.id,'expire');return {status:'committed',expired:rows.length};
   });
  },
  inspect(org,site){return db.prepare('SELECT body FROM event_holds WHERE org=? AND site=?').all(org,site).map(x=>JSON.parse(x.body))},
  close(){db.close()}
 }
}
