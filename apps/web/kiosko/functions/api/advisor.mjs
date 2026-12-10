import {createAdvisorHandler} from '../../server/advisor-model.mjs';
export async function onRequest(context){
 try{return await createAdvisorHandler({authOrigin:context.env.KIOSKO_SUPABASE_URL,publishableKey:context.env.KIOSKO_PUBLISHABLE_KEY,appOrigin:context.env.KIOSKO_WEB_ORIGIN,apiKey:context.env.KIOSKO_ADVISOR_API_KEY,model:context.env.KIOSKO_ADVISOR_MODEL})(context.request)}
 catch{return new Response('{"error":"ADVICE_UNAVAILABLE"}',{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
}
