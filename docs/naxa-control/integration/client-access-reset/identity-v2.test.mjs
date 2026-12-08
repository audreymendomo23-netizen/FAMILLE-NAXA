import test from 'node:test';
import assert from 'node:assert/strict';
import {initialLogin,canonicalPersonalLogin,generateActivationCode,validActivationCode,validateSetup,validPersonalPasswordV2,v2Prefixes} from './identity-v2.mjs';
test('initial identifiers retain full surname and use numeric collision suffix',()=>{
 assert.equal(initialLogin('loyable','Méndomo'),'LY-MENDOMO');
 assert.equal(initialLogin('loyable','Mendomo',2),'LY-MENDOMO2');
 assert.equal(initialLogin('naxa-control','Mendomo'),'MN-MENDOMO');
 assert.equal(Object.keys(v2Prefixes).length,15);
 assert.equal(canonicalPersonalLogin('loyable','ly-maya2'),'LY-MAYA2');
 assert.equal(canonicalPersonalLogin('loyable','BK-MAYA2'),null);
});
test('six digits, including leading zeros; rejection sampling',()=>{
 let n=0;const random={getRandomValues(a){a[0]=n++===0?4294967295:42;return a;}};
 assert.equal(generateActivationCode(random),'000042');
 assert.equal(validActivationCode('000042'),true);assert.equal(validActivationCode(42),false);
 assert.equal(validActivationCode('1234567'),false);
});
test('setup accepts only identifier, new password and confirmation; no composition constraints',()=>{
 const fields={identifier:'ly-maya',password:'motdepasse',confirmation:'motdepasse'};
 assert.deepEqual(validateSetup('loyable',fields),{ok:true,identifier:'LY-MAYA'});
 assert.equal(validPersonalPasswordV2('98765432'),true);
 assert.equal(validPersonalPasswordV2('abcdefg'),false);
 assert.equal(validateSetup('loyable',{...fields,confirmation:'otherpass'}).error,'PASSWORD_MISMATCH');
 assert.equal(validateSetup('loyable',{...fields,old_password:'000042'}).error,'INVALID_SETUP_FIELDS');
 assert.equal(validateSetup('loyable',{...fields,code:'000042'}).error,'INVALID_SETUP_FIELDS');
 assert.equal(validateSetup('loyable',{...fields,user_id:'forged'}).error,'INVALID_SETUP_FIELDS');
});

test('all 15 portfolio applications have unique V2 prefixes and reject foreign identifiers',()=>{
 const expected={'naxa-services':'NS',naxa:'NX','naxa-security':'NSEC','naxa-hotel':'NH',grillad:'GR',loyable:'LY',bootik:'BK',zipple:'ZP',cotiz:'CT',kiosko:'KS',widemeet:'WM',jobly:'JB',campus237:'CP','naxa-control':'MN',naxa360:'N360'};
 assert.deepEqual(v2Prefixes,expected);
 assert.equal(new Set(Object.values(v2Prefixes)).size,15);
 for(const [app,prefix] of Object.entries(expected)){
  const login=prefix+'-MENDOMO2';
  assert.equal(initialLogin(app,'Méndomo',2),login);
  assert.equal(canonicalPersonalLogin(app,login.toLowerCase()),login);
  assert.equal(validateSetup(app,{identifier:login,password:'motdepasse',confirmation:'motdepasse'}).ok,true);
  for(const other of Object.keys(expected))if(other!==app)assert.equal(canonicalPersonalLogin(other,login),null);
 }
 assert.equal(initialLogin('naxa360','Méndomo'),'N360-MENDOMO');
 assert.throws(()=>initialLogin('unknown','Mendomo'));
});
