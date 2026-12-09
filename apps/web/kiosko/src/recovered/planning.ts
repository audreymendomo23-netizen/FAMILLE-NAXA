// Portage KIOSKO, apps/web/naxa-services/src/erp/b4-planning.ts @ b0079fb380b43bf73db21ff7390f2f00b965326e (work/naxa-services-completion-20261120).
export function objectivePeriod(period:string,now=new Date()){
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const v=(key:string)=>Number(p.find(x=>x.type===key)?.value);
 const y=v("year"),m=v("month")-1,d=v("day");
 if(!["daily","monthly","annual"].includes(period))throw Error("Période invalide");
 const start=new Date(Date.UTC(y,period==="annual"?0:m,period==="daily"?d:1));
 const endExclusive=new Date(period==="annual"?Date.UTC(y+1,0,1):period==="monthly"?Date.UTC(y,m+1,1):Date.UTC(y,m,d+1));
 const end=new Date(endExclusive.getTime()-86400000);
 return {period_start:start.toISOString().slice(0,10),period_end:end.toISOString().slice(0,10),due_at:new Date(endExclusive.getTime()-3600001).toISOString()};
}

