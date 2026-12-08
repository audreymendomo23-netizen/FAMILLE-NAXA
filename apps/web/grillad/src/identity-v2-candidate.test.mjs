import test from 'node:test';
import assert from 'node:assert/strict';
import {activationFields,setupFields,validGrilladV2Password,canonicalGrilladV2Identifier} from './identity-v2-candidate.mjs';
test('V2 activation preserves leading zeros and canonical GR aliases',()=>{
 assert.deepEqual(activationFields('gr-mendomo2','000042'),{identifier:'GR-MENDOMO2',code:'000042'});
 for(const code of [42,'12345','1234567','12a456','１２３４５６'])assert.equal(activationFields('GR-MENDOMO',code),null);
 for(const id of ['LY-MENDOMO','GR-A','GR-ABC--DEF','GR-0123456789abcdefabcd'])assert.equal(canonicalGrilladV2Identifier(id),null);
});
test('V2 setup allows simple passwords and accepts precisely three fields',()=>{
 const fields={identifier:'gr-mendomo2',password:'motdepasse',confirmation:'motdepasse'};
 assert.deepEqual(setupFields(fields),{ok:true,fields:{...fields,identifier:'GR-MENDOMO2'}});
 for(const extra of ['code','old_password','user_id','ticket'])assert.equal(setupFields({...fields,[extra]:'000042'}).error,'INVALID_SETUP_FIELDS');
 assert.equal(setupFields({...fields,confirmation:'different'}).error,'PASSWORD_MISMATCH');
 assert.equal(validGrilladV2Password('98765432'),true);
 assert.equal(validGrilladV2Password('        '),false);
 assert.equal(validGrilladV2Password('1234567'),false);
 assert.equal(validGrilladV2Password('a'.repeat(65)),false);
 assert.equal(validGrilladV2Password('😀'.repeat(19)),false);
});
