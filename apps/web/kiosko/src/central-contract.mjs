// Private transport must be injected and authorized by the server. No donor API or service key.
import {treasuryCommand} from './treasury-contract.mjs';
import {supportDraft} from './recovered/central-support-request.mjs';
const id=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function scope(s){treasuryCommand(s,{eventId:s.userId,kind:'open',network:null,amount:0,version:0});return {p_org:s.orgId,p_app:s.appId,p_site:s.siteId}}
export async function readSubscription(s,invoke){
 const {p_org,p_app}=scope(s);return readOrganizationSubscription({orgId:p_org,appId:p_app},invoke);
}
export async function readOrganizationSubscription(s,invoke){
 const {orgId:p_org,appId:p_app}=s;if(!id.test(p_org)||!id.test(p_app))throw Error('INVALID_BILLING_SCOPE');const r=await invoke('billing_snapshot',{p_org,p_app});
 if(r?.org_id!==p_org||r.app_id!==p_app||r.source!=='famille_core'||typeof r.workspace_allowed!=='boolean'||!Array.isArray(r.subscriptions)||r.subscriptions.some(x=>!id.test(x.id)||!['pending','active','past_due','suspended','cancelled','expired'].includes(x.status)||typeof x.amount_xaf!=='string'||!/^\d+$/.test(x.amount_xaf)))throw Error('INVALID_BILLING_RECEIPT');
 return r;
}
export function prepareSupport(s,input,makeId){const p=scope(s),d=supportDraft(input,makeId);if(!id.test(d.createKey)||!id.test(d.forwardKey)||d.createKey===d.forwardKey)throw Error('INVALID_REQUEST_ID');return {...p,actor:s.userId,subject:d.title,description:d.detail,category:d.category,requestId:d.createKey,forwardId:d.forwardKey,status:'draft_only'}}
// Connectors may only return explicit verified site-bound capability metadata; no camera, reward or remote access.
export function connectorAvailability(s,kind,r){scope(s);if(!['loyable','naxa_security','central_support'].includes(kind))throw Error('INVALID_CONNECTOR');return r?.app_id===s.appId&&r.org_id===s.orgId&&r.site_id===s.siteId&&r.actor===s.userId&&r.kind===kind&&r.enabled===true&&r.authorization==='verified'?'eligible_to_request':'unavailable'}

 // Billing is organization-scoped: a suspended workspace must not require a site to submit evidence.
export function createBillingEvidence(s,invoke){
 const {orgId,appId,userId}=s;if(![orgId,appId,userId].every(x=>typeof x==='string'&&id.test(x))||typeof invoke!=='function')throw Error('INVALID_BILLING_SCOPE');
 const p={p_org:orgId,p_app:appId},money=x=>typeof x==='string'&&/^\d+$/.test(x),scoped=r=>{if(r?.org_id!==orgId||r.app_id!==appId)throw Error('INVALID_BILLING_SCOPE');return r},ref=x=>typeof x==='string'&&/^[A-Z0-9][A-Z0-9_-]{9,63}$/.test(x)&&!/^[0-9]+$/.test(x);
 async function stableEvent(intent,provider,reference,amount,cryptoApi=globalThis.crypto){
  const normalized=typeof reference==='string'?reference.trim().toUpperCase():'';if(!id.test(intent)||!['OM','MTN'].includes(provider)||!ref(normalized)||!Number.isSafeInteger(amount)||amount<=0)throw Error('INVALID_CLAIM');
  const bytes=new Uint8Array(await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['kiosko-billing-claim-v1',orgId,appId,userId,intent,provider,normalized,amount])))).slice(0,16);
  bytes[6]=(bytes[6]&15)|128;bytes[8]=(bytes[8]&63)|128;
  const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-')
 }
 return Object.freeze({
 stableEvent,
 async history(){const r=scoped(await invoke('billing_history',p));if(r.source!=='famille_core'||r.submission_available!==false||!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>!id.test(x.id)||!money(x.amount_xaf)||typeof x.status!=='string'||typeof x.verified!=='boolean'||x.verified&&x.status!=='matched'))throw Error('INVALID_HISTORY');return r.rows},
 async claims(){const r=scoped(await invoke('billing_claim_snapshot',p));if(r.activation_available!==false||!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>!id.test(x.event_id)||!id.test(x.intent_id)||!['OM','MTN'].includes(x.provider)||!ref(x.reference)||!money(x.amount_xaf)||!['canonical_match','pending_manual_review'].includes(x.status)||!(x.acknowledged_at===null||typeof x.acknowledged_at==='string'&&Number.isFinite(Date.parse(x.acknowledged_at)))))throw Error('INVALID_CLAIMS');return r.rows},
 prepare(intent,provider,reference,amount,event){const normalized=typeof reference==='string'?reference.trim().toUpperCase():'';if(!id.test(intent)||!id.test(event)||!['OM','MTN'].includes(provider)||!ref(normalized)||!Number.isSafeInteger(amount)||amount<=0)throw Error('INVALID_CLAIM');return Object.freeze({...p,p_id:event,p_intent:intent,p_provider:provider,p_reference:normalized,p_amount:amount})},
 async submit(args){if(!args||args.p_org!==orgId||args.p_app!==appId||Object.keys(args).length!==7||!id.test(args.p_id)||!id.test(args.p_intent)||!['OM','MTN'].includes(args.p_provider)||!ref(args.p_reference)||!Number.isSafeInteger(args.p_amount)||args.p_amount<=0)throw Error('INVALID_CLAIM');const r=scoped(await invoke('declare_billing_claim',args));if(r.actor!==userId||r.event_id!==args.p_id||r.intent_id!==args.p_intent||r.provider!==args.p_provider||r.reference!==args.p_reference||r.amount!==args.p_amount||r.status!=='pending_manual_review'||typeof r.amount_matches!=='boolean'||r.subscription_activated!==false)throw Error('INVALID_RECEIPT');return r},
 async acknowledge(claim){if(!id.test(claim))throw Error('INVALID_CLAIM');const r=scoped(await invoke('acknowledge_billing_match',{...p,p_id:claim,p_claim:claim}));if(r.actor!==userId||r.event_id!==claim||r.claim_id!==claim||!id.test(r.intent_id)||r.status!=='canonical_match_acknowledged'||r.subscription_activated!==false||r.central_payment_mutated!==false)throw Error('INVALID_RECEIPT');return r}
 });
}
