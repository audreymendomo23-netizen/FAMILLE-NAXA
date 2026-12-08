import React from 'react';
import {menuPhoto} from '../classic-menu.mjs';
// Adapter to the locally licensed GRILLAD photo pack. No network-dependent image discovery.
export function useDiningReferences(_names:string[],_enabled:boolean){return (name:string)=>menuPhoto(name)??undefined}
export function ReferenceCredit({reference,en}:{reference:any;en:boolean}){return <small className="zp-reference-credit">{en?'Illustrative reference photo.':'Photo de référence illustrative.'} <a href={reference.source} target="_blank" rel="noreferrer">{reference.author}</a> · <a href={reference.license_url} target="_blank" rel="noreferrer">{reference.license}</a> · {reference.cutout?"Détourage et conversion WebP":"WebP redimensionné"}</small>}
export function ReferenceMenuPhoto({name,en}:{name:string;en:boolean}){const r=menuPhoto(name);return r?<figure><img className="zp-product-photo" src={r.path} alt={name} loading="lazy"/><ReferenceCredit reference={r} en={en}/></figure>:null}
