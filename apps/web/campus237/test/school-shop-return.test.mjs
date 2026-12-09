import test from 'node:test';import assert from 'node:assert/strict';import {shopReturn} from '../src/school-shop-return.mjs';
const eq=assert.equal;const x={"sale":{"schoolId":"s","id":"s1","studentId":"st","status":"confirmed","lines":[{"itemId":"i","quantity":2,"unitPriceXaf":500}]},"actor":{"schoolId":"s","id":"u","role":"shop_manager"},"request":{"id":"r","saleId":"s1","studentId":"st","reasonRef":"reason","physicalReturnVerified":true,"lines":[{"itemId":"i","quantity":1,"condition":"resellable"}]},"previous":[]};
test("return computes candidate credit",()=>(x=>eq(shopReturn(x).creditCandidateXaf,500))(x));
test("over return denied",()=>(x=>eq(shopReturn({...x,request:{...x.request,lines:[{...x.request.lines[0],quantity:3}]}}).reason,'RETURN_QUANTITY_OR_CONDITION'))(x));
test("cumulative return denied",()=>(x=>eq(shopReturn({...x,previous:[{id:'old',saleId:'s1',schoolId:'s',status:'confirmed',lines:[{itemId:'i',quantity:2}]}]}).reason,'RETURN_QUANTITY_OR_CONDITION'))(x));
