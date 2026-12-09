// Pages candidate: no privileged key, no user creation and no implicit login.
import {createSessionBroker} from '../../server/session-broker.mjs';
export async function onRequest(context){
 try{return await createSessionBroker({authOrigin:context.env.KIOSKO_SUPABASE_URL,publishableKey:context.env.KIOSKO_PUBLISHABLE_KEY,appOrigin:context.env.KIOSKO_WEB_ORIGIN})(context.request)}
 catch{return new Response('{"error":"SESSION_UNAVAILABLE"}',{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
}
