import React from "react";
import {ImmersivePreview,type SceneMedia} from "./ImmersivePreview";
import {illustrativeModel} from "./DiningModels";
type Appearance="classic"|"visual"|"express";
export function MenuAppearance({value,onChange,en}:{value:Appearance;onChange:(v:Appearance)=>void;en:boolean}){
 const options:[Appearance,string,string][]=[["classic","Carte classique","Classic menu"],["visual","Carte visuelle","Visual menu"],["express","Carte express","Quick menu"]];
 return <div className="zp-menu-appearance" role="group" aria-label={en?"Menu presentation":"Présentation de la carte"}>{options.map(([id,fr,english])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{en?english:fr}</button>)}</div>
}
export function DiningDisplay({universe,family,en,items=[],media,onChoose}:{universe:string;family:string;en:boolean;items?:any[];media?:SceneMedia;onChoose?:(id:string)=>void}){
 const t=(fr:string,eng:string)=>en?eng:fr;
 if(universe==="all")return null;
 const mode=universe==="bar"?family||"bar":universe;
 const copy:Record<string,[string,string,string,string]>={kitchen:["Atelier du chef","Chef’s studio","Composez votre assiette selon la carte.","Customize your plate using the menu."],grill:["Grillades · Snack Builder","Grills · Snack Builder","Choisissez votre grillade et les options proposées.","Choose your grill and available options."],bar:["Comptoir virtuel","Virtual bar","Explorez les boissons de l’établissement.","Explore the venue’s drinks."],cold:["Réfrigérateur","Refrigerator","Boissons fraîches et formats de la carte.","Cold drinks and published sizes."],juice:["Bar à jus","Juice bar","Découvrez les préparations proposées.","Explore the published juice selection."],wine:["Cave à vins et champagnes","Wine and champagne cellar","Explorez les références et formats disponibles.","Explore listed references and sizes."],spirits:["Bar à spiritueux","Spirits bar","Choisissez parmi les références de la carte.","Choose from the published selection."],other:["Autres boissons","Other drinks","Découvrez la sélection de l’établissement.","Explore the venue’s selection."]};
 const v=copy[mode];if(!v)return null;
 return <section className="zp-dining-display" data-display={mode} aria-label={t(v[0],v[1])}><div className="zp-display-art" aria-hidden="true"><i/><i/><i/></div><div><h2>{t(v[0],v[1])}</h2><p>{t(v[2],v[3])}</p><small>{t("Illustration d’ambiance","Illustrative setting")}</small></div>{items.length>0&&<ImmersivePreview mode={mode==="kitchen"?"chef":mode} items={items.map(i=>({...i,model:illustrativeModel(i.name)??(typeof i.subcategory==="string"?illustrativeModel(i.subcategory):null)??(typeof i.category==="string"?illustrativeModel(i.category):null)}))} media={media} en={en} onChoose={onChoose}/>}{items.length>0&&onChoose&&<div className="zp-display-shelf" role="group" aria-label={t("Choisir une référence de la carte","Choose a menu item")}>{items.slice(0,8).map(i=><button type="button" key={i.id} disabled={!i.available} onClick={()=>onChoose(i.id)}><strong>{i.name}</strong><span>{i.variant??i.sale_unit??""} · {i.price_xaf} FCFA</span></button>)}</div>}</section>
}
