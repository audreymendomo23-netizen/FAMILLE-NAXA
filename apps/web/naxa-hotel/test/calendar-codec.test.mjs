import test from 'node:test';import assert from 'node:assert/strict';import {calendarCodec} from '../src/calendar-codec.mjs';
const eq=assert.equal;const x={"mode":"export","events":[{"uid":"opaque-1","arrival":"2027-01-01","departure":"2027-01-03","sequence":1,"status":"active"}],"stamp":"20261209T100000Z"};
test("date-only roundtrip",()=>(x=>{const z=calendarCodec(x);eq(z.status,'encoded');eq(calendarCodec({mode:'import',text:z.content}).events[0].departure,'2027-01-03')})(x));
test("recurrence cannot be silently ignored",()=>(x=>eq(calendarCodec({mode:'import',text:calendarCodec(x).content.replace('END:VEVENT','RRULE:FREQ=DAILY\r\nEND:VEVENT')}).reason,'UNSUPPORTED_RECURRENCE_OR_COMPONENT'))(x));
test("export omits guest details",()=>(x=>eq(calendarCodec({...x,events:[{...x.events[0],customerName:'Private'}]}).content.includes('Private'),false))(x));
test("invalid calendar date denied",()=>(x=>eq(calendarCodec({...x,events:[{...x.events[0],arrival:'2027-02-30',departure:'2027-03-02'}]}).reason,'INVALID_EVENT'))(x));
