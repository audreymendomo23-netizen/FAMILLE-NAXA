import test from 'node:test';import assert from 'node:assert/strict';
import {schoolLicence,familyPremium} from '../src/licence-pricing.mjs';
const ids=n=>Array.from({length:n},(_,i)=>'s'+i);
test('school minimum and marginal boundaries',()=>{for(const [n,price] of [[0,15000],[500,15000],[1000,30000],[1001,30020],[2500,60000],[5000,110000],[5001,110010],[10000,160000]]){const q=schoolLicence(ids(n));assert.equal(q.monthly,price);assert.equal(q.annual,price*12)}});
test('school group counts each verified canonical identity once',()=>assert.equal(schoolLicence([...ids(1000),'s0']).activeStudents,1000));
test('family premium deduplicates children across schools',()=>{for(const [n,price] of [[1,600],[2,900],[3,1150],[4,1350],[5,1550],[6,1750],[8,2150]]){const q=familyPremium([...ids(n),'s0']);assert.equal(q.monthly,price);assert.equal(q.annual,price*7);assert.equal(q.schoolMonths,9)}});
test('invalid identities rejected',()=>{assert.throws(()=>schoolLicence(['']));assert.throws(()=>familyPremium([null]))});
