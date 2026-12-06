// Narrow response decoder for the existing, SECURITY INVOKER candidate RPCs.
// No client grants, service role, external token forwarding or inferred links.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function bridgeId(value:unknown):string{
 if(typeof value!=="string"||!uuid.test(value))throw Error("INVALID_BRIDGE_ID");
 return value;
}
function object(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("INVALID_BRIDGE_RESPONSE");
 return value as Record<string,unknown>;
}
function field(value:unknown):string{
 if(typeof value!=="string"||value.length>500)throw Error("INVALID_BRIDGE_FIELD");
 return value;
}
export function supportReceipt(value:unknown,expected:string){
 const r=object(value);
 if(r.state==="unavailable")return null;
 if(r.state!=="confirmed"||bridgeId(r.ticket_id)!==bridgeId(expected))throw Error("INVALID_SUPPORT_RECEIPT");
 return {id:expected,status:field(r.status)};
}
export function securitySnapshot(value:unknown){
 const r=object(value);
 if(r.state==="unavailable")return null;
 if(r.state!=="linked"||!Array.isArray(r.devices)||!Array.isArray(r.incidents)||r.devices.length>100||r.incidents.length>100)throw Error("INVALID_SECURITY_SNAPSHOT");
 return {devices:r.devices.map(v=>{const d=object(v);return {id:bridgeId(d.id),label:field(d.label),kind:field(d.kind)};}),
 incidents:r.incidents.map(v=>{const d=object(v);return {id:bridgeId(d.id),subject:field(d.subject),priority:field(d.priority),state:field(d.state)};})};
}

export function personalSupportRequests(value:unknown){
 const r=object(value);if(r.state==="unavailable")return null;
 if(r.state!=="linked"||!Array.isArray(r.requests)||r.requests.length>100)throw Error("INVALID_SUPPORT_LIST");
 return r.requests.map(v=>{const x=object(v);return {id:bridgeId(x.id),title:field(x.subject),status:x.status===null?null:field(x.status)};});
}
export function mediaGrants(value:unknown){
 const r=object(value);if(r.state==="unavailable")return null;
 if(r.state!=="linked"||!Array.isArray(r.grants)||r.grants.length>100)throw Error("INVALID_MEDIA_LIST");
 return r.grants.map(v=>{const x=object(v);return {id:bridgeId(x.id),device:bridgeId(x.device_id),label:field(x.label),expires:field(x.expires_at)};});
}
// Same fail-closed revalidation policy as the native Services media bridge.
export function mediaGrantStillValid(value:unknown,grantId:string,deviceId:string,leaseExpires:number,now=Date.now()):boolean{
 try{
  if(!Number.isFinite(leaseExpires)||!Number.isFinite(now)||now>=leaseExpires)return false;
  const matches=mediaGrants(value)?.filter(g=>g.id===bridgeId(grantId))??[];
  return matches.length===1&&matches[0].device===bridgeId(deviceId)&&Date.parse(matches[0].expires)>=leaseExpires;
 }catch{return false;}
}
export function mediaPlayback(value:unknown,expected:string,device:string,origin:string,now=Date.now()){
 const r=object(value),url=new URL(field(r.playback_url)),expires=Date.parse(field(r.expires_at));
 if(r.state!=="authorized"||bridgeId(r.id)!==bridgeId(expected)||bridgeId(r.device_id)!==bridgeId(device)||!/^https:\/\/[A-Za-z0-9.-]+$/.test(origin)||url.origin!==origin||url.username||url.password||url.search||url.hash||!/^\/security\/media\/[A-Za-z0-9_-]{16,160}$/.test(url.pathname)||!Number.isFinite(expires)||expires<=now||expires>now+300000)throw Error("INVALID_MEDIA_PLAYBACK");
 return {url:url.href,expires};
}

export function livecareThread(value:unknown,expected:string,event?:string){
 const r=object(value);
 if(r.state==="unavailable")return {state:"unavailable" as const,messages:[],caseState:""};
 if(bridgeId(r.ticket_id)!==bridgeId(expected))throw Error("INVALID_LIVECARE_TICKET");
 if(r.state==="not_started"&&!event)return {state:"not_started" as const,messages:[],caseState:""};
 if(r.state!=="linked"||!["open","assigned","waiting_customer","resolved","closed"].includes(String(r.case_state))||!Array.isArray(r.messages)||r.messages.length>100||(event&&bridgeId(r.event_id)!==bridgeId(event)))throw Error("INVALID_LIVECARE_THREAD");
 return {state:"linked" as const,caseState:String(r.case_state),messages:r.messages.map(v=>{const x=object(v);if(typeof x.mine!=="boolean")throw Error("INVALID_LIVECARE_AUTHOR");return {id:bridgeId(x.id),body:field(x.body),mine:x.mine,created:field(x.created_at)};})};
}
