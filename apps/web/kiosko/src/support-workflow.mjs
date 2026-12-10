// Support-only boundary. No financial reads, payment actions, or remote screen/audio transport.
const id=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const states=['open','in_progress','waiting_user','resolved','closed'];
export const transitions=Object.freeze({open:Object.freeze(['in_progress']),in_progress:Object.freeze(['waiting_user','resolved']),waiting_user:Object.freeze(['in_progress']),resolved:Object.freeze(['in_progress']),closed:Object.freeze([])});
export async function supportAgentContext(context,invoke){const r=await invoke('support_agent_context',{});if(r?.actor!==context.actor||r.app_id!==context.app_id||r.finance_access!==false||!Array.isArray(r.sites)||r.sites.length>500||r.sites.some(x=>!id(x.org_id)||!id(x.site_id)||typeof x.name!=='string'||!x.name.trim())||new Set(r.sites.map(x=>x.org_id+':'+x.site_id)).size!==r.sites.length)throw Error('INVALID_SUPPORT_CONTEXT');return r.sites}
export function createSupportWorkflow(s,invoke){
 if(![s.orgId,s.appId,s.siteId,s.userId].every(id)||typeof invoke!=='function')throw Error('INVALID_SCOPE');
 const scope={p_org:s.orgId,p_app:s.appId,p_site:s.siteId};
 const own=r=>{if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId||r.actor!==s.userId)throw Error('INVALID_SCOPE');return r};
 const rows=r=>{if(!Array.isArray(r.rows)||r.rows.length>100)throw Error('INVALID_ROWS');return r.rows};
 const ticket=x=>id(x.id)&&typeof x.subject==='string'&&states.includes(x.status)&&date(x.updated_at);
 return Object.freeze({
 async queue(){const r=own(await invoke('support_agent_queue',scope));if(r.finance_access!==false||rows(r).some(x=>!ticket(x)||x.status==='closed'||typeof x.description!=='string'))throw Error('INVALID_QUEUE');return r.rows},
 async transition(cmd){const {event,ticket:ticketId,from,to,reason}=cmd;if(!id(event)||!id(ticketId)||!Object.hasOwn(transitions,from)||!transitions[from].includes(to)||typeof reason!=='string'||reason.trim().length<3||reason.trim().length>500)throw Error('INVALID_TRANSITION');const r=own(await invoke('support_transition',{...scope,p_id:event,p_ticket:ticketId,p_from:from,p_to:to,p_reason:reason.trim()}));if(r.event_id!==event||r.ticket_id!==ticketId||r.previous_status!==from||r.status!==to||r.reason!==reason.trim()||r.finance_access!==false||!date(r.created_at))throw Error('INVALID_RECEIPT');return r},
 async timeline(ticketId){if(!id(ticketId))throw Error('INVALID_TICKET');const r=own(await invoke('support_timeline',{...scope,p_ticket:ticketId}));if(r.ticket_id!==ticketId||rows(r).some(x=>!id(x.event_id)||!Object.hasOwn(transitions,x.previous_status)||!transitions[x.previous_status].includes(x.status)||typeof x.reason!=='string'||!date(x.created_at)))throw Error('INVALID_TIMELINE');return r.rows},
 async close(ticketId){if(!id(ticketId))throw Error('INVALID_TICKET');const r=own(await invoke('close_support_ticket',{...scope,p_id:ticketId}));if(r.event_id!==ticketId||r.status!=='closed'||!date(r.updated_at))throw Error('INVALID_RECEIPT');return r}
 });
}
export const supportFaq=Object.freeze([
 Object.freeze({question:'Un règlement est-il confirmé par KIOSKO ?',answer:'Non. Une déclaration interne ne prouve pas le paiement auprès de l’opérateur. Vérifiez le rapprochement officiel.'}),
 Object.freeze({question:'Une opération reste en attente après une coupure ?',answer:'Reconnectez-vous, puis reprenez exactement la même demande. Ne créez pas un doublon.'}),
 Object.freeze({question:'Comment demander une assistance ?',answer:'Créez un ticket en décrivant le problème. Ne communiquez jamais de PIN, OTP, mot de passe ou SMS brut.'}),
 Object.freeze({question:'Puis-je retirer mon consentement ?',answer:'Oui. Dans Assistance : consentements, retirez votre accord. Une demande de consentement ne donne pas accès à votre écran ou au microphone.'})
]);
