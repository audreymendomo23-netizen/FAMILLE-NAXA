import React,{useEffect,useState} from "react";
import {createIdentityClient} from "./identity-client.mjs";
export function IdentityScreen({client,onConnected}:{client:ReturnType<typeof createIdentityClient>,onConnected:()=>void}){
 const [mode,M]=useState("login"),[identifier,I]=useState(""),[secret,S]=useState(""),[confirmation,C]=useState(""),[ticket,T]=useState(""),[busy,B]=useState(true),[message,E]=useState("");
 useEffect(()=>{let live=true;client.hasSession().then(ok=>{if(live){if(ok)onConnected();B(false)}});return()=>{live=false}},[client,onConnected]);
 function switchMode(next:string){M(next);S("");C("");T("");E("")}
 async function submit(e:React.FormEvent){e.preventDefault();if(busy)return;B(true);E("");try{
  if(mode==="activation"){const t=await client.begin(identifier,secret);T(t);S("");C("");M("setup")}
  else if(mode==="setup"){const id=await client.complete(ticket,{identifier,password:secret,confirmation});I(id);switchMode("login");E("Compte activé. Connectez-vous avec votre nouvel identifiant.")}
  else{await client.login(identifier,secret);S("");onConnected()}
 }catch(e:any){E(e?.message==="IDENTIFIER_UNAVAILABLE"?"Identifiant indisponible.":e?.message==="PASSWORD_REJECTED"?"Mot de passe refusé.":e?.message==="ACTIVATION_REVIEW_REQUIRED"?"Activation à vérifier par NAXA.":"Connexion ou activation indisponible. Vérifiez vos informations.");S("");C("")}finally{B(false)}}
 return <main className="k-shell"><h1>KIOSKO</h1><section className="k-panel"><h2>{mode==="setup"?"Personnaliser vos accès":mode==="activation"?"Activer votre compte":"Connexion"}</h2>
 <form onSubmit={submit}><label>{mode==="setup"?"Nouvel identifiant":"Identifiant"}<input autoComplete="username" value={identifier} disabled={busy} onChange={e=>I(e.target.value)} required/></label>
 <label>{mode==="activation"?"Code temporaire":mode==="setup"?"Nouveau mot de passe":"Mot de passe"}<input type="password" inputMode={mode==="activation"?"numeric":"text"} autoComplete={mode==="activation"?"one-time-code":mode==="setup"?"new-password":"current-password"} value={secret} disabled={busy} onChange={e=>S(e.target.value)} required/></label>
 {mode==="setup"&&<label>Confirmation du mot de passe<input type="password" autoComplete="new-password" value={confirmation} disabled={busy} onChange={e=>C(e.target.value)} required/></label>}
 <button disabled={busy} type="submit">{mode==="login"?"Se connecter":mode==="activation"?"Vérifier le code":"Enregistrer mes accès"}</button></form>
 <button disabled={busy} onClick={()=>switchMode(mode==="login"?"activation":"login")}>{mode==="login"?"Première connexion":"Revenir à la connexion"}</button><p role="status">{message}</p>
 </section></main>
}
