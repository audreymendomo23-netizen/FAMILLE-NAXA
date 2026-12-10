// Support-only boundary. No financial reads, payment actions, or remote screen/audio transport.
const id=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const states=['open','in_progress','waiting_user','resolved','closed'];
export const transitions=Object.freeze({open:Object.freeze(['in_progress']),in_progress:Object.freeze(['waiting_user','resolved']),waiting_user:Object.freeze(['in_progress']),resolved:Object.freeze(['in_progress']),closed:Object.freeze([])});

const bytes=s=>new TextEncoder().encode(s).length;
const filename=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}[.]txt$/.test(s);
const validText=(s,max)=>typeof s==='string'&&s.length>0&&bytes(s)<=max&&!s.includes(String.fromCharCode(0));
const attachmentOk=(n,b)=>n===''&&b===0||filename(n)&&Number.isInteger(b)&&b>=1&&b<=4096;
const messageRow=x=>id(x.event_id)&&['customer','agent'].includes(x.sender)&&validText(x.body,2000)&&attachmentOk(x.attachment_name,x.attachment_bytes)&&date(x.created_at)&&!Object.hasOwn(x,'attachment_text');
export function prepareSupportMessage(ticket,event,body,name='',attachment=''){
 if(!id(ticket)||!id(event)||typeof body!=='string'||!validText(body.trim(),2000)||!(name===''&&attachment===''||filename(name)&&validText(attachment,4096)))throw Error('INVALID_MESSAGE');
 return Object.freeze({ticket,event,body:body.trim(),name,attachment});
}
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
 async messages(ticketId){if(!id(ticketId))throw Error('INVALID_TICKET');const r=own(await invoke('support_messages_snapshot',{...scope,p_ticket:ticketId}));if(r.ticket_id!==ticketId||!['customer','agent'].includes(r.party)||r.finance_access!==false||typeof r.truncated!=='boolean'||rows(r).length>50||r.rows.some(x=>!messageRow(x))||new Set(r.rows.map(x=>x.event_id)).size!==r.rows.length)throw Error('INVALID_MESSAGES');return r},
 async sendMessage(cmd){const c=prepareSupportMessage(cmd.ticket,cmd.event,cmd.body,cmd.name,cmd.attachment);const r=own(await invoke('support_send_message',{...scope,p_ticket:c.ticket,p_id:c.event,p_body:c.body,p_filename:c.name,p_attachment:c.attachment}));if(!messageRow(r)||r.ticket_id!==c.ticket||r.event_id!==c.event||r.body!==c.body||r.attachment_name!==c.name||r.attachment_bytes!==bytes(c.attachment)||r.finance_access!==false)throw Error('INVALID_RECEIPT');return r},
 async attachment(ticketId,event){if(!id(ticketId)||!id(event))throw Error('INVALID_ATTACHMENT');const r=own(await invoke('support_attachment',{...scope,p_ticket:ticketId,p_id:event}));if(r.ticket_id!==ticketId||r.event_id!==event||r.mime!=='text/plain'||r.finance_access!==false||!filename(r.name)||!validText(r.content,4096))throw Error('INVALID_ATTACHMENT');return {name:r.name,content:r.content}},
 async close(ticketId){if(!id(ticketId))throw Error('INVALID_TICKET');const r=own(await invoke('close_support_ticket',{...scope,p_id:ticketId}));if(r.event_id!==ticketId||r.status!=='closed'||!date(r.updated_at))throw Error('INVALID_RECEIPT');return r}
 });
}
export const supportFaq=Object.freeze([
 Object.freeze({question:'Un règlement est-il confirmé par KIOSKO ?',answer:'Non. Une déclaration interne ne prouve pas le paiement auprès de l’opérateur. Vérifiez le rapprochement officiel.'}),
 Object.freeze({question:'Une opération reste en attente après une coupure ?',answer:'Reconnectez-vous, puis reprenez exactement la même demande. Ne créez pas un doublon.'}),
 Object.freeze({question:'Comment demander une assistance ?',answer:'Créez un ticket en décrivant le problème. Ne communiquez jamais de PIN, OTP, mot de passe ou SMS brut.'}),
 Object.freeze({question:'Puis-je retirer mon consentement ?',answer:'Oui. Dans Assistance : consentements, retirez votre accord. Une demande de consentement ne donne pas accès à votre écran ou au microphone.'})
]);
