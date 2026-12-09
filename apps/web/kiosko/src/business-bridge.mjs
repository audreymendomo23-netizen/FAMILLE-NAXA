import {validateArgs} from './rpc-transport.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sections=['products','suppliers','customers','staff','planning','pay','loyalty','journal','expenses','commissions','transfers','sales','settlements','declarations','declaration_policy','services','service_accounts','service_payments','attendance','staff_members','staff_self','remote_consents'];
const writes={
 request_remote_consent:['event_id','p_id',{ticket_id:'p_ticket'}],
 attach_service_draft_evidence:['event_id','p_id',{draft_id:'p_draft',reference:'p_reference'},'evidence_pending_review'],
 revoke_staff_link:['event_id','p_id',{link_id:'p_link'},'revoked'],
 revoke_remote_consent:['event_id','p_id',{}],
 link_staff_member:['event_id','p_id',{staff_id:'p_staff',member_id:'p_member'}],
 post_self_attendance:['event_id','p_id',{staff_id:'p_staff',kind:'p_kind',expected_version:'p_version'}],
 set_service_reminders:['event_id','p_id',{account_id:'p_account',enabled:'p_enabled'}],
 create_service:['event_id','p_id',{provider:'p_provider',name:'p_name',recurring:'p_recurring',lead_days:'p_lead',commission_bps:'p_bps'}],
 link_service_customer:['event_id','p_id',{service_id:'p_service',customer_id:'p_customer',account_ref:'p_account',initial_due_on:'p_due',initial_reminders:'p_reminders'}],
 declare_service_payment:['event_id','p_id',{account_id:'p_account',amount:'p_amount',reference:'p_reference',channel:'p_channel',occurred_on:'p_occurred',next_due:'p_next_due',expected_version:'p_version'}],
 review_service_payment:['event_id','p_id',{},null,'reviewer'],
 service_commission:['event_id','p_id',{commission_actual:'p_amount'},null,'commission_actor'],

 configure_declarations:['event_id','p_id',{mode:'p_mode',review_above:'p_above',om_bps:'p_om_bps',mtn_bps:'p_mtn_bps'}],
 declare_operation:['event_id','p_id',{network:'p_network',kind:'p_kind',amount:'p_amount',reference:'p_reference',observed_after:'p_observed'}],
 review_declaration:['event_id','p_id',{},null,'reviewer'],
 create_product:['product_id','p_id',{sku:'p_sku',name:'p_name',price:'p_price'}],
 create_supplier:['supplier_id','p_id',{name:'p_name'}],
 create_customer:['customer_id','p_id',{name:'p_name',credit_limit:'p_limit'}],
 create_staff_profile:['staff_id','p_id',{name:'p_name'}],
 post_stock:['event_id','p_event',{product_id:'p_product',kind:'p_kind',supplier_id:'p_supplier',quantity:'p_qty',unit_amount:'p_unit',expected_version:'p_version'},'recorded_unverified'],
 post_credit:['event_id','p_id',{customer_id:'p_customer',kind:'p_kind',amount:'p_amount',reference:'p_reference',expected_version:'p_version'},'declared'],
 post_attendance:['event_id','p_id',{staff_id:'p_staff',kind:'p_kind',expected_version:'p_version'}],
 declare_expense:['event_id','p_id',{amount:'p_amount',reference:'p_reference',category:'p_category'},'declared'],
 declare_commission:['event_id','p_id',{network:'p_network',amount:'p_amount',reference:'p_reference'},'declared'],
 publish_shift:['shift_id','p_id',{staff_id:'p_staff',break_minutes:'p_break'},'published'],
 cancel_shift:['shift_id','p_id',{cancel_reason:'p_reason'},'cancelled','cancelled_by'],
 prepare_pay:['event_id','p_id',{staff_id:'p_staff',kind:'p_kind',amount:'p_amount',reference:'p_ref'},'prepared'],
 approve_pay:['event_id','p_id',{},'approved','reviewer'],
 define_loyalty:['rule_id','p_id',{threshold_xaf:'p_threshold',points_per_threshold:'p_points',expiry_days:'p_expiry',terms_version:'p_terms'},'candidate_no_award'],
 record_loyalty_consent:['event_id','p_id',{customer_id:'p_customer',rule_id:'p_rule',consent:'p_consent'}],
 configure_alerts:['event_id','p_id',{cash_min:'p_cash',om_min:'p_om',mtn_min:'p_mtn'}],
 submit_support:['event_id','p_id',{subject:'p_subject',description:'p_description',consent:'p_consent'}],
 declare_sale_settlement:['event_id','p_id',{sale_id:'p_sale',customer_id:'p_customer',amount:'p_amount',reference:'p_reference'}],
 review_sale_settlement:['event_id','p_id',{},'reviewed_internal','reviewer'],
 award_loyalty:['event_id','p_id',{settlement_id:'p_settlement',rule_id:'p_rule'},'awarded_internal'],
 create_budget:['event_id','p_id',{month_start:'p_month',category:'p_category',amount:'p_amount'}]
};
export function createBusinessBridge(s,invoke){
 if(s?.appCode!=='kiosko'||![s.orgId,s.appId,s.siteId,s.userId].every(x=>typeof x==='string'&&uuid.test(x))||typeof invoke!=='function')throw Error('INVALID_SCOPE');
 const scope={p_org:s.orgId,p_app:s.appId,p_site:s.siteId};
 return Object.freeze({
 async serviceFinancialSummary(){const r=await invoke('service_financial_summary',scope);if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId||!['estimated_xaf','declared_actual_xaf'].every(k=>typeof r[k]==='string'&&/^\d+$/.test(r[k]))||!['missing_actual_count','pending_review_count'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)||r.profit_xaf!==null||r.provider_settlement_verified!==false)throw Error('INVALID_SUMMARY');return r},
 async records(section,limit=100){if(!sections.includes(section)||!Number.isInteger(limit)||limit<1||limit>100)throw Error('INVALID_SECTION');const r=await invoke('workspace_records',{...scope,p_section:section,p_limit:limit});if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId||r.section!==section||typeof r.truncated!=='boolean'||!Array.isArray(r.rows)||r.rows.length>limit)throw Error('INVALID_RECORDS');return r},
 prepare(op,fields,id){const spec=Object.hasOwn(writes,op)?writes[op]:null;if(!spec||!uuid.test(id)||Object.keys(fields).some(k=>['p_org','p_app','p_site','p_id','p_event'].includes(k)))throw Error('INVALID_OPERATION');const args={...fields,...scope,[spec[1]]:id};validateArgs(op,args);return Object.freeze({op,args:Object.freeze(args)})},
 async submit(request){const {op,args}=request;const spec=Object.hasOwn(writes,op)?writes[op]:null;if(!spec||args.p_org!==s.orgId||args.p_app!==s.appId||args.p_site!==s.siteId)throw Error('INVALID_SCOPE');validateArgs(op,args);const r=await invoke(op,args);if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId||r[spec[4]??'actor']!==s.userId||r[spec[0]]!==args[spec[1]]||spec[3]&&r.status!==spec[3])throw Error('RECEIPT_MISMATCH');
 for(const [key,param] of Object.entries(spec[2])){let expected=args[param];if(typeof expected==='string'&&['p_name','p_reference','p_sku','p_ref','p_terms','p_reason','p_subject','p_description'].includes(param))expected=(param==='p_sku'||op==='declare_operation'&&param==='p_reference')?expected.trim().toUpperCase():expected.trim();if(op==='declare_operation'&&param==='p_reference'&&expected==='')expected=null;if((op==='attach_service_draft_evidence'&&param==='p_reference')||(op==='create_service'&&param==='p_provider')||(op==='link_service_customer'&&param==='p_account')||(op==='declare_service_payment'&&param==='p_reference'))expected=expected.trim().toUpperCase();if(['p_due','p_next_due','p_reference'].includes(param)&&['link_service_customer','declare_service_payment'].includes(op)&&expected==='')expected=null;if(r[key]!==expected)throw Error('RECEIPT_MISMATCH')}
 if(op==='attach_service_draft_evidence'&&(r.provider_verified!==false||r.treasury_changed!==false))throw Error('RECEIPT_MISMATCH');
 if(op==='request_remote_consent'&&(args.p_consent!==true||r.scope!=='support_only'||r.finance_access!==false||r.audio_enabled!==false||r.transport_available!==false||!Number.isFinite(Date.parse(r.expires_at))))throw Error('RECEIPT_MISMATCH');
 if(op==='revoke_remote_consent'&&(!Number.isFinite(Date.parse(r.revoked_at))||r.scope!=='support_only'||r.finance_access!==false||r.audio_enabled!==false||r.transport_available!==false))throw Error('RECEIPT_MISMATCH');
 if(op==='declare_operation'&&(Date.parse(r.occurred_at)!==Date.parse(args.p_occurred)||r.source!=='manual_declaration'||r.operator_verified!==false||!['ready_for_review','needs_review','recorded_internal','rejected'].includes(r.status)))throw Error('RECEIPT_MISMATCH');
 if(op==='review_declaration'&&(r.operator_verified!==false||r.source!=='manual_declaration'||(args.p_decision==='record'?r.status!=='recorded_internal'||r.journal_id!==args.p_id:r.status!=='rejected'||r.reason!==args.p_decision)))throw Error('RECEIPT_MISMATCH');
 if(['declare_sale_settlement','review_sale_settlement'].includes(op)&&(r.external_payment_verified!==false||!['declared','reviewed_internal'].includes(r.status)))throw Error('RECEIPT_MISMATCH');
 if(op==='award_loyalty'&&(r.external_reward_issued!==false||r.cash_value_xaf!=='0'||!Number.isSafeInteger(r.points)||r.points<=0))throw Error('RECEIPT_MISMATCH');
 if(op==='submit_support'&&(r.source!=='famille_core'||!['open','in_progress','waiting_user','resolved','closed'].includes(r.status)))throw Error('RECEIPT_MISMATCH');
 if(op==='publish_shift'&&(Date.parse(r.starts_at)!==Date.parse(args.p_start)||Date.parse(r.ends_at)!==Date.parse(args.p_end)))throw Error('RECEIPT_MISMATCH');
 if(['declare_service_payment','review_service_payment','service_commission'].includes(op)&&(r.provider_verified!==false||r.treasury_changed!==false||!['needs_review','recorded_internal','rejected'].includes(r.status)))throw Error('RECEIPT_MISMATCH');if(op==='review_service_payment'&&r.status!==(args.p_decision==='record'?'recorded_internal':'rejected'))throw Error('RECEIPT_MISMATCH');
 if(op!=='declare_service_payment'&&Object.hasOwn(args,'p_version')&&r.result_version!==args.p_version+1)throw Error('RECEIPT_MISMATCH');return r}
 })
}
