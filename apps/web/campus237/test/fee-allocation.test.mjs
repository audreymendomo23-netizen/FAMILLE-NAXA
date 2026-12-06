import test from 'node:test';import assert from 'node:assert/strict';import {allocateSchoolPayment as allocate} from '../src/fee-allocation.mjs';
const items=[{id:'tuition',outstanding:5000},{id:'registration',outstanding:2000}];
test('partial payment follows explicit school priority',()=>assert.deepEqual(allocate(3000,items,['registration','tuition']),{allocations:[{id:'registration',amount:2000},{id:'tuition',amount:1000}],unallocated:0}));
test('overpayment retained as unallocated, not automatic refund',()=>assert.deepEqual(allocate(8000,items,['registration','tuition']),{allocations:[{id:'registration',amount:2000},{id:'tuition',amount:5000}],unallocated:1000}));
test('reject ambiguous priority and invalid FCFA',()=>{assert.throws(()=>allocate(3000,items,['tuition']));assert.throws(()=>allocate(3000,items,['tuition','tuition']));assert.throws(()=>allocate(2.5,items,['registration','tuition']))});
