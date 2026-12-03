// Candidate: authorization code + S256 PKCE. Only the verifier is stored, per tab,
// for one short-lived transaction. Tokens remain in the existing in-memory session.
const project='https://idupfjbkwjcavyisxteo.supabase.co';
const origins=new Set(['https://naxa-control.pages.dev','https://control.naxa.cm']);
const slot='my-naxa-google-pkce-v1';
const lifetime=5*60*1000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function checkOrigin(origin){if(!origins.has(origin))throw Error('GOOGLE_ACCESS_DENIED');}
function hex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}
export async function beginGoogle({origin,storage,crypto=globalThis.crypto,now=Date.now(),linkUserId=null}){
 checkOrigin(origin);if(linkUserId!==null&&!uuid.test(linkUserId))throw Error('GOOGLE_ACCESS_DENIED');const verifier=hex(crypto.getRandomValues(new Uint8Array(32)));
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
 const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const tx='1';
 const callback=new URL('/',origin);callback.searchParams.set('control_google',tx);
 const url=new URL(linkUserId?'/auth/v1/user/identities/authorize':'/auth/v1/authorize',project);
 url.search=new URLSearchParams({provider:'google',redirect_to:callback.toString(),code_challenge:challenge,code_challenge_method:'s256',prompt:'select_account'}).toString();
 if(linkUserId)url.searchParams.set('skip_http_redirect','true');
 storage.setItem(slot,JSON.stringify({verifier,tx,origin,expires:now+lifetime,linkUserId}));
 return url.toString();
}
export function takeGoogleCallback({href,storage,now=Date.now()}){
 const url=new URL(href);checkOrigin(url.origin);
 if(!url.searchParams.has('control_google'))return null;
 const raw=storage.getItem(slot);storage.removeItem(slot);
 let record;try{record=JSON.parse(raw??'null')}catch{}
 if(url.pathname!=='/'||url.hash||!record||record.origin!==url.origin||!Number.isFinite(record.expires)||record.expires<now||record.expires>now+lifetime||!/^([a-f0-9]{64})$/.test(record.verifier)||record.tx!=='1'||(record.linkUserId!=null&&!uuid.test(record.linkUserId))||url.searchParams.getAll('control_google').length!==1||url.searchParams.get('control_google')!==record.tx)throw Error('GOOGLE_ACCESS_DENIED');
 if(record.linkUserId&&url.searchParams.get('error_code')==='identity_already_exists')throw Error('GOOGLE_IDENTITY_COLLISION');
 if(url.searchParams.getAll('code').length!==1||url.searchParams.has('error')||url.searchParams.has('error_code'))throw Error('GOOGLE_ACCESS_DENIED');
 const code=url.searchParams.get('code');if(!code||code.length>512||!/^[A-Za-z0-9_-]+$/.test(code))throw Error('GOOGLE_ACCESS_DENIED');
 return {code,verifier:record.verifier,...(record.linkUserId?{linkUserId:record.linkUserId}:{})};
}

export function clearGoogleTransaction(storage){storage.removeItem(slot)}
export function googleProviderRedirect(raw){let u;try{u=new URL(raw)}catch{throw Error('GOOGLE_ACCESS_DENIED')}if(u.origin!=='https://accounts.google.com'||u.username||u.password||!u.pathname.startsWith('/o/oauth2/')||u.searchParams.get('redirect_uri')!==project+'/auth/v1/callback')throw Error('GOOGLE_ACCESS_DENIED');return u.href;}
