import test from "node:test";
import assert from "node:assert/strict";
import {zippleOrderMessage,sendZippleOrder} from "../../supabase/functions/zipple-order-push/fcm-contract.mjs";
const target={eventId:"00000000-0000-4000-8000-000000000020",token:"synthetic_test_device_token",recipientName:"PRIVATE_NAME",amount:98765,phone:"PRIVATE_PHONE"};
test("validate-only by default and no order contents or recipient identity in FCM",async()=>{
 let seen;
 const out=await sendZippleOrder({target,serviceProject:"zipple-44457",accessToken:"synthetic_oauth_token_for_test",fetchImpl:async(url,req)=>{
  seen={url,body:JSON.parse(req.body)};return {ok:true,status:200};
 }});
 assert.deepEqual(out,{accepted:true,status:200,deliveryAttempted:false});
 assert.equal(seen.url,"https://fcm.googleapis.com/v1/projects/zipple-44457/messages:send");
 assert.equal(seen.body.validate_only,true);
 assert.equal(seen.body.message.token,target.token);
 assert.doesNotMatch(JSON.stringify(seen.body),/PRIVATE_NAME|PRIVATE_PHONE|98765/);
});
test("actual dispatch is disabled unless explicitly enabled and never uses a different project",async()=>{
 assert.throws(()=>zippleOrderMessage(target,{validateOnly:false}),/DISPATCH_DISABLED/);
 await assert.rejects(sendZippleOrder({target,serviceProject:"wrong",accessToken:"synthetic_oauth_token_for_test",fetchImpl:()=>{throw Error("network called");}}),/FCM_ACCOUNT/);
 assert.equal(zippleOrderMessage(target,{validateOnly:false,dispatchEnabled:true}).validate_only,false);
});
