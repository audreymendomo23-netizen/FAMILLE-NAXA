import React,{useEffect,useState} from 'react';
import {client} from './connected-api.mjs';
import {ClassicMenu} from './ClassicMenu';
export function PublicClassicMenu({url,publicKey,slug}:{url:string;publicKey:string;slug:string}){
 const [data,D]=useState<any>(null),[error,E]=useState(false);
 useEffect(()=>{let alive=true;D(null);E(false);client(url,publicKey)({action:'menu_public_read',slug}).then(v=>{if(alive){if(!v||!Array.isArray(v.items)||!v.design||typeof v.site_name!=='string')E(true);else D(v)}}).catch(()=>{if(alive)E(true)});return()=>{alive=false}},[url,publicKey,slug]);
 return <main><h1>Carte GRILLAD</h1>{error?<p role="status">Carte indisponible ou lien révoqué.</p>:data?<><p>Consultation uniquement. Demandez votre commande au vendeur.</p><ClassicMenu key={slug+':'+data.revision} items={data.items} siteName={data.site_name} publicMenu directSlug={slug} initialDesign={data.design}/></>:<p>Chargement de la carte…</p>}</main>
}
