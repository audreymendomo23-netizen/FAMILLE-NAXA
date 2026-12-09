import test from 'node:test';import assert from 'node:assert/strict';import {apeMinutes} from '../src/ape-minutes.mjs';
const eq=assert.equal;
const a={"meeting":{"id":"m","schoolId":"s","apeId":"ape","state":"completed","authorizedAudienceIds":["p"]},"mandate":{"active":true,"schoolId":"s","apeId":"ape","actorId":"a","role":"ape_secretary"},"actor":{"id":"a"},"minutes":{"id":"v1","meetingId":"m","schoolId":"s","apeId":"ape","documentRef":"doc","version":1,"audienceIds":["p"],"resolutions":[{"id":"r","ownerRef":"owner","decisionRef":"decision","dueAt":100}]}};
test("APE minutes ready for approval",()=>eq(apeMinutes(a).status,'ready_for_approval'));
test("foreign audience and revoked mandate denied",()=>{eq(apeMinutes({...a,minutes:{...a.minutes,audienceIds:['other']}}).reason,'INVALID_SCOPE');eq(apeMinutes({...a,mandate:{...a.mandate,active:false}}).reason,'INVALID_SCOPE')});
test("approved original is preserved by new version",()=>{const x=apeMinutes({...a,minutes:{...a.minutes,id:'v2',version:2,reasonRef:'reason'},previous:{...a.minutes,status:'approved'}});eq(x.previousId,'v1');eq(x.version,2)});
test("revision without reason denied",()=>eq(apeMinutes({...a,minutes:{...a.minutes,id:'v2',version:2},previous:{...a.minutes,status:'approved'}}).reason,'INVALID_REVISION'));
