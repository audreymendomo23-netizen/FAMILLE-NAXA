import React from "react";
import {ReferenceMenuPhoto,referenceId} from "./DiningReferences";
type Item={id:string;name:string;price_xaf:number;available?:boolean;low?:boolean;variant?:string;sale_unit?:string;groups?:unknown[]};
const money=(n:number)=>new Intl.NumberFormat("fr-CM").format(n)+" FCFA";
export function counterQuantity(current:number,step:number,available:boolean,locked:boolean):number{
 const n=Number.isSafeInteger(current)?Math.max(0,Math.min(1000,current)):0;
 if(locked||![-1,1].includes(step)||(!available&&step>0))return n;
 return Math.max(0,Math.min(1000,n+step))
}
export function CounterBuilder({universe,items,cart,priceFor,locked,en,onStep,onConfigure,venueMediaIds=[]}:{universe:string;items:Item[];cart:Record<string,number>;priceFor:(i:Item)=>number;locked:boolean;en:boolean;onStep:(id:string,step:number)=>void;onConfigure:(id:string)=>void;venueMediaIds?:string[]}){
 if(!["grill","snack","bar","salad"].includes(universe)||!items.length)return null;
 const t=(fr:string,eng:string)=>en?eng:fr;
 const title=universe==="salad"?t("Votre sélection de salades","Your salad selection"):universe==="grill"?t("Votre sélection de grillades","Your grill selection"):universe==="snack"?t("Votre sélection snack","Your snack selection"):t("Votre sélection de boissons","Your drink selection");
 return <section className="zp-counter-builder" data-counter={universe} aria-label={title}>
  <header><h3>{title}</h3><span>{items.length} {t("références","items")}</span></header>
  <p>{t("Sélectionnez les articles et quantités. Les options du restaurateur restent à compléter sur la carte.","Select items and quantities. Complete the venue’s options on the menu.")}</p>
  <div className="zp-counter-grid">{items.map(i=>{
   const n=cart[i.id]??0;const configurable=!!i.groups?.length;
   return <article className="zp-counter-card" key={i.id} data-item={i.id} data-available={i.available===true}>
    {!venueMediaIds.includes(i.id)&&referenceId(i.name)&&<ReferenceMenuPhoto name={i.name} en={en}/>}
    <strong>{i.name}</strong><small>{[i.variant,i.sale_unit].filter(Boolean).join(" · ")}</small>
    <span>{money(priceFor(i))}</span>
    <small>{!i.available?t("Épuisé","Sold out"):i.low?t("Stock faible","Low stock"):t("Disponible","Available")}</small>
    <div className="zp-counter-qty"><button type="button" disabled={locked||n<=0} aria-label={t("Diminuer la quantité : ","Decrease quantity: ")+i.name} onClick={()=>onStep(i.id,-1)}>−</button><output aria-label={t("Quantité : ","Quantity: ")+i.name}>{n}</output><button type="button" disabled={locked||!i.available||n>=1000} aria-label={t("Augmenter la quantité : ","Increase quantity: ")+i.name} onClick={()=>onStep(i.id,1)}>+</button></div>
    {configurable&&n>0&&<button type="button" disabled={locked||!i.available} onClick={()=>onConfigure(i.id)}>{t("Personnaliser les choix","Customize choices")}</button>}
   </article>
  })}</div>
 </section>
}
