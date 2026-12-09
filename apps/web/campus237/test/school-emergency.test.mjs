import test from 'node:test';import assert from 'node:assert/strict';import {schoolEmergency} from '../src/school-emergency.mjs';
const eq=assert.equal;const x={"alert":{"schoolId":"s","id":"a","messageRef":"m","type":"closure","state":"draft"},"actor":{"schoolId":"s","id":"d","role":"director","delegationVerified":true},"policy":{"schoolId":"s","status":"approved","allowedTypes":["closure"]},"recipients":[{"schoolId":"s","id":"p","eligibleVerified":true,"status":"active"}],"now":100};
test("approved alert prepared",()=>(x=>eq(schoolEmergency(x).status,'ready_for_server_publication'))(x));
test("unverified recipient blocked",()=>(x=>eq(schoolEmergency({...x,recipients:[{...x.recipients[0],eligibleVerified:false}]}).reason,'RECIPIENT_SCOPE'))(x));
test("no auto emergency call",()=>(x=>eq(schoolEmergency(x).automaticEmergencyCall,false))(x));
