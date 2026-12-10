// Generated from exact 0001–0008 candidate signatures; not an authorization boundary.
export const operations=Object.freeze({
"advisor_model_request":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"support_send_message":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_ticket":"uuid","p_id":"uuid","p_body":"text","p_filename":"text","p_attachment":"text"},
"support_messages_snapshot":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_ticket":"uuid"},
"support_attachment":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_ticket":"uuid","p_id":"uuid"},
"acknowledge_billing_match":{"p_org":"uuid","p_app":"uuid","p_id":"uuid","p_claim":"uuid"},
"attach_service_draft_evidence":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_draft":"uuid","p_reference":"text"},
"service_financial_summary":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"revoke_staff_link":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_link":"uuid"},
"revoke_remote_consent":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid"},
"link_staff_member":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_staff":"uuid","p_member":"uuid"},
"post_self_attendance":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_staff":"uuid","p_kind":"text","p_version":"bigint"},
"set_service_reminders":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_account":"uuid","p_enabled":"boolean"},
"create_service":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_provider":"text","p_name":"text","p_recurring":"boolean","p_lead":"integer","p_bps":"integer"},
"link_service_customer":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_service":"uuid","p_customer":"uuid","p_account":"text","p_due":"text","p_reminders":"boolean"},
"declare_service_payment":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_account":"uuid","p_amount":"bigint","p_reference":"text","p_channel":"text","p_occurred":"date","p_next_due":"text","p_version":"bigint"},
"review_service_payment":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_decision":"text"},
"service_commission":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_amount":"bigint"},
"service_reminder_center":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"mark_service_contacted":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid"},
"submit_capture_declaration":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_lease":"uuid","p_id":"uuid","p_network":"text","p_kind":"text","p_amount":"bigint","p_reference":"text","p_observed":"bigint","p_occurred":"timestamptz"},
"grant_site_delegation":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_member":"uuid","p_expires":"timestamptz"},
"revoke_site_delegation":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid"},
"issue_capture_lease":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"check_capture_lease":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_lease":"uuid"},
"use_points":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_award":"uuid","p_points":"bigint"},
"close_support_ticket":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid"},
"request_remote_consent":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_ticket":"uuid","p_consent":"boolean"},
"declare_billing_claim":{"p_org":"uuid","p_app":"uuid","p_id":"uuid","p_intent":"uuid","p_provider":"text","p_reference":"text","p_amount":"bigint"},
"billing_claim_snapshot":{"p_org":"uuid","p_app":"uuid"},
"configure_declarations":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_mode":"text","p_above":"bigint","p_om_bps":"integer","p_mtn_bps":"integer"},
"declare_operation":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_network":"text","p_kind":"text","p_amount":"bigint","p_reference":"text","p_observed":"bigint","p_occurred":"timestamptz"},
"review_declaration":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_decision":"text"},
"compensate_manual":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_original":"uuid","p_reason":"text","p_version":"bigint"},
"order_purchase_line":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_product":"uuid","p_supplier":"uuid","p_qty":"bigint","p_unit":"bigint"},
"receive_purchase_line":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_line":"uuid","p_qty":"bigint","p_version":"bigint"},
"award_loyalty":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_settlement":"uuid","p_rule":"uuid"},
"loyalty_award_snapshot":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"connector_snapshot":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"billing_history":{"p_org":"uuid","p_app":"uuid"},
"notice_preference":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_enabled":"boolean"},
"notice_center":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"notice_read":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid"},
"principal_ledger":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_from":"date","p_to":"date"},
"declare_sale_settlement":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_sale":"uuid","p_customer":"uuid","p_amount":"bigint","p_reference":"text"},
"review_sale_settlement":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid"},
"reward_candidate":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_settlement":"uuid","p_rule":"uuid"},
"referral_snapshot":{"p_org":"uuid","p_app":"uuid"},
"configure_alerts":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_cash":"bigint","p_om":"bigint","p_mtn":"bigint"},
"alert_snapshot":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"submit_support":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_subject":"text","p_description":"text","p_consent":"boolean"},
"support_snapshot":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
"billing_catalog":{"p_org":"uuid","p_app":"uuid"},
 "workspace_records":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_section":"text","p_limit":"integer"},
  "close_with_reason":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_event":"uuid","p_amount":"bigint","p_version":"bigint","p_reason":"text"},
  "security_camera_snapshot":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
  "advisor_snapshot":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
  "support_agent_context":{},
  "support_agent_queue":{"p_org":"uuid","p_app":"uuid","p_site":"uuid"},
  "support_transition":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_id":"uuid","p_ticket":"uuid","p_from":"text","p_to":"text","p_reason":"text"},
  "support_timeline":{"p_org":"uuid","p_app":"uuid","p_site":"uuid","p_ticket":"uuid"},
  "post_manual": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_event": "uuid",
    "p_kind": "text",
    "p_network": "text",
    "p_amount": "bigint",
    "p_version": "bigint"
  },
  "read_treasury": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid"
  },
  "request_float": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_source": "uuid",
    "p_target": "uuid",
    "p_id": "uuid",
    "p_network": "text",
    "p_amount": "bigint"
  },
  "execute_float": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_id": "uuid",
    "p_source_version": "bigint",
    "p_target_version": "bigint"
  },
  "declare_commission": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_network": "text",
    "p_amount": "bigint",
    "p_reference": "text"
  },
  "create_product": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_sku": "text",
    "p_name": "text",
    "p_price": "bigint"
  },
  "create_supplier": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_name": "text"
  },
  "post_stock": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_event": "uuid",
    "p_product": "uuid",
    "p_kind": "text",
    "p_supplier": "uuid",
    "p_qty": "bigint",
    "p_unit": "bigint",
    "p_version": "bigint"
  },
  "commercial_summary": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid"
  },
  "create_customer": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_name": "text",
    "p_limit": "bigint"
  },
  "post_credit": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_customer": "uuid",
    "p_kind": "text",
    "p_amount": "bigint",
    "p_reference": "text",
    "p_version": "bigint"
  },
  "create_staff_profile": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_name": "text"
  },
  "post_attendance": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_staff": "uuid",
    "p_kind": "text",
    "p_version": "bigint"
  },
  "declare_expense": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_amount": "bigint",
    "p_reference": "text",
    "p_category": "text"
  },
  "management_summary": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid"
  },
  "publish_shift": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_staff": "uuid",
    "p_start": "timestamptz",
    "p_end": "timestamptz",
    "p_break": "integer"
  },
  "cancel_shift": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_reason": "text"
  },
  "prepare_pay": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_staff": "uuid",
    "p_kind": "text",
    "p_amount": "bigint",
    "p_ref": "text"
  },
  "approve_pay": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid"
  },
  "define_loyalty": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_threshold": "bigint",
    "p_points": "integer",
    "p_expiry": "integer",
    "p_terms": "text"
  },
  "record_loyalty_consent": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_customer": "uuid",
    "p_rule": "uuid",
    "p_consent": "boolean"
  },
  "commercial_margin": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_from": "date",
    "p_to": "date"
  },
  "create_budget": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_id": "uuid",
    "p_month": "date",
    "p_category": "text",
    "p_amount": "bigint"
  },
  "budget_report": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_site": "uuid",
    "p_month": "date"
  },
  "group_summary": {
    "p_org": "uuid",
    "p_app": "uuid",
    "p_from": "date",
    "p_to": "date"
  },
  "billing_snapshot": {
    "p_org": "uuid",
    "p_app": "uuid"
  }
});
export const nullableFields=Object.freeze(['post_manual:p_network','post_stock:p_supplier']);
