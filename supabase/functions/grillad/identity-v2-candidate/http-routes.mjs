// HTTP transport for the activation service; no admin issuance is accepted from the public gateway.
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const activationActions=new Set(['identity_v2_capability','identity_v2_begin','identity_v2_complete']);
export async function handleActivationAction(body,service,context={}){
 const enabled=!!service&&typeof service.begin==='function'&&typeof service.complete==='function'&&typeof service.ready==='function'&&await service.ready()===true;
 if(body.action==='identity_v2_capability')return {status:200,body:{result:{enabled}}};
 if(!enabled)return {status:503,body:{error:'ACTIVATION_NOT_CONFIGURED'}};
 if(body.action==='identity_v2_begin'){
  if(!exact(body,'action,code,identifier,installation')||!uuid.test(body.installation)||typeof body.identifier!=='string'||body.identifier.length>100||typeof body.code!=='string'||!/^[0-9]{6}$/.test(body.code))return {status:400,body:{error:'INVALID_ACTIVATION'}};
  const result=await service.begin({identifier:body.identifier,code:body.code},{...context,installation:body.installation});
  return {status:200,body:{result}};
 }
 if(body.action==='identity_v2_complete'){
  if(!exact(body,'action,fields,ticket')||!exact(body.fields,'confirmation,identifier,password')||typeof body.ticket!=='string'||!/^[a-f0-9]{64}$/.test(body.ticket)||Object.values(body.fields).some(x=>typeof x!=='string'||x.length>256))return {status:400,body:{error:'INVALID_ACTIVATION'}};
  const result=await service.complete({ticket:body.ticket,fields:body.fields});
  return {status:200,body:{result}};
 }
 return {status:403,body:{error:'ACTIVATION_DENIED'}};
}
