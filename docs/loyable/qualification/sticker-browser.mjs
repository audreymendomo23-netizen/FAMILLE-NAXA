import assert from "node:assert/strict";
import {writeFile,mkdir} from "node:fs/promises";
import {chromium} from "playwright";
const out=process.env.STICKER_OUT??"/tmp/loyable-sticker";
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();await page.goto("http://127.0.0.1:4174/");
 const result=await page.evaluate(async()=>{
  const {composeSticker,stickerPng,stickerPdf,STICKER}=await import("/src/landlord-sticker.mjs");
  const linkA="https://loyable.naxa.cm/locataire?b=12345678-1234-1234-1234-123456789abc",linkB="https://loyable.naxa.cm/locataire?b=abcdef12-1234-1234-1234-123456789abc";
  const plain=await composeSticker(linkA,{funding_mode:"naxa",sticker_name:null}),named=await composeSticker(linkA,{funding_mode:"owner",sticker_name:"Résidence Les Palmiers"}),other=await composeSticker(linkB,{funding_mode:"unconfirmed",sticker_name:null});
  const source=await createImageBitmap(await (await fetch(STICKER.asset)).blob());const c=document.createElement("canvas");c.width=source.width;c.height=source.height;c.getContext("2d").drawImage(source,0,0);source.close();
  const pixels=x=>x.getContext("2d").getImageData(0,0,x.width,x.height).data;
  const [original,a,b,d]=[c,plain,named,other].map(pixels);
  const within=(x,y,l,t,r,b)=>x>=l&&x<r&&y>=t&&y<b;
  let branding=0,naming=0,qr=0;
  for(let y=0;y<plain.height;y++)for(let x=0;x<plain.width;x++){
   const i=(y*plain.width+x)*4,changed=(p,q)=>p[i]!==q[i]||p[i+1]!==q[i+1]||p[i+2]!==q[i+2]||p[i+3]!==q[i+3];
   const logo=within(x,y,285,10,780,138)||within(x,y,807,1431,1005,1479),box=within(x,y,309,599,745,1035),label=within(x,y,180,220,875,253);
   if(changed(original,a)){if(!logo&&!box)throw Error("photo or fixed design altered");if(logo)branding++}
   if(changed(a,b)){if(!label)throw Error("named sticker changes outside name area");naming++}
   if(changed(a,d)){if(!box)throw Error("different landlord changes outside QR area");qr++}
  }
  if(branding<1000||naming<100||qr<1000)throw Error("expected variation missing");
  let refused=false;try{await composeSticker(linkA,{funding_mode:"naxa",sticker_name:"Forbidden name"})}catch{refused=true}if(!refused)throw Error("generic name accepted");
  const encode=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(blob)});
  return {branding,naming,qr,files:{a:await encode(await stickerPng(plain)),b:await encode(await stickerPng(named)),c:await encode(await stickerPng(other)),pdf:await encode(await stickerPdf(named))}};
 });
 for(const [k,v] of Object.entries(result.files))await writeFile(out+"/"+k+(k==="pdf"?".pdf":".png"),Buffer.from(v,"base64"));
 assert.ok(result.branding>0&&result.naming>0&&result.qr>0);
 console.log("LOYABLE_STICKER_PIXEL_PASS: original photo unchanged, official logo zones, conditional name only, two QR codes");
}finally{await browser.close()}
