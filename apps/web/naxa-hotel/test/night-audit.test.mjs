import test from 'node:test';import assert from 'node:assert/strict';import {nightAudit} from '../src/night-audit.mjs';
const eq=assert.equal;
const n={"session":{"id":"a","siteId":"h","organizationId":"o","businessDate":"2026-12-09","state":"open","version":1},"actor":{"id":"m","siteId":"h","organizationId":"o","role":"night_reception"},"expectedCash":10000,"countedCash":10000,"openExceptions":[],"expectedVersion":1,"at":100};
test("balanced night audit prepares closure",()=>eq(nightAudit(n).status,'ready_for_server_transaction'));
test("cash difference requires review",()=>{const x=nightAudit({...n,countedCash:9000});eq(x.status,'review_required');eq(x.difference,-1000)});
test("unresolved exceptions block closure",()=>eq(nightAudit({...n,openExceptions:['pending']}).status,'review_required'));
test("wrong site and stale version rejected",()=>{eq(nightAudit({...n,actor:{...n.actor,siteId:'x'}}).reason,'SCOPE_OR_VERSION');eq(nightAudit({...n,expectedVersion:0}).reason,'SCOPE_OR_VERSION')});
