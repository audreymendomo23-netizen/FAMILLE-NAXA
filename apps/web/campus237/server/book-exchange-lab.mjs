import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {normalizeBookPhoto} from './book-exchange-photo.mjs';
import {parentAccess} from '../src/parent-access.mjs';
import {validateBookLot,reciprocalBookLots,bookTerms,bookAgreement,bookModes} from '../src/book-exchange.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const deny=reason=>({status:'rejected',reason}),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const terms=x=>({mode:x.mode??'barter',priceXaf:x.priceXaf??0,visibility:x.visibility??'school'});
// Isolated SQLite laboratory. Network grants, catalogue equivalence, identity come only from trusted host.
export function openBookExchangeLab({filename,resolveParent,resolveCatalogue,initialRecords=[],rowLimit=500,hdPhotos=false,resolveNetwork=()=>null,resolveYears=()=>[],clock=Date.now}={}){
 if(![resolveParent,resolveCatalogue,resolveNetwork,resolveYears].every(x=>typeof x==='function'))throw Error('HOST_CONFIGURATION');
 if(!Number.isSafeInteger(rowLimit)||rowLimit<500||rowLimit>5000)throw Error('ROW_LIMIT');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS offers(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS exchanges(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS events(school TEXT NOT NULL,id TEXT NOT NULL,digest TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS notices(school TEXT NOT NULL,event TEXT NOT NULL,recipient TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,event,recipient)); CREATE TABLE IF NOT EXISTS watches(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS messages(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS reports(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id)); CREATE TABLE IF NOT EXISTS photos(school TEXT NOT NULL,id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(school,id));');
 const tables={offers:['school','id','body'],exchanges:['school','id','body'],events:['school','id','digest','body'],notices:['school','event','recipient','body'],watches:['school','id','body'],messages:['school','id','body'],reports:['school','id','body'],photos:['school','id','body']};
 if(!Array.isArray(initialRecords)||initialRecords.length>50000)throw Error('SNAPSHOT_LIMIT');
 for(const row of initialRecords){const cols=Object.hasOwn(tables,row.kind)?tables[row.kind]:null;if(!cols||!id(row.school)||!cols.every(k=>typeof row[k]==='string'))throw Error('SNAPSHOT_ROW');JSON.parse(row.body);db.prepare('INSERT INTO '+row.kind+' VALUES('+cols.map(()=>'?').join(',')+')').run(...cols.map(k=>row[k]))}
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec(x.status==='rejected'?'ROLLBACK':'COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
 const parent=(school,actorId)=>{if(!id(school)||!id(actorId))return false;const p=resolveParent(school,actorId);return p?.verified===true&&p.actorId===actorId&&p.role==='parent'&&p.child?.schoolId===school&&parentAccess(p.context,'book_exchange',p.child,clock())};
 const grant=s=>{const x=resolveNetwork(s);return x?.verified===true&&x.enabled===true&&x.schoolId===s&&id(x.networkId)&&Array.isArray(x.schoolIds)&&x.schoolIds.length<=50&&x.schoolIds.every(id)?x:null};
 const peers=(s,t)=>{if(s===t)return true;const a=grant(s),b=grant(t);return !!a&&!!b&&a.networkId===b.networkId&&a.schoolIds.includes(t)&&b.schoolIds.includes(s)};
 const schools=(s,network)=>[s,...(network?(grant(s)?.schoolIds??[]).filter(t=>t!==s&&peers(s,t)):[])].filter((x,i,a)=>a.indexOf(x)===i);
 const read=(table,s,k)=>{const x=db.prepare('SELECT body FROM '+table+' WHERE school=? AND id=?').get(s,k);return x?JSON.parse(x.body):null};
 const rows=(table,s)=>{const x=db.prepare('SELECT body FROM '+table+' WHERE school=? ORDER BY id LIMIT ?').all(s,rowLimit+1);if(x.length>rowLimit)throw Error('PAGE_REQUIRED');return x.map(v=>JSON.parse(v.body))};
 const save=(table,s,x)=>db.prepare('UPDATE '+table+' SET body=? WHERE school=? AND id=?').run(JSON.stringify(x),s,x.id);
 const offerView=(x,s)=>({id:x.id,schoolId:s,yearId:x.yearId,items:x.items,wanted:x.wanted,...terms(x),...(x.allowPartial===true?{allowPartial:true}:{}),...(x.partialDisposition?{partialDisposition:x.partialDisposition}:{}),state:x.state,version:x.version});
 const exchangeView=(x,s)=>({id:x.id,exchangeSchoolId:s,offerIds:x.offerIds,offerSchools:x.offerSchools??[s,s],state:x.state,version:x.version,...(x.partial?{partial:x.partial,partialBooks:x.partialBooks??null}:{}),confirmations:x.confirmed.length,cancellations:x.cancelled.length,agreement:x.agreement??bookAgreement({mode:'barter'}),paymentVerified:false,paymentStatus:(x.agreement?.amountXaf??0)>0?(x.state==='completed'?'declared_by_both':'not_verified'):'not_required'});
 const notice=(s,event,recipient,template,extra={})=>db.prepare('INSERT OR IGNORE INTO notices VALUES(?,?,?,?)').run(s,event,recipient,JSON.stringify({template,lockScreenText:'Nouvelle information disponible dans CAMPUS237.',deliveryConfirmed:false,...extra})).changes;
 const replay=(s,e,d,legacy=null)=>{const x=db.prepare('SELECT digest,body FROM events WHERE school=? AND id=?').get(s,e);return x?(x.digest===d||legacy!==null&&x.digest===legacy)?{...JSON.parse(x.body),replayed:true}:deny('EVENT_COLLISION'):null};
 const record=(s,e,d,x)=>{db.prepare('INSERT INTO events VALUES(?,?,?,?)').run(s,e,d,JSON.stringify(x));return x};
 const catalogue=(s,y)=>{const c=resolveCatalogue(s,y);return Array.isArray(c)&&c.length<=5000?c:[]};
 const approved=(s,y,k)=>{const a=catalogue(s,y).filter(x=>x?.id===k&&x.schoolId===s&&x.yearId===y&&x.approved===true);return a.length===1?a[0]:null};
 const eq=(s,y,k)=>{const x=approved(s,y,k);return x?.equivalenceApproved===true&&id(x.exchangeKey)?x.exchangeKey:null};
 const itemKeys=(s,y,items)=>items.map(x=>eq(s,y,x.catalogueId));
 const wantedKeys=(s,y,wanted)=>wanted.map(x=>eq(s,y,x));
 const equalKeys=(a,b)=>a.length>0&&a.length===b.length&&a.every(Boolean)&&b.every(Boolean)&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
 const supported=(buyer,s,x)=>buyer===s||x.items.every(i=>{const k=eq(s,x.yearId,i.catalogueId);return k&&catalogue(buyer,x.yearId).some(c=>c?.schoolId===buyer&&c.yearId===x.yearId&&c.approved===true&&c.equivalenceApproved===true&&c.exchangeKey===k&&eq(buyer,x.yearId,c.id)===k)});
 const compare=(s,a,t,b)=>s===t?reciprocalBookLots(a,b):equalKeys(itemKeys(s,a.yearId,a.items),wantedKeys(t,b.yearId,b.wanted))&&equalKeys(itemKeys(t,b.yearId,b.items),wantedKeys(s,a.yearId,a.wanted));
 const recheck=(s,x)=>{const mode=terms(x).mode,current=validateBookLot({items:x.items,wanted:x.wanted,catalogue:catalogue(s,x.yearId),schoolId:s,yearId:x.yearId,allowEmptyWanted:['sale','donation'].includes(mode)});return current&&current.items.length===x.items.length&&current.items.every((item,i)=>Object.keys(item).length===Object.keys(x.items[i]).length&&Object.entries(item).every(([k,v])=>Object.hasOwn(x.items[i],k)&&x.items[i][k]===v))&&JSON.stringify(current.wanted)===JSON.stringify(x.wanted)};
 const visible=(s,t,x)=>s===t||peers(s,t)&&terms(x).visibility==='network'&&supported(s,t,x);
 const matchWatch=(s,w,t,x)=>w.active&&w.yearId===x.yearId&&w.actorId!==x.ownerId&&parent(s,w.actorId)&&parent(t,x.ownerId)&&x.state==='published'&&recheck(t,x)&&w.modes.includes(terms(x).mode)&&(w.maxPriceXaf===null||terms(x).priceXaf<=w.maxPriceXaf)&&visible(s,t,x)&&(s===t||w.network)&&w.wanted.some(k=>approved(s,w.yearId,k)&&(s===t?x.items.some(i=>i.catalogueId===k):eq(s,w.yearId,k)&&itemKeys(t,x.yearId,x.items).includes(eq(s,w.yearId,k))));
 const matchNotice=(s,w,t,x)=>matchWatch(s,w,t,x)?notice(s,'match:'+t+':'+x.id+':'+w.id,w.actorId,'book_exchange_match',{watchId:w.id,offerId:x.id,offerSchoolId:t}):0;
 const notifyOffer=(s,x)=>{let queued=0;for(const t of schools(s,terms(x).visibility==='network'))for(const w of rows('watches',t))queued+=matchNotice(t,w,s,x);return queued};
 const eligiblePair=(s,a,t,b)=>a&&b&&terms(a).mode===terms(b).mode&&a.ownerId!==b.ownerId&&a.yearId===b.yearId&&a.state==='published'&&b.state==='published'&&parent(s,a.ownerId)&&parent(t,b.ownerId)&&recheck(s,a)&&recheck(t,b)&&visible(s,t,b)&&visible(t,s,a)&&['barter','compensation'].includes(terms(a).mode)&&['barter','compensation'].includes(terms(b).mode)&&compare(s,a,t,b);
 // Partial swaps are explicitly opted in on both lots, simple barter only, reciprocal school approval and unambiguous equivalence across schools.
 // Whole original lots remain reserved until completion. Remainders require an explicit new offer.
 const partialSelection=(s,a,t,b,p)=>{
  if(!p||typeof p!=='object'||Object.keys(p).some(k=>!['own','other'].includes(k))||!a||!b||a.allowPartial!==true||b.allowPartial!==true||terms(a).mode!=='barter'||terms(b).mode!=='barter')return null;
  const valid=(xs,from,lot,to,wanted)=>Array.isArray(xs)&&xs.length>0&&xs.length<=40&&new Set(xs).size===xs.length&&xs.every(k=>id(k)&&lot.items.some(i=>i.catalogueId===k))&&(from===to?xs.every(k=>wanted.includes(k)):(()=>{const keys=xs.map(k=>eq(from,lot.yearId,k)),targets=wanted.map(k=>eq(to,lot.yearId,k));return keys.every(Boolean)&&new Set(keys).size===keys.length&&keys.every(k=>targets.filter(t=>t===k).length===1)})());
  if(!valid(p.own,s,a,t,b.wanted)||!valid(p.other,t,b,s,a.wanted)||p.own.length===a.items.length&&p.other.length===b.items.length)return null;
  return {own:[...p.own].sort(),other:[...p.other].sort()};
 };
 const partialEligible=(s,a,t,b,p)=>a&&b&&a.ownerId!==b.ownerId&&a.yearId===b.yearId&&a.state==='published'&&b.state==='published'&&parent(s,a.ownerId)&&parent(t,b.ownerId)&&recheck(s,a)&&recheck(t,b)&&visible(s,t,b)&&visible(t,s,a)&&partialSelection(s,a,t,b,p);
 const reservation=(s,x)=>s+':'+x.id;
 const participant=(s,u,k,x)=>!!x&&parent(s,u)&&peers(s,k)&&peers(x.proposerSchool??k,x.recipientSchool??k)&&((x.proposer===u&&(x.proposerSchool??k)===s)||(x.recipient===u&&(x.recipientSchool??k)===s));
 const otherParticipant=(s,u,k,x)=>x.proposer===u&&(x.proposerSchool??k)===s?{school:x.recipientSchool??k,id:x.recipient}:{school:x.proposerSchool??k,id:x.proposer};
 const safeText=v=>typeof v==='string'&&v.trim().length>0&&v.length<=1000&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v)&&!/(https?:\/\/|www\.|\S+@\S+|(?:\+?\d[ .()-]*){8,})/i.test(v);
 const reportReasons=['book_condition','wrong_edition','non_delivery','payment_disagreement','inappropriate_message','privacy','fraud','other'];
 const reportView=x=>({id:x.id,exchangeId:x.exchangeId,state:x.state,reason:x.reason,version:x.version,outcome:x.outcome??null,...(x.appeal?{appeal:x.appeal.state}:{})});
 const openDispute=(k,x)=>rows('reports',k).some(v=>v.exchangeId===x.id&&(v.state==='pending'||v.appeal?.state==='pending'));

 const moderator=(k,actor)=>id(k)&&id(actor?.id)&&actor.verified===true&&actor.schoolId===k&&actor.role==='moderator';
 const networkHold=(k,kind,x)=>{
  if(!x)return false;
  if(kind==='exchanges'){const ps=x.proposerSchool??k,rs=x.recipientSchool??k;return ['proposed','accepted'].includes(x.state)&&ps!==rs&&!peers(ps,rs)}
  if(kind==='offers'&&x.state==='reserved'&&typeof x.reservation==='string'){const [remote,exchange,...rest]=x.reservation.split(':');return !rest.length&&id(remote)&&id(exchange)&&remote!==k&&!peers(k,remote)}
  return false;
 };
 const holdView=(kind,x)=>({kind,id:x.id,state:x.state,version:x.version,mediation:x.networkMediation?.state??'required',reviewRef:x.networkMediation?.reviewRef??null});
 return {
 // Local listing moderation, distinct from a transaction dispute. A reserved lot cannot
 // be released by a listing reviewer; it must follow the existing dispute process.
 offerModeration({schoolId:s,actorId,offerId}={}){
  const o=id(offerId)&&parent(s,actorId)?read('offers',s,offerId):null;if(!o||o.ownerId!==actorId)return deny('OFFER_SCOPE');
  return {status:'available',state:o.state,version:o.version,decision:o.moderation?.decision??null,appeal:o.moderation?.appeal??null};
 },
 reportOffer({schoolId:s,actorId,offerSchoolId=s,offerId,reportId,reason}={}){
  if(offerSchoolId!==s||!parent(s,actorId)||![offerId,reportId].every(id)||!['book_condition','wrong_edition','privacy','fraud','other'].includes(reason))return deny('REPORT');
  return atomic(()=>{const o=read('offers',s,offerId);if(!o||o.ownerId===actorId||!parent(s,o.ownerId)||o.state!=='published'||!recheck(s,o))return deny('OFFER_SCOPE');
   const prior=read('reports',s,reportId);if(prior)return prior.offerId===offerId&&prior.actorId===actorId&&prior.reason===reason?{status:'committed',reportId,replayed:true}:deny('REPORT_COLLISION');
   const reports=rows('reports',s);if(reports.some(v=>v.offerId===offerId&&v.actorId===actorId&&(v.state==='pending'||v.offerVersion===o.version)))return deny('REPORT_PENDING');
   if(reports.filter(v=>v.actorId===actorId&&(v.actorSchool??s)===s&&v.offerId&&v.at>clock()-86400000).length>=10)return deny('REPORT_RATE');
   const v={id:reportId,offerId,offerVersion:o.version,actorId,reason,state:'pending',version:0,at:clock()};db.prepare('INSERT INTO reports VALUES(?,?,?)').run(s,v.id,JSON.stringify(v));return {status:'committed',reportId};
  });
 },
 offerReviewQueue({schoolId:k,actor}={}){
  if(!moderator(k,actor))return deny('MODERATION_SCOPE');
  const reports=rows('reports',k).filter(v=>v.offerId&&v.state==='pending'&&v.actorId!==actor.id).flatMap(v=>{const o=read('offers',k,v.offerId);return o&&o.ownerId!==actor.id?[{id:v.id,offerId:v.offerId,reason:v.reason,version:v.version,offerState:o.state,offerVersion:o.version}]:[]});
  const appeals=rows('offers',k).filter(o=>o.state==='suspended'&&o.ownerId!==actor.id&&o.moderation?.appeal==='pending'&&o.moderation.reviewerId!==actor.id).map(o=>({id:o.id,version:o.version,reason:o.moderation.reason}));
  return {status:'available',reports:reports.slice(0,50),appeals:appeals.slice(0,50),hasMore:reports.length>50||appeals.length>50};
 },
 reviewOfferReport({schoolId:k,actor,reportId,expectedVersion,offerVersion,outcome,reviewRef}={}){
  if(!moderator(k,actor)||![reportId,reviewRef].every(id)||!['dismissed','suspended'].includes(outcome))return deny('MODERATION_SCOPE');
  return atomic(()=>{const v=read('reports',k,reportId),o=v?.offerId&&read('offers',k,v.offerId);if(!o||v.state!=='pending'||v.version!==expectedVersion||o.version!==offerVersion||[o.ownerId,v.actorId].includes(actor.id)||outcome==='suspended'&&o.state!=='published')return deny('MODERATION_SCOPE');
   v.state='closed';v.outcome=outcome;v.version++;v.reviewRef=reviewRef;v.reviewerId=actor.id;save('reports',k,v);
   if(outcome==='suspended'){o.state='suspended';o.version++;o.moderation={decision:'suspended',reason:v.reason,reviewerId:actor.id,reviewRef,appeal:null};save('offers',k,o)}
   return {status:'committed',offerState:o.state,offerVersion:o.version};
  });
 },
 appealOffer({schoolId:s,actorId,offerId,expectedVersion,eventId}={}){
  if(!parent(s,actorId)||![offerId,eventId].every(id))return deny('OFFER_SCOPE');
  return atomic(()=>{const o=read('offers',s,offerId);if(!o||o.ownerId!==actorId)return deny('OFFER_SCOPE');const d=hash(['appeal',s,actorId,offerId,expectedVersion]),old=replay(s,eventId,d);if(old)return old;
   if(o.state!=='suspended'||o.version!==expectedVersion||o.moderation?.appeal!=null)return deny('APPEAL_STATE');
   o.moderation.appeal='pending';o.version++;save('offers',s,o);return record(s,eventId,d,{status:'committed',appeal:'pending',offerVersion:o.version});
  });
 },
 reviewOfferAppeal({schoolId:k,actor,offerId,expectedVersion,outcome,reviewRef}={}){
  if(!moderator(k,actor)||![offerId,reviewRef].every(id)||!['upheld','restored'].includes(outcome))return deny('MODERATION_SCOPE');
  return atomic(()=>{const o=read('offers',k,offerId);if(!o||o.state!=='suspended'||o.version!==expectedVersion||o.moderation?.appeal!=='pending'||[o.ownerId,o.moderation.reviewerId].includes(actor.id)||outcome==='restored'&&(!parent(k,o.ownerId)||!recheck(k,o)||terms(o).visibility==='network'&&!grant(k)))return deny('MODERATION_SCOPE');
   o.moderation.appeal=outcome;o.moderation.appealReviewRef=reviewRef;o.moderation.appealReviewerId=actor.id;o.version++;if(outcome==='restored')o.state='published';save('offers',k,o);
   return {status:'committed',offerState:o.state,offerVersion:o.version,alertsQueued:outcome==='restored'?notifyOffer(k,o):0};
  });
 },
 networkHoldQueue({schoolId:k,actor}={}){
  if(!moderator(k,actor))return deny('MODERATION_SCOPE');
  const holds=[...rows('exchanges',k).filter(x=>networkHold(k,'exchanges',x)&&![x.proposer,x.recipient].includes(actor.id)).map(x=>holdView('exchanges',x)),...rows('offers',k).filter(x=>networkHold(k,'offers',x)&&x.ownerId!==actor.id).map(x=>holdView('offers',x))];
  return {status:'available',holds:holds.slice(0,50),hasMore:holds.length>50};
 },
 reviewNetworkHold({schoolId:k,actor,kind,referenceId,eventId,expectedVersion,reviewRef}={}){
  if(!moderator(k,actor)||!['offers','exchanges'].includes(kind)||![referenceId,eventId,reviewRef].every(id)||!Number.isSafeInteger(expectedVersion))return deny('MODERATION_SCOPE');
  return atomic(()=>{const x=read(kind,k,referenceId);if(!networkHold(k,kind,x)||(kind==='offers'?x.ownerId===actor.id:[x.proposer,x.recipient].includes(actor.id)))return deny('MEDIATION_SCOPE');
   const d=hash(['network_hold',actor.id,k,kind,referenceId,expectedVersion,reviewRef]),old=replay(k,eventId,d);if(old)return old;
   if(x.version!==expectedVersion)return deny('VERSION');
   x.networkMediation={state:'coordination_required',reviewRef,reviewedAt:clock(),reviewerId:actor.id};x.version++;save(kind,k,x);
   return record(k,eventId,d,{status:'committed',hold:holdView(kind,x),reservationReleased:false,paymentVerified:false});
  });
 },
 stagePhoto({schoolId:s,actorId,offerId,photoId,base64}={}){
  if(!parent(s,actorId)||![offerId,photoId].every(id))return deny('PHOTO_SCOPE');const clean=normalizeBookPhoto(base64,{hd:hdPhotos});if(!clean)return deny('PHOTO_FORMAT');
  return atomic(()=>{const o=read('offers',s,offerId);if(!o||o.ownerId!==actorId||o.state!=='published')return deny('PHOTO_SCOPE');
   const prior=read('photos',s,photoId);if(prior)return prior.offerId===offerId&&prior.ownerId===actorId&&prior.sha256===clean.sha256?{status:'committed',photoId,state:prior.state,replayed:true}:deny('PHOTO_COLLISION');
   if(rows('photos',s).filter(p=>p.offerId===offerId&&p.state!=='removed').length>=4)return deny('PHOTO_LIMIT');
   const p={id:photoId,offerId,ownerId:actorId,...clean,state:'pending',version:0,at:clock()};db.prepare('INSERT INTO photos VALUES(?,?,?)').run(s,p.id,JSON.stringify(p));return {status:'committed',photoId,state:p.state};
  });
 },
 photosForOffer({schoolId:s,actorId,offerSchoolId:k=s,offerId}={}){
  if(!parent(s,actorId)||![k,offerId].every(id)||!peers(s,k))return deny('PHOTO_SCOPE');const o=read('offers',k,offerId);if(!o)return deny('PHOTO_SCOPE');
  const owner=s===k&&o.ownerId===actorId;if(!owner&&(o.state!=='published'||!parent(k,o.ownerId)||!visible(s,k,o)||!recheck(k,o)))return deny('PHOTO_SCOPE');
  return {status:'available',photos:rows('photos',k).filter(p=>p.offerId===offerId&&(owner?p.state!=='removed':p.state==='approved')).map(p=>({id:p.id,state:p.state,version:p.version,width:p.width,height:p.height,mime:p.mime,hasBlob:p.hasBlob===true,...(p.base64&&(p.state==='approved'||owner)?{base64:p.base64}:{} )}))};
 },
 photoContent({schoolId:s,actorId,offerSchoolId:k=s,offerId,photoId}={}){
  if(!id(photoId))return deny('PHOTO_SCOPE');const result=this.photosForOffer({schoolId:s,actorId,offerSchoolId:k,offerId});if(result.status!=='available')return result;const p=result.photos.find(v=>v.id===photoId);return p&&(p.base64||p.hasBlob)?{status:'available',photo:p}:deny('PHOTO_SCOPE');
 },
 moderationPhotoContent({schoolId:k,actor,photoId}={}){
  if(!id(k)||!id(photoId)||!id(actor?.id)||actor.verified!==true||actor.schoolId!==k||actor.role!=='moderator')return deny('MODERATION_SCOPE');
  const p=read('photos',k,photoId);if(!p||p.ownerId===actor.id||p.state!=='pending'||!(p.hasBlob||p.base64))return deny('MODERATION_SCOPE');
  return {status:'available',photo:{id:p.id,state:p.state,version:p.version,mime:p.mime,width:p.width,height:p.height,hasBlob:p.hasBlob===true,base64:p.base64}};
 },
 removePhoto({schoolId:s,actorId,photoId,expectedVersion}={}){
  if(!parent(s,actorId)||!id(photoId))return deny('PHOTO_SCOPE');return atomic(()=>{const p=read('photos',s,photoId);if(!p||p.ownerId!==actorId||p.state==='removed'||p.version!==expectedVersion)return deny('PHOTO_SCOPE');p.state='removed';p.version++;delete p.base64;delete p.hasBlob;save('photos',s,p);return {status:'committed',photoId,state:p.state}});
 },
 moderationQueue({schoolId:k,actor}={}){
  if(!id(k)||!id(actor?.id)||actor.verified!==true||actor.schoolId!==k||actor.role!=='moderator')return deny('MODERATION_SCOPE');
  return {status:'available',reports:rows('reports',k).filter(v=>{const x=v.exchangeId&&read('exchanges',k,v.exchangeId);return v.state==='pending'&&x&&![x.proposer,x.recipient].includes(actor.id)}).slice(0,50).map(v=>{const x=read('exchanges',k,v.exchangeId),m=v.messageId?read('messages',k,v.messageId):null;return {...reportView(v),transactionState:x.state,reportedMessage:m?.exchangeId===v.exchangeId?m.text:null}}),photos:rows('photos',k).filter(p=>p.state==='pending'&&p.ownerId!==actor.id).slice(0,20).map(p=>({id:p.id,offerId:p.offerId,version:p.version,mime:p.mime,width:p.width,height:p.height,hasBlob:p.hasBlob===true,base64:p.base64}))};
 },
 reviewPhoto({schoolId:k,actor,photoId,expectedVersion,outcome,reviewRef}={}){
  if(!id(k)||!id(actor?.id)||actor.verified!==true||actor.schoolId!==k||actor.role!=='moderator'||!id(photoId)||!id(reviewRef)||!['approved','rejected'].includes(outcome))return deny('MODERATION_SCOPE');
  return atomic(()=>{const p=read('photos',k,photoId),o=p&&read('offers',k,p.offerId);if(!p||!o||o.state!=='published'||p.ownerId===actor.id||p.state!=='pending'||p.version!==expectedVersion)return deny('MODERATION_SCOPE');p.state=outcome;p.version++;p.reviewRef=reviewRef;p.reviewerId=actor.id;p.reviewedAt=clock();if(outcome==='rejected'){delete p.base64;delete p.hasBlob;}save('photos',k,p);return {status:'committed',photoId,state:p.state,version:p.version}});
 },
 // Meeting planning is private and does not confirm a handover or payment.
 meeting({schoolId:s,actorId,exchangeSchoolId:k=s,exchangeId}={}){
  const x=id(k)&&id(exchangeId)?read('exchanges',k,exchangeId):null;
  if(!participant(s,actorId,k,x))return deny('MEETING_SCOPE');
  const other=otherParticipant(s,actorId,k,x);if(!parent(other.school,other.id))return deny('MEETING_SCOPE');
  return {status:'available',meeting:x.meeting?{...x.meeting,proposedByMe:x.meeting.proposerId===actorId&&x.meeting.proposerSchool===s,proposerId:undefined,proposerSchool:undefined}:null,exchangeVersion:x.version,canPlan:x.state==='accepted'&&!openDispute(k,x)};
 },
 planMeeting({schoolId:s,actorId,exchangeSchoolId:k=s,exchangeId,eventId,expectedVersion,meetingAction:action,at,venue}={}){
  if(![k,exchangeId,eventId].every(id)||!Number.isSafeInteger(expectedVersion)||!['propose','accept','decline','cancel'].includes(action))return deny('MEETING_FORMAT');
  if(action==='propose'&&(!Number.isSafeInteger(at)||!['school_authorized','public_place'].includes(venue)))return deny('MEETING_FORMAT');
  if(action!=='propose'&&(at!==undefined||venue!==undefined))return deny('MEETING_FORMAT');
  return atomic(()=>{const x=read('exchanges',k,exchangeId);if(!participant(s,actorId,k,x))return deny('MEETING_SCOPE');
   const other=otherParticipant(s,actorId,k,x);if(!parent(other.school,other.id))return deny('MEETING_SCOPE');
   const d=hash(['meeting',s,actorId,exchangeId,eventId,expectedVersion,action,at??null,venue??null]),old=replay(k,eventId,d);if(old)return old;
   if(x.state!=='accepted'||x.version!==expectedVersion||openDispute(k,x)||x.confirmed.length||x.cancelled.length)return deny('MEETING_STATE');
   const m=x.meeting,byMe=m?.proposerId===actorId&&m.proposerSchool===s;
   if(action==='propose'){
    if(at<=clock()||at>clock()+30*86400000||m?.state==='confirmed')return deny('MEETING_TIME');
    x.meeting={state:'proposed',at,venue,proposerId:actorId,proposerSchool:s};
   }else{
    if(!m||!['proposed','confirmed'].includes(m.state))return deny('MEETING_STATE');
    if(action==='accept'||action==='decline'){if(m.state!=='proposed'||byMe||m.at<=clock())return deny('MEETING_STATE');m.state=action==='accept'?'confirmed':'declined'}
    else m.state='cancelled';
   }
   x.version++;save('exchanges',k,x);return record(k,eventId,d,{status:'committed',exchangeVersion:x.version,meetingState:x.meeting.state,reservationReleased:false,paymentVerified:false});
  });
 },
 sendMessage({schoolId:s,actorId,exchangeSchoolId:s0=s,exchangeId,messageId,text}={}){
  if(![s0,exchangeId,messageId].every(id)||!safeText(text))return deny('MESSAGE_CONTENT');
  return atomic(()=>{const x=read('exchanges',s0,exchangeId);if(!participant(s,actorId,s0,x)||!['proposed','accepted'].includes(x.state)||openDispute(s0,x))return deny('CONVERSATION_SCOPE');
   const other=otherParticipant(s,actorId,s0,x);if(!parent(other.school,other.id))return deny('CONVERSATION_SCOPE');
   const previous=read('messages',s0,messageId);if(previous)return previous.exchangeId===exchangeId&&previous.senderId===actorId&&previous.senderSchool===s&&previous.text===text.trim()?{status:'committed',messageId,replayed:true}:deny('MESSAGE_COLLISION');
   const all=rows('messages',s0).filter(m=>m.exchangeId===exchangeId);if(all.length>=200||all.filter(m=>m.senderId===actorId&&m.at>clock()-60000).length>=10)return deny('MESSAGE_LIMIT');
   const m={id:messageId,exchangeId,senderId:actorId,senderSchool:s,text:text.trim(),at:clock()};db.prepare('INSERT INTO messages VALUES(?,?,?)').run(s0,m.id,JSON.stringify(m));return {status:'committed',messageId};
  });
 },
 conversation({schoolId:s,actorId,exchangeSchoolId:k=s,exchangeId,pageSize,cursor}={}){
  if(![k,exchangeId].every(id))return deny('SCOPE');const x=read('exchanges',k,exchangeId);if(!participant(s,actorId,k,x))return deny('CONVERSATION_SCOPE');
  const paged=pageSize!==undefined||cursor!==undefined;
  if(paged&&(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>50||cursor!==undefined&&(!cursor||!Number.isSafeInteger(cursor.at)||cursor.at<0||!id(cursor.id))))return deny('PAGE');
  const all=rows('messages',k).filter(m=>m.exchangeId===exchangeId).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
  const selected=paged?all.filter(m=>!cursor||m.at>cursor.at||m.at===cursor.at&&m.id>cursor.id).slice(0,pageSize+1):all;
  const more=paged&&selected.length>pageSize,visibleMessages=more?selected.slice(0,pageSize):selected,last=visibleMessages.at(-1);
  return {status:'available',messages:visibleMessages.map(m=>({id:m.id,text:m.text,at:m.at,mine:m.senderId===actorId&&m.senderSchool===s})),reports:rows('reports',k).filter(v=>v.exchangeId===exchangeId).map(reportView),canSend:['proposed','accepted'].includes(x.state)&&!openDispute(k,x),...(paged?{nextCursor:more?{at:last.at,id:last.id}:null}:{})};
 },
 reportExchange({schoolId:s,actorId,exchangeSchoolId:k=s,exchangeId,reportId,reason,messageId=null}={}){
  if(![k,exchangeId,reportId].every(id)||!reportReasons.includes(reason)||messageId!==null&&!id(messageId))return deny('REPORT');
  return atomic(()=>{const x=read('exchanges',k,exchangeId);if(!participant(s,actorId,k,x)||!['proposed','accepted','completed'].includes(x.state))return deny('REPORT_SCOPE');
   if(messageId){const m=read('messages',k,messageId);if(!m||m.exchangeId!==exchangeId||m.senderId===actorId)return deny('REPORT_SCOPE')}
   const prior=read('reports',k,reportId);if(prior)return prior.actorId===actorId&&prior.actorSchool===s&&prior.exchangeId===exchangeId&&prior.reason===reason&&prior.messageId===messageId?{status:'committed',report:reportView(prior),replayed:true}:deny('REPORT_COLLISION');
   if(rows('reports',k).some(v=>v.exchangeId===exchangeId&&v.actorId===actorId&&v.actorSchool===s&&v.state==='pending'))return deny('REPORT_PENDING');
   const v={id:reportId,exchangeId,actorId,actorSchool:s,reason,messageId,state:'pending',version:0,at:clock()};db.prepare('INSERT INTO reports VALUES(?,?,?)').run(k,v.id,JSON.stringify(v));return {status:'committed',report:reportView(v)};
  });
 },
 // Internal moderation adapter: only server-resolved moderator, never a parent endpoint.
 reviewExchangeReport({schoolId:k,actor,reportId,expectedVersion,outcome,reviewRef}={}){
  if(!id(k)||!id(actor?.id)||actor.verified!==true||actor.schoolId!==k||actor.role!=='moderator'||!id(reportId)||!id(reviewRef)||!['dismissed','resolved','escalated'].includes(outcome))return deny('MODERATION_SCOPE');
  return atomic(()=>{const v=read('reports',k,reportId),x=v?.exchangeId&&read('exchanges',k,v.exchangeId);if(!v||!x||v.state!=='pending'||v.version!==expectedVersion||[x.proposer,x.recipient].includes(actor.id))return deny('MODERATION_SCOPE');
   v.state=outcome==='escalated'?'pending':'closed';v.outcome=outcome;v.version++;v.reviewRef=reviewRef;v.reviewerId=actor.id;v.reviewedAt=clock();save('reports',k,v);return {status:'committed',report:reportView(v)};
  });
 },
 // A single appeal of a closed transaction report, only by an active participant.
 // Reopening never changes a handover or financial declaration.
 appealExchangeReport({schoolId:s,actorId,exchangeSchoolId:k=s,exchangeId,reportId,eventId,expectedVersion}={}){
  if(![k,exchangeId,reportId,eventId].every(id)||!Number.isSafeInteger(expectedVersion))return deny('APPEAL_SCOPE');
  return atomic(()=>{const v=read('reports',k,reportId),x=read('exchanges',k,exchangeId);if(!v||v.exchangeId!==exchangeId||!participant(s,actorId,k,x))return deny('APPEAL_SCOPE');
   const d=hash(['exchange_appeal',s,actorId,exchangeId,reportId,expectedVersion]),old=replay(k,eventId,d);if(old)return old;
   if(v.state!=='closed'||v.version!==expectedVersion||v.appeal!=null||!id(v.reviewerId))return deny('APPEAL_STATE');
   v.appeal={state:'pending',actorId,actorSchool:s,at:clock(),initialOutcome:v.outcome,initialReviewerId:v.reviewerId};v.version++;save('reports',k,v);return record(k,eventId,d,{status:'committed',report:reportView(v)});
  });
 },
 exchangeAppealQueue({schoolId:k,actor}={}){
  if(!moderator(k,actor))return deny('MODERATION_SCOPE');
  const appeals=rows('reports',k).filter(v=>v.exchangeId&&v.appeal?.state==='pending'&&v.appeal.initialReviewerId!==actor.id).flatMap(v=>{const x=read('exchanges',k,v.exchangeId);return x&&![x.proposer,x.recipient].includes(actor.id)?[{...reportView(v),transactionState:x.state}]:[]});
  return {status:'available',appeals:appeals.slice(0,50),hasMore:appeals.length>50};
 },
 reviewExchangeAppeal({schoolId:k,actor,reportId,expectedVersion,outcome,reviewRef}={}){
  if(!moderator(k,actor)||![reportId,reviewRef].every(id)||!['upheld','reopened'].includes(outcome))return deny('MODERATION_SCOPE');
  return atomic(()=>{const v=read('reports',k,reportId),x=v?.exchangeId&&read('exchanges',k,v.exchangeId);if(!x||v.appeal?.state!=='pending'||v.version!==expectedVersion||[x.proposer,x.recipient,v.appeal.initialReviewerId].includes(actor.id))return deny('MODERATION_SCOPE');
   v.appeal={...v.appeal,state:outcome,reviewRef,reviewerId:actor.id,reviewedAt:clock()};v.version++;if(outcome==='reopened')v.state='pending';save('reports',k,v);return {status:'committed',report:reportView(v),reservationReleased:false,paymentVerified:false};
  });
 },
 catalogue({schoolId:s,actorId,yearId}={}){
   if(!parent(s,actorId))return deny('SCOPE');const source=resolveYears(s);if(!Array.isArray(source)||source.length>30)return deny('CATALOGUE_UNAVAILABLE');
   const years=source.filter(y=>y?.schoolId===s&&y.approved===true&&id(y.id)&&typeof y.label==='string'&&y.label.length<=80).map(({id,label})=>({id,label}));
   const selected=yearId??years[0]?.id;if(!selected)return {status:'available',years,yearId:null,books:[],networkAvailable:!!grant(s),hdPhotos};
   if(!years.some(y=>y.id===selected))return deny('YEAR_SCOPE');
   const books=catalogue(s,selected).filter(x=>id(x?.id)&&approved(s,selected,x.id)&&typeof x.title==='string'&&x.title.length<=200&&typeof x.grade==='string'&&typeof x.edition==='string'&&typeof x.subject==='string').map(x=>({id:x.id,title:x.title,grade:x.grade,subject:x.subject,edition:x.edition,isbn:x.isbn??null,author:x.author??null,publisher:x.publisher??null,networkCompatible:!!eq(s,selected,x.id)}));
   return {status:'available',years,yearId:selected,books,networkAvailable:!!grant(s),hdPhotos};
  },
 publish({schoolId:s,actorId,offer}={}){
  if(!parent(s,actorId)||!id(offer?.id)||!id(offer.yearId))return deny('SCOPE');
  const t=bookTerms(offer);if(offer.allowPartial!==undefined&&typeof offer.allowPartial!=='boolean'||offer.allowPartial===true&&t?.mode!=='barter')return deny('TERMS');if(!t||t.visibility==='network'&&!grant(s))return deny('TERMS');
  return atomic(()=>{if(read('offers',s,offer.id))return deny('OFFER_EXISTS');const single=['sale','donation'].includes(t.mode);if(single&&Array.isArray(offer.wanted)&&offer.wanted.length)return deny('UNEXPECTED_COUNTERPART');
   const lot=validateBookLot({items:offer.items,wanted:offer.wanted??[],catalogue:catalogue(s,offer.yearId),schoolId:s,yearId:offer.yearId,allowEmptyWanted:single});if(!lot)return deny('CATALOGUE_OR_CONDITION');
   if(t.visibility==='network'&&[...lot.items.map(x=>x.catalogueId),...lot.wanted].some(k=>!eq(s,offer.yearId,k)))return deny('EQUIVALENCE_REQUIRED');
   const x={...lot,...t,...(offer.allowPartial===true?{allowPartial:true}:{}),id:offer.id,yearId:offer.yearId,ownerId:actorId,state:'published',version:0,reservation:null};db.prepare('INSERT INTO offers VALUES(?,?,?)').run(s,x.id,JSON.stringify(x));return {status:'committed',offer:offerView(x,s),alertsQueued:notifyOffer(s,x)}});
 },
 browse({schoolId:s,actorId,yearId,grade,subject,edition,condition,ownOfferId,mode,network=false,maxPriceXaf,pageSize,cursor}={}){
  if(!parent(s,actorId)||!id(yearId)||mode!==undefined&&!bookModes.includes(mode)||typeof network!=='boolean'||maxPriceXaf!==undefined&&(!Number.isSafeInteger(maxPriceXaf)||maxPriceXaf<0))return deny('SCOPE');
  const own=ownOfferId?read('offers',s,ownOfferId):null;if(ownOfferId&&(!own||own.ownerId!==actorId||own.yearId!==yearId||own.state!=='published'||!recheck(s,own)))return deny('OFFER_SCOPE');
  const matches=(t,x)=>x.yearId===yearId&&x.state==='published'&&x.ownerId!==actorId&&parent(t,x.ownerId)&&recheck(t,x)&&visible(s,t,x)&&(!mode||terms(x).mode===mode)&&(maxPriceXaf===undefined||terms(x).priceXaf<=maxPriceXaf)&&(!own||eligiblePair(s,own,t,x))&&x.items.some(i=>(!grade||i.grade===grade)&&(!subject||i.subject===subject)&&(!edition||i.edition===edition)&&(!condition||i.condition===condition));
  if(pageSize===undefined&&cursor===undefined)return {status:'available',offers:schools(s,network).flatMap(t=>rows('offers',t).filter(x=>matches(t,x)).map(x=>offerView(x,t)))};
  if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>50||cursor!==undefined&&(!cursor||typeof cursor!=='object'||!id(cursor.schoolId)||!id(cursor.offerId)))return deny('PAGE');
  // Cursor is an ordering key, not an authorization token. Revalidate every row.
  const schoolList=schools(s,network).sort();if(cursor&&!schoolList.includes(cursor.schoolId))return deny('PAGE_SCOPE');
  const output=[];for(const t of schoolList){if(cursor&&t<cursor.schoolId)continue;let after=cursor&&t===cursor.schoolId?cursor.offerId:'';
   for(;;){const batch=db.prepare("SELECT id,body FROM offers WHERE school=? AND id>? ORDER BY id LIMIT 100").all(t,after);if(!batch.length)break;
    for(const row of batch){after=row.id;const x=JSON.parse(row.body);if(matches(t,x)){output.push(offerView(x,t));if(output.length>pageSize){const last=output[pageSize-1];return {status:'available',offers:output.slice(0,pageSize),nextCursor:{schoolId:last.schoolId,offerId:last.id}}}}}
    if(batch.length<100)break;
   }
  }return {status:'available',offers:output,nextCursor:null};
 },
 withdraw({schoolId:s,actorId,offerId,expectedVersion}={}){if(!parent(s,actorId)||!id(offerId))return deny('SCOPE');return atomic(()=>{const x=read('offers',s,offerId);if(!x||x.ownerId!==actorId||x.state!=='published'||x.version!==expectedVersion)return deny('OFFER_SCOPE');x.state='withdrawn';x.version++;save('offers',s,x);return {status:'committed',offer:offerView(x,s)}})},
 propose({schoolId:s,actorId,exchangeId,ownOfferId,otherOfferId,targetSchoolId=s,compensationXaf=0,payer=null,partial}={}){
  if(!parent(s,actorId)||![exchangeId,otherOfferId,targetSchoolId].every(id)||ownOfferId!=null&&!id(ownOfferId)||s===targetSchoolId&&ownOfferId===otherOfferId||!peers(s,targetSchoolId))return deny('SCOPE');
  const t=targetSchoolId;
  return atomic(()=>{const prior=read('exchanges',s,exchangeId);if(prior){const agreement=prior.agreement??bookAgreement({mode:'barter'}),single=['sale','donation'].includes(agreement.mode),ids=single?[otherOfferId]:[ownOfferId,otherOfferId],scopes=single?[t]:[s,t];const expected=bookAgreement({mode:agreement.mode,priceXaf:agreement.mode==='sale'?agreement.amountXaf:0,compensationXaf,payer});return prior.proposer===actorId&&(prior.proposerSchool??s)===s&&(prior.recipientSchool??s)===t&&parent(t,prior.recipient)&&(!single||!ownOfferId)&&JSON.stringify(prior.offerIds)===JSON.stringify(ids)&&JSON.stringify(prior.offerSchools??[s,s])===JSON.stringify(scopes)&&expected&&JSON.stringify(expected)===JSON.stringify(agreement)&&JSON.stringify(prior.partial??null)===JSON.stringify(partial===undefined?null:{own:Array.isArray(partial?.own)?[...partial.own].sort():null,other:Array.isArray(partial?.other)?[...partial.other].sort():null})?{status:'committed',exchange:exchangeView(prior,s),replayed:true}:deny('EXCHANGE_COLLISION')}
   const a=ownOfferId?read('offers',s,ownOfferId):null,b=read('offers',t,otherOfferId);if(!b||b.ownerId===actorId||!parent(t,b.ownerId)||b.state!=='published'||!recheck(t,b)||!visible(s,t,b))return deny('MATCH');
   const mode=terms(b).mode,single=['sale','donation'].includes(mode);
   const selection=partial===undefined?null:partialEligible(s,a,t,b,partial);if(partial!==undefined&&(!selection||single))return deny('PARTIAL_MATCH');
   if(single?!!ownOfferId:!a||a.ownerId!==actorId||!(selection||eligiblePair(s,a,t,b))||terms(a).mode!==mode)return deny('MATCH');
   const agreement=bookAgreement({mode,priceXaf:terms(b).priceXaf,compensationXaf,payer});if(!agreement)return deny('TERMS');
   const offerIds=single?[b.id]:[a.id,b.id],offerSchools=single?[t]:[s,t],offerVersions=single?[b.version]:[a.version,b.version];
   const x={id:exchangeId,offerIds,offerSchools,offerVersions,proposer:actorId,proposerSchool:s,recipient:b.ownerId,recipientSchool:t,agreement,...(selection?{partial:selection,partialBooks:{own:a.items.filter(i=>selection.own.includes(i.catalogueId)),other:b.items.filter(i=>selection.other.includes(i.catalogueId))}}:{}),state:'proposed',version:0,confirmed:[],cancelled:[]};db.prepare('INSERT INTO exchanges VALUES(?,?,?)').run(s,x.id,JSON.stringify(x));notice(t,s+':'+x.id,b.ownerId,'book_exchange_proposed');return {status:'committed',exchange:exchangeView(x,s)}});
 },
 transition({schoolId:s,actorId,exchangeId,exchangeSchoolId=s,event}={}){
  if(!parent(s,actorId)||!id(exchangeId)||!id(exchangeSchoolId)||!peers(s,exchangeSchoolId)||!id(event?.id)||!Number.isSafeInteger(event.expectedVersion)||!['accept','decline','withdraw','confirm_handover','cancel'].includes(event.action))return deny('SCOPE');
  const k=exchangeSchoolId;
  return atomic(()=>{const x=read('exchanges',k,exchangeId);if(!x)return deny('EXCHANGE_SCOPE');const ps=x.proposerSchool??k,rs=x.recipientSchool??k,isProposer=x.proposer===actorId&&ps===s,isRecipient=x.recipient===actorId&&rs===s;if(!isProposer&&!isRecipient||!peers(ps,rs))return deny('EXCHANGE_SCOPE');
   const agreement=x.agreement??bookAgreement({mode:'barter'}),monetary=agreement.amountXaf>0;
   const d=hash([actorId,s,exchangeId,event.action,event.expectedVersion,event.paymentDeclared===true,event.agreementAmountXaf??null,event.agreementPayer??null,...(event.partialConsent!==undefined?[event.partialConsent]:[])]),old=replay(k,event.id,d,!x.agreement&&s===k&&!event.paymentDeclared&&event.agreementAmountXaf==null&&event.agreementPayer==null?hash([actorId,exchangeId,event.action,event.expectedVersion]):null);if(old)return old;if(x.version!==event.expectedVersion)return deny('VERSION');if(openDispute(k,x))return deny('DISPUTE_PENDING');
   const ss=x.offerSchools??[k,k],os=x.offerIds.map((v,i)=>read('offers',ss[i],v));if(os.some(o=>!o))return deny('OFFER_SCOPE');const other=isProposer?x.recipient:x.proposer,otherSchool=isProposer?rs:ps;
   if(event.action==='accept'){if(x.state!=='proposed'||!isRecipient||!parent(ps,x.proposer)||!parent(rs,x.recipient)||monetary&&(event.agreementAmountXaf!==agreement.amountXaf||event.agreementPayer!==agreement.payer)||os.some((v,i)=>v.state!=='published'||v.version!==x.offerVersions[i]||!recheck(ss[i],v))||os.length===2&&!(x.partial?partialEligible(ss[0],os[0],ss[1],os[1],x.partial)&&JSON.stringify(event.partialConsent)===JSON.stringify(x.partial):eligiblePair(ss[0],os[0],ss[1],os[1]))||os.length===1&&!visible(ps,rs,os[0]))return deny('UNAVAILABLE');
    for(let i=0;i<os.length;i++){const o=os[i];o.state='reserved';o.reservation=reservation(k,x);o.version++;save('offers',ss[i],o)}x.state='accepted'}
   else if(['decline','withdraw'].includes(event.action)){if(x.state!=='proposed'||!(event.action==='decline'?isRecipient:isProposer))return deny('TRANSITION');x.state=event.action==='decline'?'declined':'withdrawn'}
   else {if(x.state!=='accepted'||os.some(o=>o.state!=='reserved'||!(o.reservation===reservation(k,x)||!x.offerSchools&&o.reservation===x.id)))return deny('TRANSITION');
    if(event.action==='confirm_handover'){if(x.confirmed.includes(actorId)||x.cancelled.length||monetary&&event.paymentDeclared!==true)return deny('HANDOVER_OR_PAYMENT_DECLARATION');x.confirmed.push(actorId);if(x.confirmed.length===2){x.state='completed';for(let i=0;i<os.length;i++){const o=os[i];o.state='exchanged';if(x.partial){const transferred=i===0?x.partial.own:x.partial.other;o.partialDisposition={transferred:[...transferred],remaining:o.items.filter(v=>!transferred.includes(v.catalogueId)).map(v=>v.catalogueId),relistRequired:true}}o.version++;save('offers',ss[i],o)}}}
    else {if(x.confirmed.length||x.cancelled.includes(actorId))return deny('HANDOVER_OR_CANCEL');x.cancelled.push(actorId);if(x.cancelled.length===2){x.state='cancelled';for(let i=0;i<os.length;i++){const o=os[i];o.state='published';o.reservation=null;o.version++;save('offers',ss[i],o);notifyOffer(ss[i],o)}}}}
   x.version++;save('exchanges',k,x);notice(otherSchool,k+':'+event.id,other,'book_exchange_'+event.action);return record(k,event.id,d,{status:'committed',exchange:exchangeView(x,k)})});
 },
 subscribe({schoolId:s,actorId,watch}={}){
  if(!parent(s,actorId)||!id(watch?.id)||!id(watch.yearId)||!Array.isArray(watch.wanted)||!watch.wanted.length||watch.wanted.length>40||new Set(watch.wanted).size!==watch.wanted.length||watch.wanted.some(k=>!approved(s,watch.yearId,k))||!Array.isArray(watch.modes)||!watch.modes.length||watch.modes.some(m=>!bookModes.includes(m))||new Set(watch.modes).size!==watch.modes.length||typeof watch.network!=='boolean'||watch.network&&(!grant(s)||watch.wanted.some(k=>!eq(s,watch.yearId,k)))||watch.maxPriceXaf!=null&&(!Number.isSafeInteger(watch.maxPriceXaf)||watch.maxPriceXaf<0))return deny('WATCH');
  return atomic(()=>{if(read('watches',s,watch.id))return deny('WATCH_EXISTS');const w={id:watch.id,actorId,yearId:watch.yearId,wanted:[...watch.wanted],modes:[...watch.modes],network:watch.network,maxPriceXaf:watch.maxPriceXaf??null,active:true};db.prepare('INSERT INTO watches VALUES(?,?,?)').run(s,w.id,JSON.stringify(w));let queued=0;for(const t of schools(s,w.network))for(const x of rows('offers',t))queued+=matchNotice(s,w,t,x);return {status:'committed',watchId:w.id,alertsQueued:queued,deliveryConfirmed:false}});
 },
 unsubscribe({schoolId:s,actorId,watchId}={}){if(!parent(s,actorId)||!id(watchId))return deny('SCOPE');return atomic(()=>{const w=read('watches',s,watchId);if(!w||w.actorId!==actorId)return deny('WATCH_SCOPE');w.active=false;save('watches',s,w);db.prepare("DELETE FROM notices WHERE school=? AND recipient=? AND json_extract(body,'$.watchId')=?").run(s,actorId,watchId);return {status:'committed',watchId,active:false}})},
 // Trusted scheduler only: revalidate the exact stored notice against current business sources.
 noticeEligible({schoolId:s,actorId,eventId}={}){
  if(!parent(s,actorId)||typeof eventId!=='string'||eventId.length>240)return false;
  const row=db.prepare('SELECT body FROM notices WHERE school=? AND event=? AND recipient=?').get(s,eventId,actorId);if(!row)return false;const n=JSON.parse(row.body);
  if(n.template==='book_exchange_match'){const w=read('watches',s,n.watchId),o=read('offers',n.offerSchoolId,n.offerId);return !!w&&!!o&&w.actorId===actorId&&eventId==='match:'+n.offerSchoolId+':'+o.id+':'+w.id&&matchWatch(s,w,n.offerSchoolId,o)}
  const [k,e,...tail]=eventId.split(':');if(tail.length||!id(k)||!id(e)||!peers(s,k))return false;
  const ex=n.template==='book_exchange_proposed'?e:read('events',k,e)?.exchange?.id;if(!id(ex))return false;
  const x=read('exchanges',k,ex);if(!participant(s,actorId,k,x))return false;const other=otherParticipant(s,actorId,k,x);
  return parent(other.school,other.id)&&(n.template!=='book_exchange_proposed'||x.state==='proposed');
 },
 alerts({schoolId:s,actorId}={}){if(!parent(s,actorId))return deny('SCOPE');return {status:'available',alerts:db.prepare('SELECT body FROM notices WHERE school=? AND recipient=? ORDER BY event LIMIT 500').all(s,actorId).map(x=>JSON.parse(x.body)).filter(n=>{if(!n.watchId)return true;const w=read('watches',s,n.watchId),o=read('offers',n.offerSchoolId,n.offerId);return !!w&&!!o&&matchWatch(s,w,n.offerSchoolId,o)}).map(n=>({template:n.template,watchId:n.watchId??null,offerId:n.offerId??null,offerSchoolId:n.offerSchoolId??null,deliveryConfirmed:false}))}},
 mine({schoolId:s,actorId,section,pageSize,cursor}={}){
  if(!parent(s,actorId))return deny('SCOPE');
  const paged=section!==undefined||pageSize!==undefined||cursor!==undefined;
  if(paged&&(!['offers','exchanges','watches'].includes(section)||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>50||cursor!==undefined&&(!cursor||!id(cursor.schoolId)||!id(cursor.id)||!schools(s,section==='exchanges').includes(cursor.schoolId))))return deny('PAGE');
  const offers=()=>rows('offers',s).filter(x=>x.ownerId===actorId).map(x=>offerView(x,s));
  const exchanges=()=>schools(s,true).flatMap(t=>rows('exchanges',t).filter(x=>(x.proposer===actorId&&(x.proposerSchool??t)===s||x.recipient===actorId&&(x.recipientSchool??t)===s)&&peers(x.proposerSchool??t,x.recipientSchool??t)).map(x=>({...exchangeView(x,t),role:x.proposer===actorId?'proposer':'recipient',myConfirmed:x.confirmed.includes(actorId),myCancelled:x.cancelled.includes(actorId)})));
  const watches=()=>rows('watches',s).filter(x=>x.actorId===actorId&&x.active).map(({id,yearId,wanted,modes,network,maxPriceXaf})=>({id,yearId,wanted,modes,network,maxPriceXaf}));
  if(!paged)return {status:'available',offers:offers(),exchanges:exchanges(),watches:watches()};
  const loc=x=>x.exchangeSchoolId??x.schoolId??s;
  const all=({offers,exchanges,watches})[section]().sort((a,b)=>(loc(a)+a.id).localeCompare(loc(b)+b.id)).filter(x=>!cursor||loc(x)+x.id>cursor.schoolId+cursor.id);
  const page=all.slice(0,pageSize),last=page.at(-1);
  return {status:'available',[section]:page,nextCursor:all.length>pageSize?{schoolId:loc(last),id:last.id}:null};
 },

 // Internal persistence bridge, never an HTTP action.
 exportRecords(){return Object.keys(tables).flatMap(kind=>db.prepare('SELECT * FROM '+kind).all().map(row=>({kind,...row})))},
 close(){db.close()}
 };
}
