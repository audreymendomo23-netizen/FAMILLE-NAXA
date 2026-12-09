// H11: restricted date-only iCalendar codec, opaque UID, no network or private customer details.
export function calendarCodec({mode,text,events,stamp}={}){
 const fail=reason=>({status:'review_required',reason});
 const date=x=>typeof x==='string'&&/^\d{8}$/.test(x)&&Number.isFinite(Date.parse(x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6)+'T00:00:00Z'))&&new Date(Date.parse(x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6)+'T00:00:00Z')).toISOString().slice(0,10).replaceAll('-','')===x;
 const safeUid=x=>typeof x==='string'&&/^[A-Za-z0-9@._-]{1,70}$/.test(x);
 const iso=x=>x.slice(0,4)+'-'+x.slice(4,6)+'-'+x.slice(6);
 if(mode==='export'){
  if(!Array.isArray(events)||events.length>10000||typeof stamp!=='string'||!/^\d{8}T\d{6}Z$/.test(stamp)||!date(stamp.slice(0,8))||+stamp.slice(9,11)>23||+stamp.slice(11,13)>59||+stamp.slice(13,15)>59)return fail('INVALID_EXPORT');
  const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NAXA HOTEL//Availability//FR','CALSCALE:GREGORIAN'],seen=new Set();
  for(const e of events){const a=e?.arrival?.replaceAll?.('-',''),b=e?.departure?.replaceAll?.('-','');if(!e||!safeUid(e.uid)||seen.has(e.uid)||!date(a)||!date(b)||a>=b||!Number.isSafeInteger(e.sequence)||e.sequence<0||!['active','cancelled'].includes(e.status))return fail('INVALID_EVENT');seen.add(e.uid);out.push('BEGIN:VEVENT','UID:'+e.uid,'DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+a,'DTEND;VALUE=DATE:'+b,'SEQUENCE:'+e.sequence,'STATUS:'+(e.status==='cancelled'?'CANCELLED':'CONFIRMED'),'SUMMARY:Unavailable','END:VEVENT')}
  out.push('END:VCALENDAR');return {status:'encoded',content:out.join('\r\n')+'\r\n'};
 }
 if(mode!=='import'||typeof text!=='string'||text.length>2000000)return fail('INVALID_IMPORT');
 const lines=text.replace(/\r\n/g,'\n').replace(/\n[ \t]/g,'').trim().split('\n');
 if(lines[0]!=='BEGIN:VCALENDAR'||lines.at(-1)!=='END:VCALENDAR')return fail('INVALID_CALENDAR');
 const seen=new Set(),out=[];let current=null;
 for(const line of lines.slice(1,-1)){
  if(line==='BEGIN:VEVENT'){if(current)return fail('NESTED_EVENT');current={};continue}
  if(line==='END:VEVENT'){if(!current||!safeUid(current.UID)||seen.has(current.UID)||!date(current.DTSTART)||!date(current.DTEND)||current.DTSTART>=current.DTEND||current.SEQUENCE!==undefined&&!/^\d+$/.test(current.SEQUENCE)||!Number.isSafeInteger(Number(current.SEQUENCE??0))||current.STATUS!==undefined&&!['CONFIRMED','CANCELLED','TENTATIVE'].includes(current.STATUS))return fail('INVALID_EVENT');seen.add(current.UID);out.push({uid:current.UID,arrival:iso(current.DTSTART),departure:iso(current.DTEND),sequence:Number(current.SEQUENCE??0),status:current.STATUS==='CANCELLED'?'cancelled':'active'});if(out.length>10000)return fail('TOO_MANY_EVENTS');current=null;continue}
  if(!current){if(/^(BEGIN|END):/.test(line))return fail('UNSUPPORTED_COMPONENT');continue}
  if(/^(RRULE|RDATE|EXDATE|RECURRENCE-ID|DURATION)(?:;|:)/i.test(line)||/^(BEGIN|END):/.test(line))return fail('UNSUPPORTED_RECURRENCE_OR_COMPONENT');
  const colon=line.indexOf(':');if(colon<1)return fail('INVALID_PROPERTY');const key=line.slice(0,colon),value=line.slice(colon+1),name=key.split(';')[0];
  if(['DTSTART','DTEND'].includes(name)&&key!==name+';VALUE=DATE')return fail('DATE_ONLY_REQUIRED');
  if(['UID','DTSTART','DTEND','SEQUENCE','STATUS'].includes(name)){if(Object.hasOwn(current,name)||(!['DTSTART','DTEND'].includes(name)&&key!==name))return fail('DUPLICATE_OR_UNSUPPORTED_PROPERTY');current[name]=value}
 }
 if(current)return fail('UNCLOSED_EVENT');
 return {status:'normalized_for_reconciliation',events:out,sourceVerified:false};
}
