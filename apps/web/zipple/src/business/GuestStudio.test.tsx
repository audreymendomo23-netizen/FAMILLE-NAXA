import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {test} from "node:test";
import assert from "node:assert/strict";
import {GuestStudio} from "./GuestStudio";
import {createGuestDemo} from "./GuestDemo";
import {choicesValid,choiceDelta,serializeChoices} from "./OrderChoices";

test("studio uses only catalogue choices, prices and stock",async()=>{
 const api=createGuestDemo();
 const menu=(await api("guest_open",{qr:"demo"})).menu!;
 const item=menu.menu.find(i=>i.id==="demo-8")!;
 const groups=item.groups!;
 const selected={"demo-side":"demo-plantain","demo-sauce":"demo-house"};
 assert.equal(choicesValid(groups,{}),false);
 assert.equal(choicesValid(groups,{"demo-side":"demo-fries"}),false);
 assert.equal(choicesValid(groups,selected),true);
 assert.equal(choiceDelta(groups,selected),700);
 const html=renderToStaticMarkup(<GuestStudio itemName={item.name} groups={groups} selected={selected} onChange={()=>{}} en={false} disabled={false} snack={false} price={item.price_xaf}/>);
 assert.match(html,/Atelier du chef/);
 assert.match(html,/Plantains/);
 assert.match(html,/Épuisé/);
 assert.match(html,/Composition prête/);
 assert.match(html,/aria-pressed="true"/);
 assert.match(html,/Aperçu des choix/);
 const snack=renderToStaticMarkup(<GuestStudio itemName={item.name} groups={groups} selected={{}} onChange={()=>{}} en={false} disabled={true} snack={true} price={item.price_xaf}/>);
 assert.match(snack,/Votre formule/);
 assert.match(snack,/Choix requis restants/);
 const body={request_id:"studio-test",lines:[{item_id:item.id,qty:2,choices:serializeChoices(groups,selected)}]};
 const result=await api("guest_order_create",body);
 assert.equal(result.data.total_xaf,8400);
 const retry=await api("guest_order_create",body);
 assert.equal(retry.data.id,result.data.id);
});
test("demo rejects unavailable and omitted required choices",async()=>{
 for(const choices of [[],[{group_id:"demo-side",component_id:"demo-fries"}],[{group_id:"demo-side",component_id:"demo-rice"},{group_id:"unknown",component_id:"wrong"}]]){
  const api=createGuestDemo();
  await assert.rejects(()=>api("guest_order_create",{request_id:"invalid",lines:[{item_id:"demo-8",qty:1,choices}]}),/DEMO_INVALID_CHOICES/);
 }
});
test("original demo order remains usable",async()=>{
 const api=createGuestDemo();
 const result=await api("guest_order_create",{request_id:"legacy",lines:[{item_id:"demo-1",qty:1}]});
 assert.equal(result.data.total_xaf,3500);
});

import {ExperienceHeading,ExperienceNavigation,experienceProfile} from "./ExperienceShell";
test("professional navigation prioritizes only existing destinations",()=>{
 const profile=experienceProfile("staff",["cashier"],false);
 const html=renderToStaticMarkup(<ExperienceNavigation profile={profile} destinations={[{id:"orders",label:"Commandes"},{id:"cash",label:"Caisse"},{id:"profile",label:"Profil"},{id:"attendance",label:"Pointage"},{id:"station",label:"Préparation"}]} groups={[{title:"Service",ids:["orders","cash","station"]}]} active="cash" onNavigate={()=>{}} en={false}/>);
 assert.match(html,/Vos essentiels/);
 assert.match(html,/Caisse/);
 assert.match(html,/aria-pressed="true"/);
 assert.match(html,/Préparation/);
 assert.doesNotMatch(html,/Abonnement|Stocks|Livraison/);
 assert.equal((html.match(/>Caisse<\/button>/g)??[]).length,1);
 assert.equal(experienceProfile("staff",["server","cashier"],false).title,"Service et caisse");
 assert.equal(experienceProfile("staff",[],true).title,"My workspace");
});
test("professional heading reflects authorized role and offline state",()=>{
 const html=renderToStaticMarkup(<ExperienceHeading profile={experienceProfile("manager",[],false)} mode="Snack-Bar" online={false} en={false} busy={false} onRefresh={()=>{}}/>);
 assert.match(html,/Espace responsable/);assert.match(html,/Snack-Bar/);assert.match(html,/Hors connexion/);assert.match(html,/disabled/);
});
