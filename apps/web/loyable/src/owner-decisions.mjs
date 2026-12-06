// Private owner workspace: deterministic read-only recommendations; no financial execution.
const day=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
export const ownerLeaseState=(l,today,limit)=>l.closed_at?"ended":!day(l.starts_on)||!day(l.ends_on)||l.ends_on<l.starts_on?"unknown":l.starts_on>today?"future":l.ends_on<today?"ended":l.ends_on<=limit?"ending":"active";
const cash=v=>(typeof v==="number"||typeof v==="string"&&/^\d+$/.test(v))&&Number.isSafeInteger(Number(v))&&Number(v)>=0;
export function ownerDecisions(data,{site="",today,limit}){
 if(!day(today)||!day(limit)||limit<today||!data||!["sites","units","leases","dues"].every(k=>Array.isArray(data[k]))||site&&!data.sites.some(s=>s.id===site))return null;
 const units=new Map(data.units.filter(u=>!site||u.site_id===site).map(u=>[u.id,u]));
 const leases=new Map(data.leases.filter(l=>units.has(l.unit_id)).map(l=>[l.id,l]));
 const out=[];let incomplete=false;const uncertain=new Set(),active=new Set();
 for(const d of data.dues){if(d.kind!=="rent"||!leases.has(d.lease_id))continue;if(!day(d.due_on)||!cash(d.balance)){incomplete=true;continue}if(d.due_on>=today||Number(d.balance)===0)continue;const l=leases.get(d.lease_id),u=units.get(l.unit_id);out.push({id:"rent:"+d.id,kind:"rent",unit:String(u.label??"—"),date:d.due_on,amount:Number(d.balance),route:"loyable-finance"});}
 for(const l of leases.values()){const state=ownerLeaseState(l,today,limit);if(state==="unknown"){incomplete=true;uncertain.add(l.unit_id);continue}if(state==="active"||state==="ending")active.add(l.unit_id);if(state==="ending")out.push({id:"lease:"+l.id,kind:"lease",unit:String(units.get(l.unit_id).label??"—"),date:l.ends_on,amount:null,route:"loyable-housing"});}
 for(const u of units.values()){if(active.has(u.id)||uncertain.has(u.id))continue;out.push({id:"unit:"+u.id,kind:"unit",unit:String(u.label??"—"),date:null,amount:null,route:"loyable-housing"});}
 return {incomplete,items:out.sort((a,b)=>({rent:0,lease:1,unit:2}[a.kind]-{rent:0,lease:1,unit:2}[b.kind])||String(a.date??"").localeCompare(String(b.date??""))||a.id.localeCompare(b.id))};
}
