import React from "react";
type Locale="fr"|"en"|"ff-CM"|"ar";
const labels={fr:["Chargement…","Actualisez pour consulter les données.","Aucun résultat pour cette sélection."],en:["Loading…","Refresh to view records.","No records for this selection."],"ff-CM":["Nana loowa…","Hesɗitin ngam yiyde keɓe.","Alaa keɓe e cuɓol ngol."],ar:["جارٍ التحميل…","حدّث لعرض البيانات.","لا توجد نتائج لهذا الاختيار."]};
export function OwnerFeedback({locale,busy=false,initial=false,empty=false,error=false}:{locale:Locale;busy?:boolean;initial?:boolean;empty?:boolean;error?:boolean}){
 const l=labels[locale];if(!busy&&(error||!initial&&!empty))return null;
 return <p className="vp-module-feedback" role="status">{busy?l[0]:initial?l[1]:l[2]}</p>;
}
