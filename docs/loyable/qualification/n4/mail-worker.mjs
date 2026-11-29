import {randomUUID} from "node:crypto";
import {composeLoyableMail} from "./mail-template.mjs";

// Server-only composition with the existing official Web receipt renderer.
// The caller owns a local, trusted Vite/Chromium instance and supplies its browser.
export async function renderArchivedReceipt(browser,baseUrl,receipt){
 const origin=new URL(baseUrl);
 if(!["http:","https:"].includes(origin.protocol)||!["127.0.0.1","localhost","[::1]"].includes(origin.hostname)||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash)throw Error("LOCAL_RENDERER_REQUIRED");
 const context=await browser.newContext({serviceWorkers:"block"});
 try{
  await context.route("**/*",route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin.origin)return route.abort();
   if(url.pathname==="/__loyable_pdf__")return route.fulfill({contentType:"text/html",body:"<!doctype html><meta charset=utf-8><title>Private receipt rendering</title>"});
   return route.continue();
  });
  const page=await context.newPage();
  await page.goto(origin.origin+"/__loyable_pdf__");
  const result=await page.evaluate(async snapshot=>{
   const {receiptCanvas,receiptFilename,stickerPdf}=await import("/src/receipt-render.mjs");
   const blob=await stickerPdf(await receiptCanvas(snapshot));
   return {filename:receiptFilename(snapshot,"pdf"),bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))};
  },receipt);
  return {filename:result.filename,bytes:Uint8Array.from(result.bytes)};
 }finally{await context.close()}
}

// rpc(name, args) is a service-only database adapter returning the SQL value.
// send is a provider adapter: it returns {outcome:"accepted",providerId} only on
// actual provider acceptance, "retry" only on definite rejection before acceptance,
// or "unknown" for all ambiguous outcomes. No live transport is enabled by this module.
export async function processMailJob(id,{rpc,render,send,logoPng}){
 const token=randomUUID(),args={p_job:id,p_token:token};
 const claim=await rpc("ly_property_mail_claim",args);
 if(!claim)return "not_eligible";
 let rendered;
 try{
  if(claim.kind==="receipt")rendered=await render(claim.receipt);
  // Validate local prerequisites before marking the irreversible transport boundary.
  composeLoyableMail(claim,{logoPng,receiptPdf:rendered?.bytes,receiptFilename:rendered?.filename});
 }catch{
  await rpc("ly_property_mail_finish",{...args,p_outcome:"retry"});
  return "render_failed";
 }
 const current=await rpc("ly_property_mail_dispatch",args);
 if(!current)return "not_eligible";
 let message;
 try{
  if(current.kind!==claim.kind||current.kind==="receipt"&&JSON.stringify(current.receipt)!==JSON.stringify(claim.receipt))throw Error("RECEIPT_CHANGED");
  message=composeLoyableMail(current,{logoPng,receiptPdf:rendered?.bytes,receiptFilename:rendered?.filename});
 }catch{
  await rpc("ly_property_mail_finish",{...args,p_outcome:"retry"});
  return "render_failed";
 }
 let result;
 try{result=await send(message,{jobId:id})}catch{result={outcome:"unknown"}}
 const accepted=result?.outcome==="accepted"&&typeof result.providerId==="string"&&result.providerId.length>0&&result.providerId.length<=250;
 const outcome=accepted?"accepted":result?.outcome==="retry"?"retry":"unknown";
 const ok=await rpc("ly_property_mail_finish",{...args,p_outcome:outcome,p_provider_id:accepted?result.providerId:null});
 if(ok!==true)throw Error("DELIVERY_STATE_NOT_RECORDED");
 return outcome;
}
