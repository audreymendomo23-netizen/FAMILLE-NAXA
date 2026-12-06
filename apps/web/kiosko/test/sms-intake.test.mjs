import test from 'node:test';
import assert from 'node:assert/strict';
import { classifySmsIntake as classify } from '../src/sms-intake.mjs';
const allowed=['SYNTHETIC_OPERATOR'];
test('exact explicit sender allowlist, no provider assumptions',()=>{assert.equal(classify('SYNTHETIC_OPERATOR','Transaction exemple',allowed),'manual_review');assert.equal(classify('synthetic_operator','Transaction exemple',allowed),'rejected_sender');assert.equal(classify('SYNTHETIC_OPERATOR','Transaction exemple',[]),'rejected_sender')});
test('sensitive patterns fail closed and no raw text returned',()=>{for(const message of ['Votre PIN 1234','OTP exemple','Code de vérification 1234','One-time password example','Mot de passe exemple','Security code example'])assert.equal(classify(allowed[0],message,allowed),'rejected_sensitive')});
test('invalid payload',()=>{assert.equal(classify(allowed[0],null,allowed),'rejected');assert.equal(classify(allowed[0],'x'.repeat(8001),allowed),'rejected')});
