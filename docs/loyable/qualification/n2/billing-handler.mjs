// All caller identity comes from verified N1 Auth, never from a client org or member field.
export const billingActions=["billing_status","billing_create_intent","billing_referral_code","billing_attach_referral","billing_declare_credit"];
const enc=encodeURIComponent;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const codes=/^LYR-[A-F0-9]{24}$/;
export async function handleBillingAction({action,body,account:a,rpc,rest,reply,deny}){
 if(a.role_code!=="owner"||!a.discovery_completed||!a.tour_completed||a.password_change_required||a.reset_pending||!["terms:2026-11-v1","privacy:2026-11-v1"].every(x=>a.accepted_legal_documents.includes(x)))deny();
 if(body.organization_id!==undefined||body.member_id!==undefined||body.amount!==undefined||body.rooms!==undefined||body.status!==undefined)deny();
 const org=a.org_id,scope={p_actor:a.id,p_org:org};
 if(!await rpc("ly_bill_owner",scope))deny();
 if(action==="billing_status"){
  const rows=await rest("ly_bill_subscription?org_id=eq."+enc(org)+"&select=room_count,paid_rooms,cadence,annual_eligible,valid_until,administratively_suspended");
  const sub=rows[0];
  if(!sub)return reply(200,{configured:false,active:false});
  const active=await rpc("ly_bill_active",{p_org:org});
  const history=await rest("ly_bill_period?org_id=eq."+enc(org)+"&select=starts_at,ends_at,rooms,amount&order=starts_at.desc&limit=24");
  const refs=await rest("ly_bill_referral?parent_org=eq."+enc(org)+"&select=qualified_at,attached_at");
  const rewards=await rest("ly_bill_reward?parent_org=eq."+enc(org)+"&select=wave,state,earned_at,applied_at&order=wave.asc");
  const reminders=await rest("ly_bill_reminder?org_id=eq."+enc(org)+"&state=neq.cancelled&select=deadline,rooms,amount,state&order=deadline.desc&limit=24");
  return reply(200,{configured:true,active:active===true,rooms:sub.room_count,paid_rooms:sub.paid_rooms,monthly_amount:sub.room_count*1000,annual_amount:sub.annual_eligible?sub.room_count*10000:null,valid_until:sub.valid_until,cadence:sub.cadence,suspended:sub.administratively_suspended,history,referrals:{attached:refs.length,qualified:refs.filter(r=>r.qualified_at).length,progress:refs.filter(r=>r.qualified_at).length%3,rewards},reminders});
 }
 if(action==="billing_create_intent"){
  if(!uuid.test(body.request_id??"")||!["monthly","annual"].includes(body.cadence)||!["mtn_momo","orange_money"].includes(body.channel))deny();
  const id=await rpc("ly_bill_quote",{...scope,p_cadence:body.cadence,p_channel:body.channel,p_request:body.request_id});
  if(!uuid.test(id??""))return reply(409,{message:"Renouvellement indisponible."});
  const rows=await rest("ly_bill_intent?id=eq."+enc(id)+"&org_id=eq."+enc(org)+"&select=id,rooms,unit_price,cadence,amount,channel,status");
  if(rows.length!==1)deny();
  return reply(200,{intent:rows[0]});
 }
 if(action==="billing_declare_credit"){
  if(!uuid.test(body.intent_id??"")||typeof body.reference!=="string"||!/^6\d{8}$/.test(body.payer??"")||typeof body.occurred_at!=="string"||!Number.isFinite(Date.parse(body.occurred_at)))deny();
  const reference=body.reference.toUpperCase().replace(/[^A-Z0-9]/g,"");if(!/^[A-Z0-9]{6,100}$/.test(reference))deny();
  const status=await rpc("ly_bill_declare",{...scope,p_intent:body.intent_id,p_ref:reference,p_payer:body.payer,p_occurred:new Date(body.occurred_at).toISOString()});
  return reply(status==="denied"?409:200,{status});
 }
 if(action==="billing_referral_code"){
  const code=await rpc("ly_bill_referral_get",scope);return reply(200,{active:typeof code==="string"&&codes.test(code),code:typeof code==="string"&&codes.test(code)?code:null});
 }
 if(action==="billing_attach_referral"){
  const code=String(body.code??"").trim().toUpperCase();if(!codes.test(code))deny();
  const attached=await rpc("ly_bill_attach",{...scope,p_code:code});return reply(attached===true?200:409,{attached:attached===true});
 }
 deny();
}
