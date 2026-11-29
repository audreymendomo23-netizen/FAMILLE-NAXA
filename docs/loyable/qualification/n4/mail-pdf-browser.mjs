import assert from "node:assert/strict";
import {chromium} from "playwright";
import {renderArchivedReceipt} from "./mail-worker.mjs";
import {composeLoyableMail} from "./mail-template.mjs";
import {readFile} from "node:fs/promises";
const id="11111111-1111-4111-8111-111111111111";
const receipt={lookup_id:id,template_version:1,number:"LY-RCP-"+"a".repeat(32),document_kind:"receipt",channel:"cash",arrears:10000,rent:50000,due_balance_before:50000,total_before:60000,paid:20000,remaining:40000,landlord:"Bailleur fixture",tenant:"Locataire fixture",site:"Douala",unit:"Studio",period:"2026-12",due_on:"2026-12-05",issued_at:"2026-11-29T12:00:00Z",confirmed_at:"2026-11-29T12:00:00Z",reference:"TEST-1",confirmed_by:"Bailleur fixture"};
const browser=await chromium.launch({headless:true});
try{
 const result=await renderArchivedReceipt(browser,"http://127.0.0.1:4177/",receipt);
 assert.match(result.filename,/^LOYABLE_Recu_Locataire-fixture_Studio_2026-11-29_RCP-/);
 assert.ok(result.bytes.length>10000);
 const pdf=Buffer.from(result.bytes);assert.match(pdf.subarray(0,8).toString(),/^%PDF-1\.4/);
 assert.ok(pdf.includes(Buffer.from("/Width 1055 /Height 1491")));
 assert.ok(pdf.includes(Buffer.from("%%EOF")));
 const logoPng=new Uint8Array(await readFile(new URL("../../../../apps/web/loyable/public/naxa-sticker-logo.png",import.meta.url)));
 const mail=composeLoyableMail({kind:"receipt",email:"fixture@example.invalid",name:"Locataire fixture",locale:"fr",receipt},{logoPng,receiptPdf:result.bytes,receiptFilename:result.filename});
 assert.deepEqual(mail.attachments[1].bytes,result.bytes);
 await assert.rejects(()=>renderArchivedReceipt(browser,"https://example.invalid/",receipt),/LOCAL_RENDERER_REQUIRED/);
 await assert.rejects(()=>renderArchivedReceipt(browser,"http://127.0.0.1:4177/",{...receipt,paid:999}));
 console.log("LOYABLE_N4_REAL_SERVER_PDF_PASS");
}finally{await browser.close()}
