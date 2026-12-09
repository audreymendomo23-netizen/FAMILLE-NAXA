import {commandEnvelope} from './duo-command-contract.mjs';
// Host injects live session and server-issued references; no synthetic account or unrestricted payload.
export function workspaceCore({appId,siteId,getSession,loadReferences,queue,send,clock=Date.now}={},validate){
 if(!['campus237','naxa-hotel'].includes(appId)||typeof getSession!=='function'||typeof loadReferences!=='function'||typeof queue?.enqueue!=='function'||typeof queue?.list!=='function'||typeof queue?.sync!=='function'||typeof send!=='function'||typeof validate!=='function')throw Error('WORKSPACE_CONFIGURATION');
 const labels={'naxa-hotel':{'room.transition':'room','linen.transfer':'linen'},campus237:{'teacher.transition':'lesson','library.return':'library'}};
 const same=(a,b)=>a&&b&&['appId','organizationId','userId','deviceId'].every(k=>a[k]===b[k]);
 const eligible=s=>s?.appId===appId&&s.status==='active'&&s.deviceActive===true&&Array.isArray(s.siteIds)&&s.siteIds.includes(siteId)&&Number.isSafeInteger(s.expiresAt)&&s.expiresAt>clock();
 const permitted=(s,c)=>eligible(s)&&c?.siteId===siteId&&validate({command:c,session:s,now:clock()}).status==='eligible_for_transaction';
 async function current(){const s=await getSession();if(!eligible(s))throw Error('SESSION_REQUIRED');return s}
 return {
 async list(){const s=await current();const refs=await loadReferences({appId,siteId});const fresh=await current();if(!same(s,fresh)||!Array.isArray(refs)||refs.length>200)throw Error('REFERENCE_SCOPE');const counts=new Map();for(const c of refs)counts.set(c?.commandId,(counts.get(c?.commandId)??0)+1);const rows=[];
 for(const c of refs){if(!permitted(fresh,c)||counts.get(c.commandId)!==1)continue;rows.push({command:{...c},kind:labels[appId][c.action]})}
 const pending=await queue.list(fresh,siteId);const latest=await current();if(!same(fresh,latest))throw Error('SESSION_CHANGED');return {available:rows.filter(x=>permitted(latest,x.command)),pending:pending.filter(x=>permitted(latest,x.command))}},
 async enqueue(commandId){const s=await current();const refs=await loadReferences({appId,siteId});const fresh=await current();if(!same(s,fresh)||!Array.isArray(refs)||refs.length>200)throw Error('REFERENCE_SCOPE');const matches=refs.filter(c=>c?.commandId===commandId);if(matches.length!==1||!permitted(fresh,matches[0]))throw Error('REFERENCE_REQUIRED');await queue.enqueue(fresh,matches[0]);return {status:'pending'}},
 async sync(commandId){const s=await current(),rows=await queue.list(s,siteId),fresh=await current();if(!same(s,fresh))throw Error('SESSION_CHANGED');const matches=rows.filter(x=>x.command?.commandId===commandId);if(matches.length!==1||!permitted(fresh,matches[0].command))throw Error('COMMAND_REQUIRED');return queue.sync(fresh,matches[0].command,send)}
 };
}
export const createConnectedWorkspace=input=>workspaceCore(input,commandEnvelope);
