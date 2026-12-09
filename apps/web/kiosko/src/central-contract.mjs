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
