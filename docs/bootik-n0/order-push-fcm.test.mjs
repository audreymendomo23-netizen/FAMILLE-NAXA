import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyFcm, orderMessage} from '../../supabase/functions/bootik-order-push/fcm-contract.mjs';
test('FCM retries transient faults, distinguishes expired tokens, and accepts only success',()=>{
  const details=[{'@type':'type.googleapis.com/google.firebase.fcm.v1.FcmError',errorCode:'UNREGISTERED'}];
  for (const [status,d,expected] of [[200,[],'ok'],[404,[],'permanent'],[404,details,'unregistered'],[429,[],'retry'],[503,[],'retry'],[401,[],'permanent']]) assert.equal(classifyFcm(status,d),expected);
});
test('transaction data is not exposed and repeated delivery uses a stable Android tag',()=>{
  const m=orderMessage('synthetic-test-token','notification-event').message;
  assert.equal(m.token,'synthetic-test-token'); assert.equal(m.android.notification.channel_id,'bootik_orders');
  assert.equal(m.android.notification.tag,'notification-event'); assert.ok(!('data' in m));
  assert.notEqual(m.notification.body,'notification-event');
});
