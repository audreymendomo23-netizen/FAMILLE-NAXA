// Owner-approved SLA target; operational activation pending. Africa/Douala fixed UTC+1 for the current policy.
// Calendar dates and intervals must be supplied by trusted support configuration.
export const proposal=Object.freeze({status:'owner_approved',timezone:'Africa/Douala',firstResponseMinutes:{P1:60,P2:240}});
const minute=60000, day=86400000, offset=3600000;
export function businessMinutes(start,end,{holidays=[],pauses=[]}={}){
  const a=Date.parse(start),b=Date.parse(end);
  if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)throw new Error('invalid interval');
  const spans=pauses.map(([x,y])=>[Date.parse(x),Date.parse(y)]).sort((x,y)=>x[0]-y[0]);
  if(spans.some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||y<x))throw new Error('invalid pause');
  let total=0;
  for(let d=Math.floor((a+offset)/day)*day;d<=b+offset;d+=day){
    const date=new Date(d),wd=date.getUTCDay(),key=date.toISOString().slice(0,10);
    if(wd===0||holidays.includes(key))continue;
    let lo=Math.max(a,d-offset+(wd===6?9:8)*3600000),hi=Math.min(b,d-offset+(wd===6?13:18)*3600000);
    if(hi<=lo)continue;
    let cursor=lo;
    for(const [x,y] of spans){if(y<=cursor||x>=hi)continue;total+=Math.max(0,Math.min(x,hi)-cursor);cursor=Math.max(cursor,Math.min(y,hi));}
    total+=Math.max(0,hi-cursor);
  }
  return total/minute;
}
export function firstHumanResponse(events){return events.find(e=>e.kind==='human'&&e.qualifies===true&&e.nextStep===true)?.at??null;}
