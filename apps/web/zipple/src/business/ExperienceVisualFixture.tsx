import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {writeFileSync,mkdirSync,readFileSync} from "node:fs";
import {ExperienceHeading,ExperienceNavigation,ExperienceHome,experienceProfile,emptyCapabilities,homeDestinations} from "./ExperienceShell";
// Static isolated visual fixture; actual components, labels only, no API, session, credentials or invented metrics.
const labels:Record<string,string>={home:"Accueil",pilotage:"Pilotage",orders:"Commandes",erp:"Stocks et finances",cash:"Caisse",attendance:"Pointage",station:"Préparation",notifications:"Notifications",profile:"Mon profil",tables:"Tables",support:"Assistance",team:"Équipe",missions:"Missions",planning:"Planning"};
const cases=[{id:"owner",role:"promoteur",roles:[],cap:emptyCapabilities,mode:"Restaurant-Bar"},{id:"cashier",role:"staff",roles:["cashier"],cap:emptyCapabilities,mode:"Snack-Bar"},{id:"kitchen",role:"staff",roles:[],cap:{station:true,courier:false,posts:["kitchen"]},mode:"Restaurant-Bar"},{id:"manager",role:"manager",roles:[],cap:emptyCapabilities,mode:"Restaurant-Bar"},{id:"server",role:"staff",roles:["server"],cap:emptyCapabilities,mode:"Restaurant-Bar"},{id:"snack-server",role:"staff",roles:["server"],cap:emptyCapabilities,mode:"Snack-Bar"},{id:"bar",role:"staff",roles:[],cap:{station:true,courier:false,posts:["bar"]},mode:"Restaurant-Bar"},{id:"snack-prep",role:"staff",roles:[],cap:{station:true,courier:false,posts:["snack"]},mode:"Snack-Bar"},{id:"courier",role:"staff",roles:[],cap:{station:false,courier:true,posts:[]},mode:"Restaurant-Bar"},{id:"service-cash",role:"staff",roles:["server","cashier"],cap:emptyCapabilities,mode:"Restaurant-Bar"},{id:"owner-snack",role:"promoteur",roles:[],cap:emptyCapabilities,mode:"Snack-Bar"},{id:"manager-snack",role:"manager",roles:[],cap:emptyCapabilities,mode:"Snack-Bar"}];
mkdirSync("zipple-browser-proof/fixtures",{recursive:true});
const css=readFileSync("apps/web/zipple/src/zipple.css","utf8")+readFileSync("apps/web/zipple/src/business/experience-shell.css","utf8");
for(const c of cases){
 const profile=experienceProfile(c.role,c.roles,false,c.cap);
 const destinations=profile.priority.map(id=>({id,label:labels[id]??id}));
 const actions=homeDestinations(profile,destinations.map(d=>d.id)).map(id=>({id,title:labels[id]??id,desc:"Accéder à votre espace métier"}));
 const markup=renderToStaticMarkup(<main><article><section className="business-workspace"><ExperienceHeading profile={profile} mode={c.mode} online={true} en={false} busy={false} onRefresh={()=>{}} onProfile={()=>{}}/><div className="zipple-business-layout"><ExperienceNavigation profile={profile} destinations={destinations} groups={[]} active="home" onNavigate={()=>{}} en={false}/><div className="zipple-business-content"><ExperienceHome actions={actions} en={false} onNavigate={()=>{}}/></div></div></section></article></main>);
 writeFileSync("zipple-browser-proof/fixtures/"+c.id+".html",'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="http://127.0.0.1:4173/"><style>'+css+'</style></head><body>'+markup+'</body></html>');
}
