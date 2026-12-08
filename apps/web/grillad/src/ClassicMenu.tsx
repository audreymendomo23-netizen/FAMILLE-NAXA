import React,{useState,useEffect,useId} from 'react';
import QRCode from 'qrcode';
import {classicRows,menuFamilies,menuPhoto,publicMenuLink} from './classic-menu.mjs';
import './classic-menu.css';
const money=(v:number)=>new Intl.NumberFormat('fr-CM').format(v)+' FCFA';
export function MenuReferencePhoto({name}:{name:string}){
 const p=menuPhoto(name);return p?<figure className="gr-menu-photo"><img src={p.path} alt={name+' — photo de référence'} loading="eager" decoding="async"/><figcaption>Photo illustrative · <a href={p.source} target="_blank" rel="noreferrer">{p.author}</a> · <a href={p.license_url} target="_blank" rel="noreferrer">{p.license}</a> · WebP redimensionné</figcaption></figure>:null
}
// Adapted from ZIPPLE VenueDesign.normalizeDesignImage: local file only, bounded JPEG.
async function normalizeMenuImage(file:File,logo:boolean){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>10*1024*1024)throw Error('IMAGE_FORMAT');
 const bitmap=await createImageBitmap(file);try{
  if(bitmap.width<1||bitmap.height<1||bitmap.width>12000||bitmap.height>12000)throw Error('IMAGE_DIMENSIONS');
  const canvas=document.createElement('canvas');canvas.width=logo?384:768;canvas.height=logo?384:432;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('IMAGE_UNAVAILABLE');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  const ratio=logo?Math.min(canvas.width/bitmap.width,canvas.height/bitmap.height):Math.max(canvas.width/bitmap.width,canvas.height/bitmap.height);
  const w=bitmap.width*ratio,h=bitmap.height*ratio;ctx.drawImage(bitmap,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
  for(const quality of [.84,.7,.52,.36]){const result=canvas.toDataURL('image/jpeg',quality);if(result.length<=340000&&result.startsWith('data:image/jpeg;base64,'))return result}
  throw Error('IMAGE_SIZE');
 }finally{bitmap.close()}
}
type MenuDesign={title:string;accent:string;photos:boolean;logo:string|null;cover:string|null};
type Props={items:any[];siteName:string;qr?:string;publicMenu?:boolean;loaded?:boolean;owner?:boolean;request?:(body:any)=>Promise<any>};
export function ClassicMenu({items,siteName,qr,publicMenu=false,loaded=true,owner=false,request}:Props){
 const [open,O]=useState(false),[image,I]=useState(''),[qrError,E]=useState(false),[accent,A]=useState('#C2410C'),[title,T]=useState('Carte des grillades'),[photos,P]=useState(true),[logo,L]=useState(''),[cover,C]=useState(''),[mediaError,M]=useState('');
 async function chooseMedia(file:File|undefined,isLogo:boolean){if(!file)return;M('');try{const src=await normalizeMenuImage(file,isLogo);if(isLogo)L(src);else C(src)}catch{M('Image refusée. Choisissez un JPEG, PNG ou WebP valide de moins de 10 Mo.')}}
 const [revision,R]=useState<number|null>(null),[saving,S]=useState(false),[notice,N]=useState(''),[published,Pub]=useState<number|null>(null);
 function applyDesign(d:MenuDesign|null){if(!d)return;T(d.title);A(d.accent);P(d.photos);L(d.logo??'');C(d.cover??'')}
 useEffect(()=>{if(!open||!request)return;let alive=true;R(null);Pub(null);N('');request(publicMenu?{action:'menu_design_public',qr}:{action:'menu_design_read'}).then(v=>{if(!alive)return;applyDesign(publicMenu?v.design:v.draft);if(!publicMenu&&Number.isSafeInteger(v.revision)){R(v.revision);Pub(v.published_revision??null)}}).catch(()=>{if(alive&&!publicMenu)N('Enregistrement serveur indisponible. L’aperçu local reste utilisable.')});return()=>{alive=false}},[open,publicMenu,qr]);
 async function save(publish:boolean){if(!request||revision===null||saving||!owner)return;S(true);N('');try{const v=await request({action:'menu_design_write',revision,publish,design:{title:title.trim()||'Carte des grillades',accent,photos,logo:logo||null,cover:cover||null}});if(!Number.isSafeInteger(v.revision)||v.revision!==revision+1)throw Error('MENU_UNCONFIRMED');R(v.revision);Pub(v.published_revision??null);N(publish?'Carte publiée pour les partenaires autorisés.':'Brouillon enregistré.')}catch{N('Enregistrement non confirmé. Fermez puis rouvrez la carte pour actualiser la version.');R(null)}finally{S(false)}}
 const id=useId();const link=publicMenu&&qr?publicMenuLink(qr,window.location.origin):null;
 useEffect(()=>{let live=true;I('');E(false);if(open&&link)QRCode.toDataURL(link,{width:360,margin:4,errorCorrectionLevel:'M'}).then(s=>{if(live)I(s)}).catch(()=>{if(live)E(true)});return()=>{live=false}},[open,link]);
 const rows=classicRows(items,publicMenu);
 async function printMenu(){const target=document.getElementById(id);if(!target||!loaded)return;await Promise.all(Array.from(target.querySelectorAll('img')).map(img=>img.decode().catch(()=>{})));if(!target.isConnected)return;target.setAttribute('data-gr-menu-print','true');const clean=()=>target.removeAttribute('data-gr-menu-print');window.addEventListener('afterprint',clean,{once:true});try{window.print()}finally{clean();window.removeEventListener('afterprint',clean)}}
 if(!loaded)return null;
 return <section className="gr-classic-entry"><button type="button" className="quiet" onClick={()=>O(!open)} aria-expanded={open}>{open?'Fermer la carte classique':'Voir la carte classique'}</button>{open&&<>
 {!publicMenu&&<div className="gr-menu-controls"><p>Personnalisation de la carte du point de vente. Aucun prix ni stock modifié.</p><label>Titre<input value={title} maxLength={80} onChange={e=>T(e.target.value)}/></label><label>Couleur d’accent<input type="color" value={accent} onChange={e=>A(e.target.value)}/></label><label><input type="checkbox" checked={photos} onChange={e=>P(e.target.checked)}/>Photos de référence</label><label>Logo de l’établissement<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void chooseMedia(e.target.files?.[0],true)}/></label>{logo&&<button type="button" className="quiet" onClick={()=>L('')}>Retirer le logo</button>}<label>Photo de couverture<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void chooseMedia(e.target.files?.[0],false)}/></label>{cover&&<button type="button" className="quiet" onClick={()=>C('')}>Retirer la couverture</button>}{mediaError&&<p role="status">{mediaError}</p>}{owner&&revision!==null&&<><p>Version {revision} · {published===null?'Non publiée':'Publication '+published}</p><button type="button" disabled={saving} onClick={()=>void save(false)}>Enregistrer le brouillon</button><button type="button" disabled={saving} onClick={()=>void save(true)}>Publier la carte partenaire</button></>}{notice&&<p role="status">{notice}</p>}</div>}
 <div id={id} className="gr-classic-menu" style={{'--gr-menu-accent':accent} as React.CSSProperties}><header>{cover&&<img src={cover} alt="" style={{width:'100%',maxHeight:'170px',objectFit:'cover'}}/>}{logo&&<img src={logo} alt="Logo de l’établissement" style={{width:'84px',height:'84px',objectFit:'contain'}}/>}<span>GRILLAD</span><h2>{title||'Carte des grillades'}</h2><p>{siteName}</p></header>{rows.length===0&&<p>Aucun article à afficher.</p>}{menuFamilies.map(f=>{const group=rows.filter(x=>x.family===f);return group.length?<section key={f}><h3>{f}</h3>{group.map(x=><div className="gr-menu-item" key={x.id}>{photos&&<MenuReferencePhoto name={x.name}/>}<div><strong>{x.name}</strong><p>{x.available?'Disponible':'Indisponible'}</p></div><b>{money(x.price)}</b></div>)}</section>:null})}<footer><p>Prix et disponibilités à la consultation. La confirmation du vendeur fait foi.</p><p>{new Date().toLocaleString('fr-CM',{timeZone:'Africa/Douala'})}</p>{image&&<figure><img width="144" height="144" src={image} alt="QR de la carte GRILLAD Connect"/><figcaption>Scannez pour consulter le catalogue et commander auprès de GRILLAD.</figcaption></figure>}</footer></div>
 {qrError&&<p role="status">QR indisponible. Réessayez avant impression.</p>}<button type="button" disabled={!!link&&!image} onClick={printMenu}>Imprimer / Enregistrer en PDF</button></>}</section>
}
