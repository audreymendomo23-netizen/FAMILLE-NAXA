import test from 'node:test';import assert from 'node:assert/strict';
import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {ledgerBalances} from '../ledger.mjs';
test('CL02 balanced journal, farm scope, duplicate, reversal, period lock and replay',()=>{
 let s=initial();const cmd=(kind,entityId,payload,farmId='f',id=entityId)=>({kind,entityId,farmId,id,expectedVersion:0,payload});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 add(cmd('farm.create','f',{name:'Ferme',structure:'individual'}));add(cmd('farm.create','g',{name:'Autre',structure:'individual'},'g'));
 const post=cmd('ledger.post','e',{date:'2026-12-01',reference:'R1',debit:'CASH',credit:'SALES',amountXaf:100});
 add(post);assert.equal(reduceLocal(s,post).duplicate,true);assert.equal(ledgerBalances(s,'g').length,0);
 assert.equal(reduceLocal(s,cmd('ledger.post','bad',{...post.payload,reference:'R2',amountXaf:1.5})).ok,false);
 assert.equal(reduceLocal(s,cmd('ledger.post','bad',{...post.payload,reference:'r1'})).ok,false);
 assert.equal(reduceLocal(s,cmd('ledger.reverse','cross',{date:'2026-12-02',reference:'X',originalId:'e'},'g')).ok,false);
 add(cmd('ledger.close','close',{date:'2026-12-01',reference:'C1'}));
 assert.equal(reduceLocal(s,cmd('ledger.post','late',{...post.payload,reference:'late'})).ok,false);
 add(cmd('ledger.reverse','rev',{date:'2026-12-02',reference:'R2',originalId:'e'}));
 assert.equal(reduceLocal(s,cmd('ledger.reverse','dup',{date:'2026-12-03',reference:'R3',originalId:'e'})).ok,false);
 assert.deepEqual(ledgerBalances(s,'f').map(x=>x.netDebitXaf),['0','0']);assert.equal(verifyLocalSnapshot(s),true);
});
