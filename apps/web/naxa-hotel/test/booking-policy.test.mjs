import test from 'node:test';
import assert from 'node:assert/strict';
import {overlap,localBookingDecision as decide} from '../src/booking-policy.mjs';
const request={roomId:'synthetic-room',arrival:'2027-01-01',departure:'2027-01-03'};
test('same room overlap and adjacent stays',()=>{assert.equal(overlap(request,{arrival:'2027-01-03',departure:'2027-01-05'}),false);assert.equal(decide(request,[{...request,status:'confirmed'}],true),'conflict')});
test('never confirms locally, even with no conflicts',()=>{assert.equal(decide(request,[],false),'offline_pending');assert.equal(decide(request,[],true),'server_confirmation_required');assert.equal(decide(request,[{...request,roomId:'other'}],true),'server_confirmation_required');assert.equal(decide(request,[{...request,status:'cancelled'}],true),'server_confirmation_required')});
test('invalid dates and malformed records fail closed',()=>{assert.equal(decide({...request,arrival:'2027-02-30'},[],true),'invalid');assert.equal(decide({...request,departure:request.arrival},[],true),'invalid');assert.equal(decide(request,[null],true),'manual_review')});
