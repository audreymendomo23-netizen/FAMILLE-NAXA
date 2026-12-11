import {openBookExchangeLab} from './book-exchange-lab.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const schema='campus_books_candidate.';
const scope=(db,s)=>db.query("SELECT set_config('campus.books.schools',$1,true)",[s.join(',')]);
// Runs within the notice worker's restricted runtime transaction, after school authorization.
// Read only the current mutually authorized network; reuse existing domain checks rather than
// duplicating eligibility rules. No transport, no data returned to the caller.
export function createBookNoticeAuthorization({clock=Date.now}={}){
 return async({db,schoolId:s,eventId,recipientId:u}={})=>{
  if(!id(s)||!id(u)||typeof eventId!=='string'||eventId.length>240)return false;
  let lab=null;
  try{
   await scope(db,[s]);const home=(await db.query('SELECT * FROM '+schema+'schools WHERE school_id=$1',[s])).rows[0];if(!home)return false;
   const candidates=[...new Set([s,...(home.network_enabled?home.peers:[])])].sort();if(candidates.length>51||!candidates.every(id))return false;
   await scope(db,candidates);
   const schools=(await db.query('SELECT * FROM '+schema+'schools WHERE school_id=ANY($1::uuid[])',[candidates])).rows.filter(x=>x.school_id===s||home.network_enabled&&x.network_enabled&&x.network_id===home.network_id&&x.peers.includes(s));
   const allowed=schools.map(x=>x.school_id).sort();await scope(db,allowed);
   for(const k of allowed)await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['campus-books:'+k]);
   const parents=(await db.query('SELECT school_id,actor_id,child_ref,floor(extract(epoch from expires_at)*1000)::text AS expires_ms FROM '+schema+'parent_grants WHERE school_id=ANY($1::uuid[]) AND active AND adult_verified AND expires_at>clock_timestamp() LIMIT 20001',[allowed])).rows;
   const books=(await db.query('SELECT c.* FROM '+schema+'catalogue c JOIN '+schema+'years y USING(school_id,year_id) WHERE c.school_id=ANY($1::uuid[]) AND c.approved AND y.approved LIMIT 25001',[allowed])).rows;
   const select='SELECT school_id,kind,record_id,recipient,digest,body FROM '+schema+'ledger WHERE ';
   const records=(await db.query(select+"school_id=$1 AND kind='notices' AND record_id=$2 AND recipient=$3",[s,eventId,u])).rows;
   if(records.length!==1)return false;
   const n=JSON.parse(records[0].body);
   const exact=async(k,kind,ref)=>{if(!allowed.includes(k)||!id(ref))return null;const row=(await db.query(select+'school_id=$1 AND kind=$2 AND record_id=$3',[k,kind,ref])).rows[0];if(!row)return null;records.push(row);return JSON.parse(row.body)};
   if(n.template==='book_exchange_match'){await exact(s,'watches',n.watchId);await exact(n.offerSchoolId,'offers',n.offerId)}
   else{const [k,e,...tail]=eventId.split(':');if(tail.length||!id(k)||!id(e))return false;const ex=n.template==='book_exchange_proposed'?e:(await exact(k,'events',e))?.exchange?.id;await exact(k,'exchanges',ex)}
   if(parents.length>20000||books.length>25000||records.length>50000)throw Error('NOTICE_SCOPE_CAPACITY');
   const initialRecords=records.map(x=>({school:x.school_id,kind:x.kind,...(x.kind==='notices'?{event:x.record_id,recipient:x.recipient}:{id:x.record_id}),...(x.kind==='events'?{digest:x.digest}:{}),body:x.body}));
   const resolveParent=(school,actor)=>{const p=parents.find(x=>x.school_id===school&&x.actor_id===actor),expiresAt=Number(p?.expires_ms);if(!p||!Number.isSafeInteger(expiresAt)||expiresAt<=clock())return null;return {verified:true,actorId:actor,role:'parent',child:{id:p.child_ref,schoolId:school},context:{level:2,appId:'campus237',status:'active',expiresAt,grants:[{childId:p.child_ref,schoolId:school,active:true,permissions:['book_exchange']}]}}};
   const resolveNetwork=school=>{const x=schools.find(v=>v.school_id===school);return x?.network_enabled&&id(x.network_id)?{verified:true,enabled:true,schoolId:school,networkId:x.network_id,schoolIds:x.peers.filter(k=>allowed.includes(k))}:null};
   const resolveCatalogue=(school,year)=>books.filter(b=>b.school_id===school&&b.year_id===year).map(b=>({id:b.id,schoolId:school,yearId:year,title:b.title,grade:b.grade,subject:b.subject,edition:b.edition,isbn:b.isbn,author:b.author,publisher:b.publisher,approved:b.approved,exchangeKey:b.exchange_key,equivalenceApproved:b.equivalence_approved}));
   lab=openBookExchangeLab({filename:':memory:',initialRecords,resolveParent,resolveNetwork,resolveCatalogue,clock});
   return lab.noticeEligible({schoolId:s,actorId:u,eventId});
  }finally{lab?.close();await scope(db,[s])}
 };
}
