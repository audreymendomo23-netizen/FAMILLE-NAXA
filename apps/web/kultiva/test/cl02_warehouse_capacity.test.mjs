import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../farm.mjs';import {reduceLocal,verifyLocalSnapshot} from '../local-recovery.mjs';import {warehouseCapacity,lotLocations} from '../input-lots.mjs';
test('LOG-03 registered tracked capacity is isolated by farm and unit; transfer, resize and replay',()=>{
 let s=initial();const cmd=(kind,id,entityId,payload,expectedVersion=0,farmId='f')=>({kind,id,entityId,payload,expectedVersion,farmId});const add=c=>{const r=reduceLocal(s,c);assert.equal(r.ok,true,r.reason);s=r.state};const deny=c=>{const before=JSON.stringify(s);assert.equal(reduceLocal(s,c).ok,false);assert.equal(JSON.stringify(s),before)};
 add(cmd('farm.create','f','f',{name:'F',structure:'individual'}));add(cmd('farm.create','g','g',{name:'G',structure:'individual'},0,'g'));
 add(cmd('input.create','i','i',{name:'Semences',sku:'S',category:'seed',unit:'g'}));
 add(cmd('inputlot.receive','r','l',{inputId:'i',code:'L',supplier:'S',expiry:'2026-12-31',quantity:200,date:'2026-12-01',reference:'R'},1));
 const w=(id,name,unit,capacity,farmId='f')=>cmd('inputlot.warehouseCreate',id,id,{name,unit,capacity,date:'2026-12-02',reference:id,confirm:true},0,farmId);
 add(w('w','A','g',100));add(w('v','B','g',200));add(w('ml','A','ml',1));add(w('other','A','g',1,'g'));deny(w('dup','a','g',200));
 const move=(id,destination,quantity,version,origin=null)=>cmd('inputlot.transfer',id,'l',{inputId:'i',origin,destination,quantity,date:'2026-12-03',reference:id,confirm:true},version);
 deny(move('too','A',101,2));deny(move('unknown','C',1,2));add(move('a','a',100,2));add(move('b','B',100,3));deny(move('full','A',1,4,'B'));
 const resize=cmd('inputlot.warehouseResize','shrink','w',{capacity:99,date:'2026-12-04',reference:'shrink',confirm:true},1);deny(resize);add({...resize,id:'grow',payload:{...resize.payload,capacity:150,reference:'grow'}});assert.deepEqual(warehouseCapacity(s,s.inputWarehouses[0]),{used:'100',free:'50',verified:false});
 assert.equal(warehouseCapacity(s,s.inputWarehouses[2]).used,'0');assert.equal(warehouseCapacity(s,s.inputWarehouses[3]).used,'0');assert.equal(lotLocations(s,s.inputLots[0]).reduce((n,p)=>n+p.quantity,0),200);assert.equal(verifyLocalSnapshot(s),true);
});
