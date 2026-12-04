import test from 'node:test';import assert from 'node:assert/strict';import {firstUseInput} from './first-use-input.mjs';
const fields={phone:'gr-1234567890abcdef1234',password:'fixture-old-password',new_password:'fixture-new-password',confirm:'fixture-new-password'};
const form=x=>({get:k=>x[k]??null});
test('first-use request contains exact alias and distinct confirmed password only',()=>{assert.deepEqual(firstUseInput(form({...fields,unexpected:'secret'})),{action:'first_use',phone:fields.phone,password:fields.password,new_password:fields.new_password})});
test('reject invalid alias, mismatch, reuse, weak or excessive byte length',()=>{for(const change of [{phone:'+237600000000'},{confirm:'mismatch'},{new_password:fields.password,confirm:fields.password},{new_password:'short',confirm:'short'},{new_password:'é'.repeat(37),confirm:'é'.repeat(37)}])assert.equal(firstUseInput(form({...fields,...change})),null)});
