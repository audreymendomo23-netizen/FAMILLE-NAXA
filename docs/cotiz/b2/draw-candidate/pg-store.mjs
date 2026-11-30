// Real COTIZ roles and PostgreSQL, candidate-only service adapter.
// No production configuration, no external deployment, no direct client database privileges.
import {createPublicKey,verify,sign,randomBytes} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {allowedSigningKey,signMessage,verifyMessage,VERSION,sha,makeManifest,commitment,validateTrust,checkApproval,validateReceipt,roundTime,makeCertificate,verifyCertificate,checkContest,checkResolution,fetchFixedBeacon} from './protocol.mjs';
import {exportDocuments} from './report.mjs';
import {timestampRequest,verifyTimestamp} from './timestamp.mjs';
import {officialReleaseDigest,verifyOfficialRelease} from './official-release.mjs';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const ALIAS=/^[a-f0-9]{32}$/;
const assert=(v,c)=>{if(!v)throw Error(c)};
const uuid=x=>typeof x==='string'&&UUID.test(x);
const compact=x=>x.replaceAll('-','');
const encoded=x=>Buffer.from(JSON.stringify(x));
function publicKey(pem){
 assert(typeof pem==='string'&&pem.length<=256&&pem.startsWith('-----BEGIN PUBLIC KEY-----'),'INVALID_PUBLIC_KEY');
 const k=createPublicKey(pem);assert(allowedSigningKey(k),'UNSUPPORTED_SIGNING_KEY');
 return {key:k,pem:k.export({type:'spki',format:'pem'}),fingerprint:sha(k.export({type:'spki',format:'der'}))};
}
const registrationMessage=(group,cycle,actor,fp)=>encoded([VERSION,'REGISTER',group,cycle,actor,fp]);
export function signRegistration(group,cycle,actor,pem,key){
 return signMessage(key,registrationMessage(group,cycle,actor,publicKey(pem).fingerprint)).toString('hex');
}
export class PgDraw{
 constructor(pool,{apiUrl,anonKey,timestampTrust=null,officialRelease=null,hostedApiOrigin=null}){
  const u=new URL(apiUrl);assert(!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/'&&((u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)&&!hostedApiOrigin)||(u.protocol==='https:'&&hostedApiOrigin===u.origin&&!!officialRelease)),'LOCAL_OR_APPROVED_API_ONLY');
  assert(typeof anonKey==='string'&&anonKey.length>10,'ANON_REQUIRED');this.pool=pool;this.apiUrl=u.origin;this.anonKey=anonKey;this.timestampTrust=timestampTrust;this.officialRelease=officialRelease?structuredClone(officialRelease):null;
 }
 async identity(token){
  assert(typeof token==='string'&&token.length<16384&&token.split('.').length===3,'AUTH_REQUIRED');
  const r=await fetch(this.apiUrl+'/auth/v1/user',{headers:{apikey:this.anonKey,Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
  assert(r.ok,'AUTH_REQUIRED');const user=await r.json();const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
  assert(user.app_metadata?.application==='cotiz'&&uuid(user.id)&&claims.sub===user.id&&uuid(claims.session_id),'AUTH_REQUIRED');
  return {actor:user.id,session:claims.session_id};
 }
 async list(token){
  const {actor,session}=await this.identity(token);
  const db=await this.pool.connect();
  try{
   await db.query('begin');await db.query('set local role service_role');
   assert((await db.query('select public.cz_b1_session_valid($1,$2) ok',[actor,session])).rows[0]?.ok,'SESSION_REVOKED');
   const rows=(await db.query("select g.id as group_id,g.dossier->>'name' as group_name,c.id as cycle_id,c.label,c.due::text,coalesce(p.parts,0)::int as parts from public.cz_b1_memberships m join public.cz_b1_profiles pr on pr.id=m.member_id join public.cz_b1_groups g on g.id=m.group_id join public.cz_b2_cycles c on c.group_id=g.id left join public.cz_b2_parts p on p.cycle_id=c.id and p.member_id=m.member_id where m.member_id=$1 and m.active and pr.verified and pr.phone_verified and g.state='active' and c.mode='random' order by c.created_at desc",[actor])).rows;
   await db.query('commit');return {actor,cycles:rows};
  }catch(e){await db.query('rollback');throw e}finally{db.release()}
 }
 async run(token,action,group,cycle,payload={}){
  assert(uuid(group)&&uuid(cycle)&&payload&&typeof payload==='object'&&!Array.isArray(payload),'INVALID_REQUEST');
  const {actor,session}=await this.identity(token);
  const db=await this.pool.connect();
  try{
   await db.query('begin');await db.query('set local role service_role');
   const result=await this._run(db,actor,session,action,group,cycle,payload);
   await db.query('commit');return result;
  }catch(e){await db.query('rollback');throw e}finally{db.release()}
 }
 async _run(db,actor,session,action,group,cycle,payload){
  const q=async(sql,args=[])=> (await db.query(sql,args)).rows;
  const one=async(sql,args=[])=> (await q(sql,args))[0];
  const valid=await one('select public.cz_b1_session_valid($1,$2) ok',[actor,session]);assert(valid?.ok,'SESSION_REVOKED');
  // Same group-row lock used by B2. Membership, cycle and snapshot checks occur inside this transaction.
  const g=await one("select id,creator,version,dossier::text as rules, dossier->>'beneficiary_method' as method from public.cz_b1_groups where id=$1 and state='active' for update",[group]);
  assert(g,'GROUP_FORBIDDEN');
  const member=await one('select p.organizer from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=$1 and m.member_id=$2 and m.active and p.verified and p.phone_verified',[group,actor]);assert(member,'GROUP_FORBIDDEN');
  const c=await one('select id,state,mode,rules_version,unit_xaf::text,due::text,recurrence,nominal_due::text from public.cz_b2_cycles where id=$1 and group_id=$2 for update',[cycle,group]);
  assert(c&&c.mode==='random','DRAW_CYCLE_REQUIRED');
  const manager=g.creator===actor&&member.organizer===true;
  const get=async key=>(await one('select data from public.cz_draw_events where cycle_id=$1 and event_key=$2',[cycle,key]))?.data??null;
  const put=async(key,data)=>{
   const old=await get(key);if(old){assert(isDeepStrictEqual(old,data),'IMMUTABLE_CONFLICT');return old}
   await db.query('insert into public.cz_draw_events(cycle_id,event_key,actor,data) values($1,$2,$3,$4)',[cycle,key,actor,JSON.stringify(data)]);return data;
  };
  const now=async()=>Number((await one('select floor(extract(epoch from clock_timestamp())*1000)::bigint::text as t')).t);
  const keyRow=await one('select alias,public_key,fingerprint from public.cz_draw_keys where cycle_id=$1 and member_id=$2',[cycle,actor]);
  const frozen=await get('freeze');
  const official=await get('official_publication');
  // Recovery is an append-only authorization, never a replacement of a frozen identity.
  const recoveryRequest=keyRow?await get('recovery_request:'+keyRow.alias):null;
  const recoveryGranted=keyRow?await get('recovery_granted:'+keyRow.alias):null;
  const assertDraft=()=>assert(c.state==='draft'&&c.rules_version===g.version&&['random','draw'].includes(g.method),'DRAW_RULE_OR_STATE_CHANGED');
  if(action==='register_key'){
   assertDraft();const k=publicKey(payload.publicKey);
   assert(typeof payload.signature==='string'&&/^[a-f0-9]{128}$/.test(payload.signature)&&verifyMessage(k.key,registrationMessage(group,cycle,actor,k.fingerprint),Buffer.from(payload.signature,'hex')),'BAD_KEY_PROOF');
   if(keyRow){assert(keyRow.fingerprint===k.fingerprint,'KEY_REPLACEMENT_FORBIDDEN');return {alias:keyRow.alias}}
   assert(!frozen,'DRAW_ALREADY_FROZEN');const alias=randomBytes(16).toString('hex');
   await db.query('insert into public.cz_draw_keys(cycle_id,member_id,alias,public_key,fingerprint) values($1,$2,$3,$4,$5)',[cycle,actor,alias,k.pem,k.fingerprint]);return {alias};
  }
  const snapshot=async()=>{
   assertDraft();
   const members=await q('select m.member_id,k.alias,k.public_key,coalesce(p.parts,0)::int as parts,pr.organizer from public.cz_b1_memberships m join public.cz_b1_profiles pr on pr.id=m.member_id left join public.cz_draw_keys k on k.cycle_id=$2 and k.member_id=m.member_id left join public.cz_b2_parts p on p.cycle_id=$2 and p.member_id=m.member_id where m.group_id=$1 and m.active and pr.verified and pr.phone_verified order by m.member_id',[group,cycle]);
   assert(members.length>=2&&members.length<=10000&&members.every(x=>x.alias&&x.public_key),'KEYS_OR_MEMBERS_INCOMPLETE');
   const parts=await q('select member_id,parts,unit_override_xaf::text,due_override::text from public.cz_b2_parts where cycle_id=$1 order by member_id',[cycle]);
   assert(parts.length>=2&&parts.every(p=>members.some(x=>x.member_id===p.member_id&&x.parts===p.parts)),'INELIGIBLE_PARTS');
   const controller=await one("select distinct m.member_id from public.cz_b1_mandates m join public.cz_b1_memberships gm on gm.group_id=m.group_id and gm.member_id=m.member_id join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=$1 and m.member_id<>$2 and m.role='controller' and m.state='accepted' and (m.expires_at is null or m.expires_at>clock_timestamp()) and gm.active and p.verified and p.phone_verified order by m.member_id limit 1",[group,g.creator]);
   const owner=members.find(x=>x.member_id===g.creator&&x.organizer),review=members.find(x=>x.member_id===controller?.member_id);assert(owner&&review,'CONTROLLER_OR_ORGANIZER_MISSING');
   // Bind all approved rules and economic configuration, but publish only their fingerprint.
   const rulesHash=sha(encoded([g.version,g.rules,c.mode,c.unit_xaf,c.due,c.recurrence,c.nominal_due,parts.map(p=>[p.member_id,p.parts,p.unit_override_xaf,p.due_override])]));
   const trust={group:compact(group),cycle:compact(cycle),rulesHash,organizer:{id:owner.alias,publicKey:owner.public_key},controller:{id:review.alias,publicKey:review.public_key},members:members.map(x=>({id:x.alias,publicKey:x.public_key,parts:x.parts}))};
   const entries=trust.members.flatMap(x=>Array.from({length:x.parts},(_,i)=>[x.id,i+1]));
   return {trust,input:{group:trust.group,cycle:trust.cycle,rulesHash,entries},controllerId:review.member_id};
  };
  if(action==='snapshot'){assert(manager,'MANAGER_REQUIRED');return snapshot().then(x=>({trust:x.trust,input:x.input}))}
  if(action==='freeze'){
   assert(manager,'MANAGER_REQUIRED');const live=await snapshot();
   if(frozen){validateTrust(live.trust,frozen.manifest);return frozen}
   const m=makeManifest(live.input,await now(),live.trust);return put('freeze',{manifest:m,trust:live.trust,commitment:commitment(m)});
  }
  if(action==='status'){
   const result=await get('result'),approvals=await Promise.all(['organizer','controller'].map(get));
   const events=await q("select event_key,data from public.cz_draw_events where cycle_id=$1 and event_key like 'contest:%' order by event_key",[cycle]);
   const disputes=await Promise.all(events.map(async x=>({contest:x.data,resolution:await get('resolution:'+x.data.actor)})));
   const ownParts=(await one('select parts from public.cz_b2_parts where cycle_id=$1 and member_id=$2',[cycle,actor]))?.parts??0;
   const counts=await one('select count(*)::int as members,count(k.member_id)::int as registered from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id left join public.cz_draw_keys k on k.cycle_id=$2 and k.member_id=m.member_id where m.group_id=$1 and m.active and p.verified and p.phone_verified',[group,cycle]);
   const acknowledgements=await q("select data from public.cz_draw_events where cycle_id=$1 and event_key like 'participation:%' order by event_key",[cycle]);
   const role=manager?'organizer':keyRow&&frozen?.trust?.controller?.id===keyRow.alias?'controller':'member';
   const requests=await q("select data from public.cz_draw_events where cycle_id=$1 and event_key like 'recovery_request:%' order by event_key",[cycle]);
   const requests2=await q("select data from public.cz_draw_events where cycle_id=$1 and event_key like 'continuity_request:%' order by event_key",[cycle]);
   const continuity=await Promise.all(requests2.map(async x=>({request:x.data,votes:(await q("select data from public.cz_draw_events where cycle_id=$1 and event_key like $2 order by event_key",[cycle,'continuity_vote:'+x.data.alias+':%'])).map(v=>v.data),granted:await get('continuity_granted:'+x.data.alias)})));
   const recoveries=await Promise.all(requests.map(async x=>({request:x.data,organizer:await get('recovery_organizer:'+x.data.alias),controller:await get('recovery_controller:'+x.data.alias),granted:await get('recovery_granted:'+x.data.alias)})));
   return {alias:keyRow?.alias??null,role,ownParts,counts,timestampConfigured:!!this.timestampTrust,timestamp:await get('timestamp'),continuity:continuity.filter(x=>x.request.alias===keyRow?.alias||!!frozen?.trust?.members.some(y=>y.id===keyRow?.alias&&y.parts>0)),recovery:recoveries.filter(x=>x.request.alias===keyRow?.alias||role!=='member'),acknowledgements:acknowledgements.map(x=>x.data),serverTime:await now(),state:result?'RESULT_PUBLISHED':!frozen?'WAITING_FOR_FREEZE':approvals.every(Boolean)?'COMMITTED_WAITING_BEACON':await now()>roundTime(frozen.manifest.round)-120000?'EXPIRED_NO_REROLL':'FROZEN_WAITING_APPROVALS',frozen,approvals,disputes,official:!!official,officialPublication:official?{commitment:official.commitment,at:official.at,release:official.release}:null,officialReviewConfigured:!!this.officialRelease,financialActivity:false};
  }
  assert(frozen,'NOT_FROZEN');const {manifest:m,trust}=frozen;validateTrust(trust,m);assert(frozen.commitment===commitment(m),'INVALID_COMMITMENT');
  const receipt=async()=>{const approvals=await Promise.all(['organizer','controller'].map(get));return validateReceipt({manifest:m,commitment:frozen.commitment,approvals},trust)};
  if(action==='receipt')return receipt();
  const recoveryMessage=(kind,req)=>encoded([VERSION,kind,group,cycle,frozen.commitment,req.alias,req.fingerprint]);
  if(action==='recover_request'){
   assert(keyRow&&keyRow.alias!==trust.organizer.id&&keyRow.alias!==trust.controller.id,'RECOVERY_ROLE_FORBIDDEN');
   const k=publicKey(payload.publicKey),req={alias:keyRow.alias,publicKey:k.pem,fingerprint:k.fingerprint};
   assert(k.fingerprint!==keyRow.fingerprint&&typeof payload.signature==='string'&&/^[a-f0-9]{128}$/.test(payload.signature)&&verifyMessage(k.key,recoveryMessage('RECOVER_REQUEST',req),Buffer.from(payload.signature,'hex')),'BAD_RECOVERY_PROOF');
   assert(!await get('result')&&await now()<roundTime(m.round),'PARTICIPATION_CLOSED');
   const duplicate=await one('select 1 from public.cz_draw_keys where cycle_id=$1 and fingerprint=$2',[cycle,k.fingerprint]);assert(!duplicate,'RECOVERY_KEY_IN_USE');
   const other=await one("select 1 from public.cz_draw_events where cycle_id=$1 and event_key like 'recovery_request:%' and data->>'fingerprint'=$2 and data->>'alias'<>$3",[cycle,k.fingerprint,keyRow.alias]);assert(!other,'RECOVERY_KEY_IN_USE');
   return put('recovery_request:'+keyRow.alias,req);
  }
  if(action==='recover_approve'){
   const live=await snapshot();validateTrust(live.trust,m);
   const role=payload.role;
   assert(['organizer','controller'].includes(role)&&keyRow?.alias===trust[role].id&&(role==='organizer'?manager:actor===live.controllerId),'ROLE_FORBIDDEN');
   assert(typeof payload.alias==='string'&&ALIAS.test(payload.alias),'INVALID_MEMBER');
   const req=await get('recovery_request:'+payload.alias);assert(req&&req.alias!==trust.organizer.id&&req.alias!==trust.controller.id,'RECOVERY_ROLE_FORBIDDEN');
   assert(!await get('result')&&await now()<roundTime(m.round),'PARTICIPATION_CLOSED');
   assert(typeof payload.signature==='string'&&/^[a-f0-9]{128}$/.test(payload.signature)&&verifyMessage(publicKey(trust[role].publicKey).key,recoveryMessage('RECOVER_'+role.toUpperCase(),req),Buffer.from(payload.signature,'hex')),'BAD_RECOVERY_PROOF');
   const decision=await put('recovery_'+role+':'+req.alias,{role,signature:payload.signature});
   const o=await get('recovery_organizer:'+req.alias),c=await get('recovery_controller:'+req.alias);
   if(o&&c)await put('recovery_granted:'+req.alias,{...req,organizer:o,controller:c});
   return decision;
  }
  // Recover future signing rights only after both original draw approvals exist.
  // Never replace historical frozen keys, approvals, commitments or results.
  const cm=(kind,req,witness='')=>encoded([VERSION,kind,group,cycle,frozen.commitment,req.alias,req.fingerprint,witness]);
  const ck=async alias=>{
   const grant=await get('continuity_granted:'+alias);if(!grant)return null;
   const req=await get('continuity_request:'+alias);
   assert(req&&req.alias===alias&&req.fingerprint===grant.fingerprint&&req.publicKey===grant.publicKey&&Array.isArray(grant.votes)&&grant.votes.length===2&&new Set(grant.votes.map(v=>v.witness)).size===2&&publicKey(grant.publicKey).fingerprint===grant.fingerprint,'BAD_RECOVERY_PROOF');
   assert(grant.votes.every(v=>v.witness!==alias&&trust.members.some(t=>t.id===v.witness&&t.parts>0&&verifyMessage(publicKey(t.publicKey).key,cm('CONTINUITY_WITNESS',req,v.witness),Buffer.from(v.signature,'hex')))),'BAD_RECOVERY_PROOF');
   return grant;
  };
  if(action==='continuity_request'){
   assert(keyRow&&trust.members.some(t=>t.id===keyRow.alias),'RECOVERY_ROLE_FORBIDDEN');await receipt();
   const live=await snapshot();validateTrust(live.trust,m);
   const k=publicKey(payload.publicKey),req={alias:keyRow.alias,publicKey:k.pem,fingerprint:k.fingerprint};
   assert(k.fingerprint!==keyRow.fingerprint&&typeof payload.signature==='string'&&/^[a-f0-9]{128}$/.test(payload.signature)&&verifyMessage(k.key,cm('CONTINUITY_REQUEST',req),Buffer.from(payload.signature,'hex')),'BAD_RECOVERY_PROOF');
   assert(trust.members.filter(t=>t.id!==req.alias&&t.parts>0).length>=2,'CONTINUITY_WITNESSES_REQUIRED');
   assert(!await one('select 1 from public.cz_draw_keys where cycle_id=$1 and fingerprint=$2',[cycle,k.fingerprint]),'RECOVERY_KEY_IN_USE');
   assert(!await one("select 1 from public.cz_draw_events where cycle_id=$1 and (event_key like 'continuity_request:%' or event_key like 'recovery_request:%') and data->>'fingerprint'=$2 and data->>'alias'<>$3",[cycle,k.fingerprint,req.alias]),'RECOVERY_KEY_IN_USE');
   return put('continuity_request:'+req.alias,req);
  }
  if(action==='continuity_vote'){
   await receipt();const live=await snapshot();validateTrust(live.trust,m);
   assert(keyRow&&trust.members.some(t=>t.id===keyRow.alias&&t.parts>0)&&payload.alias!==keyRow.alias&&ALIAS.test(payload.alias||''),'ROLE_FORBIDDEN');
   const req=await get('continuity_request:'+payload.alias);assert(req,'BAD_RECOVERY_PROOF');
   assert(!await get('continuity_granted:'+keyRow.alias)&&!recoveryGranted,'ROLE_FORBIDDEN');
   const vote={witness:keyRow.alias,signature:payload.signature};
   assert(typeof vote.signature==='string'&&/^[a-f0-9]{128}$/.test(vote.signature)&&verifyMessage(publicKey(keyRow.public_key).key,cm('CONTINUITY_WITNESS',req,vote.witness),Buffer.from(vote.signature,'hex')),'BAD_RECOVERY_PROOF');
   const existing=await ck(req.alias);
   if(existing){assert(existing.votes.some(v=>isDeepStrictEqual(v,vote)),'IMMUTABLE_CONFLICT');return existing}
   await put('continuity_vote:'+req.alias+':'+vote.witness,vote);
   const votes=(await q("select data from public.cz_draw_events where cycle_id=$1 and event_key like $2 order by event_key",[cycle,'continuity_vote:'+req.alias+':%'])).map(v=>v.data);
   if(votes.length===2)return put('continuity_granted:'+req.alias,{...req,votes,at:await now()});
   return {pending:true,witness:vote.witness};
  }
  if(action==='publish_official'){
   // No request field can supply trust, override evidence, or enable official mode.
   assert(Object.keys(payload).length===0,'INVALID_REQUEST');
   const live=await snapshot();validateTrust(live.trust,m);
   assert(!manager&&actor===live.controllerId&&keyRow?.alias===trust.controller.id,'ROLE_FORBIDDEN');
   const result=await get('result');assert(result,'NO_RESULT');
   const checked=await verifyCertificate(result,trust,frozen.commitment);assert(checked.cryptographicResultVerified,'INVALID_COMMITMENT');
   if(official)return official;
   const stamp=await get('timestamp');assert(stamp&&this.timestampTrust,'OFFICIAL_TIMESTAMP_REQUIRED');
   const release=verifyOfficialRelease(this.officialRelease,await officialReleaseDigest(),this.timestampTrust,await now());
   const verified=await verifyTimestamp(await receipt(),trust,Buffer.from(stamp.response,'base64'),this.timestampTrust);
   assert(isDeepStrictEqual(verified,stamp)&&verified.trustFingerprint===release.tsaFingerprint,'OFFICIAL_TIMESTAMP_REQUIRED');
   const disputes=await q("select event_key,data from public.cz_draw_events where cycle_id=$1 and event_key like 'contest:%'",[cycle]);
   for(const d of disputes){const resolution=await get('resolution:'+d.data.actor);assert(resolution?.decision==='REJECTED','OFFICIAL_DISPUTE_PENDING');}
   assert(!(await one('select 1 from public.cz_b2_turns where cycle_id=$1 limit 1',[cycle])),'OFFICIAL_TURNS_EXIST');
   const rows=await q('select alias,member_id from public.cz_draw_keys where cycle_id=$1',[cycle]);
   const byAlias=new Map(rows.map(x=>[x.alias,x.member_id]));
   const turns=result.order.map(([alias,part],index)=>({position:index+1,member_id:byAlias.get(alias),part_no:part}));
   assert(turns.length===m.entries.length&&turns.every(x=>uuid(x.member_id)),'ELIGIBILITY_SNAPSHOT_MISMATCH');
   const publication={cycle_id:cycle,commitment:frozen.commitment,certificateDigest:sha(encoded(result)),at:await now(),release,turns,official:true,financialActivity:false};
   await put('official_publication',publication);
   for(const t of turns)await db.query('insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values($1,$2,$3,$4)',[cycle,t.position,t.member_id,t.part_no]);
   return publication;
  }
  if(action==='proposed_turns'){
   assert(manager||keyRow?.alias===trust.controller.id,'ROLE_FORBIDDEN');
   const result=await get('result');assert(result,'NO_RESULT');
   const live=await snapshot();validateTrust(live.trust,m);
   await verifyCertificate(result,trust,frozen.commitment);
   const rows=await q('select alias,member_id from public.cz_draw_keys where cycle_id=$1',[cycle]);
   const byAlias=new Map(rows.map(x=>[x.alias,x.member_id]));
   const turns=result.order.map(([alias,part],index)=>({position:index+1,member_id:byAlias.get(alias),part_no:part}));
   assert(turns.every(x=>uuid(x.member_id)),'ELIGIBILITY_SNAPSHOT_MISMATCH');
   return {cycle_id:cycle,commitment:frozen.commitment,turns,official:!!official,financialActivity:false};
  }
  if(action==='timestamp_request'){
   assert(this.timestampTrust,'TIMESTAMP_TRUST_UNCONFIGURED');
   assert(await now()<roundTime(m.round)-60000,'TIMESTAMP_OUTSIDE_WINDOW');
   const request=await timestampRequest(await receipt(),trust);
   return {data:request.toString('base64'),name:'cotiz_draw_'+m.cycle+'.tsq'};
  }
  if(action==='timestamp_submit'){
   assert(this.timestampTrust,'TIMESTAMP_TRUST_UNCONFIGURED');
   assert(typeof payload.response==='string'&&payload.response.length<=350000&&/^[A-Za-z0-9+/]+={0,2}$/.test(payload.response),'TIMESTAMP_INVALID');
   const proof=await verifyTimestamp(await receipt(),trust,Buffer.from(payload.response,'base64'),this.timestampTrust);
   const existing=await get('timestamp');
   if(existing){assert(existing.response===proof.response,'IMMUTABLE_CONFLICT');return existing}
   return put('timestamp',proof);
  }
  if(action==='participate'){
   const live=await snapshot();validateTrust(live.trust,m);
   const a=payload.participation;
   assert(a&&keyRow&&a.actor===keyRow.alias&&a.commitment===frozen.commitment&&Number.isSafeInteger(a.at)&&a.at>=m.frozenAt&&typeof a.signature==='string'&&/^[a-f0-9]{128}$/.test(a.signature),'PARTICIPATION_FORBIDDEN');
   const expected=trust.members.find(x=>x.id===a.actor);assert(expected&&expected.parts>0,'NO_ELIGIBLE_PART');
   const signingKey=recoveryGranted?.publicKey??expected.publicKey;
   if(recoveryGranted){const req=recoveryRequest;assert(req&&req.fingerprint===recoveryGranted.fingerprint&&req.publicKey===recoveryGranted.publicKey&&verifyMessage(publicKey(trust.organizer.publicKey).key,recoveryMessage('RECOVER_ORGANIZER',req),Buffer.from(recoveryGranted.organizer.signature,'hex'))&&verifyMessage(publicKey(trust.controller.publicKey).key,recoveryMessage('RECOVER_CONTROLLER',req),Buffer.from(recoveryGranted.controller.signature,'hex')),'BAD_RECOVERY_PROOF');}
   assert(verifyMessage(publicKey(signingKey).key,encoded([VERSION,'PARTICIPATE',frozen.commitment,a.actor,a.at]),Buffer.from(a.signature,'hex')),'BAD_PARTICIPATION_SIGNATURE');
   const old=await get('participation:'+a.actor);
   if(old){assert(isDeepStrictEqual(old,a),'IMMUTABLE_CONFLICT');return old}
   const time=await now();assert(a.at<=time&&time<roundTime(m.round)&&!await get('result'),'PARTICIPATION_CLOSED');
   return put('participation:'+a.actor,a);
  }
  if(action==='approve'){
   const live=await snapshot();validateTrust(live.trust,m);
   const a=payload.approval;checkApproval(m,a,trust);assert(keyRow?.alias===a.actor&&(a.role==='organizer'?manager:actor===live.controllerId),'ROLE_FORBIDDEN');
   const old=await get(a.role);if(old){assert(isDeepStrictEqual(old,a),'IMMUTABLE_CONFLICT');return old}
   const time=await now();assert(a.at<=time&&time<=roundTime(m.round)-120000,'APPROVAL_DEADLINE');
   if(a.role==='controller'){const o=await get('organizer');assert(o&&o.at<=a.at,'ORGANIZER_FIRST');checkApproval(m,o,trust)}
   return put(a.role,a);
  }
  if(action==='finalize'){
   const old=await get('result');
   if(old){await verifyCertificate(old,trust);if(payload.beacon)assert(isDeepStrictEqual(old.beacon,payload.beacon),'IMMUTABLE_CONFLICT');return old}
   const live=await snapshot();validateTrust(live.trust,m);
   assert(await now()>=roundTime(m.round),'ROUND_NOT_AVAILABLE');
   const proof=await makeCertificate(await receipt(),payload.beacon??await fetchFixedBeacon(m.round),trust);
   // Result only: no insertion of official financial turns, no opening of a cycle.
   return put('result',proof);
  }
  const result=await get('result');assert(result,'NO_RESULT');await verifyCertificate(result,trust);
  if(action==='certificate')return result;
  if(action==='verify')return verifyCertificate(result,trust,payload.retainedCommitment);
  if(action==='export'){
   const docs=await exportDocuments(result,trust,payload.retainedCommitment);
   return docs.map(d=>({name:d.name,data:Buffer.from(d.bytes).toString('base64')}));
  }
  if(action==='contest'){
   const contest=payload.contest;assert(contest&&keyRow?.alias===contest.actor&&contest.at<=await now(),'CONTEST_FORBIDDEN');
   const old=await get('contest:'+contest.actor);if(old){assert(isDeepStrictEqual(old,contest),'IMMUTABLE_CONFLICT');return old}
   const grant=await ck(contest.actor);if(grant)assert(contest.at>=grant.at,'BAD_RECOVERY_PROOF');
   checkContest(m,contest,trust,grant?.publicKey);
   if(grant)await put('contest_key:'+contest.actor,{fingerprint:grant.fingerprint});
   return put('contest:'+contest.actor,contest);
  }
  if(action==='resolve'){
   assert(typeof payload.member==='string'&&ALIAS.test(payload.member),'INVALID_MEMBER');
   const contest=await get('contest:'+payload.member);assert(contest,'NO_CONTEST');
   const r=payload.resolution;const live=await snapshot();validateTrust(live.trust,m);assert(r&&actor===live.controllerId&&keyRow?.alias===r.actor&&r.at<=await now(),'RESOLUTION_FORBIDDEN');
   const old=await get('resolution:'+contest.actor);if(old){assert(isDeepStrictEqual(old,r),'IMMUTABLE_CONFLICT');return old}
   const stored=await get('contest_key:'+contest.actor),cg=stored?await ck(contest.actor):null;
   if(stored)assert(cg&&cg.fingerprint===stored.fingerprint,'BAD_RECOVERY_PROOF');
   const grant=await ck(r.actor);if(grant)assert(r.at>=grant.at,'BAD_RECOVERY_PROOF');
   checkResolution(m,contest,r,trust,cg?.publicKey,grant?.publicKey);
   if(grant)await put('resolution_key:'+contest.actor,{fingerprint:grant.fingerprint});
   return put('resolution:'+contest.actor,r);
  }
  throw Error('INVALID_ACTION');
 }
}
