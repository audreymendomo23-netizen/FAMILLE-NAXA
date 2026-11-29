import test from 'node:test';import assert from 'node:assert/strict';import {businessMinutes,firstHumanResponse,proposal} from './sla.mjs';
test('Friday 17:30 to Saturday 09:30 equals 60 business minutes',()=>assert.equal(businessMinutes('2026-11-27T17:30:00+01:00','2026-11-28T09:30:00+01:00'),60));
test('Sunday closed; Monday opening resumes',()=>assert.equal(businessMinutes('2026-11-29T09:00:00+01:00','2026-11-30T09:00:00+01:00'),60));
test('holiday excluded',()=>assert.equal(businessMinutes('2026-11-30T08:00:00+01:00','2026-11-30T18:00:00+01:00',{holidays:['2026-11-30']}),0));
test('overlapping pauses counted only once',()=>assert.equal(businessMinutes('2026-11-30T08:00:00+01:00','2026-11-30T12:00:00+01:00',{pauses:[['2026-11-30T09:00:00+01:00','2026-11-30T10:30:00+01:00'],['2026-11-30T10:00:00+01:00','2026-11-30T11:00:00+01:00']]}),120));
test('automatic receipt and unqualified reply not human SLA',()=>assert.equal(firstHumanResponse([{kind:'auto',qualifies:true,nextStep:true,at:1},{kind:'human',qualifies:false,nextStep:true,at:2},{kind:'human',qualifies:true,nextStep:true,at:3}]),3));
test('owner approval recorded without operational guarantee',()=>{assert.equal(proposal.status,'owner_approved');assert.equal(proposal.firstResponseMinutes.P1,60);assert.equal(proposal.firstResponseMinutes.P2,240);});
test('reversed interval rejected',()=>assert.throws(()=>businessMinutes('2026-11-30T09:00:00+01:00','2026-11-30T08:00:00+01:00')));
