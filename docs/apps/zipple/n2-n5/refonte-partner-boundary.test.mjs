import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("ZIPPLE guest source contains no external GRILLAD handoff while partner tickets are unqualified",()=>{
 const source=readFileSync(new URL("../../../../apps/web/zipple/src/business/GuestWorkspace.tsx",import.meta.url),"utf8");
 assert.doesNotMatch(source,/grillad\.pages\.dev|VITE_ZIPPLE_GRILLAD_MARKET|#partners=/i);
 assert.match(source,/scoped, expiring server-issued ticket/);
 assert.match(source,/guest_order_create/);
});
