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
 const {data,info:{width:w,height:h}}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 // Locate the original green wordmark, excluding the yellow monogram.
 let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const [r,g,b,a]=data.subarray(i,i+4);if(a>100&&g>r+15&&g>b+10){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
 if(x1<x0||y1<y0||x1-x0<w*.5||x0<w*.2)throw Error('Original NAXA wordmark not detected');
 // Preserve exact glyph alpha, replacing only RGB. A separate plus uses pharmacy green.
 const left=Math.max(0,x0-2),top=Math.max(0,y0-2),right=Math.min(w,x1+3),bottom=Math.min(h,y1+3),ww=right-left,hh=bottom-top;
 const word=Buffer.alloc(ww*hh*4);
 for(let y=0;y<hh;y++)for(let x=0;x<ww;x++){const src=((y+top)*w+x+left)*4,dst=(y*ww+x)*4;word[dst]=255;word[dst+1]=204;word[dst+2]=0;word[dst+3]=data[src+3];}
 const side=Math.round(hh*.82),gap=Math.round(hh*.15),thick=Math.round(side*.26),start=Math.floor((side-thick)/2),end=start+thick;
 const plus=Buffer.alloc(side*side*4);for(let y=0;y<side;y++)for(let x=0;x<side;x++){if((x>=start&&x<end)||(y>=start&&y<end)){const j=(y*side+x)*4;plus[j]=0;plus[j+1]=153;plus[j+2]=77;plus[j+3]=255;}}
 return sharp({create:{width:ww+gap+side,height:hh,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite([{input:word,raw:{width:ww,height:hh,channels:4},left:0,top:0},{input:plus,raw:{width:side,height:side,channels:4},left:ww+gap,top:Math.floor((hh-side)/2)}]).png().toBuffer();
}
