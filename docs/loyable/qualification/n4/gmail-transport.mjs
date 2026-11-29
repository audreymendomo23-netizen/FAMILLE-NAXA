import {randomUUID} from "node:crypto";
const sender="contact@naxa.cm";
const mailbox=/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,63}$/;
const crlf="\r\n";
const b64=v=>Buffer.from(v).toString("base64").match(/.{1,76}/g)?.join(crlf)??"";
const boundary=()=> "loyable-"+randomUUID();
export function gmailRaw(message,jobId){
 if(message.from!==sender||typeof message.to!=="string"||!mailbox.test(message.to)||/[\r\n]/.test(message.to)||!/^[0-9a-f-]{36}$/i.test(jobId)||typeof message.subject!=="string"||/[\r\n]/.test(message.subject))throw Error("INVALID_MAIL_HEADERS");
 const mixed=boundary(),related=boundary(),alt=boundary();
 const out=["From: "+sender,"To: "+message.to,"Subject: =?UTF-8?B?"+Buffer.from(message.subject).toString("base64")+"?=","Message-ID: <"+jobId+"@naxa.cm>","MIME-Version: 1.0",'Content-Type: multipart/mixed; boundary="'+mixed+'"',"","--"+mixed,'Content-Type: multipart/related; boundary="'+related+'"',"","--"+related,'Content-Type: multipart/alternative; boundary="'+alt+'"',""];
 for(const [kind,body] of [["plain",message.text],["html",message.html]])out.push("--"+alt,"Content-Type: text/"+kind+"; charset=UTF-8","Content-Transfer-Encoding: base64","",b64(body));
 out.push("--"+alt+"--");
 const logo=message.attachments.filter(a=>a.disposition==="inline"),files=message.attachments.filter(a=>a.disposition==="attachment");
 if(logo.length!==1||logo[0].contentId!=="naxa-official-logo"||logo[0].contentType!=="image/png"||files.length>1)throw Error("INVALID_ATTACHMENTS");
 function attachment(a){if(!/^[A-Za-z0-9_.-]+$/.test(a.filename)||!(a.bytes instanceof Uint8Array)||!["image/png","application/pdf"].includes(a.contentType))throw Error("INVALID_ATTACHMENT");
 const headers=['Content-Type: '+a.contentType+'; name="'+a.filename+'"','Content-Disposition: '+a.disposition+'; filename="'+a.filename+'"',"Content-Transfer-Encoding: base64"];
 if(a.disposition==="inline")headers.push("Content-ID: <naxa-official-logo>");
 return [...headers,"",b64(a.bytes)]}
 out.push("--"+related,...attachment(logo[0]),"--"+related+"--");
 for(const a of files){if(a.contentType!=="application/pdf")throw Error("INVALID_PDF");out.push("--"+mixed,...attachment(a))}
 out.push("--"+mixed+"--","");
 return Buffer.from(out.join(crlf)).toString("base64url");
}
// Access token supplied only by an approved server-side credential provider.
// No default credential, configuration, scheduler or activation in this module.
export function createGmailTransport({getAccessToken,fetchImpl=fetch}){
 if(typeof getAccessToken!=="function")throw Error("OAUTH_PROVIDER_REQUIRED");
 return async(message,{jobId})=>{
  let raw,token;
  try{raw=gmailRaw(message,jobId);token=await getAccessToken();if(typeof token!=="string"||!token||/[\r\n]/.test(token))throw Error("TOKEN_REQUIRED")}catch{return {outcome:"retry"}}
  let response;
  try{response=await fetchImpl("https://gmail.googleapis.com/gmail/v1/users/contact%40naxa.cm/messages/send",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({raw}),redirect:"error",signal:AbortSignal.timeout(20000)})}catch{return {outcome:"unknown"}}
  if(!response.ok)return {outcome:[400,401,403,404,429].includes(response.status)?"retry":"unknown"};
  try{const payload=await response.json();return typeof payload.id==="string"&&payload.id.length>0&&payload.id.length<=250?{outcome:"accepted",providerId:payload.id}:{outcome:"unknown"}}catch{return {outcome:"unknown"}}
 };
}
