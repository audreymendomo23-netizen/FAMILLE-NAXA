// All caller identity comes from verified N1 Auth, never from a client org or member field.
export const billingActions=["billing_status","billing_enable_free","billing_create_intent","billing_referral_code","billing_attach_referral","billing_declare_credit","billing_reminder_read"];
const enc=encodeURIComponent;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const codes=/^LYR-[A-F0-9]{24}$/;
export async function handleBillingAction({action,body,account:a,rpc,rest,reply,deny}){
 if(a.role_code!=="owner"||!a.discovery_completed||!a.tour_completed||a.password_change_required||a.reset_pending||!(["terms:2026-11-v1","privacy:2026-11-v1"].every(x=>a.accepted_legal_documents.includes(x))||(a.role_code==="owner"&&typeof a.legal_test_until==="string"&&Date.parse(a.legal_test_until)>Date.now()&&typeof a.legal_test_ack_at==="string"&&Number.isFinite(Date.parse(a.legal_test_ack_at)))))deny();
 if(body.organization_id!==undefined||body.member_id!==undefined||body.amount!==undefined||body.rooms!==undefined||body.status!==undefined)deny();
 const org=a.org_id,scope={p_actor:a.id,p_org:org};
 if(!await rpc("ly_bill_owner",scope))deny();
 if(action==="billing_enable_free"){
  const activated=await rpc("ly_bill_free_activate",scope);
  return reply(activated===true?200:409,{activated:activated===true});
 }
 if(action==="billing_status"){
  const rows=await rest("ly_bill_subscription?org_id=eq."+enc(org)+"&select=room_count,paid_rooms,cadence,annual_eligible,valid_until,administratively_suspended,paid_plan");
  const sub=rows[0];
  const freeAvailable=await rpc("ly_bill_free_available",scope)===true;
  if(!sub)return reply(200,{configured:false,active:false,free_available:freeAvailable,free_active:false});
  const freeActive=await rpc("ly_bill_free_active",{p_org:org})===true;
  const active=await rpc("ly_bill_active",{p_org:org});
  const price=async(plan,cadence)=>sub.room_count>0?await rpc("ly_bill_plan_amount",{p_plan:plan,p_units:sub.room_count,p_cadence:cadence,p_annual_eligible:sub.annual_eligible}):0;
  const currentPlan=sub.paid_plan??"legacy";
  const monthly=await price(currentPlan,"monthly"),annual=sub.annual_eligible?await price(currentPlan,"annual"):null;
  const quotes={access:{monthly:await price("access","monthly"),annual:sub.annual_eligible?await price("access","annual"):null},premium:{monthly:await price("premium","monthly"),annual:sub.annual_eligible?await price("premium","annual"):null}};
  const history=await rest("ly_bill_period?org_id=eq."+enc(org)+"&select=starts_at,ends_at,rooms,amount&order=starts_at.desc&limit=24");
  const refs=await rest("ly_bill_referral?parent_org=eq."+enc(org)+"&select=child_org,qualified_at,attached_at,first_intent,review_reason,invalidated_at&order=attached_at.desc");
  const members=[];for(const r of refs){const names=await rest("ly_auth_orgs?id=eq."+enc(r.child_org)+"&select=name");const first=r.first_intent?(await rest("ly_bill_intent?id=eq."+enc(r.first_intent)+"&org_id=eq."+enc(r.child_org)+"&select=cadence,status"))[0]:null;members.push({name:names[0]?.name??"—",attached_at:r.attached_at,qualified_at:r.qualified_at,cadence:first?.cadence??null,state:r.invalidated_at||first?.status==="refunded"?"invalidated":r.review_reason?"review":r.qualified_at?"qualified":"pending"})}
  const rewards=await rest("ly_bill_reward?parent_org=eq."+enc(org)+"&select=wave,state,earned_at,applied_at,child_orgs&order=wave.asc");
  const reminders=await rpc("ly_bill_reminder_inbox",scope);
  const eligible=members.filter(r=>r.state==="qualified").length;
  const allocated=new Set(rewards.flatMap(r=>r.child_orgs??[]));const progress=refs.filter(r=>r.qualified_at&&!r.invalidated_at&&!r.review_reason&&!allocated.has(r.child_org)).length;
  const publicRewards=rewards.map(({child_orgs,...r})=>r);
  return reply(200,{configured:true,active:active===true,rooms:sub.room_count,paid_rooms:sub.paid_rooms,free_available:freeAvailable,free_active:freeActive,management_active:active===true||freeActive,paid_plan:currentPlan,catalogue_version:"marginal-v1",plan_quotes:quotes,monthly_amount:monthly,annual_amount:annual,valid_until:sub.valid_until,cadence:sub.cadence,suspended:sub.administratively_suspended,history,referrals:{attached:refs.length,qualified:eligible,progress,members,rewards:publicRewards},reminders});
 }
 if(action==="billing_reminder_read"){if(typeof body.deadline!=="string"||!Number.isFinite(Date.parse(body.deadline)))deny();const read=await rpc("ly_bill_reminder_read",{...scope,p_deadline:new Date(body.deadline).toISOString()});return reply(read===true?200:409,{read:read===true})}
 if(action==="billing_create_intent"){
  if(!uuid.test(body.request_id??"")||!["monthly","annual"].includes(body.cadence)||!["mtn_momo","orange_money"].includes(body.channel))deny();
  if(body.plan!==undefined&&!["access","premium"].includes(body.plan))deny();
  const quote={...scope,p_cadence:body.cadence,p_channel:body.channel,p_request:body.request_id};
  const id=body.plan===undefined?await rpc("ly_bill_quote",quote):await rpc("ly_bill_quote_plan",{...quote,p_plan:body.plan});
  if(!uuid.test(id??""))return reply(409,{message:"Renouvellement indisponible."});
  const rows=await rest("ly_bill_intent?id=eq."+enc(id)+"&org_id=eq."+enc(org)+"&select=id,rooms,unit_price,cadence,amount,channel,status,plan,tariff_version");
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
