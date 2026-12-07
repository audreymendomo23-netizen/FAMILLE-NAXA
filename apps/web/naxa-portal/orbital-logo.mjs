// Per-source neutral matte removal on original raster bytes; preserve genuine colored marks.
export async function orbitalLogo(sharp,bytes,slug,target){
 const light=new Set(['bootik','cotiz','jobly','kiosko','naxa-hotel','zipple']),modeHint=slug==='naxa-services'?'dark':light.has(slug)?'light':null;
 const {data,info}=await sharp(bytes).rotate().ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width:w,height:h}=info;
 // Detect an opaque neutral matte only from the border; preserve genuine alpha and colored backgrounds.
 let transparent=0,edge=0,white=0,dark=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(data[i+3]<240)transparent++;if(x!==0&&y!==0&&x!==w-1&&y!==h-1)continue;edge++;const lo=Math.min(data[i],data[i+1],data[i+2]),hi=Math.max(data[i],data[i+1],data[i+2]);if(lo>225&&hi-lo<30)white++;if(hi<55&&hi-lo<24)dark++;}
 const mode=modeHint??(transparent>w*h*.01?null:white/edge>.85?'light':dark/edge>.85?'dark':null);
 // For the documented opaque white/black source files remove both exterior AND enclosed matte regions.
 // Soft alpha on near-neutral pixels removes white JPEG fringes without deleting saturated yellow/blue/green marks.
 if(mode)for(let i=0;i<data.length;i+=4){const r=data[i],g=data[i+1],b=data[i+2],lo=Math.min(r,g,b),hi=Math.max(r,g,b),chroma=hi-lo;let a=1;
  if(mode==='light'&&chroma<48&&lo>190)a=Math.max(0,Math.min(1,(247-lo)/37,chroma/48+(247-lo)/57));
  if(mode==='light'&&lo>=231&&chroma<=24)a=0;
  if(mode==='dark'&&chroma<30&&hi<80)a=Math.max(0,Math.min(1,(hi-30)/42+chroma/30));
  if(mode==='dark'&&hi<=43&&chroma<=16)a=0;
  if(a<1){const matte=mode==='light'?255:17;for(let c=0;c<3;c++)data[i+c]=a>.01?Math.round(Math.max(0,Math.min(255,(data[i+c]-matte*(1-a))/a))):0;data[i+3]=Math.round(data[i+3]*a);}
 }
 let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>25){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 if(x1<x0||y1<y0)throw Error('Empty logo '+slug);
 await sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1}).resize(640,360,{fit:'inside',withoutEnlargement:true}).webp({quality:90,alphaQuality:100}).toFile(target);
 return sharp(target).metadata();
}

// The pharmacy sub-brand is derived from the verified institutional original, not redrawn.
export async function pharmacyLogo(sharp,bytes){
 const word=await sharp(bytes).extract({left:208,top:0,width:470,height:177}).png().toBuffer();
 const plus=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="177" viewBox="0 0 100 177"><path d="M38 40h24v35h35v24H62v35H38V99H3V75h35z" fill="#FFCC00"/></svg>');
 return sharp({create:{width:586,height:177,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:word,left:0,top:0},{input:plus,left:486,top:0}]).png().toBuffer();
}
