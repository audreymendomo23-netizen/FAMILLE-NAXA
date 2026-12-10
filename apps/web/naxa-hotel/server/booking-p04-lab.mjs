import {DatabaseSync} from 'node:sqlite';
import {hotelPermission} from './hotel-permissions-p04.mjs';
import {createHash} from 'node:crypto';
import {localBookingDecision} from '../src/booking-policy.mjs';
import {prepareGroupBooking} from '../src/group-booking.mjs';
import {quoteStay} from '../src/stay-pricing.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const denied=reason=>({status:'rejected',reason});
// Synthetic isolated lab only. The actor, room and rates must be resolved server-side.
export function openBookingP04Lab({filename}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS group_bookings(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,digest TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS bookings(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,room TEXT NOT NULL,arrival TEXT NOT NULL,departure TEXT NOT NULL,state TEXT NOT NULL,body TEXT NOT NULL,digest TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS nights(org TEXT NOT NULL,site TEXT NOT NULL,room TEXT NOT NULL,day TEXT NOT NULL,booking TEXT NOT NULL,PRIMARY KEY(org,site,room,day)); CREATE TABLE IF NOT EXISTS room_blocks(org TEXT NOT NULL,site TEXT NOT NULL,room TEXT NOT NULL,id TEXT NOT NULL,arrival TEXT NOT NULL,departure TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS alert_ack(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS alerts(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,kind TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS replacement_requests(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,guests INTEGER NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS replacement_events(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,digest TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 return {
  confirmGroup({group,actor,rooms,requests,rates,contract}={}){
   if(!group||![group.id,group.organizationId,group.siteId,actor?.id].every(id)||actor.verified!==true||actor.role!=='manager'||actor.organizationId!==group.organizationId||actor.siteId!==group.siteId||!Array.isArray(rooms)||!Array.isArray(requests)||!requests.length||requests.some(r=>!id(r?.bookingId)||!id(r.roomId))||new Set(requests.map(r=>r.bookingId)).size!==requests.length||!Array.isArray(rates)||!contract||contract.verified!==true||contract.groupId!==group.id||contract.organizationId!==group.organizationId||contract.siteId!==group.siteId||contract.customerRef!==group.customerRef||!id(contract.ref))return denied('SCOPE_OR_CONTRACT');
   const k=[group.organizationId,group.siteId],digest=hash([group,requests,contract.ref,contract.baseTotal]);
   return atomic(()=>{
    const prior=db.prepare('SELECT digest,body FROM group_bookings WHERE org=? AND site=? AND id=?').get(...k,group.id);
    if(prior)return prior.digest===digest?{...JSON.parse(prior.body),replayed:true}:denied('REFERENCE_COLLISION');
    const allowedRooms=new Set(rooms.map(r=>r?.id));
    const reservations=db.prepare("SELECT room AS roomId,arrival,departure,state AS status FROM bookings WHERE org=? AND site=? AND state='confirmed'").all(...k).concat(db.prepare("SELECT room AS roomId,arrival,departure,'blocked' AS status FROM room_blocks WHERE org=? AND site=?").all(...k)).filter(r=>allowedRooms.has(r.roomId)).map(r=>({...r,organizationId:group.organizationId,siteId:group.siteId}));
    const result=prepareGroupBooking({group,actor,rooms,requests,reservations,rules:rates,online:true});
    if(result.status!=='ready_for_atomic_server_transaction')return result;
    if(result.baseTotal!==contract.baseTotal)return denied('CONTRACT_AMOUNT');
    if(requests.some(r=>db.prepare('SELECT id FROM bookings WHERE org=? AND site=? AND id=?').get(...k,r.bookingId)))return denied('BOOKING_REFERENCE_COLLISION');
    for(let i=0;i<result.allocations.length;i++){const a=result.allocations[i],ref=requests[i].bookingId,q=quoteStay(a,rates);if(q.status!=='base_quote'||q.baseTotal!==a.baseTotal)throw Error('QUOTE_CHANGED');
     const body={status:'committed',bookingId:ref,groupId:group.id,confirmed:true,baseTotal:a.baseTotal,taxesIncluded:false};
     for(const n of q.lines)db.prepare('INSERT INTO nights VALUES(?,?,?,?,?)').run(...k,a.roomId,n.date,ref);
     db.prepare('INSERT INTO bookings VALUES(?,?,?,?,?,?,?,?,?)').run(...k,ref,a.roomId,a.arrival,a.departure,'confirmed',JSON.stringify(body),hash([group.id,ref,a]));
    }
    const body={status:'committed',groupId:group.id,confirmed:true,baseTotal:result.baseTotal,bookingIds:requests.map(r=>r.bookingId),taxesIncluded:false};db.prepare('INSERT INTO group_bookings VALUES(?,?,?,?,?)').run(...k,group.id,digest,JSON.stringify(body));return body;
   });
  },
  blockRoom({room,actor,block}={}){
   if(!room||![room.id,room.organizationId,room.siteId,actor?.id,block?.id].every(id)||actor.verified!==true||actor.role!=='manager'||actor.organizationId!==room.organizationId||actor.siteId!==room.siteId||block.roomId!==room.id||localBookingDecision(block,[],true)!=='server_confirmation_required')return denied('SCOPE_OR_PERIOD');
   return atomic(()=>{const k=[room.organizationId,room.siteId],rows=db.prepare("SELECT room AS roomId,arrival,departure,state AS status FROM bookings WHERE org=? AND site=? AND room=? AND state='confirmed'").all(...k,room.id);
    if(localBookingDecision(block,rows,true)!=='server_confirmation_required')return denied('CONFIRMED_BOOKING_CONFLICT');
    if(db.prepare('SELECT id FROM room_blocks WHERE org=? AND site=? AND id=?').get(...k,block.id))return denied('REPLAY');
    db.prepare('INSERT INTO room_blocks VALUES(?,?,?,?,?,?)').run(...k,room.id,block.id,block.arrival,block.departure);return {status:'committed'};
   });
  },
  confirm({room,actor,request,rates}={}){
   if(!room||![room.id,room.organizationId,room.siteId,actor?.id,request?.id].every(id)||actor.verified!==true||actor.organizationId!==room.organizationId||actor.siteId!==room.siteId||!['manager','reception','group_sales'].includes(actor.role)||room.id!==request.roomId||!['active','out_of_service'].includes(room.inventoryStatus)||typeof room.roomType!=='string'||typeof request.offline!=='boolean'||!Number.isSafeInteger(room.capacity)||!Number.isSafeInteger(request.guests)||request.guests<1||request.guests>room.capacity||!Array.isArray(rates)||rates.some(r=>r?.siteId!==room.siteId||r.organizationId!==room.organizationId))return denied('SCOPE_OR_CAPACITY');
   const k=[room.organizationId,room.siteId],input={roomId:room.id,arrival:request.arrival,departure:request.departure,roomType:room.roomType},digest=hash([actor.id,request.id,room.id,request.arrival,request.departure,request.guests,request.offline]);
   if(localBookingDecision(input,[],true)!=='server_confirmation_required')return denied('PERIOD');
   return atomic(()=>{
    const prior=db.prepare('SELECT digest,body FROM bookings WHERE org=? AND site=? AND id=?').get(...k,request.id);
    if(prior)return prior.digest===digest?{...JSON.parse(prior.body),replayed:true}:denied('REFERENCE_COLLISION');
    const dates=room.inventoryStatus==='active'?db.prepare("SELECT room AS roomId,arrival,departure,state AS status FROM bookings WHERE org=? AND site=? AND room=? AND state='confirmed'").all(...k,room.id):[];
    dates.push(...db.prepare("SELECT room AS roomId,arrival,departure,'blocked' AS status FROM room_blocks WHERE org=? AND site=? AND room=?").all(...k,room.id));
    const decision=room.inventoryStatus==='out_of_service'?'conflict':localBookingDecision(input,dates,true);
    if(decision==='conflict'){
     if(!request.offline)return denied('CONFLICT');
     const body={status:'needs_replacement',bookingId:request.id,confirmed:false,managerAlertQueued:true};
     db.prepare('INSERT INTO bookings VALUES(?,?,?,?,?,?,?,?,?)').run(...k,request.id,room.id,input.arrival,input.departure,'needs_replacement',JSON.stringify(body),digest);
     db.prepare('INSERT INTO alerts VALUES(?,?,?,?)').run(...k,request.id,'booking_conflict');
     db.prepare('INSERT INTO replacement_requests VALUES(?,?,?,?)').run(...k,request.id,request.guests);
     return body;
    }
    if(decision!=='server_confirmation_required')return denied('CALENDAR_REVIEW');
    const q=quoteStay(input,rates);if(q.status!=='base_quote')return denied('RATE_REVIEW');
    const body={status:'committed',bookingId:request.id,confirmed:true,baseTotal:q.baseTotal,taxesIncluded:false};
    for(const n of q.lines)db.prepare('INSERT INTO nights VALUES(?,?,?,?,?)').run(...k,room.id,n.date,request.id);
    db.prepare('INSERT INTO bookings VALUES(?,?,?,?,?,?,?,?,?)').run(...k,request.id,room.id,input.arrival,input.departure,'confirmed',JSON.stringify(body),digest);
    return body;
   });
  },
  managerInbox({organizationId,siteId,actor}={}){if(!hotelPermission({actor,action:'conflict.read',row:{organizationId,siteId}}))return denied('SCOPE');return {status:'available',alerts:db.prepare('SELECT a.id,a.kind,b.room,b.arrival,b.departure,CASE WHEN x.id IS NULL THEN 0 ELSE 1 END AS acknowledged,b.state AS bookingState FROM alerts a JOIN bookings b USING(org,site,id) LEFT JOIN alert_ack x USING(org,site,id) WHERE a.org=? AND a.site=? ORDER BY a.id').all(organizationId,siteId)}} ,
  acknowledgeConflict({organizationId,siteId,actor,bookingId,at}={}){if(!hotelPermission({actor,action:'conflict.ack',row:{organizationId,siteId}})||!id(bookingId)||!Number.isSafeInteger(at)||at<0)return denied('SCOPE');return atomic(()=>{const k=[organizationId,siteId,bookingId];if(!db.prepare('SELECT id FROM alerts WHERE org=? AND site=? AND id=?').get(...k))return denied('UNKNOWN');const r=db.prepare('INSERT OR IGNORE INTO alert_ack VALUES(?,?,?,?,?)').run(...k,actor.id,at);return {status:'committed',replayed:r.changes===0,acknowledged:true,reservationConfirmed:false}})},
  // Trusted lab host supplies the replacement room, current rates and explicit customer approval. No client proof is accepted by an HTTP API.
  replaceConflict({organizationId,siteId,actor,bookingId,eventId,room,rates,approval}={}){
   if(!hotelPermission({actor,action:'conflict.ack',row:{organizationId,siteId}})||![bookingId,eventId,room?.id].every(id)||room.organizationId!==organizationId||room.siteId!==siteId||room.inventoryStatus!=='active'||!Number.isSafeInteger(room.capacity)||!Array.isArray(rates)||rates.some(r=>r?.organizationId!==organizationId||r.siteId!==siteId)||approval?.verified!==true||approval.organizationId!==organizationId||approval.siteId!==siteId||approval.bookingId!==bookingId||approval.roomId!==room.id||!id(approval.ref)||!Number.isSafeInteger(approval.baseTotal))return denied('SCOPE_OR_APPROVAL');
   const k=[organizationId,siteId],digest=hash([bookingId,room.id,approval.ref,approval.baseTotal]);
   return atomic(()=>{
    const previous=db.prepare('SELECT digest,body FROM replacement_events WHERE org=? AND site=? AND id=?').get(...k,eventId);
    if(previous)return previous.digest===digest?{...JSON.parse(previous.body),replayed:true}:denied('REFERENCE_COLLISION');
    const b=db.prepare('SELECT room,arrival,departure,state FROM bookings WHERE org=? AND site=? AND id=?').get(...k,bookingId);
    const context=db.prepare('SELECT guests FROM replacement_requests WHERE org=? AND site=? AND id=?').get(...k,bookingId);
    if(!b||b.state!=='needs_replacement'||!context||context.guests>room.capacity||b.room===room.id||approval.arrival!==b.arrival||approval.departure!==b.departure)return denied('REPLACEMENT_CONTEXT');
    const input={roomId:room.id,arrival:b.arrival,departure:b.departure,roomType:room.roomType};
    const rows=db.prepare("SELECT room AS roomId,arrival,departure,state AS status FROM bookings WHERE org=? AND site=? AND room=? AND state='confirmed'").all(...k,room.id).concat(db.prepare("SELECT room AS roomId,arrival,departure,'blocked' AS status FROM room_blocks WHERE org=? AND site=? AND room=?").all(...k,room.id));
    if(localBookingDecision(input,rows,true)!=='server_confirmation_required')return denied('REPLACEMENT_CONFLICT');
    const q=quoteStay(input,rates);if(q.status!=='base_quote'||q.baseTotal!==approval.baseTotal)return denied('RATE_APPROVAL');
    const body={status:'committed',bookingId,confirmed:true,baseTotal:q.baseTotal,taxesIncluded:false,replacementRoomId:room.id};
    for(const n of q.lines)db.prepare('INSERT INTO nights VALUES(?,?,?,?,?)').run(...k,room.id,n.date,bookingId);
    if(db.prepare("UPDATE bookings SET room=?,state='confirmed',body=? WHERE org=? AND site=? AND id=? AND state='needs_replacement'").run(room.id,JSON.stringify(body),...k,bookingId).changes!==1)throw Error('REPLACEMENT_RACE');
    db.prepare('INSERT INTO replacement_events VALUES(?,?,?,?,?)').run(...k,eventId,digest,JSON.stringify(body));
    return body;
   });
  },
  inspect(org,site){return {bookings:db.prepare('SELECT id,state FROM bookings WHERE org=? AND site=?').all(org,site),nights:db.prepare('SELECT day,booking FROM nights WHERE org=? AND site=?').all(org,site),alerts:db.prepare('SELECT id,kind FROM alerts WHERE org=? AND site=?').all(org,site)}},
  close(){db.close()}
 }
}
