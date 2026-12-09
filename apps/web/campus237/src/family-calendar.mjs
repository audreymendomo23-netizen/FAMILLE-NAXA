import {parentAccess} from './parent-access.mjs';
// §47.4: reuse parental authorization and Premium gate; conflicts only when child or parent overlaps.
export function familyCalendarCore({context,children,events,now}={},authorize){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 if(!Array.isArray(children)||!children.length||!Array.isArray(events)||events.length>5000||!Number.isSafeInteger(now)||now<0||typeof authorize!=='function')return fail('INVALID_CONTEXT');
 const allowed=new Map();
 for(const c of children){if(!c||!id(c.id)||!id(c.schoolId)||!authorize(context,'consolidated_calendar',c,now))return fail('FAMILY_SCOPE_OR_PREMIUM');allowed.set(JSON.stringify([c.schoolId,c.id]),c)}
 const seen=new Set(),rows=[];
 for(const e of events){if(!e||!id(e.id)||seen.has(e.id)||!allowed.has(JSON.stringify([e.schoolId,e.studentId]))||!Number.isSafeInteger(e.start)||!Number.isSafeInteger(e.end)||e.start<0||e.end<=e.start||!['lesson','meeting','transport','school_event'].includes(e.kind)||e.status!=='published')return fail('INVALID_EVENT');seen.add(e.id);rows.push({id:e.id,schoolId:e.schoolId,studentId:e.studentId,start:e.start,end:e.end,kind:e.kind,requiresParent:e.requiresParent===true})}
 rows.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));const conflicts=[];
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length&&rows[j].start<rows[i].end;j++)if(rows[i].requiresParent&&rows[j].requiresParent||rows[i].studentId===rows[j].studentId)conflicts.push({first:rows[i].id,second:rows[j].id});
 return {status:'calculated',events:rows,conflicts,automaticReschedule:false};
}
export const familyCalendar=input=>familyCalendarCore(input,parentAccess);
