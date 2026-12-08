import React,{useMemo,useState,useEffect} from 'react';
import {client} from './connected-api.mjs';
import {ConnectCustomer} from './ConnectCustomer';
export function ConnectMarket({url,publicKey,table}:{url:string;publicKey:string;table:string}){
 const api=useMemo(()=>client(url,publicKey),[url,publicKey]);const [partners,P]=useState<{id:string;name:string}[]>([]),[selected,S]=useState<string|null>(null),[error,E]=useState(''),[busy,B]=useState(true);
 useEffect(()=>{let live=true;B(true);api({action:'market_list',table}).then(x=>{if(live)P(Array.isArray(x.partners)?x.partners.filter((p:any)=>typeof p.name==='string'&&/^[a-f0-9-]{36}$/i.test(p.id)):[])}).catch(()=>{if(live)E('Partenaires indisponibles.')}).finally(()=>{if(live)B(false)});return()=>{live=false}},[api,table]);
 const partner=partners.find(p=>p.id===selected);
 return <div className="app"><header><strong>GRILLAD Connect · Snack-Bar</strong></header><main><h1>Choisir votre partenaire</h1><p>Chaque partenaire dispose de son propre catalogue, stock et règlement. Les commandes sont indépendantes.</p>{busy?<p>Chargement…</p>:error?<p role="status">{error}</p>:partners.length===0?<p>Aucun partenaire actif.</p>:<nav aria-label="Partenaires GRILLAD">{partners.map(p=><button key={p.id} type="button" aria-pressed={p.id===selected} onClick={()=>S(p.id)}>{p.name}</button>)}</nav>}{partner&&<ConnectCustomer key={partner.id} url={url} publicKey={publicKey} qr={table} partner={partner}/>}</main></div>
}
