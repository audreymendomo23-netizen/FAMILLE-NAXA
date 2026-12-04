import React,{useEffect,useState} from 'react';
import {request} from './session.mjs';

const words={
 fr:{intro:'En continuant, vous acceptez nos',terms:'Conditions générales d’utilisation',join:'et reconnaissez avoir pris connaissance de notre',privacy:'Politique de confidentialité',unavailable:'Ce document est actuellement indisponible.',loading:'Chargement du document…'},
 en:{intro:'By continuing, you agree to our',terms:'Terms of Use',join:'and acknowledge our',privacy:'Privacy Policy',unavailable:'This document is currently unavailable.',loading:'Loading document…'},
 ar:{intro:'بالمتابعة، فإنك توافق على',terms:'شروط الاستخدام',join:'وتقرّ بالاطلاع على',privacy:'سياسة الخصوصية',unavailable:'هذا المستند غير متاح حاليًا.',loading:'جارٍ تحميل المستند…'},
 'ff-CM':{intro:'So a jokkinii, a jaɓii',terms:'Sarɗiiji kuutorgol',join:'tee a anndii',privacy:'Laawol suturo',unavailable:'Ɗerewol ngol heɓaaki jooni.',loading:'Loowtagol ɗerewol…'},
};
type Locale=keyof typeof words;
type Kind='terms'|'privacy';
type Document={kind:Kind,locale:Locale,version:string,body:string};
export const entryLegalEnabled=import.meta.env.VITE_LOYABLE_ENTRY_NOTICE==='true';

export function useEntryLegalPair(locale:Locale,needed:boolean){
 const [state,setState]=useState<{locale:Locale,documents:Document[]}|null>(null);
 useEffect(()=>{
  if(!entryLegalEnabled||!needed)return;
  let active=true;
  request('legal_catalog',{locale}).then(result=>{
   const documents=result?.documents;
   const valid=Array.isArray(documents)&&documents.length===2&&
    new Set(documents.map(d=>d?.kind)).size===2&&documents.every(d=>d&&
     ['terms','privacy'].includes(d.kind)&&d.locale===locale&&d.version==='2026-11-v1'&&
     typeof d.body==='string'&&d.body.trim()&&d.body.length<=100000);
   if(active)setState({locale,documents:valid?documents:[]});
  }).catch(()=>{if(active)setState({locale,documents:[]})});
  return()=>{active=false};
 },[locale,needed]);
 return state?.locale===locale?state.documents:null;
}

export function EntryLegalNotice({locale,documents}:{locale:Locale,documents:Document[]|null}){
 if(documents?.length!==2)return null;
 const t=words[locale];
 const link=(kind:Kind)=>'/?'+new URLSearchParams({legal:kind,locale}).toString();
 return <p className="entry-legal-notice">
  {t.intro}{' '}<a href={link('terms')} target="_blank" rel="noopener noreferrer">{t.terms}</a>{' '}
  {t.join}{' '}<a href={link('privacy')} target="_blank" rel="noopener noreferrer">{t.privacy}</a>.
 </p>;
}

export function PublicLegalDocument({kind,locale}:{kind:Kind,locale:Locale}){
 const t=words[locale],documents=useEntryLegalPair(locale,true);
 const document=documents?.find(d=>d.kind===kind);
 return <main className="public-legal-document" lang={locale} dir={locale==='ar'?'rtl':'ltr'}>
  <h1>{t[kind]}</h1>
  {document?<><p>{document.version}</p><div className="public-legal-text">{document.body}</div></>:
   <p role="status">{documents===null?t.loading:t.unavailable}</p>}
 </main>;
}

export function entryLegalRoute(){
 if(!entryLegalEnabled)return null;
 const query=new URLSearchParams(window.location.search),kind=query.get('legal'),locale=query.get('locale');
 if(kind!=='terms'&&kind!=='privacy')return null;
 return {kind,locale:locale&&Object.hasOwn(words,locale)?locale as Locale:'fr' as const};
}
