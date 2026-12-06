import test from 'node:test';import assert from 'node:assert/strict';import {firstUseInput,centralIdentifier} from './first-use-input.mjs';
const fields={phone:'gr-1234567890abcdef1234',password:'fixture-old-password',new_password:'Naxa2027',confirm:'Naxa2027'};
const form=x=>({get:k=>x[k]??null});
test('first-use request contains exact alias and distinct confirmed password only',()=>{assert.deepEqual(firstUseInput(form({...fields,unexpected:'secret'})),{action:'first_use',phone:fields.phone,password:fields.password,new_password:fields.new_password})});
test('reject invalid alias, mismatch, reuse, weak or excessive byte length',()=>{for(const change of [{phone:'+237600000000'},{confirm:'mismatch'},{new_password:fields.password,confirm:fields.password},{new_password:'short',confirm:'short'},{new_password:'é'.repeat(37),confirm:'é'.repeat(37)}])assert.equal(firstUseInput(form({...fields,...change})),null)});

test('eight characters with each mandatory class',()=>{for(const v of ['Naxa202','naxa2027','NAXA2027','NaxaTest'])assert.equal(firstUseInput(form({...fields,new_password:v,confirm:v})),null,v);assert.ok(firstUseInput(form(fields)))});

test('readable identifier is opt-in and legacy remains canonical',()=>{assert.equal(centralIdentifier(' GR-MENDOMO-2 '),null);assert.equal(centralIdentifier(' GR-MENDOMO-2 ',true),'GR-MENDOMO-2');assert.equal(centralIdentifier(fields.phone.toUpperCase(),true),fields.phone);assert.equal(firstUseInput(form({...fields,phone:'GR-MENDOMO-2'})),null);assert.equal(firstUseInput(form({...fields,phone:' gr-mendomo-2 '}),true).phone,'GR-MENDOMO-2')});
test('reject malformed or cross-app readable identifiers',()=>{for(const v of ['NS-MENDOMO','GR-A','GR-MENDOMO-01','GR-MENDOMO-1','GR-MÉNDO','GR-'+'A'.repeat(41),'GR-MENDOMO-1000000','+237600000000'])assert.equal(centralIdentifier(v,true),null,v);assert.equal(centralIdentifier('GR-NOM-COMPOSE-999999',true),'GR-NOM-COMPOSE-999999')});
