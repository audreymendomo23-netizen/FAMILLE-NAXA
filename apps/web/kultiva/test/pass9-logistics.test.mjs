import test from 'node:test';import assert from 'node:assert/strict';import {applyLaunch,financePeriod} from '../launch.mjs';import {applySupply} from '../supply.mjs';
const base=()=>({schema:1,farms:[{id:'f'}],outbox:[],orders:[{id:'o',farmId:'f',lotId:'l',state:'reserved',quantityG:1000}],launchDossiers:[]});
const c=(kind,id,entityId,payload,expectedVersion=0)=>({kind,id,entityId,payload,expectedVersion,farmId:'f'});
const step=(fn,s,x)=>{const r=fn(s,x);assert.equal(r.ok,true,r.reason);return r.state};
test('transport requires reviewed dossier, recall and delivery checks',()=>{let s=base();s.launchDossiers=[{id:'t',farmId:'f',domain:'transport',status:'reviewed_local',version:1,fields:{f0:'o',f2:'2026-12-01',f3:1000}}];const q=c('launch.transportStep','e','t',{domain:'transport',to:'dispatched',date:'2026-12-02',reference:'R',confirm:true},1);s=step(applyLaunch,s,q);assert.equal(s.launchDossiers[0].transportStatus,'dispatched');assert.equal(applyLaunch(s,q).duplicate,true);const receive=c('launch.transportStep','r','t',{...q.payload,to:'received',date:'2026-12-03'},2);assert.equal(applyLaunch(s,receive).ok,false);s.orders[0].state='delivered';s=step(applyLaunch,s,receive);assert.equal(s.launchDossiers[0].transportStatus,'received')});
test('period finance separates declarations and locked entries',()=>{const s=base();s.launchDossiers=[{farmId:'f',domain:'journal',status:'reviewed_local',decision:'locked_declaration',fields:{f0:'2026-12-01',f1:'income',f2:1000}},{farmId:'f',domain:'journal',status:'draft_local',fields:{f0:'2026-12-02',f1:'expense',f2:300}},{farmId:'g',domain:'journal',status:'draft_local',fields:{f0:'2026-12-02',f1:'expense',f2:999}}];const r=financePeriod(s,'f','2026-12-01','2026-12-31');assert.equal(r.balanceDeclared,'700');assert.equal(r.locked.income,'1000');assert.equal(r.locked.expense,'0');assert.equal(r.posted,false)});
test('released batch can be held again with audit',()=>{let s=base();s.batches=[{id:'b',farmId:'f',version:1,quality:'released_declared',date:'2026-12-01'}];const q=c('batch.hold','e','b',{date:'2026-12-02',reference:'Control'},1);s=step(applySupply,s,q);assert.equal(s.batches[0].quality,'held');assert.equal(applySupply(s,q).duplicate,true)});

test('LOG-01 LOG-02 transport capacity uses remaining quantity and refuses receipt after recall',()=>{
 let s=base();s.orders[0]={...s.orders[0],state:'partial',deliveredG:400};const create=c('launch.create','create','t',{domain:'transport',fields:{f0:'o',f1:'T',f2:'2026-12-01',f3:600,f4:'T'}});
 assert.equal(applyLaunch(s,{...create,payload:{...create.payload,fields:{...create.payload.fields,f3:599}}}).ok,false);
 s=step(applyLaunch,s,create);s=step(applyLaunch,s,c('launch.transition','review','t',{domain:'transport',to:'reviewed_local',reference:'REV'},1));
 const go=c('launch.transportStep','go','t',{domain:'transport',to:'dispatched',date:'2026-12-02',reference:'GO',confirm:true},2);
 assert.equal(applyLaunch({...s,orders:[{...s.orders[0],deliveredG:399}]},go).ok,false);
 s=step(applyLaunch,s,go);s={...s,orders:[{...s.orders[0],state:'delivered',deliveredG:1000}],launchDossiers:[...s.launchDossiers,{id:'hold',farmId:'f',domain:'recall',status:'reviewed_local',fields:{f0:'l'}}]};
 const recv=c('launch.transportStep','recv','t',{...go.payload,to:'received',reference:'REC'},3);assert.equal(applyLaunch(s,recv).ok,false);assert.equal(s.launchDossiers[0].transportStatus,'dispatched');
});
test('LOG-03 warehouse declarations cannot be reviewed after a recall and never change stock',()=>{
 let s={...base(),events:[{id:'l',farmId:'f',type:'harvest',unit:'g',quantity:1000}]};const wh=c('launch.create','wh','wh',{domain:'warehouse',fields:{f0:'l',f1:'E',f2:'2026-12-01',f3:1000,f4:40,f5:'W'}});
 s=step(applyLaunch,s,wh);const recall={id:'hold',farmId:'f',domain:'recall',status:'reviewed_local',fields:{f0:'l'}};
 s={...s,launchDossiers:[...s.launchDossiers,recall]};const review=c('launch.transition','review','wh',{domain:'warehouse',to:'reviewed_local',reference:'R'},1);assert.equal(applyLaunch(s,review).ok,false);assert.equal(applyLaunch(s,{...wh,id:'wh2',entityId:'wh2'}).ok,false);assert.equal(s.events[0].quantity,1000);
});

test('LOG-02 versioned transport reassignment retains previous carrier and rejects stale or dispatched change',()=>{
 let s=base();const create=c('launch.create','new','t',{domain:'transport',fields:{f0:'o',f1:'T',f2:'2026-12-01',f3:1000,f4:'R'}});
 s=step(applyLaunch,s,create);s=step(applyLaunch,s,c('launch.transition','review','t',{domain:'transport',to:'reviewed_local',reference:'R'},1));
 const change=c('launch.transportReassign','change','t',{domain:'transport',carrier:'T2',capacityG:1200,date:'2026-12-02',plannedDate:'2026-12-03',reference:'REASSIGN',confirm:true},2);
 for(const patch of [{capacityG:999},{confirm:false},{plannedDate:'2026-12-01'}])assert.equal(applyLaunch(s,{...change,payload:{...change.payload,...patch}}).ok,false);
 const orders=JSON.stringify(s.orders);s=step(applyLaunch,s,change);assert.equal(s.launchDossiers[0].fields.f1,'T2');assert.equal(s.launchDossiers[0].reassignments[0].previous.carrier,'T');assert.equal(JSON.stringify(s.orders),orders);assert.equal(applyLaunch(s,change).duplicate,true);assert.equal(applyLaunch(s,{...change,id:'stale'}).ok,false);
 s=step(applyLaunch,s,c('launch.transportStep','go','t',{domain:'transport',to:'dispatched',date:'2026-12-03',reference:'GO',confirm:true},3));assert.equal(applyLaunch(s,{...change,id:'late',expectedVersion:4}).ok,false);
});
