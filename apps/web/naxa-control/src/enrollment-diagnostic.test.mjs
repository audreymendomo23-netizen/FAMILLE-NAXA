import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,createHmac} from 'node:crypto';
import {diagnoseEnrollmentCode} from './enrollment-diagnostic.mjs';
// RFC 6238 SHA1 public test key; 8-digit 94287082 at t=59 => six digits 287082.
const key='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
test('RFC vector and adjacent windows; never returns a generated code',async()=>{
 const at=59000+30000;
 assert.equal(await diagnoseEnrollmentCode(key,'287082',at,webcrypto.subtle),'match');
 const buffer=Buffer.alloc(8);buffer.writeBigUInt64BE(3n);
 const mac=createHmac('sha1',Buffer.from('12345678901234567890')).update(buffer).digest();
 const n=String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,'0');
 assert.equal(await diagnoseEnrollmentCode(key,n,at,webcrypto.subtle),'match');
 assert.equal(await diagnoseEnrollmentCode(key,'999999',at,webcrypto.subtle),'mismatch');
 assert.equal(await diagnoseEnrollmentCode('invalid','287082',at,webcrypto.subtle),'unavailable');
 assert.equal(await diagnoseEnrollmentCode(key,'287082',at,null),'unavailable');
});
