import {classicRows,menuFamilies} from './classic-menu.mjs';
export const builderTitles={Porc:'Pork Builder',Poulet:'Chicken Builder',Poisson:'Fish Builder',Brochettes:'Brochette Builder',Omelettes:'Egg Builder'};
// A variant must already exist as a published sellable SKU: never invent cooking choices or stock.
export function publishedGroups(items,family){if(!menuFamilies.includes(family))return [];const rows=classicRows(items,true).filter(x=>x.family===family);return rows.length?[{id:'sku',name:'Choisissez votre préparation',required:true,options:rows.map(x=>({component_id:x.id,name:x.name,available:x.available,delta_xaf:x.price}))}]:[]}
export function selectedSku(groups,selection){const option=groups[0]?.options?.find(x=>x.component_id===selection.sku&&x.available);return option?.component_id??null}
export function basketStillAvailable(items,basket){return Object.entries(basket).every(([id,q])=>Number.isSafeInteger(q)&&q>=0&&q<=1000&&(q===0||items.some(x=>x.id===id&&x.available===true)))}
