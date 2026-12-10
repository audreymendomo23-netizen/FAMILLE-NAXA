import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {parentAccess} from '../src/parent-access.mjs';
import {validateBookLot,reciprocalBookLots} from '../src/book-exchange.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const deny=reason=>({status:'rejected',reason}),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
// Trusted laboratory host resolves current parent authorization and the approved catalogue. No HTTP payload supplies identity or catalogue.
export function openBookExchangeLab({filename,resolveParent,resolveCatalogue,clock=Date.now}={}){
 if(typeof resolveParent!=='function'||typeof resolveCatalogue!=='function')throw Error('HOST_CONFIGURATION');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS offers(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS exchanges(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS events(school TEXT NOT NULL,id TEXT NOT NULL,digest TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS notices(school TEXT NOT NULL,event TEXT NOT NULL,recipient TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,event,recipient));');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec(x.status==='rejected'?'ROLLBACK':'COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
 const parent=(school,actorId)=>{if(!id(school)||!id(actorId))return false;const p=resolveParent(school,actorId);return p?.verified===true&&p.actorId===actorId&&p.role==='parent'&&p.child?.schoolId===school&&parentAccess(p.context,'book_exchange',p.child,clock())};
 const read=(table,s,k)=>{const x=db.prepare('SELECT body FROM '+table+' WHERE school=? AND id=?').get(s,k);return x?JSON.parse(x.body):null};
 const save=(table,s,x)=>db.prepare('UPDATE '+table+' SET body=? WHERE school=? AND id=?').run(JSON.stringify(x),s,x.id);
 const offerView=x=>({id:x.id,yearId:x.yearId,items:x.items,wanted:x.wanted,state:x.state,version:x.version});
 const exchangeView=x=>({id:x.id,offerIds:x.offerIds,state:x.state,version:x.version,confirmations:x.confirmed.length,cancellations:x.cancelled.length});
 const notice=(s,event,recipient,template)=>db.prepare('INSERT OR IGNORE INTO notices VALUES(?,?,?,?)').run(s,event,recipient,JSON.stringify({template,lockScreenText:'Nouvelle information disponible dans CAMPUS237.',deliveryConfirmed:false}));
 const replay=(s,e,d)=>{const x= db.prepare('SELECT digest,body FROM events WHERE school=? AND id=?').get(s,e);return x?x.digest===d?{...JSON.parse(x.body),replayed:true}:deny('EVENT_COLLISION'):null};
 const record=(s,e,d,x)=>{db.prepare('INSERT INTO events VALUES(?,?,?,?)').run(s,e,d,JSON.stringify(x));return x};
 const recheck=(s,x)=>{const current=validateBookLot({items:x.items,wanted:x.wanted,catalogue:resolveCatalogue(s,x.yearId),schoolId:s,yearId:x.yearId});return current&&JSON.stringify(current.items)===JSON.stringify(x.items)&&JSON.stringify(current.wanted)===JSON.stringify(x.wanted)};
 return {
 publish({schoolId:s,actorId,offer}={}){
  if(!parent(s,actorId)||!id(offer?.id)||!id(offer.yearId))return deny('SCOPE');
  return atomic(()=>{if(read('offers',s,offer.id))return deny('OFFER_EXISTS');const lot=validateBookLot({items:offer.items,wanted:offer.wanted,catalogue:resolveCatalogue(s,offer.yearId),schoolId:s,yearId:offer.yearId});if(!lot)return deny('CATALOGUE_OR_CONDITION');const x={...lot,id:offer.id,yearId:offer.yearId,ownerId:actorId,state:'published',version:0,reservation:null};db.prepare('INSERT INTO offers VALUES(?,?,?)').run(s,x.id,JSON.stringify(x));return {status:'committed',offer:offerView(x)}});
 },
 browse({schoolId:s,actorId,yearId,grade,subject,edition,condition,ownOfferId}={}){
  if(!parent(s,actorId)||!id(yearId))return deny('SCOPE');const own=ownOfferId?read('offers',s,ownOfferId):null;if(ownOfferId&&(!own||own.ownerId!==actorId||own.yearId!==yearId||own.state!=='published'||!recheck(s,own)))return deny('OFFER_SCOPE');
  const rows=db.prepare('SELECT body FROM offers WHERE school=? ORDER BY id LIMIT 501').all(s);if(rows.length>500)return deny('PAGE_REQUIRED');
  return {status:'available',offers:rows.map(r=>JSON.parse(r.body)).filter(x=>x.yearId===yearId&&x.state==='published'&&x.ownerId!==actorId&&parent(s,x.ownerId)&&recheck(s,x)&&(!own||reciprocalBookLots(own,x))&&x.items.some(i=>(!grade||i.grade===grade)&&(!subject||i.subject===subject)&&(!edition||i.edition===edition)&&(!condition||i.condition===condition))).map(offerView)};
 },
 withdraw({schoolId:s,actorId,offerId,expectedVersion}={}){if(!parent(s,actorId)||!id(offerId))return deny('SCOPE');return atomic(()=>{const x=read('offers',s,offerId);if(!x||x.ownerId!==actorId||x.state!=='published'||x.version!==expectedVersion)return deny('OFFER_SCOPE');x.state='withdrawn';x.version++;save('offers',s,x);return {status:'committed',offer:offerView(x)}})},
 propose({schoolId:s,actorId,exchangeId,ownOfferId,otherOfferId}={}){
  if(!parent(s,actorId)||![exchangeId,ownOfferId,otherOfferId].every(id)||ownOfferId===otherOfferId)return deny('SCOPE');
  return atomic(()=>{const a=read('offers',s,ownOfferId),b=read('offers',s,otherOfferId);if(!a||!b||a.ownerId!==actorId||a.ownerId===b.ownerId||!parent(s,b.ownerId)||a.yearId!==b.yearId||a.state!=='published'||b.state!=='published'||!recheck(s,a)||!recheck(s,b)||!reciprocalBookLots(a,b))return deny('MATCH');
   const existing=read('exchanges',s,exchangeId);if(existing)return existing.proposer===actorId&&existing.offerIds[0]===a.id&&existing.offerIds[1]===b.id?{status:'committed',exchange:exchangeView(existing),replayed:true}:deny('EXCHANGE_COLLISION');
   const x={id:exchangeId,offerIds:[a.id,b.id],offerVersions:[a.version,b.version],proposer:actorId,recipient:b.ownerId,state:'proposed',version:0,confirmed:[],cancelled:[]};db.prepare('INSERT INTO exchanges VALUES(?,?,?)').run(s,x.id,JSON.stringify(x));notice(s,x.id,b.ownerId,'book_exchange_proposed');return {status:'committed',exchange:exchangeView(x)}});
 },
 transition({schoolId:s,actorId,exchangeId,event}={}){
  if(!parent(s,actorId)||!id(exchangeId)||!id(event?.id)||!Number.isSafeInteger(event.expectedVersion)||!['accept','decline','withdraw','confirm_handover','cancel'].includes(event.action))return deny('SCOPE');
  return atomic(()=>{const x=read('exchanges',s,exchangeId);if(!x||![x.proposer,x.recipient].includes(actorId))return deny('EXCHANGE_SCOPE');const d=hash([actorId,exchangeId,event.action,event.expectedVersion]),old=replay(s,event.id,d);if(old)return old;if(x.version!==event.expectedVersion)return deny('VERSION');
   const a=read('offers',s,x.offerIds[0]),b=read('offers',s,x.offerIds[1]);if(!a||!b)return deny('OFFER_SCOPE');const other=actorId===x.proposer?x.recipient:x.proposer;
   if(event.action==='accept'){if(x.state!=='proposed'||actorId!==x.recipient||!parent(s,other)||[a,b].some((v,i)=>v.state!=='published'||v.version!==x.offerVersions[i]||!recheck(s,v))||!reciprocalBookLots(a,b))return deny('UNAVAILABLE');for(const o of [a,b]){o.state='reserved';o.reservation=x.id;o.version++;save('offers',s,o)}x.state='accepted'}
   else if(['decline','withdraw'].includes(event.action)){if(x.state!=='proposed'||actorId!==(event.action==='decline'?x.recipient:x.proposer))return deny('TRANSITION');x.state=event.action==='decline'?'declined':'withdrawn'}
   else {if(x.state!=='accepted'||[a,b].some(o=>o.state!=='reserved'||o.reservation!==x.id))return deny('TRANSITION');
    if(event.action==='confirm_handover'){if(x.confirmed.includes(actorId)||x.cancelled.length)return deny('ALREADY_OR_CANCEL_PENDING');x.confirmed.push(actorId);if(x.confirmed.length===2){x.state='completed';for(const o of [a,b]){o.state='exchanged';o.version++;save('offers',s,o)}}}
    else {if(x.confirmed.length||x.cancelled.includes(actorId))return deny('HANDOVER_OR_CANCEL');x.cancelled.push(actorId);if(x.cancelled.length===2){x.state='cancelled';for(const o of [a,b]){o.state='published';o.reservation=null;o.version++;save('offers',s,o)}}}}
   x.version++;save('exchanges',s,x);notice(s,event.id,other,'book_exchange_'+event.action);return record(s,event.id,d,{status:'committed',exchange:exchangeView(x)})});
 },
 mine({schoolId:s,actorId}={}){if(!parent(s,actorId))return deny('SCOPE');return {status:'available',offers:db.prepare('SELECT body FROM offers WHERE school=?').all(s).map(x=>JSON.parse(x.body)).filter(x=>x.ownerId===actorId).map(offerView),exchanges:db.prepare('SELECT body FROM exchanges WHERE school=?').all(s).map(x=>JSON.parse(x.body)).filter(x=>[x.proposer,x.recipient].includes(actorId)).map(exchangeView)}},
 close(){db.close()}
 };
}
