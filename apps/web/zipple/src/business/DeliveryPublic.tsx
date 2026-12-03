import React,{useRef,useState,useEffect} from "react";
import {businessRequest} from "./client";
import {positionOnce,validPosition,validDeliveryTotal} from "./delivery-guards.mjs";
import {OrderChoices,choicesValid,choiceDelta,serializeChoices} from "./OrderChoices";
// Normalized stroke capture adapted from NAXA DeliveryClientSignaturePad.
function DeliverySignature({en,busy,submit}:{en:boolean;busy:boolean;submit:(s:{x:number;y:number}[][])=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),strokes=useRef<{x:number;y:number}[][]>([]),active=useRef<number|null>(null);
 const [consent,SC]=useState(false),[count,NC]=useState(0);
 function point(e:React.PointerEvent<HTMLCanvasElement>){const r=e.currentTarget.getBoundingClientRect();return {x:Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*1000)/1000,y:Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*1000)/1000}}
 function finish(e:React.PointerEvent<HTMLCanvasElement>){if(active.current!==e.pointerId)return;active.current=null;strokes.current=strokes.current.filter(s=>s.length>=2);NC(strokes.current.reduce((n,s)=>n+s.length,0))}
 function clear(){const c=canvas.current;c?.getContext("2d")?.clearRect(0,0,c.width,c.height);strokes.current=[];active.current=null;NC(0)}
 return <section><label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>SC(e.target.checked)}/>{en?"I consent to storing my signature as handoff evidence.":"J’accepte la conservation de ma signature comme preuve de remise."}</label><canvas aria-label={en?"Client signature":"Signature du client"} ref={canvas} width={720} height={260} style={{width:"100%",height:160,touchAction:"none",background:"white",border:"1px solid #777"}} onPointerDown={e=>{if(busy||!consent||active.current!==null||strokes.current.length>=12)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);active.current=e.pointerId;strokes.current.push([point(e)])}} onPointerMove={e=>{if(active.current!==e.pointerId||busy||!consent)return;const s=strokes.current[strokes.current.length-1],p=point(e),last=s[s.length-1],c=canvas.current,ctx=c?.getContext("2d");if(s.length>=120||!c||!ctx||(last.x===p.x&&last.y===p.y)||strokes.current.reduce((n,v)=>n+v.length,0)>=300)return;s.push(p);ctx.lineWidth=3;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(last.x*c.width,last.y*c.height);ctx.lineTo(p.x*c.width,p.y*c.height);ctx.stroke()}} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}/><button disabled={busy} onClick={clear}>{en?"Clear":"Effacer"}</button><button disabled={busy||!consent||count<2} onClick={()=>submit(strokes.current.map(s=>s.map(p=>({...p}))))}>{en?"Sign and confirm receipt":"Signer et confirmer la réception"}</button></section>
}
export function DeliveryPublic({base,qr}:{base:string;qr:string}){
 const [en,E]=useState(false),[token,T]=useState(""),[menu,M]=useState<any>(null),[cart,C]=useState<Record<string,number>>({}),[choices,CH]=useState<Record<string,Record<string,string>>>({}),[lat,LA]=useState(""),[lng,LN]=useState(""),[accuracy,AC]=useState<number|null>(null),[method,ME]=useState("manual"),[consent,CO]=useState(false),[busy,B]=useState(false),[message,MSG]=useState(""),[order,O]=useState<any>(null);
 const pending=useRef<any>(null),active=useRef(false),refreshRevision=useRef(0);
 const t=(fr:string,eng:string)=>en?eng:fr;
 async function run(fn:()=>Promise<void>){
  if(active.current)return;
  active.current=true;
  refreshRevision.current++;
  B(true);
  MSG("");
  try{await fn()}catch(e){MSG(e instanceof Error?e.message:t("Opération non confirmée","Operation unconfirmed"))}
  finally{active.current=false;B(false)}
 }
 const call=async(a:string,b:Record<string,unknown>)=>businessRequest(base,a,{...b,delivery:true},token,true);
 useEffect(()=>{
  const orderId=order?.id;
  if(!token||!orderId)return;
  let live=true,polling=false;
  const refresh=async()=>{
   if(active.current||polling)return;
   polling=true;
   const revision=refreshRevision.current;
   try{
    const r=await businessRequest(base,"guest_order_read",{order_id:orderId,delivery:true},token,true);
    if(live&&revision===refreshRevision.current&&r.data?.id===orderId)O(r.data);
   }catch{
    // Keep the last confirmed state visible on a background refresh failure.
   }finally{polling=false}
  };
  const timer=setInterval(refresh,5000);
  return()=>{live=false;clearInterval(timer)};
 },[base,token,order?.id]);
 const items:any[]=menu?.menu??[],selected=items.filter(x=>cart[x.id]>0),total=selected.reduce((n,x)=>n+(x.price_xaf+choiceDelta(x.groups??[],choices[x.id]))*cart[x.id],0);
 const valid=selected.length>0&&selected.every(x=>x.available&&choicesValid(x.groups??[],choices[x.id]))&&lat.trim()!==""&&lng.trim()!==""&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lng))<=180&&(method==="manual"||validPosition(Number(lat),Number(lng),accuracy))&&consent&&validDeliveryTotal(total,menu?.fee_xaf);
 const gpsRevision=useRef(0);
 useEffect(()=>()=>{gpsRevision.current++},[]);
 async function gps(){const g=++gpsRevision.current;CO(false);try{const p=await positionOnce();if(g!==gpsRevision.current)return;LA(String(p.lat));LN(String(p.lng));AC(p.accuracy);ME("gps")}catch{if(g!==gpsRevision.current)return;ME("manual");AC(null);MSG(t("GPS refusé, imprécis ou indisponible, saisissez les coordonnées.","GPS denied, inaccurate or unavailable; enter coordinates."))}}

 return <main data-theme="light" data-view="delivery-guest"><article><h1>ZIPPLE — {t("Demande de livraison","Delivery request")}</h1><button onClick={()=>E(!en)}>{en?"Français":"English"}</button><p>{t("Pilote de demande utilisant la carte à emporter : aucun paiement, réservation de stock ni déplacement réel. Le client peut suivre une mission de simulation si l'établissement la prépare.","Request pilot: no payment, stock reservation or real dispatch. Follow a rehearsal mission if the site prepares one.")}</p>{message&&<p role="alert">{message}</p>}
 {!token?<button disabled={busy} onClick={()=>run(async()=>{const r=await businessRequest(base,"guest_open",{qr,delivery:true},"",true);T(r.guest_token);M(r.menu)})}>{t("Ouvrir la carte livraison","Open delivery menu")}</button>:!order?<section><h2>{menu.site_name} · {menu.zone_label}</h2><fieldset disabled={busy||!!pending.current}>{items.map(x=><div key={x.id}><label>{x.name} · {x.price_xaf} FCFA<input type="number" min="0" max="1000" value={cart[x.id]??0} disabled={!x.available} onChange={e=>C(v=>({...v,[x.id]:Math.max(0,Math.min(1000,Math.floor(Number(e.target.value)||0)))}))}/></label>{cart[x.id]>0&&<OrderChoices itemName={x.name} groups={x.groups??[]} selected={choices[x.id]??{}} disabled={busy} en={en} onChange={v=>CH(old=>({...old,[x.id]:v}))}/>}</div>)}
 <p>{t("Sous-total indicatif","Estimated subtotal")} : {total} FCFA · {t("Frais de zone","Zone fee")} : {menu.fee_xaf} FCFA · {t("Total","Total")} : {total+menu.fee_xaf} FCFA</p><button onClick={gps}>{t("Utiliser ma position ponctuelle","Use my one-time position")}</button><label>Latitude<input value={lat} onChange={e=>{gpsRevision.current++;LA(e.target.value);ME("manual");AC(null);CO(false)}}/></label><label>Longitude<input value={lng} onChange={e=>{gpsRevision.current++;LN(e.target.value);ME("manual");AC(null);CO(false)}}/></label><p>{method==="gps"?t("Précision déclarée par l’appareil : ","Device-reported accuracy: ")+accuracy+" m":t("Position saisie manuellement — non vérifiée GPS.","Manually entered position — not GPS verified.")}</p><label><input type="checkbox" checked={consent} onChange={e=>CO(e.target.checked)}/>{t("J’autorise la vérification ponctuelle de la zone. Les coordonnées brutes ne sont pas enregistrées.","I consent to a one-time zone check. Raw coordinates are not stored.")}</label></fieldset>
 <button disabled={busy||(!pending.current&&!valid)} onClick={()=>run(async()=>{gpsRevision.current++;if(!pending.current)pending.current={request_id:crypto.randomUUID(),lines:selected.map(x=>({item_id:x.id,qty:cart[x.id],choices:serializeChoices(x.groups??[],choices[x.id])})),lat:Number(lat),lng:Number(lng),accuracy_m:method==="gps"?accuracy:null,location_method:method,expected_subtotal_xaf:total,expected_fee_xaf:menu.fee_xaf,consent:true};try{const r=await call("guest_order_create",pending.current);if(typeof r.data?.id!=="string"||!r.data.id)throw Error("UNCONFIRMED");O(r.data);pending.current=null;LA("");LN("");AC(null);CO(false)}catch(e){if((e as any)?.status===400||(e as any)?.status===409){pending.current=null}throw e}})}>{pending.current?t("Réessayer la même demande","Retry same request"):t("Envoyer la demande sans payer","Send request without payment")}</button></section>:<section><h2>{t("Suivi de la demande","Track request")}</h2><p>{order.id} · {order.status==="declined"?t("Demande refusée","Request declined"):order.status==="expired"?t("Demande expirée","Request expired"):order.status==="request_received"?t("En attente de décision du restaurant","Awaiting restaurant decision"):order.status} · {order.total_xaf} FCFA</p><p>{t("Sous-total","Subtotal")} : {order.subtotal_xaf} FCFA · {t("Frais","Fee")} : {order.fee_xaf} FCFA</p><p>{order.payment_status==="cash_confirmed"?t("Espèces confirmées par la caisse.","Cash confirmed by cashier."):t("Non payée — pas de facture ni de reçu de paiement.","Not paid — no invoice or payment receipt.")}</p>{order.last_position&&<p>{t("Dernière position approximative du livreur","Last approximate courier position")} : {order.last_position.lat}, {order.last_position.lng} · {new Date(order.last_position.at).toLocaleTimeString()}</p>}{order.commercial_order&&<p>{t("Commande liée au stock — parcours candidat, pas de transport réel autorisé.","Stock-linked order — candidate workflow, no real dispatch authorized.")}</p>}{order.received_at?<p>{t("Réception simulée confirmée","Simulated receipt confirmed")}</p>:order.status==="handed_over"&&(order.commercial_order?<DeliverySignature en={en} busy={busy} submit={signature=>void run(async()=>{const r=await call("guest_served",{order_id:order.id,signature,signature_consent:true});O(r.data)})}/>:<button disabled={busy} onClick={()=>run(async()=>{const r=await call("guest_served",{order_id:order.id});O(r.data)})}>{t("Confirmer la réception simulée","Confirm simulated receipt")}</button>)}<button disabled={busy} onClick={()=>run(async()=>O((await call("guest_order_read",{order_id:order.id})).data))}>{t("Actualiser","Refresh")}</button></section>}
 </article></main>
}
