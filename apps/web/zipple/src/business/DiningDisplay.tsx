import React from "react";
import {ImmersivePreview,type SceneMedia} from "./ImmersivePreview";
import type {SceneItem} from "./ImmersivePreview";
type Appearance="classic"|"visual"|"express";
export function MenuAppearance({value,onChange,en}:{value:Appearance;onChange:(v:Appearance)=>void;en:boolean}){
 const options:[Appearance,string,string][]=[["classic","Carte classique","Classic menu"],["visual","Carte visuelle","Visual menu"],["express","Carte express","Quick menu"]];
 return <div className="zp-menu-appearance" role="group" aria-label={en?"Menu presentation":"Présentation de la carte"}>{options.map(([id,fr,english])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{en?english:fr}</button>)}</div>
}
export function DiningDisplay({universe,family,en,items=[],media,onChoose}:{universe:string;family:string;en:boolean;items?:any[];media?:SceneMedia;onChoose?:(id:string)=>void}){
 const t=(fr:string,eng:string)=>en?eng:fr;
 if(universe==="all")return null;
 const mode=universe==="bar"?family||"bar":universe;
 const copy:Record<string,[string,string,string,string]>={kitchen:["Atelier du chef","Chef’s studio","Composez votre assiette selon la carte.","Customize your plate using the menu."],grill:["Grillades · Grill Builder","Grills · Grill Builder","Choisissez votre grillade et les options proposées.","Choose your grill and available options."],salad:["Salad Builder","Salad Builder","Composez votre bol avec les ingrédients proposés par l’établissement.","Build your bowl with ingredients offered by the venue."],snack:["Comptoir snack","Snack counter","Composez votre snack avec les articles publiés.","Build your snack with published items."],bar:["Comptoir virtuel","Virtual bar","Explorez les boissons de l’établissement.","Explore the venue’s drinks."],cold:["Réfrigérateur","Refrigerator","Boissons fraîches et formats de la carte.","Cold drinks and published sizes."],juice:["Bar à jus","Juice bar","Découvrez les préparations proposées.","Explore the published juice selection."],wine:["Cave à vins et champagnes","Wine and champagne cellar","Explorez les références et formats disponibles.","Explore listed references and sizes."],spirits:["Bar à spiritueux","Spirits bar","Choisissez parmi les références de la carte.","Choose from the published selection."],other:["Autres boissons","Other drinks","Découvrez la sélection de l’établissement.","Explore the venue’s selection."]};
 const v=copy[mode];if(!v)return null;
 return <section className="zp-dining-display zp-editorial" data-display={mode} aria-label={t(v[0],v[1])}>
   <header><h2>{t(v[0],v[1])}</h2><p>{t(v[2],v[3])}</p></header>
   <Gallery key={JSON.stringify([mode,items.map(i=>i.id)])} mode={mode==="kitchen"?"chef":mode} items={items} media={media} en={en} onChoose={onChoose}/>
 </section>
}

type Entry=SceneItem & {price_xaf?:number;variant?:string;sale_unit?:string;quantity?:number;options?:SceneItem[]}
export function galleryPage(items:Entry[],index:number){
 const pages=Math.max(1,Math.ceil(items.length/6))
 const current=Math.max(0,Math.min(pages-1,index))
 return {pages,current,visible:items.slice(current*6,current*6+6)}
}
function Gallery({mode,items,media,en,onChoose}:{mode:string;items:Entry[];media?:SceneMedia;en:boolean;onChoose?:(id:string)=>void}){
 const [index,setIndex]=React.useState(0)
 const {pages,current,visible}=galleryPage(items,index)
 if(!visible.length)return null
 return <>
   {pages>1&&<nav className="zp-pages" aria-label={en?"Browse items":"Parcourir les articles"}>
    <button type="button" disabled={!current} onClick={()=>setIndex(current-1)}>{en?"Previous":"Précédent"}</button>
    <span aria-live="polite">{current+1} / {pages}</span>
    <button type="button" disabled={current+1>=pages} onClick={()=>setIndex(current+1)}>{en?"Next":"Suite"}</button>
   </nav>}
   <ImmersivePreview mode={mode} items={visible} media={media} en={en} onChoose={onChoose}/>
   {onChoose&&<div className="zp-display-shelf" role="group" aria-label={en?"Choose a menu item":"Choisir une référence de la carte"}>
    {visible.map(i=><button type="button" key={i.id} disabled={!i.available} onClick={()=>onChoose(i.id)}>
     <strong>{i.name}</strong><span>{i.variant??i.sale_unit} {i.price_xaf!=null&&new Intl.NumberFormat("fr-CM").format(i.price_xaf)+" FCFA"}</span>
     {!i.available&&<span>{en?"Unavailable":"Indisponible"}</span>}
    </button>)}
   </div>}
 </>
}

export function tableContents(items:Entry[]){
 const seen=new Set<string>()
 return items.flatMap(item=>[item,...(item.options??[]).filter(o=>o.available===true)])
   .filter(item=>!seen.has(item.id)&&seen.add(item.id))
}
export function TableReview({items,media,en,onEdit}:{items:Entry[];media?:SceneMedia;en:boolean;onEdit?:(id:string)=>void}){
 const [open,setOpen]=React.useState(false)
 if(!items.length)return null
 return <div className="zp-table-review">
   <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>
    {open?(en?"Hide table":"Masquer la table"):(en?"View my table":"Voir ma table")}
   </button>
   {open&&<>
    <p>{en?"One preview per reference. See quantities below.":"Un aperçu par référence. Quantités détaillées ci-dessous."}</p>
    <Gallery mode="table" items={tableContents(items)} media={media} en={en}/>
    <div className="zp-tray-edit">{items.map(item=><button type="button" key={item.id} disabled={!onEdit} onClick={()=>onEdit?.(item.id)}>
      {item.quantity} × {item.name} {item.variant} · {en?"Edit":"Modifier"}
    </button>)}</div>
   </>}
 </div>
}
