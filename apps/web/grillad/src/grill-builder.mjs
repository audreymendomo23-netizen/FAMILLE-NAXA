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

// One explicit paid composition; a normal independent basket uses the legacy contract.
export function qrGarnishOptions(items,primary){
 const rules=Array.isArray(primary?.garnish_options)?primary.garnish_options:[];
 return rules.map(r=>({...r,sku:r.published===true?items.find(x=>x.id===r.item&&x.family==='Accompagnements'):undefined}));
}
export function qrGarnishLines(items,primary,quantities){
 if(!primary||!grillFamilies.includes(primary.family)||primary.available!==true||!Number.isSafeInteger(primary.garnish_revision)||primary.garnish_revision<1||!Number.isSafeInteger(primary.price)||primary.price<1)return null;
 const options=qrGarnishOptions(items,primary),sides=[];
 if(options.length>20||new Set(options.filter(o=>o.sku).map(o=>o.sku.id)).size!==options.filter(o=>o.sku).length)return null;
 if(Object.keys(quantities).some(id=>!options.some(o=>o.sku?.id===id)))return null;
 for(const o of options){
  if(!Number.isSafeInteger(o.min)||!Number.isSafeInteger(o.max)||o.min<0||o.max<1||o.max>100||o.min>o.max)return null;
  const q=o.sku?(quantities[o.sku.id]??0):0;
  if(!Number.isSafeInteger(q)||q<o.min||q>o.max||q>0&&(!o.sku||o.sku.available!==true||!Number.isSafeInteger(o.sku.price)||o.sku.price<1))return null;
  if(q>0)sides.push({...variantOrderLine(o.sku,q),quoted_price:o.sku.price});
 }
 if(sides.length>19)return null;
 return [{...variantOrderLine(primary,1),quoted_price:primary.price,garnish_revision:primary.garnish_revision,garnish_sides:sides.map(x=>x.item)},...sides];
}

// Combine complete paid compositions without allowing loose/unallocated quantities or price changes.
export function mergeQrGarnishComposition(current,next){
 if(!Array.isArray(next)||!next.length)return null;
 if(!current?.length)return next;
 const result=new Map(),groups=new Map();let refs=0,groupCount=0;
 for(const lines of [current,next]){
  const primaries=lines.filter(l=>Number.isSafeInteger(l.garnish_revision));
  if(!primaries.length)return null;
  for(const l of lines){
   const {garnish_sides,garnish_revision,garnish_groups,...plain}=l;
   if(!Number.isSafeInteger(plain.qty)||plain.qty<1||!Number.isSafeInteger(plain.quoted_price)||plain.quoted_price<1)return null;
   const old=result.get(l.item);
   if(old&&(old.quoted_price!==plain.quoted_price||old.variant_revision!==plain.variant_revision||JSON.stringify(old.attributes)!==JSON.stringify(plain.attributes)))return null;
   const qty=(old?.qty??0)+plain.qty;if(qty>1000)return null;result.set(l.item,{...plain,qty});
   if(garnish_revision!=null){
    const allocations=Array.isArray(garnish_groups)?garnish_groups:[{qty:l.qty,sides:(garnish_sides??[]).map(item=>({item,qty:lines.find(x=>x.item===item)?.qty}))}];
    if(allocations.some(g=>!Number.isSafeInteger(g.qty)||g.qty<1||!Array.isArray(g.sides)||g.sides.some(a=>!Number.isSafeInteger(a.qty)||a.qty<1)))return null;
    const prior=groups.get(l.item);if(prior&&prior.revision!==garnish_revision)return null;
    groups.set(l.item,{revision:garnish_revision,groups:[...(prior?.groups??[]),...allocations]});
    groupCount+=allocations.length;refs+=allocations.reduce((n,g)=>n+1+g.sides.length,0);
   }
  }
 }
 if(groupCount>10||refs>20||result.size>20)return null;
 return [...result.values()].map(l=>groups.has(l.item)?{...l,garnish_revision:groups.get(l.item).revision,garnish_groups:groups.get(l.item).groups}:l);
}
