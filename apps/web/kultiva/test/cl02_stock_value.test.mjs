import test from 'node:test';import assert from 'node:assert/strict';import {stockValue} from '../stock-value.mjs';
test('direct receipt cost conserved and unknown inventory never valued at zero',()=>{
 const s={inputs:[{id:'i',farmId:'f',quantity:3}],inputLots:[{id:'l',farmId:'f',inputId:'i',initial:3,remaining:2},{id:'u',farmId:'f',inputId:'i',initial:1,remaining:1}],procurementReceipts:[{id:'r',farmId:'f',inputId:'i',lotId:'l',quantityG:3,amountXaf:100,reference:'R'}]};
 const v=stockValue(s,'f');assert.equal(v.remainingXaf,'67');assert.equal(v.lots[0].consumedXaf,'33');assert.equal(v.unknownLots,1);assert.equal(v.untrackedItems,0);assert.equal(stockValue(s,'g').remainingXaf,'0');
 assert.equal(stockValue({...s,inputLots:[{...s.inputLots[0],initial:4}]},'f').invalidLots,1);
});
