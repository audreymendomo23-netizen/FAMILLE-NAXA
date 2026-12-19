// Candidate API: reuse the N1 opaque-session contract. No service key on clients.
const hex=/^[0-9a-f]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const toHex=b=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
const digest=async s=>toHex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))));
const token=()=>toHex(crypto.getRandomValues(new Uint8Array(32)));
const isObject=v=>v&&typeof v==="object"&&!Array.isArray(v);
const text=(v,max=160)=>typeof v==="string"&&v.trim().length>0&&v.length<=max?v.trim():null;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function invalid(){throw new Error("INVALID_INPUT")}
function id(v){if(typeof v!=="string"||!uuid.test(v))invalid();return v}
function choice(v,allowed){if(!allowed.includes(v))invalid();return v}
function feedbackPost(v){if(typeof v==="string"&&v.startsWith("sub:")&&uuid.test(v.slice(4)))return "sub:"+v.slice(4).toLowerCase();return choice(v,["kitchen","bar","snack","service","counter","cash"])}
function amount(v,min=0){if(!integer(v,min,2147483647))invalid();return v}
function lineItems(v){if(!Array.isArray(v)||!v.length||v.length>50)invalid();return v.map(x=>{if(!isObject(x)||!integer(x.qty,1,1000))invalid();if(x.note!==undefined&&(typeof x.note!=="string"||x.note.length>500))invalid();return {item_id:id(x.item_id),qty:x.qty,...(x.note?{note:x.note.trim()}: {}),...(x.choices===undefined?{}:{choices:formulaChoices(x.choices)})}})}
function formulaChoices(v){if(!Array.isArray(v)||v.length>10)invalid();return v.map(x=>{if(!isObject(x))invalid();return {group_id:id(x.group_id),component_id:id(x.component_id)}})}
// NAXA src/lib/promoteurPaymentSms.ts: deterministic Orange Money and MTN MoMo formats.
function normalizePaymentSms(raw) {
  if (typeof raw !== "string" || raw.trim().length < 12 || raw.length > 8000) invalid();
  const value = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  if (/\b(?:otp|pin|code (?:secret|confidentiel|de verification|a usage unique))\s*(?:(?:est|is)\s*)?[:=-]?\s*\d+\b/.test(value)) invalid();
  return value;
}

function paymentSmsAmount(raw) {
  const value = raw.trim();
  // Accept whole FCFA with optional consistent thousands grouping.
  if (!/^(?:\d+|[1-9]\d{0,2}([ .,])\d{3}(?:\1\d{3})*)$/.test(value)) invalid();
  return amount(Number(value.replace(/[ .,]/g, "")), 1);
}

function paymentSmsReference(raw) {
  const reference = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z0-9]{5,120}$/.test(reference)) invalid();
  return reference;
}

function paymentSmsProviderTime(raw) {
  const localTime = raw.replace(" ", "T");
  const calendarCheck = new Date(localTime + "Z");
  if (!Number.isFinite(calendarCheck.getTime()) || calendarCheck.toISOString().slice(0, 19) !== localTime) invalid();
  return new Date(localTime + "+01:00").toISOString();
}

function parseMerchantSms(raw, channel, sender) {
  if (sender !== (channel === "orange_money" ? "OrangeMoney" : "MobileMoney")) invalid();
  const value = normalizePaymentSms(raw);
  if (channel === "orange_money") {
    const match = value.match(/payment de ([0-9]{8,15})\s+.+?\s+par ([0-9]{8,15})\s+.+?\s+reussi[.]?\s+informations detaillees:\s*id transaction:\s*([a-z0-9.]+),\s*montant transaction:\s*([0-9][0-9 .,]*)\s*fcfa\b/);
    if (!match || match[1].length < 9 || match[2].length < 9) invalid();
    return {
      p_channel: channel, p_reference: paymentSmsReference(match[3]), p_amount: paymentSmsAmount(match[4]),
      p_payer_tail: match[2].slice(-9), p_merchant_tail: match[1].slice(-9), p_provider_at: null,
    };
  }
  const match = value.match(/(?:vous avez recu|you have received) ([0-9][0-9 .,]*)\s*(?:xaf|fcfa)\s+(?:de|from)\s+.+?\(([0-9]{8,15})\)\s+(?:sur votre compte mobile money|to your mobile money account)\s+(?:a|at)\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})(?=$|\s|[.,;](?:\s|$))/);
  const reference = value.match(/(?:financial transaction id|identifiant de transaction financiere)\s*:\s*([a-z0-9-]+)(?=$|\s|[.,;](?:\s|$))/);
  if (!match || !reference || match[2].length < 9) invalid();
  return {
    p_channel: channel, p_reference: paymentSmsReference(reference[1]), p_amount: paymentSmsAmount(match[1]),
    p_payer_tail: match[2].slice(-9), p_merchant_tail: null, p_provider_at: paymentSmsProviderTime(match[3]),
  };
}

function parsePayerSms(raw, channel) {
  const value = normalizePaymentSms(raw);
  if (channel === "orange_money") {
    const match = value.match(/paiement de (.+?) reussi par ([0-9]{8,15})\s+[^.]*[.]?\s*id transaction:\s*([a-z0-9.]+),\s*montant:\s*([0-9][0-9 .,]*)\s*fcfa\b/);
    if (!match || match[2].length < 9) invalid();
    return {
      channel, amount: paymentSmsAmount(match[4]), reference: paymentSmsReference(match[3]),
      payer_tail: match[2].slice(-9), merchant_tail: null, occurred_at: null,
    };
  }
  const match = value.match(/(?:votre paiement de|your payment(?: of)?)\s+([0-9][0-9 .,]*)\s*(?:xaf|fcfa)\s+(?:a|to)\s+.+?\(([0-9]{8,15})\)\s+(?:a ete finalise a|was (?:successfully )?completed at|was successful at)\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})(?=$|\s|[.,;](?:\s|$))/);
  const reference = value.match(/(?:identifiant de transaction financiere|financial transaction id)\s*:\s*([a-z0-9-]+)(?=$|\s|[.,;](?:\s|$))/);
  if (!match || !reference || match[2].length < 9) invalid();
  return {
    channel, amount: paymentSmsAmount(match[1]), reference: paymentSmsReference(reference[1]),
    payer_tail: null, merchant_tail: match[2].slice(-9), occurred_at: paymentSmsProviderTime(match[3]),
  };
}
const collaborationActions=new Set(["collaboration_participants","collaboration_revoke","collaboration_review_list","collaboration_review_release","collaboration_intent_prepare","collaboration_intent_resume","collaboration_intent_list","collaboration_recover","collaboration_collection_status","collaboration_collection_history","guest_collaboration_bill","collaboration_bill","collaboration_collect","guest_collaboration_admission","guest_collaboration_select","collaboration_activate","collaboration_approve"]);
const publicActions=new Set(["guest_grillad_ticket","guest_design","guest_menu_photo","guest_collaboration_bill","guest_collaboration_admission","guest_collaboration_select","guest_open","guest_menu","guest_order_create","guest_order_read","guest_receipt","guest_feedback","guest_served","guest_post_feedback","guest_support_read","guest_support_create","guest_loyalty_attach","guest_delivery_payment"]);
// Accept only bounded JPEG avatar bytes; clients re-encode to a square, stripping source metadata.
// Never accept an external URL, SVG, caller-selected member, or arbitrary image format.
function cutoutPng(v){
 if(typeof v!=="string"||v.length>465336||v.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(v))invalid();
 let s;try{s=atob(v)}catch{invalid()}
 if(s.length<45||s.length>349000||s.slice(0,8)!=="\x89PNG\r\n\x1a\n")invalid();
 const u32=i=>s.charCodeAt(i)*16777216+s.charCodeAt(i+1)*65536+s.charCodeAt(i+2)*256+s.charCodeAt(i+3);
 let idat=false,end=false;
 for(let i=8;i+12<=s.length;){const n=u32(i),type=s.slice(i+4,i+8);if(n>s.length-i-12)invalid();
  if(i===8){if(type!=="IHDR"||n!==13||u32(i+8)!==256||u32(i+12)!==256||s.charCodeAt(i+16)!==8||s.charCodeAt(i+17)!==6||s.charCodeAt(i+18)!==0||s.charCodeAt(i+19)!==0||s.charCodeAt(i+20)!==0)invalid();}
  else if(type==="IDAT")idat=true;else if(type==="IEND"){if(n!==0||!idat||i+12!==s.length)invalid();end=true;break;}
  else if(!["sRGB","pHYs","gAMA","cHRM","cICP"].includes(type))invalid();
  i+=12+n;
 }if(!end)invalid();return v;
}
function profilePhoto(v,width=384,height=384){
 if(typeof v!=="string"||v.length>349528||!/^[A-Za-z0-9+/]+={0,2}$/.test(v)||v.length%4!==0)invalid();
 let bytes;try{bytes=atob(v)}catch{invalid()}
 if(bytes.length<16||bytes.length>262144||bytes.charCodeAt(0)!==255||bytes.charCodeAt(1)!==216||bytes.charCodeAt(bytes.length-2)!==255||bytes.charCodeAt(bytes.length-1)!==217)invalid();
 let dimensions=false;
 for(let i=2;i<bytes.length-4;){
  if(bytes.charCodeAt(i++)!==255)invalid();
  while(bytes.charCodeAt(i)===255)i++;
  const marker=bytes.charCodeAt(i++);
  if(marker===218){if(!dimensions)invalid();return v}
  if(marker===217||marker===216||marker===0||marker===1||(marker>=208&&marker<=215))invalid();
  if(i+2>bytes.length)invalid();
  const n=bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1);
  if(n<2||i+n>bytes.length-2)invalid();
  // Reject app metadata except JFIF/JFXX (APP0), which encoders may include.
  if(marker>=225&&marker<=239||marker===254)invalid();
  if([192,193,194].includes(marker)){
   if(n<8||dimensions)invalid();
   const h=bytes.charCodeAt(i+3)*256+bytes.charCodeAt(i+4),w=bytes.charCodeAt(i+5)*256+bytes.charCodeAt(i+6);
   if(w!==width||h!==height)invalid();dimensions=true;
  }
  i+=n;
 }
 invalid();
}

const professionalActions=new Set(["dsf_access","dsf_receipt","site_design_read","site_design_write","staff_receipt_document","specialist_receipt_snapshot","specialist_receipt_submit","specialist_receipt_decide","collaboration_participants","collaboration_revoke","collaboration_review_list","collaboration_review_release","sales_workspace","sales_assign","sales_followup","sales_followup_complete","accountant_workspace","experience_multisite","specialist_count_snapshot","specialist_count_submit","specialist_count_decide","specialist_task_advance","specialist_workspace","specialist_grant","experience_context","collaboration_intent_prepare","collaboration_intent_resume","collaboration_intent_list","collaboration_recover","collaboration_collection_status","collaboration_collection_history","collaboration_bill","collaboration_collect","collaboration_activate","collaboration_approve","own_history","own_preferences","quote","referral_claim","snapshot","mode","menu_add","table_create","table_open","table_close","order_create","line_advance","delay","cancel","cash_open","cash_record","cash_close","cash_desks_snapshot","cash_desk_add","cash_desk_open","cash_record_mixed","split_snapshot","split_collect","cash_outflows_snapshot","cash_outflow_record","treasury_snapshot","treasury_reconcile","commercial_snapshot","credit_note_record","sale_return_record","erp_snapshot","ledger_snapshot","ledger_mapping_snapshot","ledger_mapping_set","ledger_post_mapped","ledger_account_add","ledger_post","ledger_post_split","ledger_correct","ledger_classify","ledger_statement","ledger_group_statement","ledger_close","ingredient_add","lot_receive","conversion_add","lot_receive_converted","recipe_define","recipe_revise","direct_sale_set","direct_sale_snapshot","produce","intermediate_snapshot","intermediate_convert","offline_erp_apply","erp_review_snapshot","erp_review_discard","braise_snapshot","weighted_rule_set","weighted_produce","weighted_snapshot","braise_measure","braise_discard","preparation_expiry_snapshot","preparation_expiry_set","preparation_expiry_discard","expense_record","finance_documents_snapshot","finance_backup_manifest","finance_backup_export","finance_backup_restore","business_backup_snapshot","business_backup_preview","business_backup_restore","finance_document_add","finance_document_read","finance_document_review","supplier_add","purchase_create","purchase_batch_create","purchase_create_converted","purchase_receive_converted","purchase_conversion_snapshot","purchase_receive","supplier_pay","count_lot","erp_control_snapshot","erp_control_set","purchase_decide","purchase_receive_checked","expense_submit","expense_decide","expense_apply","supplier_return_snapshot","supplier_return","supplier_refund","tax_snapshot","tax_rule_set","tax_report","inventory_gain_snapshot","inventory_gain_request","inventory_gain_decide","procurement_snapshot","customer_add","customer_attach","followup_create","followup_complete","crm_snapshot","credit_snapshot","credit_account_add","credit_authorize","credit_collect","credit_limit_revise","credit_followup","transfer_snapshot","prepared_transfer_snapshot","prepared_transfer_request","prepared_transfer_decide","prepared_transfer_dispatch","prepared_transfer_receive","transfer_request","transfer_decide","transfer_dispatch","transfer_receive","container_account","container_move","container_snapshot","container_finance_record","pilotage","zone_add","table_config","reserve_table","reservation_transition","catalog_update","floor_snapshot","station_grant","substation_configure","substation_assign","substation_grant","substation_snapshot","station_snapshot","station_availability","table_bill","table_rotate_qr","formula_define","formula_snapshot","group_pay","pickup_create","waitlist_add","waitlist_transition","category_set","catalog_channels","price_schedule","catalog_rules","formula_groups_define","capacity_set","capacity_snapshot","order_priority","call_number","operational_grant","bill_transfer","station_limit","catalog_base_set","station_window","no_show","order_support_snapshot","order_support_reply","attendance_record","attendance_snapshot","workspace_snapshot","workspace_write","loyalty_snapshot","loyalty_write","connection_snapshot","connection_write","hr_snapshot","hr_write"]);
export function createBusinessGateway({rpc,origins,allowGuestOpen=false,allowCollaborationCandidate=false,allowExperienceCandidate=false}){
 if(typeof rpc!=="function"||!Array.isArray(origins))throw Error("CONFIGURATION");
 return async req=>{
  const origin=req.headers.get("origin"),action=new URL(req.url).pathname.split("/").pop();
  const permitted=origin&&origins.includes(origin);
  const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin",...(permitted?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,content-type","Access-Control-Allow-Methods":"POST,OPTIONS"}:{})};
  const result=(status,body)=>new Response(JSON.stringify(body),{status,headers});
  if(origin&&!permitted)return result(403,{error:"DENIED"});
  if(req.method==="OPTIONS")return new Response(null,{status:permitted?204:403,headers});
  if(req.method!=="POST"||!req.headers.get("content-type")?.startsWith("application/json")||(!professionalActions.has(action)&&!publicActions.has(action)&&action!=="sms_delivery_receive"))return result(403,{error:"DENIED"});
  if(["dsf_access","dsf_receipt","site_design_read","site_design_write","staff_receipt_document","guest_design","guest_menu_photo","specialist_receipt_snapshot","specialist_receipt_submit","specialist_receipt_decide","sales_workspace","sales_assign","sales_followup","sales_followup_complete","accountant_workspace","experience_multisite","specialist_count_snapshot","specialist_count_submit","specialist_count_decide","specialist_task_advance","experience_context","specialist_workspace","specialist_grant"].includes(action)&&allowExperienceCandidate!==true)return result(403,{error:"DENIED"});
  if(collaborationActions.has(action)&&allowCollaborationCandidate!==true)return result(403,{error:"DENIED"});
  try{
   const raw=await req.text();if(raw.length>(["business_backup_preview","business_backup_restore"].includes(action)?12000000:["finance_document_add","finance_backup_restore"].includes(action)?2800000:action==="site_design_write"?467000:action==="own_preferences"?351000:16000))invalid();const b=JSON.parse(raw);if(!isObject(b)||b.app_id!=="ZIPPLE")invalid();
   if(action==="sms_delivery_receive"){
    // Native-only endpoint; sender label is a parser filter, device credential is the authentication boundary.
    if(origin)return result(403,{error:"DENIED"});
    const bearer=req.headers.get("authorization")??"";
    if(!bearer.startsWith("Receiver ")||!hex.test(bearer.slice(9)))return result(401,{error:"DENIED"});
    const channel=choice(b.channel,["mtn_momo","orange_money"]),parsed=parseMerchantSms(b.sms,channel,b.sender);
    const data=await rpc("zp_delivery_receive_sms",{p_device_hash:await digest(bearer.slice(9)),...parsed,p_sms_hash:await digest(b.sms)});
    return result(200,{data});
   }
   if(publicActions.has(action)){
    if(!permitted)return result(403,{error:"DENIED"});
    if(action==="guest_open"){
     // Explicit activation only; persisted N1-style rate guard runs in a separate RPC transaction.
     if(!allowGuestOpen)return result(503,{error:"GUEST_OPEN_NOT_CONFIGURED"});
     if(typeof b.qr!=="string"||!hex.test(b.qr))invalid();
     const qrHash=await digest(b.qr);if(b.delivery===true){const guest=token();const menu=await rpc("zp_delivery_public",{p_action:"open",p_qr_hash:qrHash,p_guest_hash:await digest(guest),p_payload:{}});return result(200,{guest_token:guest,menu})}if(await rpc("zp_guest_open_guard",{p_qr_hash:qrHash})!==true)return result(429,{error:"GUEST_OPEN_LIMIT_OR_UNAVAILABLE"});
     const guest=token();await rpc("zp_open_guest",{p_qr_hash:qrHash,p_guest_hash:await digest(guest)});
     const menu=await rpc("zp_guest_menu",{p_guest_hash:await digest(guest)});
     if(!menu)return result(403,{error:"DENIED"});
     return result(200,{guest_token:guest,menu});
    }
    const bearer=req.headers.get("authorization")??"";if(!bearer.startsWith("Guest ")||!hex.test(bearer.slice(6)))return result(401,{error:"DENIED"});
    const p_guest_hash=await digest(bearer.slice(6));let value;
    // C01 bridge: only a live ZIPPLE guest session and explicit consent can issue an independent partner ticket.
    // No ZIPPLE QR, guest credential, table ID or customer details are returned to GrillaD.
    if(action==="guest_grillad_ticket"){
     if(!allowGuestOpen)return result(503,{error:"GUEST_OPEN_NOT_CONFIGURED"});
     if(b.consent!==true||Object.keys(b).some(k=>!["app_id","consent"].includes(k)))invalid();
     let issued;try{issued=await rpc("grillad_zipple_issue_ticket",{p_guest_hash})}catch(e){
      if(["GRILLAD_PAIR_DENIED","GRILLAD_PARTNER_UNAVAILABLE","GRILLAD_TICKET_LIMIT"].includes(String(e?.message??"")))return result(403,{error:"PARTNER_UNAVAILABLE"});
      throw e;
     }
     if(!issued||typeof issued.ticket!=="string"||!hex.test(issued.ticket)||issued.ticket===bearer.slice(6)||typeof issued.expires_at!=="string"||!Number.isFinite(Date.parse(issued.expires_at))||Date.parse(issued.expires_at)<=Date.now()||Date.parse(issued.expires_at)>Date.now()+16*60*1000||!Number.isSafeInteger(issued.partner_count)||issued.partner_count<1)return result(503,{error:"PARTNER_UNAVAILABLE"});
     return result(200,{data:{url:"https://grillad.pages.dev/#table="+issued.ticket,expires_at:issued.expires_at,partner_count:issued.partner_count}});
    }
    if(action==="guest_collaboration_bill"){
     if(!allowGuestOpen||!allowCollaborationCandidate)return result(403,{error:"DENIED"});
     if(Object.keys(b).sort().join(",")!=="app_id")invalid();
     const data=await rpc("zp_collaboration_guest_bill",{p_guest_hash});
     if(data==null)return result(403,{error:"DENIED"});return result(200,{data});
    }
    if(action==="guest_collaboration_admission"||action==="guest_collaboration_select"){
     if(!allowGuestOpen||!allowCollaborationCandidate)return result(403,{error:"DENIED"});
     const expected=action==="guest_collaboration_select"&&b.mode!==undefined?"app_id,mode":"app_id";if(Object.keys(b).sort().join(",")!==expected)invalid();
     const data=action==="guest_collaboration_admission"?await rpc("zp_collaboration_guest_admission",{p_guest_hash}):await rpc("zp_collaboration_select_admitted",{p_guest_hash,p_mode:b.mode===undefined?null:choice(b.mode,["M1","M2","M3"])});
     if(data==null)return result(403,{error:"DENIED"});return result(200,{data});
    }
    if(b.delivery===true){
     if(!allowGuestOpen)return result(503,{error:"GUEST_OPEN_NOT_CONFIGURED"});
     if(action==="guest_delivery_payment"){
      const op=choice(b.operation,["options","intent","declare","status"]),p_public_request=id(b.order_id);
      if(op==="status"){const data=await rpc("zp_delivery_guest_payment",{p_guest_hash,p_public_request,p_action:op,p_payload:{}});if(data?.status==="waiting_for_merchant_sms"){try{const matched=await rpc("zp_delivery_guest_reconcile",{p_guest_hash,p_request:p_public_request});return result(200,{data:{status:matched.status}})}catch{/* Declaration remains durable; no invented success. */}}return result(200,{data})}
      let p_payload={};if(op==="intent")p_payload={channel:choice(b.channel,["mtn_momo","orange_money"])};
      if(op==="declare"){if(b.consent!==true)invalid();p_payload={...parsePayerSms(b.sms,choice(b.channel,["mtn_momo","orange_money"])),intent_id:id(b.intent_id),sms_hash:await digest(b.sms)};}
      const data=await rpc("zp_delivery_guest_payment",{p_guest_hash,p_public_request,p_action:op,p_payload});
      if(op==="declare"){try{const m=await rpc("zp_delivery_guest_reconcile",{p_guest_hash,p_request:p_public_request});return result(200,{data:{...data,status:m.status}})}catch{/* Persisted declaration remains unconfirmed. */}}
      return result(200,{data});
     }
     let p_action,p_payload;
     if(action==="guest_order_create"){if(b.consent!==true||!["gps","manual"].includes(b.location_method)||typeof b.lat!=="number"||typeof b.lng!=="number"||!Number.isFinite(b.lat)||!Number.isFinite(b.lng)||!integer(b.expected_subtotal_xaf,1,2147483647)||!integer(b.expected_fee_xaf,0,2147483647))invalid();if(b.location_method==="gps"&&(typeof b.accuracy_m!=="number"||!Number.isFinite(b.accuracy_m)||b.accuracy_m<0||b.accuracy_m>100)||b.location_method==="manual"&&b.accuracy_m!==null)invalid();p_action="create";p_payload={request_id:id(b.request_id),lines:lineItems(b.lines),lat:b.lat,lng:b.lng,accuracy_m:b.accuracy_m,location_method:b.location_method,expected_subtotal_xaf:b.expected_subtotal_xaf,expected_fee_xaf:b.expected_fee_xaf}}
     else if(action==="guest_order_read"||action==="guest_served"){p_action=action==="guest_served"?"confirm":"read";p_payload={order_id:id(b.order_id)};if(action==="guest_served"&&b.signature!==undefined){if(b.signature_consent!==true||!Array.isArray(b.signature)||JSON.stringify(b.signature).length>12000)invalid();p_payload.signature=b.signature;p_payload.signature_consent=true}}else return result(403,{error:"DENIED"});
     const data=await rpc("zp_delivery_public",{p_action,p_qr_hash:null,p_guest_hash,p_payload});return result(200,{data});
    }
    if(action==="guest_delivery_payment")return result(403,{error:"DENIED"});
    if(action==="guest_loyalty_attach"){if(b.consent!==true)invalid();const p_order=id(b.order_id),p_card=id(b.card),p_referral=b.referral? id(b.referral):null;if(await rpc("zp_guest_loyalty_guard",{p_guest_hash})!==true)return result(429,{error:"DENIED"});value=await rpc("zp_guest_loyalty_attach",{p_guest_hash,p_order,p_card,p_referral});}
    if(action==="guest_design"){if(Object.keys(b).sort().join(",")!=="app_id")invalid();value=await rpc("zp_guest_design",{p_guest_hash});}
    if(action==="guest_menu_photo"){if(Object.keys(b).sort().join(",")!=="app_id,item_id")invalid();value=await rpc("zp_guest_menu_photo",{p_guest_hash,p_item:id(b.item_id)});}
    if(action==="guest_menu")value=await rpc("zp_guest_menu",{p_guest_hash});
    if(action==="guest_order_create")value=await rpc("zp_create_order",{p_access:null,p_guest_hash,p_site:id(b.site_id),p_channel:b.channel===undefined?"table":choice(b.channel,["table","counter"]),p_table_session:id(b.table_session_id),p_request:id(b.request_id),p_lines:lineItems(b.lines)});
    if(action==="guest_order_read")value=await rpc("zp_guest_order",{p_guest_hash,p_order:id(b.order_id)});
    if(action==="guest_receipt")value=await rpc("zp_guest_receipt",{p_guest_hash,p_order:id(b.order_id)});
    if(action==="guest_support_read")value=await rpc("zp_guest_support_read",{p_guest_hash,p_order:id(b.order_id)});
    if(action==="guest_support_create"){if(!text(b.message,500)||text(b.message,500).length<3)invalid();value=await rpc("zp_guest_support_create",{p_guest_hash,p_order:id(b.order_id),p_message:text(b.message,500)})}
    if(action==="guest_served")value=await rpc("zp_guest_served",{p_guest_hash,p_order:id(b.order_id)});
    if(action==="guest_post_feedback"){if(!Array.isArray(b.ratings)||b.ratings.length<1||b.ratings.length>100)invalid();value=await rpc("zp_guest_post_feedback",{p_guest_hash,p_order:id(b.order_id),p_ratings:b.ratings.map(x=>{if(!isObject(x)||!integer(x.rating,1,5))invalid();return {post:feedbackPost(x.post),rating:x.rating}})})}
    if(action==="guest_feedback"){if(!integer(b.rating,1,5)||typeof b.comment!=="string"||b.comment.length>1000)invalid();if(b.ratings!==undefined||b.reason!==undefined){if(!Array.isArray(b.ratings)||b.ratings.length>100)invalid();value=await rpc("zp_feedback_complete",{p_guest_hash,p_order:id(b.order_id),p_rating:b.rating,p_comment:b.comment,p_reason:b.reason?choice(b.reason,["wait","accuracy","quality","temperature","presentation","welcome","other"]):null,p_ratings:b.ratings.map(x=>{if(!isObject(x)||!integer(x.rating,1,5))invalid();return {post:feedbackPost(x.post),rating:x.rating}})})}else value=await rpc("zp_submit_feedback",{p_guest_hash,p_order:id(b.order_id),p_rating:b.rating,p_comment:b.comment})}
    if(value==null)return result(403,{error:"DENIED"});return result(200,{data:value});
   }
   const bearer=req.headers.get("authorization")??"";if(!bearer.startsWith("Bearer ")||!hex.test(bearer.slice(7)))return result(401,{error:"DENIED"});
   const scope={p_access:await digest(bearer.slice(7)),p_site:id(b.site_id)};let name,args,value;
   switch(action){
    case "dsf_access":{
      if(!["app_id,member_id,site_id","app_id,enabled,member_id,site_id"].includes(Object.keys(b).sort().join(","))||("enabled" in b&&typeof b.enabled!=="boolean"))invalid();
      name="zp_dsf_access";args={...scope,p_member:id(b.member_id),p_enabled:b.enabled??null};break;
    }
    case "dsf_receipt":{
      const fields=Object.keys(b).sort().join(",");
      const write=fields==="app_id,expected,pdf,regime,site_id,workbook,year";
      if((!write&&fields!=="app_id,regime,site_id,year")||!integer(b.year,1000,9999))invalid();
      if(write&&(!integer(b.expected,0,2147483646)||typeof b.pdf!=="string"||typeof b.workbook!=="string"||!hex.test(b.pdf)||!hex.test(b.workbook)||b.pdf===b.workbook))invalid();
      name="zp_dsf_receipt";args={...scope,p_year:b.year,p_regime:choice(b.regime,["Normal","SMT"]),p_expected:b.expected??null,p_workbook:b.workbook??null,p_pdf:b.pdf??null};break;
    }
    case "quote":name="zp_quote_intent";args={...scope,p_plan:choice(b.plan,["ACCESS","PREMIUM"]),p_cadence:choice(b.cadence,["monthly","annual"]),p_provider:choice(b.provider,["mtn_momo","orange_money"]),p_request:id(b.request_id)};break;
    case "referral_claim":name="zp_claim_referral";args=scope;break;
    case "hr_snapshot":name="zp_hr_snapshot";args=scope;break;
    case "hr_write":{const op=choice(b.operation,["submit","decide"]);if(!isObject(b.payload)||JSON.stringify(b.payload).length>4000)invalid();name="zp_hr_write";args={...scope,p_action:op,p_request:id(b.request_id),p_payload:b.payload};break;}
    case "loyalty_snapshot":name="zp_loyalty_snapshot";args=scope;break;
    case "loyalty_write":{const op=choice(b.operation,["configure","issue_code","revoke_code","apply_code","claim_receipt","benefit_configure","redeem","restore","issue_card","revoke_card"]);if(!isObject(b.payload)||JSON.stringify(b.payload).length>4000)invalid();name="zp_loyalty_write";args={...scope,p_action:op,p_request:id(b.request_id),p_payload:b.payload};break;}
    case "connection_snapshot":name="zp_connection_snapshot";args={...scope,p_page:choice(b.page,["delivery","connections","missions"])};break;
    case "connection_write":{const op=choice(b.operation,["zone_save","courier_set","request_link","cancel_link","mission_create","mission_prepare","mission_assign","mission_step","mission_cancel","mission_close","zone_public","zone_public_off","mission_from_request","request_decline","mission_claim","mission_accept_order","mission_cash_declare","mission_report_issue","mission_resolve_issue","mission_location","fee_tax_rule_set"]);if(!isObject(b.payload)||JSON.stringify(b.payload).length>4000)invalid();name="zp_connection_write";args={...scope,p_action:op,p_request:id(b.request_id),p_payload:b.payload};break;}
    case "own_history":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_own_history";args=scope;break;
    case "site_design_read":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_site_design_read";args=scope;break;
    case "staff_receipt_document":if(Object.keys(b).sort().join(",")!=="app_id,order_id,site_id")invalid();name="zp_staff_receipt_document";args={...scope,p_order:id(b.order_id)};break;
    case "site_design_write":{
     const op=choice(b.operation,["settings","logo","cover","remove_logo","remove_cover","photo","remove_photo","cutout","remove_cutout"]);
     const keys=Object.keys(b).sort().join(",");const expected=op==="settings"?"accent,app_id,operation,primary,revision,site_id,style":["photo","cutout"].includes(op)?"app_id,image,item_id,operation,revision,site_id":["remove_photo","remove_cutout"].includes(op)?"app_id,item_id,operation,revision,site_id":op==="logo"||op==="cover"?"app_id,image,operation,revision,site_id":"app_id,operation,revision,site_id";
     if(keys!==expected||!integer(b.revision,0,2147483646)||op==="settings"&&(!/^#[0-9a-f]{6}$/i.test(b.primary)||!/^#[0-9a-f]{6}$/i.test(b.accent)))invalid();
     name="zp_site_design_write";args={...scope,p_revision:b.revision,p_op:op,p_primary:op==="settings"?b.primary:null,p_accent:op==="settings"?b.accent:null,p_style:op==="settings"?choice(b.style,["classic","visual","express"]):null,p_image:op==="cutout"?cutoutPng(b.image):["logo","cover","photo"].includes(op)?profilePhoto(b.image,op==="logo"?384:768,op==="logo"?384:432):null,p_item:["photo","remove_photo","cutout","remove_cutout"].includes(op)?id(b.item_id):null};break;
    }
    case "own_preferences":{
     const op=choice(b.operation,["get","put_photo","delete_photo","set_accessibility"]);
     const keys=Object.keys(b).sort().join(",");
     const expected=op==="put_photo"?"app_id,operation,photo,site_id":op==="set_accessibility"?"app_id,large_text,operation,site_id":"app_id,operation,site_id";
     if(keys!==expected||op==="set_accessibility"&&typeof b.large_text!=="boolean")invalid();
     name="zp_own_preferences";args={...scope,p_op:op,p_photo:op==="put_photo"?profilePhoto(b.photo):null,p_large_text:op==="set_accessibility"?b.large_text:null};break;
    }
    case "workspace_snapshot":name="zp_workspace_snapshot";args={...scope,p_page:choice(b.page,["profile","tickets","notifications","team","planning","objectives","training","incidents","intelligence"])};break;
    case "workspace_write":{const a=choice(b.operation,["profile_save","professional_referral_issue","professional_referral_attach","team_save","work_create","work_reply","work_state","work_claim","inbox_read","inbox_archive","inbox_preferences","support_forward"]);if(!isObject(b.payload)||JSON.stringify(b.payload).length>4000)invalid();name="zp_workspace_write";args={...scope,p_action:a,p_request:id(b.request_id),p_payload:b.payload};break;}
    case "specialist_receipt_snapshot":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_specialist_receipt_snapshot";args=scope;break;
    case "specialist_receipt_submit":if(Object.keys(b).sort().join(",")!=="app_id,expires_on,label,observation,purchase_id,qty_milli,request_id,site_id"||!integer(b.qty_milli,1,1000000000)||!text(b.label,100)||text(b.observation,500).length<5||!(b.expires_on===null||typeof b.expires_on==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(b.expires_on)))invalid();name="zp_specialist_receipt_submit";args={...scope,p_purchase:id(b.purchase_id),p_request:id(b.request_id),p_qty:b.qty_milli,p_label:text(b.label,100),p_expires:b.expires_on,p_observation:text(b.observation,500)};break;
    case "specialist_receipt_decide":if(Object.keys(b).sort().join(",")!=="app_id,decision,evidence,proposal_id,site_id"||text(b.evidence,500).length<5)invalid();name="zp_specialist_receipt_decide";args={...scope,p_proposal:id(b.proposal_id),p_decision:choice(b.decision,["accepted","rejected"]),p_evidence:text(b.evidence,500)};break;
    case "specialist_count_snapshot":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_specialist_count_snapshot";args=scope;break;
    case "specialist_count_submit":if(Object.keys(b).sort().join(",")!=="app_id,counted_milli,expected_milli,lot_id,reason,request_id,site_id"||!integer(b.expected_milli,0,1000000000)||!integer(b.counted_milli,0,1000000000)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_specialist_count_submit";args={...scope,p_lot:id(b.lot_id),p_request:id(b.request_id),p_expected:b.expected_milli,p_counted:b.counted_milli,p_reason:text(b.reason,500)};break;
    case "specialist_count_decide":if(Object.keys(b).sort().join(",")!=="app_id,count_id,decision,evidence,site_id"||!text(b.evidence,500)||text(b.evidence,500).length<5)invalid();name="zp_specialist_count_decide";args={...scope,p_count:id(b.count_id),p_decision:choice(b.decision,["approved","rejected"]),p_evidence:text(b.evidence,500)};break;
    case "specialist_task_advance":if(Object.keys(b).sort().join(",")!=="app_id,expected_state,note,request_id,role,site_id,work_id"||!text(b.note,1000)||text(b.note,1000).length<5)invalid();name="zp_specialist_task_advance";args={...scope,p_role:choice(b.role,["plonge","security"]),p_work:id(b.work_id),p_request:id(b.request_id),p_expected:choice(b.expected_state,["open","in_progress"]),p_note:text(b.note,1000)};break;
    case "accountant_workspace":
    case "experience_multisite":if(Object.keys(b).sort().join(",")!=="app_id,from,site_id,to"||typeof b.from!=="string"||typeof b.to!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.from)||!/^\d{4}-\d{2}-\d{2}$/.test(b.to))invalid();name=action==="accountant_workspace"?"zp_accountant_workspace":"zp_experience_multisite";args={...scope,p_from:b.from,p_to:b.to};break;
    case "sales_workspace":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_sales_workspace";args=scope;break;
    case "sales_assign":if(Object.keys(b).sort().join(",")!=="app_id,customer_id,enabled,member_id,site_id"||typeof b.enabled!=="boolean")invalid();name="zp_sales_assign";args={...scope,p_member:id(b.member_id),p_customer:id(b.customer_id),p_enabled:b.enabled};break;
    case "sales_followup":if(Object.keys(b).sort().join(",")!=="app_id,channel,customer_id,due_on,request_id,site_id,title"||!text(b.title)||typeof b.due_on!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.due_on))invalid();name="zp_sales_followup";args={...scope,p_customer:id(b.customer_id),p_request:id(b.request_id),p_title:text(b.title),p_channel:choice(b.channel,["telephone","whatsapp","in_person"]),p_due:b.due_on};break;
    case "sales_followup_complete":if(Object.keys(b).sort().join(",")!=="app_id,followup_id,site_id")invalid();name="zp_sales_followup_complete";args={...scope,p_followup:id(b.followup_id)};break;
    case "specialist_workspace":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_specialist_workspace";args=scope;break;
    case "specialist_grant":if(Object.keys(b).sort().join(",")!=="app_id,enabled,member_id,role,site_id"||typeof b.enabled!=="boolean")invalid();name="zp_specialist_grant";args={...scope,p_member:id(b.member_id),p_role:choice(b.role,["stock","plonge","security","accountant","sales"]),p_enabled:b.enabled};break;
    case "experience_context":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_experience_context";args=scope;break;
    case "snapshot":name="zp_business_snapshot";args=scope;break;
    case "order_support_snapshot":name="zp_order_support_snapshot";args=scope;break;
    case "order_support_reply":if(!text(b.reply,500)||text(b.reply,500).length<3)invalid();name="zp_order_support_reply";args={...scope,p_order:id(b.order_id),p_reply:text(b.reply,500)};break;
    case "mode":if(typeof b.bar!=="boolean"||typeof b.delivery!=="boolean")invalid();name="zp_site_mode";args={...scope,p_space:choice(b.space,["restaurant","snack_bar"]),p_bar:b.bar,p_delivery:b.delivery};break;
    case "menu_add":if(!text(b.name))invalid();name="zp_add_menu_item";args={...scope,p_name:text(b.name),p_post:choice(b.post,["kitchen","bar","snack"]),p_price:amount(b.price_xaf,1),p_qty:amount(b.qty)};break;
    case "table_create":{if(!text(b.label,80))invalid();const qr=token();value=await rpc("zp_manage_table",{...scope,p_label:text(b.label,80),p_qr_hash:await digest(qr)});return result(200,{data:{id:value,qr}})}
    case "pickup_create":{if(!text(b.label,80))invalid();const qr=token();value=await rpc("zp_pickup_create",{...scope,p_label:text(b.label,80),p_hash:await digest(qr)});return result(200,{data:{id:value,qr}})}
    case "table_rotate_qr":{const qr=token();const table=id(b.table_id);await rpc("zp_table_rotate_qr",{...scope,p_table:table,p_hash:await digest(qr)});return result(200,{data:{id:table,qr}})}
    case "table_open":name="zp_open_table";args={...scope,p_table:id(b.table_id)};break;
    case "table_close":name="zp_close_table";args={...scope,p_table_session:id(b.table_session_id)};break;
    case "order_create":name="zp_create_order";args={...scope,p_guest_hash:null,p_channel:choice(b.channel,["table","counter","takeaway"]),p_table_session:b.table_session_id==null?null:id(b.table_session_id),p_request:id(b.request_id),p_lines:lineItems(b.lines)};break;
    case "line_advance":name="zp_advance_line";args={...scope,p_order:id(b.order_id),p_item:id(b.item_id),p_next:choice(b.next,["preparing","ready","served"])};break;
    case "delay":if(!integer(b.minutes,1,240)||!text(b.reason,500)||b.reason.trim().length<5)invalid();name="zp_delay_explain";args={...scope,p_order:id(b.order_id),p_minutes:b.minutes,p_reason:text(b.reason,500)};break;
    case "cancel":if(!text(b.reason,500)||b.reason.trim().length<5)invalid();name="zp_cancel_unprepared_order";args={...scope,p_order:id(b.order_id),p_reason:text(b.reason,500)};break;
    case "cash_desks_snapshot":name="zp_cash_desks_snapshot";args=scope;break;
    case "cash_desk_add":if(!text(b.label,100)||text(b.label,100).length<2)invalid();name="zp_cash_desk_add";args={...scope,p_label:text(b.label,100),p_member:id(b.member_id)};break;
    case "cash_desk_open":name="zp_cash_desk_open";args={...scope,p_desk:id(b.desk_id),p_opening:amount(b.opening_xaf)};break;
    case "split_snapshot":name="zp_split_snapshot";args=scope;break;
    case "split_collect":if(!Array.isArray(b.allocations)||b.allocations.length>100)invalid();name="zp_split_collect";args={...scope,p_cash:id(b.cash_id),p_order:id(b.order_id),p_request:id(b.request_id),p_payer:text(b.payer,80),p_amount:amount(b.amount_xaf,1),p_method:choice(b.method,["cash","mtn_momo","orange_money","bank","card"]),p_reference:b.method==="cash"?null:text(b.reference,160),p_allocations:b.allocations.map(x=>{if(!isObject(x)||!integer(x.line_no,1,9999)||!integer(x.qty,1,9999))invalid();return {line_no:x.line_no,qty:x.qty}})};break;
    case "cash_record_mixed":if(!Array.isArray(b.tenders)||b.tenders.length<2||b.tenders.length>5)invalid();name="zp_record_mixed_sale";args={...scope,p_cash:id(b.cash_id),p_order:id(b.order_id),p_request:id(b.request_id),p_tenders:b.tenders.map(x=>{if(!isObject(x))invalid();const method=choice(x.method,["cash","mtn_momo","orange_money","bank","card"]);return {method,amount_xaf:amount(x.amount_xaf,1),reference:method==="cash"?null:text(x.reference,160)}})};break;
    case "commercial_snapshot":name="zp_commercial_snapshot";args=scope;break;
    case "credit_note_record":if(!text(b.reason,500)||text(b.reason,500).length<5||!(b.reference==null||text(b.reference,160)))invalid();name="zp_credit_note_record";args={...scope,p_sale:id(b.sale_id),p_request:id(b.request_id),p_payment:b.payment_id==null?null:id(b.payment_id),p_cash:b.cash_id==null?null:id(b.cash_id),p_amount:amount(b.amount_xaf,1),p_reference:b.reference==null?null:text(b.reference,160),p_reason:text(b.reason,500)};break;
    case "sale_return_record":if(!integer(b.qty,1,100000)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_sale_return_record";args={...scope,p_receipt:id(b.receipt_id),p_item:id(b.item_id),p_request:id(b.request_id),p_qty:b.qty,p_disposition:choice(b.disposition,["destroyed","quarantine","restock"]),p_lot:b.lot_id==null?null:id(b.lot_id),p_reason:text(b.reason,500)};break;
    case "treasury_snapshot":name="zp_treasury_snapshot";args=scope;break;
    case "treasury_reconcile":if(!text(b.proof,500)||text(b.proof,500).length<5)invalid();name="zp_treasury_reconcile";args={...scope,p_request:id(b.request_id),p_kind:choice(b.kind,["supplier_payment","container_finance","supplier_refund"]),p_source:id(b.source_id),p_cash:b.cash_id==null?null:id(b.cash_id),p_proof:text(b.proof,500)};break;
    case "cash_outflows_snapshot":name="zp_cash_outflows_snapshot";args=scope;break;
    case "cash_outflow_record":if(!text(b.reference,160)||text(b.reference,160).length<4||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_cash_outflow_record";args={...scope,p_cash:id(b.cash_id),p_request:id(b.request_id),p_kind:choice(b.kind,["expense","withdrawal","refund"]),p_source:b.source_id==null?null:id(b.source_id),p_method:choice(b.method,["cash","bank","mtn_momo","orange_money","card"]),p_amount:amount(b.amount_xaf,1),p_reference:text(b.reference,160),p_reason:text(b.reason,500)};break;
    case "cash_open":name="zp_open_cash";args={...scope,p_opening:amount(b.opening_xaf)};break;
    case "cash_record":name="zp_record_sale";args={...scope,p_cash:id(b.cash_id),p_order:id(b.order_id),p_request:id(b.request_id),p_method:choice(b.method,["cash","mtn_momo","orange_money","bank","card"]),p_amount:amount(b.amount_xaf,1),p_ref:b.reference==null?null:text(b.reference,160)};break;
    case "cash_close":name="zp_close_cash";args={...scope,p_cash:id(b.cash_id),p_counted:amount(b.counted_xaf)};break;
    case "erp_snapshot":name="zp_erp_snapshot";args=scope;break;
    case "ledger_snapshot":name="zp_ledger_snapshot";args=scope;break;
    case "ledger_mapping_snapshot":name="zp_ledger_mapping_snapshot";args=scope;break;
    case "ledger_mapping_set":if(!integer(b.expected_version,0,2147483646)||!text(b.journal,30)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_ledger_mapping_set";args={...scope,p_request:id(b.request_id),p_kind:choice(b.kind,["sale","credit_sale","credit_payment","sale_cost","purchase_receipt","supplier_payment","expense","inventory_loss","deposit_in","deposit_out","braise_loss","transfer_loss","prepared_transfer_loss","refund","withdrawal","prepared_expiry_loss","inventory_gain","credit_note","credit_refund","stock_return","supplier_return","supplier_refund"]),p_expected:b.expected_version,p_debit:id(b.debit_account),p_credit:id(b.credit_account),p_journal:text(b.journal,30),p_reason:text(b.reason,500)};break;
    case "ledger_post_mapped":if(!text(b.label,250)||text(b.label,250).length<5)invalid();name="zp_ledger_post_mapped";args={...scope,p_mapping:id(b.mapping_id),p_source:id(b.source_id),p_request:id(b.request_id),p_label:text(b.label,250)};break;
    case "ledger_account_add":if(!text(b.code,30)||!text(b.label)||text(b.label).length<2||!text(b.section,80)||text(b.section,80).length<2)invalid();name="zp_ledger_account_add";args={...scope,p_code:text(b.code,30),p_label:text(b.label),p_section:text(b.section,80)};break;
    case "ledger_post":if(!text(b.journal,30)||!text(b.label,250)||text(b.label,250).length<5)invalid();name="zp_ledger_post";args={...scope,p_kind:choice(b.kind,["sale","credit_sale","credit_payment","sale_cost","purchase_receipt","supplier_payment","expense","inventory_loss","deposit_in","deposit_out","braise_loss","transfer_loss","prepared_transfer_loss","refund","withdrawal","prepared_expiry_loss","inventory_gain","credit_note","credit_refund","stock_return","supplier_return","supplier_refund"]),p_source:id(b.source_id),p_request:id(b.request_id),p_journal:text(b.journal,30),p_debit:id(b.debit_account),p_credit:id(b.credit_account),p_label:text(b.label,250)};break;
    case "ledger_post_split":
    case "ledger_correct":{
     if(!Array.isArray(b.lines)||b.lines.length<2||b.lines.length>20||!text(action==="ledger_correct"?b.reason:b.label,250)||text(action==="ledger_correct"?b.reason:b.label,250).length<5)invalid();
     const lines=b.lines.map(x=>{if(!isObject(x)||typeof x.amount_xaf!=="string"||!/^[1-9][0-9]{0,17}$/.test(x.amount_xaf))invalid();return {account_id:id(x.account_id),side:choice(x.side,["debit","credit"]),amount_xaf:x.amount_xaf}});
     if(action==="ledger_correct"){name="zp_ledger_correct";args={...scope,p_entry:id(b.entry_id),p_request:id(b.request_id),p_reason:text(b.reason,250),p_lines:lines};}
     else {if(!text(b.journal,30))invalid();name="zp_ledger_post_split";args={...scope,p_kind:choice(b.kind,["sale","credit_sale","credit_payment","sale_cost","purchase_receipt","supplier_payment","expense","inventory_loss","deposit_in","deposit_out","braise_loss","transfer_loss","prepared_transfer_loss","refund","withdrawal","prepared_expiry_loss","inventory_gain","credit_note","credit_refund","stock_return","supplier_return","supplier_refund"]),p_source:id(b.source_id),p_request:id(b.request_id),p_journal:text(b.journal,30),p_label:text(b.label,250),p_lines:lines};}break;
    }
    case "ledger_classify":if(!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_ledger_classify";args={...scope,p_account:id(b.account_id),p_kind:choice(b.kind,["asset","liability","equity","revenue","expense"]),p_reason:text(b.reason,500)};break;
    case "ledger_group_statement":
    case "ledger_statement":if(typeof b.from!=="string"||typeof b.to!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.from)||!/^\d{4}-\d{2}-\d{2}$/.test(b.to))invalid();name=action==="ledger_group_statement"?"zp_ledger_group_statement":"zp_ledger_statement";args={...scope,p_from:b.from,p_to:b.to};break;
    case "ledger_close":if(typeof b.through_date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.through_date)||!text(b.reason,250)||text(b.reason,250).length<5)invalid();name="zp_ledger_close";args={...scope,p_through:b.through_date,p_reason:text(b.reason,250)};break;
    case "ingredient_add":if(!text(b.name)||!text(b.unit,40)||typeof b.sku!=="string"||b.sku.length>80||!integer(b.reorder_milli,0,99999999999)||typeof b.supplier_whatsapp!=="string"||!/^(\d{9,15})?$/.test(b.supplier_whatsapp))invalid();name="zp_add_ingredient";args={...scope,p_name:text(b.name),p_sku:b.sku,p_unit:text(b.unit,40),p_reorder:b.reorder_milli,p_whatsapp:b.supplier_whatsapp};break;
    case "conversion_add":if(!text(b.label,40)||!integer(b.base_milli_per_unit,1,1000000000))invalid();name="zp_unit_conversion_add";args={...scope,p_ingredient:id(b.ingredient_id),p_request:id(b.request_id),p_label:text(b.label,40),p_ratio:b.base_milli_per_unit};break;
    case "lot_receive":if(!text(b.label,100)||!text(b.supplier)||!integer(b.qty_milli,1,1000000000)||!(b.expires_on==null||typeof b.expires_on==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(b.expires_on)))invalid();name="zp_receive_lot";args={...scope,p_ingredient:id(b.ingredient_id),p_request:id(b.request_id),p_label:text(b.label,100),p_supplier:text(b.supplier),p_qty:b.qty_milli,p_cost:amount(b.cost_xaf),p_expires:b.expires_on??null};break;
    case "lot_receive_converted":if(!text(b.label,100)||!text(b.supplier)||!integer(b.qty_milli,1,1000000000)||!(b.expires_on==null||typeof b.expires_on==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(b.expires_on)))invalid();name="zp_receive_converted_lot";args={...scope,p_ingredient:id(b.ingredient_id),p_conversion:id(b.conversion_id),p_request:id(b.request_id),p_label:text(b.label,100),p_supplier:text(b.supplier),p_qty:b.qty_milli,p_cost:amount(b.cost_xaf),p_expires:b.expires_on??null};break;
    case "recipe_define":if(!Array.isArray(b.components)||b.components.length<1||b.components.length>30)invalid();name="zp_define_recipe";args={...scope,p_item:id(b.item_id),p_components:b.components.map(c=>{if(!isObject(c)||!integer(c.qty_milli,1,1000000000))invalid();return {ingredient_id:id(c.ingredient_id),qty_milli:c.qty_milli}})};break;
    case "recipe_revise":if(!Array.isArray(b.components)||b.components.length<1||b.components.length>30||!integer(b.expected_version,1,2147483646)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_revise_recipe";args={...scope,p_item:id(b.item_id),p_request:id(b.request_id),p_expected:b.expected_version,p_reason:text(b.reason,500),p_components:b.components.map(c=>{if(!isObject(c)||!integer(c.qty_milli,1,1000000000))invalid();return {ingredient_id:id(c.ingredient_id),qty_milli:c.qty_milli}})};break;
    case "weighted_snapshot":name="zp_weighted_snapshot";args=scope;break;
    case "weighted_rule_set":if(!integer(b.quantum_g,1,10000)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_weighted_rule_set";args={...scope,p_item:id(b.item_id),p_quantum:b.quantum_g,p_reason:text(b.reason,500)};break;
    case "weighted_produce":if(!integer(b.input_units,1,10000)||!integer(b.raw_g,1,1000000000)||!integer(b.cooked_g,1,1000000000)||!integer(b.sellable_g,1,1000000000)||typeof b.note!=="string"||b.note.length>500)invalid();name="zp_weighted_produce";args={...scope,p_item:id(b.item_id),p_ingredient:id(b.ingredient_id),p_request:id(b.request_id),p_input:b.input_units,p_raw:b.raw_g,p_cooked:b.cooked_g,p_sellable:b.sellable_g,p_note:b.note};break;
    case "braise_snapshot":name="zp_braise_snapshot";args=scope;break;
    case "braise_measure":if(!integer(b.raw_g,1,1000000000)||!integer(b.cooked_g,1,1000000000)||!integer(b.sellable_g,1,1000000000)||typeof b.note!=="string"||b.note.length>500)invalid();name="zp_braise_measure";args={...scope,p_batch:id(b.batch_id),p_ingredient:id(b.ingredient_id),p_request:id(b.request_id),p_raw:b.raw_g,p_cooked:b.cooked_g,p_sellable:b.sellable_g,p_note:b.note};break;
    case "braise_discard":if(!integer(b.servings,1,10000)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_braise_discard";args={...scope,p_yield:id(b.yield_id),p_request:id(b.request_id),p_servings:b.servings,p_reason:text(b.reason,500)};break;
    case "erp_review_snapshot":name="zp_erp_review_snapshot";args=scope;break;
    case "erp_review_discard":if(!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_erp_review_discard";args={...scope,p_event:id(b.event_id),p_reason:text(b.reason,500)};break;
    case "offline_erp_apply":{
     const a=choice(b.action,["produce","lot_receive","expense_record","expense_submit","count_lot"]),x=b.payload;if(!isObject(x))invalid();let payload;
     if(a==="produce"){if(!integer(x.servings,1,10000)||!integer(x.expected_version,1,2147483646))invalid();payload={item_id:id(x.item_id),servings:x.servings,expected_version:x.expected_version}}
     if(a==="lot_receive"){if(!text(x.label,100)||!text(x.supplier)||!integer(x.qty_milli,1,1000000000)||!(x.expires_on==null||typeof x.expires_on==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.expires_on)))invalid();payload={ingredient_id:id(x.ingredient_id),label:text(x.label,100),supplier:text(x.supplier),qty_milli:x.qty_milli,cost_xaf:amount(x.cost_xaf),expires_on:x.expires_on??null}}
     if(a==="expense_record"||a==="expense_submit"){if(!text(x.label)||!text(x.reference)||typeof x.expense_date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.expense_date))invalid();payload={category:choice(x.category,["rent","utilities","transport","staff","maintenance","other"]),label:text(x.label),amount_xaf:amount(x.amount_xaf,1),method:choice(x.method,["cash","mtn_momo","orange_money","bank","card"]),reference:text(x.reference),expense_date:x.expense_date}}
     if(a==="count_lot"){if(!integer(x.expected_milli,0,1000000000)||!integer(x.counted_milli,0,1000000000)||!text(x.reason,500)||text(x.reason,500).length<5)invalid();payload={lot_id:id(x.lot_id),expected_milli:x.expected_milli,counted_milli:x.counted_milli,reason:text(x.reason,500)}}
     name="zp_offline_erp_apply";args={...scope,p_org:id(b.organization_id),p_member:id(b.member_id),p_event:id(b.event_id),p_action:a,p_payload:payload};break;
    }
    case "preparation_expiry_snapshot":name="zp_preparation_expiry_snapshot";args=scope;break;
    case "preparation_expiry_set":if(!integer(b.hours,1,720)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_preparation_expiry_set";args={...scope,p_item:id(b.item_id),p_hours:b.hours,p_reason:text(b.reason,500)};break;
    case "preparation_expiry_discard":if(!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_expired_preparation_discard";args={...scope,p_batch:id(b.batch_id),p_request:id(b.request_id),p_reason:text(b.reason,500)};break;
    case "direct_sale_snapshot":name="zp_direct_sale_snapshot";args=scope;break;
    case "direct_sale_set":if(!integer(b.qty_milli,1,1000000000)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_direct_sale_set";args={...scope,p_item:id(b.item_id),p_ingredient:id(b.ingredient_id),p_qty:b.qty_milli,p_reason:text(b.reason,500)};break;
    case "intermediate_snapshot":name="zp_intermediate_snapshot";args=scope;break;
    case "intermediate_convert":if(!integer(b.servings,1,10000)||!integer(b.qty_milli,1,1000000000)||typeof b.expires_on!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.expires_on)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_intermediate_convert";args={...scope,p_batch:id(b.batch_id),p_ingredient:id(b.ingredient_id),p_request:id(b.request_id),p_servings:b.servings,p_qty:b.qty_milli,p_expiry:b.expires_on,p_reason:text(b.reason,500)};break;
    case "produce":if(!integer(b.servings,1,10000))invalid();name="zp_produce";args={...scope,p_item:id(b.item_id),p_request:id(b.request_id),p_servings:b.servings};break;
    case "business_backup_snapshot":name="zp_business_backup";args={...scope,p_op:"snapshot",p_payload:{}};break;
    case "business_backup_preview":case "business_backup_restore":if(!isObject(b.archive)||typeof b.archive.records_text!=="string"||b.archive.records_text.length>5000000||action==="business_backup_restore"&&b.confirmed!==true)invalid();name="zp_business_backup";args={...scope,p_op:action==="business_backup_preview"?"preview":"restore",p_payload:{...b.archive,confirmed:action==="business_backup_restore"}};break;
    case "finance_backup_manifest":case "finance_backup_export":name="zp_finance_backup_snapshot";args={...scope,p_include_bytes:action==="finance_backup_export"};break;
    case "finance_backup_restore":if(typeof b.base64!=="string"||b.base64.length>2796204||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.base64))invalid();name="zp_finance_backup_restore";args={...scope,p_id:id(b.document_id),p_base64:b.base64};break;
    case "finance_documents_snapshot":name="zp_finance_documents_snapshot";args=scope;break;
    case "finance_document_add":if(!text(b.label,160)||typeof b.base64!=="string"||b.base64.length>2796204||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.base64))invalid();name="zp_finance_document_add";args={...scope,p_request:id(b.request_id),p_kind:choice(b.kind,["expense","purchase_receipt","supplier_payment","credit_payment","sale","credit_sale","deposit_in","deposit_out","supplier_return","supplier_refund"]),p_source:id(b.source_id),p_label:text(b.label,160),p_mime:choice(b.mime,["application/pdf","image/jpeg","image/png"]),p_base64:b.base64};break;
    case "finance_document_review":if(!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_finance_document_review";args={...scope,p_id:id(b.document_id),p_request:id(b.request_id),p_action:choice(b.decision,["reviewed","blocked"]),p_reason:text(b.reason,500)};break;
    case "finance_document_read":name="zp_finance_document_read";args={...scope,p_id:id(b.document_id)};break;
    case "erp_control_snapshot":name="zp_erp_control_snapshot";args=scope;break;
    case "erp_control_set":if(!integer(b.expected_version,0,2147483646)||typeof b.quality_required!=="boolean"||typeof b.separate_approver!=="boolean"||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_erp_control_set";args={...scope,p_expected:b.expected_version,p_purchase:b.purchase_threshold==null?null:amount(b.purchase_threshold),p_expense:b.expense_threshold==null?null:amount(b.expense_threshold),p_quality:b.quality_required,p_separate:b.separate_approver,p_reason:text(b.reason,500)};break;
    case "purchase_decide":if(!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_purchase_decide";args={...scope,p_purchase:id(b.purchase_id),p_decision:choice(b.decision,["approved","rejected"]),p_reason:text(b.reason,500)};break;
    case "purchase_receive_checked":if(!text(b.label,100)||!integer(b.qty_milli,1,1000000000)||!text(b.reason,500)||text(b.reason,500).length<5||!(b.expires_on==null||typeof b.expires_on==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(b.expires_on)))invalid();name="zp_purchase_receive_checked";args={...scope,p_purchase:id(b.purchase_id),p_request:id(b.request_id),p_qty:b.qty_milli,p_label:text(b.label,100),p_expires:b.expires_on??null,p_conversion:b.conversion_id==null?null:id(b.conversion_id),p_decision:choice(b.decision,["accepted","rejected"]),p_reason:text(b.reason,500)};break;
    case "expense_decide":if(!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_expense_decide";args={...scope,p_id:id(b.expense_request_id),p_decision:choice(b.decision,["approved","rejected"]),p_reason:text(b.reason,500)};break;
    case "expense_apply":name="zp_expense_apply";args={...scope,p_id:id(b.expense_request_id)};break;
    case "expense_submit":
    case "expense_record":if(!text(b.label)||!text(b.reference)||typeof b.expense_date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.expense_date))invalid();name=action==="expense_submit"?"zp_expense_submit":"zp_record_expense";args={...scope,p_request:id(b.request_id),p_category:choice(b.category,["rent","utilities","transport","staff","maintenance","other"]),p_label:text(b.label),p_amount:amount(b.amount_xaf,1),p_method:choice(b.method,["cash","mtn_momo","orange_money","bank","card"]),p_reference:text(b.reference),p_date:b.expense_date};break;
    case "procurement_snapshot":name="zp_procurement_snapshot";args=scope;break;
    case "supplier_add":if(!text(b.name)||text(b.name).length<2||typeof b.phone!=="string"||b.phone.length>32||typeof b.whatsapp!=="string"||!/^(\d{9,15})?$/.test(b.whatsapp)||!integer(b.terms_days,0,365))invalid();name="zp_supplier_add";args={...scope,p_name:text(b.name),p_phone:b.phone,p_whatsapp:b.whatsapp,p_terms:b.terms_days};break;
    case "purchase_conversion_snapshot":name="zp_purchase_conversion_snapshot";args=scope;break;
    case "purchase_create_converted":if(!text(b.reference,100)||!integer(b.qty_milli,1,1000000000))invalid();name="zp_purchase_create_converted";args={...scope,p_supplier:id(b.supplier_id),p_ingredient:id(b.ingredient_id),p_conversion:id(b.conversion_id),p_request:id(b.request_id),p_ref:text(b.reference,100),p_qty:b.qty_milli,p_total:amount(b.total_xaf,1)};break;
    case "purchase_receive_converted":if(!text(b.label,100)||!integer(b.qty_milli,1,1000000000)||!(b.expires_on==null||typeof b.expires_on==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(b.expires_on)))invalid();name="zp_purchase_receive_converted";args={...scope,p_purchase:id(b.purchase_id),p_conversion:id(b.conversion_id),p_request:id(b.request_id),p_qty:b.qty_milli,p_label:text(b.label,100),p_expiry:b.expires_on??null};break;
    case "purchase_create":if(!text(b.reference,100)||!integer(b.qty_milli,1,1000000000))invalid();name="zp_purchase_create";args={...scope,p_supplier:id(b.supplier_id),p_ingredient:id(b.ingredient_id),p_request:id(b.request_id),p_reference:text(b.reference,100),p_qty:b.qty_milli,p_total:amount(b.total_xaf,1)};break;
    case "purchase_batch_create":if(!text(b.reference,100)||!Array.isArray(b.lines)||b.lines.length<2||b.lines.length>50)invalid();name="zp_purchase_batch_create";args={...scope,p_supplier:id(b.supplier_id),p_request:id(b.request_id),p_reference:text(b.reference,100),p_lines:b.lines.map(l=>{if(!isObject(l)||!integer(l.qty_milli,1,1000000000))invalid();return {ingredient_id:id(l.ingredient_id),qty_milli:l.qty_milli,total_xaf:amount(l.total_xaf,1)}})};break;
    case "purchase_receive":if(!text(b.label,100)||!integer(b.qty_milli,1,1000000000)||!(b.expires_on==null||typeof b.expires_on==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(b.expires_on)))invalid();name="zp_purchase_receive";args={...scope,p_purchase:id(b.purchase_id),p_request:id(b.request_id),p_qty:b.qty_milli,p_label:text(b.label,100),p_expires:b.expires_on??null};break;
    case "supplier_pay":if(!text(b.reference)||text(b.reference).length<4)invalid();name="zp_supplier_pay";args={...scope,p_purchase:id(b.purchase_id),p_request:id(b.request_id),p_amount:amount(b.amount_xaf,1),p_method:choice(b.method,["cash","bank","mtn_momo","orange_money","card"]),p_reference:text(b.reference)};break;
    case "supplier_return_snapshot":name="zp_supplier_return_snapshot";args=scope;break;
    case "supplier_return":if(!integer(b.expected_milli,0,1000000000)||!integer(b.qty_milli,1,1000000000)||!text(b.reference)||text(b.reference).length<4||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_supplier_return";args={...scope,p_receipt:id(b.receipt_id),p_request:id(b.request_id),p_expected:b.expected_milli,p_qty:b.qty_milli,p_reference:text(b.reference),p_reason:text(b.reason,500)};break;
    case "supplier_refund":if(!text(b.reference)||text(b.reference).length<4||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_supplier_refund";args={...scope,p_purchase:id(b.purchase_id),p_request:id(b.request_id),p_amount:amount(b.amount_xaf,1),p_method:choice(b.method,["cash","bank","mtn_momo","orange_money","card"]),p_reference:text(b.reference),p_reason:text(b.reason,500)};break;
    case "tax_snapshot":name="zp_tax_snapshot";args=scope;break;
    case "tax_rule_set":if(!integer(b.expected_version,0,2147483646)||!integer(b.rate_bps,0,10000)||!text(b.category,80)||!text(b.validation_reference,500)||text(b.validation_reference,500).length<5||typeof b.valid_from!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.valid_from))invalid();name="zp_tax_rule_set";args={...scope,p_item:id(b.item_id),p_request:id(b.request_id),p_expected:b.expected_version,p_category:text(b.category,80),p_rate:b.rate_bps,p_from:b.valid_from,p_evidence:text(b.validation_reference,500)};break;
    case "tax_report":if(typeof b.from!=="string"||typeof b.to!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.from)||!/^\d{4}-\d{2}-\d{2}$/.test(b.to))invalid();name="zp_tax_report";args={...scope,p_from:b.from,p_to:b.to};break;
    case "inventory_gain_snapshot":name="zp_inventory_gain_snapshot";args=scope;break;
    case "inventory_gain_request":if(!integer(b.expected_milli,0,1000000000)||!integer(b.counted_milli,1,1000000000)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_inventory_gain_request";args={...scope,p_lot:id(b.lot_id),p_request:id(b.request_id),p_expected:b.expected_milli,p_counted:b.counted_milli,p_reason:text(b.reason,500)};break;
    case "inventory_gain_decide":if(!text(b.evidence,500)||text(b.evidence,500).length<5)invalid();name="zp_inventory_gain_decide";args={...scope,p_id:id(b.gain_id),p_decision:choice(b.decision,["approved","rejected"]),p_value:b.decision==="approved"?amount(b.value_xaf):null,p_evidence:text(b.evidence,500)};break;
    case "count_lot":if(!integer(b.expected_milli,0,1000000000)||!integer(b.counted_milli,0,1000000000)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_count_lot";args={...scope,p_lot:id(b.lot_id),p_request:id(b.request_id),p_expected:b.expected_milli,p_counted:b.counted_milli,p_reason:text(b.reason,500)};break;
    case "customer_add":if(!text(b.name)||typeof b.phone!=="string"||!/^(\d{9,15})?$/.test(b.phone))invalid();name="zp_customer_add";args={...scope,p_name:text(b.name),p_phone:b.phone};break;
    case "customer_attach":name="zp_customer_attach";args={...scope,p_customer:id(b.customer_id),p_order:id(b.order_id)};break;
    case "followup_create":if(!text(b.title)||typeof b.due_on!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.due_on))invalid();name="zp_followup_create";args={...scope,p_customer:id(b.customer_id),p_request:id(b.request_id),p_title:text(b.title),p_channel:choice(b.channel,["telephone","whatsapp","in_person"]),p_due:b.due_on};break;
    case "followup_complete":name="zp_followup_complete";args={...scope,p_followup:id(b.followup_id)};break;
    case "credit_snapshot":name="zp_credit_snapshot";args=scope;break;
    case "credit_account_add":name="zp_credit_account_add";args={...scope,p_customer:id(b.customer_id),p_limit:amount(b.limit_xaf,1)};break;
    case "credit_authorize":if(typeof b.due_on!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.due_on)||!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_credit_authorize";args={...scope,p_account:id(b.account_id),p_cash:id(b.cash_id),p_order:id(b.order_id),p_request:id(b.request_id),p_due:b.due_on,p_reason:text(b.reason,500)};break;
    case "credit_limit_revise":if(!text(b.reason,500)||text(b.reason,500).length<5)invalid();name="zp_credit_limit_revise";args={...scope,p_account:id(b.account_id),p_request:id(b.request_id),p_expected:amount(b.expected_xaf,1),p_limit:amount(b.limit_xaf,1),p_reason:text(b.reason,500)};break;
    case "credit_followup":if(typeof b.due_on!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(b.due_on))invalid();name="zp_credit_followup";args={...scope,p_sale:id(b.sale_id),p_request:id(b.request_id),p_channel:choice(b.channel,["telephone","whatsapp","in_person"]),p_due:b.due_on};break;
    case "credit_collect":name="zp_credit_collect";args={...scope,p_sale:id(b.sale_id),p_cash:id(b.cash_id),p_request:id(b.request_id),p_amount:amount(b.amount_xaf,1),p_method:choice(b.method,["cash","mtn_momo","orange_money","bank","card"]),p_reference:b.reference==null?null:text(b.reference,160)};break;
    case "crm_snapshot":name="zp_crm_snapshot";args=scope;break;
    case "prepared_transfer_snapshot":name="zp_prepared_transfer_snapshot";args=scope;break;
    case "prepared_transfer_request":if(!integer(b.servings,1,10000))invalid();name="zp_prepared_transfer_request";args={...scope,p_destination:id(b.destination_site),p_batch:id(b.source_batch),p_item:id(b.destination_item),p_request:id(b.request_id),p_servings:b.servings};break;
    case "prepared_transfer_decide":name="zp_prepared_transfer_decide";args={...scope,p_id:id(b.transfer_id),p_decision:choice(b.decision,["approved","cancelled"])};break;
    case "prepared_transfer_dispatch":name="zp_prepared_transfer_dispatch";args={...scope,p_id:id(b.transfer_id)};break;
    case "prepared_transfer_receive":if(!integer(b.servings,0,10000)||typeof b.reason!=="string"||b.reason.length>500)invalid();name="zp_prepared_transfer_receive";args={...scope,p_id:id(b.transfer_id),p_servings:b.servings,p_reason:b.reason};break;
    case "transfer_snapshot":name="zp_transfer_snapshot";args=scope;break;
    case "transfer_request":if(!integer(b.qty_milli,1,1000000000))invalid();name="zp_transfer_request";args={...scope,p_destination:id(b.destination_site),p_lot:id(b.source_lot),p_ingredient:id(b.destination_ingredient),p_request:id(b.request_id),p_qty:b.qty_milli};break;
    case "transfer_decide":name="zp_transfer_decide";args={...scope,p_transfer:id(b.transfer_id),p_decision:choice(b.decision,["approved","cancelled"])};break;
    case "transfer_dispatch":name="zp_transfer_dispatch";args={...scope,p_transfer:id(b.transfer_id)};break;
    case "transfer_receive":if(!integer(b.qty_milli,0,1000000000)||typeof b.reason!=="string"||b.reason.length>500)invalid();name="zp_transfer_receive";args={...scope,p_transfer:id(b.transfer_id),p_qty:b.qty_milli,p_reason:b.reason};break;
    case "container_snapshot":name="zp_container_snapshot";args=scope;break;
    case "container_account":if(!text(b.label,100)||!integer(b.unit_deposit_xaf,0,10000000))invalid();name="zp_container_account";args={...scope,p_supplier:b.supplier_id==null?null:id(b.supplier_id),p_customer:b.customer_id==null?null:id(b.customer_id),p_label:text(b.label,100),p_unit:b.unit_deposit_xaf};break;
    case "container_finance_record":if(!text(b.reference)||text(b.reference).length<4)invalid();name="zp_container_finance_record";args={...scope,p_event:id(b.event_id),p_request:id(b.request_id),p_amount:amount(b.amount_xaf,1),p_method:choice(b.method,["cash","bank","mtn_momo","orange_money","card"]),p_reference:text(b.reference)};break;
    case "container_move":if(!integer(b.qty,1,1000000)||typeof b.reason!=="string"||b.reason.length>500)invalid();name="zp_container_move";args={...scope,p_account:id(b.account_id),p_request:id(b.request_id),p_kind:choice(b.kind,["issued","returned","lost"]),p_qty:b.qty,p_reason:b.reason};break;
    case "attendance_snapshot":name="zp_attendance_snapshot";args=scope;break;
    case "attendance_record":if(Object.keys(b).some(k=>!["app_id","site_id","request_id","event_type","latitude","longitude","accuracy_m","gps_at"].includes(k))||![b.latitude,b.longitude,b.accuracy_m].every(Number.isFinite)||b.latitude< -90||b.latitude>90||b.longitude< -180||b.longitude>180||b.accuracy_m<=0||b.accuracy_m>500||typeof b.gps_at!=="string"||!/^\d{4}-\d{2}-\d{2}T/.test(b.gps_at)||!Number.isFinite(Date.parse(b.gps_at)))invalid();name="zp_attendance_record";args={...scope,p_request:id(b.request_id),p_event:choice(b.event_type,["clock_in","clock_out","break_start","break_end"]),p_lat:b.latitude,p_lon:b.longitude,p_accuracy:b.accuracy_m,p_gps_at:b.gps_at};break;
    case "pilotage":if(typeof b.start!=="string"||typeof b.end!=="string"||!(/^\d{4}-\d{2}-\d{2}$/.test(b.start)&&/^\d{4}-\d{2}-\d{2}$/.test(b.end)))invalid();name="zp_pilotage";args={...scope,p_start:b.start,p_end:b.end};break;
    case "zone_add":if(!text(b.name,80))invalid();name="zp_zone_add";args={...scope,p_name:text(b.name,80)};break;
    case "table_config":if(!integer(b.seats,1,100))invalid();name="zp_table_config";args={...scope,p_table:id(b.table_id),p_zone:b.zone_id==null?null:id(b.zone_id),p_seats:b.seats};break;
    case "reserve_table":if(!text(b.guest_name)||!integer(b.party_size,1,100)||typeof b.starts_at!=="string"||typeof b.ends_at!=="string"||!Number.isFinite(Date.parse(b.starts_at))||!Number.isFinite(Date.parse(b.ends_at)))invalid();name="zp_reserve_table";args={...scope,p_table:id(b.table_id),p_request:id(b.request_id),p_name:text(b.guest_name),p_party:b.party_size,p_start:new Date(b.starts_at).toISOString(),p_end:new Date(b.ends_at).toISOString()};break;
    case "reservation_transition":name="zp_reservation_transition";args={...scope,p_reservation:id(b.reservation_id),p_next:choice(b.next,["seated","cancelled","expired"])};break;
    case "catalog_update":if(!text(b.category,80)||!["subcategory","description","variant"].every(k=>typeof b[k]==="string"&&b[k].length<=(k==="description"?500:80))||!integer(b.prep_minutes,1,240)||!integer(b.low_threshold,0,2147483647)||typeof b.active!=="boolean"||![b.available_from,b.available_until].every(x=>x==null||typeof x==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x)))invalid();name="zp_catalog_update";args={...scope,p_item:id(b.item_id),p_category:text(b.category,80),p_subcategory:b.subcategory,p_description:b.description,p_variant:b.variant,p_kind:choice(b.kind,["standard","variant","supplement","formula"]),p_minutes:b.prep_minutes,p_low:b.low_threshold,p_active:b.active,p_from:b.available_from??null,p_until:b.available_until??null};break;
    case "floor_snapshot":name="zp_floor_snapshot";args=scope;break;
    case "station_grant":if(typeof b.enabled!=="boolean")invalid();name="zp_station_grant";args={...scope,p_member:id(b.member_id),p_post:choice(b.post,["kitchen","bar","snack"]),p_enabled:b.enabled};break;
    case "substation_configure":if(!text(b.label,80)||!integer(b.parallel_slots,1,100))invalid();name="zp_substation_configure";args={...scope,p_post:choice(b.post,["kitchen","bar","snack"]),p_label:text(b.label,80),p_slots:b.parallel_slots};break;
    case "substation_assign":name="zp_substation_assign";args={...scope,p_item:id(b.item_id),p_substation:b.substation_id===null?null:id(b.substation_id)};break;
    case "substation_grant":if(typeof b.enabled!=="boolean")invalid();name="zp_substation_grant";args={...scope,p_member:id(b.member_id),p_substation:id(b.substation_id),p_enabled:b.enabled};break;
    case "substation_snapshot":name="zp_substation_snapshot";args=scope;break;
    case "station_snapshot":name="zp_station_snapshot";args=scope;break;
    case "station_availability":if(typeof b.active!=="boolean")invalid();name="zp_station_availability";args={...scope,p_item:id(b.item_id),p_active:b.active};break;
    case "collaboration_collection_status":if(Object.keys(b).sort().join(",")!=="app_id,request_id,site_id")invalid();name="zp_collaboration_collection_status";args={...scope,p_request:id(b.request_id)};break;
    case "collaboration_collection_history":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_collaboration_collection_history";args=scope;break;
    case "collaboration_participants":if(Object.keys(b).sort().join(",")!=="app_id,site_id,table_session_id")invalid();name="zp_collaboration_participants";args={...scope,p_session:id(b.table_session_id)};break;
    case "collaboration_revoke":if(Object.keys(b).sort().join(",")!=="app_id,guest_id,reason,site_id,table_session_id"||text(b.reason,500).length<5)invalid();name="zp_collaboration_revoke";args={...scope,p_session:id(b.table_session_id),p_guest:id(b.guest_id),p_reason:text(b.reason,500)};break;
    case "collaboration_recover":if(Object.keys(b).sort().join(",")!=="app_id,challenge,reason,request_id,site_id,table_session_id")invalid();name="zp_collaboration_recover_atomic";args={...scope,p_session:id(b.table_session_id),p_challenge:id(b.challenge),p_request:id(b.request_id),p_reason:text(b.reason)};break;
    case "collaboration_bill":if(Object.keys(b).sort().join(",")!=="app_id,site_id,table_session_id")invalid();name="zp_collaboration_bill";args={...scope,p_session:id(b.table_session_id)};break;
    case "collaboration_review_list":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_collaboration_review_list";args=scope;break;
    case "collaboration_review_release":if(Object.keys(b).sort().join(",")!=="app_id,member_id,no_funds_retained,reason,request_id,site_id"||b.no_funds_retained!==true||!text(b.reason,500)||text(b.reason,500).length<10)invalid();name="zp_collaboration_review_release";args={...scope,p_member:id(b.member_id),p_request:id(b.request_id),p_no_funds_retained:true,p_reason:text(b.reason,500)};break;
    case "collaboration_intent_list":if(Object.keys(b).sort().join(",")!=="app_id,site_id")invalid();name="zp_collaboration_intent_list";args=scope;break;
    case "collaboration_intent_resume":if(Object.keys(b).sort().join(",")!=="app_id,request_id,site_id")invalid();name="zp_collaboration_intent_resume";args={...scope,p_request:id(b.request_id)};break;
    case "collaboration_intent_prepare":
    case "collaboration_collect":{
     if(Object.keys(b).sort().join(",")!=="amount_xaf,app_id,cash_id,method,order_ids,reference,request_id,site_id,table_session_id"||!Array.isArray(b.order_ids)||b.order_ids.length<1||b.order_ids.length>50)invalid();
     const ids=b.order_ids.map(id);if(new Set(ids).size!==ids.length)invalid();
     name=action==="collaboration_intent_prepare"?"zp_collaboration_intent_prepare":"zp_collaboration_collect";args={...scope,p_cash:id(b.cash_id),p_session:id(b.table_session_id),p_request:id(b.request_id),p_method:choice(b.method,["cash","mtn_momo","orange_money","bank","card"]),p_amount:amount(b.amount_xaf,1),p_ref:b.reference==null?null:text(b.reference),p_expected_orders:ids};break;
    }
    case "collaboration_activate":if(Object.keys(b).sort().join(",")!=="app_id,site_id,table_session_id")invalid();name="zp_collaboration_activate";args={...scope,p_session:id(b.table_session_id)};break;
    case "collaboration_approve":if(Object.keys(b).sort().join(",")!=="app_id,challenge,site_id,table_session_id")invalid();name="zp_collaboration_approve";args={...scope,p_session:id(b.table_session_id),p_challenge:id(b.challenge)};break;
    case "table_bill":name="zp_table_bill";args={...scope,p_session:id(b.table_session_id)};break;
    case "formula_snapshot":name="zp_formula_snapshot";args=scope;break;
    case "formula_define":if(!Array.isArray(b.components)||b.components.length<1||b.components.length>20)invalid();name="zp_formula_define";args={...scope,p_formula:id(b.formula_id),p_components:b.components.map(x=>{if(!isObject(x)||!integer(x.qty,1,100))invalid();return {component_id:id(x.component_id),qty:x.qty}})};break;
    case "group_pay":if(!Array.isArray(b.order_ids)||!b.order_ids.length||b.order_ids.length>50)invalid();name="zp_record_group_sale";args={...scope,p_cash:id(b.cash_id),p_session:id(b.table_session_id),p_orders:b.order_ids.map(id),p_request:id(b.request_id),p_method:choice(b.method,["cash","mtn_momo","orange_money","bank","card"]),p_amount:amount(b.amount_xaf,1),p_ref:b.reference==null?null:text(b.reference)};break;
    case "waitlist_add":if(!text(b.guest_name)||!integer(b.party_size,1,100))invalid();name="zp_waitlist_add";args={...scope,p_request:id(b.request_id),p_guest:text(b.guest_name),p_party:b.party_size};break;
    case "waitlist_transition":name="zp_waitlist_transition";args={...scope,p_wait:id(b.waitlist_id),p_next:choice(b.next,["seated","cancelled"]),p_table:b.table_id==null?null:id(b.table_id)};break;
    case "category_set":if(!text(b.category,80)||typeof b.active!=="boolean")invalid();name="zp_category_set";args={...scope,p_category:text(b.category,80),p_active:b.active};break;
    case "catalog_channels":if(!Array.isArray(b.channels)||!b.channels.length||b.channels.length>3)invalid();name="zp_catalog_channels";args={...scope,p_item:id(b.item_id),p_channels:b.channels.map(x=>choice(x,["table","counter","takeaway"]))};break;
    case "price_schedule":if(!text(b.reason,500)||b.reason.trim().length<5||typeof b.ends_at!=="string"||!Number.isFinite(Date.parse(b.ends_at))||!(b.starts_at==null||typeof b.starts_at==="string"&&Number.isFinite(Date.parse(b.starts_at))))invalid();name="zp_price_schedule";args={...scope,p_item:id(b.item_id),p_channel:choice(b.channel,["all","table","counter","takeaway"]),p_price:amount(b.price_xaf,1),p_start:b.starts_at??null,p_end:b.ends_at,p_reason:text(b.reason,500)};break;
    case "catalog_rules":name="zp_catalog_rules";args=scope;break;
    case "formula_groups_define":if(!Array.isArray(b.groups)||!b.groups.length||b.groups.length>10)invalid();name="zp_formula_groups_define";args={...scope,p_formula:id(b.formula_id),p_groups:b.groups.map(x=>{if(!isObject(x)||!text(x.name,80)||typeof x.required!=="boolean"||!integer(x.qty,1,100)||!Array.isArray(x.options)||!x.options.length||x.options.length>20)invalid();return {name:text(x.name,80),required:x.required,qty:x.qty,options:x.options.map(o=>{if(!isObject(o)||!integer(o.delta_xaf,-1000000,1000000))invalid();return {component_id:id(o.component_id),delta_xaf:o.delta_xaf}})}})};break;
    case "capacity_set":if(!integer(b.parallel_slots,1,100))invalid();name="zp_capacity_set";args={...scope,p_post:choice(b.post,["kitchen","bar","snack"]),p_slots:b.parallel_slots};break;
    case "capacity_snapshot":name="zp_capacity_snapshot";args=scope;break;
    case "order_priority":if(!integer(b.priority,0,2)||!text(b.reason,500)||b.reason.trim().length<5)invalid();name="zp_order_priority";args={...scope,p_order:id(b.order_id),p_priority:b.priority,p_reason:text(b.reason,500)};break;
    case "call_number":name="zp_call_number";args={...scope,p_order:id(b.order_id)};break;
    case "no_show":if(!text(b.reason,500)||b.reason.trim().length<5)invalid();name="zp_no_show";args={...scope,p_order:id(b.order_id),p_reason:text(b.reason,500)};break;
    case "station_window":if(![b.available_from,b.available_until].every(x=>x===null||typeof x==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x)))invalid();name="zp_station_window";args={...scope,p_item:id(b.item_id),p_from:b.available_from,p_until:b.available_until};break;
    case "station_limit":if(b.limit!==null&&!integer(b.limit,0,2147483647))invalid();name="zp_station_limit";args={...scope,p_item:id(b.item_id),p_limit:b.limit};break;
    case "catalog_base_set":if(!text(b.name,160)||typeof b.sku!=="string"||b.sku.length>80||!text(b.sale_unit,80)||!text(b.reason,500))invalid();name="zp_catalog_base_set";args={...scope,p_item:id(b.item_id),p_name:text(b.name,160),p_sku:b.sku,p_unit:text(b.sale_unit,80),p_price:amount(b.price_xaf,1),p_reason:text(b.reason,500)};break;
    case "bill_transfer":name="zp_bill_transfer";args={...scope,p_order:id(b.order_id),p_source:id(b.source_session_id),p_target:id(b.target_session_id),p_request:id(b.request_id),p_reason:text(b.reason)};break;
    case "operational_grant":if(typeof b.enabled!=="boolean")invalid();name="zp_operational_grant";args={...scope,p_member:id(b.member_id),p_role:choice(b.role,["server","floor","cashier"]),p_enabled:b.enabled};break;
    default:return result(403,{error:"DENIED"});
   }
   value=await rpc(name,args);
   return result(200,{data:value??null});
  }catch(error){
   const safe=["COLLABORATION_RECOVERY_REVIEW","COLLABORATION_COMMON_REQUIRED","COLLABORATION_PAYMENT_REVIEW","COLLABORATION_TRANSFER_REVIEW","COLLABORATION_REQUIRED","COLLABORATION_GROUP_DENIED","COLLABORATION_ALREADY_STARTED","COLLABORATION_QUOTE_CHANGED","BACKUP_CAPACITY","STALE_LOYALTY_BENEFIT","REWARD_ALREADY_USED","INSUFFICIENT_LOYALTY_POINTS","ABSENCE_OVERLAP","STALE_LOYALTY_POLICY","LOYALTY_DISABLED","INVALID_REFERRAL","LINK_ALREADY_REQUESTED","SHIFT_OVERLAP","DOCUMENT_BLOCKED","DOCUMENT_INTEGRITY","INVALID_TAX_EFFECTIVE_DATE","STALE_TAX_RULE","SUPPLIER_RETURN_REQUIRES_TRACE","SUPPLIER_REFUND_EXCEEDS_CREDIT","STALE_CONTROL_POLICY","PURCHASE_APPROVAL_REQUIRED","PURCHASE_QUALITY_REQUIRED","EXPENSE_APPROVAL_REQUIRED","INVALID_LEDGER_MAPPING","LEDGER_MAPPING_REQUIRES_CLASSIFIED_ACCOUNTS","STALE_LEDGER_MAPPING","INVALID_REVIEW_REASON","INVALID_SPLIT","SPLIT_REFERENCE_USED","SPLIT_EXCEEDS_BALANCE","SPLIT_EXCEEDS_QUANTITY","SPLIT_OPEN_REVIEW","INVALID_SUBSTATION","ATTENDANCE_GPS_REQUIRED","ATTENDANCE_GPS_STALE","ATTENDANCE_TRANSITION","NOT_SERVED","DENIED","SUBSCRIPTION_OR_ROLE_REQUIRED","SUBSCRIPTION_REQUIRED","OFFER_DENIED","ITEM_UNAVAILABLE","IDEMPOTENCY_CONFLICT","TABLE_HAS_OPEN_ORDERS","INVALID_TRANSITION","CASH_CLOSED","INVALID_CASH_OUTFLOW","INVALID_TREASURY_LINK","TREASURY_ALREADY_RECONCILED","EXPENSE_CASH_LINK_INVALID","REFUND_REQUIRES_CREDIT_REVIEW","REFUND_EXCEEDS_ORIGINAL_METHOD","INSUFFICIENT_CASH_BALANCE","INVALID_TENDERS","INVALID_CREDIT_LIMIT","STALE_CREDIT_LIMIT","INVALID_CREDIT_FOLLOWUP","INVALID_CREDIT_SALE","INVALID_CREDIT_NOTE","CREDIT_NOTE_EXCEEDS_BALANCE","INVALID_SALE_RETURN","RETURN_RESTOCK_REQUIRES_TRACE","CREDIT_LIMIT_EXCEEDED","CREDIT_PAYMENT_EXCEEDS_BALANCE","SALE_NOT_SETTLEABLE","CHANNEL_DENIED","DELIVERY_OUTSIDE_ZONE","TABLE_CLOSED","POST_DENIED","CANCELLATION_REQUIRES_REVIEW","MODE_CHANGE_REQUIRES_MIGRATION","EXPIRED_LOT","INVALID_UNIT_CONVERSION","LEDGER_SOURCE_UNAVAILABLE","INVALID_LEDGER_ENTRY","INVALID_LEDGER_LINES","INVALID_LEDGER_CLASSIFICATION","LEDGER_CLASSIFICATION_IMMUTABLE","INVALID_STATEMENT_PERIOD","INVALID_LEDGER_CORRECTION","LEDGER_ALREADY_CORRECTED","LEDGER_SOURCE_ALREADY_POSTED","LEDGER_PERIOD_CLOSED","INVALID_LEDGER_CLOSE","LEDGER_UNPOSTED_SOURCES","LEDGER_UNKNOWN_COST","CONVERSION_ALREADY_DEFINED","CONVERSION_PRECISION_OR_RANGE","RECIPE_REQUIRES_EMPTY_ITEM","RECIPE_VERSION_REQUIRED","STALE_RECIPE_VERSION","INVALID_COMPONENTS","INVALID_PRODUCTION","INTERMEDIATE_REQUIRES_AVAILABLE_BATCH","INVALID_INTERMEDIATE_VALUE","DIRECT_RULE_REQUIRES_UNUSED_ITEM","DIRECT_STOCK_SHORTAGE","DIRECT_STOCK_RESERVED","DIRECT_ITEM_NO_PRODUCTION","INVALID_BRAISE_YIELD","INVALID_WEIGHTED_RULE","INVALID_WEIGHTED_YIELD","WEIGHED_PRODUCTION_REQUIRED","SALE_UNIT_IMMUTABLE","INVALID_EXPIRY_POLICY","EXPIRED_PREPARATION_REVIEW","BRAISE_INPUT_MISMATCH","BRAISE_WEIGHT_EVIDENCE_REQUIRED","BRAISE_ALREADY_MEASURED","BRAISE_LOSS_REVIEW","INGREDIENT_SHORTAGE","INVALID_EXPENSE_DATE","INVALID_DOCUMENT","DOCUMENT_ALREADY_ATTACHED","RECIPE_REQUIRES_NO_OPEN_ORDERS","PRODUCTION_COST_SHORTAGE","RECEIPT_EXCEEDS_PURCHASE","PAYMENT_EXCEEDS_DEBT","STALE_INVENTORY_COUNT","COUNT_REQUIRES_REVIEW","INVALID_INVENTORY_GAIN","CUSTOMER_REVIEW_REQUIRED","CUSTOMER_LINK_LOCKED","PREMIUM_REQUIRED","TRANSFER_ITEM_MISMATCH","TRANSFER_COUNT_REVIEW","PREPARED_TRANSFER_STOCK_RESERVED","INVALID_COUNTERPARTY","INVALID_PURCHASE_LINES","INVALID_CONTAINER_MOVEMENT","CONTAINER_BALANCE_EXCEEDED","INVALID_DEPOSIT_PAYMENT","DEPOSIT_EVENT_ALREADY_RECORDED","DEPOSIT_REFUND_EXCEEDS_BALANCE","DEPOSIT_REFERENCE_USED","INVALID_PERIOD","RESERVATION_CAPACITY","RESERVATION_OVERLAP","RESERVATION_UNAVAILABLE","INVALID_WINDOW","INVALID_RATINGS","TABLE_MUST_BE_CLOSED","FORMULA_REQUIRES_EMPTY_ITEM","FORMULA_VERSION_REQUIRED","FORMULA_STOCK_MANAGED_BY_COMPONENTS","FORMULA_ALLOCATION_MISMATCH","INVALID_GROUP","INVALID_FORMULA_CHOICES","INVALID_PRICE_RULE","PRICE_RULE_OVERLAP","INVALID_DELAY","INVALID_PRIORITY","INVALID_BILL_TRANSFER"];
   const code=String(error?.message??"");if(code==="INVALID_INPUT"||error instanceof SyntaxError)return result(400,{error:"INVALID_INPUT"});
   // Durable intent state is an explicit conflict, not a transient outage or a permission grant.
   if(code==="COLLABORATION_REVIEW_REQUIRED"||code==="COLLABORATION_INTENT_RELEASED")return result(409,{error:code});
   if(safe.includes(code))return result(code==="DENIED"||code.includes("REQUIRED")?403:409,{error:code});
   return result(503,{error:"OPERATION_UNAVAILABLE"});
  }
 };
}
// Deliberately absent: subscription confirmation, privileged SQL, user provisioning.
