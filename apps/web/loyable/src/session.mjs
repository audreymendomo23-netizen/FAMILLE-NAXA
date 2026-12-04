// NAXA SERVICES action contract, bridged through same-origin HttpOnly session gateway.
export function parseSession(j,now=Date.now()){
 const a=j?.account;
 if(j?.app_code!=="loyable"||!a||typeof a.member_id!=="string"||!a.member_id.trim()||typeof a.organization_id!=="string"||!a.organization_id.trim()||!["owner","manager","concierge","associate","tenant","publisher","support"].includes(a.role_code)||typeof j.device_id!=="string"||!j.device_id||!Number.isSafeInteger(j.expires_in)||j.expires_in<1||j.expires_in>86400||typeof j.require_password_change!=="boolean"||!Array.isArray(a.active_site_ids)||a.active_site_ids.some(x=>typeof x!=="string"||!x.trim())||new Set(a.active_site_ids).size!==a.active_site_ids.length||"refresh_token" in j||"access_token" in j)throw Error("invalid_session");
 return Object.freeze({member_id:a.member_id,organization_id:a.organization_id,role:a.role_code,default_locale:["fr","en","ff-CM","ar"].includes(a.default_locale)?a.default_locale:"fr",sites:Array.isArray(a.active_sites)?a.active_sites.filter(s=>a.active_site_ids.includes(s.id)&&typeof s.name==="string").map(s=>({id:s.id,name:s.name})):[],device_id:j.device_id,expires_at:now+j.expires_in*1000,require_password_change:j.require_password_change,discoveryCompleted:a.discovery_completed===true,tourCompleted:a.tour_completed===true,legalAccepted:Array.isArray(a.accepted_legal_documents)&&["terms:2026-11-v1","privacy:2026-11-v1"].every(x=>a.accepted_legal_documents.includes(x))});
}
export async function request(action,body={},fetcher=fetch){
 if(!["login","refresh","logout","request_recovery","change_password","complete_onboarding_step","provision_member","list_recovery_requests","complete_recovery","billing_status","billing_create_intent","billing_referral_code","billing_attach_referral","billing_declare_credit","billing_reminder_read","operator_mfa_setup","operator_mfa_verify","provision_owner","tenant_create","tenant_invite","tenant_membership_end","tenant_list","tenant_memberships","tenant_membership_accept","tenant_membership_decline","landlord_qr_status","landlord_qr_generate","landlord_qr_rotate","landlord_qr_revoke","sticker_funding_set","billing_referral_review","sync_reminder_read","property_workspace","property_receipt","property_receipt_list","property_journal_share_read","n5_marketplace_public","n5_marketplace_detail","n6_market_proposal","n6_public_photo","n6_market_ai"].includes(action))throw Error("invalid_action");
 const r=await fetcher("/session/"+action,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,action,app_code:"loyable"})});
 if(!r.ok){const e=Error("request_failed");e.status=r.status;throw e}
 return r.status===204?null:r.json();
}
export async function login(identifier,password,remember,fetcher=fetch){
 if(!/^LY-[A-Z0-9]{4,12}$/.test(identifier.trim().toUpperCase())||!password)throw Error("invalid_credentials");
 return parseSession(await request("login",{identifier:identifier.trim().toUpperCase(),password,remember_device:remember===true},fetcher));
}
export async function restore(fetcher=fetch){const resume=async()=>parseSession(await request("refresh",{},fetcher));const locks=globalThis.navigator?.locks;return locks&&typeof locks.request==="function"?locks.request("loyable-session-refresh",{mode:"exclusive"},resume):resume()}
