export type VenueDesign={site_name:string;revision:number;primary_color:string;accent_color:string;style:"classic"|"visual"|"express";logo:string|null;cover:string|null;photo_ids?:string[];cutout_ids?:string[]};
const color=(x:any)=>typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x);
export const jpeg=(v:any):v is string=>typeof v==="string"&&v.length<=349528&&/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v);
export function parseDesign(v:any):VenueDesign{
 if(!v||typeof v.site_name!=="string"||!Number.isSafeInteger(v.revision)||v.revision<0||!color(v.primary_color)||!color(v.accent_color)||!["classic","visual","express"].includes(v.style)||!(v.logo===null||jpeg(v.logo))||!(v.cover===null||jpeg(v.cover)))throw Error("DESIGN_UNCONFIRMED");
 return {site_name:v.site_name,revision:v.revision,primary_color:v.primary_color,accent_color:v.accent_color,style:v.style,logo:v.logo,cover:v.cover,photo_ids:Array.isArray(v.photo_ids)?v.photo_ids.filter((x:any)=>typeof x==="string"):[],cutout_ids:Array.isArray(v.cutout_ids)?v.cutout_ids.filter((x:any)=>typeof x==="string"):[]};
}
export const imageSrc=(s:string)=>"data:image/jpeg;base64,"+s;
export function ink(hex:string){if(!color(hex))return "#ffffff";const c=[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]>.179?"#111111":"#ffffff";}
export function menuQrLink(qr:string,origin:string){if(!/^[a-f0-9]{64}$/.test(qr))return null;try{const url=new URL(origin);if(url.protocol!=="https:"&&!(url.protocol==="http:"&&["localhost","127.0.0.1"].includes(url.hostname)))return null;return url.origin+"/#table="+qr}catch{return null}}
export async function normalizeDesignImage(file:File,logo:boolean){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size<1||file.size>10*1024*1024)throw Error("IMAGE_FORMAT");
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width<1||bitmap.height<1||bitmap.width>20000||bitmap.height>20000)throw Error("IMAGE_DIMENSIONS");
  const canvas=document.createElement("canvas");canvas.width=logo?384:768;canvas.height=logo?384:432;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("IMAGE_UNAVAILABLE");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);
  const ratio=logo?Math.min(canvas.width/bitmap.width,canvas.height/bitmap.height):Math.max(canvas.width/bitmap.width,canvas.height/bitmap.height);const w=bitmap.width*ratio,h=bitmap.height*ratio;ctx.drawImage(bitmap,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
  for(const q of [.84,.7,.52,.36]){const data=canvas.toDataURL("image/jpeg",q).split(",")[1];if(jpeg(data))return data}throw Error("IMAGE_SIZE");
 }finally{bitmap.close()}
}

export const pngCutout=(v:unknown):v is string=>typeof v==="string"&&v.length<=465336&&/^iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAY/.test(v)&&/^[A-Za-z0-9+/]+={0,2}$/.test(v);
export const cutoutSrc=(v:string)=>"data:image/png;base64,"+v;
export async function normalizeCutout(file:File){
 if(!["image/png","image/webp"].includes(file.type)||file.size<1||file.size>10*1024*1024)throw Error("TRANSPARENT_IMAGE_REQUIRED");
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width<1||bitmap.height<1||bitmap.width>12000||bitmap.height>12000)throw Error("IMAGE_DIMENSIONS");
  const canvas=document.createElement("canvas");canvas.width=canvas.height=256;const ctx=canvas.getContext("2d");if(!ctx)throw Error("IMAGE_UNAVAILABLE");
  const ratio=Math.min(246/bitmap.width,246/bitmap.height);const w=bitmap.width*ratio,h=bitmap.height*ratio;
  // Check original alpha before allowing transparent padding to make an opaque image look like a cutout.
  ctx.drawImage(bitmap,0,0,256,256);const original=ctx.getImageData(0,0,256,256).data;
  let transparent=0,opaque=0;for(let i=3;i<original.length;i+=4){if(original[i]<20)transparent++;if(original[i]>200)opaque++}
  if(transparent<128||opaque<128)throw Error("TRANSPARENT_IMAGE_REQUIRED");
  ctx.clearRect(0,0,256,256);ctx.drawImage(bitmap,(256-w)/2,(256-h)/2,w,h);
  const data=canvas.toDataURL("image/png").split(",")[1];if(!pngCutout(data))throw Error("IMAGE_SIZE");return data;
 }finally{bitmap.close()}
}
