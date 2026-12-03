import test from 'node:test';import assert from 'node:assert/strict';import{requireRows,kycProjection,activeSelection}from './register-state.mjs';
test('unavailable is not empty',()=>{assert.deepEqual(requireRows([]),[]);for(const x of [null,undefined,{},false])assert.throws(()=>requireRows(x));});
test('KYC rejects malformed document collections before rendering',()=>{assert.deepEqual(kycProjection([],[]),{policies:[],cases:[]});assert.throws(()=>kycProjection([{id:'a',required_docs:null}],[]));assert.throws(()=>kycProjection([],[{id:'a',missing_docs:[],unchecked_docs:null}]));});
test('staff scope only contains currently active unique applications',()=>{assert.deepEqual(activeSelection([{id:'a',status:'active'},{id:'b',status:'planned'}],['a','a','b','c']),['a']);});

import {plannedStaffSelection} from './register-state.mjs';
test('planned staff assignment does not change active-only business scope',()=>{const apps=[{id:'a',status:'active'},{id:'p',status:'planned'},{id:'s',status:'paused'},{id:'r',status:'retired'}];assert.deepEqual(plannedStaffSelection(apps,['p','a','s','r','p','unknown']),['p','a']);assert.deepEqual(activeSelection(apps,['p','a','s','r']),['a']);});
