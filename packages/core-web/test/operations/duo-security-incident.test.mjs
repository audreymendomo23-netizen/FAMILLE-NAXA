import test from 'node:test';import assert from 'node:assert/strict';import {securityIncident} from '../../src/operations/duo-security-incident.mjs';
const eq=assert.equal;const x={"incident":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"i","version":1,"state":"reported"},"actor":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"u","role":"security_agent"},"event":{"id":"e","expectedVersion":1,"action":"acknowledge","evidenceRef":"ref","humanVerified":true}};
test("acknowledge human incident",()=>(x=>eq(securityIncident(x).to,'acknowledged'))(x));
test("foreign site blocked",()=>(x=>eq(securityIncident({...x,actor:{...x.actor,siteId:'z'}}).status,'rejected'))(x));
test("no automatic call",()=>(x=>eq(securityIncident(x).automaticExternalCall,false))(x));
