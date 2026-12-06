import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {prefixes,loginBase,loginCandidate,canonicalLogin,generateTemporaryPassword,validPersonalPassword} from './identity-standard.mjs';
test('13 distinct solution prefixes, accents, compound names and homonyms',()=>{
 assert.equal(Object.keys(prefixes).length,13);assert.equal(new Set(Object.values(prefixes)).size,13);
 assert.equal(loginBase('naxa-services','Mendomo'),'NS-MENDOMO');
 assert.equal(loginBase('grillad','Ékoumé'),'GR-EKOUME');
 assert.equal(loginBase('loyable',"N’Gono Mbarga"),'LY-N-GONO-MBARGA');
 assert.equal(loginCandidate('naxa-services','Mendomo',2),'NS-MENDOMO-2');
 assert.equal(canonicalLogin(' ns-mendomo-2 '),'NS-MENDOMO-2');
 for(const name of ['123','汉字','M','-test','Foo/Bar'])assert.throws(()=>loginBase('grillad',name));
 assert.throws(()=>loginCandidate('naxa-services','Mendomo',0));
});
test('random temporary passwords match the unambiguous format',()=>{
 const generated=new Set();
 for(let i=0;i<256;i++){const v=generateTemporaryPassword(webcrypto);assert.match(v,/^[A-HJ-NP-Za-hj-km-np-z2-9]{4}(?:-[A-HJ-NP-Za-hj-km-np-z2-9]{4}){3}$/);assert.match(v,/[A-Z]/);assert.match(v,/[a-z]/);assert.match(v,/[2-9]/);generated.add(v)}
 assert.equal(generated.size,256);
 assert.throws(()=>generateTemporaryPassword(null));
});
test('personal passphrases are bounded by characters and bcrypt byte limit; reuse rejected',()=>{
 assert.ok(validPersonalPassword('Une phrase personnelle 7', 'Other-Password-123'));
 assert.ok(validPersonalPassword('Naxa2027','Other'));
 for(const v of ['Naxa202','naxa2027','NAXA2027','NaxaTest'])assert.equal(validPersonalPassword(v,'Other'),false,v);
 assert.equal(validPersonalPassword('short','Other'),false);
 assert.equal(validPersonalPassword('é'.repeat(37),'Other'),false);
 assert.equal(validPersonalPassword('A'.repeat(65),'Other'),false);
 assert.equal(validPersonalPassword('Same-Password-123','Same-Password-123'),false);
});
