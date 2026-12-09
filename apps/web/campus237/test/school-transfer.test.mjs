import test from 'node:test';import assert from 'node:assert/strict';
import {schoolTransfer} from '../src/school-transfer.mjs';
const eq=assert.equal;
const t={"transfer":{"id":"t","studentId":"child","originSchoolId":"s1","destinationSchoolId":"s2","version":1,"state":"draft"},"actor":{"id":"parent","role":"parent"},"event":{"id":"e","expectedVersion":1,"at":100,"action":"initiate"},"proof":{"transferId":"t","studentId":"child","reference":"ref","parentAuthorityVerified":true,"parentActorId":"parent"}};
test("only explicit initiation requests origin notification",()=>eq(schoolTransfer(t).notifyOrigin,true));
test("parent authority bound to actor",()=>eq(schoolTransfer({...t,actor:{...t.actor,id:'other'}}).reason,'TRANSITION_DENIED'));
test("destination must verify sealed manifest",()=>{const x={...t,transfer:{...t.transfer,state:'transmitted',manifestRef:'seal'},actor:{id:'d',role:'director',schoolId:'s2'},event:{...t.event,action:'accept'},proof:{...t.proof,manifestRef:'seal',integrityVerified:true,signaturesVerified:true}};eq(schoolTransfer(x).to,'accepted');eq(schoolTransfer({...x,proof:{...x.proof,manifestRef:'other'}}).reason,'MANIFEST_MISMATCH')});
test("origin cannot accept on destination behalf",()=>eq(schoolTransfer({...t,transfer:{...t.transfer,state:'transmitted'},actor:{id:'d',role:'director',schoolId:'s1'},event:{...t.event,action:'accept'}}).reason,'TRANSITION_DENIED'));
