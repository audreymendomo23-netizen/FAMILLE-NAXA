// Existing workspace_write contract. Preserve both idempotency keys across uncertain responses.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function supportDraft({subject,description,category,consent},makeId=()=>crypto.randomUUID()){
 const title=subject.trim(),detail=description.trim();
 if(!title||title.length>160||!detail||detail.length>1000||!["account","payment","technical","other"].includes(category)||consent!==true)throw Error("INVALID_SUPPORT_DRAFT");
 return {title,detail,category,createKey:makeId(),forwardKey:makeId(),ticket:null};
}
export async function submitSupportDraft(call,draft){
 if(!draft.ticket){
  const result=await call("workspace_write",{operation:"work_create",request_id:draft.createKey,payload:{kind:"ticket",title:draft.title,detail:draft.detail,category:draft.category,priority:"normal",assignee_id:null,starts_at:null,due_at:null}});
  if(result?.confirmed!==true||!uuid.test(result.id??""))throw Error("TICKET_UNCONFIRMED");
  draft.ticket=result.id;
 }
 const result=await call("workspace_write",{operation:"support_forward",request_id:draft.forwardKey,payload:{work_id:draft.ticket,consent:true}});
 if(result?.confirmed!==true||!uuid.test(result.id??""))throw Error("TRANSFER_UNCONFIRMED");
 return {ticket:draft.ticket,queued:true};
}
