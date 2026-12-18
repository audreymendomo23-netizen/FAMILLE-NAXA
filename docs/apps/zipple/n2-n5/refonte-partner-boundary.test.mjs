import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("ZIPPLE never passes a raw QR to the isolated partner handoff",()=>{
 const source=readFileSync(new URL("../../../../apps/web/zipple/src/business/GuestWorkspace.tsx",import.meta.url),"utf8");
 assert.doesNotMatch(source,/grillad\.pages\.dev|VITE_ZIPPLE_GRILLAD_MARKET|#partners=/i);
 assert.match(source,/scoped, expiring server-issued ticket/);
 assert.match(source,/guest_order_create/);
 assert.match(source,/!demo&&guest&&menuVerified&&online&&menu\?\.space==="snack_bar"&&menu\?\.channel==="table"&&<GrilladPartnerTicket/);
 const ui=readFileSync(new URL("../../../../apps/web/zipple/src/business/GrilladPartnerTicket.tsx",import.meta.url),"utf8");
 assert.doesNotMatch(ui,/guest_token|table_session_id|location.hash|[?&]qr=/);
 assert.match(ui,/call\("guest_grillad_ticket",\{consent:true\}\)/);
 assert.match(ui,/referrerPolicy="no-referrer"/);
});
