import test from 'node:test';import assert from 'node:assert/strict';import {parseSubscriptionCredit as parse} from './subscription-credit.mjs';
const at='2026-11-29T07:00:00.000Z', dest='699000001';
const m=(amount,extra='')=> 'Vous avez recu '+amount+' FCFA de Fixture (699000002) sur votre compte Mobile Money a 2026-11-29 08:00:00. Financial transaction ID: TESTREF123 '+extra;
test('whole FCFA only, no digit concatenation',()=>{for(const a of ['1000','1 000','1,000','1.000'])assert.equal(parse(m(a),'mtn_momo',dest,at)?.amount,1000);for(const a of ['1000.50','1,00','1 00','1,000.50'])assert.equal(parse(m(a),'mtn_momo',dest,at),null)});
test('OTP/PIN rejected before capture',()=>{for(const e of ['OTP 123456','PIN 1234','code de sécurité 123456'])assert.equal(parse(m('1000',e),'mtn_momo',dest,at),null)});
test('Orange credit requires the enrolled destination',()=>{const sms='Payment de 699000001 Fixture par 699000002 Fixture reussi. Informations detaillees: ID transaction: TESTREF123, Montant transaction: 1000 FCFA';assert.equal(parse(sms,'orange_money',dest,at)?.amount,1000);assert.equal(parse(sms,'orange_money','699000009',at),null)});
