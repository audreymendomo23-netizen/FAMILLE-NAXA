// Candidate: authorization code + S256 PKCE. Only the verifier is stored, per tab,
// for one short-lived transaction. Tokens remain in the existing in-memory session.
const project='https://idupfjbkwjcavyisxteo.supabase.co';
const origins=new Set(['https://naxa-control.pages.dev','https://control.naxa.cm']);
const slot='my-naxa-google-pkce-v1';
const lifetime=5*60*1000;
function checkOrigin(origin){if(!origins.has(origin))throw Error('GOOGLE_ACCESS_DENIED');}
function hex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}
export async function beginGoogle({origin,storage,crypto=globalThis.crypto,now=Date.now()}){
 checkOrigin(origin);const verifier=hex(crypto.getRandomValues(new Uint8Array(32)));
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
 const challenge=btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const tx='1';
 const callback=new URL('/',origin);callback.searchParams.set('control_google',tx);
 const url=new URL('/auth/v1/authorize',project);
 url.search=new URLSearchParams({provider:'google',redirect_to:callback.toString(),code_challenge:challenge,code_challenge_method:'s256',prompt:'select_account'}).toString();
 storage.setItem(slot,JSON.stringify({verifier,tx,origin,expires:now+lifetime}));
 return url.toString();
}
export function takeGoogleCallback({href,storage,now=Date.now()}){
 const url=new URL(href);checkOrigin(url.origin);
 if(!url.searchParams.has('control_google'))return null;
 const raw=storage.getItem(slot);storage.removeItem(slot);
 let record;try{record=JSON.parse(raw??'null')}catch{}
 if(url.pathname!=='/'||url.hash||!record||record.origin!==url.origin||record.expires<now||record.expires>now+lifetime||!/^([a-f0-9]{64})$/.test(record.verifier)||record.tx!=='1'||url.searchParams.getAll('control_google').length!==1||url.searchParams.get('control_google')!==record.tx||url.searchParams.getAll('code').length!==1||url.searchParams.has('error')||url.searchParams.has('error_code'))throw Error('GOOGLE_ACCESS_DENIED');
 const code=url.searchParams.get('code');if(!code||code.length>512||!/^[A-Za-z0-9_-]+$/.test(code))throw Error('GOOGLE_ACCESS_DENIED');
 return {code,verifier:record.verifier};
}
