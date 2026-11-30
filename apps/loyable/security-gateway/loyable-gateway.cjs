"use strict";
// Adapter for LOYABLE's existing authenticated gateway reporting route. No secrets in logs.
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
 return {heartbeat:()=>report({type:"heartbeat"}),discover:options=>discoverOnvifCameras(options),inspect:options=>inspectOnvifDevice(options),health:(linkId,state,capabilities)=>report({type:"camera_health",link_id:linkId,state,capabilities}),event:(linkId,event)=>report({type:"event",link_id:linkId,event_id:event.id,kind:event.kind,occurred_at:event.occurredAt}),recording:(linkId,segment)=>report({type:"recording",link_id:linkId,event_id:segment.id,starts_at:segment.startsAt,ends_at:segment.endsAt,sha256:segment.sha256})};
}
module.exports={createGateway,createReporter};
