import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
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
  const shellAssets=assets.filter(x=>!/^assets\/(?:CONTACTEZ|photo-0[1-4])-[^/]+\.(?:jpe?g)$/i.test(x));
  const files=["/","/manifest.webmanifest","/loyable-logo.jpg","/icon-192.svg","/icon-512.svg",...shellAssets.map(x=>"/"+x)];
  this.emitFile({type:"asset",fileName:"sw.js",source:template.replace("__LOYABLE_CACHE__",JSON.stringify("loyable-shell-"+hash)).replace("__LOYABLE_STATIC__",JSON.stringify(files))});
 }
}]});
