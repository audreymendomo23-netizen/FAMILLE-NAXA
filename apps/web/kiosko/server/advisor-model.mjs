// Optional server-only provider. The model may prioritize known signals, not invent advice or issue commands.
import {createSessionBroker} from './session-broker.mjs';
import {readAdvice} from '../src/advisory-center.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Vary':'Cookie'}});
export async function prioritizeSignals(codes,{apiKey,model,fetcher=fetch}){
 if(typeof apiKey!=='string'||!apiKey.trim()||typeof model!=='string'||!model.trim()||!Array.isArray(codes)||codes.length<1||codes.length>9||codes.some(x=>typeof x!=='string'||!/^[a-z_]{1,40}$/.test(x))||new Set(codes).size!==codes.length)throw Error('MODEL_CONFIG');
 const body={model,store:false,max_output_tokens:512,instructions:'Rank the provided business signal codes by urgency. Return each supplied code exactly once. Do not create new signals, recommendations, actions, user identifiers or financial figures.',input:JSON.stringify({signals:codes}),text:{format:{type:'json_schema',name:'kiosko_signal_order',strict:true,schema:{type:'object',properties:{order:{type:'array',items:{type:'string',enum:codes}}},required:['order'],additionalProperties:false}}}};
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000);
 try{
  const r=await fetcher('https://api.openai.com/v1/responses',{method:'POST',headers:{'Authorization':'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal,redirect:'error',cache:'no-store'});
  if(!r.ok)throw Error('MODEL_UNAVAILABLE');const data=await r.json();if(data?.status!=='completed'||!Array.isArray(data.output))throw Error('MODEL_INCOMPLETE');
  const out=data.output.filter(x=>x.type==='message').flatMap(x=>Array.isArray(x.content)?x.content:[]);if(out.length!==1||out[0].type!=='output_text'||typeof out[0].text!=='string'||out[0].text.length>2048)throw Error('MODEL_INVALID');
  const value=JSON.parse(out[0].text);if(Object.keys(value).join(',')!=='order'||!Array.isArray(value.order)||value.order.length!==codes.length||new Set(value.order).size!==codes.length||value.order.some(x=>!codes.includes(x)))throw Error('MODEL_INVALID');
  return value.order;
 }finally{clearTimeout(timer)}
}
export function createAdvisorHandler({authOrigin,publishableKey,appOrigin,apiKey,model,fetcher=fetch}){
 const broker=createSessionBroker({authOrigin,publishableKey,appOrigin,fetcher}),origin=new URL(appOrigin).origin,auth=new URL(authOrigin).origin;
 return async req=>{
  if(req.method!=='POST'||new URL(req.url).origin!==origin||req.headers.get('Origin')!==origin||req.headers.get('Sec-Fetch-Site')&&req.headers.get('Sec-Fetch-Site')!=='same-origin'||!req.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'REQUEST_DENIED'},403);
  if(!apiKey||!model)return json({error:'MODEL_UNCONFIGURED'},503);
  try{
   const raw=await req.text();if(raw.length>512)throw Error('INVALID_SCOPE');const b=JSON.parse(raw);
   if(Object.keys(b).sort().join(',')!=='app_id,consent,org_id,site_id'||b.consent!==true||![b.org_id,b.app_id,b.site_id].every(uuid))throw Error('INVALID_SCOPE');
   const session=await broker(new Request(origin+'/api/session',{method:'GET',headers:req.headers}));if(!session.ok)return json({error:'AUTH_REQUIRED'},401);const s=await session.json();
   if(!uuid(s.actor)||typeof s.access_token!=='string')throw Error('AUTH_REQUIRED');
   const scope={orgId:b.org_id,appId:b.app_id,siteId:b.site_id,userId:s.actor};
   const advice=await readAdvice(scope,async(_op,args)=>{const r=await fetcher(auth+'/rest/v1/rpc/kiosko_gateway',{method:'POST',headers:{apikey:publishableKey,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},body:JSON.stringify({p_operation:'advisor_model_request',p_args:args,p_actor:s.actor}),redirect:'error',cache:'no-store'});if(!r.ok)throw Error('ADVICE_DENIED');return r.json()});
   const order=await prioritizeSignals(advice.rows.map(x=>x.code),{apiKey,model,fetcher});
   return json({org_id:b.org_id,app_id:b.app_id,site_id:b.site_id,actor:s.actor,mode:'model_prioritized_read_only',from:advice.from,to:advice.to,rows:order.map(code=>advice.rows.find(x=>x.code===code)),payment_authority:false,balance_authority:false,rights_authority:false});
  }catch{return json({error:'ADVICE_UNAVAILABLE'},503)}
 };
}
