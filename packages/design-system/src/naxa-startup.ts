// Portable startup contract: real transparent logos, fade only, no business dependency.
let played=false;
export async function mountNaxaStartup({brandLogo,appLogo}:{brandLogo:string,appLogo:string}){
 if(played)return;played=true;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 if(reduced.matches||document.hidden)return;
 let aborted=false,overlay:HTMLDivElement|undefined,watchdog=0;
 const finish=()=>{aborted=true;overlay?.remove();clearTimeout(watchdog);document.removeEventListener("pointerdown",finish,true);document.removeEventListener("keydown",finish,true);document.removeEventListener("visibilitychange",visibility);reduced.removeEventListener("change",preference)};
 const visibility=()=>{if(document.hidden)finish()},preference=()=>{if(reduced.matches)finish()};
 document.addEventListener("pointerdown",finish,true);document.addEventListener("keydown",finish,true);document.addEventListener("visibilitychange",visibility);reduced.addEventListener("change",preference);
 // No delayed splash on slow connections; never block application mounting or interactions.
 watchdog=window.setTimeout(finish,2400);
 const load=async(src:string)=>{const image=new Image();image.alt="";image.src=src;await image.decode();const c=document.createElement("canvas");c.width=c.height=48;const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("canvas");ctx.drawImage(image,0,0,48,48);const bytes=ctx.getImageData(0,0,48,48).data;let transparent=0,visible=0;for(let i=3;i<bytes.length;i+=4){if(bytes[i]<16)transparent++;if(bytes[i]>128)visible++}if(transparent<48||visible<48)throw Error("logo_not_transparent");return image};
 const deadline=window.setTimeout(finish,400);
 try{
  const [brand,app]=await Promise.all([load(brandLogo),load(appLogo)]);
  clearTimeout(deadline);if(aborted)return;
  overlay=document.createElement("div");overlay.className="naxa-startup";overlay.dataset.naxaStartup="active";overlay.setAttribute("aria-hidden","true");
  brand.className="naxa-startup-brand";app.className="naxa-startup-product";overlay.append(brand,app);document.body.append(overlay);
  overlay.addEventListener("animationend",e=>{if(e.target===overlay&&e.animationName==="naxa-startup-exit")finish()});
 }catch{clearTimeout(deadline);finish()}
}
