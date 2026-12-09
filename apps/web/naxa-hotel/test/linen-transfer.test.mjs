import test from 'node:test';import assert from 'node:assert/strict';
import {linenTransfer} from '../src/linen-transfer.mjs';
const eq=assert.equal;
const l={"stock":{"organizationId":"o","siteId":"h","id":"linen","version":1,"counts":{"clean":8,"dirty":2,"laundry":0,"lost":0,"worn":0}},"actor":{"organizationId":"o","siteId":"h","id":"a","role":"housekeeping"},"event":{"id":"e","expectedVersion":1,"quantity":2,"from":"dirty","to":"laundry"},"seenIds":[]};
test("linen movement conserves quantity",()=>{const x=linenTransfer(l);eq(x.counts.dirty,0);eq(x.counts.laundry,2);eq(l.stock.counts.dirty,2)});
test("insufficient linen and invalid state denied",()=>{eq(linenTransfer({...l,event:{...l.event,quantity:3}}).reason,'INSUFFICIENT_LINEN');eq(linenTransfer({...l,event:{...l.event,to:'clean'}}).reason,'INVALID_TRANSITION')});
test("loss requires supervisor and reason",()=>{eq(linenTransfer({...l,event:{...l.event,to:'lost'}}).reason,'APPROVAL_REQUIRED');eq(linenTransfer({...l,actor:{...l.actor,role:'governor'},event:{...l.event,to:'lost',reason:'damage'}}).counts.lost,2)});
test("duplicate linen event denied",()=>eq(linenTransfer({...l,seenIds:['e']}).status,'rejected'));
