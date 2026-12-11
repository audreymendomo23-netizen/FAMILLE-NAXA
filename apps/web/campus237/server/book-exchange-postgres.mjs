import {createHash} from 'node:crypto';
import {loadBookDependencies,targetedBookActions} from './book-exchange-dependencies.mjs';
import {openBookExchangeLab} from './book-exchange-lab.mjs';
import {verifySupabaseClaims} from '../../../../packages/core-web/src/operations/duo-postgres-http.mjs';
import {resolveIdentity} from '../../../../packages/core-web/src/operations/duo-identity-postgres.mjs';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const schema='campus_books_candidate.',actions=['appealExchangeReport','meeting','planMeeting','offerModeration','reportOffer','appealOffer','catalogue','browse','mine','publish','propose','transition','withdraw','subscribe','unsubscribe','alerts','sendMessage','conversation','reportExchange','stagePhoto','photosForOffer','photoContent','removePhoto'];
const moderationActions=['exchangeAppealQueue','reviewExchangeAppeal','offerReviewQueue','reviewOfferReport','reviewOfferAppeal','networkHoldQueue','reviewNetworkHold','moderationQueue','reviewExchangeReport','reviewPhoto','moderationPhotoContent'];
const deny=reason=>({status:'rejected',reason});
const setScope=(db,schools)=>db.query("SELECT set_config('campus.books.schools',$1,true)",[schools.join(',')]);
const key=x=>JSON.stringify([x.school,x.kind,x.id??x.event,x.recipient??'']);
const toDb=x=>[x.school,x.kind,x.id??x.event,x.recipient??'',x.digest??'',x.body];
const fromDb=x=>({school:x.school_id,kind:x.kind,...(x.kind==='notices'?{event:x.record_id,recipient:x.recipient}:{id:x.record_id}),...(x.kind==='events'?{digest:x.digest}:{}),body:x.body});
// Real verified Supabase claims and family identity in the SAME transaction as ledger operations.
// Credential provider is a trusted server cookie/session resolver, not a browser payload.
export function createBookParentAuthorizer({authClient,issuer,readCredential,allowNative=false,moderator=false,clock=Date.now}={}){
 if(typeof readCredential!=='function')throw Error('CREDENTIAL_PROVIDER');
 return async(db,req)=>{
  // Native transport is opt-in at the host. The bearer and selected scope are
  // verified by the SAME family identity resolver as the browser session.
  const native=req?.headers?.get('x-campus-native')==='1';
  const c=native?(()=>{if(!allowNative)return null;const h=req.headers.get('authorization')??'',m=/^Bearer ([A-Za-z0-9._-]{20,8192})$/.exec(h);if(!m)return null;return {token:m[1],organizationId:req.headers.get('x-campus-organization'),siteId:req.headers.get('x-campus-site'),actorId:req.headers.get('x-campus-actor'),deviceId:req.headers.get('x-campus-device')}})():await readCredential(req,'campus237');if(!c||!id(c.organizationId)||!id(c.siteId))return null;
  const claims=await verifySupabaseClaims({client:authClient,token:c.token,issuer,now:clock()});if(!claims)return null;
  const scope={appId:'campus237',organizationId:c.organizationId,siteId:c.siteId,action:moderator?'campus.books.moderate':'campus.books.access'};
  const session=await resolveIdentity(db,claims,scope,clock());if(!session||!session.roles.includes(moderator?'director':'parent')||native&&(c.actorId!==session.userId||c.deviceId!==session.deviceId))return null;
  return {appId:'campus237',role:moderator?'moderator':'parent',verified:true,actorId:session.userId,schoolId:c.siteId,organizationId:c.organizationId,deviceId:session.deviceId,expiresAt:session.expiresAt};
 };
}
// Bounded first industrial candidate: PostgreSQL is authoritative; the already-qualified domain
// engine runs over a scoped in-memory transaction snapshot. No persistent SQLite or dual write.
// All writers must use this adapter. Replace snapshots with indexed storage before large-scale rollout.
export function createBookExchangePostgres({pool,authorize,authorizeModerator,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||typeof authorize!=='function')throw Error('BOOKS_CONFIGURATION');
 const valid=(a,moderate=false)=>a?.appId==='campus237'&&a.role===(moderate?'moderator':'parent')&&a.verified===true&&[a.actorId,a.schoolId,a.organizationId,a.deviceId].every(id)&&Number.isSafeInteger(a.expiresAt)&&a.expiresAt>clock();
 const run=async(req,action,args,expected=null)=>{
  const moderate=moderationActions.includes(action);if(!actions.includes(action)&&!moderate||moderate&&typeof authorizeModerator!=='function')return deny('ACTION');
  for(let attempt=0;attempt<3;attempt++){
   const db=await pool.connect();let begun=false,lab=null,released=false;
   try{
    await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');begun=true;
    const a=await (moderate?authorizeModerator:authorize)(db,req);if(!valid(a,moderate)||expected&&['actorId','schoolId','deviceId'].some(k=>a[k]!==expected[k])){await db.query('ROLLBACK');begun=false;return deny('SESSION')}
    await db.query('SET LOCAL ROLE campus_books_runtime');
    await setScope(db,[a.schoolId]);
    const home=(await db.query('SELECT * FROM '+schema+'schools WHERE school_id=$1',[a.schoolId])).rows[0];if(!home||home.organization_id!==a.organizationId){await db.query('ROLLBACK');begun=false;return deny('SCHOOL_SCOPE')}
    const candidates=[...new Set([a.schoolId,...(home.network_enabled?home.peers:[])])].sort();if(candidates.length>51||!candidates.every(id))throw Error('NETWORK_SCOPE');
    await setScope(db,candidates);
    const schoolRows=(await db.query('SELECT * FROM '+schema+'schools WHERE school_id=ANY($1::uuid[])',[candidates])).rows.filter(s=>s.school_id===a.schoolId||home.network_enabled&&s.network_enabled&&s.network_id===home.network_id&&s.peers.includes(a.schoolId));
    const allowed=schoolRows.map(s=>s.school_id).sort();await setScope(db,allowed);
    // Indexed reads have a consistent SERIALIZABLE snapshot and do not mutate records.
    // Only the legacy/mutation path requires the school locks.
    const paged=action==='browse'&&(args.pageSize!==undefined||args.cursor!==undefined);
    const catalogueOnly=action==='catalogue';
    if(!paged&&!catalogueOnly)for(const s of allowed)await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['campus-books:'+s]);
    if(paged&&(!Number.isSafeInteger(args.pageSize)||args.pageSize<1||args.pageSize>50||args.cursor!==undefined&&(!args.cursor||typeof args.cursor!=='object'||!id(args.cursor.schoolId)||!id(args.cursor.offerId)))){await db.query('ROLLBACK');begun=false;return deny('PAGE')}
    const readSchools=catalogueOnly?[a.schoolId]:paged&&args.network!==true?[a.schoolId]:allowed;
    if(paged&&args.cursor&&!readSchools.includes(args.cursor.schoolId)){await db.query('ROLLBACK');begun=false;return deny('PAGE_SCOPE')}
    if(paged&&!id(args.yearId)){await db.query('ROLLBACK');begun=false;return deny('SCOPE')}
    const parents=(await db.query('SELECT school_id,actor_id,child_ref,active,adult_verified, floor(extract(epoch from expires_at)*1000)::text AS expires_ms FROM '+schema+'parent_grants WHERE school_id=ANY($1::uuid[]) AND active AND adult_verified AND expires_at>clock_timestamp() LIMIT 20001',[readSchools])).rows;if(parents.length>20000)throw Error('PARENT_PAGE_REQUIRED');
    const grant=parents.find(p=>p.school_id===a.schoolId&&p.actor_id===a.actorId);if(!moderate&&!grant){await db.query('ROLLBACK');begun=false;return deny('PARENT_GRANT')}
    const years=(await db.query('SELECT school_id,year_id,label,approved FROM '+schema+'years WHERE school_id=ANY($1::uuid[]) AND approved LIMIT 1501',[readSchools])).rows;if(years.length>1500)throw Error('YEAR_LIMIT');
    const books=(await db.query('SELECT c.* FROM '+schema+'catalogue c JOIN '+schema+'years y USING(school_id,year_id) WHERE c.school_id=ANY($1::uuid[]) AND c.approved AND y.approved'+(paged?' AND c.year_id=$2':'')+' LIMIT 25001',paged?[readSchools,args.yearId]:[readSchools])).rows;if(books.length>25000)throw Error('CATALOGUE_PAGE_REQUIRED');
    const prior=catalogueOnly||paged?[]:targetedBookActions.has(action)?(await loadBookDependencies(db,{action,args,schoolId:a.schoolId,actorId:a.actorId,allowed})).map(fromDb):(await db.query('SELECT school_id,kind,record_id,recipient,digest,body FROM '+schema+'ledger WHERE school_id=ANY($1::uuid[]) LIMIT 50001',[allowed])).rows.map(fromDb);if(prior.length>50000)throw Error('LEDGER_PAGE_REQUIRED');
    const resolveParent=(s,u)=>{const p=parents.find(x=>x.school_id===s&&x.actor_id===u),expiresAt=Number(p?.expires_ms);if(!p||!Number.isSafeInteger(expiresAt)||expiresAt<=clock())return null;return {verified:true,actorId:u,role:'parent',child:{id:p.child_ref,schoolId:s},context:{level:2,appId:'campus237',status:'active',expiresAt,subscriptionActive:false,grants:[{childId:p.child_ref,schoolId:s,active:true,permissions:['book_exchange']}]}}};
    const resolveNetwork=s=>{const x=schoolRows.find(v=>v.school_id===s);return x?.network_enabled&&id(x.network_id)?{verified:true,enabled:true,schoolId:s,networkId:x.network_id,schoolIds:x.peers.filter(k=>allowed.includes(k))}:null};
    const resolveYears=s=>years.filter(y=>y.school_id===s).map(y=>({schoolId:s,id:y.year_id,label:y.label,approved:y.approved}));
    const resolveCatalogue=(s,y)=>books.filter(b=>b.school_id===s&&b.year_id===y).map(b=>({id:b.id,schoolId:s,yearId:y,title:b.title,grade:b.grade,subject:b.subject,edition:b.edition,isbn:b.isbn,author:b.author,publisher:b.publisher,approved:b.approved,exchangeKey:b.exchange_key,equivalenceApproved:b.equivalence_approved}));
    const openRecords=initialRecords=>openBookExchangeLab({filename:':memory:',initialRecords,rowLimit:['subscribe','publish','transition','reviewOfferAppeal'].includes(action)?5000:500,hdPhotos:true,resolveParent,resolveNetwork,resolveYears,resolveCatalogue,clock});
    const envelope=result=>({...result,draftScope:createHash('sha256').update(JSON.stringify([a.appId,a.organizationId,a.schoolId,a.actorId,a.deviceId,a.role])).digest('hex'),sessionExpiresAt:Math.min(a.expiresAt,moderate?a.expiresAt:Number(grant.expires_ms))});
    if(catalogueOnly||paged){
      let result;
      if(catalogueOnly){lab=openRecords([]);result=lab.catalogue({...args,schoolId:a.schoolId,actorId:a.actorId})}
      else{
        // The SQL query only narrows candidates. The same qualified domain engine still
        // decides visibility, edition compatibility, reciprocal match and ownership.
        const own=args.ownOfferId?(await db.query("SELECT school_id,kind,record_id,recipient,digest,body FROM "+schema+"ledger WHERE school_id=$1 AND kind='offers' AND record_id=$2",[a.schoolId,args.ownOfferId])).rows.map(fromDb):[];
        const checkLab=openRecords(own);
        try{result=checkLab.browse({...args,schoolId:a.schoolId,actorId:a.actorId})}finally{checkLab.close()}
        if(result.status!=='rejected'){
          const output=[];let afterSchool=args.cursor?.schoolId??readSchools[0],afterId=args.cursor?.offerId??'',scanned=0,exhausted=false;
          while(output.length<=args.pageSize&&!exhausted){
            const raw=(await db.query("SELECT school_id,kind,record_id,recipient,digest,body FROM "+schema+"ledger WHERE school_id=ANY($1::uuid[]) AND kind='offers' AND body::jsonb->>'state'='published' AND body::jsonb->>'yearId'=$2 AND (school_id,record_id COLLATE \"C\")>($3::uuid,$4::text COLLATE \"C\") ORDER BY school_id,record_id COLLATE \"C\" LIMIT 100",[readSchools,args.yearId,afterSchool,afterId])).rows;
            if(!raw.length)break;
            scanned+=raw.length;if(scanned>5000)throw Error('SEARCH_SCAN_LIMIT');
            const last=raw.at(-1);afterSchool=last.school_id;afterId=last.record_id;exhausted=raw.length<100;
            const records=[...new Map([...own,...raw.map(fromDb)].map(x=>[key(x),x])).values()];
            const batch=openRecords(records);let page;
            try{page=batch.browse({...args,pageSize:undefined,cursor:undefined,schoolId:a.schoolId,actorId:a.actorId})}finally{batch.close()}
            if(page.status!=='available'){result=page;break}
            output.push(...page.offers.filter(o=>raw.some(x=>x.school_id===o.schoolId&&x.record_id===o.id)));
            output.sort((x,y)=>(x.schoolId+x.id).localeCompare(y.schoolId+y.id));
          }
          if(result.status!=='rejected'){const selected=output.slice(0,args.pageSize),last=selected.at(-1);result={status:'available',offers:selected,nextCursor:output.length>args.pageSize?{schoolId:last.schoolId,offerId:last.id}:null}}
        }
      }
      if(result.status==='rejected'){await db.query('ROLLBACK');begun=false;return result}
      if(!valid(a,moderate)||Number(grant.expires_ms)<=clock())throw Error('SESSION_EXPIRED');
      await db.query('COMMIT');begun=false;return envelope(result);
    }
    lab=openRecords(prior);
    const result=lab[action]({...args,schoolId:a.schoolId,actorId:a.actorId,...(moderate?{actor:{id:a.actorId,schoolId:a.schoolId,verified:true,role:'moderator'}}:{})});
    if(result.status==='rejected'){await db.query('ROLLBACK');begun=false;return result}
    if(!valid(a,moderate)||!moderate&&Number(grant.expires_ms)<=clock())throw Error('SESSION_EXPIRED');
    const old=new Map(prior.map(x=>[key(x),x])),records=lab.exportRecords();
    // Detach new image bytes in the same transaction. Do not load binary data into ordinary ledger snapshots.
    for(const row of records.filter(x=>x.kind==='photos')){
      const p=JSON.parse(row.body),previous=old.get(key(row)),before=previous&&JSON.parse(previous.body);
      if(p.base64&&(!before||before.base64!==p.base64)){
        const bytes=Buffer.from(p.base64,'base64');if(createHash('sha256').update(bytes).digest('hex')!==p.sha256)throw Error('PHOTO_DIGEST');
        await db.query('INSERT INTO '+schema+'photo_bytes(school_id,photo_id,sha256,bytes) VALUES($1,$2,$3,$4)',[row.school,p.id,p.sha256,bytes]);delete p.base64;p.hasBlob=true;row.body=JSON.stringify(p);
      }
      if(before?.hasBlob&&!p.hasBlob)await db.query('DELETE FROM '+schema+'photo_bytes WHERE school_id=$1 AND photo_id=$2',[row.school,p.id]);
    }
    const next=new Map(records.map(x=>[key(x),x]));
    if(['photoContent','moderationPhotoContent'].includes(action)&&result.photo?.hasBlob){
      const school=moderate?a.schoolId:(args.offerSchoolId??a.schoolId);
      const b=(await db.query('SELECT sha256,bytes FROM '+schema+'photo_bytes WHERE school_id=$1 AND photo_id=$2',[school,result.photo.id])).rows[0];
      const metadata=next.get(key({school,kind:'photos',id:result.photo.id}));
      if(!b||!metadata||b.sha256!==JSON.parse(metadata.body).sha256||createHash('sha256').update(b.bytes).digest('hex')!==b.sha256)throw Error('PHOTO_INTEGRITY');
      result.photo.base64=b.bytes.toString('base64');
    }
    if(next.size>50000)throw Error('LEDGER_PAGE_REQUIRED');
    for(const [k,x] of old)if(!next.has(k)){if(x.kind!=='notices')throw Error('IMMUTABLE_RECORD');await db.query('DELETE FROM '+schema+'ledger WHERE school_id=$1 AND kind=$2 AND record_id=$3 AND recipient=$4',toDb(x).slice(0,4))}
    for(const [k,x] of next){if(!allowed.includes(x.school))throw Error('WRITE_SCOPE');const p=old.get(k);if(!p)await db.query('INSERT INTO '+schema+'ledger(school_id,kind,record_id,recipient,digest,body) VALUES($1,$2,$3,$4,$5,$6)',toDb(x));else if(p.body!==x.body||p.digest!==x.digest){if(['events','notices','messages'].includes(x.kind))throw Error('IMMUTABLE_RECORD');const q=await db.query('UPDATE '+schema+'ledger SET digest=$5,body=$6 WHERE school_id=$1 AND kind=$2 AND record_id=$3 AND recipient=$4',toDb(x));if(q.rowCount!==1)throw Error('STALE_RECORD')}}
    await db.query('COMMIT');begun=false;return {...result,draftScope:createHash('sha256').update(JSON.stringify([a.appId,a.organizationId,a.schoolId,a.actorId,a.deviceId,a.role])).digest('hex'),sessionExpiresAt:Math.min(a.expiresAt,moderate?a.expiresAt:Number(grant.expires_ms))};
   }catch(e){if(begun)try{await db.query('ROLLBACK')}catch{db.release(e);released=true}if(['40001','40P01'].includes(e.code)&&attempt<2)continue;throw e}
   finally{lab?.close();if(!released)db.release()}
  }
  return deny('RETRY_REQUIRED');
 };
 return {execute:run};
}
