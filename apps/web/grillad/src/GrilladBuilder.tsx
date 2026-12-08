import React,{useState} from 'react';
import {GuestStudio} from './zipple-dining/GuestStudio';
import {builderTitles,publishedGroups,selectedSku} from './grill-builder.mjs';
import {menuFamilies} from './classic-menu.mjs';
export function GrilladBuilder({items,disabled,onAdd}:{items:any[];disabled:boolean;onAdd:(id:string)=>void}){
 const families=menuFamilies.filter(f=>publishedGroups(items,f).length);
 const [family,F]=useState(''),[selection,S]=useState<Record<string,string>>({});
 const active=families.includes(family)?family:families[0];const groups=publishedGroups(items,active);const selected=selectedSku(groups,selection);
 if(!active)return null;
 return <section aria-label="Composer une grillade"><h2>Composer votre grillade</h2><p>Choisissez une préparation réellement publiée par le vendeur. Les prix et disponibilités viennent de son catalogue.</p><nav aria-label="Familles de grillades">{families.map(f=><button type="button" key={f} aria-pressed={active===f} onClick={()=>{F(f);S({})}}>{builderTitles[f]}</button>)}</nav><GuestStudio key={active} itemName={active} groups={groups} selected={selection} onChange={S} en={false} disabled={disabled} snack grill price={0}/><button type="button" disabled={disabled||!selected} onClick={()=>{if(selected)onAdd(selected)}}>Ajouter cette composition au panier</button><small>Les options de cuisson et d’assaisonnement supplémentaires nécessitent une offre configurée par le vendeur ; elles ne sont pas inventées ici.</small></section>
}
