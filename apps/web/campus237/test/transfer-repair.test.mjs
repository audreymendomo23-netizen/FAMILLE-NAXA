import test from 'node:test';import assert from 'node:assert/strict';
const eq=assert.equal;
import {transferRepair} from '../src/transfer-repair.mjs';
import {schoolTransfer} from '../src/school-transfer.mjs';
const tr={"transfer":{"id":"tr","studentId":"st","originSchoolId":"o","destinationSchoolId":"d","state":"returned","manifestRef":"old","returnReasonRef":"reason","version":5},"actor":{"id":"u","schoolId":"o","role":"director"},"event":{"id":"e","action":"repair_returned","expectedVersion":5,"at":200},"proof":{"transferId":"tr","studentId":"st","previousManifestRef":"old","returnReasonRef":"reason","manifestRef":"new","documentsSealed":true,"officialRequirementsVerified":true,"reference":"proof"}};
test("repair requires fresh consent",()=>eq(transferRepair(tr).requiresFreshParentConsent,true));
test("old manifest refused",()=>eq(transferRepair({...tr,proof:{...tr.proof,manifestRef:'old'}}).reason,'REVISED_MANIFEST_REQUIRED'));
test("foreign director denied",()=>eq(transferRepair({...tr,actor:{...tr.actor,schoolId:'d'}}).reason,'INVALID_REPAIR'));
test("original return keeps manifest and reason",()=>{const x=schoolTransfer({transfer:{...tr.transfer,state:'transmitted'},actor:{id:'a',schoolId:'d',role:'director'},event:{id:'e',action:'return',expectedVersion:5,at:200},proof:{transferId:'tr',studentId:'st',reference:'ref',reasonRef:'reason'}});eq(x.manifestRef,'old');eq(x.returnReasonRef,'reason')});
