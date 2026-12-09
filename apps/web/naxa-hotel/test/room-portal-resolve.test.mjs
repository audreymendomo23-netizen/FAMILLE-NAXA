import test from 'node:test';import assert from 'node:assert/strict';import {roomPortalResolve} from '../src/room-portal-resolve.mjs';
const eq=assert.equal;const x={"token":"abcdefghijklmnopqrstuvwxyz0123456789","registry":[{"appId":"naxa-hotel","organizationId":"o","siteId":"s","id":"p","roomId":"r","opaqueToken":"abcdefghijklmnopqrstuvwxyz0123456789","status":"active","expiresAt":200}],"hotel":{"appId":"naxa-hotel","organizationId":"o","siteId":"s","portalEnabled":true},"now":100};
test("public portal four entries",()=>(x=>eq(roomPortalResolve(x).entries.length,4))(x));
test("expired token denied",()=>(x=>eq(roomPortalResolve({...x,now:200}).reason,'INACTIVE_PORTAL'))(x));
test("no room charge authorization",()=>(x=>eq(roomPortalResolve(x).roomChargeAuthorized,false))(x));
