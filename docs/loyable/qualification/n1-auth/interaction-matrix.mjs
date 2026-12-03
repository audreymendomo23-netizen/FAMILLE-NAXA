// Actual adapter + disposable GoTrue/REST; no production, no real email or payments.
import assert from "node:assert/strict";
export const operations=["accounting_journal","allocate_advance","architecture_entitlement_set","architecture_members","architecture_save","architecture_site_create","architecture_status","assign_principal","associate_close_month","associate_notification_read","associate_payment","associate_payment_reverse","associate_proof_access","associate_proof_get","associate_scope_revoke","associate_share","associate_view","attest_external_reminder","bulk_list","close_lease","confirm_batch","confirm_payment","contract_get","contract_prepare","contract_put","contract_register","contract_revoke","create_building","create_due","create_journal_share","create_lease","create_principal","create_unit","decide_declaration","decide_lease_request","decide_reminder","declare_rent","draft_reminder","expense_proof_get","expense_proof_prepare","expense_proof_put","expense_proof_register","generate_schedule","import_arrears","list","manager_assign_caretaker","manager_grant","manager_view","member_active","member_sites","prepare_reminder_share","proof_get","proof_prepare","proof_put","proof_register","publish_rent_reminder","queue_manual_receipt_email","queue_manual_reminder_email","read_rent_reminder","receive_advance","record_charge","record_commission_agreement","record_deposit","record_lease_notice","record_rebill","refund_advance","rename_unit","renew_lease","revoke_journal_share","save_month_target","save_renewal_reminder","save_tenant_contact","save_unit_profile","settle_rebill","submit_lease_request","supervision_task_create","supervision_task_state","supervision_tasks","unit_photo_get","unit_photo_prepare","unit_photo_put","unit_photo_register"];
export const protectedActions=["operator_mfa_setup","operator_mfa_verify","provision_owner","property_receipt_list","property_receipt","private_attachment_put","private_attachment_get","private_attachment_delete","sync_reminder_read","billing_capture_credit","billing_referral_review","sticker_funding_set","landlord_qr_status","landlord_qr_generate","landlord_qr_rotate","landlord_qr_revoke","tenant_create","tenant_invite","tenant_membership_end","tenant_list","tenant_memberships","tenant_membership_accept","tenant_membership_decline","billing_status","billing_create_intent","billing_referral_code","billing_attach_referral","billing_declare_credit","billing_reminder_read","get_legal_documents","accept_legal_document","complete_onboarding_step","provision_member","list_recovery_requests","complete_recovery","verify_pin_reset","logout","change_password"];
export async function qualifyInteractions({req,owner,manager,associate,additionalAccounts={},site,unit,month}){
 const retired=new Set(["get_legal_documents","accept_legal_document"]);
 const targets=[...protectedActions.map(action=>({action,body:{}})),...operations.map(operation=>({action:"property_workspace",body:{operation,input:{}}}))];
 const cases=[];const add=(name,run,expected)=>cases.push({name,run,expected});
 for(const {action,body} of targets){
  const label=action+(body.operation?"/"+body.operation:"");
  for(const [role,f] of Object.entries({owner,manager,associate,...additionalAccounts})){
   add(label+"/"+role+"/foreign_app",()=>req(action,{...body,app_code:"naxa-services"},f.token,f.device),[403]);
   add(label+"/"+role+"/invalid_installation",()=>req(action,body,f.token,"not-a-uuid"),[403]);
   add(label+"/"+role+"/wrong_device",()=>req(action,body,f.token,crypto.randomUUID()),[retired.has(action)?400:401]);
  }
  add(label+"/anonymous",()=>req(action,body,"",owner.device),[retired.has(action)?400:401]);
 }
 const benign={event_id:crypto.randomUUID(),site_id:site,unit_id:unit,month,account_id:associate.id,confirmed:true};
 for(const operation of operations.filter(x=>!["associate_view","associate_notification_read","associate_proof_get"].includes(x))){
  add(operation+"/associate/forbidden",()=>req("property_workspace",{operation,input:{...benign,event_id:crypto.randomUUID()}},associate.token,associate.device),[401,409]);
  add(operation+"/owner/forged_identity",()=>req("property_workspace",{operation,input:benign,member_id:associate.id},owner.token,owner.device),[401]);
 }
 // These are valid read requests, not merely malformed requests.
 add("associate/own_projection",()=>req("property_workspace",{operation:"associate_view",input:{month}},associate.token,associate.device),[200]);
 add("manager/own_projection",()=>req("property_workspace",{operation:"manager_view",input:{}},manager.token,manager.device),[200]);
 add("owner/own_architecture",()=>req("property_workspace",{operation:"architecture_status",input:{}},owner.token,owner.device),[200]);
 for(const locale of ["fr","en","ff-CM","ar"]){add("legal/"+locale,()=>req("get_legal_documents",{locale},owner.token,owner.device),[400]);add("retired_accept/"+locale,()=>req("accept_legal_document",{locale,kind:"terms",version:"2026-11-v1",accepted:true},owner.token,owner.device),[400]);}
 let count=0;const failures=[];const missing=[];
 for(let i=0;i<cases.length;i+=8){await Promise.all(cases.slice(i,i+8).map(async c=>{try{const r=await c.run();if(c.name.startsWith("legal/")&&r.status===503)missing.push(c.name);assert.ok(c.expected.includes(r.status),"HTTP "+r.status+" expected "+c.expected.join("/"));count++;}catch(e){failures.push(c.name+": "+e.message)}}))}
 console.log("LOYABLE_B1_B4_HTTP_MATRIX",JSON.stringify({planned:cases.length,passed:count,failed:failures.length,missingApprovedLegalDocuments:missing}));
 if(failures.length)throw Error(failures.join("\n"));
}
