import React,{useState,useEffect,useRef} from "react";
import "./owner-kanban.css";
type Locale="fr"|"en"|"ff-CM"|"ar";
const copy={
fr:["Pilotage","Patrimoine","Locataires","Finances","Documents","Services immobiliers","Profil","Tableau de bord","Loyers","Baux","Logements","Tous les sites","Rechercher","Actualiser","À venir","À encaisser","En retard","Soldés","Sous bail","Sans bail actif","Fin proche","Terminés","Données indisponibles","Chargement…","Aucun résultat","Fermer","Détails","Solde","Montant","Échéance","Site","Ouvrir la gestion","Période","État non déterminé","Tableau","Liste"],
en:["Overview","Portfolio","Tenants","Finances","Documents","Property services","Profile","Dashboard","Rent","Leases","Units","All sites","Search","Refresh","Upcoming","Due today","Overdue","Settled","Leased","No active lease","Ending soon","Ended","Data unavailable","Loading…","No results","Close","Details","Balance","Amount","Due date","Site","Open management","Period","Unknown state","Board","List"],
"ff-CM":["Ƴeewndo","Jawdi","Hoɗɓe","Ceede","Ɗerewol","Golleeji cuudi","Fiilde am","Ƴeewndo","Njoɓdi","Konngol","Cuuɗi","Nokkuuji fuu","Yiytu","Hesɗitin","Garoyay","Yoɓde","Ɓooyɗi","Yoɓaaɗi","E konngol","Alaa konngol","Timmirde ɓadii","Timmi","Heɓotaako","Nana loowa…","Alaa","Uddu","Humpito","Heddi","Keewal","Ñalngu","Nokku","Uddit","Lewru","Anndaaka","Ƴeewndo","Doggol"],
ar:["نظرة عامة","الممتلكات","المستأجرون","المالية","المستندات","الخدمات العقارية","الملف الشخصي","لوحة التحكم","الإيجارات","العقود","الوحدات","جميع المواقع","بحث","تحديث","قادمة","مستحقة اليوم","متأخرة","مسددة","مؤجرة","دون عقد نشط","قرب الانتهاء","منتهية","البيانات غير متاحة","جار التحميل…","لا نتائج","إغلاق","التفاصيل","الرصيد","المبلغ","الاستحقاق","الموقع","فتح الإدارة","الفترة","حالة غير معروفة","لوحة","قائمة"]} as const;
export const ownerRoutes=["loyable-overview","loyable-housing","loyable-tenants","loyable-finance","loyable-maintenance","loyable-listings","loyable-documents","loyable-collaborators","loyable-services","loyable-assistance","loyable-profile"] as const;
export type OwnerRoute=typeof ownerRoutes[number];
const menu={
 fr:["Accueil","Patrimoine","Locataires","Finances","Maintenance","Annonces","Documents","Collaborateurs","Services immobiliers","Assistance","Mon compte"],
 en:["Home","Portfolio","Tenants","Finances","Maintenance","Listings","Documents","Collaborators","Property services","Support","My account"],
 "ff-CM":["Jaɓɓorgo","Jawdi","Hoɗɓe","Ceede","Moƴƴitugol","Binndanɗe","Ɗereeji","Gollotooɓe","Golleeji cuudi","Ballal","Konte am"],
 ar:["الرئيسية","الممتلكات","المستأجرون","المالية","الصيانة","الإعلانات","المستندات","المتعاونون","الخدمات العقارية","الدعم","حسابي"]
} as const;
export const ownerRouteTitle=(route:OwnerRoute,locale:Locale)=>menu[locale][ownerRoutes.indexOf(route)];
const menuPaths=["M3 10l9-7 9 7v11h-6v-7H9v7H3z","M5 21V3h14v18M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3","M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2a7 7 0 0 1 14 0v2M17 4a4 4 0 1 0 0 7m2 3a5 5 0 0 1 3 5","M3 5h18v14H3zM3 9h18m-5 5h3","M14 6l4-4a6 6 0 0 1-8 8L3 17l4 4 7-7a6 6 0 0 0 8-8l-4 4z","M3 9l2-6h14l2 6M3 9v12h18V9M9 21v-7h6v7","M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h6","M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2a7 7 0 0 1 14 0v2M17 13v8m-4-4h8","M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z","M3 12a9 9 0 0 1 18 0v5h-4v-6h4M3 11h4v6H3zm14 8h-5","M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-2a8 8 0 0 1 16 0v2"];
type Kind="rent"|"lease"|"unit";
type Entry={id:string;title:string;site:string;subtitle:string;amount:number|null;balance:number|null;date:string;state:number};
const rows=(x:any):any[]=>Array.isArray(x)?x:[];
const dateKey=(date:Date)=>{const f=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);return ["year","month","day"].map(k=>f.find(p=>p.type===k)?.value).join("-")};
const numeric=(v:any)=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))?Number(v):null;
const dayValid=(v:any):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);
export function OwnerKanbanNav({locale,route,select}:{locale:Locale;route:OwnerRoute;select:(r:OwnerRoute)=>void}){
 return <nav className="ok-nav" aria-label={copy[locale][7]}>{ownerRoutes.map((r,i)=><a key={r} href={"#"+r} aria-current={route===r?"page":undefined} onClick={e=>{e.preventDefault();select(r)}}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={menuPaths[i]}/></svg>{ownerRouteTitle(r,locale)}</a>)}</nav>
}
export function OwnerKanban({locale,data,busy,error,refresh,kind,onManage,scope}:{locale:Locale;data:any;busy:boolean;error:boolean;refresh:()=>void;kind:Kind;onManage:()=>void;scope?:{month:string;site:string}}){
 const t=copy[locale],today=dateKey(new Date()),[site,S]=useState(""),[query,Q]=useState(""),[month,M]=useState(today.slice(0,7)),[list,L]=useState(false),[selected,D]=useState<string|null>(null);
 const fmt=new Intl.NumberFormat(locale==="ff-CM"?"fr-CM":locale,{maximumFractionDigits:0});
 const money=(v:number|null)=>v===null?"—":fmt.format(v)+" FCFA";
 const sites=rows(data?.sites),units=rows(data?.units),leases=rows(data?.leases),dues=rows(data?.dues);
 const names=new Map(sites.map(s=>[String(s.id),String(s.name??"—")])),um=new Map(units.map(u=>[String(u.id),u])),lm=new Map(leases.map(l=>[String(l.id),l]));
 const day30=dateKey(new Date(Date.now()+30*86400000));
 const available=!busy&&!error&&data&&Array.isArray(data.units)&&Array.isArray(data.leases)&&(kind!=="rent"||Array.isArray(data.dues));
 const entries:Entry[]=!available?[]:kind==="rent"?dues.filter(d=>d.kind==="rent"&&(!(scope?.month??month)||String(d.due_on??"").startsWith(scope?.month??month))).map(d=>{const l=lm.get(String(d.lease_id)),u=um.get(String(l?.unit_id)),balance=numeric(d.balance),date=String(d.due_on??"");return {id:String(d.id),title:String(u?.label??"—"),site:String(u?.site_id??""),subtitle:date,amount:numeric(d.amount),balance,date,state:balance===null||balance<0?4:balance===0?3:!dayValid(date)?4:date>today?0:date===today?1:2}}):kind==="lease"?leases.map(l=>{const u=um.get(String(l.unit_id)),start=l.starts_on,end=l.ends_on;return {id:String(l.id),title:String(u?.label??"—"),site:String(u?.site_id??""),subtitle:String(start??"—")+" / "+String(end??"—"),amount:numeric(l.monthly_rent),balance:null,date:String(end??""),state:l.closed_at?3:!dayValid(start)||!dayValid(end)||end<start?4:start>today?0:end<today?3:end<=day30?2:1}}):units.map(u=>{const ul=leases.filter(l=>l.unit_id===u.id),active=ul.find(l=>!l.closed_at&&dayValid(l.starts_on)&&dayValid(l.ends_on)&&l.starts_on<=today&&l.ends_on>=today);const uncertain=ul.some(l=>!l.closed_at&&(!dayValid(l.starts_on)||!dayValid(l.ends_on)));const profile=rows(data.unit_profiles).find(p=>p.unit_id===u.id);return {id:String(u.id),title:String(u.label??"—"),site:String(u.site_id??""),subtitle:String(profile?.neighborhood??""),amount:numeric(active?.monthly_rent),balance:null,date:String(active?.ends_on??""),state:active?active.ends_on<=day30?2:1:uncertain?3:0}});
 const labels=kind==="rent"?[t[14],t[15],t[16],t[17],t[33]]:kind==="lease"?[t[14],t[18],t[20],t[21],t[33]]:[t[19],t[18],t[20],t[33]];
 const colors=kind==="rent"?["future","due","late","done","unknown"]:kind==="lease"?["future","done","due","unknown","unknown"]:["future","done","due","unknown"];
 const filterSite=scope?.site??site;
 const filtered=entries.filter(e=>(!filterSite||e.site===filterSite)&&[e.title,e.subtitle,names.get(e.site)??""].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const item=filtered.find(e=>e.id===selected);
 const origin=useRef<HTMLButtonElement|null>(null),closeRef=useRef<HTMLButtonElement|null>(null);
 const dismiss=()=>{D(null);requestAnimationFrame(()=>origin.current?.focus())};
 useEffect(()=>{if(item)closeRef.current?.focus()},[item?.id]);
 useEffect(()=>{if(!item)D(null)},[item?.id]);
 useEffect(()=>{if(!selected)return;const key=(e:KeyboardEvent)=>{if(e.key==="Escape")dismiss()};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[selected]);
 const card=(e:Entry)=><button key={e.id} type="button" className="ok-item" aria-expanded={selected===e.id} onClick={event=>{origin.current=event.currentTarget;D(e.id)}}><strong>{e.title}</strong><small>{names.get(e.site)??"—"}{e.subtitle?" · "+e.subtitle:""}</small>{e.amount!==null&&<b>{money(kind==="rent"?e.balance:e.amount)}</b>}</button>;
 return <section className="ok-board" aria-label={kind==="rent"?t[8]:kind==="lease"?t[9]:t[10]}>
 <header><h2>{kind==="rent"?t[8]:kind==="lease"?t[9]:t[10]}</h2><div className="ok-actions"><button className="quiet" type="button" onClick={refresh} disabled={busy}>{t[13]}</button><button type="button" onClick={onManage}>{t[31]}</button></div></header>
 <div className="ok-filters"><input aria-label={t[12]} placeholder={t[12]} value={query} onChange={e=>Q(e.target.value)}/>{!scope&&<select aria-label={t[30]} value={site} onChange={e=>S(e.target.value)}><option value="">{t[11]}</option>{sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>}{!scope&&kind==="rent"&&<input type="month" aria-label={t[32]} value={month} onChange={e=>M(e.target.value)}/>}<div className="ok-switch"><button type="button" aria-pressed={!list} onClick={()=>L(false)}>{t[34]}</button><button type="button" aria-pressed={list} onClick={()=>L(true)}>{t[35]}</button></div></div>
 {!available?<p role="status">{busy?t[23]:t[22]}</p>:<div className={"ok-columns"+(list?" ok-list":"")}>{labels.map((label,i)=>{const group=filtered.filter(e=>e.state===i);return <div className={"ok-column ok-"+colors[i]} key={i}><h3>{label}<span>{group.length}</span></h3>{group.length?group.map(card):<p>{t[24]}</p>}</div>})}</div>}
 {item&&<aside className="ok-detail" aria-label={t[26]}><header><h3>{item.title}</h3><button ref={closeRef} className="quiet" onClick={dismiss}>{t[25]}</button></header><p>{labels[item.state]}</p><dl><dt>{t[30]}</dt><dd>{names.get(item.site)??"—"}</dd><dt>{t[28]}</dt><dd>{money(item.amount)}</dd>{kind==="rent"&&<><dt>{t[27]}</dt><dd>{money(item.balance)}</dd></>}<dt>{t[29]}</dt><dd>{item.date||"—"}</dd></dl><button onClick={()=>{D(null);onManage()}}>{t[31]}</button></aside>}
 </section>
}
