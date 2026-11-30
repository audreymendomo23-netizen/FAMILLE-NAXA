// LOYABLE only — server-side candidate, not a delivery worker or an authorization source.
// Inputs must originate from a committed event and current trusted backend projections.
// Never expose this function as a client RPC or accept recipient candidates from request bodies.
export const EVENTS = Object.freeze([
  {
    "event": "rent.due",
    "source": "ly_property_mail_schedule",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "rent.overdue",
    "source": "ly_property_mail_schedule",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "rent.declared",
    "source": "declare_rent",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "rent.confirmed",
    "source": "confirm_payment/decide_declaration/confirm_batch",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "rent.rejected",
    "source": "decide_declaration",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "rent.receipt_available",
    "source": "ly_property_mail_on_receipt",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "rent.discharge_available",
    "source": "archived quittance",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "rent.reminder_published",
    "source": "publish_rent_reminder",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "mail.accepted",
    "source": "ly_property_mail_finish:accepted",
    "category": "information",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "mail.failed",
    "source": "ly_property_mail_finish:retry/unknown",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "lease.requested",
    "source": "submit_lease_request",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "lease_site"
      }
    ]
  },
  {
    "event": "lease.decided",
    "source": "decide_lease_request",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "lease.expiring",
    "source": "save_renewal_reminder + scheduler",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "lease_site"
      },
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "lease.changed",
    "source": "renew_lease/close_lease/record_lease_notice",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "lease_site"
      }
    ]
  },
  {
    "event": "lease.contract_available",
    "source": "contract_register",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "deposit.changed",
    "source": "record_deposit",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "advance.changed",
    "source": "receive_advance/refund_advance/allocate_advance",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "charge.rebilled",
    "source": "record_rebill",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "finance_site"
      }
    ]
  },
  {
    "event": "maintenance.created",
    "source": "n5_maintenance_create",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "maintenance_site"
      }
    ]
  },
  {
    "event": "maintenance.assigned",
    "source": "n5_maintenance_assign",
    "category": "operation",
    "recipients": [
      {
        "role": "concierge",
        "scope": "assigned"
      },
      {
        "role": "manager",
        "scope": "maintenance_site"
      },
      {
        "role": "tenant",
        "scope": "membership"
      }
    ]
  },
  {
    "event": "maintenance.updated",
    "source": "n5_maintenance_start/complete/rework/close",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "maintenance_site"
      },
      {
        "role": "concierge",
        "scope": "assigned"
      }
    ]
  },
  {
    "event": "maintenance.quote_review",
    "source": "n5_maintenance_quote_approve/revise + future provider quote",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "maintenance_site"
      }
    ]
  },
  {
    "event": "mission.remote_status",
    "source": "verified remote ack (future)",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "maintenance_site"
      }
    ]
  },
  {
    "event": "message.received",
    "source": "n5_message_send + verified delivery",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "participant"
      },
      {
        "role": "manager",
        "scope": "participant"
      }
    ]
  },
  {
    "event": "subscription.expiring",
    "source": "ly_bill_prepare_reminders",
    "category": "subscription",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "billing_delegated"
      }
    ]
  },
  {
    "event": "subscription.changed",
    "source": "ly_bill_confirm + expiry worker",
    "category": "subscription",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "billing_delegated"
      }
    ]
  },
  {"event":"market.proposal","source":"ly_n6_market_proposal","category":"operation","recipients":[{"role":"owner","scope":"org"}]},
  {
    "event": "listing.changed",
    "source": "n5_listing_publish/withdraw or expiry",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "listing_site"
      }
    ]
  },
  {
    "event": "publication.review",
    "source": "n5_assisted_listing_submit/declare_payment/activate",
    "category": "operation",
    "recipients": [
      {
        "role": "publisher",
        "scope": "assigned_case"
      },
      {
        "role": "support",
        "scope": "assigned_case"
      }
    ]
  },
  {
    "event": "referral.changed",
    "source": "ly_bill_apply_rewards/ly_bill_record_refund",
    "category": "subscription",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      }
    ]
  },
  {
    "event": "account.security",
    "source": "provision_member/member_active/member_sites/manager_grant",
    "category": "critical",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "self"
      },
      {
        "role": "concierge",
        "scope": "self"
      },
      {
        "role": "associate",
        "scope": "self"
      },
      {
        "role": "tenant",
        "scope": "self"
      },
      {
        "role": "publisher",
        "scope": "self"
      },
      {
        "role": "support",
        "scope": "self"
      }
    ]
  },
  {
    "event": "tenant.membership",
    "source": "tenant_invite + membership transitions",
    "category": "operation",
    "recipients": [
      {
        "role": "tenant",
        "scope": "membership"
      },
      {
        "role": "owner",
        "scope": "org"
      }
    ]
  },
  {
    "event": "associate.changed",
    "source": "associate_share/associate_scope_revoke/associate_payment/associate_payment_reverse",
    "category": "operation",
    "recipients": [
      {
        "role": "associate",
        "scope": "self_finance"
      },
      {
        "role": "owner",
        "scope": "org"
      }
    ]
  },
  {
    "event": "supervision.assigned",
    "source": "supervision_task_create",
    "category": "operation",
    "recipients": [
      {
        "role": "concierge",
        "scope": "assigned"
      },
      {
        "role": "manager",
        "scope": "maintenance_site"
      }
    ]
  },
  {
    "event": "camera.health",
    "source": "verified gateway heartbeat (future)",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "video_grant"
      },
      {
        "role": "manager",
        "scope": "video_grant"
      },
      {
        "role": "concierge",
        "scope": "video_grant"
      }
    ]
  },
  {
    "event": "camera.alert",
    "source": "verified gateway event (future)",
    "category": "critical",
    "recipients": [
      {
        "role": "owner",
        "scope": "video_grant"
      },
      {
        "role": "manager",
        "scope": "video_grant"
      },
      {
        "role": "concierge",
        "scope": "video_grant"
      }
    ]
  },
  {
    "event": "camera.access",
    "source": "n5_camera_grant/revoke_grant",
    "category": "critical",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      },
      {
        "role": "manager",
        "scope": "self"
      },
      {
        "role": "concierge",
        "scope": "self"
      }
    ]
  },
  {
    "event": "support.created",
    "source": "central support ticket (future)",
    "category": "operation",
    "recipients": [
      {
        "role": "support",
        "scope": "assigned_case"
      }
    ]
  },
  {
    "event": "support.reply",
    "source": "central support public reply (future)",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "ticket_owner"
      },
      {
        "role": "manager",
        "scope": "ticket_owner"
      },
      {
        "role": "concierge",
        "scope": "ticket_owner"
      },
      {
        "role": "associate",
        "scope": "ticket_owner"
      },
      {
        "role": "tenant",
        "scope": "ticket_owner"
      },
      {
        "role": "publisher",
        "scope": "ticket_owner"
      }
    ]
  },
  {
    "event": "support.status",
    "source": "central support status/SLA (future)",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "ticket_owner"
      },
      {
        "role": "manager",
        "scope": "ticket_owner"
      },
      {
        "role": "concierge",
        "scope": "ticket_owner"
      },
      {
        "role": "associate",
        "scope": "ticket_owner"
      },
      {
        "role": "tenant",
        "scope": "ticket_owner"
      },
      {
        "role": "publisher",
        "scope": "ticket_owner"
      },
      {
        "role": "support",
        "scope": "assigned_case"
      }
    ]
  },
  {
    "event": "backup.failed",
    "source": "Drive backup job (future)",
    "category": "operation",
    "recipients": [
      {
        "role": "owner",
        "scope": "org"
      }
    ]
  }
].map(e=>Object.freeze({...e,recipients:Object.freeze(e.recipients.map(Object.freeze))})));
const byEvent=new Map(EVENTS.map(e=>[e.event,e]));
const id=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function planNotifications(event,candidates){
 if(!event||!id(event.orgId)||!id(event.objectId)||!id(event.eventId)||event.committed!==true)throw Error("UNVERIFIED_EVENT");
 const rule=byEvent.get(event.type);
 if(!rule||!Array.isArray(candidates))throw Error("UNKNOWN_EVENT_OR_RECIPIENTS");
 // A trusted adapter must establish each permission for this exact organization/object/event.
 const recipients=new Map();
 for(const c of candidates){
  if(!c||!id(c.accountId)||c.active!==true||c.authorized!==true||c.orgId!==event.orgId||c.objectId!==event.objectId||c.eventId!==event.eventId)continue;
  if(!rule.recipients.some(r=>r.role===c.role&&r.scope===c.scope))continue;
  recipients.set(c.accountId,{accountId:c.accountId,orgId:event.orgId,eventId:event.eventId,objectId:event.objectId,type:event.type,category:rule.category,translationKey:"notifications."+event.type,dedupKey:[event.orgId,event.eventId,event.type,c.accountId].join(":")});
 }
 return [...recipients.values()].sort((a,b)=>a.accountId.localeCompare(b.accountId));
}
