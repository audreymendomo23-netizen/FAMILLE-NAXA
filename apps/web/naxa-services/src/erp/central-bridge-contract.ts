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
