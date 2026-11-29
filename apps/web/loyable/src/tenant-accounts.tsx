import React,{useEffect,useRef,useState} from "react";
import QRCode from "qrcode";
import {request} from "./session.mjs";
const pattern=/^[a-f0-9]{64}$/;
export function readTenantEntry(value?:string):string{
 if(value!==undefined&&pattern.test(value.trim()))return value.trim();
 try{const u=new URL(value??window.location.href);const token=new URLSearchParams(u.hash.slice(1)).get("tenant")??"";if(value===undefined&&u.hash.startsWith("#tenant="))history.replaceState(null,"",u.pathname+u.search);return u.origin===window.location.origin&&u.pathname==="/"&&!u.search&&!u.username&&!u.password&&pattern.test(token)?token:""}catch{return ""}
}
const copy={fr:["Accès locataires","Nom du locataire","Site autorisé","Créer l’accès locataire","Afficher les locataires","Renouveler le lien","Révoquer le lien","Lien privé — à remettre au locataire vérifié","Le lien ne suffit pas : l’identifiant et le mot de passe sont nécessaires.","Copier le lien","Masquer définitivement","Actif","Révoqué","Demande non aboutie","Confirmer la révocation de cet accès ?","QR privé locataire"],
en:["Tenant access","Tenant name","Authorized site","Create tenant access","Show tenants","Rotate link","Revoke link","Private link — hand to the verified tenant","The link alone is insufficient: ID and password are required.","Copy link","Hide permanently","Active","Revoked","Request unsuccessful","Confirm revocation of this access?","Private tenant QR"],
"ff-CM":["Naatugol jooɗiiɓe","Innde jooɗiiɗo","Nokkuure yamiraande","Sos naatugol","Hollu jooɗiiɓe","Waylu jokkol","Ittu jokkol","Jokkol suturo","Innol e finnde ena waɗɗii.","Nattin jokkol","Suuɗu haa abada","Huuwata","Ittinaama","Gollal ngal timmaaki","Tabbitin ittugol?","QR jooɗiiɗo"]};
export function TenantAccounts({session,locale}:{session:any,locale:keyof typeof copy}){
 const t=copy[locale],[name,setName]=useState(""),[site,setSite]=useState(""),[rows,setRows]=useState<any[]|null>(null),[secret,setSecret]=useState<any>(null),[qr,setQr]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(false),[revoke,setRevoke]=useState<string|null>(null);
 const live=useRef(true),gen=useRef(0);const link=secret?window.location.origin+"/#tenant="+secret.entry_token:"";
 useEffect(()=>{live.current=true;const clear=()=>{if(document.visibilityState==="hidden"){gen.current++;setSecret(null);setQr("");setRevoke(null);setRows(null)}};document.addEventListener("visibilitychange",clear);return()=>{live.current=false;gen.current++;document.removeEventListener("visibilitychange",clear)}},[]);
 useEffect(()=>{setQr("");if(!link)return;let active=true;QRCode.toDataURL(link,{errorCorrectionLevel:"M",width:240,margin:4}).then((image:string)=>{if(active)setQr(image)}).catch(()=>{if(active)setError(true)});const timer=setTimeout(()=>setSecret(null),60000);return()=>{active=false;clearTimeout(timer)}},[link]);
 async function run(action:string,body:any={}){
  if(busy)return;const turn=gen.current;setBusy(true);setError(false);
  try{const r=await request(action,body);if(!live.current||turn!==gen.current)return;
   if(action==="tenant_list")setRows(r.tenants);
   else if(action==="tenant_link_revoke"){setRevoke(null);setRows(null)}
   else{setSecret(r);setName("");setSite("");setRows(null)}
  }catch{if(live.current&&turn===gen.current)setError(true)}finally{if(live.current)setBusy(false)}
 }
 return <section aria-label={t[0]}><h3>{t[0]}</h3>{secret?<div role="status"><h4>{t[7]}</h4><p>{t[8]}</p>{secret.login_id&&<p>{secret.login_id} — {secret.temporary_password}</p>}{qr&&<img width="240" height="240" src={qr} alt={t[15]}/>}<p style={{overflowWrap:"anywhere"}}>{link}</p><button onClick={()=>navigator.clipboard.writeText(link).catch(()=>setError(true))}>{t[9]}</button><button onClick={()=>setSecret(null)}>{t[10]}</button></div>:<><form onSubmit={e=>{e.preventDefault();void run("tenant_create",{display_name:name,site_id:site})}}><label>{t[1]}<input value={name} maxLength={120} required onChange={e=>setName(e.target.value)}/></label><label>{t[2]}<select aria-label={t[2]} value={site} required onChange={e=>setSite(e.target.value)}><option value="">—</option>{session.sites.map((s:any)=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><button disabled={busy||!name.trim()||!site}>{t[3]}</button></form><button disabled={busy} onClick={()=>void run("tenant_list")}>{t[4]}</button>{rows?.map(row=><div key={row.id} data-testid={"tenant-row-"+row.id}><p>{row.display_name} — {row.login_id} — {row.link_active?t[11]:t[12]}</p><button disabled={busy} onClick={()=>void run("tenant_link_rotate",{tenant_id:row.id})}>{t[5]}</button>{row.link_active&&<button disabled={busy} onClick={()=>setRevoke(row.id)}>{t[6]}</button>}{revoke===row.id&&<><p>{t[14]}</p><button disabled={busy} onClick={()=>void run("tenant_link_revoke",{tenant_id:row.id})}>{t[6]}</button><button onClick={()=>setRevoke(null)}>×</button></>}</div>)}</>}{error&&<p role="alert">{t[13]}</p>}</section>
}
