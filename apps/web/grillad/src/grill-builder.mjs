import {classicRows,grillFamilies} from './classic-menu.mjs';
export const builderTitles={Porc:'Pork Builder',Poulet:'Chicken Builder',Poisson:'Fish Builder',Brochettes:'Brochette Builder',Omelettes:'Egg Builder'};
// A variant must already exist as a published sellable SKU: never invent cooking choices or stock.
export function publishedGroups(items,family){if(!grillFamilies.includes(family))return [];const rows=classicRows(items,true).filter(x=>x.family===family);return rows.length?[{id:'sku',name:'Choisissez votre préparation',required:true,options:rows.map(x=>({component_id:x.id,name:x.name,available:x.available,delta_xaf:x.price}))}]:[]}
export function selectedSku(groups,selection){const option=groups[0]?.options?.find(x=>x.component_id===selection.sku&&x.available);return option?.component_id??null}
export function basketStillAvailable(items,basket){return Object.entries(basket).every(([id,q])=>Number.isSafeInteger(q)&&q>=0&&q<=1000&&(q===0||items.some(x=>x.id===id&&x.available===true)))}

export const variantKeys=['type','portion','cuisson','assaisonnement'];
export const variantLabels={type:'Type / espèce / découpe',portion:'Portion / taille',cuisson:'Préparation / cuisson',assaisonnement:'Assaisonnement'};
export function variantAttributes(item){const a=item?.attributes;return a&&typeof a==='object'&&!Array.isArray(a)?Object.fromEntries(variantKeys.filter(k=>typeof a[k]==='string'&&a[k].trim()===a[k]&&a[k].length>0&&a[k].length<=60).map(k=>[k,a[k]])):{}}
export function variantMatches(item,filters){const a=variantAttributes(item);return variantKeys.every(k=>!filters[k]||a[k]===filters[k])}
export function variantFacets(items,family,filters){const rows=items.filter(x=>x.family===family);return variantKeys.map(key=>({key,label:variantLabels[key],options:[...new Set(rows.map(x=>variantAttributes(x)[key]).filter(Boolean))].sort().map(value=>({value,available:rows.some(x=>x.available===true&&variantMatches(x,{...filters,[key]:value}))}))})).filter(g=>g.options.length)}
export function variantOrderLine(item,qty){const base={item:item.id,qty};return Number.isSafeInteger(item.variant_revision)&&item.variant_revision>0?{...base,variant_revision:item.variant_revision,attributes:variantAttributes(item)}:base}

// Independent supplements are real merchant SKUs, never unpriced client-side add-ons.
export function publishedSupplements(items){return classicRows(items,true).filter(x=>x.family==='Accompagnements')}
