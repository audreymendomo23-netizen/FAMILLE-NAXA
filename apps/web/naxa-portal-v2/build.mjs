import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { products, knownWebEntries } from '../naxa-portal/catalogue.mjs';

const root=dirname(fileURLToPath(import.meta.url)), source=join(root,'../naxa-portal'), dist=join(root,'dist');
const manifest=JSON.parse(await readFile(join(source,'media.json'),'utf8'));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups=[
 {id:'entreprise',title:'Business',caption:'Relier le savoir-faire des professionnels aux personnes et aux organisations qui en ont besoin.',slugs:['naxa','naxa-security','naxa-hotel','naxa-services','widemeet']},
 {id:'gestion',title:'ERP & gestion',caption:'Du comptoir au logement, donner de la continuité à des marchés encore fragmentés.',slugs:['bootik','zipple','loyable','grillad']},
 {id:'finance',title:'Fintech',caption:'Donner à la finance de proximité et aux solidarités collectives les moyens de mieux s’organiser.',slugs:['kiosko','cotiz']},
 {id:'education',title:'Edtech & emploi',caption:'Ouvrir des trajectoires, de la vie scolaire à l’autonomie professionnelle.',slugs:['campus237','jobly']}
];
if(new Set(groups.flatMap(g=>g.slugs)).size!==products.length||groups.flatMap(g=>g.slugs).length!==products.length||!products.every(p=>groups.some(g=>g.slugs.includes(p.slug))))throw Error('Catalogue incomplet');
await rm(dist,{recursive:true,force:true}); await mkdir(join(dist,'media'),{recursive:true});
const logos=new Map();
const editorialAssets=new Set(['widemeet','widemeet-home','grillad-table']);
for(const a of manifest.assets.filter(a=>a.kind==='logo'||editorialAssets.has(a.id))){
 if(!/^media\/[a-z0-9][a-z0-9._-]*\.(png|jpg|webp)$/i.test(a.file))throw Error('Asset path');
 const bytes=await readFile(join(source,a.file));
 const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(hash!==a.gitBlob)throw Error('Asset hash '+a.id);
 await copyFile(join(source,a.file),join(dist,a.file));if(a.kind==='logo')logos.set(a.product,a.file);
}
if(!logos.has('naxa')||products.some(p=>!logos.has(p.slug)))throw Error('Logo manquant');
const photo=(id,attrs='')=>{const a=manifest.assets.find(x=>x.id===id&&editorialAssets.has(x.id));if(!a)throw Error('Visual manquant '+id);return '<img src="./'+esc(a.file)+'" alt="" '+attrs+' decoding="async">';};
const fontBytes=Buffer.from((await readFile(join(root,'manrope.base64'),'utf8')).trim(),'base64');
if(createHash('sha1').update('blob '+fontBytes.length+'\0').update(fontBytes).digest('hex')!=='75274da58537d6123b14f2cd0c355ad4681fc2b3')throw Error('Font hash mismatch');
await writeFile(join(dist,'media','manrope.ttf'),fontBytes);
await copyFile(join(root,'manrope-OFL.txt'),join(dist,'media','manrope-OFL.txt'));
const headingFont=Buffer.from((await readFile(join(root,'space-grotesk.base64'),'utf8')).trim(),'base64');
if(createHash('sha1').update('blob '+headingFont.length+'\0').update(headingFont).digest('hex')!=='a1b2e6c26093066510a31147e7aec9abdc8d6c5e')throw Error('Heading font hash mismatch');
await writeFile(join(dist,'media','space-grotesk.ttf'),headingFont);
await copyFile(join(root,'space-grotesk-OFL.txt'),join(dist,'media','space-grotesk-OFL.txt'));
const logo=(slug,cls='',alt='')=>'<img class="'+cls+'" src="./'+esc(logos.get(slug))+'" alt="'+esc(alt)+'" decoding="async" '+(cls==='brand'?'fetchpriority="high"':'loading="lazy"')+'>';
const editorialDescriptions=Object.freeze({
  "naxa": "Rapprocher les patients des pharmacies participantes et donner aux officines les moyens de mieux organiser leur activité.",
  "naxa-security": "Faire de la sécurité une capacité d’organisation et de prévention, en rapprochant équipes et équipements compatibles.",
  "naxa-hotel": "Donner aux établissements indépendants les moyens de mieux maîtriser la chaîne de l’accueil, de la réservation au départ.",
  "naxa-services": "Relier les métiers de service à leurs clients et donner aux professionnels une meilleure lecture de leur activité.",
  "zipple": "Réconcilier l’expérience du client et le travail des équipes, du service à la gestion du restaurant.",
  "grillad": "Rendre visible la valeur du métier de braiseur, en facilitant le suivi des ventes, des coûts et des marges.",
  "bootik": "Rapprocher détaillants et distributeurs pour que l’information puisse circuler au rythme des marchandises.",
  "loyable": "Rapprocher les logements des personnes qui les cherchent et favoriser une relation locative plus claire et mieux suivie.",
  "kiosko": "Donner aux réseaux de finance de proximité les outils pour suivre leurs opérations, leurs soldes et leurs commissions.",
  "cotiz": "Donner une mémoire commune aux engagements collectifs, sans se substituer aux décisions des membres ni aux dépositaires des fonds.",
  "campus237": "Rapprocher les familles et les établissements autour de la vie scolaire, sans effacer le rôle des enseignants.",
  "jobly": "Rapprocher les compétences des opportunités et aider chacun à mieux préparer sa trajectoire professionnelle.",
  "widemeet": "Faire circuler la parole et donner une continuité aux échanges, au-delà des distances et des différences de langue."
});
if(products.some(p=>!editorialDescriptions[p.slug]))throw Error('Description éditoriale manquante');
const row=p=>{
 const url=knownWebEntries[p.slug]; if(url&&new URL(url).protocol!=='https:')throw Error('URL non HTTPS');
 const body=logo(p.slug,'solution-logo')+'<span class="product-copy"><strong>'+esc(p.name)+'</strong><span>'+esc(editorialDescriptions[p.slug])+'</span></span>';
 return '<li id="solution-'+esc(p.slug)+'">'+(url?'<a class="product" href="'+esc(url)+'">'+body+'<span class="entry">Accéder <span aria-hidden="true">↗</span></span></a>':'<div class="product">'+body+'<a class="entry" href="mailto:contact@naxa.cm?subject='+encodeURIComponent('Information '+p.name)+'">Se renseigner <span aria-hidden="true">↗</span></a></div>')+'</li>';
};
const sections=groups.map((g,i)=>'<section class="ecosystem" id="'+g.id+'"><div class="section-head"><h3>'+g.title+'</h3><p>'+g.caption+'</p></div><ul class="products">'+g.slugs.map(s=>row(products.find(p=>p.slug===s))).join('')+'</ul></section>').join('');
const html='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#ffffff"><meta name="description" content="NAXA construit depuis le Cameroun des solutions numériques pour rapprocher les métiers, les personnes et les opportunités."><title>NAXA — Construire aujourd’hui les solutions de demain</title><link rel="icon" href="./'+esc(logos.get('naxa'))+'"><link rel="stylesheet" href="./style.css"></head><body><a class="skip" href="#contenu">Aller au contenu</a><header class="header"><div class="wrap header-inner"><a class="brand-link" href="#accueil" aria-label="NAXA — accueil">'+logo('naxa','brand','NAXA')+'</a><nav aria-label="Navigation principale"><a href="#accueil">Accueil</a><a href="#groupe">À propos</a><a href="#solutions">Nos univers</a><a class="nav-contact" href="#contact">Contact ↗</a></nav></div></header><main id="contenu"><section id="accueil" class="hero"><div class="hero-content"><p class="eyebrow">Entreprendre depuis le Cameroun</p><h1>Construire aujourd’hui les <em>solutions de demain.</em></h1><p class="lead">Derrière chaque métier, des femmes et des hommes bâtissent leur avenir. Nous concevons des outils qui rapprochent leurs compétences, leurs activités et leurs opportunités.</p><a class="primary" href="#solutions">Explorer nos univers <span aria-hidden="true">↓</span></a></div><figure class="hero-photo"><div class="photo-stage">'+photo('widemeet','class="hero-frame current" width="510" height="387" fetchpriority="high"')+photo('widemeet-home','class="hero-frame" width="517" height="415" loading="eager"')+'</div><figcaption><span>Être utile ici. Grandir au-delà de nos frontières.</span><button class="photo-pause" type="button" aria-pressed="false" hidden>Mettre en pause</button></figcaption></figure></section><section class="about wrap" id="groupe"><figure class="about-photo">'+photo('grillad-table','width="495" height="495" loading="lazy"')+'<figcaption>Les métiers de l’économie réelle — illustration.</figcaption></figure><div class="about-copy"><p class="eyebrow">À propos de NAXA</p><h2>Comprendre le terrain. Puis bâtir.</h2><p>La taille d’une activité ne devrait pas déterminer la qualité des outils auxquels elle a accès. Depuis le Cameroun, NAXA développe des solutions à partir des usages réels, avec une exigence de simplicité, de fiabilité et de respect des responsabilités de chacun.</p></div></section><section class="wrap directory" id="solutions"><div class="directory-intro"><div><p class="eyebrow">Notre écosystème</p><h2>Des écosystèmes qui rapprochent les possibles.</h2></div><p>Relier ce qui a longtemps évolué séparément : les personnes, les entreprises et les institutions. Nos solutions sont en développement et en déploiement progressif.</p></div><nav class="index" aria-label="Écosystèmes"><button type="button" data-filter="all" aria-pressed="true" hidden>Tous</button>'+groups.map(g=>'<a href="#'+g.id+'" data-ecosystem="'+g.id+'">'+g.title+' <span aria-hidden="true">↓</span></a>').join('')+'</nav>'+sections+'</section><section class="contact wrap" id="contact"><div><p class="eyebrow">Entrepreneurs, partenaires et institutions</p><h2>Les grandes constructions sont collectives.</h2></div><a class="primary" href="mailto:contact@naxa.cm">Contacter NAXA <span aria-hidden="true">↗</span></a></section></main><footer><div class="wrap footer-inner"><a class="brand-link" href="#accueil" aria-label="NAXA — retour en haut">'+logo('naxa','brand','NAXA')+'</a><span>Copyright © 2026 NAXA, All rights reserved.</span><a href="mailto:contact@naxa.cm">contact@naxa.cm</a></div></footer><script src="./motion.js" defer></script></body></html>';
await writeFile(join(dist,'index.html'),html);
await copyFile(join(root,'style.css'),join(dist,'style.css'));
await copyFile(join(root,'motion.js'),join(dist,'motion.js'));
await writeFile(join(dist,'_headers'),"/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Robots-Tag: noindex, nofollow\n  Content-Security-Policy: default-src 'self'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'\n");
console.log('NAXA V2 — 1 page, '+products.length+' solutions, '+Object.keys(knownWebEntries).length+' liens web documentés.');
