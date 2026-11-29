import React,{useEffect,useRef,useState} from "react";
import QRCode from "qrcode";
import {request} from "./session.mjs";
export const TENANT_ENTRY="https://loyable.naxa.cm/locataire";
import {LandlordQrPanel,initialLandlordCode} from "./landlord-qr";
const copy={fr:["Accès locataires","Nom du locataire","Site autorisé","Créer un compte personnel","Rattacher un locataire existant","Identifiant LOYABLE du locataire","Envoyer une invitation","Afficher les rattachements","Terminer le rattachement","Confirmer la fin du rattachement ?","QR universel LOYABLE Locataire","Partager le lien universel","Identifiant et mot de passe temporaire","Remettre uniquement au locataire vérifié.","Masquer définitivement","Demande non aboutie","Mes rattachements","Accepter","Refuser","En attente","Actif","Refusé","Terminé","Invitation enregistrée","Aucun rattachement"],
en:["Tenant access","Tenant name","Authorized site","Create personal account","Link an existing tenant","Tenant LOYABLE ID","Send invitation","Show memberships","End membership","Confirm ending this membership?","Universal LOYABLE Tenant QR","Share universal link","ID and temporary password","Hand only to the verified tenant.","Hide permanently","Request unsuccessful","My memberships","Accept","Decline","Pending","Active","Declined","Ended","Invitation registered","No memberships"],
"ff-CM":["Naatugol jooɗiiɓe","Innde jooɗiiɗo","Nokkuure yamiraande","Sos konte keeriiɗe","Jokkondir jooɗiiɗo","Innol LOYABLE","Neldu noddaango","Hollu jokke","Haaytu jokkol","Tabbitin haaytingol?","QR LOYABLE jooɗiiɓe","Lollin jokkol","Innol e finnde arande","Hokku jooɗiiɗo ƴeewtaaɗo tan.","Suuɗu haa abada","Gollal ngal timmaaki","Jokke am","Jaɓu","Sala","Ena sabbii","Huuwata","Salaama","Timmii","Noddaango neldaama","Alaa jokkol"]};
function MembershipPanel({session,locale,owner}:{session?:any,locale:keyof typeof copy,owner:boolean}){
 const t=copy[locale],[name,setName]=useState(""),[identifier,setIdentifier]=useState(""),[site,setSite]=useState(""),[rows,setRows]=useState<any[]|null>(null),[secret,setSecret]=useState<any>(null),[qr,setQr]=useState(""),[busy,setBusy]=useState(false),[msg,setMsg]=useState(""),[ending,setEnding]=useState("");
 const [focus,setFocus]=useState(()=>owner?"":initialLandlordCode()),[focused,setFocused]=useState<boolean|null>(null);
 const generation=useRef(0),live=useRef(true),states:any={pending:t[19],active:t[20],declined:t[21],ended:t[22]};
 useEffect(()=>{live.current=true;const clear=()=>{if(document.visibilityState==="hidden"){generation.current++;setSecret(null);setEnding("")}};document.addEventListener("visibilitychange",clear);if(owner)QRCode.toDataURL(TENANT_ENTRY,{errorCorrectionLevel:"M",width:240,margin:4}).then((v:string)=>{if(live.current)setQr(v)}).catch(()=>{});return()=>{live.current=false;generation.current++;document.removeEventListener("visibilitychange",clear)}},[owner]);
 useEffect(()=>{if(!secret)return;const timer=setTimeout(()=>setSecret(null),60000);return()=>clearTimeout(timer)},[secret]);
 async function run(action:string,body:any={},scope=focus){
  if(busy)return;const g=generation.current;setBusy(true);setMsg("");
  try{const r=await request(action,action==="tenant_memberships"&&scope?{...body,landlord_code:scope}:body);if(!live.current||g!==generation.current)return;
   if(action==="tenant_create"){setSecret(r);setName("");setRows(null)}
   else if(action==="tenant_list"||action==="tenant_memberships"){setRows(r.memberships);setFocused(typeof r.focused==="boolean"?r.focused:null)}
   else {if(action==="tenant_invite"){setIdentifier("");setMsg(t[23])}setEnding("");const fresh=await request(owner?"tenant_list":"tenant_memberships",!owner&&scope?{landlord_code:scope}:{});if(live.current&&g===generation.current)setRows(fresh.memberships)}
  }catch{if(live.current&&g===generation.current)setMsg(t[15])}finally{if(live.current)setBusy(false)}
 }
 useEffect(()=>{if(!owner)void run("tenant_memberships")},[owner]);
 return <section aria-label={owner?t[0]:t[16]}><h3>{owner?t[0]:t[16]}</h3>
 {owner&&<><LandlordQrPanel locale={locale}/><h4>{t[10]}</h4>{qr&&<img src={qr} width="240" height="240" alt={t[10]}/>}<p><a href={TENANT_ENTRY}>{TENANT_ENTRY}</a></p><button onClick={()=>navigator.clipboard.writeText(TENANT_ENTRY).catch(()=>setMsg(t[15]))}>{t[11]}</button></>}
 {!owner&&focus&&<><p>{focused===false?(locale==="en"?"No matching membership.":locale==="ff-CM"?"Alaa jokkol.":"Aucun rattachement correspondant."):(locale==="en"?"Landlord workspace":"Espace de ce bailleur")}</p><button disabled={busy} onClick={()=>{setFocus("");setFocused(null);history.replaceState(null,"","/locataire");void run("tenant_memberships",{},"")}}>{locale==="en"?"Show all memberships":locale==="ff-CM"?"Hollu jokke fof":"Voir tous mes rattachements"}</button></>}{secret?<div role="status"><h4>{t[12]}</h4><p>{t[13]}</p><p>{secret.login_id}</p><code>{secret.temporary_password}</code><button onClick={()=>setSecret(null)}>{t[14]}</button></div>:<>
 {owner&&<><label>{t[2]}<select aria-label={t[2]} value={site} onChange={e=>setSite(e.target.value)}><option value="">—</option>{session.sites.map((s:any)=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label><form onSubmit={e=>{e.preventDefault();void run("tenant_create",{display_name:name.trim(),site_id:site})}}><label>{t[1]}<input maxLength={120} required value={name} onChange={e=>setName(e.target.value)}/></label><button disabled={busy||!site||!name.trim()}>{t[3]}</button></form><form onSubmit={e=>{e.preventDefault();void run("tenant_invite",{identifier,site_id:site})}}><h4>{t[4]}</h4><label>{t[5]}<input value={identifier} onChange={e=>setIdentifier(e.target.value.toUpperCase())}/></label><button disabled={busy||!site||!/^LY-[A-Z0-9]{4,12}$/.test(identifier)}>{t[6]}</button></form></>}
 <button disabled={busy} onClick={()=>void run(owner?"tenant_list":"tenant_memberships")}>{t[7]}</button>
 {rows?.length===0&&<p>{t[24]}</p>}
 {rows?.map(r=><article key={r.id} data-testid={"membership-"+r.id}><p>{owner?[r.login_id,r.display_name].filter(Boolean).join(" — "):r.landlord_name} — {r.site_name} — {states[r.state]}</p>
 {!owner&&r.state==="pending"&&<><button disabled={busy} onClick={()=>void run("tenant_membership_accept",{membership_id:r.id})}>{t[17]}</button><button disabled={busy} onClick={()=>void run("tenant_membership_decline",{membership_id:r.id})}>{t[18]}</button></>}
 {(r.state==="active"||owner&&r.state==="pending")&&<button disabled={busy} onClick={()=>setEnding(r.id)}>{t[8]}</button>}
 {ending===r.id&&<><p>{t[9]}</p><button disabled={busy} onClick={()=>void run("tenant_membership_end",{membership_id:r.id})}>{t[8]}</button><button onClick={()=>setEnding("")}>×</button></>}
 </article>)}</>}{msg&&<p role="status">{msg}</p>}</section>
}
export function TenantAccounts({session,locale}:{session:any,locale:keyof typeof copy}){return <MembershipPanel owner session={session} locale={locale}/>}
export function TenantMemberships({locale}:{locale:keyof typeof copy}){return <MembershipPanel owner={false} locale={locale}/>}
