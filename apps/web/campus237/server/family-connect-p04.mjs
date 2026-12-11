import {parentAccess} from '../src/parent-access.mjs';
const permissions={attendance:'attendance',timetable:'timetable',published_grade:'grades',canteen:'canteen'};
const fields={attendance:['state','occurredAt'],timetable:['subjectRef','startsAt','endsAt'],published_grade:['evaluationRef','score','maximum'],canteen:['menuRef','serviceState']};
const scalar=x=>typeof x==='string'&&x.length<=160||typeof x==='number'&&Number.isFinite(x);
const ref=x=>typeof x==='string'&&x.length>0&&x.length<=160;
// The server resolves verified family membership and source routing. No arbitrary child lookup.
export function familyConnectP04({context,children,category,period,now,resolveSources,readSource}={}){
 const permission=Object.hasOwn(permissions,category)?permissions[category]:null;
 if(!permission||!Array.isArray(children)||!children.length||children.length>100||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(period?.from)||!Number.isSafeInteger(period?.until)||period.from>=period.until||typeof resolveSources!=='function'||typeof readSource!=='function')return {status:'unavailable'};
 const entries=[],seen=new Set();
 for(const child of children){
  if(!parentAccess(context,permission,child,now))continue;
  const k=JSON.stringify([child.schoolId,child.id]);if(seen.has(k))continue;seen.add(k);
  const sources=resolveSources(child);if(!Array.isArray(sources))return {status:'unavailable'};
  const data=[],sourceIds=new Set();
  for(const source of sources){
   if(!source||source.verified!==true||source.schoolId!==child.schoolId||typeof source.id!=='string'||!source.id||sourceIds.has(source.id)||!['campus237','external'].includes(source.kind))return {status:'unavailable'};
   sourceIds.add(source.id);
   if(source.status!=='active'){data.push({sourceId:source.id,kind:source.kind,status:'unavailable',records:[]});continue}
   let result;try{result=readSource({source,context,child,category})}catch{result=null}
   if(result?.status!=='available'||!Array.isArray(result.records)){data.push({sourceId:source.id,kind:source.kind,status:'unavailable',records:[]});continue}
   if(result.records.some(r=>!r||r.schoolId!==child.schoolId||r.studentId!==child.id||r.category!==category||r.providerId!==source.id||!Number.isSafeInteger(r.sourceAt)||!Number.isSafeInteger(r.receivedAt)||r.receivedAt>now||r.sourceAt>r.receivedAt||!['fresh','stale'].includes(r.freshness)))return {status:'unavailable'};
   if(result.records.length>500||result.records.some(r=>r.sourceAt<0||r.receivedAt<0||!r.data||typeof r.data!=='object'||Array.isArray(r.data)||!Object.hasOwn(r.data,fields[category][0])||fields[category].some(k=>Object.hasOwn(r.data,k)&&!scalar(r.data[k]))))return {status:'unavailable'};
   // Never forward raw provider payloads (including hidden identifiers and sensitive fields).
   const records=result.records.filter(r=>r.sourceAt>=period.from&&r.sourceAt<period.until).map(r=>({
    schoolId:r.schoolId,studentId:r.studentId,category:r.category,providerId:r.providerId,sourceAt:r.sourceAt,receivedAt:r.receivedAt,freshness:r.freshness,
    ...(ref(r.sourceRef)?{sourceRef:r.sourceRef}:{}),...(Number.isSafeInteger(r.version)&&r.version>=1?{version:r.version}:{}),
    data:Object.fromEntries(fields[category].filter(k=>Object.hasOwn(r.data,k)).map(k=>[k,r.data[k]]))
   }));
   data.push({sourceId:source.id,kind:source.kind,status:records.length?'available':'no_data',records});
  }
  entries.push({childId:child.id,schoolId:child.schoolId,sources:data});
 }
 return {status:'available',entries,additionalParentFee:false};
}
