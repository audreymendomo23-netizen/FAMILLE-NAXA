import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const read=(name:string)=>readFileSync(new URL(name,import.meta.url));
export default defineConfig({plugins:[react(),{
 name:"loyable-pwa-shell",apply:"build",enforce:"post",
 generateBundle(_,bundle){
  const logo=read("./public/loyable-logo.jpg");
  const manifest=read("./public/manifest.webmanifest");
  const template=read("./src/sw-template.js").toString("utf8");
  const assets=Object.keys(bundle).filter(x=>x.startsWith("assets/")&&!x.endsWith(".map")).sort();
  const hash=createHash("sha256").update(logo).update(manifest).update(template).update(JSON.stringify(assets)).digest("hex").slice(0,16);
  for(const n of [192,512]){
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+n+'" height="'+n+'" viewBox="0 0 '+n+' '+n+'"><rect width="100%" height="100%" fill="#ffffff"/><image width="'+n+'" height="'+n+'" preserveAspectRatio="xMidYMid meet" href="data:image/jpeg;base64,'+logo.toString("base64")+'"/></svg>';
   this.emitFile({type:"asset",fileName:"icon-"+n+".svg",source:svg});
  }
  const shellAssets=assets.filter(x=>!/^assets\/(?:CONTACTEZ|photo-0[1-4])-[^/]+\.(?:jpe?g)$/i.test(x));
  const files=["/","/manifest.webmanifest","/loyable-logo.jpg","/icon-192.svg","/icon-512.svg",...shellAssets.map(x=>"/"+x)];
  this.emitFile({type:"asset",fileName:"sw.js",source:template.replace("__LOYABLE_CACHE__",JSON.stringify("loyable-shell-"+hash)).replace("__LOYABLE_STATIC__",JSON.stringify(files))});
 }
}]});
