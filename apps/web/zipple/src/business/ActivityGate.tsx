import React,{useEffect,useState} from "react";
import {businessRequest} from "./client";
import {ProfilePhotoEditor,useOwnPreferences} from "./OwnPreferences";
import {PortalWorkspace} from "./PortalWorkspace";
import {PersonalHistory} from "./PersonalHistory";
export function personalContextAction(action:string,body:Record<string,unknown>){
 return action==="own_preferences"||action==="own_history"||
  action==="workspace_snapshot"&&body.page==="profile"||
  action==="workspace_write"&&["profile_save","professional_referral_issue","professional_referral_attach"].includes(String(body.operation));
}
function IndependentProfile({base,token,site,online,en,onLanguage}:{base:string;token:string;site:string;online:boolean;en:boolean;onLanguage?:(en:boolean)=>void}){
 const call=async(action:string,body:Record<string,unknown>={})=>{
  if(!online||!personalContextAction(action,body))throw Error("PROFILE_UNAVAILABLE");
  return (await businessRequest(base,action,{...body,site_id:site},token)).data;
 };
 const prefs=useOwnPreferences(call,site+":"+token,online);
 return <section aria-label={en?"My profile":"Mon profil"} className="business-workspace" data-large-text={prefs.data.large_text}>
  <ProfilePhotoEditor en={en} prefs={prefs}/>
  <PortalWorkspace page="profile" call={call} en={en} online={online} onLanguage={onLanguage}/>
  <label><input type="checkbox" checked={prefs.data.large_text} disabled={!prefs.ready||prefs.busy} onChange={e=>void prefs.update("set_accessibility",{large_text:e.target.checked})}/>{en?"Larger text":"Agrandir le texte"}</label>
  <PersonalHistory en={en} online={online} call={call}/>
 </section>
}
export type Activity="restaurant"|"snack_bar";
export function localExperienceCandidate(base:string,dev:boolean,requested:unknown){
 return dev&&requested==="true"&&/^https?:\/\/(localhost|127\.0\.0\.1):\d+\/zipple-business$/.test(base);
}
export function verifiedActivity(data:any,role:string):Activity|"unconfigured"|null{
 if(!data||data.role!==role||typeof data.configured!=="boolean")return null;
 if(!data.configured)return role==="promoteur"&&data.space===null?"unconfigured":null;
 return data.space==="restaurant"||data.space==="snack_bar"?data.space:null;
}
export function ActivityChoice({value,onChange,en,disabled=false}:{value:Activity|null;onChange:(value:Activity)=>void;en:boolean;disabled?:boolean}){
 return <fieldset disabled={disabled} style={{border:"1px solid var(--border)",borderRadius:12,padding:12,margin:"12px 0",minWidth:0}}>
 <legend>{en?"Choose your activity":"Choisissez votre activité"}</legend>
 <div style={{display:"grid",gap:8,gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,140px),1fr))"}}>
 {(["restaurant","snack_bar"] as const).map(a=><button key={a} type="button" aria-pressed={value===a} onClick={()=>onChange(a)} style={value===a?{border:"2px solid var(--accent)",fontWeight:700}:undefined}>{a==="restaurant"?"Restaurant-Bar":"Snack-Bar"}</button>)}
 </div></fieldset>
}
export function ActivityGate({enabled,base,token,site,role,online,activity,onActivity,en,onLanguage,children}:{enabled:boolean;base:string;token:string;site:string;role:string;online:boolean;activity:Activity|null;onActivity:(a:Activity)=>void;en:boolean;onLanguage?:(en:boolean)=>void;children:React.ReactNode}){
 const [state,S]=useState<{key:string;value:Activity|"unconfigured"|null;failed:boolean}|null>(null);
 const key=site+":"+token+":"+role;
 const [attempt,A]=useState(0),[profileKey,SetProfileKey]=useState("");
 useEffect(()=>{if(!enabled||!online)return;let live=true;
 businessRequest(base,"experience_context",{site_id:site},token).then(r=>{if(live){const value=verifiedActivity(r.data,role);S({key,value,failed:!value})}}).catch(()=>{if(live)S({key,value:null,failed:true})});
 return()=>{live=false};
 },[enabled,base,key,online,attempt]);
 if(!enabled)return <>{children}</>;
 const verified=state?.key===key?state.value:null;
 if(activity&&(verified===activity||verified==="unconfigured"))return <>{children}</>;
 return <section aria-label={en?"Activity verification":"Vérification de l’activité"}>
 <ActivityChoice value={activity} onChange={onActivity} en={en}/>
 {verified&&verified!=="unconfigured"&&activity!==verified?<p role="status">{en?"This site has a different activity. Choose the verified activity or another authorized site.":"Cet établissement relève d’une autre activité. Choisissez l’activité vérifiée ou un autre établissement autorisé."} <strong>{verified==="restaurant"?"Restaurant-Bar":"Snack-Bar"}</strong></p>:!verified?<p role="status">{!online?(en?"Connection required to verify this site.":"Connexion requise pour vérifier cet établissement."):state?.key===key&&state.failed?(en?"Activity could not be verified.":"Activité non vérifiée."):(en?"Verifying your authorized site…":"Vérification de votre établissement…")}</p>:null}
 {online&&state?.key===key&&state.failed&&<button type="button" onClick={()=>A(n=>n+1)}>{en?"Retry verification":"Réessayer la vérification"}</button>}
 <button type="button" aria-expanded={profileKey===key} onClick={()=>SetProfileKey(k=>k===key?"":key)}>{en?"My profile":"Mon profil"}</button>
 {profileKey===key&&<IndependentProfile key={key} base={base} token={token} site={site} online={online} en={en} onLanguage={onLanguage}/>}
 </section>
}
