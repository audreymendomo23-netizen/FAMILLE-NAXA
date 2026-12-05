// Only remove known uniform, edge-connected raster backgrounds; never alter the original logo files.
export async function orbitalLogo(sharp,bytes,slug,target){
 const mode=slug==='naxa-services'?'dark':['bootik','cotiz','jobly','kiosko','loyable','naxa-hotel','zipple'].includes(slug)?'light':null;
 const {data,info}=await sharp(bytes).rotate().ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width:w,height:h}=info,n=w*h;
 if(mode){
  const seen=new Uint8Array(n),queue=new Uint32Array(n);let head=0,tail=0;
  const visit=i=>{if(seen[i])return;seen[i]=1;const j=i*4,r=data[j],g=data[j+1],b=data[j+2],lo=Math.min(r,g,b),hi=Math.max(r,g,b);if(data[j+3]<=12||(mode==='light'?lo>=229&&hi-lo<=28:hi<=40&&hi-lo<=20)){queue[tail++]=i;data[j+3]=0;}};
  for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1);}
  while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);if(x>0)visit(i-1);if(x<w-1)visit(i+1);if(y>0)visit(i-w);if(y<h-1)visit(i+w);}
 }
 let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>20){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 if(x1<x0||y1<y0)throw Error('Empty orbital logo '+slug);
 const pipeline=sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1});
 await pipeline.resize(320,180,{fit:'inside',withoutEnlargement:true}).webp({quality:88,alphaQuality:100}).toFile(target);
 return sharp(target).metadata();
}
