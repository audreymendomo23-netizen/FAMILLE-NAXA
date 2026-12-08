import React,{useEffect,useRef,useState} from "react";
import catalog from "./dining-reference-catalog.json";
export type ReferencePhoto={id:string;file:string;author:string;license:string;aliases:string[];path:string;source:string;license_url:string;modifications:string};
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export const referenceCandidates=Object.values(catalog.candidates).flat();
export function referenceId(name:string){const n=norm(name);return catalog.references.find(r=>r.aliases.some(a=>norm(a)===n))?.id??null}
export function approvedReferences(input:unknown):ReferencePhoto[]{
 if(!input||typeof input!=="object"||!Array.isArray((input as any).references))return [];
 return (input as any).references.filter((r:any)=>{const expected=catalog.references.find(x=>x.id===r?.id);return expected&&r.author===expected.author&&r.file===expected.file&&r.license===expected.license&&r.path?.match(new RegExp("^/assets/dining-reference/"+expected.id+"-[a-f0-9]{16}\\.webp$"))&&r.source?.startsWith("https://commons.wikimedia.org/wiki/File:")&&r.license_url?.startsWith("https://creativecommons.org/")}).map((r:any)=>({...r,aliases:catalog.references.find(x=>x.id===r.id)!.aliases}));
}
// Cache only a successful, non-empty validated pack. Transient HTTP/network failures must not poison the session.
export function createReferenceLoader(request:typeof fetch=(...args)=>fetch(...args)){
 let pending:Promise<ReferencePhoto[]>|null=null;
 return ()=>pending??(pending=Promise.resolve().then(()=>request("/assets/dining-reference/index.json",{credentials:"omit"})).then(r=>{if(!r.ok)throw Error("Reference pack unavailable");return r.json()}).then(approvedReferences).then(rows=>{if(!rows.length)pending=null;return rows}).catch(()=>{pending=null;return []}));
}
export const loadReferences=createReferenceLoader();
export function ReferenceCredit({reference,en}:{reference:ReferencePhoto;en:boolean}){return <small className="zp-reference-credit">{en?"Illustrative reference photo, not this venue’s actual dish.":"Photo de référence illustrative, non contractuelle."} <a href={reference.source} target="_blank" rel="noreferrer">{reference.author} · Wikimedia Commons</a> · <a href={reference.license_url} target="_blank" rel="noreferrer">{reference.license}</a> · {en?"Resized / WebP":"Redimensionnée / WebP"}</small>}
export function useDiningReferences(names:string[],enabled:boolean){const [rows,S]=useState<ReferencePhoto[]>([]);const wanted=names.map(referenceId).filter(Boolean).join("|");useEffect(()=>{let live=true;if(enabled&&wanted)loadReferences().then(r=>{if(live)S(r)});return()=>{live=false}},[enabled,wanted]);return (name:string)=>rows.find(x=>x.id===referenceId(name))}

export function ReferenceMenuPhoto({name,en}:{name:string;en:boolean}){const ref=useRef<HTMLDivElement|null>(null),[seen,S]=useState(false),[brokenPath,B]=useState<string|null>(null);useEffect(()=>{const n=ref.current;if(!n)return;if(typeof IntersectionObserver==="undefined"){S(true);return}const io=new IntersectionObserver(v=>{if(v.some(e=>e.isIntersecting)){S(true);io.disconnect()}},{rootMargin:"100px"});io.observe(n);return()=>io.disconnect()},[]);const find=useDiningReferences([name],seen);const row=find(name);return <div ref={ref}>{row&&brokenPath!==row.path&&<><img className="zp-product-photo" src={row.path} loading="lazy" decoding="async" alt={name} onError={()=>B(row.path)}/><ReferenceCredit reference={row} en={en}/></>}</div>}
