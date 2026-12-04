import {businessLabel} from "./business-display.mjs";
import React,{useState,useRef,useEffect} from "react";
import {request} from "./session.mjs";
import {queueRead,flushReads,pendingReads} from "./reminder-outbox.mjs";
import QRCode from "qrcode";
import {referralLink,readReferral} from "./referral-link.mjs";
const copy={
 fr:["Abonnement et parrainage","Consulter mon abonnement","Chambres en gestion","Montant mensuel","Échéance","Actif","Expiré ou suspendu","Renouveler","Mensuel","Annuel","Préparer le renouvellement","En attente de confirmation","Aucun paiement n’a été confirmé.","Mon code de parrainage","Filleuls qualifiés","Rattacher un code","Code du parrain","Indisponible","Réessayer","Historique des périodes","Récompenses","Rappels d’échéance","Le paiement devra être confirmé par le service de facturation."],
 en:["Subscription and referrals","View subscription","Managed rooms","Monthly amount","Expiry","Active","Expired or suspended","Renew","Monthly","Annual","Prepare renewal","Awaiting confirmation","No payment has been confirmed.","My referral code","Qualified referrals","Attach a code","Sponsor code","Unavailable","Try again","Period history","Rewards","Expiry reminders","Payment must be confirmed by the billing service."],ar:["الاشتراك والإحالات","عرض اشتراكي","الغرف المدارة","المبلغ الشهري","تاريخ الاستحقاق","نشط","منتهي أو موقوف","تجديد","شهري","سنوي","إعداد التجديد","بانتظار التأكيد","لم يتم تأكيد أي دفعة.","رمز الإحالة الخاص بي","الإحالات المؤهلة","ربط رمز","رمز المُحيل","غير متاح","إعادة المحاولة","سجل الفترات","المكافآت","تذكيرات الاستحقاق","يجب تأكيد الدفع من قسم الفوترة."],
 "ff-CM":["Joɓdi e ballal","Hollu joɓdi am","Cuɓi toppitaaɗi","Joɓdi lewru","Ñalngu timmugol","Huuwata","Timmii walla dartii","Hesɗitin","Lewru","Hitaande","Hebul hesɗitingol","Faddu tabbitinol","Joɓdi tabbitinaaka.","Kode ballal am","Ɓe tabbitinaaɓe","Jokkondir kode","Kode ballooɗo","Heɓotaako","Eto kadi","Aslol joɓdi","Njoɓdi ballal","Tintinol timmugol","Joɓdi foti tabbitineede."]
};
export function BillingPanel({locale,session,active=false,onSetup}:{locale:keyof typeof copy,session:any,active?:boolean,onSetup?:()=>void}){
 const t=copy[locale], [data,setData]=useState<any>(null),[intent,setIntent]=useState<any>(null),[cadence,setCadence]=useState("monthly"),[channel,setChannel]=useState("mtn_momo"),[code,setCode]=useState(()=>readReferral(window.location.href)),[mine,setMine]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const setup={fr:["Préparer votre premier abonnement","Enregistrez d’abord votre site et vos logements. Le montant sera calculé automatiquement à partir du patrimoine enregistré.","Configurer mon patrimoine","Souscrire","Abonnement non configuré. Contactez l’assistance si la configuration initiale est fermée.","Actualisation de l’abonnement…","Aucun logement enregistré. Ajoutez un logement avant de souscrire."],en:["Prepare your first subscription","Register your site and units first. The amount is calculated from the registered inventory.","Set up property","Subscribe","Subscription not configured. Contact support if initial setup is closed.","Loading subscription…","No registered units. Add a unit before subscribing."],"ff-CM":["Hebul joɓdi arande","Winndu nokku e cuuɗi tawo.","Hebul cuuɗi","Fuɗɗo joɓdi","Joɓdi hebulaaka. Jokku ballal.","Nana heɓa joɓdi…","Cuuɗi winndaaka."],ar:["إعداد اشتراكك الأول","سجّل موقعك ووحداتك أولاً. يُحسب المبلغ تلقائيًا من العقارات المسجلة.","إعداد العقارات","اشتراك","الاشتراك غير مهيأ. اتصل بالدعم إذا كان الإعداد الأولي مغلقًا.","جارٍ تحديث الاشتراك…","لا توجد وحدات مسجلة. أضف وحدة قبل الاشتراك."]}[locale];
 const [reference,setReference]=useState(""),[payer,setPayer]=useState(""),[occurred,setOccurred]=useState("");
 const declaration=locale==="en"?["Payment reference","Payer phone number","Payment time (Douala)","Submit declaration","Confirmed"]:locale==="ff-CM"?["Innol joɓdi","Limoore telefoon","Waktu joɓdi (Douala)","Neldu hollirde","Tabbitinaama"]:["Référence du paiement","Numéro du payeur","Date et heure du paiement (Douala)","Déclarer le paiement","Confirmé"];
 const details=locale==="en"?["Referral history","Pending","Qualified","Under review","Invalidated","Mark as read","Read","Monthly","Annual"]:locale==="ff-CM"?["Aslol ballal","Faddu","Tabbitinaama","Ena ƴeewtee","Ittinaama","Maandee jaŋngaama","Jaŋngaama","Lewru","Hitaande"]:["Historique des filleuls","En attente","Qualifié","En vérification","Invalidé","Marquer comme lu","Lu","Mensuel","Annuel"];
 const id=useRef<string|null>(null);
 const [queued,setQueued]=useState(0),[syncRejected,setSyncRejected]=useState(false);
 const live=useRef(true);const scope={organization_id:session.organization_id,member_id:session.member_id,device_id:session.device_id};
 const syncCopy=locale==="en"?["Your request is saved on this device and still needs to be sent.","Send again","Your request was not accepted. Refresh your subscription."]:locale==="ff-CM"?["Danndaama e kaɓirgol ngol — faddu neldugol","Eto neldugol kadi","Neldugol salaama."]:["Votre demande est enregistrée sur cet appareil. Elle reste à transmettre.","Envoyer à nouveau","Votre demande n’a pas été acceptée. Actualisez votre abonnement."];
 useEffect(()=>{live.current=true;pendingReads(scope).then(n=>{if(live.current)setQueued(n.length)}).catch(()=>{});return()=>{live.current=false}},[session.member_id,session.device_id,session.organization_id]);
 const retryRef=useRef<()=>void>(()=>{});retryRef.current=()=>{if(!busy&&queued>0)void syncRead()};
 useEffect(()=>{const online=()=>retryRef.current();window.addEventListener("online",online);const timer=setInterval(()=>{if(navigator.onLine)online()},15000);return()=>{window.removeEventListener("online",online);clearInterval(timer)}},[]);
 useEffect(()=>{if(queued>0&&navigator.onLine)retryRef.current()},[queued]);
 async function syncRead(deadline?:string){
  if(busy||session.expires_at<=Date.now())return;setBusy(true);setError(false);setSyncRejected(false);
  try{
   if(deadline)await queueRead(scope,deadline);
   const result=await flushReads(scope,()=>live.current&&session.expires_at>Date.now(),request);
   if(!live.current)return;
   setQueued((await pendingReads(scope)).length);setSyncRejected(result.rejected>0);
   if(result.acknowledged>0)setData(await request("billing_status"));
  }catch{if(live.current){try{setQueued((await pendingReads(scope)).length)}catch{};setError(true)}}finally{if(live.current)setBusy(false)}
 }

 const [qr,setQr]=useState(""),[shared,setShared]=useState(false);
 const share=locale==="en"?["Copy referral link","Referral QR","Link copied"]:locale==="ff-CM"?["Nattin jokkol ballal","QR ballal","Jokkol nattaama"]:["Copier le lien de parrainage","QR de parrainage","Lien copié"];
 useEffect(()=>{let live=true;setQr("");setShared(false);if(mine&&data?.active)QRCode.toDataURL(referralLink(mine),{width:512,margin:4,errorCorrectionLevel:"M"}).then((v:string)=>{if(live)setQr(v)}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[mine,data?.active]);
 useEffect(()=>{if(!mine||!data?.valid_until)return;const stop=()=>setMine(null);const delay=Math.max(0,Date.parse(data.valid_until)-Date.now());const timer=setTimeout(stop,Math.min(delay,2147483647));return()=>clearTimeout(timer)},[mine,data?.valid_until]);
 async function shareReferral(){if(busy||!mine)return;setBusy(true);setShared(false);try{const latest=await request("billing_referral_code");if(!latest.active||latest.code!==mine){setMine(null);return}await navigator.clipboard.writeText(referralLink(mine));setShared(true)}catch{setError(true)}finally{setBusy(false)}}

 const money=(n:number)=>new Intl.NumberFormat(locale==="ff-CM"?"fr-CM":locale).format(n)+" FCFA";
 const date=(s:string)=>new Date(s).toLocaleString(locale==="ff-CM"?"fr-CM":locale,{timeZone:"Africa/Douala"});
 async function run(action:string,body:any={}){
  if(busy)return;setBusy(true);setError(false);
  try{const r=await request(action,body);
   if(action==="billing_status"){setData(r);if(!r.active)setMine(null)}
   if(action==="billing_create_intent")setIntent(r.intent);
   if(action==="billing_declare_credit"){setIntent((i:any)=>i?{...i,status:r.status}:i);setReference("");setPayer("");setOccurred("");setData(await request("billing_status"));}
   if(action==="billing_referral_code")setMine(r.active?r.code:null);
   if(action==="billing_reminder_read"){setData(await request("billing_status"))}
   if(action==="billing_attach_referral"){setCode("");if(window.location.pathname==="/parrainage")history.replaceState(null,"","/");setData(await request("billing_status"))}
  }catch{setError(true)}finally{setBusy(false)}
 }
 useEffect(()=>{if(active)void run("billing_status")},[active]);
 return <section aria-label={t[0]}><h3>{t[0]}</h3><button disabled={busy} onClick={()=>void run("billing_status")}>{t[1]}</button>{busy&&!data&&<p role="status">{setup[5]}</p>}{data&&(data.configured?<><p>{data.active?t[5]:data.setup_open?setup[0]:t[6]}</p><p>{t[2]} : {data.rooms}</p><p>{t[3]} : {money(data.monthly_amount)}</p><p>{t[4]} : {data.valid_until?date(data.valid_until):"—"}</p>
 {data.setup_open&&data.rooms<1&&<p>{setup[6]} {onSetup&&<button type="button" onClick={onSetup}>{setup[2]}</button>}</p>}<h4>{data.setup_open?setup[3]:t[7]}</h4><select disabled={busy} aria-label={t[7]} value={cadence} onChange={e=>{setCadence(e.target.value);id.current=null;setIntent(null)}}><option value="monthly">{t[8]}</option>{data.annual_amount!==null&&<option value="annual">{t[9]} — {money(data.annual_amount)}</option>}</select>
 <select disabled={busy} aria-label="Mobile Money" value={channel} onChange={e=>{setChannel(e.target.value);id.current=null;setIntent(null)}}><option value="mtn_momo">MTN MoMo</option><option value="orange_money">Orange Money</option></select>
 <button disabled={busy||data.rooms<1||data.suspended} onClick={()=>{id.current??=crypto.randomUUID();void run("billing_create_intent",{request_id:id.current,cadence,channel})}}>{data.setup_open?setup[3]:t[10]}</button>{intent&&<div role="status"><p>{money(intent.amount)} — {intent.status==="pending"?t[11]:intent.status}</p><p>{intent.status==="pending"?t[12]:""}</p><p>{t[22]}</p>{intent.status==="pending"&&<form onSubmit={e=>{e.preventDefault();void run("billing_declare_credit",{intent_id:intent.id,reference,payer,occurred_at:new Date(occurred+":00+01:00").toISOString()})}}><label>{declaration[0]}<input disabled={busy} required maxLength={100} value={reference} onChange={e=>setReference(e.target.value.toUpperCase())}/></label><label>{declaration[1]}<input disabled={busy} required inputMode="numeric" maxLength={9} value={payer} onChange={e=>setPayer(e.target.value.replace(/\D/g,""))}/></label><label>{declaration[2]}<input disabled={busy} required type="datetime-local" value={occurred} onChange={e=>setOccurred(e.target.value)}/></label><button disabled={busy||reference.replace(/[^A-Z0-9]/g,"").length<6||!/^6\d{8}$/.test(payer)||!occurred}>{declaration[3]}</button></form>}</div>}
 <h4>{t[13]}</h4><button disabled={busy||!data.active} onClick={()=>void run("billing_referral_code")}>{t[13]}</button>{mine&&data.active&&<><code>{mine}</code>{qr&&<img alt={share[1]} src={qr} style={{width:180,maxWidth:"100%"}}/>}<button disabled={busy} onClick={()=>void shareReferral()}>{share[0]}</button>{shared&&<p role="status">{share[2]}</p>}</>}<p>{t[14]} : {data.referrals.qualified} — {data.referrals.progress}/3</p>
 <label>{t[16]}<input disabled={busy} value={code} maxLength={28} onChange={e=>setCode(e.target.value.toUpperCase())}/></label><button disabled={busy||!/^LYR-[A-F0-9]{24}$/.test(code)} onClick={()=>void run("billing_attach_referral",{code})}>{t[15]}</button>
 <h4>{details[0]}</h4>{data.referrals.members?.map((r:any,i:number)=><article key={r.attached_at+":"+i}><strong>{r.name}</strong><p>{date(r.attached_at)} — {details[({pending:1,qualified:2,review:3,invalidated:4} as any)[r.state]]}{r.cadence?" · "+details[r.cadence==="annual"?8:7]:""}</p>{r.qualified_at&&r.state==="qualified"&&<p>{date(r.qualified_at)}</p>}</article>)}
 <h4>{t[19]}</h4>{data.history.map((p:any)=><p key={p.starts_at}>{date(p.starts_at)} – {date(p.ends_at)} · {p.rooms} · {money(p.amount)}</p>)}
 <h4>{t[20]}</h4>{data.referrals.rewards.map((r:any)=><p key={r.wave}>{locale==="ar"?"مكافأة":locale==="en"?"Reward":locale==="ff-CM"?"Njoɓdi":"Récompense"} {r.wave} · {businessLabel(r.state,locale)}</p>)}
 <h4>{t[21]}</h4>{data.reminders.map((r:any)=><article key={r.deadline}><p>{date(r.deadline)} · {r.rooms} · {money(r.amount)}</p>{r.state==="sent"?<button disabled={busy} onClick={()=>void syncRead(r.deadline)}>{details[5]}</button>:<p>{details[6]}</p>}</article>)}</>:data.setup_open?<div><h4>{setup[0]}</h4><p>{setup[1]}</p>{onSetup&&<button type="button" onClick={onSetup}>{setup[2]}</button>}</div>:<p>{setup[4]}</p>)}{queued>0&&<div role="status"><p>{syncCopy[0]} ({queued})</p><button disabled={busy} onClick={()=>void syncRead()}>{syncCopy[1]}</button></div>}{syncRejected&&<p role="alert">{syncCopy[2]}</p>}{error&&<p role="alert">{t[18]}</p>}</section>
}
