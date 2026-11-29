import QRCode from "qrcode";
export const STICKER={width:1055,height:1491,x:309,y:599,size:436,sha256:"e6f1ed0fe4c160428f9360e9ffbad32eab156231c2b45f8cab45be36eb6edf88",asset:"/loyable-sticker-v1.png"};
const valid=/^https:\/\/loyable\.naxa\.cm\/locataire\?b=[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export async function composeSticker(link){
 if(!valid.test(link))throw Error("invalid landlord link");
 const response=await fetch(STICKER.asset,{cache:"force-cache",credentials:"same-origin"});if(!response.ok)throw Error("missing approved sticker");
 const bytes=await response.arrayBuffer(),digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
 if(digest!==STICKER.sha256)throw Error("unapproved sticker");
 const image=await createImageBitmap(new Blob([bytes],{type:"image/png"}));
 if(image.width!==STICKER.width||image.height!==STICKER.height){image.close();throw Error("invalid dimensions")}
 const canvas=document.createElement("canvas");canvas.width=STICKER.width;canvas.height=STICKER.height;
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("canvas unavailable");
 ctx.drawImage(image,0,0);image.close();
 const matrix=QRCode.create(link,{errorCorrectionLevel:"M"}).modules,n=matrix.size,scale=Math.floor(STICKER.size/(n+8)),off=Math.floor((STICKER.size-scale*(n+8))/2)+4*scale;
 ctx.fillStyle="#fff";ctx.fillRect(STICKER.x,STICKER.y,STICKER.size,STICKER.size);ctx.fillStyle="#000";
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(matrix.get(r,c))ctx.fillRect(STICKER.x+off+c*scale,STICKER.y+off+r*scale,scale,scale);
 return canvas;
}
export async function stickerPng(canvas){return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("PNG unavailable")),"image/png"))}
// One-page A4 PDF with a lossless Flate-compressed RGB image, no external service.
export async function stickerPdf(canvas){
 const {width:w,height:h}=canvas,rgba=canvas.getContext("2d").getImageData(0,0,w,h).data,rgb=new Uint8Array(w*h*3);
 for(let i=0,j=0;i<rgba.length;i+=4){rgb[j++]=rgba[i];rgb[j++]=rgba[i+1];rgb[j++]=rgba[i+2]}
 const compressed=new Uint8Array(await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
 const enc=new TextEncoder(),parts=[],offsets=[0];let length=0;
 const push=x=>{const b=typeof x==="string"?enc.encode(x):x;parts.push(b);length+=b.length};
 const obj=(n,body)=>{offsets[n]=length;push(n+" 0 obj\n");push(body);push("\nendobj\n")};
 push("%PDF-1.4\n");obj(1,"<< /Type /Catalog /Pages 2 0 R >>");obj(2,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
 const pw=595.27559,ph=841.88976,scale=Math.min(pw/w,ph/h),iw=w*scale,ih=h*scale;
 obj(3,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pw+" "+ph+"] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>");
 offsets[4]=length;push("4 0 obj\n<< /Type /XObject /Subtype /Image /Width "+w+" /Height "+h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length "+compressed.length+" >>\nstream\n");push(compressed);push("\nendstream\nendobj\n");
 const commands="q\n"+iw.toFixed(5)+" 0 0 "+ih.toFixed(5)+" "+((pw-iw)/2).toFixed(5)+" "+((ph-ih)/2).toFixed(5)+" cm\n/Im0 Do\nQ\n";
 obj(5,"<< /Length "+enc.encode(commands).length+" >>\nstream\n"+commands+"endstream");
 const xref=length;push("xref\n0 6\n0000000000 65535 f \n");for(let n=1;n<=5;n++)push(String(offsets[n]).padStart(10,"0")+" 00000 n \n");
 push("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");return new Blob(parts,{type:"application/pdf"});
}
