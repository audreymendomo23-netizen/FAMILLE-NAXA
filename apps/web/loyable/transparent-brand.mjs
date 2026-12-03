import sharp from "sharp";
// Preserve the canonical source, dimensions, colors and interior white artwork.
// Only neutral, near-white pixels connected to the outside canvas are cleared.
export async function transparentBrand(source){
 const {data,info}=await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width:w,height:h,channels:c}=info;
 if(c!==4||w<1||h<1)throw Error("Invalid brand image");
 const count=w*h,seen=new Uint8Array(count),queue=new Int32Array(count);let head=0,tail=0;
 const visit=(i)=>{if(seen[i])return;seen[i]=1;const o=i*4,r=data[o],g=data[o+1],b=data[o+2];if(data[o+3]===0||(Math.min(r,g,b)>=238&&Math.max(r,g,b)-Math.min(r,g,b)<=18)){queue[tail++]=i;data[o+3]=0}};
 for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x)}
 for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
 while(head<tail){const i=queue[head++],x=i%w,y=Math.floor(i/w);if(x>0)visit(i-1);if(x+1<w)visit(i+1);if(y>0)visit(i-w);if(y+1<h)visit(i+w)}
 return sharp(data,{raw:{width:w,height:h,channels:4}}).png().toBuffer();
}
