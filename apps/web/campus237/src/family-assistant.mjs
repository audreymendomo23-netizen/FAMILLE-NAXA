import {parentAccess} from './parent-access.mjs';
// §21/47.4: structured source-grounded answer; no external LLM.
export function familyAssistantCore({context,child,intent,snapshot,now}={},authorize){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 const fields={fees:'balance',homework:'homework',timetable:'timetable',grades:'grades',meetings:'appointments'};
 if(!child||!id(child.id)||!id(child.schoolId)||typeof authorize!=='function'||!Object.hasOwn(fields,intent)||!Number.isSafeInteger(now)||now<0||!authorize(context,'family_ai',child,now)||!authorize(context,fields[intent],child,now)||!snapshot||snapshot.studentId!==child.id||snapshot.schoolId!==child.schoolId||snapshot.category!==intent||snapshot.status!=='published'||!id(snapshot.ref)||!Number.isSafeInteger(snapshot.asOf)||snapshot.asOf<0||snapshot.asOf>now||!Array.isArray(snapshot.items)||snapshot.items.length>100)return fail('AUTHORIZATION_OR_SOURCE_REQUIRED');
 const items=[],seen=new Set();
 for(const i of snapshot.items){if(!i||!id(i.id)||seen.has(i.id)||!id(i.label)||i.label.length>160||!id(i.sourceRef))return fail('INVALID_SOURCE');seen.add(i.id);
 if(intent==='fees'){if(!Number.isSafeInteger(i.amountXaf)||i.amountXaf<0||!Number.isSafeInteger(i.dueAt))return fail('INVALID_SOURCE');items.push({label:i.label,amountXaf:i.amountXaf,dueAt:i.dueAt,sourceRef:i.sourceRef});}
 else if(intent==='grades'){if(!Number.isFinite(i.score)||!Number.isFinite(i.maximum)||i.maximum<=0||i.score<0||i.score>i.maximum)return fail('INVALID_SOURCE');items.push({label:i.label,score:i.score,maximum:i.maximum,sourceRef:i.sourceRef});}
 else {if(!Number.isSafeInteger(i.at)||i.at<0)return fail('INVALID_SOURCE');items.push({label:i.label,at:i.at,sourceRef:i.sourceRef});}}
 return {status:'fact_based_answer',intent,sourceRef:snapshot.ref,asOf:snapshot.asOf,items,limitations:'Published authorized snapshot only',automaticDecision:false,externalTransmission:false};
}
export const familyAssistant=input=>familyAssistantCore(input,parentAccess);
