import React,{useState,useEffect,useId} from 'react';
import QRCode from 'qrcode';
import {classicRows,menuFamilies,menuPhoto,publicMenuLink} from './classic-menu.mjs';
import './classic-menu.css';
const money=(v:number)=>new Intl.NumberFormat('fr-CM').format(v)+' FCFA';
export function MenuReferencePhoto({name}:{name:string}){
 const p=menuPhoto(name);return p?<figure className="gr-menu-photo"><img src={p.path} alt={name+' — photo de référence'} loading="eager" decoding="async"/><figcaption>Photo illustrative · <a href={p.source} target="_blank" rel="noreferrer">{p.author}</a> · <a href={p.license_url} target="_blank" rel="noreferrer">{p.license}</a> · WebP redimensionné</figcaption></figure>:null
}
type Props={items:any[];siteName:string;qr?:string;publicMenu?:boolean;loaded?:boolean};
export function ClassicMenu({items,siteName,qr,publicMenu=false,loaded=true}:Props){
 const [open,O]=useState(false),[image,I]=useState(''),[qrError,E]=useState(false),[accent,A]=useState('#C2410C'),[title,T]=useState('Carte des grillades'),[photos,P]=useState(true);
 const id=useId();const link=publicMenu&&qr?publicMenuLink(qr,window.location.origin):null;
 useEffect(()=>{let live=true;I('');E(false);if(open&&link)QRCode.toDataURL(link,{width:360,margin:4,errorCorrectionLevel:'M'}).then(s=>{if(live)I(s)}).catch(()=>{if(live)E(true)});return()=>{live=false}},[open,link]);
 const rows=classicRows(items,publicMenu);
 async function printMenu(){const target=document.getElementById(id);if(!target||!loaded)return;await Promise.all(Array.from(target.querySelectorAll('img')).map(img=>img.decode().catch(()=>{})));if(!target.isConnected)return;target.setAttribute('data-gr-menu-print','true');const clean=()=>target.removeAttribute('data-gr-menu-print');window.addEventListener('afterprint',clean,{once:true});try{window.print()}finally{clean();window.removeEventListener('afterprint',clean)}}
 if(!loaded)return null;
 return <section className="gr-classic-entry"><button type="button" className="quiet" onClick={()=>O(!open)} aria-expanded={open}>{open?'Fermer la carte classique':'Voir la carte classique'}</button>{open&&<>
 {!publicMenu&&<div className="gr-menu-controls"><p>Prévisualisation locale de la carte du point de vente. Ne publie rien et ne change aucun prix.</p><label>Titre<input value={title} maxLength={80} onChange={e=>T(e.target.value)}/></label><label>Couleur d’accent<input type="color" value={accent} onChange={e=>A(e.target.value)}/></label><label><input type="checkbox" checked={photos} onChange={e=>P(e.target.checked)}/>Photos de référence</label></div>}
 <div id={id} className="gr-classic-menu" style={{'--gr-menu-accent':accent} as React.CSSProperties}><header><span>GRILLAD</span><h2>{title||'Carte des grillades'}</h2><p>{siteName}</p></header>{rows.length===0&&<p>Aucun article à afficher.</p>}{menuFamilies.map(f=>{const group=rows.filter(x=>x.family===f);return group.length?<section key={f}><h3>{f}</h3>{group.map(x=><div className="gr-menu-item" key={x.id}>{photos&&<MenuReferencePhoto name={x.name}/>}<div><strong>{x.name}</strong><p>{x.available?'Disponible':'Indisponible'}</p></div><b>{money(x.price)}</b></div>)}</section>:null})}<footer><p>Prix et disponibilités à la consultation. La confirmation du vendeur fait foi.</p><p>{new Date().toLocaleString('fr-CM',{timeZone:'Africa/Douala'})}</p>{image&&<figure><img width="144" height="144" src={image} alt="QR de la carte GRILLAD Connect"/><figcaption>Scannez pour consulter le catalogue et commander auprès de GRILLAD.</figcaption></figure>}</footer></div>
 {qrError&&<p role="status">QR indisponible. Réessayez avant impression.</p>}<button type="button" disabled={!!link&&!image} onClick={printMenu}>Imprimer / Enregistrer en PDF</button></>}</section>
}
