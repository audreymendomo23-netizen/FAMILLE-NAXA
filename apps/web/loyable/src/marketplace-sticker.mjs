import QRCode from "qrcode";
import {stickerPng,stickerPdf} from "./landlord-sticker.mjs";
export function marketplaceCanonical(raw){
 try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&u.pathname==="/marketplace"&&!u.search&&!u.hash?u.href:null}catch{return null}
}
async function logo(path){const r=await fetch(path,{credentials:"same-origin"});if(!r.ok)throw Error("logo");return createImageBitmap(await r.blob())}
export async function marketplaceSticker(url){
 const approved=marketplaceCanonical(url);if(!approved)throw Error("canonical marketplace URL not approved");
 const c=document.createElement("canvas");c.width=1200;c.height=1600;const x=c.getContext("2d",{alpha:false});if(!x)throw Error("canvas");
 x.fillStyle="#ffffff";x.fillRect(0,0,1200,1600);x.fillStyle="#086b3d";x.fillRect(0,0,1200,22);
 const [loyable,naxa]=await Promise.all([logo("/loyable-logo.jpg"),logo("/naxa-sticker-logo.png")]);
 try{x.drawImage(loyable,610,115,700,725,300,55,135,140);x.drawImage(loyable,405,875,1120,325,455,82,450,131);x.drawImage(naxa,900,1495,220,56)}finally{loyable.close();naxa.close()}
 x.textAlign="center";x.fillStyle="#086b3d";x.font="bold 60px sans-serif";x.fillText("Vous cherchez un logement ?",600,315);x.font="bold 44px sans-serif";x.fillText("Scannez et trouvez",600,400);x.fillText("votre prochain logement.",600,458);
 const matrix=QRCode.create(approved,{errorCorrectionLevel:"M"}).modules,n=matrix.size,scale=Math.floor(680/(n+8)),size=(n+8)*scale,left=Math.floor((1200-size)/2),top=555;
 x.fillStyle="#fff";x.fillRect(left,top,size,size);x.fillStyle="#000";for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(matrix.get(r,col))x.fillRect(left+(col+4)*scale,top+(r+4)*scale,scale,scale);
 x.fillStyle="#086b3d";x.font="36px sans-serif";x.fillText("Ville · Quartier · Proximité · Budget",600,1350);return c;
}
export async function downloadMarketplaceSticker(url,format){if(!["png","pdf"].includes(format))throw Error("format");const c=await marketplaceSticker(url);const blob=format==="pdf"?await stickerPdf(c):await stickerPng(c);const href=URL.createObjectURL(blob),a=document.createElement("a");a.href=href;a.download="LOYABLE-sticker-recherche."+format;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)}
