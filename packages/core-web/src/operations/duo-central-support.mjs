import {supportDraft} from './duo-support-draft.mjs';
// §17.19–20: existing ZIPPLE-derived draft, no competing helpdesk.
export function prepareCentralSupport({actor,draft,makeId}={},supportDraft){
 const fail=reason=>({status:'rejected',reason});
 if(!actor||!['naxa-hotel','campus237'].includes(actor.appId)||actor.status!=='active'||typeof actor.userId!=='string'||!actor.userId||typeof actor.organizationId!=='string'||!actor.organizationId||!draft||typeof draft.subject!=='string'||typeof draft.description!=='string'||draft.containsSensitiveDetails!==false||typeof supportDraft!=='function'||typeof makeId!=='function')return fail('INVALID_DRAFT');
 try{const ticket=supportDraft(draft,makeId);if(ticket.createKey===ticket.forwardKey||![ticket.createKey,ticket.forwardKey].every(x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)))return fail('INVALID_IDEMPOTENCY_KEYS');return {status:'ready_for_central_support',appId:actor.appId,organizationId:actor.organizationId,actorId:actor.userId,ticket,forwarded:false};}catch{return fail('INVALID_SUPPORT_DRAFT')}
}

export const centralSupportRequest=input=>prepareCentralSupport(input,supportDraft);
