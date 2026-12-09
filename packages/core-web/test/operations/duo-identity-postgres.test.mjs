import test from 'node:test';import assert from 'node:assert/strict';import {identitySession} from '../../src/operations/duo-identity-postgres.mjs';
const x={"claims":{"verified":true,"sub":"00000000-0000-4000-8000-000000000003","session_id":"00000000-0000-4000-8000-000000000007","exp":200},"command":{"appId":"naxa-hotel","organizationId":"00000000-0000-4000-8000-000000000001","siteId":"00000000-0000-4000-8000-000000000002","action":"room.transition","commandId":"00000000-0000-4000-8000-000000000005","aggregateId":"00000000-0000-4000-8000-000000000006","expectedVersion":1},"rows":[{"user_id":"00000000-0000-4000-8000-000000000003","session_id":"00000000-0000-4000-8000-000000000007","app_code":"naxa_hotel","app_status":"active","organization_id":"00000000-0000-4000-8000-000000000001","site_id":"00000000-0000-4000-8000-000000000002","device_id":"00000000-0000-4000-8000-000000000004","device_status":"active","role_code":"housekeeping","expires_ms":null}],"now":1000};
test("hotel registry alias",()=>assert.ok((x=>identitySession(x)?.deviceId===x.rows[0].device_id)(x)));
test("planned denied",()=>assert.ok((x=>identitySession({...x,rows:[{...x.rows[0],app_status:'planned'}]})===null)(x)));
test("unverified JWT denied",()=>assert.ok((x=>identitySession({...x,claims:{...x.claims,verified:false}})===null)(x)));
test("commercial role denied",()=>assert.ok((x=>identitySession({...x,rows:[{...x.rows[0],role_code:'commercial'}]})===null)(x)));
test("cross site denied",()=>assert.ok((x=>identitySession({...x,rows:[{...x.rows[0],site_id:x.command.organizationId}]})===null)(x)));
test("ambiguous device denied",()=>assert.ok((x=>identitySession({...x,rows:[...x.rows,{...x.rows[0],device_id:x.command.commandId}]})===null)(x)));
test("expired JWT denied",()=>assert.ok((x=>identitySession({...x,now:200000})===null)(x)));
test("cross app action denied",()=>assert.ok((x=>identitySession({...x,command:{...x.command,action:'teacher.transition'}})===null)(x)));

test('expired role denied',()=>assert.equal(identitySession({...x,rows:[{...x.rows[0],expires_ms:String(x.now-1)}]}),null));
test('malformed role expiry denied',()=>assert.equal(identitySession({...x,rows:[{...x.rows[0],expires_ms:'not-a-date'}]}),null));
test('valid role expiry retained',()=>assert.equal(identitySession({...x,rows:[{...x.rows[0],expires_ms:String(x.now+5000)}]}).expiresAt,x.now+5000));
