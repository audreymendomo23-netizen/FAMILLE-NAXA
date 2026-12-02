import {readdir,readFile} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";
import sharp from "sharp";

const VIRTUAL="virtual:loyable-market-photos";
export function marketPhotoPlugin(){
 let config,preparation;
 const assets=new Map();
 const prepare=()=>preparation??=(async()=>{
  const sections={faq:[],contact:[]};
  for(const section of ["faq","contact"]){
   const dir=join(config.root,"design-assets",section);
   const names=(await readdir(dir)).filter(n=>/\.(avif|jpe?g|png|webp)$/i.test(n)).sort();
   for(const name of names){
    const bytes=await readFile(join(dir,name));
    const id=createHash("sha256").update(bytes).update("market-webp-v1").digest("hex").slice(0,16);
    const variants=[];
    for(const size of [768,1440,1920]){
     const {data,info}=await sharp(bytes).rotate().resize({width:size,height:Math.round(size*1.5),fit:"inside",withoutEnlargement:true}).webp({quality:82,effort:4}).toBuffer({resolveWithObject:true});
     if(variants.some(v=>v.width===info.width))continue;
     const fileName="marketplace-media/"+section+"/"+id+"-"+info.width+".webp";
     assets.set("/"+fileName,data);
     variants.push({src:"/"+fileName,width:info.width,height:info.height});
    }
    if(!variants.length)throw Error("No optimized image for "+name);
    const last=variants[variants.length-1];
    sections[section].push({...last,srcSet:variants.map(v=>v.src+" "+v.width+"w").join(", ")});
   }
  }
  return sections;
 })();
 return {name:"loyable-market-photo-variants",
  configResolved(resolved){config=resolved},
  resolveId(id){if(id===VIRTUAL)return "\0"+VIRTUAL},
  async load(id){if(id==="\0"+VIRTUAL)return "export default "+JSON.stringify(await prepare())},
  async buildStart(){if(config.command!=="build")return;await prepare();for(const [path,source] of assets)this.emitFile({type:"asset",fileName:path.slice(1),source})},
  configureServer(server){server.middlewares.use(async(req,res,next)=>{const path=(req.url??"").split("?")[0];if(!path.startsWith("/marketplace-media/"))return next();try{await prepare();const data=assets.get(path);if(!data)return next();res.setHeader("Content-Type","image/webp");res.setHeader("Cache-Control","public,max-age=31536000,immutable");res.end(data)}catch(error){next(error)}})}
 };
}
