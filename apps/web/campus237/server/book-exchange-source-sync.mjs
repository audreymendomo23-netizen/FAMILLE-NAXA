import {createHash} from 'node:crypto';
const id=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const ref=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const reject=reason=>({status:'rejected',reason}),schema='campus_books_candidate.';
const unique=(xs,key)=>new Set(xs.map(key)).size===xs.length;
// Trusted scheduled source adapter only. No browser route and no self-asserted parent grants.
// readApprovedSnapshot must read the approved school source; authorize must validate source provenance.
export function createBookSourceSync({pool,authorize,readApprovedSnapshot,clock=Date.now}={}){
 if(typeof pool?.connect!=='function'||typeof authorize!=='function'||typeof readApprovedSnapshot!=='function')throw Error('SOURCE_CONFIG');
 return {async sync({schoolId,sourceRef}={}){
  if(!id(schoolId)||!id(sourceRef))return reject('SOURCE_SCOPE');
  const db=await pool.connect();let broken=false;
  try{await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
   const auth=await authorize(db,{schoolId,sourceRef});if(auth?.verified!==true||auth.schoolId!==schoolId||auth.sourceRef!==sourceRef||!id(auth.organizationId)||!Number.isSafeInteger(auth.expiresAt)||auth.expiresAt<=clock()){await db.query('ROLLBACK');return reject('SOURCE_SCOPE')}
   const raw=await readApprovedSnapshot(db,{schoolId,sourceRef});const s=raw?.school,parents=raw?.parents,years=raw?.years,books=raw?.books,rev=raw?.revision;
   if(raw?.verified!==true||raw.sourceRef!==sourceRef||raw.complete!==true||!Number.isSafeInteger(rev)||rev<0||s?.schoolId!==schoolId||s.organizationId!==auth.organizationId||typeof s.networkEnabled!=='boolean'||s.networkEnabled&&!id(s.networkId)||!Array.isArray(s.peers)||s.peers.length>50||!s.peers.every(id)||s.peers.includes(schoolId)||!unique(s.peers,x=>x)||!Array.isArray(parents)||parents.length>10000||!Array.isArray(years)||years.length>30||!Array.isArray(books)||books.length>5000){await db.query('ROLLBACK');return reject('SOURCE_SNAPSHOT')}
   const scope=v=>v?.schoolId===schoolId;
   if(!unique(parents,x=>x?.actorId)||!parents.every(p=>scope(p)&&id(p.actorId)&&id(p.childRef)&&typeof p.active==='boolean'&&typeof p.adultVerified==='boolean'&&Number.isSafeInteger(p.expiresAt)&&p.expiresAt>0&&(!p.active||p.adultVerified&&p.expiresAt>clock()))||!unique(years,x=>x?.id)||!years.every(y=>scope(y)&&id(y.id)&&text(y.label,80)&&typeof y.approved==='boolean')||!unique(books,x=>x?.yearId+':'+x?.id)||!books.every(b=>scope(b)&&id(b.id)&&years.some(y=>y.id===b.yearId)&&text(b.title,200)&&[b.grade,b.subject,b.edition].every(ref)&&typeof b.approved==='boolean'&&typeof b.equivalenceApproved==='boolean'&&(!b.equivalenceApproved||id(b.exchangeKey))&&(b.isbn==null||text(b.isbn,32))&&[b.author,b.publisher].every(v=>v==null||text(v,160)&&!/[\u0000-\u001f\u007f]/.test(v)))){await db.query('ROLLBACK');return reject('SOURCE_CONTENT')}
   // Canonical projection: no arbitrary source metadata or student names are persisted.
   const normalized={school:{schoolId,organizationId:s.organizationId,networkEnabled:s.networkEnabled,networkId:s.networkEnabled?s.networkId:null,peers:s.networkEnabled?[...s.peers].sort():[]},parents:parents.map(({actorId,childRef,active,adultVerified,expiresAt})=>({actorId,childRef,active,adultVerified,expiresAt})).sort((a,b)=>a.actorId.localeCompare(b.actorId)),years:years.map(({id,label,approved})=>({id,label,approved})).sort((a,b)=>a.id.localeCompare(b.id)),books:books.map(({id,yearId,title,grade,subject,edition,isbn,author,publisher,exchangeKey,equivalenceApproved,approved})=>({id,yearId,title,grade,subject,edition,isbn:isbn??null,...(author!=null?{author}:{}),...(publisher!=null?{publisher}:{}),exchangeKey:equivalenceApproved?exchangeKey:null,equivalenceApproved,approved})).sort((a,b)=>(a.yearId+a.id).localeCompare(b.yearId+b.id))};
   const digest=createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
   await db.query('SET LOCAL ROLE campus_books_source');
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['campus-books:'+schoolId]);
   const prior=(await db.query('SELECT revision::text,digest,source_ref FROM '+schema+'source_revisions WHERE school_id=$1',[schoolId])).rows[0];
   if(prior&&Number(prior.revision)>=rev){await db.query('ROLLBACK');return Number(prior.revision)===rev&&prior.digest===digest&&prior.source_ref===sourceRef?{status:'committed',revision:rev,replayed:true}:reject('STALE_OR_COLLISION')}
   const n=normalized.school;
   const school=await db.query('INSERT INTO '+schema+'schools(school_id,organization_id,network_id,network_enabled,peers) VALUES($1,$2,$3,$4,$5) ON CONFLICT(school_id) DO UPDATE SET network_id=excluded.network_id,network_enabled=excluded.network_enabled,peers=excluded.peers WHERE schools.organization_id=excluded.organization_id',[schoolId,n.organizationId,n.networkId,n.networkEnabled,n.peers]);if(school.rowCount!==1)throw Error('ORG_CHANGE');
   // Missing entries in a verified complete snapshot are revoked, never deleted.
   await db.query('UPDATE '+schema+'parent_grants SET active=false WHERE school_id=$1',[schoolId]);
   await db.query('UPDATE '+schema+'catalogue SET approved=false WHERE school_id=$1',[schoolId]);
   await db.query('UPDATE '+schema+'years SET approved=false WHERE school_id=$1',[schoolId]);
   for(const p of normalized.parents)await db.query('INSERT INTO '+schema+'parent_grants VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(school_id,actor_id) DO UPDATE SET child_ref=excluded.child_ref,active=excluded.active,adult_verified=excluded.adult_verified,expires_at=excluded.expires_at',[schoolId,p.actorId,p.childRef,p.active,p.adultVerified,new Date(p.expiresAt)]);
   for(const y of normalized.years)await db.query('INSERT INTO '+schema+'years VALUES($1,$2,$3,$4) ON CONFLICT(school_id,year_id) DO UPDATE SET label=excluded.label,approved=excluded.approved',[schoolId,y.id,y.label,y.approved]);
   for(const b of normalized.books)await db.query('INSERT INTO '+schema+'catalogue(school_id,year_id,id,title,grade,subject,edition,isbn,exchange_key,equivalence_approved,approved,author,publisher) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT(school_id,year_id,id) DO UPDATE SET title=excluded.title,grade=excluded.grade,subject=excluded.subject,edition=excluded.edition,isbn=excluded.isbn,exchange_key=excluded.exchange_key,equivalence_approved=excluded.equivalence_approved,approved=excluded.approved,author=excluded.author,publisher=excluded.publisher',[schoolId,b.yearId,b.id,b.title,b.grade,b.subject,b.edition,b.isbn,b.exchangeKey,b.equivalenceApproved,b.approved,b.author??null,b.publisher??null]);
   if(auth.expiresAt<=clock())throw Error('SOURCE_EXPIRED');
   await db.query('INSERT INTO '+schema+'source_revisions(school_id,revision,source_ref,digest) VALUES($1,$2,$3,$4) ON CONFLICT(school_id) DO UPDATE SET revision=excluded.revision,source_ref=excluded.source_ref,digest=excluded.digest,updated_at=clock_timestamp()',[schoolId,rev,sourceRef,digest]);
   await db.query('COMMIT');return {status:'committed',revision:rev,parents:normalized.parents.length,years:normalized.years.length,books:normalized.books.length};
  }catch(e){try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}
 }};
}
