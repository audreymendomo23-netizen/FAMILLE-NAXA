import React,{useEffect,useState} from "react";
type Locale="fr"|"en"|"ar"|"ff-CM";
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};
const copy:Record<Locale,[string,string,string]>={fr:["Installer LOYABLE Marketplace","Sur Safari, touchez Partager puis Sur l’écran d’accueil.","Dans le menu du navigateur, choisissez Installer l’application ou Ajouter à l’écran d’accueil."],en:["Install LOYABLE Marketplace","In Safari, tap Share, then Add to Home Screen.","In your browser menu, choose Install app or Add to Home screen."],ar:["تثبيت سوق LOYABLE","في Safari، اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية.","من قائمة المتصفح اختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية."],"ff-CM":["Aaf LOYABLE Marketplace","E Safari, cuɓo Lollin, caggal ɗum ɓeydu e hello aranol.","E dosol wanngorde, suɓo Aaf jaaɓnirgal walla Ɓeydu e hello aranol."]};
const standalone=()=>matchMedia("(display-mode: standalone)").matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone);
export function MarketPwaInstall({locale}:{locale:Locale}){
 const [event,setEvent]=useState<InstallEvent|null>(null),[installed,setInstalled]=useState(standalone),[help,setHelp]=useState(false);
 const t=copy[locale],ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 useEffect(()=>{const mq=matchMedia("(display-mode: standalone)");const prompt=(e:Event)=>{e.preventDefault();setEvent(e as InstallEvent)};const done=()=>{setInstalled(true);setEvent(null);setHelp(false)};const mode=()=>setInstalled(standalone());window.addEventListener("beforeinstallprompt",prompt);window.addEventListener("appinstalled",done);mq.addEventListener("change",mode);return()=>{window.removeEventListener("beforeinstallprompt",prompt);window.removeEventListener("appinstalled",done);mq.removeEventListener("change",mode)}},[]);
 async function install(){if(!event){setHelp(v=>!v);return}const current=event;setEvent(null);try{await current.prompt();const choice=await current.userChoice;if(choice.outcome==="accepted")setHelp(false)}catch{setHelp(true)}}
 if(installed)return null;
 return <div className="market-pwa-install"><button type="button" onClick={()=>void install()} aria-expanded={help} aria-controls="market-pwa-help">{t[0]}</button>{help&&<p id="market-pwa-help" role="status">{ios?t[1]:t[2]}</p>}</div>;
}
