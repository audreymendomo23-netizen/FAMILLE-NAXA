import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {applyExchange,localPriceSummary} from '../exchange.mjs';
test('reviewed price sources isolated and future excluded; median is indicative',()=>{
 const record=(id,price,date,status='reviewed_local',farmId='f')=>({id,farmId,status,domain:'prices',fields:{f0:'Maïs',f1:price,f2:'M',f3:date,f4:id}});
 const s={...initial(),farms:[{id:'f'},{id:'g'}],launchDossiers:[record('a',500,'2026-12-01'),record('b',701,'2026-12-02'),record('c',999,'2026-12-10'),record('d',999,'2026-12-02','draft_local'),record('e',999,'2026-12-02','reviewed_local','g')]};
 const p=localPriceSummary(s,'f','2026-12-09')[0];assert.equal(p.count,2);assert.equal(p.medianXaf,'600');assert.equal(p.verified,false);assert.equal(localPriceSummary(s,'x','2026-12-09').length,0);
});
test('lab promotion only draft from measured closed trial, scoped and no production effect',()=>{
 const s={...initial(),farms:[{id:'f'},{id:'g'}],cycles:[{id:'c',farmId:'f',status:'active',start:'2026-12-01'}],experiments:[{id:'e',farmId:'f',status:'closed',closureMode:'declared_measurements',closedDate:'2026-12-02'}],fieldTrials:['control','control','variant','variant'].map((arm,i)=>({id:String(i),farmId:'f',experimentId:'e',arm}))};
 const cmd={id:'x',farmId:'f',entityId:'x',kind:'exchange.labProposal',expectedVersion:0,payload:{date:'2026-12-03',reference:'R',experimentId:'e',cycleId:'c',note:'Examiner',confirm:true}};
 assert.equal(applyExchange({...s,fieldTrials:s.fieldTrials.slice(0,2)},cmd).ok,false);
 assert.equal(applyExchange(s,{...cmd,farmId:'g'}).ok,false);
 const r=applyExchange(s,cmd);assert.equal(r.ok,true,r.reason);assert.equal(r.state.labProposals[0].productionEffect,false);assert.equal(r.state.labProposals[0].scientificValidation,false);assert.deepEqual(r.state.cycles,s.cycles);assert.deepEqual(r.state.events,s.events);assert.equal(applyExchange(r.state,cmd).duplicate,true);
});
