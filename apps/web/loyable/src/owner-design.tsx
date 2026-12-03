import React,{useEffect,useState} from "react";
import {allocatedRentForDues,monthOf} from "./property-finance";
import "./owner-design.css";
type Locale="fr"|"en"|"ff-CM"|"ar";
const pages=["overview","housing","tenants","finance","documents","marketplace","maintenance","collaborators","subscription","profile"] as const;
export type OwnerPage=typeof pages[number];
const words={
fr:["Vue d’ensemble","Patrimoine","Locataires","Finances","Documents","Marketplace","Maintenance","Collaborateurs","Abonnement","Paramètres","Navigation bailleur","Plus","Tous les sites","Période","Actualiser","Chargement…","Informations indisponibles","Loyers attendus","Loyers encaissés hors avances","Reste à régler du mois","Logements sous bail","Évolution des encaissements","Actions prioritaires","Échéances en retard","Baux expirant dans les 30 jours","Voir les finances","Voir le patrimoine","Aucun historique disponible","Aucun logement enregistré","Ajouter un logement","Accès rapide"],
en:["Overview","Portfolio","Tenants","Finances","Documents","Marketplace","Maintenance","Team","Subscription","Settings","Landlord navigation","More","All sites","Period","Refresh","Loading…","Information unavailable","Expected rent","Rent collected excluding advances","Outstanding this month","Units leased","Collection history","Priority actions","Overdue rent","Leases ending within 30 days","View finances","View portfolio","No history available","No properties recorded","Add property","Quick access"],
"ff-CM":["Ƴeewtagol","Jawdi","Hoɗɓe","Ceede","Ɗereeji","Hollirde","Toppitagol","Gollidiiɓe","Abonnemaa","Teelte","Naatirgol jom suudu","Goɗɗi","Nokkuuji fuu","Lewru","Hesɗitin","Nana loowa…","Humpito heɓotaako","Njoɓdi tijjinaaɗi","Njoɓdi keɓaaɗi alaa yeeso","Ceede heddiiɗe lewru","Cuuɗi alugaaɗi","Aslol njoɓdi","Golle adanɗe","Njoɓdi ɓooyɗi","Konngol timmotoongol nder balɗe 30","Ƴeewto ceede","Ƴeewto jawdi","Aslol heɓotaako","Suudu winndaaka","Ɓeydu suudu","Naatirgol yaawngol"],
ar:["نظرة عامة","العقارات","المستأجرون","المالية","المستندات","السوق","الصيانة","الموظفون","الاشتراك","الإعدادات","تنقل المؤجر","المزيد","جميع المواقع","الفترة","تحديث","جار التحميل…","المعلومات غير متاحة","الإيجارات المتوقعة","الإيجارات المحصلة دون الدفعات المقدمة","المتبقي لهذا الشهر","الوحدات المؤجرة","تطور التحصيل","الإجراءات ذات الأولوية","الإيجارات المتأخرة","عقود تنتهي خلال 30 يوماً","عرض المالية","عرض العقارات","لا يوجد سجل","لا توجد عقارات مسجلة","إضافة عقار","وصول سريع"]
} as const;
const icons=["M3 10l9-7 9 7v11h-6v-7H9v7H3z","M5 21V3h14v18M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3","M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-2a7 7 0 0 1 14 0v2M17 4a4 4 0 0 1 0 7m2 3a5 5 0 0 1 3 5","M3 5h18v14H3zM3 9h18m-5 5h3","M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h8","M3 9l2-6h14l2 6M3 9h18v12H3zM9 21v-6h6v6","M14 7l3 3 4-4-3-3-4 4zM14 7L3 18l3 3 11-11","M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-2a8 8 0 0 1 16 0v2","M3 5h18v14H3zM3 10h18M7 15h4","M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"];
const hashFor=(page:OwnerPage)=>"#loyable-"+page;
function readPage():OwnerPage{const raw=window.location.hash.replace(/^#loyable-/,"");if(pages.includes(raw as OwnerPage))return raw as OwnerPage;const params=new URLSearchParams(window.location.search);return params.has("receipt")?"documents":params.has("due")?"finance":"overview"}
export function useOwnerPage():[OwnerPage,(page:OwnerPage)=>void]{
 const [page,setPage]=useState<OwnerPage>(readPage);
 useEffect(()=>{const sync=()=>setPage(readPage());window.addEventListener("hashchange",sync);window.addEventListener("popstate",sync);return()=>{window.removeEventListener("hashchange",sync);window.removeEventListener("popstate",sync)}},[]);
 const navigate=(next:OwnerPage)=>{if(next!==page){window.history.pushState(null,"",hashFor(next));setPage(next);window.scrollTo({top:0,behavior:"auto"})}};
 return [page,navigate];
}
export function ownerPageTitle(locale:Locale,page:OwnerPage){return words[locale][pages.indexOf(page)]}
function Icon({index}:{index:number}){return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[index]}/></svg>}
export function OwnerNavigation({locale,page,navigate}:{locale:Locale,page:OwnerPage,navigate:(page:OwnerPage)=>void}){
 const t=words[locale],[more,setMore]=useState(false);
 useEffect(()=>{if(!more)return;const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setMore(false)};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[more]);
 const link=(p:OwnerPage,i:number)=><a key={p} href={hashFor(p)} aria-current={page===p?"page":undefined} onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();setMore(false);navigate(p)}}><Icon index={i}/><span>{t[i]}</span></a>;
 return <nav className="owner-navigation" aria-label={t[10]}><div className="owner-nav-primary">{pages.slice(0,4).map(link)}</div><button type="button" className="owner-nav-more" aria-expanded={more} aria-controls="owner-more-links" data-current={pages.indexOf(page)>=4?"true":undefined} onClick={()=>setMore(v=>!v)}><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg><span>{t[11]}</span></button><div id="owner-more-links" className={"owner-nav-secondary "+(more?"is-open":"")}>{pages.slice(4).map((p,i)=>link(p,i+4))}</div></nav>
}
function dateInDouala(){return new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}
const shiftMonth=(month:string,offset:number)=>{const d=new Date(month+"-15T12:00:00Z");d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,7)};
const sum=(rows:any[],key:string)=>{const value=rows.reduce((a,r)=>a+Number(r[key]),0);return Number.isSafeInteger(value)?value:null};
export function OwnerOverview({locale,data,busy,error,refresh,navigate}:{locale:Locale,data:any,busy:boolean,error:boolean,refresh:()=>void,navigate:(page:OwnerPage)=>void}){
 const t=words[locale], [month,setMonth]=useState(()=>monthOf(new Date().toISOString())),[site,setSite]=useState("");
 const format=new Intl.NumberFormat(locale==="ff-CM"?"fr-CM":locale,{maximumFractionDigits:0});
 const money=(v:number|null)=>v===null?"—":format.format(v)+" FCFA";
 const numeric=(v:number|null)=>v===null?"—":format.format(v);
 let expected:number|null=null,received:number|null=null,remaining:number|null=null,occupied:number|null=null,units:number|null=null,late:number|null=null,ending:number|null=null,history:{month:string,value:number}[]=[];
 const today=dateInDouala(),limit=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
 try{
 if(!error&&data&&[data.units,data.leases,data.dues,data.payments].every(Array.isArray)){
 const ids=new Set<string>(data.units.filter((r:any)=>!site||r.site_id===site).map((r:any)=>r.id));
 const leases=data.leases.filter((r:any)=>ids.has(r.unit_id)),leaseIds=new Set(leases.map((r:any)=>r.id));
 const dues=data.dues.filter((r:any)=>leaseIds.has(r.lease_id)&&r.kind==="rent"),dueIds=new Set<string>(dues.map((r:any)=>r.id));
 const monthly=dues.filter((r:any)=>r.due_on.slice(0,7)===month),cash=data.payments.filter((r:any)=>!r.from_advance);
 expected=sum(monthly,"amount");received=allocatedRentForDues(cash,dueIds,month);if(!Number.isSafeInteger(received))received=null;
 remaining=sum(monthly,"balance");
 units=ids.size;occupied=new Set(leases.filter((r:any)=>r.starts_on.slice(0,7)<=month&&r.ends_on.slice(0,7)>=month).map((r:any)=>r.unit_id)).size;
 late=dues.filter((r:any)=>r.due_on<today&&Number(r.balance)>0).length;
 ending=leases.filter((r:any)=>r.ends_on>=today&&r.ends_on<=limit).length;
 history=Array.from({length:6},(_,i)=>{const m=shiftMonth(month,i-5);return {month:m,value:allocatedRentForDues(cash,dueIds,m)}}).filter(x=>Number.isSafeInteger(x.value)&&x.value>=0);
 }
 }catch{expected=received=remaining=occupied=units=late=ending=null;history=[]}
 const max=Math.max(1,...history.map(x=>x.value));
 const metrics=[[t[17],money(expected)],[t[18],money(received)],[t[19],money(remaining)],[t[20],occupied===null||units===null?"—":numeric(occupied)+" / "+numeric(units)]];
 return <div className="owner-overview"><div className="owner-toolbar"><label>{t[13]}<input type="month" value={month} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))setMonth(e.target.value)}}/></label><label>{t[12]}<select value={site} onChange={e=>setSite(e.target.value)}><option value="">{t[12]}</option>{(data?.sites??[]).map((r:any)=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button type="button" className="quiet" disabled={busy} onClick={refresh}>{busy?t[15]:t[14]}</button></div>
 {(error||expected===null&&!busy)&&<p role="status">{t[16]}</p>}
 <div className="owner-metrics" aria-busy={busy}>{metrics.map(([label,value],i)=><div key={label} className={i===2?"owner-metric outstanding":"owner-metric"}><span>{label}</span><strong>{value}</strong>{i===3&&occupied!==null&&units!==null&&units>0&&<progress value={occupied} max={units} aria-label={t[20]}/>}</div>)}</div>
 {units===0&&<p className="owner-empty">{t[28]} · <button className="quiet" onClick={()=>navigate("housing")}>{t[29]}</button></p>}
 <div className="owner-analysis"><section className="owner-history"><h2>{t[21]}</h2>{history.length===0?<p>{busy?t[15]:t[27]}</p>:<div className="owner-bars" role="list">{history.map(x=><div key={x.month} role="listitem"><span>{money(x.value)}</span><div className="owner-bar-track"><div style={{height:(x.value/max*100)+"%"}}/></div><time dateTime={x.month}>{x.month}</time></div>)}</div>}</section>
 <section className="owner-priorities"><h2>{t[22]}</h2><button type="button" className="quiet" onClick={()=>navigate("finance")}><span>{t[23]}<small>{t[25]}</small></span><strong>{numeric(late)}</strong></button><button type="button" className="quiet" onClick={()=>navigate("housing")}><span>{t[24]}<small>{t[26]}</small></span><strong>{numeric(ending)}</strong></button></section></div>
 <section className="owner-quick"><h2>{t[30]}</h2><div>{(["housing","tenants","finance","documents","marketplace","maintenance"] as const).map(p=><button type="button" className="quiet" key={p} onClick={()=>navigate(p)}><Icon index={pages.indexOf(p)}/>{ownerPageTitle(locale,p)}</button>)}</div></section></div>
}