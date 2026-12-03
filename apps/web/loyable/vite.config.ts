import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {resolve,join} from "node:path";
import {marketPhotoPlugin} from "./market-build-photos.mjs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import sharp from "sharp";
const read=(name:string)=>readFileSync(new URL(name,import.meta.url));
let marketOut:string;
export default defineConfig({plugins:[react(),marketPhotoPlugin(),{
 name:"loyable-pwa-shell",apply:"build",enforce:"post",
 async generateBundle(_,bundle){
  const logo=read("./public/loyable-logo.jpg");
  const manifest=read("./public/manifest.webmanifest");
  const template=read("./src/sw-template.js").toString("utf8");
  const assets=Object.keys(bundle).filter(x=>x.startsWith("assets/")&&!x.endsWith(".map")).sort();
  const hash=createHash("sha256").update(logo).update(manifest).update(template).update(JSON.stringify(assets)).digest("hex").slice(0,16);
  for(const n of [192,512]){
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+n+'" height="'+n+'" viewBox="0 0 '+n+' '+n+'"><rect width="100%" height="100%" fill="#ffffff"/><image width="'+n+'" height="'+n+'" preserveAspectRatio="xMidYMid meet" href="data:image/jpeg;base64,'+logo.toString("base64")+'"/></svg>';
   this.emitFile({type:"asset",fileName:"icon-"+n+".svg",source:svg});
  }
  // Marketplace uses the exact approved 2026 header logo, not the legacy app icon.
  // qrcode already depends on pngjs; resolve it from qrcode for both npm layouts.
  const require=createRequire(import.meta.url);
  const {PNG}=createRequire(require.resolve("qrcode/package.json"))("pngjs");
  const brand=PNG.sync.read(read("./public/loyable-brand-2026.png"));
  for(const n of [180,192,512]){
   const icon=new PNG({width:n,height:n});
   icon.data.fill(255);
   const scale=Math.min(n*.88/brand.width,n*.88/brand.height);
   const w=Math.max(1,Math.round(brand.width*scale)),h=Math.max(1,Math.round(brand.height*scale));
   const left=Math.floor((n-w)/2),top=Math.floor((n-h)/2);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    // Area average preserves thin wordmark details while downsampling.
    const x0=Math.floor(x*brand.width/w),x1=Math.ceil((x+1)*brand.width/w);
    const y0=Math.floor(y*brand.height/h),y1=Math.ceil((y+1)*brand.height/h);
    let r=0,g=0,b=0,count=0;
    for(let sy=y0;sy<y1;sy++)for(let sx=x0;sx<x1;sx++){
     const i=(sy*brand.width+sx)*4,a=brand.data[i+3]/255;
     r+=brand.data[i]*a+255*(1-a);g+=brand.data[i+1]*a+255*(1-a);b+=brand.data[i+2]*a+255*(1-a);count++;
    }
    const o=((top+y)*n+left+x)*4;
    icon.data[o]=Math.round(r/count);icon.data[o+1]=Math.round(g/count);icon.data[o+2]=Math.round(b/count);
   }
   this.emitFile({type:"asset",fileName:"marketplace-icon-2026-"+n+".png",source:PNG.sync.write(icon)});
  }
  // Tenant only: restore the historical Loyable JPG, preserving the white
  // details enclosed within the blue house; remove the exterior white matte.
  const {data:raw,info}=await sharp(logo).rotate().ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width:iw,height:ih}=info;
  const seen=new Uint8Array(iw*ih),queue=new Int32Array(iw*ih);let first=0,last=0;
  const isMatte=(p:number)=>{const i=p*4,r=raw[i],g=raw[i+1],b=raw[i+2];return Math.min(r,g,b)>=190&&Math.max(r,g,b)-Math.min(r,g,b)<=42};
  const add=(p:number)=>{if(!seen[p]&&isMatte(p)){seen[p]=1;queue[last++]=p}};
  for(let x=0;x<iw;x++){add(x);add((ih-1)*iw+x)}
  for(let y=0;y<ih;y++){add(y*iw);add(y*iw+iw-1)}
  // The historical wordmark is below the house; its white counters are transparent.
  for(let y=Math.floor(ih*.66);y<ih;y++)for(let x=0;x<iw;x++)add(y*iw+x);
  while(first<last){const p=queue[first++],x=p%iw,y=Math.floor(p/iw);if(x>0)add(p-1);if(x+1<iw)add(p+1);if(y>0)add(p-iw);if(y+1<ih)add(p+iw)}
  for(let p=0;p<seen.length;p++)if(seen[p])raw[p*4+3]=0;
  let left=iw,top=ih,right=-1,bottom=-1;
  for(let y=0;y<ih;y++)for(let x=0;x<iw;x++){if(raw[(y*iw+x)*4+3]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}}
  if(right<left||bottom<top||last===0)throw Error("Tenant legacy icon transparency failed");
  const cropped=await sharp(raw,{raw:{width:iw,height:ih,channels:4}}).extract({left,top,width:right-left+1,height:bottom-top+1}).png().toBuffer();
  for(const n of [180,192,512]){
   const size=Math.round(n*.88),pad=Math.floor((n-size)/2);
   const png=await sharp(cropped).resize(size,size,{fit:"contain",background:{r:0,g:0,b:0,alpha:0}}).extend({top:pad,left:pad,bottom:n-size-pad,right:n-size-pad,background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
   const decoded=PNG.sync.read(png);
   if(decoded.width!==n||decoded.height!==n||decoded.data[3]!==0||!decoded.data.some((value:number,index:number)=>index%4===3&&value===255))throw Error("Tenant legacy icon PNG contract failed");
   this.emitFile({type:"asset",fileName:"tenant-legacy-icon-v1-"+n+".png",source:png});
  }
  const shellAssets=assets.filter(x=>!/^assets\/(?:CONTACTEZ|photo-0[1-4])-[^/]+\.(?:jpe?g)$/i.test(x));
  const files=["/","/manifest.webmanifest","/loyable-logo.jpg","/icon-192.svg","/icon-512.svg",...shellAssets.map(x=>"/"+x)];
  this.emitFile({type:"asset",fileName:"sw.js",source:template.replace("__LOYABLE_CACHE__",JSON.stringify("loyable-shell-"+hash)).replace("__LOYABLE_STATIC__",JSON.stringify(files))});
 }
},{
 name:"loyable-market-static-entry",apply:"build",
 configResolved(config){marketOut=resolve(config.root,config.build.outDir)},
 closeBundle(){
  const out=marketOut;
  const html=readFileSync(join(out,"index.html"),"utf8");
  if(!html.includes("</head>")||!html.includes('id="root"'))throw Error("Marketplace HTML shell missing");
  const shell=html.replace(/<script\b[^>]*\bsrc=["']\/loyable-pwa-route\.js["'][^>]*>\s*<\/script>/i,"").replace("</head>",'<link rel="manifest" href="/marketplace-manifest.webmanifest?v=immo-launch2"><meta name="theme-color" content="#082A5D"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Loyable IMMO"><link rel="apple-touch-icon" href="/marketplace-icon-2026-180.png"></head>').replace("<title>Loyable</title>","<title>Loyable IMMO</title>").replace('<div id="root"></div>','<div id="root"><main style="padding:32px;font-family:system-ui;color:#082A5D"><strong>Loyable IMMO</strong><p>Chargement du Marketplace…</p><p><a href="/marketplace/?retry=1">Réessayer si le chargement ne se termine pas</a></p></main></div>');
  for(const route of ["marketplace","marketplace/faq","marketplace/contact"]){const dir=join(out,route);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,"index.html"),shell)}
  const tenant=shell.replace("/marketplace-manifest.webmanifest?v=immo-launch2","/tenant-manifest.webmanifest?v=legacy1").replace("/marketplace-icon-2026-180.png","/tenant-legacy-icon-v1-180.png").replace('content="Loyable IMMO"','content="Loyable accès"').replace("<title>Loyable IMMO</title>","<title>Loyable accès</title>").replace(/<div id="root">[\s\S]*?<\/div>/,'<div id="root"><main style="padding:32px;font-family:system-ui;color:#082A5D"><strong>Loyable accès</strong><p>Chargement de votre espace locataire…</p><p><a href="/locataire/?retry=1">Réessayer</a></p></main></div>');
  const tenantDir=join(out,"locataire");mkdirSync(tenantDir,{recursive:true});writeFileSync(join(tenantDir,"index.html"),tenant);
 }
}]});
