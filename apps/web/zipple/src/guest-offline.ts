// QR browsing and basket only. No guest credential, raw QR, table/session ID, notes or receipt on disk.
const PREFIX="zipple-guest-draft-v1:";
export const GUEST_DRAFT_TTL=24*60*60*1000;
type Cart=Record<string,number>;
type Choices=Record<string,Record<string,string>>;
const validId=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v)&&!["__proto__","prototype","constructor"].includes(v);
const label=(v:unknown,max=160)=>typeof v==="string"?v.slice(0,max):"";
const amount=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&Math.abs(v)<=1_000_000_000;
const arr=(v:unknown,max:number):any[]=>Array.isArray(v)?v.slice(0,max):[];
export async function guestDraftScope(qr:string,demo:boolean,space:string){
 if(demo)return PREFIX+"demo-"+(space==="snack_bar"?"snack":"restaurant");
 if(!/^[a-f0-9]{64}$/.test(qr))throw Error("INVALID_QR");
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ZIPPLE:guest-draft:v1:"+qr));
 return PREFIX+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")
}
export function publicMenuProjection(raw:any){
 if(!raw||!["restaurant","snack_bar"].includes(raw.space)||!["table","counter","pickup"].includes(raw.channel)||!Array.isArray(raw.menu)||raw.menu.length>500)return null;
 const menu=raw.menu.filter((i:any)=>validId(i?.id)&&typeof i.name==="string"&&amount(i.price_xaf)&&i.price_xaf>=0).map((i:any)=>({
  id:i.id,name:label(i.name),price_xaf:i.price_xaf,category:label(i.category),subcategory:label(i.subcategory),post:label(i.post,32),variant:label(i.variant),sale_unit:label(i.sale_unit),description:label(i.description,500),prep_minutes:amount(i.prep_minutes)?Math.max(0,i.prep_minutes):0,available:i.available===true,low:i.low===true,
  components:arr(i.components,50).filter(c=>typeof c?.name==="string"&&amount(c.qty)).map(c=>({name:label(c.name),qty:c.qty})),
  groups:arr(i.groups,30).filter(g=>validId(g?.id)).map(g=>({id:g.id,name:label(g.name),required:g.required===true,options:arr(g.options,100).filter(o=>validId(o?.component_id)&&amount(o.delta_xaf??0)).map(o=>({component_id:o.component_id,name:label(o.name),available:o.available===true,delta_xaf:o.delta_xaf??0}))}))
 }));
 // Deliberately omit site_id, table_session_id and table_label: never submit cached menu.
 return {space:raw.space,channel:raw.channel,site_name:label(raw.site_name),menu}
}
export function cleanGuestDraft(cart:unknown,choices:unknown):{cart:Cart;choices:Choices}{
 const result:Cart=Object.create(null),opts:Choices=Object.create(null);
 if(cart&&typeof cart==="object"&&!Array.isArray(cart))for(const [id,n] of Object.entries(cart).slice(0,500))if(validId(id)&&typeof n==="number"&&Number.isSafeInteger(n)&&n>0&&n<=1000)result[id]=n;
 if(choices&&typeof choices==="object"&&!Array.isArray(choices))for(const [id,g] of Object.entries(choices).slice(0,500)){
  if(!validId(id)||!result[id]||!g||typeof g!=="object"||Array.isArray(g))continue;
  opts[id]=Object.fromEntries(Object.entries(g).slice(0,30).filter(([k,v])=>validId(k)&&validId(v))) as Record<string,string>
 }
 return {cart:result,choices:opts}
}
export function readGuestDraft(scope:string,now=Date.now(),store:Storage=localStorage){
 const raw=store.getItem(scope);if(!raw||raw.length>1_500_000)return null;
 try{const r=JSON.parse(raw);if(r.version!==1||!Number.isSafeInteger(r.savedAt)||r.savedAt>now||now-r.savedAt>GUEST_DRAFT_TTL){store.removeItem(scope);return null}
  const menu=publicMenuProjection(r.menu);if(!menu)return null;return {menu,...cleanGuestDraft(r.cart,r.choices),savedAt:r.savedAt}
 }catch{return null}
}
export function writeGuestDraft(scope:string,menu:unknown,cart:Cart,choices:Choices,savedAt:number,store:Storage=localStorage){
 const safe=publicMenuProjection(menu);if(!safe||!Number.isSafeInteger(savedAt))throw Error("DRAFT_MENU_INVALID");
 const json=JSON.stringify({version:1,savedAt,menu:safe,...cleanGuestDraft(cart,choices)});if(json.length>1_500_000)throw Error("DRAFT_STORAGE_LIMIT");
 store.setItem(scope,json)
}
export function readGuestPending(scope:string,store:Storage=localStorage){return store.getItem(scope+":pending")!==null}
export function markGuestPending(scope:string,requestId:string,store:Storage=localStorage){if(!validId(requestId))throw Error("DRAFT_REQUEST_INVALID");if(readGuestPending(scope,store))throw Error("PREVIOUS_ORDER_UNCONFIRMED");store.setItem(scope+":pending",requestId)}
export async function reserveGuestSubmission(scope:string,requestId:string){const reserve=()=>markGuestPending(scope,requestId);if(!navigator.locks)throw Error("SAFE_SUBMISSION_LOCK_UNAVAILABLE");await navigator.locks.request(scope+":submission",reserve)}
export function clearGuestPending(scope:string,store:Storage=localStorage){store.removeItem(scope+":pending")}
export function clearGuestDraft(scope:string,store:Storage=localStorage){store.removeItem(scope)}
