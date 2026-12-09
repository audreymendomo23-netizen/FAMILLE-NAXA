import test from 'node:test';import assert from 'node:assert/strict';import {hotelCycleCore,prepareHotelCycle} from '../src/licence-cycle.mjs';
const eq=assert.equal;const x={"contract":{"organizationId":"o","id":"ct","siteIds":["s"],"status":"active"},"cycle":{"id":"cy","contractId":"ct","period":"monthly","start":100,"end":200,"snapshotAt":100,"inventoryComplete":true,"complete":true},"rooms":[{"organizationId":"o","siteId":"s","id":"r","asOf":100,"state":"temporary_out_of_service","managed":true},{"organizationId":"o","siteId":"s","id":"a","asOf":100,"state":"archived","managed":true}],"points":[{"organizationId":"o","siteId":"s","id":"p","asOf":100,"active":true,"sourceApp":"hotel","menu":false,"orders":false,"cashRegister":false}],"actor":{"organizationId":"o","id":"u","role":"billing_admin"}};
const hp=x=>x.hotelCount>1||x.rooms>=50?{status:'negotiated_quote_required',monthly:null}:{status:'public_quote',monthly:x.rooms*1500};
test("temporary unavailable included, archived excluded",()=>(x=>eq(hotelCycleCore(x,hp).rooms,1))(x));
test("minibar not restaurant",()=>(x=>eq(hotelCycleCore(x,hp).restaurant,false))(x));
test("group requires accepted quote",()=>(x=>eq(hotelCycleCore({...x,contract:{...x.contract,siteIds:['s','s2']}},hp).reason,'NEGOTIATED_QUOTE_REQUIRED'))(x));
test("snapshot must be opening",()=>(x=>eq(hotelCycleCore({...x,cycle:{...x.cycle,snapshotAt:101}},hp).reason,'INVALID_CYCLE'))(x));
test('real hotel tariff',()=>assert.equal(prepareHotelCycle(x).amountXaf,1500));
