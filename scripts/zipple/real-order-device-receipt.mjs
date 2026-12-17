import {spawnSync} from "node:child_process";
import {createHash,createSign,randomBytes,randomUUID} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import {sendZippleOrder,zippleProject} from "../../supabase/functions/zipple-order-push/fcm-contract.mjs";

const app="cm.naxa.zipple", filename="files/zipple-isolated-fcm-ci";
const order=randomUUID(), site=randomUUID(), org=randomUUID(), request=randomUUID(), member=randomUUID(), session=randomUUID();
const accessHash=randomBytes(32).toString("hex");
let step="PRECHECK";
const cmd=(name,args,input)=>{
 const r=spawnSync(name,args,{input,encoding:"utf8",timeout:20000,maxBuffer:4*1024*1024});
 if(r.status!==0)throw Error("process failed");
 return r.stdout.trim();
};
const adb=(...a)=>cmd("adb",a);
const sql=s=>cmd("psql",["postgresql://postgres:zipple_local_lab@127.0.0.1:5432/zipple_push_lab","-XqAt","-v","ON_ERROR_STOP=1"],s);
const hash=s=>createHash("sha256").update(s).digest("hex");
const q=s=>"'"+s+"'";
try {
 const account=JSON.parse(process.env.ZIPPLE_PILOT_FCM_JSON??"{}");
 if(account.type!=="service_account"||account.project_id!==zippleProject||
    !account.client_email?.endsWith("@"+zippleProject+".iam.gserviceaccount.com")||typeof account.private_key!=="string")
  throw Error("invalid isolated messaging identity");
 step="DISPOSABLE_ANDROID_REGISTRATION";
 const token=adb("exec-out","run-as",app,"cat",filename);
 adb("shell","run-as",app,"rm","-f",filename);
 if(!/^[A-Za-z0-9_:-]{20,4096}$/.test(token))throw Error("no valid pilot installation");
 step="REAL_ORDER_QUEUE_AND_SINGLE_TARGET";
 sql(`insert into public.zp_members values(${q(member)},${q(org)},'manager',true,false);
 insert into public.zp_sites values(${q(site)},${q(org)},true);
 insert into public.zp_site_scopes values(${q(member)},${q(org)},${q(site)});
 insert into public.zp_sessions values(${q(session)},${q(member)},${q(accessHash)},now()+interval '1 hour',false);
 insert into zipple_push_private.pilot(request_id,org_id,site_id,recipient_id,expires_at,device_session_id,token_sha256)
 values(${q(request)},${q(org)},${q(site)},${q(member)},now()+interval '10 minutes',${q(session)},${q(hash(token))});`);
 if(sql(`set role service_role; select public.zp_order_push_register(${q(accessHash)},${q(token)});`)!=="t")throw Error("registration refused");
 sql(`insert into public.zp_orders values(${q(order)},${q(request)},${q(org)},${q(site)},'received');`);
 const [id,device]=sql("set role service_role; select event_id,device_token from public.zp_order_push_claim();").split("|");
 if(id!==order||device!==token||sql("set role service_role; select count(*) from public.zp_order_push_claim();")!=="0")
  throw Error("target or idempotency mismatch");
 step="GOOGLE_AUTH";
 const aud="https://oauth2.googleapis.com/token", now=Math.floor(Date.now()/1000);
 const enc=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
 const claims=enc({alg:"RS256",typ:"JWT"})+"."+enc({iss:account.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud,iat:now,exp:now+300});
 const assertion=claims+"."+createSign("RSA-SHA256").update(claims).sign(account.private_key,"base64url");
 const oauth=await fetch(aud,{method:"POST",body:new URLSearchParams({assertion,grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer"}),signal:AbortSignal.timeout(10000)});
 const accessToken=oauth.ok && (await oauth.json()).access_token;
 if(typeof accessToken!=="string")throw Error("FCM identity refused");
 step="FCM_HTTP_V1";
 const send=await sendZippleOrder({target:{eventId:order,token},serviceProject:zippleProject,accessToken,validateOnly:false,dispatchEnabled:true});
 if(!send.accepted)throw Error("FCM rejected the message");
 if(sql(`set role service_role; select public.zp_order_push_finish(${q(order)},'accepted');`)!=="t")throw Error("outbox state not committed");
 console.log("ZIPPLE_ORDER_FCM_ACCEPTED_FOR_DISPOSABLE_ANDROID");
 step="ANDROID_NOTIFICATION_SHADE";
 const tag="tag=zipple-order-"+order;
 for(let attempt=0;attempt<40;attempt++){
  const notifications=adb("shell","dumpsys","notification");
  const list=notifications.split("Notification List:")[1]?.split("Snoozed notifications:")[0]??"";
  const matched=list.split("\n").filter(line=>line.includes("NotificationRecord")&&line.includes("pkg="+app+" ")&&line.includes(tag));
  if(matched.length===1){console.log("ZIPPLE_ORDER_DEVICE_RECEIPT_CORRELATED_PASS");process.exit(0);}
  await delay(1500);
 }
 throw Error("notification from this order not visible");
}catch{
 console.error("ZIPPLE_REAL_ORDER_PILOT_BLOCKED "+step);
 process.exitCode=1;
}
