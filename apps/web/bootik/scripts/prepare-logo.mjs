// Derive transparent PNG from the owner-supplied original; no redraw or remote service.
import {readFileSync,writeFileSync} from 'node:fs';
import jpeg from 'jpeg-js';
import png from 'pngjs';
const {PNG}=png;
const src=new URL('../public/bootik-logo.jpg',import.meta.url);
const dest=new URL('../public/bootik-logo.png',import.meta.url);
const {width,height,data}=jpeg.decode(readFileSync(src),{useTArray:true,formatAsRGBA:true});
const rgba=Buffer.alloc(width*height*4);
let minX=width,minY=height,maxX=-1,maxY=-1;
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];
 // White and near-white JPEG matte, including enclosed letter counters; retain coloured artwork.
 const min=Math.min(r,g,b);
 const a=min>=244?0:min<=170?255:Math.round((244-min)*255/74);
 if(a===0)continue;
 for(let c=0;c<3;c++)rgba[i+c]=Math.max(0,Math.min(255,Math.round((data[i+c]-255*(1-a/255))/(a/255))));
 rgba[i+3]=a;
 if(a>20){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
}
if(maxX<minX||maxY<minY)throw Error('BOOTIK_LOGO_EMPTY');
const pad=12;minX=Math.max(0,minX-pad);minY=Math.max(0,minY-pad);maxX=Math.min(width-1,maxX+pad);maxY=Math.min(height-1,maxY+pad);
const out=new PNG({width:maxX-minX+1,height:maxY-minY+1});
for(let y=0;y<out.height;y++){const offset=((minY+y)*width+minX)*4;rgba.copy(out.data,y*out.width*4,offset,offset+out.width*4)}
if(!out.data.some((v,i)=>i%4===3&&v===0)||!out.data.some((v,i)=>i%4===3&&v===255))throw Error('BOOTIK_LOGO_ALPHA_INVALID');
writeFileSync(dest,PNG.sync.write(out,{colorType:6}));
console.log('BOOTIK logo: original retained; RGBA PNG '+out.width+'x'+out.height);
