import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {resolve,join} from "node:path";
import {marketPhotoPlugin} from "./market-build-photos.mjs";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {transparentBrand} from "./transparent-brand.mjs";
const read=(name:string)=>readFileSync(new URL(name,import.meta.url));
const uiBrandSources:Record<string,string>={"loyable-brand-ui-transparent-v1.png":"./public/loyable-brand-2026.png","naxa-signature-ui-transparent-v1.png":"./public/naxa-sticker-logo.png"};
let marketOut:string;
export default defineConfig({plugins:[react(),marketPhotoPlugin(),{
 name:"loyable-ui-brand-dev",apply:"serve",configureServer(server){server.middlewares.use(async(req,res,next)=>{const name=(req.url??"").split("?")[0].slice(1);if(!Object.prototype.hasOwnProperty.call(uiBrandSources,name))return next();try{const png=await transparentBrand(read(uiBrandSources[name]));res.setHeader("Content-Type","image/png");res.setHeader("Cache-Control","no-store");res.end(png)}catch(error){next(error)}})}
},{
 name:"loyable-pwa-shell",apply:"build",enforce:"post",
 async generateBundle(_,bundle){
  // One approved launcher source: the house previously shown on the landlord login.
  const iconSource=read("./public/loyable-owner-logo-transparent.png");
  const brand=read("./public/loyable-brand-2026.png");
  const uiBrandFiles=Object.keys(uiBrandSources);
  const uiBrandHash=createHash("sha256");
  for(const fileName of uiBrandFiles){const source=await transparentBrand(read(uiBrandSources[fileName]));uiBrandHash.update(source);this.emitFile({type:"asset",fileName,source})}
  const manifest=read("./public/manifest.webmanifest");
  const template=read("./src/sw-template.js").toString("utf8");
  const assets=Object.keys(bundle).filter(x=>x.startsWith("assets/")&&!x.endsWith(".map")).sort();
  const hash=createHash("sha256").update(iconSource).update(brand).update(uiBrandHash.digest()).update(manifest).update(template).update(JSON.stringify(assets)).digest("hex").slice(0,16);
  for(const n of [32,180,192,512]){
   const size=Math.round(n*.88),pad=Math.floor((n-size)/2);
   const png=await sharp(iconSource).resize(size,size,{fit:"contain",background:{r:255,g:255,b:255,alpha:0}}).extend({top:pad,left:pad,bottom:n-size-pad,right:n-size-pad,background:{r:255,g:255,b:255,alpha:0}}).png().toBuffer();
   const meta=await sharp(png).metadata();if(meta.width!==n||meta.height!==n)throw Error("LOYABLE launcher icon dimensions");
   this.emitFile({type:"asset",fileName:"loyable-icon-house-"+n+".png",source:png});
   // Old installed PWAs can still resolve the old URL, but receive the same house.
   if(n!==32){for(const prefix of ["marketplace-icon-2026-","tenant-legacy-icon-v1-"])this.emitFile({type:"asset",fileName:prefix+n+".png",source:png});}
   if(n===192||n===512){const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+n+'" height="'+n+'" viewBox="0 0 '+n+' '+n+'"><image width="'+n+'" height="'+n+'" href="data:image/png;base64,'+png.toString("base64")+'"/></svg>';this.emitFile({type:"asset",fileName:"icon-"+n+".svg",source:svg});}
  }
  const shellAssets=assets.filter(x=>!/^assets\/(?:CONTACTEZ|photo-0[1-4])-[^/]+\.(?:jpe?g)$/i.test(x));
  const files=["/","/manifest.webmanifest","/loyable-brand-2026.png",...uiBrandFiles.map(x=>"/"+x),"/loyable-icon-house-192.png","/loyable-icon-house-512.png",...shellAssets.map(x=>"/"+x)];
  this.emitFile({type:"asset",fileName:"sw.js",source:template.replace("__LOYABLE_CACHE__",JSON.stringify("loyable-shell-"+hash)).replace("__LOYABLE_STATIC__",JSON.stringify(files))});
 }
},{
 name:"loyable-market-static-entry",apply:"build",
 configResolved(config){marketOut=resolve(config.root,config.build.outDir)},
 closeBundle(){
  const out=marketOut;
  const html=readFileSync(join(out,"index.html"),"utf8");
  if(!html.includes("</head>")||!html.includes('id="root"'))throw Error("Marketplace HTML shell missing");
  const shell=html.replace(/<script\b[^>]*\bsrc=["']\/loyable-pwa-route\.js["'][^>]*>\s*<\/script>/i,"").replace("</head>",'<link rel="manifest" href="/marketplace-manifest.webmanifest?v=brand-house-1"><meta name="theme-color" content="#082A5D"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Loyable IMMO"><link rel="apple-touch-icon" href="/loyable-icon-house-180.png"></head>').replace("<title>Loyable</title>","<title>Loyable IMMO</title>").replace('<div id="root"></div>','<div id="root"><main style="padding:32px;font-family:system-ui;color:#082A5D"><strong>Loyable IMMO</strong><p>Chargement du Marketplace…</p><p><a href="/marketplace/?retry=1">Réessayer si le chargement ne se termine pas</a></p></main></div>');
  for(const route of ["marketplace","marketplace/faq","marketplace/contact"]){const dir=join(out,route);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,"index.html"),shell)}
  const tenant=shell.replace("/marketplace-manifest.webmanifest?v=brand-house-1","/tenant-manifest.webmanifest?v=brand-house-1").replace("/loyable-icon-house-180.png","/loyable-icon-house-180.png").replace('content="Loyable IMMO"','content="Loyable accès"').replace("<title>Loyable IMMO</title>","<title>Loyable accès</title>").replace(/<div id="root">[\s\S]*?<\/div>/,'<div id="root"><main style="padding:32px;font-family:system-ui;color:#082A5D"><strong>Loyable accès</strong><p>Chargement de votre espace locataire…</p><p><a href="/locataire/?retry=1">Réessayer</a></p></main></div>');
  const tenantDir=join(out,"locataire");mkdirSync(tenantDir,{recursive:true});writeFileSync(join(tenantDir,"index.html"),tenant);
 }
}]});
