import {DatabaseSync} from 'node:sqlite';
import {calendarCodec} from '../src/calendar-codec.mjs';
import {reconcileChannel} from '../src/channel-reconciliation.mjs';
import {localBookingDecision} from '../src/booking-policy.mjs';
import {createHash} from 'node:crypto';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const deny=reason=>({status:'review_required',reason});
// Same SQLite database as booking-p04-lab, so calendar imports and bookings share a write lock.
export function openCalendarP04Lab({filename,clock=Date.now}={}){
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS channel_events(org TEXT NOT NULL,site TEXT NOT NULL,channel TEXT NOT NULL,uid TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,channel,uid)); CREATE TABLE IF NOT EXISTS calendar_audit(org TEXT NOT NULL,site TEXT NOT NULL,channel TEXT NOT NULL,ref TEXT NOT NULL,action TEXT NOT NULL)');
 const key=c=>[c.organizationId,c.siteId,c.id];
 const allowed=(c,a)=>c&&[c.id,c.organizationId,c.siteId,c.roomId,a?.id].every(id)&&c.active===true&&a.verified===true&&a.role==='manager'&&a.siteId===c.siteId&&a.organizationId===c.organizationId;
 const blockId=(c,uid)=>'ical-'+createHash('sha256').update(JSON.stringify([...key(c),uid])).digest('hex');
 return {
  import({channel,actor,text,verifiedSource,fetchedAt}={}){
   if(!allowed(channel,actor)||verifiedSource!==true)return deny('SCOPE');
   const decoded=calendarCodec({mode:'import',text});if(decoded.status!=='normalized_for_reconciliation')return decoded;
   db.exec('BEGIN IMMEDIATE');try{
    const prior=db.prepare('SELECT body FROM channel_events WHERE org=? AND site=? AND channel=?').all(...key(channel)).map(x=>JSON.parse(x.body));
    const r=reconcileChannel({channel,feed:{channelId:channel.id,verifiedSource,fetchedAt,events:decoded.events},prior,now:clock()});if(r.status!=='ready_for_server_reconciliation'){db.exec('ROLLBACK');return r}
    const confirmed=db.prepare("SELECT room AS roomId,arrival,departure,state AS status FROM bookings WHERE org=? AND site=? AND room=? AND state='confirmed'").all(channel.organizationId,channel.siteId,channel.roomId);
    for(const e of r.changes){
     // Explicit cancellations require human review and never remove the existing block automatically.
     if(e.operation==='review_cancellation'){db.exec('ROLLBACK');return deny('CANCELLATION_REVIEW')}
     if(localBookingDecision({roomId:channel.roomId,arrival:e.arrival,departure:e.departure},confirmed,true)!=='server_confirmation_required'){db.exec('ROLLBACK');return deny('CONFIRMED_BOOKING_CONFLICT')}
     const ref=blockId(channel,e.uid);db.prepare('INSERT INTO room_blocks VALUES(?,?,?,?,?,?) ON CONFLICT(org,site,id) DO UPDATE SET arrival=excluded.arrival,departure=excluded.departure').run(channel.organizationId,channel.siteId,channel.roomId,ref,e.arrival,e.departure);
     const stored={uid:e.uid,sequence:e.sequence,arrival:e.arrival,departure:e.departure,status:e.status,channelId:channel.id,roomId:channel.roomId};
     db.prepare('INSERT INTO channel_events VALUES(?,?,?,?,?) ON CONFLICT(org,site,channel,uid) DO UPDATE SET body=excluded.body').run(...key(channel),e.uid,JSON.stringify(stored));db.prepare('INSERT INTO calendar_audit VALUES(?,?,?,?,?)').run(...key(channel),ref,'block');
    }db.exec('COMMIT');return {status:'committed',changes:r.changes.length,missingPriorUids:r.missingPriorUids,realTime:false};
   }catch(e){db.exec('ROLLBACK');throw e}
  },
  export({channel,actor,stamp}={}){
   if(!allowed(channel,actor))return deny('SCOPE');
   const events=db.prepare("SELECT id,arrival,departure FROM bookings WHERE org=? AND site=? AND room=? AND state='confirmed'").all(channel.organizationId,channel.siteId,channel.roomId).map(e=>({uid:createHash('sha256').update(JSON.stringify([...key(channel),e.id])).digest('hex'),arrival:e.arrival,departure:e.departure,sequence:0,status:'active'}));
   return calendarCodec({mode:'export',events,stamp});
  },
  close(){db.close()}
 }
}
