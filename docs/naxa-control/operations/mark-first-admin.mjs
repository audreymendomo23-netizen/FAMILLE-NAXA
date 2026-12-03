// Operator-side only. Run with an existing authorized Supabase secret in the process environment.
// No secret or password in arguments, logs, browser, or repository.
const url='https://idupfjbkwjcavyisxteo.supabase.co';
const uid=process.env.CONTROL_ADMIN_UUID,email=process.env.CONTROL_ADMIN_EMAIL,key=process.env.CONTROL_AUTH_ADMIN_KEY;
if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid??'')||!email||!key)throw Error('Missing approved identity or authorized server key');
const endpoint=url+'/auth/v1/admin/users/'+uid;
async function request(method,body){const r=await fetch(endpoint,{method,headers:{apikey:key,Authorization:'Bearer '+key,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Auth Admin request failed: HTTP '+r.status);return r.json();}
function verify(u){if(u.id!==uid||u.email?.toLowerCase()!==email.toLowerCase()||!u.email_confirmed_at||u.is_anonymous||u.app_metadata?.app_code&&u.app_metadata.app_code!=='naxa-control')throw Error('Identity or app ownership mismatch');}
const before=await request('GET');verify(before);
if(before.app_metadata?.app_code!=='naxa-control')await request('PUT',{app_metadata:{...before.app_metadata,app_code:'naxa-control'}});
const after=await request('GET');verify(after);
if(after.app_metadata?.app_code!=='naxa-control')throw Error('Metadata not verified');
console.log('Dedicated Auth marker verified. Run guarded database bootstrap separately.');
