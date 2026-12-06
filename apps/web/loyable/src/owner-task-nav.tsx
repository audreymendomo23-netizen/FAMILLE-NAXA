import React from "react";
import type {OwnerRoute} from "./owner-kanban";
type Locale="fr"|"en"|"ff-CM"|"ar";
type Task=[string,string,string,string,string];
const tasks:Partial<Record<OwnerRoute,Task[]>>={
 "loyable-overview":[["loyable-overview","Vue d’ensemble","Overview","Yiytol kuuɓngol","نظرة عامة"],["vp-rent-register","Registre des loyers","Rent register","Binndannde coggu","سجل الإيجارات"]],
 "loyable-housing":[["vp-unit-register","Logements","Units","Cuudi","الوحدات"],["vp-lease-register","Baux","Leases","Kontraaji","عقود الإيجار"],["ok-property-management","Gérer le patrimoine","Manage property","Toppito jawdi","إدارة العقارات"],["vp-owner-advanced","Outils","Tools","Kuutorɗe","الأدوات"]],
 "loyable-tenants":[["ok-property-management","Dossiers locataires","Tenant records","Fiilde jooɗiiɓe","ملفات المستأجرين"],["loyable-tenants","Comptes et invitations","Accounts and invitations","Konte e noddaali","الحسابات والدعوات"]],
 "loyable-finance":[["vp-rent-register","Échéances","Rent due","Ɓetol coggu","الاستحقاقات"],["ok-property-management","Opérations","Transactions","Golle","العمليات"],["vp-finance-tools","Outils de calcul","Calculation tools","Kuutorɗe limgol","أدوات الحساب"],["vp-owner-advanced","Agenda et outils","Calendar and tools","Ñalngu e kuutorɗe","التقويم والأدوات"]],
 "loyable-documents":[["loyable-documents","Documents et reçus","Documents and receipts","Ɗerewol e seedeeji","المستندات والإيصالات"],["vp-owner-advanced","Outils documentaires","Document tools","Kuutorɗe ɗerewol","أدوات المستندات"]],
 "loyable-profile":[["vp-profile-identity","Identité et photo","Identity and photo","Innde e natal","الهوية والصورة"],["vp-profile-billing","Abonnement","Subscription","Joɓdi","الاشتراك"],["vp-profile-security","Sécurité","Security","Kisal","الأمان"],["vp-profile-preferences","Préférences","Preferences","Cuɓoraaɗe","التفضيلات"],["vp-profile-tools","Outils","Tools","Kuutorɗe","الأدوات"]]
};
export function OwnerTaskNav({route,locale}:{route:OwnerRoute;locale:Locale}){
 const entries=tasks[route];if(!entries)return null;
 const lang={fr:1,en:2,"ff-CM":3,ar:4}[locale] as 1|2|3|4;
 const title={fr:"Accès rapide",en:"Quick access","ff-CM":"Naatgol yaawngol",ar:"وصول سريع"}[locale];
 function jump(id:string){const node=document.getElementById(id);if(!node||node.closest("[hidden]"))return;const target=node.matches("section,div")?(node.querySelector<HTMLElement>("h2,h3,h4")??node):node;if(!target.hasAttribute("tabindex"))target.tabIndex=-1;target.focus({preventScroll:true});node.scrollIntoView({block:"start",behavior:"auto"});}
 return <nav className="vp-task-nav" aria-label={title}><span className="vp-task-label">{title}</span><div className="vp-task-links">{entries.map(([id,..._labels],i)=><button type="button" key={id} className="quiet vp-task-link" onClick={()=>jump(id)}><span aria-hidden="true" className="vp-task-index">{String(i+1).padStart(2,"0")}</span>{entries[i][lang]}<span aria-hidden="true" className="vp-task-arrow">↓</span></button>)}</div></nav>;
}
