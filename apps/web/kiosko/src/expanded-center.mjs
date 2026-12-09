import {treasuryCommand} from './treasury-contract.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const money=x=>typeof x==='string'&&/^\d+$/.test(x);
export function expandedCenter(s,invoke){
 const p=treasuryCommand(s,{eventId:s.userId,kind:'open',network:null,amount:0,version:0}),scope={p_org:p.p_org,p_app:p.p_app,p_site:p.p_site};
 const scoped=r=>{if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId)throw Error('INVALID_SCOPE');return r};
 const own=r=>{scoped(r);if(r.actor!==s.userId)throw Error('INVALID_ACTOR');return r};
 return {
 async notices(){const r=own(await invoke('notice_center',scope));if(typeof r.enabled!=='boolean'||r.delivery!=='in_app_on_refresh'||!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>!uuid(x.notice_id)||!['cash_low','om_low','mtn_low'].includes(x.code)))throw Error('INVALID_NOTICE');return r},
 async preference(enabled){const r=own(await invoke('notice_preference',{...scope,p_enabled:enabled}));if(r.enabled!==enabled)throw Error('INVALID_RECEIPT');return r},
 async read(id){if(!uuid(id))throw Error('INVALID_NOTICE');const r=own(await invoke('notice_read',{...scope,p_id:id}));if(r.notice_id!==id||typeof r.read_at!=='string')throw Error('INVALID_RECEIPT');return r},
 async ledger(from,to){const r=scoped(await invoke('principal_ledger',{...scope,p_from:from,p_to:to}));if(r.period_from!==from||r.period_to!==to||r.basis!=='principal_declared_only'||r.certified!==false||r.revenue_xaf!=='0'||!money(r.debits_xaf)||r.credits_xaf!==r.debits_xaf||!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>!money(x.amount_xaf)||!['cash','om_float','mtn_float'].includes(x.debit_account)||!['cash','om_float','mtn_float'].includes(x.credit_account)||x.debit_account===x.credit_account))throw Error('INVALID_LEDGER');return r},
 async awards(){const r=scoped(await invoke('loyalty_award_snapshot',scope));if(r.redemption_available!==false||!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>!money(x.points)||typeof x.unexpired!=='boolean'))throw Error('INVALID_AWARD');return r.rows},
 async connectors(){const r=scoped(await invoke('connector_snapshot',scope));if(!Array.isArray(r.rows)||r.rows.length!==2||new Set(r.rows.map(x=>x.kind)).size!==2||r.rows.some(x=>!['loyable','naxa_security'].includes(x.kind)||!['unavailable','verified_configuration'].includes(x.authorization)||x.transport_available!==false))throw Error('INVALID_CONNECTOR');return r.rows},
 async history(){const r=await invoke('billing_history',{p_org:s.orgId,p_app:s.appId});if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.source!=='famille_core'||r.submission_available!==false||!Array.isArray(r.rows)||r.rows.length>100||r.rows.some(x=>!money(x.amount_xaf)||typeof x.verified!=='boolean'||x.verified&&x.status!=='matched'))throw Error('INVALID_BILLING');return r.rows},
 async referrals(){const r=await invoke('referral_snapshot',{p_org:s.orgId,p_app:s.appId});if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.reward_issued!==false||r.status!=='review_only'||![r.registered_count,r.eligible_review_count].every(n=>Number.isSafeInteger(n)&&n>=0)||r.eligible_review_count>r.registered_count)throw Error('INVALID_REFERRAL');return r}
 }
}
