import {parentAccess} from './parent-access.mjs';
// §47.4: source-grounded weekly summary with parentAccess, not generative AI.
export function familyWeeklyCore({context,child,period,events,now}={},authorize){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0,fail=reason=>({status:'unavailable',reason});
 if(!child||!id(child.id)||!id(child.schoolId)||!period||!id(period.id)||!Number.isSafeInteger(period.start)||!Number.isSafeInteger(period.end)||period.start>=period.end||!Number.isSafeInteger(now)||now<period.end||typeof authorize!=='function'||!authorize(context,'weekly_summary',child,now)||!Array.isArray(events)||events.length>5000)return fail('PREMIUM_OR_SCOPE');
 const permissions={attendance:'attendance',grade:'grades',lesson:'teacher_status',homework:'homework'},counts={attendance:{present:0,absent:0,late:0,excused:0},grade:0,lesson:{delivered:0,missed:0,recovered:0},homework:0},seen=new Set(),sources=[];
 for(const e of events){if(!e||!id(e.id)||seen.has(e.id)||e.studentId!==child.id||e.schoolId!==child.schoolId||!Object.hasOwn(permissions,e.kind)||!Number.isSafeInteger(e.at)||e.at<period.start||e.at>=period.end||e.status!=='published')return fail('INVALID_EVENT');seen.add(e.id);if(!authorize(context,permissions[e.kind],child,now))continue;if(e.kind==='attendance'||e.kind==='lesson'){if(!Object.hasOwn(counts[e.kind],e.state))return fail('INVALID_STATE');counts[e.kind][e.state]++}else counts[e.kind]++;sources.push(e.id)}
 return {status:'calculated_summary',studentId:child.id,schoolId:child.schoolId,periodId:period.id,counts,sourceRefs:sources,completeness:'limited_to_authorized_published_events',automaticDecision:false};
}
export const familyWeeklySummary=input=>familyWeeklyCore(input,parentAccess);
