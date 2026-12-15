import test from 'node:test';import assert from 'node:assert/strict';import{validResume,getResume,saveResume,clearResume}from './connect-resume.mjs';
const id='12345678-1234-1234-1234-123456789abc',other='12345678-1234-1234-1234-123456789abd';test('same tab resume keeps only minimal fields and prevents duplicate command',()=>{const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};saveResume('qr',{state:'pending',order:id,lines:[{item:other,qty:2}],qr:'secret'},s);assert.equal(getResume('qr',s).order,id);assert.ok(!m.get('qr').includes('secret'));assert.throws(()=>saveResume('qr',{state:'confirmed',order:other},s));saveResume('qr',{state:'confirmed',order:id},s);assert.equal(getResume('qr',s).lines,undefined);assert.throws(()=>clearResume('qr',other,s));clearResume('qr',id,s);assert.equal(getResume('qr',s),null);assert.throws(()=>validResume({state:'pending',order:id,lines:[{item:other,qty:0}]}))});

test('configured variant survives durable-format serialization without QR or foreign fields',()=>{const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};const line={item:other,qty:2,variant_revision:3,attributes:{type:'Tilapia',cuisson:'Braisé'}};saveResume('qr',{state:'pending',order:id,lines:[{...line,qr:'secret',price:1}]},s);assert.deepEqual(getResume('qr',s).lines,[line]);assert.throws(()=>validResume({state:'pending',order:id,lines:[{...line,variant_revision:0}]}));assert.throws(()=>validResume({state:'pending',order:id,lines:[{...line,attributes:{price:'1'}}]}))});

test('explicit garnish composition survives resume with exact revision and quote',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const main='12345678-1234-1234-1234-123456789abe';
 const lines=[{item:main,qty:1,quoted_price:3500,garnish_revision:2,garnish_sides:[other]},{item:other,qty:2,quoted_price:500}];
 saveResume('qr',{state:'pending',order:id,lines},storage);
 assert.deepEqual(getResume('qr',storage).lines,lines);
 assert.throws(()=>validResume({state:'pending',order:id,lines:[{...lines[0],garnish_revision:0},lines[1]]}));
 assert.throws(()=>validResume({state:'pending',order:id,lines:[{...lines[0],garnish_sides:[other,other]},lines[1]]}));
 assert.throws(()=>validResume({state:'pending',order:id,lines:[lines[0],{...lines[1],quoted_price:0}]}));
});

test('group allocation persists exact quantities and strips foreign fields',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const main='12345678-1234-1234-1234-123456789abe';
 const lines=[{item:main,qty:2,quoted_price:3500,garnish_revision:2,garnish_groups:[{qty:1,sides:[{item:other,qty:1}]},{qty:1,sides:[{item:other,qty:2}]}]},{item:other,qty:3,quoted_price:500}];
 saveResume('qr',{state:'pending',order:id,lines:[{...lines[0],garnish_groups:lines[0].garnish_groups.map(g=>({...g,extra:'discard'}))},lines[1]]},storage);
 assert.deepEqual(getResume('qr',storage).lines,lines);
 assert.throws(()=>validResume({state:'pending',order:id,lines:[{...lines[0],qty:1},lines[1]]}));
 assert.throws(()=>validResume({state:'pending',order:id,lines:[{...lines[0],garnish_sides:[other]},lines[1]]}));
});
