import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { products, knownWebEntries } from '../naxa-portal/catalogue.mjs';

const root=dirname(fileURLToPath(import.meta.url)), source=join(root,'../naxa-portal'), dist=join(root,'dist');
const manifest=JSON.parse(await readFile(join(source,'media.json'),'utf8'));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups=[
 {id:'entreprise',title:'Business',caption:'Organiser, protéger et faire grandir vos activités.',slugs:['naxa','naxa-security','naxa-hotel','naxa-services','widemeet']},
 {id:'gestion',title:'ERP & gestion',caption:'Piloter vos opérations, de la vente à la gestion locative.',slugs:['bootik','zipple','loyable','grillad']},
 {id:'finance',title:'Fintech',caption:'Simplifier le suivi des opérations et des cotisations.',slugs:['kiosko','cotiz']},
 {id:'education',title:'Edtech & emploi',caption:'Accompagner les parcours scolaires et professionnels.',slugs:['campus237','jobly']}
];
if(new Set(groups.flatMap(g=>g.slugs)).size!==products.length||groups.flatMap(g=>g.slugs).length!==products.length||!products.every(p=>groups.some(g=>g.slugs.includes(p.slug))))throw Error('Catalogue incomplet');
await rm(dist,{recursive:true,force:true}); await mkdir(join(dist,'media'),{recursive:true});
const logos=new Map();
for(const a of manifest.assets.filter(a=>a.kind==='logo')){
 if(!/^media\/[a-z0-9][a-z0-9._-]*\.(png|jpg|webp)$/i.test(a.file))throw Error('Asset path');
 const bytes=await readFile(join(source,a.file));
 const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(hash!==a.gitBlob)throw Error('Asset hash '+a.id);
 await copyFile(join(source,a.file),join(dist,a.file));logos.set(a.product,a.file);
}
if(!logos.has('naxa')||products.some(p=>!logos.has(p.slug)))throw Error('Logo manquant');
const logo=(slug,cls='',alt='')=>'<img class="'+cls+'" src="./'+esc(logos.get(slug))+'" alt="'+esc(alt)+'" decoding="async" '+(cls==='brand'?'fetchpriority="high"':'loading="lazy"')+'>';
const row=p=>{
 const url=knownWebEntries[p.slug]; if(url&&new URL(url).protocol!=='https:')throw Error('URL non HTTPS');
 const body=logo(p.slug,'solution-logo')+'<span class="product-copy"><strong>'+esc(p.name)+'</strong><span>'+esc(p.description)+'</span></span>';
 return '<li id="solution-'+esc(p.slug)+'">'+(url?'<a class="product" href="'+esc(url)+'">'+body+'<span class="entry">Accéder <span aria-hidden="true">↗</span></span></a>':'<div class="product">'+body+'<a class="entry" href="mailto:contact@naxa.cm?subject='+encodeURIComponent('Information '+p.name)+'">Se renseigner <span aria-hidden="true">↗</span></a></div>')+'</li>';
};
const sections=groups.map((g,i)=>'<section class="ecosystem" id="'+g.id+'"><div class="section-head"><span class="section-number">0'+(i+1)+'</span><h3>'+g.title+'</h3><p>'+g.caption+'</p></div><ul class="products">'+g.slugs.map(s=>row(products.find(p=>p.slug===s))).join('')+'</ul></section>').join('');
const html='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#ffffff"><meta name="description" content="Découvrez les solutions numériques de NAXA, conçues pour accompagner les activités et les professionnels."><title>NAXA — Des solutions pour votre quotidien professionnel</title><link rel="icon" href="./'+esc(logos.get('naxa'))+'"><link rel="stylesheet" href="./style.css"></head><body><a class="skip" href="#contenu">Aller au contenu</a><header class="header"><div class="wrap header-inner"><a class="brand-link" href="#accueil" aria-label="NAXA — accueil">'+logo('naxa','brand','NAXA')+'</a><nav aria-label="Navigation principale"><a href="#solutions">Nos solutions</a><a href="#groupe">À propos</a><a href="#contact">Contact</a></nav></div></header><main id="contenu"><section id="accueil" class="hero wrap"><div class="hero-content"><p class="eyebrow"><span></span> Le numérique au service de vos activités</p><h1>Vos ambitions.<br>Nos <em>solutions.</em></h1><p class="lead">Des outils numériques pensés pour les réalités des entreprises, des professionnels et des particuliers.</p><a class="primary" href="#solutions">Découvrir nos solutions <span aria-hidden="true">↓</span></a></div><div class="hero-mark" aria-hidden="true"><div class="mark-green"></div><div class="mark-yellow"></div><div class="mark-word">NAXA<span>.</span></div><div class="mark-label">Des métiers. Des solutions.<br>Une même ambition.</div></div></section><section class="wrap directory" id="solutions"><div class="directory-intro"><div><p class="eyebrow">Notre écosystème</p><h2>À chaque activité,<br>sa solution.</h2></div><p>Explorez nos univers et retrouvez les outils adaptés à vos besoins.</p></div><nav class="index" aria-label="Écosystèmes">'+groups.map(g=>'<a href="#'+g.id+'">'+g.title+' <span aria-hidden="true">↓</span></a>').join('')+'</nav>'+sections+'</section><section class="about wrap" id="groupe"><p class="eyebrow">À propos de NAXA</p><h2>Le numérique,<br>au plus près de vous.</h2><p>NAXA développe un ensemble de solutions destinées à simplifier la gestion quotidienne, accompagner les métiers et faciliter l’accès aux services numériques. Notre démarche part des besoins concrets des utilisateurs.</p></section><section class="contact wrap" id="contact"><div><p class="eyebrow">Parlons de vos besoins</p><h2>Construisons la suite.</h2></div><a class="primary" href="mailto:contact@naxa.cm">Contacter NAXA <span aria-hidden="true">↗</span></a></section></main><footer><div class="wrap footer-inner"><a class="brand-link" href="#accueil" aria-label="NAXA — retour en haut">'+logo('naxa','brand','NAXA')+'</a><span>Copyright © 2026 NAXA, All rights reserved.</span><a href="mailto:contact@naxa.cm">contact@naxa.cm</a></div></footer><script src="./motion.js" defer></script></body></html>';
await writeFile(join(dist,'index.html'),html);
await copyFile(join(root,'style.css'),join(dist,'style.css'));
await copyFile(join(root,'motion.js'),join(dist,'motion.js'));
await writeFile(join(dist,'_headers'),"/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Robots-Tag: noindex, nofollow\n  Content-Security-Policy: default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'\n");
console.log('NAXA V2 — 1 page, '+products.length+' solutions, '+Object.keys(knownWebEntries).length+' liens web documentés.');
