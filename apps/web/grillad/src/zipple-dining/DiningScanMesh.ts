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

export type ApprovedScan={asset:string;aliases:string[];mesh:string;texture:string;mesh_sha256:string;texture_sha256:string;mesh_bytes:number;texture_bytes:number;triangles:number;author:string;source:string;license:string;license_url:string;status:string};
export function approvedDiningScans(input:unknown):ApprovedScan[]{
 if(!input||typeof input!=="object"||!Array.isArray((input as any).scans))return [];
 const seen=new Set<string>();
 return (input as any).scans.filter((r:any)=>{
  const asset=r?.asset;if(typeof asset!=="string"||!Object.prototype.hasOwnProperty.call(scanReviewSources,asset))return false;const aliases=scanReviewSources[asset as keyof typeof scanReviewSources];
  if(!aliases||seen.has(asset)||r.status!=="approved"||r.author!=="ambientCG"||r.license!=="CC0-1.0"||r.source!=="https://ambientcg.com/view?id="+asset||r.license_url!=="https://creativecommons.org/publicdomain/zero/1.0/"||!Array.isArray(r.aliases)||r.aliases.length!==1||r.aliases[0]!==aliases[0])return false;
  if(!Number.isInteger(r.triangles)||r.triangles<100||r.triangles>SCAN_TRIANGLE_LIMIT||r.mesh_bytes!==r.triangles*30||!Number.isInteger(r.texture_bytes)||r.texture_bytes<1||r.texture_bytes>350000)return false;
  if(typeof r.mesh_sha256!=="string"||typeof r.texture_sha256!=="string"||! /^[a-f0-9]{64}$/.test(r.mesh_sha256)||! /^[a-f0-9]{64}$/.test(r.texture_sha256)||r.mesh!==asset+"-"+r.mesh_sha256.slice(0,16)+".mesh"||r.texture!==asset+"-"+r.texture_sha256.slice(0,16)+".webp")return false;
  seen.add(asset);return true
 })
}
let packPromise:Promise<ApprovedScan[]>|null=null;
export function loadApprovedScans(){
 return packPromise??(packPromise=fetch("/assets/dining-scans/index.json",{credentials:"omit"}).then(r=>{if(!r.ok)throw Error("SCAN_INDEX");return r.json()}).then(approvedDiningScans).then(rows=>{if(!rows.length)packPromise=null;return rows}).catch(()=>{packPromise=null;return []}))
}
async function verifiedScanBytes(name:string,size:number,sha:string,signal?:AbortSignal){
 const res=await fetch("/assets/dining-scans/"+name,{credentials:"omit",signal});if(!res.ok)throw Error("SCAN_FETCH");
 const bytes=await res.arrayBuffer();if(bytes.byteLength!==size)throw Error("SCAN_SIZE");
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
 if(hash!==sha)throw Error("SCAN_HASH");return bytes
}
export async function loadDiningScan(row:ApprovedScan,signal?:AbortSignal){
 const [mesh,texture]=await Promise.all([verifiedScanBytes(row.mesh,row.mesh_bytes,row.mesh_sha256,signal),verifiedScanBytes(row.texture,row.texture_bytes,row.texture_sha256,signal)]);
 return {vertices:decodeDiningScan(mesh,row.triangles),texture:new Blob([texture],{type:"image/webp"})}
}
