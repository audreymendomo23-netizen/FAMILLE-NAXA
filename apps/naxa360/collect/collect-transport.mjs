const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
export function createCollectTransport({tenantId,getToken,fetcher=globalThis.fetch}){
 if(!id(tenantId)||typeof getToken!=='function'||typeof fetcher!=='function')throw Error('INVALID_TRANSPORT');
 return async event=>{
  const token=await getToken();if(typeof token!=='string'||!token||/[\s,]/.test(token))throw Error('SESSION_REQUIRED');
  const r=await fetcher('/v1/tenants/'+encodeURIComponent(tenantId)+'/collect/events',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(event),cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(![200,201,403,409,422].includes(r.status))throw Error('TRANSPORT_UNCONFIRMED');
  const body=await r.json();
  if((r.status===200||r.status===201)&&body?.status==='ACKNOWLEDGED'&&body.eventId===event.eventId)return body;
  if(r.status===409&&body?.status==='CONFLICT'&&body.eventId===event.eventId)return body;
  if([403,422].includes(r.status)&&body?.status==='REJECTED'&&body.eventId===event.eventId)return body;
  throw Error('TRANSPORT_UNCONFIRMED');
 };
}
