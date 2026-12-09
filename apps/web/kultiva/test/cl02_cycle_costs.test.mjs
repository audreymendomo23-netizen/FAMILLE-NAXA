import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {cycleCostSummary,costSources} from '../cycle-costs.mjs';
test('manual indirect expense allocation bounded, scoped, reversible; coach link replay',()=>{
 let s=initial();const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};
 const cmd=(kind,id,entityId,payload,version=0,farmId='f')=>({kind,id,entityId,farmId,expectedVersion:version,payload});
 add(cmd('farm.create','f','f',{name:'F',structure:'individual'}));
 add(cmd('plot.create','p','p',{name:'P',areaM2:10}));add(cmd('cycle.create','c','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));
 add(cmd('event.record','ex','ex',{cycleId:'c',type:'expense',date:'2026-12-02',note:'Direct',quantity:200,unit:'XAF'}));
 add(cmd('ledger.post','l','l',{date:'2026-12-02',reference:'L',debit:'OVERHEAD',credit:'PAYABLE',amountXaf:100}));
 const cost=cmd('costallocation.assign','a','a',{entryId:'l',cycleId:'c',date:'2026-12-02',reference:'A',amountXaf:60,confirmDistinct:true});
 assert.equal(reduceLocal(s,{...cost,payload:{...cost.payload,confirmDistinct:false}}).ok,false);add(cost);
 assert.equal(costSources(s,'f')[0].remainingXaf,'40');assert.equal(cycleCostSummary(s,'f','c').indicativeDifferenceXaf,'-260');
 assert.equal(reduceLocal(s,cmd('costallocation.assign','b','b',{...cost.payload,amountXaf:41,reference:'B'})).ok,false);
 add(cmd('ledger.reverse','r','r',{originalId:'l',date:'2026-12-03',reference:'R'}));assert.equal(cycleCostSummary(s,'f','c').excludedAllocations,1);assert.equal(cycleCostSummary(s,'f','c').indicativeDifferenceXaf,'-200');
 add(cmd('coach.create','k','k',{goal:'Projet',region:'Centre',budgetXaf:100,land:'owned',track:'Maïs'},0,'personal'));
 const link=cmd('learningflow.coachLink','link','link',{projectId:'k',cycleId:'c',date:'2026-12-04',reference:'K'});
 assert.equal(reduceLocal(s,link).ok,false);
 for(let i=1;i<=7;i++)add(cmd('coach.advance','k'+i,'k',{reference:'R',confirm:true,landChecked:true},i,'personal'));
 add(link);assert.equal(s.coachLinks[0].cycleId,'c');assert.equal(verifyLocalSnapshot(s),true);
});
