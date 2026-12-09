// Registry acceptance gate, not a substitute for actual functional tests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const m=JSON.parse(readFileSync(new URL('../../../../docs/apps/kiosko/RECETTES_FONCTIONNELLES.json',import.meta.url),'utf8'));
const expected=[...Array.from({length:45},(_,i)=>'RF-'+String(i+1).padStart(2,'0')),...Array.from({length:18},(_,i)=>'REUSE-'+String(i+1).padStart(2,'0'))];
assert.deepEqual(m.criteria.map(x=>x.id).sort(),expected.sort());
assert.equal(m.modules.length,18);const modules=new Set(m.modules.map(x=>x.id));assert.equal(modules.size,18);
const sms=new Set(['RF-01','RF-02','RF-03','RF-04','RF-05','RF-06','RF-37','REUSE-04']);
for(const c of m.criteria){assert.ok(modules.has(c.module));assert.ok(['L','P','N','S','R'].includes(c.status));assert.ok(typeof c.evidence==='string'&&c.evidence.trim());assert.equal(c.status==='S',sms.has(c.id));}
const open=m.criteria.filter(c=>!['L','S'].includes(c.status));
console.log('Registry: '+m.criteria.length+' explicit criteria; '+sms.size+' SMS suspended; '+m.criteria.filter(c=>c.status==='L').length+' locally evidenced; '+open.length+' open.');
for(const c of open)console.log('NOT CLOSED '+c.id+' ['+c.status+'] '+c.criterion+' — '+c.evidence);
if(open.length){console.error('FUNCTIONAL CLOSURE BLOCKED: registry has open active criteria. This is not a failed execution of unavailable functions.');process.exitCode=1;}
else console.log('Registry local criteria closed; hosted and physical-device qualification still separate.');
