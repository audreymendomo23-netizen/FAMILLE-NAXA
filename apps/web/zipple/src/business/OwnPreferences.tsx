import React,{useEffect,useRef,useState} from "react";
type Call=(action:string,body?:Record<string,unknown>)=>Promise<any>;
type Preferences={photo:string|null;large_text:boolean};
const empty:Preferences={photo:null,large_text:false};
function parse(value:any):Preferences{
 if(!value||typeof value.large_text!=="boolean"||!(value.photo===null||typeof value.photo==="string"&&value.photo.length<=349528&&/^[A-Za-z0-9+/]+={0,2}$/.test(value.photo)))throw Error("PROFILE_UNAVAILABLE");
 return {photo:value.photo,large_text:value.large_text};
}
export function useOwnPreferences(call:Call,scope:string,online:boolean){
 const [data,D]=useState<Preferences>(empty),[ready,R]=useState(false),[busy,B]=useState(false),[failed,F]=useState(false);
 const seq=useRef(0),lock=useRef(false);
 useEffect(()=>{const id=++seq.current;lock.current=false;D(empty);R(false);B(false);F(false);
 if(online){lock.current=true;B(true);call("own_preferences",{operation:"get"}).then(parse).then(v=>{if(seq.current===id){D(v);R(true)}}).catch(()=>{if(seq.current===id)F(true)}).finally(()=>{if(seq.current===id){B(false);lock.current=false}})}
 return()=>{++seq.current;lock.current=false};
 },[scope,online]);
 async function update(operation:string,body:Record<string,unknown>={}){
  if(!online||!ready||lock.current)return false;
  const id=seq.current;lock.current=true;B(true);F(false);
  try{const v=parse(await call("own_preferences",{operation,...body}));if(id!==seq.current)return false;D(v);return true}
  catch{if(id===seq.current)F(true);return false}
  finally{if(id===seq.current){lock.current=false;B(false)}}
 }
 return {data,ready,busy,failed,update};
}
export async function normalizeAvatar(file:File){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size<1||file.size>10*1024*1024)throw Error("PHOTO_FORMAT");
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width<1||bitmap.height<1||bitmap.width>20000||bitmap.height>20000)throw Error("PHOTO_DIMENSIONS");
  const canvas=document.createElement("canvas");canvas.width=384;canvas.height=384;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("PHOTO_UNAVAILABLE");
  const n=Math.min(bitmap.width,bitmap.height);ctx.fillStyle="#fff";ctx.fillRect(0,0,384,384);ctx.drawImage(bitmap,(bitmap.width-n)/2,(bitmap.height-n)/2,n,n,0,0,384,384);
  const data=canvas.toDataURL("image/jpeg",.82).split(",")[1];if(!data||data.length>349528)throw Error("PHOTO_SIZE");return data;
 }finally{bitmap.close()}
}
export function ProfilePhotoEditor({en,prefs}:{en:boolean;prefs:ReturnType<typeof useOwnPreferences>}){
 const [draft,D]=useState<string|null>(null),[processing,P]=useState(false),[error,E]=useState(false);const generation=useRef(0);
 const t=(fr:string,eng:string)=>en?eng:fr;
 useEffect(()=>()=>{generation.current++},[]);
 const disabled=!prefs.ready||prefs.busy||processing;
 async function select(file:File|undefined){if(!file||disabled)return;const id=++generation.current;P(true);E(false);D(null);try{const value=await normalizeAvatar(file);if(id===generation.current)D(value)}catch{if(id===generation.current)E(true)}finally{if(id===generation.current)P(false)}}
 return <section className="zp-photo-editor"><h3>{t("Photo de profil","Profile photo")}</h3>
 {(draft||prefs.data.photo)?<img src={"data:image/jpeg;base64,"+(draft||prefs.data.photo)} alt={t("Votre photo de profil","Your profile photo")} width={112} height={112}/>:<span className="zp-avatar-placeholder" aria-hidden="true">●</span>}
 <label>{t("Importer une photo","Import a photo")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e=>{void select(e.target.files?.[0]);e.target.value=""}}/></label>
 <label>{t("Prendre une photo","Take a photo")}<input type="file" accept="image/*" capture="user" disabled={disabled} onChange={e=>{void select(e.target.files?.[0]);e.target.value=""}}/></label>
 {draft&&<><button type="button" disabled={disabled} onClick={async()=>{if(await prefs.update("put_photo",{photo:draft}))D(null)}}>{t("Confirmer la photo","Confirm photo")}</button><button type="button" disabled={processing||prefs.busy} onClick={()=>D(null)}>{t("Annuler","Cancel")}</button></>}
 {!draft&&prefs.data.photo&&<button type="button" disabled={disabled} onClick={()=>void prefs.update("delete_photo")}>{t("Supprimer ma photo","Remove my photo")}</button>}
 {(error||prefs.failed)&&<p role="alert">{t("Photo ou préférences indisponibles. Réessayez en ligne.","Photo or preferences unavailable. Try again online.")}</p>}
 {!prefs.ready&&!prefs.failed&&<p role="status">{t("Chargement ou connexion requise.","Loading or connection required.")}</p>}
 {processing&&<p role="status">{t("Préparation de la photo…","Preparing photo…")}</p>}
 </section>
}
