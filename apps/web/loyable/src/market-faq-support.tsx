import React,{useEffect,useRef,useState,useCallback} from "react";
import {request} from "./session.mjs";
import {useMarketRotation} from "./market-hero-slideshow";
type Locale="fr"|"en"|"ar"|"ff-CM";
type Message={id:string;body:string;created_at?:string};
const copy:Record<Locale,string[]>={
fr:["Besoin d’assistance ?","NAXA est ici !","Parler à un conseiller…","Support client NAXA","Fermer","Vérification de l’accès…","Connectez-vous à votre compte LOYABLE pour échanger avec le support NAXA.","Se connecter","Sujet","Votre message","Envoyer","Demande enregistrée dans LOYABLE. En attente de confirmation NAXA.","Demande reçue par NAXA.","Le support n’a pas confirmé cette opération. Réessayez.","Actualiser","Conversation clôturée.","Ne saisissez aucun mot de passe, code PIN ou code de validation."],
en:["Need assistance?","NAXA is here!","Talk to an adviser…","NAXA customer support","Close","Checking access…","Sign in to your LOYABLE account to talk to NAXA support.","Sign in","Subject","Your message","Send","Request saved in LOYABLE. Awaiting NAXA acknowledgement.","Request received by NAXA.","Support has not confirmed this operation. Try again.","Refresh","Conversation closed.","Do not enter passwords, PINs or verification codes."],
ar:["هل تحتاج إلى مساعدة؟","NAXA هنا!","تحدث إلى مستشار…","دعم عملاء NAXA","إغلاق","جارٍ التحقق من الوصول…","سجّل الدخول إلى حساب LOYABLE للتواصل مع دعم NAXA.","تسجيل الدخول","الموضوع","رسالتك","إرسال","تم تسجيل الطلب في LOYABLE. بانتظار تأكيد NAXA.","تم الاستلام لدى NAXA.","لم يتم تأكيد العملية. حاول مرة أخرى.","تحديث","تم إغلاق المحادثة.","لا تدخل كلمات المرور أو الأرقام السرية أو رموز التحقق."],
"ff-CM":["A sokli ballal?","NAXA ena ɗoo!","Yeewtidu e ballitoowo…","Ballal NAXA","Uddu","Ƴeewtagol naatgol…","Naat e konte LOYABLE maa ngam jokkondirde e ballal NAXA.","Naat","Tiitoonde","Ɓatakuru maa","Neldu","Ɗaɓɓitannde winnditaama e LOYABLE. Faddu tabbitinol NAXA.","NAXA jaɓii ɗaɓɓitannde.","Gollal tabbitinaaka. Ƴeewto kadi.","Hesɗitin","Yeewtere uddiima.","Hoto winndu PIN, kelme suuɗiiɗe walla kod tabbitinol."]};
const call=async(operation:string,input:Record<string,unknown>={})=>{const r=await request("property_workspace",{operation,input});if(!r?.ok||!r.data)throw Error("unconfirmed");return r.data};
export function MarketFaqSupport({locale,paused}:{locale:Locale;paused:boolean}){
 const t=copy[locale],index=useMarketRotation(5000,3,paused);
 const [open,setOpen]=useState(false),[access,setAccess]=useState<"checking"|"ready"|"login"|"error">("checking"),[subject,setSubject]=useState(""),[message,setMessage]=useState(""),[ticket,setTicket]=useState<string|null>(null),[central,setCentral]=useState(false),[closed,setClosed]=useState(false),[messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const pending=useRef<{key:string;id:string}|null>(null),lock=useRef(false),launcher=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null),epoch=useRef(0);
 const resetAccess=useCallback(()=>{setAccess("login");setTicket(null);setMessages([]);setCentral(false);setClosed(false);setSubject("");setMessage("");pending.current=null},[]);
 const read=useCallback(async(id:string|null,version:number)=>{
  try{
   const list=await call("n6_support_list");if(epoch.current!==version)return;
   if(!Array.isArray(list.rows))throw Error("invalid");
   setAccess("ready");
   if(id){const row=list.rows.find((x:any)=>x.id===id);if(!row){setTicket(null);setMessages([]);setCentral(false);setClosed(false);throw Error("missing_ticket")};const result=await call("n6_support_messages",{ticket_id:id});if(epoch.current!==version)return;if(!Array.isArray(result.rows))throw Error("invalid");setCentral(typeof row.central_ref==="string"&&row.central_ref.length>0);setClosed(row.state==="closed");setMessages(result.rows.filter((x:any)=>x.internal===false&&typeof x.id==="string"&&typeof x.body==="string"))}
  }catch(e:any){if(epoch.current!==version)return;if(e?.status===401||e?.status===403){resetAccess()}else{setAccess("error");setError(true)}}
 },[resetAccess]);
 useEffect(()=>{if(!open)return;const version=++epoch.current;setAccess("checking");setError(false);void read(ticket,version);const timer=window.setInterval(()=>{if(ticket&&!lock.current)void read(ticket,version)},6000);return()=>{++epoch.current;window.clearInterval(timer)}},[open,ticket,read]);
 useEffect(()=>{if(open)panel.current?.focus()},[open]);
 function close(){setOpen(false);launcher.current?.focus()}
 async function send(e:React.FormEvent){e.preventDefault();if(lock.current||access!=="ready"||closed||!message.trim()||(!ticket&&subject.trim().length<3))return;lock.current=true;setBusy(true);setError(false);const version=epoch.current;const key=JSON.stringify([ticket,subject.trim(),message.trim()]);if(pending.current?.key!==key)pending.current={key,id:crypto.randomUUID()};const id=pending.current.id;
  try{const r=ticket?await call("n6_support_reply",{event_id:id,ticket_id:ticket,message:message.trim(),internal:false}):await call("n6_support_create",{event_id:id,category:"technical",subject:subject.trim(),message:message.trim()});if(r.id!==id)throw Error("unconfirmed");if(epoch.current!==version)return;pending.current=null;setMessage("");if(!ticket){setSubject("");setTicket(id)}else await read(ticket,version)}
  catch(e:any){if(epoch.current===version){if(e?.status===401||e?.status===403)resetAccess();else setError(true)}}finally{lock.current=false;setBusy(false)}
 }
 return <div className="market-faq-support"><button ref={launcher} type="button" className="market-faq-support-launch" aria-label={t[3]} aria-expanded={open} aria-controls="market-faq-support-panel" onClick={()=>open?close():setOpen(true)}><svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2.3" aria-hidden="true"><path d="M13 12h22a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H23l-9 7v-7h-1a5 5 0 0 1-5-5V17a5 5 0 0 1 5-5Z" strokeLinejoin="round"/><circle cx="17" cy="24" r="1.4" fill="currentColor"/><circle cx="24" cy="24" r="1.4" fill="currentColor"/><circle cx="31" cy="24" r="1.4" fill="currentColor"/></svg></button><div className="market-faq-support-caption"><span key={locale+"-"+index} className="market-support-title-current">{t[index]}</span>{t.slice(0,3).map(x=><span key={x} className="market-support-title-measure" aria-hidden="true">{x}</span>)}</div>
 {open&&<section id="market-faq-support-panel" className="market-faq-support-panel" ref={panel} tabIndex={-1} aria-label={t[3]} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();close()}}}><header><strong>{t[3]}</strong><button type="button" aria-label={t[4]} onClick={close}>×</button></header><div className="market-support-body">
 {access==="checking"&&<p role="status">{t[5]}</p>}
 {access==="login"&&<><p>{t[6]}</p><a href="/">{t[7]}</a><a href="https://wa.me/237681972237" target="_blank" rel="noopener noreferrer">{({fr:"Contacter NAXA sur WhatsApp sans compte LOYABLE",en:"Contact NAXA on WhatsApp without a LOYABLE account",ar:"تواصل مع NAXA عبر WhatsApp دون حساب LOYABLE","ff-CM":"Jokkondir e NAXA e WhatsApp tawa alaa konte LOYABLE"})[locale]}</a></>}
 {access==="error"&&<button type="button" onClick={()=>{setAccess("checking");setError(false);void read(ticket,epoch.current)}}>{t[15]}</button>}
 {access==="ready"&&<>{ticket&&<><p role="status">{central?t[13]:t[12]}</p><div className="market-support-messages" role="log" aria-live="polite">{messages.map(m=><p key={m.id}>{m.body}</p>)}</div>{closed&&<p>{t[16]}</p>}</>}
 {!closed&&<form onSubmit={send}>{!ticket&&<label>{t[8]}<input required minLength={3} maxLength={160} value={subject} disabled={busy} onChange={e=>setSubject(e.target.value)}/></label>}<label>{t[9]}<textarea required maxLength={2000} value={message} disabled={busy} onChange={e=>setMessage(e.target.value)}/></label><small>{t[17]}</small><button disabled={busy||!message.trim()||(!ticket&&subject.trim().length<3)}>{busy?"…":t[10]}</button></form>}</>}
 {error&&<p role="alert">{t[14]}</p>}</div></section>}
 </div>
}
