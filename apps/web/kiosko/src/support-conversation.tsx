import React,{useEffect,useRef,useState} from "react";
import {createSupportWorkflow,prepareSupportMessage} from "./support-workflow.mjs";
import type {SupportMessage} from "./support-workflow.mjs";
export function SupportConversation({scope,invoke,ticket,status,disabled=false}:any){
 const [bridge]=useState(()=>createSupportWorkflow(scope,invoke));
 const [thread,R]=useState<Awaited<ReturnType<typeof bridge.messages>>|null>(null),[body,B]=useState(""),[file,F]=useState<{name:string;content:string}|null>(null),[preview,P]=useState<{name:string;content:string}|null>(null),[busy,U]=useState(false),[message,M]=useState("");
 const pending=useRef<SupportMessage|null>(null),guard=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function refresh(){const t=await bridge.messages(ticket);if(alive.current)R(t)}
 async function run(action:()=>Promise<void>){if(guard.current||disabled)return;guard.current=true;U(true);M("");try{await action()}catch{if(alive.current){R(null);P(null);M(pending.current?"Réponse non confirmée : actualisez ou reprenez le même message.":"Conversation ou fichier indisponible.")}}finally{guard.current=false;if(alive.current)U(false)}}
 async function choose(f:File|undefined){if(!f){F(null);return}await run(async()=>{F(null);if(f.size<1||f.size>4096||!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}[.]txt$/.test(f.name)||f.type&&f.type!=="text/plain")throw Error("INVALID_FILE");const content=new TextDecoder("utf-8",{fatal:true}).decode(await f.arrayBuffer());prepareSupportMessage(ticket,crypto.randomUUID(),"Validation",f.name,content);if(alive.current)F({name:f.name,content})})}
 async function send(){await run(async()=>{if(!pending.current)pending.current=prepareSupportMessage(ticket,crypto.randomUUID(),body,file?.name??"",file?.content??"");await bridge.sendMessage(pending.current);pending.current=null;if(alive.current){B("");F(null);M("Message enregistré.")}await refresh()})}
 const locked=disabled||busy||!!pending.current,canSend=["open","in_progress","waiting_user"].includes(status);
 return <section aria-label="Conversation d’assistance"><h4>Conversation</h4><button disabled={busy||disabled} onClick={()=>run(refresh)}>Actualiser la conversation</button>
 {thread&&<>{thread.truncated&&<p>Les 50 derniers messages sont affichés.</p>}{thread.rows.length===0&&<p>Aucun message.</p>}{thread.rows.map(x=><article key={x.event_id}><strong>{x.sender==="agent"?"Assistance":"Demandeur"}</strong><p>{x.body}</p>{x.attachment_name&&<button disabled={busy||disabled} onClick={()=>run(async()=>{P(null);P(await bridge.attachment(ticket,x.event_id))})}>Lire {x.attachment_name}</button>}</article>)}</>}
 {preview&&<aside><strong>{preview.name}</strong><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{preview.content}</pre><button onClick={()=>P(null)}>Fermer l’aperçu</button></aside>}
 {canSend&&<><label>Message<textarea value={body} maxLength={2000} disabled={locked} onChange={e=>B(e.target.value)}/></label><label>Pièce jointe texte (.txt, 4 Ko maximum)<input type="file" accept=".txt,text/plain" disabled={locked} onChange={e=>{const f=e.target.files?.[0];e.target.value="";void choose(f)}}/></label>{file&&<p>{file.name} <button disabled={locked} onClick={()=>F(null)}>Retirer</button></p>}</>}
 <p>Ne partagez aucune donnée confidentielle, aucun PIN, OTP, mot de passe ou SMS brut. Seuls les fichiers texte sont autorisés ; aucun lien ou fichier n’est exécuté.</p>
 {(canSend||pending.current)&&<button disabled={busy||disabled||!pending.current&&!body.trim()} onClick={send}>{pending.current?"Reprendre le même message":"Envoyer le message"}</button>}<p role="status">{message}</p></section>
}
