import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const data=JSON.parse(readFileSync(new URL('../GLOBAL_CLOSURE_REGISTER.json',import.meta.url),'utf8'));
const gates=['business','server','web','android','hosted','external'];
assert.match(data.revision,/^[a-f0-9]{40}$/);
assert.equal(data.modules.length,35);assert.deepEqual(data.modules.map(x=>x.id),Array.from({length:35},(_,i)=>'NS-'+String(i+1).padStart(2,'0')));
assert.deepEqual([1,2,3,4].map(b=>data.modules.filter(x=>x.bulk===b).length),[8,5,9,13]);
for(const m of data.modules){assert.ok(m.name&&m.existing&&m.exit&&m.dependencies);assert.deepEqual(Object.keys(m.gates).sort(),[...gates].sort());assert.ok(gates.every(k=>typeof m.gates[k]==='boolean'));assert.ok(['open','closed'].includes(m.status));assert.ok(Array.isArray(m.evidence));if(m.status==='closed')assert.ok(gates.every(k=>m.gates[k]),m.id+' gate missing');for(const gate of gates.filter(k=>m.gates[k]))assert.ok(m.evidence.some(e=>e.gate===gate&&e.revision===data.revision&&typeof e.reference==='string'&&e.reference.trim()&&e.result==='PASS'),m.id+' current revision evidence missing '+gate);}
const open=data.modules.filter(m=>m.status!=='closed');console.log('Closure register: '+(35-open.length)+'/35 declared closed; '+open.length+' open. Structure only, not independent verification.');if(process.argv.includes('--release')&&open.length){console.error('Release blocked: '+open.map(m=>m.id).join(', '));process.exitCode=1;}
