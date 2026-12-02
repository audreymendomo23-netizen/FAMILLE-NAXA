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
 assert.equal(mail.from,"contact@naxa.cm");assert.ok(mail.text.includes("https://loyable.naxa.cm/?due="+id));assert.ok(mail.html.includes("https://loyable.naxa.cm/?due="+id));assert.match(mail.text,/Merci de ne pas répondre/);assert.match(mail.html,/Locataire &lt;test&gt;/);assert.match(mail.html,/cid:naxa-official-logo/);assert.equal(mail.attachments.length,1);
 assert.throws(()=>composeLoyableMail(receipt,{logoPng}),/ARCHIVED_PDF_REQUIRED/);
 for(const locale of ["fr","en","ff-CM","ar"]){const m=composeLoyableMail({...receipt,locale},{logoPng,receiptPdf:pdf.bytes,receiptFilename:pdf.filename});assert.equal(m.attachments[1].filename,pdf.filename);assert.equal(m.attachments[1].contentType,"application/pdf");assert.match(m.text,/L’équipe NAXA/);if(locale==="ar"){assert.match(m.text,/تم تأكيد دفعتك/);assert.match(m.html,/dir="rtl"/)}}
});
test("all three explicit salutations and empty fallback use only tenant recipient",()=>{
 for(const [civilite,label] of [["m","M. "],["mme","Mme "],["mlle","Mlle "],["",""]]){
  const job={...due,civilite,contact_name:"Urgence",contact_phone:"699000002"};
  for(const kind of ["due","receipt"]){
   const m=composeLoyableMail({...job,kind,receipt:receipt.receipt},{logoPng,receiptPdf:pdf.bytes,receiptFilename:pdf.filename});
   assert.ok(m.text.startsWith("Bonjour "+label+job.name+","));
   assert.equal(m.to,due.email);assert.ok(!m.text.includes("699000002")&&!m.text.includes("Urgence"));
  }
 }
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

import {gmailRaw,createGmailTransport} from "./gmail-transport.mjs";
test("Gmail MIME preserves official sender, inline logo and PDF",()=>{
 const mail=composeLoyableMail(receipt,{logoPng,receiptPdf:pdf.bytes,receiptFilename:pdf.filename});
 const mime=Buffer.from(gmailRaw(mail,id),"base64url").toString("utf8");
 assert.match(mime,/From: contact@naxa\.cm/);assert.match(mime,/Content-ID: <naxa-official-logo>/);assert.match(mime,/filename="LOYABLE_Recu_fixture.pdf"/);
 assert.throws(()=>gmailRaw({...mail,to:"a@example.invalid,b@example.invalid"},id),/INVALID_MAIL_HEADERS/);
 assert.throws(()=>gmailRaw({...mail,from:"other@example.invalid"},id),/INVALID_MAIL_HEADERS/);
});
test("Gmail transport records acceptance only with returned message ID",async()=>{
 const mail=composeLoyableMail(due,{logoPng});
 const transport=createGmailTransport({getAccessToken:async()=>"fixture-only",fetchImpl:async(url,opts)=>{
  assert.match(url,/users\/contact%40naxa.cm\/messages\/send$/);assert.equal(opts.headers.Authorization,"Bearer fixture-only");
  assert.equal(typeof JSON.parse(opts.body).raw,"string");
  return {ok:true,json:async()=>({id:"gmail-fixture"})};
 }});
 assert.deepEqual(await transport(mail,{jobId:id}),{outcome:"accepted",providerId:"gmail-fixture"});
 for(const [status,expected] of [[429,"retry"],[503,"unknown"]]){const send=createGmailTransport({getAccessToken:async()=>"fixture-only",fetchImpl:async()=>({ok:false,status})});assert.equal((await send(mail,{jobId:id})).outcome,expected)}
 const noToken=createGmailTransport({getAccessToken:async()=>null,fetchImpl:async()=>{throw Error("must not call")}});assert.equal((await noToken(mail,{jobId:id})).outcome,"retry");
});


// Keep the existing mail contract workflow; verify the shared B8 activation boundary.
import {guardedDelivery,serverDb,deliveryReady} from "../b8/delivery-runtime.mjs";
test("B8 runtime never invokes live delivery before explicit activation and initialization",async()=>{
 let reads=0,dispatches=0;
 const db={readiness:async()=>{reads++;return {legalReady:false,operatorReady:false}}};
 const run=async()=>{dispatches++;return "accepted"};
 assert.equal(await guardedDelivery({enabled:false,db,run}),"disabled");
 assert.equal(reads,0);
 assert.equal(await guardedDelivery({enabled:true,db,run}),"blocked_initialization");
 assert.equal(dispatches,0);
 assert.equal(deliveryReady({legalReady:true,operatorReady:false}),false);
 assert.equal(await guardedDelivery({enabled:true,db:{readiness:async()=>({legalReady:true,operatorReady:true})},run}),"accepted");
 assert.equal(dispatches,1);
 const jwt=["e30",Buffer.from(JSON.stringify({role:"anon",ref:"idupfjbkwjcavyisxteo"})).toString("base64url"),"fixture"].join(".");
 assert.throws(()=>serverDb({key:jwt}),/LOYABLE_SERVER_KEY_REQUIRED/);
});
