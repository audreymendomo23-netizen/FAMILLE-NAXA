import test from 'node:test';import assert from 'node:assert/strict';import {meetingProviderCore,prepareMeetingProvider} from '../server/meeting-provider.mjs';
const eq=assert.equal;const x={"meeting":{"id":"m","schoolId":"s","organizerId":"u","mode":"video","state":"confirmed","start":50,"end":150},"actor":{"id":"p"},"invitation":{"meetingId":"m","schoolId":"s","actorId":"p","status":"accepted","identityVerified":true,"expiresAt":130},"provider":{"appId":"widemeet","schoolId":"s","status":"approved","contractVerified":true,"privacyVerified":true,"roomRef":"room","meetingId":"m","expiresAt":140},"now":100};
const meetingGate=({invitation,actor})=>({status:invitation.actorId===actor.id?'eligible_for_server_waiting_room':'denied'});
test("token expiry limited by invitation",()=>(x=>eq(meetingProviderCore(x,meetingGate).expiresAt,130))(x));
test("unapproved provider denied",()=>(x=>eq(meetingProviderCore({...x,provider:{...x.provider,contractVerified:false}},meetingGate).reason,'PROVIDER_APPROVAL_REQUIRED'))(x));
test("other attendee denied",()=>(x=>eq(meetingProviderCore({...x,actor:{id:'other'}},meetingGate).status,'denied'))(x));
test('actual waiting-room eligibility',()=>assert.equal(prepareMeetingProvider(x).expiresAt,130));
