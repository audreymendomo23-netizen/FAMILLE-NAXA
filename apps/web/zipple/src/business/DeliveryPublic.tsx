import React,{useRef,useState,useEffect} from "react";
import {businessRequest} from "./client";
import {OrderChoices,choicesValid,choiceDelta,serializeChoices} from "./OrderChoices";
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
 const valid=selected.length>0&&selected.every(x=>x.available&&choicesValid(x.groups??[],choices[x.id]))&&lat.trim()!==""&&lng.trim()!==""&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&Math.abs(Number(lat))<=90&&Math.abs(Number(lng))<=180&&(method==="manual"||accuracy!==null&&accuracy<=100)&&consent&&Number.isSafeInteger(total)&&total>0;
 function gps(){if(!navigator.geolocation){MSG(t("GPS indisponible, saisissez les coordonnées.","GPS unavailable; enter coordinates."));return}navigator.geolocation.getCurrentPosition(p=>{LA(String(p.coords.latitude));LN(String(p.coords.longitude));AC(p.coords.accuracy);ME("gps");CO(false)},()=>{ME("manual");AC(null);MSG(t("GPS refusé ou indisponible, saisissez les coordonnées.","GPS denied or unavailable; enter coordinates."))},{enableHighAccuracy:true,maximumAge:0,timeout:12000})}
 return <main data-theme="light" data-view="delivery-guest"><article><h1>ZIPPLE — {t("Demande de livraison","Delivery request")}</h1><button onClick={()=>E(!en)}>{en?"Français":"English"}</button><p>{t("Pilote de demande utilisant la carte à emporter : aucun paiement, réservation de stock ni déplacement réel. Le client peut suivre une mission de simulation si l'établissement la prépare.","Request pilot: no payment, stock reservation or real dispatch. Follow a rehearsal mission if the site prepares one.")}</p>{message&&<p role="alert">{message}</p>}
 {!token?<button disabled={busy} onClick={()=>run(async()=>{const r=await businessRequest(base,"guest_open",{qr,delivery:true},"",true);T(r.guest_token);M(r.menu)})}>{t("Ouvrir la carte livraison","Open delivery menu")}</button>:!order?<section><h2>{menu.site_name} · {menu.zone_label}</h2><fieldset disabled={busy||!!pending.current}>{items.map(x=><div key={x.id}><label>{x.name} · {x.price_xaf} FCFA<input type="number" min="0" max="1000" value={cart[x.id]??0} disabled={!x.available} onChange={e=>C(v=>({...v,[x.id]:Math.max(0,Math.min(1000,Math.floor(Number(e.target.value)||0)))}))}/></label>{cart[x.id]>0&&<OrderChoices itemName={x.name} groups={x.groups??[]} selected={choices[x.id]??{}} disabled={busy} en={en} onChange={v=>CH(old=>({...old,[x.id]:v}))}/>}</div>)}
 <p>{t("Sous-total indicatif","Estimated subtotal")} : {total} FCFA · {t("Frais de zone","Zone fee")} : {menu.fee_xaf} FCFA · {t("Total","Total")} : {total+menu.fee_xaf} FCFA</p><button onClick={gps}>{t("Utiliser ma position ponctuelle","Use my one-time position")}</button><label>Latitude<input value={lat} onChange={e=>{LA(e.target.value);ME("manual");AC(null);CO(false)}}/></label><label>Longitude<input value={lng} onChange={e=>{LN(e.target.value);ME("manual");AC(null);CO(false)}}/></label><p>{method==="gps"?t("Précision déclarée par l’appareil : ","Device-reported accuracy: ")+accuracy+" m":t("Position saisie manuellement — non vérifiée GPS.","Manually entered position — not GPS verified.")}</p><label><input type="checkbox" checked={consent} onChange={e=>CO(e.target.checked)}/>{t("J’autorise la vérification ponctuelle de la zone. Les coordonnées brutes ne sont pas enregistrées.","I consent to a one-time zone check. Raw coordinates are not stored.")}</label></fieldset>
 <button disabled={busy||(!pending.current&&!valid)} onClick={()=>run(async()=>{if(!pending.current)pending.current={request_id:crypto.randomUUID(),lines:selected.map(x=>({item_id:x.id,qty:cart[x.id],choices:serializeChoices(x.groups??[],choices[x.id])})),lat:Number(lat),lng:Number(lng),accuracy_m:method==="gps"?accuracy:null,location_method:method,expected_subtotal_xaf:total,expected_fee_xaf:menu.fee_xaf,consent:true};try{const r=await call("guest_order_create",pending.current);O(r.data);pending.current=null;LA("");LN("");AC(null);CO(false)}catch(e){if((e as any)?.status===400||(e as any)?.status===409){pending.current=null}throw e}})}>{pending.current?t("Réessayer la même demande","Retry same request"):t("Envoyer la demande sans payer","Send request without payment")}</button></section>:<section><h2>{t("Suivi de la demande","Track request")}</h2><p>{order.id} · {order.status} · {order.total_xaf} FCFA</p><p>{t("Non payée — pas de facture ni de reçu de paiement.","Not paid — no invoice or payment receipt.")}</p>{order.received_at?<p>{t("Réception simulée confirmée","Simulated receipt confirmed")}</p>:order.status==="handed_over"&&<button disabled={busy} onClick={()=>run(async()=>{const r=await call("guest_served",{order_id:order.id});O(r.data)})}>{t("Confirmer la réception simulée","Confirm simulated receipt")}</button>}<button disabled={busy} onClick={()=>run(async()=>O((await call("guest_order_read",{order_id:order.id})).data))}>{t("Actualiser","Refresh")}</button></section>}
 </article></main>
}
