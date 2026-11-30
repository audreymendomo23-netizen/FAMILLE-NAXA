"use strict";
const {spawn}=require("node:child_process");
const {createPrivateRtspManifest,buildFfmpegInputArgs}=require("./recording.cjs");
const {createRtspPublishProxy}=require("./rtsp-publish-proxy.cjs");
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function publishCamera({sourceUrl,relayOrigin,linkId,gatewayId,secret,signal,spawnImpl=spawn}){
 if(!uuid.test(linkId)||!uuid.test(gatewayId)||!/^[a-f0-9]{64}$/.test(secret))throw Error("PUBLISH_CONFIG");
 const relay=new URL(relayOrigin);if(relay.protocol!=="rtsps:"||relay.username||relay.password||relay.search||relay.hash||relay.pathname!=="/")throw Error("PUBLISH_RELAY");
 relay.username=gatewayId;relay.password=secret;relay.pathname="/loyable/"+linkId;
 const manifest=createPrivateRtspManifest(sourceUrl),proxy=createRtspPublishProxy(relay.toString());let child;
 try{
  const local=await proxy.listen();if(signal?.aborted)throw Error("PUBLISH_CANCELLED");
  child=spawnImpl("ffmpeg",["-nostdin","-hide_banner","-loglevel","error",...buildFfmpegInputArgs(manifest.path),"-map","0:v:0","-an","-c:v","copy","-f","rtsp","-rtsp_transport","tcp",local.url],{stdio:"ignore",windowsHide:true});
  const stop=()=>child.kill("SIGTERM");signal?.addEventListener("abort",stop,{once:true});
  try{await new Promise((resolve,reject)=>{child.once("error",()=>reject(Error("PUBLISH_FAILED")));child.once("exit",code=>code===0||signal?.aborted?resolve():reject(Error("PUBLISH_INTERRUPTED")))});}
  finally{signal?.removeEventListener("abort",stop)}
 }finally{if(child&&child.exitCode===null)child.kill("SIGTERM");await proxy.close().catch(()=>{});manifest.cleanup()}
}
module.exports={publishCamera};
