import React from "react";
import type {OwnerRoute} from "./owner-kanban";
type Locale="fr"|"en"|"ff-CM"|"ar";
type Task=[string,string,string,string,string,string?];
const tasks:Record<OwnerRoute,Task[]>={
 "loyable-overview":[["loyable-overview","Vue d’ensemble","Overview","Yiytol kuuɓngol","نظرة عامة"],["vp-rent-register","Registre des loyers","Rent register","Binndannde coggu","سجل الإيجارات"]],
 "loyable-housing":[["vp-unit-register","Logements","Units","Cuudi","الوحدات"],["vp-lease-register","Baux","Leases","Kontraaji","عقود الإيجار"],["ok-property-management","Gérer le patrimoine","Manage property","Toppito jawdi","إدارة العقارات"],["vp-owner-advanced","Outils","Tools","Kuutorɗe","الأدوات"]],
 "loyable-tenants":[["ok-property-management","Dossiers locataires","Tenant records","Fiilde jooɗiiɓe","ملفات المستأجرين"],["loyable-tenants","Comptes et invitations","Accounts and invitations","Konte e noddaali","الحسابات والدعوات"]],
 "loyable-finance":[["vp-rent-register","Échéances","Rent due","Ɓetol coggu","الاستحقاقات"],["ok-property-management","Opérations","Transactions","Golle","العمليات"],["vp-finance-tools","Outils de calcul","Calculation tools","Kuutorɗe limgol","أدوات الحساب"],["vp-owner-advanced","Agenda et outils","Calendar and tools","Ñalngu e kuutorɗe","التقويم والأدوات"]],
 "loyable-documents":[["loyable-documents","Documents et reçus","Documents and receipts","Ɗerewol e seedeeji","المستندات والإيصالات"],["vp-owner-advanced","Outils documentaires","Document tools","Kuutorɗe ɗerewol","أدوات المستندات"]],
 "loyable-maintenance":[["loyable-maintenance","Incidents","Incidents","Caɗeele","الأعطال","maintenance"],["loyable-maintenance","Missions","Assignments","Golle","المهام","missions"],["loyable-maintenance","Prestataires","Providers","Hokkooɓe golle","مقدمو الخدمات","geo"]],
 "loyable-listings":[["loyable-listings","Mes annonces","My listings","Hollitte am","إعلاناتي","listings"],["loyable-listings","Marketplace","Marketplace","Luumo","السوق","market"]],
 "loyable-collaborators":[["vp-staff-create","Créer un compte","Create account","Sos konte","إنشاء حساب"],["vp-staff-recovery","Récupération","Recovery","Heɓtugol","استعادة الحساب"],["vp-staff-architecture","Sites et droits","Sites and access","Nokkuuji e yamirooje","المواقع والصلاحيات"],["vp-staff-supervision","Supervision des tâches","Task supervision","Ƴeewtagol golle","متابعة المهام"]],
 "loyable-services":[["vp-services-pages","Prestataires","Providers","Hokkooɓe golle","مقدمو الخدمات","geo"],["vp-services-pages","Missions","Assignments","Golle","المهام","missions"],["vp-services-pages","Messages","Messages","Ɓatakuuje","الرسائل","messages"],["vp-services-security","Caméras et sécurité","Cameras and security","Kameraaji e kisal","الكاميرات والأمان","security"]],
 "loyable-assistance":[["loyable-assistance","FAQ","FAQ","Naamne","الأسئلة الشائعة","faq"],["loyable-assistance","Demandes d’aide","Support requests","Ɗaɓɓitanɗe ballal","طلبات الدعم","support"],["loyable-assistance","Notifications","Notifications","Tintinooje","الإشعارات","notifications"],["loyable-assistance","Assistant","Assistant","Ballal","المساعد","assistant"]],
 "loyable-profile":[["vp-profile-identity","Identité et photo","Identity and photo","Innde e natal","الهوية والصورة"],["vp-profile-billing","Abonnement","Subscription","Joɓdi","الاشتراك"],["vp-profile-security","Sécurité","Security","Kisal","الأمان"],["vp-profile-preferences","Préférences","Preferences","Cuɓoraaɗe","التفضيلات"],["vp-profile-tools","Outils","Tools","Kuutorɗe","الأدوات"]]
};
export function OwnerTaskNav({route,locale}:{route:OwnerRoute;locale:Locale}){
 const entries=tasks[route];if(!entries)return null;
 const lang={fr:1,en:2,"ff-CM":3,ar:4}[locale] as 1|2|3|4;
 const title={fr:"Accès rapide",en:"Quick access","ff-CM":"Naatgol yaawngol",ar:"وصول سريع"}[locale];
 function jump(id:string,tab?:string){
  const requested=document.getElementById(id)??(id==="vp-staff-supervision"?document.getElementById("vp-staff-architecture"):null);
  // Temporary credential disclosure hides other staff actions by design. Never reopen or bypass it.
  const node=requested??(route==="loyable-collaborators"?document.getElementById("loyable-collaborators"):null);
  if(!node||node.closest("[hidden]"))return;
  const control=tab?Array.from(node.querySelectorAll<HTMLButtonElement>("button[data-owner-task-tab]")).find(button=>button.dataset.ownerTaskTab===tab&&!button.disabled&&!button.closest("[hidden]")):undefined;
  if(control){if(control.getAttribute("aria-pressed")!=="true")control.click();control.focus({preventScroll:true});control.scrollIntoView({block:"nearest",behavior:"auto"});return;}
  const target=node.matches("section,div,form")?(node.querySelector<HTMLElement>("h2,h3,h4,[role=status]")??node):node;
  if(!target.hasAttribute("tabindex"))target.tabIndex=-1;target.focus({preventScroll:true});node.scrollIntoView({block:"start",behavior:"auto"});
 }
 return <nav className="vp-task-nav" aria-label={title}><span className="vp-task-label">{title}</span><div className="vp-task-links">{entries.map((task,i)=><button type="button" key={task[0]+":"+(task[5]??"")} className="quiet vp-task-link" onClick={()=>jump(task[0],task[5])}><span aria-hidden="true" className="vp-task-index">{String(i+1).padStart(2,"0")}</span>{entries[i][lang]}<span aria-hidden="true" className="vp-task-arrow">↓</span></button>)}</div></nav>;
}
