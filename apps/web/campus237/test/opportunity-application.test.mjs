import test from 'node:test';import assert from 'node:assert/strict';import {opportunityApplication} from '../src/opportunity-application.mjs';
const eq=assert.equal;const x={"listing":{"id":"l","partnerId":"p","partnerVerified":true,"status":"published","expiresAt":200},"actor":{"id":"g","role":"parent"},"application":{"id":"a","listingId":"l","partnerId":"p","candidateRef":"c","minimizedDocumentRef":"d","isMinor":true,"ageVerified":true},"consent":{"parentId":"g","candidateRef":"c","listingId":"l","partnerId":"p","authorityVerified":true,"approved":true,"ref":"r"},"now":100};
test("guardian validated",()=>(x=>eq(opportunityApplication(x).status,'ready_for_server_transaction'))(x));
test("no consent denied",()=>(x=>eq(opportunityApplication({...x,consent:null}).reason,'GUARDIAN_REQUIRED'))(x));
test("wrong partner blocked",()=>(x=>eq(opportunityApplication({...x,application:{...x.application,partnerId:'other'}}).status,'rejected'))(x));
