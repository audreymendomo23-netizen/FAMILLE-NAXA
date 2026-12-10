import {verifySupabaseClaims} from './duo-postgres-http.mjs';
import {resolveIdentity} from './duo-identity-postgres.mjs';
import {commandEnvelope} from './duo-command-contract.mjs';
import {validBusinessCommand} from './duo-business-postgres.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const actions={'naxa-hotel':['room.transition','linen.transfer','reception.checkin','reception.checkout','night.close'],campus237:['teacher.transition','library.return','school.payment','transfer.repair']};
const statusActions={'naxa-hotel':['folio','invoice','loyalty','event','group'],campus237:['portfolio','transfer','gate','bus','recovery','community']};
const offline=new Set(['room.transition','linen.transfer','teacher.transition','library.return']);
export const businessAction=(op,c)=>op==='reception'&&['checkin','checkout'].includes(c?.action)?'reception.'+c.action:op==='payment'?'school.payment':['night.close','transfer.repair'].includes(op)?op:null;
const refKeys=['appId','organizationId','siteId','aggregateId','commandId','action','expectedVersion'];
// Only a host's verified cookie/session store may supply credential and selected site; never query-string/client role.
export function createWorkspaceDirectory({appId,authClient,issuer,pool,businessPool,readCredential,enableP04Status=false,enableConflictCenter=false,enableConflictAck=false,enableTaskDashboard=false,clock=Date.now}={}){
 if(!Object.hasOwn(actions,appId)||typeof readCredential!=='function'||typeof pool?.connect!=='function'||typeof businessPool?.connect!=='function')throw Error('DIRECTORY_CONFIGURATION');
 async function access(req){const credential=await readCredential(req,appId);if(!credential||!uuid(credential.organizationId)||!uuid(credential.siteId)||typeof credential.token!=='string')return null;
 const claims=await verifySupabaseClaims({client:authClient,token:credential.token,issuer,now:clock()});if(!claims)return null;
 const scope={appId,organizationId:credential.organizationId,siteId:credential.siteId},db=await pool.connect();const eligible=new Map();
 try{for(const action of [...actions[appId],...(enableTaskDashboard?[appId==='naxa-hotel'?'hotel.tasks.read':'campus.tasks.read']:[]),...(enableP04Status?statusActions[appId].map(x=>'p04.read.'+x):[]),...(enableConflictCenter?(appId==='naxa-hotel'?['hotel.conflicts.read',...(enableConflictAck?['hotel.conflicts.ack']:[])]:['campus.conflicts.read']):[])]){const s=await resolveIdentity(db,claims,{...scope,action},clock());if(s)eligible.set(action,s)}}finally{db.release()}
 const sessions=[...eligible.values()];if(!sessions.length||sessions.some(s=>s.userId!==sessions[0].userId||s.deviceId!==sessions[0].deviceId))return null;
 return {scope,claims,token:credential.token,eligible,session:{...sessions[0],permissions:[...eligible.keys()],expiresAt:Math.min(...sessions.map(s=>s.expiresAt))}};
 }
 async function references(a){const db=await pool.connect();try{
 const q=await db.query("SELECT i.body FROM duo_command_candidate.verified_intents i LEFT JOIN duo_command_candidate.committed_commands c USING(app_id,organization_id,site_id,command_id) WHERE i.app_id=$1 AND i.organization_id=$2 AND i.site_id=$3 AND i.body->>'actorId'=$4 AND i.body->>'deviceId'=$5 AND c.command_id IS NULL LIMIT 201",[appId,a.scope.organizationId,a.scope.siteId,a.session.userId,a.session.deviceId]);
 if(q.rows.length>200)throw Error('REFERENCE_LIMIT');
 return q.rows.flatMap(({body:i})=>{const s=a.eligible.get(i?.action);if(!s||!offline.has(i.action)||i.status!=='verified'||!s.roles.includes(i.role)||!Number.isSafeInteger(i.expiresAt)||i.expiresAt<=clock())return [];const command=Object.fromEntries(refKeys.map(k=>[k,i[k]]));return commandEnvelope({command,session:a.session,now:clock()}).status==='eligible_for_transaction'?[command]:[]});
 }finally{db.release()}}
 async function business(a,id){const db=await businessPool.connect();let begun=false;try{await db.query('BEGIN');begun=true;await db.query("SELECT set_config('duo.business.app',$1,true),set_config('duo.business.org',$2,true),set_config('duo.business.site',$3,true)",[appId,a.scope.organizationId,a.scope.siteId]);const q=await db.query("SELECT i.body FROM duo_business_candidate.intents i LEFT JOIN duo_business_candidate.commits c USING(app_id,organization_id,site_id,command_id) WHERE i.app_id=$1 AND i.organization_id=$2 AND i.site_id=$3 AND i.body->>'actorId'=$4 AND i.body->>'deviceId'=$5 AND ($6::uuid IS NULL OR i.command_id=$6::uuid) AND ($6::uuid IS NOT NULL OR c.command_id IS NULL) LIMIT 201",[appId,a.scope.organizationId,a.scope.siteId,a.session.userId,a.session.deviceId,id??null]);if(q.rows.length>200)throw Error('REFERENCE_LIMIT');
 const rows=q.rows.flatMap(({body:i})=>{const op=i?.operation??(i?.command?.stayId?'reception':i?.command?.claimId?'payment':i?.command?.sessionId?'night.close':i?.command?.transferId?'transfer.repair':null),action=businessAction(op,i?.command),s=a.eligible.get(action);return s&&(!id||i.command?.id===id)&&i.status==='verified'&&s.roles.includes(i.role)&&Number.isSafeInteger(i.expiresAt)&&i.expiresAt>clock()&&validBusinessCommand(op,i.command,a.scope)?[{operation:op,action,command:i.command}]:[]});await db.query('COMMIT');begun=false;return rows;
 }catch(e){if(begun)await db.query('ROLLBACK');throw e}finally{db.release()}}
 return {access,references,business};
}
