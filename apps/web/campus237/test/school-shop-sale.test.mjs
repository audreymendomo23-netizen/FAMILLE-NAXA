import test from 'node:test';import assert from 'node:assert/strict';import {schoolShopSale} from '../src/school-shop-sale.mjs';
const eq=assert.equal;const x={"student":{"schoolId":"s","id":"st","active":true},"actor":{"schoolId":"s","id":"u","role":"shop_agent"},"order":{"schoolId":"s","id":"o","studentId":"st","lines":[{"itemId":"i","quantity":2,"expectedVersion":1}]},"catalogue":[{"schoolId":"s","id":"i","available":3,"priceXaf":500,"version":1,"status":"active"}],"payment":{"schoolId":"s","id":"p","orderId":"o","studentId":"st","status":"confirmed","currency":"XAF","amount":1000,"alreadyConsumed":false}};
test("stock and payment candidate",()=>(x=>eq(schoolShopSale(x).totalXaf,1000))(x));
test("insufficient stock",()=>(x=>eq(schoolShopSale({...x,catalogue:[{...x.catalogue[0],available:1}]}).reason,'ITEM_REVIEW'))(x));
test("pending payment",()=>(x=>eq(schoolShopSale({...x,payment:{...x.payment,status:'pending'}}).reason,'PAYMENT_REQUIRED'))(x));
