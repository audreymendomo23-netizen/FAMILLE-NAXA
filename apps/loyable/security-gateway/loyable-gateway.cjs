"use strict";
// Adapter for LOYABLE's existing authenticated gateway reporting route. No secrets in logs.
const fs=require("node:fs/promises");
const {publishCamera}=require("./loyable-publisher.cjs");
const crypto=require("node:crypto");
const {discoverOnvifCameras}=require("./onvif-discovery.cjs");
const {inspectOnvifDevice}=require("./onvif-inspection.cjs");
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function createReporter({url,gatewayId,installationId,secret,fetchImpl=fetch}){
 const target=new URL(url);
 if(target.protocol!=="https:"||target.username||target.password||target.hash||target.search||!uuid.test(gatewayId)||!uuid.test(installationId)||! /^[a-f0-9]{64}$/.test(secret))throw Error("INVALID_GATEWAY_CONFIG");
 return async input=>{
  const res=await fetchImpl(target,{method:"POST",redirect:"error",headers:{"content-type":"application/json",authorization:"Bearer "+secret},body:JSON.stringify({app_code:"loyable",device:{installation_id:installationId},action:"n6_gateway_report",gateway_id:gatewayId,input}),signal:AbortSignal.timeout(15000)});
  if(!res.ok||!(await res.json()).ok)throw Error("REPORT_NOT_ACCEPTED");return true;
 };
}
function createGateway(config){
 const report=createReporter(config);
 const upload=async(segment,file)=>{
  if(!uuid.test(segment.id))throw Error("INVALID_RECORDING");const stat=await fs.stat(file);if(!stat.isFile()||stat.size<1||stat.size>33554432)throw Error("RECORDING_SIZE");const bytes=await fs.readFile(file);const sha=crypto.createHash("sha256").update(bytes).digest("hex");if(segment.sha256!==sha)throw Error("RECORDING_HASH");
  const target=new URL(config.url.replace(/\/$/,"")+"/recording/upload/"+segment.id);if(target.protocol!=="https:")throw Error("UPLOAD_CONFIG");
  const res=await (config.fetchImpl||fetch)(target,{method:"PUT",redirect:"error",headers:{authorization:"Bearer "+config.secret,"x-loyable-gateway":config.gatewayId,"x-content-sha256":sha,"content-type":"video/mp4","content-length":String(bytes.length),...(config.publicKey?{apikey:config.publicKey}:{})},body:bytes,signal:AbortSignal.timeout(60000)});if(!res.ok||!(await res.json()).ok)throw Error("RECORDING_UPLOAD_FAILED");return true;
 };
 return {publish:(linkId,sourceUrl,signal)=>publishCamera({sourceUrl,linkId,gatewayId:config.gatewayId,secret:config.secret,relayOrigin:config.relayOrigin,signal}),uploadRecording:upload,heartbeat:()=>report({type:"heartbeat"}),discover:options=>discoverOnvifCameras(options),inspect:options=>inspectOnvifDevice(options),health:(linkId,state,capabilities)=>report({type:"camera_health",link_id:linkId,state,capabilities}),event:(linkId,event)=>report({type:"event",link_id:linkId,event_id:event.id,kind:event.kind,occurred_at:event.occurredAt}),recording:(linkId,segment)=>report({type:"recording",link_id:linkId,event_id:segment.id,starts_at:segment.startsAt,ends_at:segment.endsAt,sha256:segment.sha256})};
}
module.exports={createGateway,createReporter};
