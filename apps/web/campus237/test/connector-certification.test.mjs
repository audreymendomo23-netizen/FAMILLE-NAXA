import test from 'node:test';import assert from 'node:assert/strict';import {connectorCertification} from '../src/connector-certification.mjs';
const eq=assert.equal;const x={"connector":{"schoolId":"s","id":"c","providerId":"p","mappingVersion":"v","version":1,"state":"tested"},"actor":{"schoolId":"s","id":"u","role":"connect_certifier"},"event":{"id":"e","expectedVersion":1,"action":"certify"},"evidence":{"connectorId":"c","mappingVersion":"v","ref":"r","securityPassed":true,"contractVerified":true,"schoolAuthorized":true,"supportVerified":true,"versionCompatible":true}};
test("certification no production grant",()=>(x=>eq(connectorCertification(x).productionAccessGranted,false))(x));
test("missing security evidence",()=>(x=>eq(connectorCertification({...x,evidence:{...x.evidence,securityPassed:false}}).reason,'EVIDENCE_REQUIRED'))(x));
test("wrong school denied",()=>(x=>eq(connectorCertification({...x,actor:{...x.actor,schoolId:'other'}}).status,'review_required'))(x));
