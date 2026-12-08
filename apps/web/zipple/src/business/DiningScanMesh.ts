// Local review format: quantized interleaved xyz/uv; not a source of menu items or grants.
export const SCAN_TRIANGLE_LIMIT=20000;
export const SCAN_TEXTURE_LIMIT=768;
export function decodeDiningScan(bytes:ArrayBuffer,triangles:number):number[]{
 if(!Number.isInteger(triangles)||triangles<100||triangles>SCAN_TRIANGLE_LIMIT||bytes.byteLength!==triangles*30)throw Error("SCAN_BUDGET");
 const view=new DataView(bytes),out:number[]=[];
 for(let i=0;i<bytes.byteLength;i+=10){
  const x=view.getInt16(i,true)/32767,y=view.getInt16(i+2,true)/32767,z=view.getInt16(i+4,true)/32767,u=view.getInt16(i+6,true)/32767,v=view.getInt16(i+8,true)/32767;
  if(Math.abs(x)>.5001||Math.abs(z)>.5001||y<0||y>1||u<0||u>1||v<0||v>1)throw Error("SCAN_VERTEX");
  out.push(x,y,z,u,v)
 }
 return out
}
// Fixed whitelist of actual source identities. An ingredient is not its prepared dish.
export const scanReviewSources={"3DPastry001":["Croissant"],"3DApple002":["Pomme"],"3DMango001":["Mangue"],"3DLemon001":["Citron"]} as const;
export function scanSourceFor(label:string):string|null{
 const n=(x:string)=>x.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
 return Object.entries(scanReviewSources).find(([,labels])=>labels.some(x=>n(x)===n(label)))?.[0]??null
}
