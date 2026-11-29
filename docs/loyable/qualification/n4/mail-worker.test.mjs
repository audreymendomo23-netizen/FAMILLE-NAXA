import test from "node:test";
import assert from "node:assert/strict";
import {processMailJob} from "./mail-worker.mjs";
import {composeLoyableMail} from "./mail-template.mjs";
const logoPng=Uint8Array.of(137,80,78,71,13,10,26,10);
const id="11111111-1111-4111-8111-111111111111";
const due={kind:"due",id,due_id:id,due_on:"2026-12-05",balance:45000,email:"tenant@example.invalid",name:"Locataire <test>",civilite:"m",locale:"fr"};
const receipt={...due,kind:"receipt",receipt:{lookup_id:id}};
const pdf={filename:"LOYABLE_Recu_fixture.pdf",bytes:new TextEncoder().encode("%PDF-1.4 fixture")};
function fixture({job=due,dispatch=job,sendResult={outcome:"accepted",providerId:"provider-1"},renderError=false,sendError=false}={}){
 const calls=[],sent=[];
 return {calls,sent,opts:{logoPng,rpc:async(name,args)=>{calls.push([name,args]);if(name.endsWith("_claim"))return job;if(name.endsWith("_dispatch"))return dispatch;if(name.endsWith("_finish"))return true;throw Error("unexpected RPC")},render:async()=>{if(renderError)throw Error("render");return pdf},send:async(message)=>{sent.push(message);if(sendError)throw Error("timeout");return sendResult}}};
}
test("official email includes warning, safe civil name and logo, no fake PDF",()=>{
 const mail=composeLoyableMail(due,{logoPng});
 assert.equal(mail.from,"contact@naxa.cm");assert.match(mail.text,/Merci de ne pas répondre/);assert.match(mail.html,/Locataire &lt;test&gt;/);assert.match(mail.html,/cid:naxa-official-logo/);assert.equal(mail.attachments.length,1);
 assert.throws(()=>composeLoyableMail(receipt,{logoPng}),/ARCHIVED_PDF_REQUIRED/);
 for(const locale of ["fr","en","ff-CM"]){const m=composeLoyableMail({...receipt,locale},{logoPng,receiptPdf:pdf.bytes,receiptFilename:pdf.filename});assert.equal(m.attachments[1].filename,pdf.filename);assert.equal(m.attachments[1].contentType,"application/pdf");assert.match(m.text,/L’équipe NAXA/)}
});
test("accepted receipt includes official PDF and records provider ID after dispatch",async()=>{
 const f=fixture({job:receipt});assert.equal(await processMailJob(id,f.opts),"accepted");
 assert.equal(f.sent.length,1);assert.deepEqual(f.sent[0].attachments[1].bytes,pdf.bytes);
 assert.equal(f.calls.at(-1)[1].p_provider_id,"provider-1");assert.equal(f.calls.at(-1)[1].p_outcome,"accepted");
 assert.equal(f.calls[0][1].p_token,f.calls[1][1].p_token);
});
test("separation after claim prevents transport",async()=>{
 const f=fixture({dispatch:null});assert.equal(await processMailJob(id,f.opts),"not_eligible");assert.equal(f.sent.length,0);
});
test("pre-dispatch renderer failure is retryable without a transport call",async()=>{
 const f=fixture({job:receipt,renderError:true});assert.equal(await processMailJob(id,f.opts),"render_failed");
 assert.equal(f.sent.length,0);assert.equal(f.calls.at(-1)[1].p_outcome,"retry");
});
test("provider ambiguity never becomes sent or a retry",async()=>{
 for(const options of [{sendError:true},{sendResult:{outcome:"accepted"}},{sendResult:{outcome:"unknown"}}]){const f=fixture(options);assert.equal(await processMailJob(id,f.opts),"unknown");assert.equal(f.calls.at(-1)[1].p_provider_id,null)}
});
test("definite rejection is recorded as retry, not as sent",async()=>{
 const f=fixture({sendResult:{outcome:"retry"}});assert.equal(await processMailJob(id,f.opts),"retry");assert.equal(f.calls.at(-1)[1].p_provider_id,null);
});
test("recipient and balance use refreshed dispatch data",async()=>{
 const f=fixture({dispatch:{...due,email:"new@example.invalid",balance:25000}});assert.equal(await processMailJob(id,f.opts),"accepted");assert.equal(f.sent[0].to,"new@example.invalid");assert.match(f.sent[0].text,/25000 FCFA/);
});
