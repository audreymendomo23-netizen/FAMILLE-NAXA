import test from 'node:test';import assert from 'node:assert/strict';import {quoteStay as quote} from '../src/stay-pricing.mjs';
const request={roomType:'standard',arrival:'2027-01-01',departure:'2027-01-03'};
const base={id:'base',roomType:'standard',from:'2027-01-01',until:'2028-01-01',priority:0,amount:15000,minNights:1,weekdays:[0,1,2,3,4,5,6]};
test('type, exact nights, checkout excluded',()=>{const r=quote(request,[base]);assert.equal(r.baseTotal,30000);assert.equal(r.nights,2);assert.equal(r.taxesIncluded,false);assert.equal(quote({...request,roomType:'suite'},[base]).status,'manual_review')});
test('explicit seasonal and length priorities',()=>{const season={...base,id:'season',until:'2027-01-02',priority:1,amount:20000,minNights:2};assert.equal(quote(request,[base,season]).baseTotal,35000);assert.equal(quote({...request,departure:'2027-01-02'},[base,season]).baseTotal,15000)});
test('weekday rule and ambiguous tie',()=>{assert.equal(quote(request,[base,{...base,id:'sat',weekdays:[6],priority:1,amount:18000}]).baseTotal,33000);assert.equal(quote(request,[base,{...base,id:'tie'}]).status,'manual_review')});
test('invalid periods and rates fail closed',()=>{assert.equal(quote({...request,arrival:'2027-02-30'},[base]).status,'invalid');assert.equal(quote(request,[{...base,amount:1.5}]).status,'invalid')});
