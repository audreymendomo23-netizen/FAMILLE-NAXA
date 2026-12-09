// From BOOTIK session.mjs 6cc7f42fa52998e95f6ff693ff43d0b77431b79b; transport omitted, contract candidate only.
export function parseSession(j,now=Date.now()){
 if(!j||j.app_id!=="KIOSKO"||typeof j.access_token!=="string"||j.access_token.length<20||typeof j.member_id!=="string"||!j.member_id||typeof j.organization_id!=="string"||!j.organization_id||!["promoteur","manager","staff"].includes(j.role)||!Number.isSafeInteger(j.expires_at)||j.expires_at<=now||!Array.isArray(j.sites)||!j.sites.length||j.sites.some(s=>!s||typeof s.id!=="string"||!s.id||typeof s.name!=="string")||new Set(j.sites.map(s=>s.id)).size!==j.sites.length)throw Error("INVALID_KIOSKO_SESSION");
 const hasLease=j.server_now!==undefined||j.offline_until!==undefined||j.scope_stamp!==undefined;if(hasLease&&(!Number.isSafeInteger(j.server_now)||!Number.isSafeInteger(j.offline_until)||j.server_now>=j.expires_at||j.offline_until<j.server_now||j.offline_until>j.expires_at||typeof j.scope_stamp!=='string'||!/^[0-9a-f]{32}$/.test(j.scope_stamp)))throw Error('INVALID_LEASE');
 if(j.require_password_change===true&&j.refresh_token!=null)throw Error('INVALID_SETUP_SESSION');
 return Object.freeze({...j,function_code:null,...(hasLease?{observed_wall:now,observed_mono:performance.now()}:{}),sites:Object.freeze(j.sites.map(s=>Object.freeze({...s})))});
}
export function leaseValid(session,now=Date.now(),mono=performance.now(),offline=false){
 if(!session)return false;if(session.server_now===undefined)return session.expires_at>now;
 const elapsed=mono-session.observed_mono;if(!Number.isFinite(elapsed)||elapsed<0||now+5000<session.observed_wall+elapsed)return false;
 return session.server_now+elapsed<Math.min(session.expires_at,offline?session.offline_until:session.expires_at);
}
export function permitsSite(session,id,now=Date.now(),mono=performance.now()){return session?.require_password_change!==true&&leaseValid(session,now,mono,false)&&session.sites.some(s=>s.id===id)}
export function permitsOffline(session,id,now=Date.now(),mono=performance.now()){return session?.server_now!==undefined&&session?.require_password_change!==true&&leaseValid(session,now,mono,true)&&session.sites.some(s=>s.id===id)}
