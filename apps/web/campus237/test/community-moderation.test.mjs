import test from 'node:test';import assert from 'node:assert/strict';import {communityModeration} from '../src/community-moderation.mjs';
const eq=assert.equal;
const q={"post":{"id":"p","schoolId":"s","groupId":"g","authorId":"parent","version":1,"state":"pending_review"},"actor":{"id":"mod","schoolId":"s","groupIds":["g"],"role":"moderator"},"event":{"id":"e","expectedVersion":1,"at":100,"action":"approve","reviewRef":"review","reasonRef":"reason","safeContentVerified":true}};
test("human moderator can prepare approved content",()=>eq(communityModeration(q).to,'published'));
test("AI or non moderator cannot approve",()=>eq(communityModeration({...q,actor:{...q.actor,role:'ai'}}).reason,'HUMAN_REVIEW_REQUIRED'));
test("unreviewed safety and wrong group rejected",()=>{eq(communityModeration({...q,event:{...q.event,safeContentVerified:false}}).reason,'CONTENT_REVIEW_REQUIRED');eq(communityModeration({...q,actor:{...q.actor,groupIds:['other']}}).reason,'INVALID_SCOPE')});
test("parent submission never publishes directly",()=>{const x=communityModeration({...q,post:{...q.post,state:'draft'},actor:{...q.actor,id:'parent',role:'parent'},event:{...q.event,action:'submit',contentRef:'doc'}});eq(x.to,'pending_review')});
