import {mkdir,writeFile,readFile,copyFile,rm,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {products,sectors} from './catalogue.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),dist=path.join(root,'dist');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const A=(url,label,cls='')=>'<a class="'+cls+'" href="'+esc(url)+'">'+esc(label)+'</a>';
const arrow=(url,label)=>A(url,label+' ↗','action');
const nav=[['/solutions/','Solutions'],['/groupe/','Groupe'],['/assistance/','Assistance'],['/applications/','Ouvrir une application']];
const footer=[['/composer/','Composer mes solutions'],['/experience/','Démonstrations'],['/academy/','Formation'],['/contact/','Contact'],['/legal/','Informations légales']];
const routes=new Map();
const media=JSON.parse(await readFile(path.join(root,'media.json'),'utf8'));
await rm(dist,{recursive:true,force:true});await mkdir(dist,{recursive:true});
const mediaFiles=new Map();
for(const asset of media.assets){
 if(!asset.rightsVerified||!asset.source||!asset.credit||!asset.alt||!asset.license||!Array.isArray(asset.variants)||!asset.variants.length)throw Error('Unverified media: '+asset.id);
 for(const variant of asset.variants){
  if(!/^media\/[a-z0-9][a-z0-9._-]*\.(avif|webp|jpg|jpeg)$/i.test(variant.file)||!Number.isInteger(variant.width)||variant.width<1||!Number.isInteger(variant.height)||variant.height<1||!/^([a-f0-9]{64})$/.test(variant.sha256))throw Error('Invalid media record');
  const source=path.join(root,variant.file),bytes=await readFile(source);
  if(createHash('sha256').update(bytes).digest('hex')!==variant.sha256)throw Error('Media hash mismatch');
  await mkdir(path.join(dist,'media'),{recursive:true});await copyFile(source,path.join(dist,variant.file));
 }
 mediaFiles.set(asset.id,asset);
}
function photo(id,animate=false){
 const a=mediaFiles.get(id);if(!a)return '';
 const list=[...a.variants].sort((x,y)=>x.width-y.width),fallback=list.at(-1);
 const web=list.filter(v=>v.file.endsWith('.webp')),avif=list.filter(v=>v.file.endsWith('.avif'));
 const srcset=vs=>vs.map(v=>'/'+v.file+' '+v.width+'w').join(', ');
 return '<figure class="editorial-photo'+(animate?' motion':'')+'"><picture>'+[avif,web].filter(v=>v.length).map(v=>'<source type="image/'+(v===avif?'avif':'webp')+'" srcset="'+esc(srcset(v))+'" sizes="(max-width: 760px) 100vw, 56vw">').join('')+'<img src="/'+esc(fallback.file)+'" width="'+fallback.width+'" height="'+fallback.height+'" alt="'+esc(a.alt)+'" '+(id==='hero'?'fetchpriority="high"':'loading="lazy"')+' decoding="async"></picture><figcaption>'+esc(a.credit)+'</figcaption></figure>';
}
function page(url,title,description,body){routes.set(url,{title,description,body});}
function head(k,title,desc){return '<header class="page-intro"><p class="eyebrow">'+esc(k)+'</p><h1>'+esc(title)+'</h1><p class="lede">'+esc(desc)+'</p></header>';}
function productRow(p){return '<li class="directory-row" data-search="'+esc(p.name+' '+p.description+' '+sectors.find(s=>s.slug===p.sector).name)+'"><a href="/solutions/'+p.slug+'/"><strong>'+esc(p.name)+'</strong><span>'+esc(p.description)+'</span><span aria-hidden="true">↗</span></a></li>';}
function sectorRow(s){return '<li class="sector-row"><a href="/metiers/'+s.slug+'/"><strong>'+esc(s.name)+'</strong><span aria-hidden="true">↗</span></a></li>';}
function section(title,body){return '<section class="section"><h2>'+esc(title)+'</h2>'+body+'</section>';}
page('/','NAXA — L’ambition prend forme','Des solutions numériques conçues pour les réalités de votre métier.',
 '<section class="hero"><div><p class="eyebrow">TECHNOLOGIE / ENTREPRENEURIAT / AFRIQUE</p><h1>Nous construisons les outils de ceux qui construisent l’Afrique<span class="brand-dot">.</span></h1><p class="lede">Des solutions numériques conçues pour les réalités de votre métier.</p>'+arrow('/solutions/','Découvrir nos solutions')+'</div>'+photo('hero',true)+'</section>'+
 '<section class="section sector-section"><div><p class="eyebrow">01 / NOS MÉTIERS</p><h2>À chaque métier,<br>sa solution.</h2></div><ul class="directory">'+sectors.map(sectorRow).join('')+'</ul></section>'+
 '<section class="section split"><div><p class="eyebrow">02 / COMPOSER</p><h2>Votre activité.<br>Vos solutions.</h2><p class="lede">Identifiez les outils correspondant à vos activités.</p>'+arrow('/composer/','Composer mon environnement')+'</div>'+photo('commerce',true)+'</section>'+
 '<section class="section split"><div><p class="eyebrow">03 / NOTRE VISION</p><h2>La technologie doit s’adapter à votre réalité.</h2>'+arrow('/groupe/','Découvrir NAXA')+'</div>'+photo('groupe')+'</section>'+
 section('Retrouvez vos outils', '<ul class="plain-links">'+[['/applications/','Applications'],['/academy/','Formation'],['/assistance/','Assistance']].map(([u,l])=>'<li>'+A(u,l+' ↗')+'</li>').join('')+'</ul>'));
page('/solutions/','Nos solutions','Les solutions de l’écosystème NAXA.',head('01 / SOLUTIONS','À chaque métier, sa solution.','Explorez les outils numériques par métier.')+'<label for="catalogue-search">Rechercher une solution ou un métier</label><input id="catalogue-search" type="search" autocomplete="off"><p id="catalogue-count" aria-live="polite">13 solutions</p><ul class="directory" id="catalogue">'+products.map(productRow).join('')+'</ul>');
for(const s of sectors)page('/metiers/'+s.slug+'/',s.name,s.description,head('MÉTIERS',s.name,s.description)+photo(s.slug,true)+section('Solutions associées','<ul class="directory">'+products.filter(p=>p.sector===s.slug).map(productRow).join('')+'</ul>')+arrow('/composer/','Composer mes solutions'));
for(const p of products)page('/solutions/'+p.slug+'/',p.name,p.description,head('SOLUTIONS / '+sectors.find(s=>s.slug===p.sector).name,p.name,p.description)+photo(p.slug)+section('Découvrir la solution','<p>'+esc(p.description)+'</p><p>Consultez les informations de disponibilité avant de choisir une offre.</p>'+arrow('/applications/','Accès aux applications')+arrow('/assistance/','Poser une question')));
page('/composer/','Composer mes solutions','Choisissez les activités qui vous concernent.',head('BUSINESS BUILDER','Votre activité. Vos solutions.','Sélectionnez un ou plusieurs métiers pour découvrir les solutions associées.')+'<form id="builder"><fieldset><legend>Vos activités</legend>'+sectors.map(s=>'<label class="check"><input type="checkbox" name="sector" value="'+s.slug+'"> '+esc(s.name)+'</label>').join('')+'</fieldset><button type="submit">Voir mes solutions ↗</button></form><section id="recommendations" aria-live="polite"><h2>Vos recommandations</h2><p>Sélectionnez vos activités.</p></section><noscript><p>Vous pouvez également consulter le '+A('/solutions/','catalogue')+'.</p></noscript>');
page('/applications/','Applications','Accès aux versions officielles.',head('APPLICATIONS','Vos outils, où que vous soyez.','Retrouvez les solutions et leurs informations d’accès.')+'<ul class="directory">'+products.map(p=>'<li class="directory-row"><a href="/solutions/'+p.slug+'/"><strong>'+esc(p.name)+'</strong><span>Consulter la solution</span><span aria-hidden="true">↗</span></a></li>').join('')+'</ul><p>Les liens de téléchargement sont affichés uniquement après vérification des versions officielles.</p>');
page('/experience/','Démonstrations','Découvrir les solutions.',head('EXPERIENCE','Découvrez avant de choisir.','Explorez les usages présentés dans les fiches solutions.')+arrow('/solutions/','Découvrir les solutions'));
page('/academy/','Formation','Ressources et prise en main.',head('ACADEMY','Apprenez à votre rythme.','Retrouvez les ressources de prise en main par solution.')+section('Premiers pas','<p>Choisissez votre solution pour identifier son domaine d’utilisation.</p>'+arrow('/solutions/','Parcourir les solutions')));
page('/groupe/','Le groupe NAXA','Technologie et entrepreneuriat.',head('LE GROUPE','L’ambition prend forme.','La technologie doit s’adapter à votre réalité.')+photo('groupe',true)+section('Notre approche','<p>Des outils conçus pour les besoins des entreprises, des professionnels et de leurs équipes.</p>'+arrow('/solutions/','Découvrir les solutions')));
page('/assistance/','Assistance','Trouvez les informations utiles.',head('ASSISTANCE','Comment pouvons-nous vous aider ?','Choisissez votre solution ou consultez les questions fréquentes.')+section('Questions fréquentes','<details><summary>Comment choisir une solution ?</summary><p>Parcourez les métiers ou composez votre environnement avec le conseiller.</p></details><details><summary>Comment accéder à une application ?</summary><p>Consultez les informations d’accès sur la page Applications.</p></details><details><summary>Comment vérifier un téléchargement ?</summary><p>Utilisez uniquement un lien de distribution officiel et vérifié.</p></details>'+arrow('/applications/','Applications')+arrow('/contact/','Contact')));
page('/contact/','Contact','Demandes commerciales et partenariats.',head('CONTACT','Parlons de votre projet.','Découvrez les solutions correspondant à votre activité.')+arrow('/composer/','Identifier mes besoins'));
page('/legal/','Informations légales','Informations sur le portail.',head('INFORMATIONS LÉGALES','Informations légales.','Le portail présente les solutions NAXA.')+'<p>Les informations juridiques complètes devront être publiées avant la mise en service commerciale.</p>');
page('/404.html','Page introuvable','Retour à l’accueil.',head('404','Cette page n’est pas disponible.','Retrouvez les solutions NAXA.')+arrow('/','Retour à l’accueil'));
function render(url,{title,description,body}){return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="'+esc(description)+'"><meta name="robots" content="noindex,nofollow"><title>'+esc(title)+' | NAXA</title><link rel="stylesheet" href="/style.css"><script type="module" src="/portal.mjs"></script></head><body><a class="skip" href="#main">Aller au contenu</a><header class="site-header"><a class="wordmark" href="/" aria-label="NAXA accueil">NAXA<span class="brand-dot">.</span></a><nav aria-label="Navigation principale">'+nav.map(([u,l])=>A(u,l)).join('')+'</nav></header><main id="main">'+body+'</main><footer class="site-footer"><div class="brand-rule" aria-hidden="true"></div><div class="footer-content"><a class="wordmark" href="/">NAXA<span class="brand-dot">.</span></a><nav aria-label="Pied de page">'+footer.map(([u,l])=>A(u,l)).join('')+'</nav><p>Technologie. Entrepreneuriat. Afrique.</p></div></footer></body></html>';}
for(const [url,data] of routes){const file=path.join(dist,url==='/'?'index.html':url==='/404.html'?'404.html':url.slice(1)+'index.html');await mkdir(path.dirname(file),{recursive:true});await writeFile(file,render(url,data));}
for(const file of ['style.css','portal.mjs','catalogue.mjs','_headers','robots.txt'])await copyFile(path.join(root,file),path.join(dist,file));
await writeFile(path.join(dist,'routes.json'),JSON.stringify([...routes.keys()]));
console.log('Built '+routes.size+' static pages; verified media records: '+mediaFiles.size);
