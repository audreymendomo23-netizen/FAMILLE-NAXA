import React,{useState} from 'react';
import {GuestStudio} from './zipple-dining/GuestStudio';
import {builderTitles,publishedGroups,selectedSku,variantFacets,variantMatches} from './grill-builder.mjs';
import {menuFamilies} from './classic-menu.mjs';
export function GrilladBuilder({items,disabled,onAdd}:{items:any[];disabled:boolean;onAdd:(id:string)=>void}){
 const families=menuFamilies.filter(f=>publishedGroups(items,f).length);
 const [family,F]=useState(''),[selection,S]=useState<Record<string,string>>({}),[filters,Filter]=useState<Record<string,string>>({});
 const active=families.includes(family)?family:families[0];const facets=variantFacets(items,active,filters);const groups=publishedGroups(items.filter(x=>variantMatches(x,filters)),active);const selected=selectedSku(groups,selection);
 if(!active)return null;
 return <section aria-label="Composer une grillade"><h2>Composer votre grillade</h2><p>Choisissez une préparation réellement publiée par le vendeur. Les prix et disponibilités viennent de son catalogue.</p><nav aria-label="Familles de grillades">{families.map(f=><button type="button" key={f} aria-pressed={active===f} onClick={()=>{F(f);S({});Filter({})}}>{builderTitles[f]}</button>)}</nav>{facets.map(g=><fieldset key={g.key} disabled={disabled}><legend>{g.label}</legend><button type="button" aria-pressed={!filters[g.key]} onClick={()=>{Filter({...filters,[g.key]:''});S({})}}>Tous</button>{g.options.map(o=><button type="button" key={o.value} aria-pressed={filters[g.key]===o.value} disabled={!o.available&&filters[g.key]!==o.value} onClick={()=>{Filter({...filters,[g.key]:o.value});S({})}}>{o.value}{o.available?'':' · Indisponible'}</button>)}</fieldset>)}{!groups.length&&<p role="status">Aucune préparation pour cette combinaison.</p>}<GuestStudio key={active} itemName={active} groups={groups} selected={selection} onChange={S} en={false} disabled={disabled} snack grill price={0}/><button type="button" disabled={disabled||!selected} onClick={()=>{if(selected)onAdd(selected)}}>Ajouter cette composition au panier</button><small>Les combinaisons correspondent aux préparations vendables du partenaire, avec prix et stocks propres.</small></section>
}
