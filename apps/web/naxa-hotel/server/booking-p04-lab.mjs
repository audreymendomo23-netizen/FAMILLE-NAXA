import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {localBookingDecision} from '../src/booking-policy.mjs';
import {quoteStay} from '../src/stay-pricing.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const denied=reason=>({status:'rejected',reason});
// Synthetic isolated lab only. The actor, room and rates must be resolved server-side.
export function openBookingP04Lab({filename}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS bookings(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,room TEXT NOT NULL,arrival TEXT NOT NULL,departure TEXT NOT NULL,state TEXT NOT NULL,body TEXT NOT NULL,digest TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS nights(org TEXT NOT NULL,site TEXT NOT NULL,room TEXT NOT NULL,day TEXT NOT NULL,booking TEXT NOT NULL,PRIMARY KEY(org,site,room,day)); CREATE TABLE IF NOT EXISTS room_blocks(org TEXT NOT NULL,site TEXT NOT NULL,room TEXT NOT NULL,id TEXT NOT NULL,arrival TEXT NOT NULL,departure TEXT NOT NULL,PRIMARY KEY(org,site,id)); CREATE TABLE IF NOT EXISTS alerts(org TEXT NOT NULL,site TEXT NOT NULL,id TEXT NOT NULL,kind TEXT NOT NULL,PRIMARY KEY(org,site,id))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 return {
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
  inspect(org,site){return {bookings:db.prepare('SELECT id,state FROM bookings WHERE org=? AND site=?').all(org,site),nights:db.prepare('SELECT day,booking FROM nights WHERE org=? AND site=?').all(org,site),alerts:db.prepare('SELECT id,kind FROM alerts WHERE org=? AND site=?').all(org,site)}},
  close(){db.close()}
 }
}
