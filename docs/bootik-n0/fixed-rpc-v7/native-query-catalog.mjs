export default {
  "source": "BOOTIK F01 candidate; v6 baseline + delta 114–129",
  "queries": [
    {
      "role": "runtime",
      "q": "select discovery_at,tour_at from bootik.bk_onboarding where organization_id=$1 and app_id=$2 and user_id=$3",
      "line": 41,
      "id": "bk_r001",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "tour_at": "timestamp with time zone",
        "discovery_at": "timestamp with time zone"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select document_kind,version,sha256 from bootik.bk_legal_acceptances where organization_id=$1 and app_id=$2 and user_id=$3",
      "line": 42,
      "id": "bk_r002",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "sha256": "text",
        "version": "text",
        "document_kind": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select l.id,l.display_name as name from bootik.bk_member_sites ms join bootik.bk_locations l on l.id=ms.location_id and l.organization_id=ms.organization_id and l.app_id=ms.app_id where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=$3 and (ms.valid_from is null or ms.valid_from<=now()) and (ms.valid_until is null or ms.valid_until>now()) order by l.id",
      "line": 55,
      "id": "bk_r003",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "name": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_scope_stamp($1,$2,$3) as scope_stamp,(extract(epoch from clock_timestamp())*1000)::bigint as server_now,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes,(select (extract(epoch from min(valid_until))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and valid_until>now()) as assignment_end",
      "line": 57,
      "id": "bk_r004",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "server_now": "bigint",
        "scope_stamp": "text",
        "assignment_end": "bigint",
        "offline_minutes": "integer"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select s.organization_id,s.app_id,s.user_id,m.role,s.expires_at,s.device_session_id,coalesce(pc.requires_change,false) as requires_change from bootik.bk_sessions s join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where s.token_hash=$1 and s.revoked_at is null and s.expires_at>now() and m.active",
      "line": 62,
      "id": "bk_r005",
      "types": [
        "text"
      ],
      "columns": {
        "role": "text",
        "app_id": "uuid",
        "user_id": "uuid",
        "expires_at": "timestamp with time zone",
        "organization_id": "uuid",
        "requires_change": "boolean",
        "device_session_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "insert into bootik.bk_recovery_requests(identifier) values($1)",
      "line": 106,
      "id": "bk_r006",
      "types": [
        "text"
      ],
      "columns": null,
      "error": null
    },
    {
      "role": "runtime",
      "q": "select c.*,m.role,coalesce(pc.version,0) as version,coalesce(pc.requires_change,false) as requires_change from bootik.bk_credentials c join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.identifier=$1 and m.active",
      "line": 108,
      "id": "bk_r007",
      "types": [
        "text"
      ],
      "columns": {
        "role": "text",
        "app_id": "uuid",
        "user_id": "uuid",
        "version": "bigint",
        "salt_hex": "text",
        "identifier": "text",
        "verifier_hex": "text",
        "organization_id": "uuid",
        "requires_change": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select * from bootik.bk_issue_session($1,$2,$3,$4,$5,$6,$7,$8)",
      "line": 113,
      "id": "bk_r008",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text",
        "bigint",
        "uuid",
        "text"
      ],
      "columns": {
        "expires_at": "timestamp with time zone",
        "device_session_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "update bootik.bk_sessions s set token_hash=$1,expires_at=now()+interval '15 minutes',refresh_hash=$2 from bootik.bk_members m where s.refresh_hash=$3 and s.installation_id=$4 and s.revoked_at is null and s.refresh_expires_at>now() and m.organization_id=s.organization_id and m.app_id=s.app_id and m.user_id=s.user_id and m.active and not exists(select 1 from bootik.bk_password_controls pc where pc.organization_id=s.organization_id and pc.app_id=s.app_id and pc.user_id=s.user_id and pc.requires_change) returning s.organization_id,s.app_id,s.user_id,s.expires_at,s.device_session_id,m.role",
      "line": 119,
      "id": "bk_r009",
      "types": [
        "text",
        "text",
        "text",
        "uuid"
      ],
      "columns": null,
      "error": null
    },
    {
      "role": "runtime",
      "q": "update bootik.bk_sessions set revoked_at=now() where revoked_at is null and (token_hash=$1 or refresh_hash=$2)",
      "line": 127,
      "id": "bk_r010",
      "types": [
        "text",
        "text"
      ],
      "columns": null,
      "error": null
    },
    {
      "role": "runtime",
      "q": "select c.salt_hex,c.verifier_hex,coalesce(pc.version,0) as version from bootik.bk_credentials c left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3",
      "line": 132,
      "id": "bk_r011",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "version": "bigint",
        "salt_hex": "text",
        "verifier_hex": "text"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select bootik.bk_change_password($1,$2,$3,$4,$5,$6,$7) as changed",
      "line": 133,
      "id": "bk_r012",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "text",
        "bigint",
        "text",
        "text"
      ],
      "columns": {
        "changed": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "insert into bootik.bk_legal_acceptances(organization_id,app_id,user_id,document_kind,version,sha256,locale) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing",
      "line": 142,
      "id": "bk_r013",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text",
        "text",
        "text"
      ],
      "columns": null,
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_onboarding_step($1,$2,$3,$4)",
      "line": 145,
      "id": "bk_r014",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "text"
      ],
      "columns": null,
      "error": "column \"bk_onboarding_step\" has pseudo-type void"
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_assert_scope($1,$2,$3,$4)",
      "line": 152,
      "id": "bk_r015",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": null,
      "error": "column \"bk_assert_scope\" has pseudo-type void"
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_bind_device_site($1,$2,$3,$4,$5)",
      "line": 153,
      "id": "bk_r016",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "bk_bind_device_site": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_permits_operation($1,$2,$3,$4,$5::jsonb) as allowed",
      "line": 155,
      "id": "bk_r017",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "allowed": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_resource_gate($1,$2,$3,$4,$5,$6::jsonb) as allowed",
      "line": 156,
      "id": "bk_r018",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "allowed": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_has_entitlement($1,$2,$3) as active,bootik.bk_effective_plan($1,$2,$3) as plan,bootik.bk_has_capability($1,$2,$3,'consolidation') as consolidation,bootik.bk_has_capability($1,$2,$3,'automated_reorder') as automated_reorder,'BOOTIK-V1.1-20261126' as matrix_version,(select jsonb_object_agg(k,bootik.bk_has_capability($1,$2,$3,k)) from unnest(array['sales','stock','purchases','crm','finance','delivery','profile','exports','audit','security','ai_basic','consolidation','advanced_delegation','advanced_forecast','automated_reorder','advanced_analytics']) k) as capabilities",
      "line": 158,
      "id": "bk_r019",
      "types": [
        "uuid",
        "uuid",
        "text"
      ],
      "columns": {
        "plan": "text",
        "active": "boolean",
        "capabilities": "jsonb",
        "consolidation": "boolean",
        "matrix_version": "text",
        "automated_reorder": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_attendance_state($1,$2,$3,$4,$5,$6) as data",
      "line": 160,
      "id": "bk_r020",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "boolean"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_attendance_record($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 165,
      "id": "bk_r021",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_staff_state($1,$2,$3,$4,$5) as data",
      "line": 168,
      "id": "bk_r022",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_staff_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 176,
      "id": "bk_r023",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_loyalty_state($1,$2,$3,$4,$5) as data",
      "line": 179,
      "id": "bk_r024",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_loyalty_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 187,
      "id": "bk_r025",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_assert_business_scope($1,$2,$3,$4,$5,'partners')",
      "line": 190,
      "id": "bk_r026",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "bk_assert_business_scope": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,display_name from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and id=$4",
      "line": 191,
      "id": "bk_r027",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "display_name": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "with sales as (select c.id,c.created_at,c.total_fcfa,c.cash_fcfa,c.noncash_fcfa,c.credit_fcfa,c.receipt_snapshot->>'number' as number from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$3 and r.activity_id=$4 and c.customer_id=$5), recent as (select * from sales order by created_at desc,id limit 100) select count(*) as purchase_count,coalesce(sum(total_fcfa),0)::text as total_fcfa,coalesce(sum(cash_fcfa),0)::text as cash_fcfa,coalesce(sum(noncash_fcfa),0)::text as noncash_declared_fcfa,coalesce(sum(credit_fcfa),0)::text as original_credit_fcfa,case when count(*)>0 then round(sum(total_fcfa)::numeric/count(*))::text end as average_basket_fcfa,coalesce((select jsonb_agg(jsonb_build_object('id',id,'created_at',created_at,'number',number,'total_fcfa',total_fcfa::text,'cash_fcfa',cash_fcfa::text,'noncash_declared_fcfa',noncash_fcfa::text,'original_credit_fcfa',credit_fcfa::text) order by created_at desc,id) from recent),'[]'::jsonb) as items from sales",
      "line": 192,
      "id": "bk_r028",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "items": "jsonb",
        "cash_fcfa": "text",
        "total_fcfa": "text",
        "purchase_count": "bigint",
        "average_basket_fcfa": "text",
        "original_credit_fcfa": "text",
        "noncash_declared_fcfa": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_crm_profiles($1,$2,$3,$4,$5) as data",
      "line": 196,
      "id": "bk_r029",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_crm_profile_save($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 200,
      "id": "bk_r030",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_return_state($1,$2,$3,$4,$5) as data",
      "line": 214,
      "id": "bk_r031",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_return_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 220,
      "id": "bk_r032",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_credit_state($1,$2,$3,$4,$5) as data",
      "line": 223,
      "id": "bk_r033",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_credit_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 229,
      "id": "bk_r034",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_finance_state($1,$2,$3,$4,$5,$6::uuid[],$7) as data",
      "line": 232,
      "id": "bk_r035",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid[]",
        "integer"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_finance_account_create($1,$2,$3,$4,$5,$6,$7,$8,$9) as account_id",
      "line": 235,
      "id": "bk_r036",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text",
        "text"
      ],
      "columns": {
        "account_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_finance_post($1,$2,$3,$4,$5,$6,$7::jsonb) as entry_id",
      "line": 239,
      "id": "bk_r037",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "entry_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_business_overview($1,$2,$3,$4,$5,$6) as data",
      "line": 242,
      "id": "bk_r038",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "integer"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_followup_list($1,$2,$3,$4,$5) as data",
      "line": 245,
      "id": "bk_r039",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_followup_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 251,
      "id": "bk_r040",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select device_session_id,installation_id,platform,created_at,expires_at,refresh_expires_at,device_session_id=$4 as current from bootik.bk_sessions where organization_id=$1 and app_id=$2 and user_id=$3 and revoked_at is null and (expires_at>now() or refresh_expires_at>now()) order by created_at desc",
      "line": 254,
      "id": "bk_r041",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "current": "boolean",
        "platform": "text",
        "created_at": "timestamp with time zone",
        "expires_at": "timestamp with time zone",
        "installation_id": "uuid",
        "device_session_id": "uuid",
        "refresh_expires_at": "timestamp with time zone"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select coalesce((select max_member_sessions from bootik.bk_security_settings where organization_id=$1 and app_id=$2),2) as max_sessions,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes",
      "line": 255,
      "id": "bk_r042",
      "types": [
        "uuid",
        "uuid"
      ],
      "columns": {
        "max_sessions": "integer",
        "offline_minutes": "integer"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select coalesce((select max_devices from bootik.bk_site_device_policy where organization_id=$1 and app_id=$2 and location_id=$3),2) as max_site_devices",
      "line": 255,
      "id": "bk_r043",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "max_site_devices": "integer"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select not activity_restricted as allowed from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4",
      "line": 288,
      "id": "bk_r044",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "allowed": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select distinct on (ss.device_session_id) ss.device_session_id,ss.installation_id,ss.platform,ss.user_id,ss.created_at,ss.device_session_id=$4 as current from bootik.bk_device_site_bindings d join bootik.bk_sessions ss using(device_session_id) where d.organization_id=$1 and d.app_id=$2 and d.location_id=$3 and ss.revoked_at is null and (ss.expires_at>now() or ss.refresh_expires_at>now()) order by ss.device_session_id,ss.created_at desc",
      "line": 256,
      "id": "bk_r045",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "current": "boolean",
        "user_id": "uuid",
        "platform": "text",
        "created_at": "timestamp with time zone",
        "installation_id": "uuid",
        "device_session_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select * from bootik.bk_notification_inbox($1,$2,$3,$4) limit 100",
      "line": 259,
      "id": "bk_r046",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "read_at": "timestamp with time zone",
        "created_at": "timestamp with time zone",
        "event_code": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select coalesce((select approval_enabled from bootik.bk_notification_preferences where organization_id=$1 and app_id=$2 and user_id=$3),true) as approval_enabled",
      "line": 260,
      "id": "bk_r047",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "approval_enabled": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_notification_read($1,$2,$3,$4,$5) as read",
      "line": 263,
      "id": "bk_r048",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "read": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "insert into bootik.bk_notification_preferences(organization_id,app_id,user_id,approval_enabled) values($1,$2,$3,$4) on conflict(organization_id,app_id,user_id) do update set approval_enabled=excluded.approval_enabled",
      "line": 265,
      "id": "bk_r049",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "boolean"
      ],
      "columns": null,
      "error": null
    },
    {
      "role": "runtime",
      "q": "select q.id,q.activity_id,q.kind,q.amount_fcfa,q.payload,q.created_at,case when q.kind='purchase-pay' and exists(select 1 from bootik.bk_supplier_payments p where p.id=q.id and p.actor=q.actor) then 'executed' when q.kind in ('cash-movement','cash-close') and exists(select 1 from bootik.bk_cash_operation_receipts p where p.id=q.id and p.actor=q.actor and p.organization_id=q.organization_id and p.app_id=q.app_id) then 'executed' else q.state end as state from bootik.bk_approval_requests q where q.organization_id=$1 and q.app_id=$2 and q.actor=$3 and q.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,q.activity_id) order by q.created_at desc limit 100",
      "line": 268,
      "id": "bk_r050",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "kind": "text",
        "state": "text",
        "payload": "jsonb",
        "created_at": "timestamp with time zone",
        "activity_id": "uuid",
        "amount_fcfa": "bigint"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,activity_id,kind,amount_fcfa,payload,state from bootik.bk_approval_requests where organization_id=$1 and app_id=$2 and actor=$3 and location_id=$4 and id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,activity_id)",
      "line": 271,
      "id": "bk_r051",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "kind": "text",
        "state": "text",
        "payload": "jsonb",
        "activity_id": "uuid",
        "amount_fcfa": "bigint"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select activity_id,kind,threshold_fcfa from bootik.bk_approval_policies where organization_id=$1 and app_id=$2 and location_id=$3 order by activity_id,kind",
      "line": 279,
      "id": "bk_r052",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "kind": "text",
        "activity_id": "uuid",
        "threshold_fcfa": "bigint"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select id,activity_id,actor,kind,amount_fcfa,payload,state,created_at from bootik.bk_approval_requests where organization_id=$1 and app_id=$2 and location_id=$3 and state='pending' order by created_at limit 100",
      "line": 279,
      "id": "bk_r053",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "kind": "text",
        "actor": "uuid",
        "state": "text",
        "payload": "jsonb",
        "created_at": "timestamp with time zone",
        "activity_id": "uuid",
        "amount_fcfa": "bigint"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select bootik.bk_approval_admin($1,$2,$3,$4,$5,$6::jsonb) as result",
      "line": 285,
      "id": "bk_r054",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "result": "jsonb"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select id,activity_id,code,label,'workstation' as kind from bootik.bk_workstations where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,code,label,'territory' from bootik.bk_territories where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,code,name,'register' from bootik.bk_registers where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,location_code,label,'storage' from bootik.bk_storage_locations where organization_id=$1 and app_id=$2 and location_id=$3 order by kind,label",
      "line": 288,
      "id": "bk_r055",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "code": "text",
        "kind": "text",
        "label": "text",
        "activity_id": "uuid"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select bootik.bk_resource_admin($1,$2,$3,$4,$5,$6::jsonb) as result",
      "line": 295,
      "id": "bk_r056",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "result": "jsonb"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select id,display_name,function_code,activities,state,created_at,completed_at,member_id from bootik.bk_member_requests where organization_id=$1 and app_id=$2 and location_id=$4 and requested_by=$3 order by created_at desc limit 100",
      "line": 299,
      "id": "bk_r057",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "state": "text",
        "member_id": "uuid",
        "activities": "jsonb",
        "created_at": "timestamp with time zone",
        "completed_at": "timestamp with time zone",
        "display_name": "text",
        "function_code": "text"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select bootik.bk_request_member($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) as id",
      "line": 304,
      "id": "bk_r058",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text",
        "jsonb",
        "text"
      ],
      "columns": {
        "id": "uuid"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select q.id,q.created_at,c.identifier,c.user_id from bootik.bk_recovery_requests q join bootik.bk_credentials c on c.identifier=q.identifier join bootik.bk_members m using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id<>$3 and m.active and m.role<>'promoteur' and q.processed_at is null and exists(select 1 from bootik.bk_member_sites ms where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=c.user_id and ms.location_id=$4) and not exists(select 1 from bootik.bk_member_sites ms where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=c.user_id and not exists(select 1 from bootik.bk_member_sites mine where mine.organization_id=$1 and mine.app_id=$2 and mine.user_id=$3 and mine.location_id=ms.location_id and not mine.activity_restricted)) order by q.created_at desc limit 100",
      "line": 307,
      "id": "bk_r059",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "user_id": "uuid",
        "created_at": "timestamp with time zone",
        "identifier": "text"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select bootik.bk_complete_recovery($1,$2,$3,$4,$5,$6,$7,$8,$9) as completed",
      "line": 311,
      "id": "bk_r060",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text",
        "text",
        "text"
      ],
      "columns": {
        "completed": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,action,target,actor,site_id,created_at from bootik.bk_security_audit where organization_id=$1 and app_id=$2 and (site_id=$4 or (site_id is null and actor=$3)) order by created_at desc limit 200",
      "line": 315,
      "id": "bk_r061",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "actor": "uuid",
        "action": "text",
        "target": "uuid",
        "site_id": "uuid",
        "created_at": "timestamp with time zone"
      },
      "error": null
    },
    {
      "role": "security",
      "q": "select bootik.bk_admin_action($1,$2,$3,$4,$5,$6::jsonb) as result",
      "line": 323,
      "id": "bk_r062",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "result": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_start_trial($1,$2,$3,$4,$5,$6) as expires_at",
      "line": 325,
      "id": "bk_r063",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text"
      ],
      "columns": {
        "expires_at": "timestamp with time zone"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_prepare_subscription($1,$2,$3,$4,$5,$6,$7,$8,$9) as id",
      "line": 327,
      "id": "bk_r064",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text",
        "integer",
        "text",
        "uuid"
      ],
      "columns": {
        "id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state from bootik.bk_payment_intents where id=$1",
      "line": 328,
      "id": "bk_r065",
      "types": [
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "state": "text",
        "channel": "text",
        "expires_at": "timestamp with time zone",
        "amount_fcfa": "bigint",
        "beneficiary": "text",
        "destination": "text",
        "instructions": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,paid_period_id from bootik.bk_payment_intents where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4 and universe=$5 order by created_at desc limit 1",
      "line": 331,
      "id": "bk_r066",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text"
      ],
      "columns": {
        "id": "uuid",
        "state": "text",
        "channel": "text",
        "expires_at": "timestamp with time zone",
        "amount_fcfa": "bigint",
        "beneficiary": "text",
        "destination": "text",
        "instructions": "text",
        "paid_period_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,paid_period_id from bootik.bk_payment_intents where id=$1 and organization_id=$2 and app_id=$3 and user_id=$4 and location_id=$5",
      "line": 334,
      "id": "bk_r067",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "state": "text",
        "channel": "text",
        "expires_at": "timestamp with time zone",
        "amount_fcfa": "bigint",
        "beneficiary": "text",
        "destination": "text",
        "instructions": "text",
        "paid_period_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_submit_debit($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as accepted",
      "line": 338,
      "id": "bk_r068",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "bigint",
        "text",
        "timestamp with time zone",
        "text"
      ],
      "columns": {
        "accepted": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_request_support($1,$2,$3,$4,$5,$6) as request_id",
      "line": 340,
      "id": "bk_r069",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "boolean"
      ],
      "columns": {
        "request_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_support_state($1,$2,$3,$4) as data",
      "line": 341,
      "id": "bk_r070",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_support_message($1,$2,$3,$4,$5,$6,$7) as event_id",
      "line": 342,
      "id": "bk_r071",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_wheel_state($1,$2,$3,$4,$5) as data",
      "line": 343,
      "id": "bk_r072",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_wheel_draft($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 344,
      "id": "bk_r073",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_cancel_support($1,$2,$3,$4,$5) as cancelled",
      "line": 345,
      "id": "bk_r074",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "cancelled": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_record_stock_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as stock_event_id",
      "line": 348,
      "id": "bk_r075",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "numeric",
        "text",
        "text",
        "bigint"
      ],
      "columns": {
        "stock_event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_sell_item($1,$2,$3,$4,$5,$6,$7,$8,$9) as sale_group_id",
      "line": 354,
      "id": "bk_r076",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "numeric",
        "bigint"
      ],
      "columns": {
        "sale_group_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_setup_stock($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as setup_id",
      "line": 361,
      "id": "bk_r077",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "setup_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_record_sale($1,$2,$3,$4,$5,$6,$7,$8) as sale_id",
      "line": 369,
      "id": "bk_r078",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "numeric",
        "bigint",
        "text"
      ],
      "columns": {
        "sale_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select m.user_id,m.role,m.active,ms.activity_restricted,ms.valid_from,ms.valid_until,f.function_code,p.display_name from bootik.bk_members m join bootik.bk_member_sites ms using(organization_id,app_id,user_id) left join bootik.bk_member_functions f using(organization_id,app_id,user_id) left join bootik.bk_member_profiles p using(organization_id,app_id,user_id) where m.organization_id=$1 and m.app_id=$2 and ms.location_id=$3 order by m.role,m.user_id",
      "line": 370,
      "id": "bk_r079",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "role": "text",
        "active": "boolean",
        "user_id": "uuid",
        "valid_from": "timestamp with time zone",
        "valid_until": "timestamp with time zone",
        "display_name": "text",
        "function_code": "text",
        "activity_restricted": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select a.id,a.display_name,a.profile_code,a.universe_code from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id) order by a.display_name",
      "line": 371,
      "id": "bk_r080",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "display_name": "text",
        "profile_code": "text",
        "universe_code": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_create_master($1,$2,$3,$4,$5,$6,$7,$8) as entity_id",
      "line": 374,
      "id": "bk_r081",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "entity_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_can_access_activity($1,$2,$3,$4,$5) and exists(select 1 from bootik.bk_activity_locations where organization_id=$1 and app_id=$2 and location_id=$4 and activity_id=$5) as permitted",
      "line": 377,
      "id": "bk_r082",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "permitted": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,display_name,phone,email from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and status='active' order by display_name,id limit 500",
      "line": 378,
      "id": "bk_r083",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "email": "text",
        "phone": "text",
        "display_name": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,display_name,phone,whatsapp_phone,email,payment_terms from bootik.bk_suppliers where organization_id=$1 and app_id=$2 and activity_id=$3 and status='active' order by display_name,id limit 500",
      "line": 378,
      "id": "bk_r084",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "email": "text",
        "phone": "text",
        "display_name": "text",
        "payment_terms": "jsonb",
        "whatsapp_phone": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select count(*)::text as sales_count,coalesce(sum(total_fcfa),0)::text as revenue_fcfa from bootik.bk_sales where organization_id=$1 and app_id=$2 and location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,activity_id) and created_at>=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala' and created_at<=now()",
      "line": 380,
      "id": "bk_r085",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "sales_count": "text",
        "revenue_fcfa": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select a.profile_code,a.universe_code from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.id=$5 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id)",
      "line": 382,
      "id": "bk_r086",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "profile_code": "text",
        "universe_code": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select sku,barcode from bootik.bk_catalog_items where organization_id=$1 and app_id=$2 and activity_id=$3 and (sku=any($4::text[]) or barcode=any($5::text[]))",
      "line": 389,
      "id": "bk_r087",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "text[]",
        "text[]"
      ],
      "columns": {
        "sku": "text",
        "barcode": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_apply_stock_import($1,$2,$3,$4,$5,$6,$7::jsonb) as report",
      "line": 393,
      "id": "bk_r088",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "report": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_count_batch($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as batch_id",
      "line": 399,
      "id": "bk_r089",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "batch_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_ship_transfer($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as transfer_id",
      "line": 401,
      "id": "bk_r090",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "numeric",
        "text",
        "text"
      ],
      "columns": {
        "transfer_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_receive_transfer($1,$2,$3,$4,$5,$6,$7,$8) as receipt_id",
      "line": 402,
      "id": "bk_r091",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "numeric",
        "text"
      ],
      "columns": {
        "receipt_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select t.id,t.source_site,t.destination_site,t.quantity,t.received,t.shipped_at,c.display_name,l1.display_name as source_name,l2.display_name as destination_name from bootik.bk_stock_transfers t join bootik.bk_catalog_items c on c.id=t.item_id join bootik.bk_locations l1 on l1.id=t.source_site join bootik.bk_locations l2 on l2.id=t.destination_site where t.organization_id=$1 and t.app_id=$2 and $4 in (t.source_site,t.destination_site) and bootik.bk_can_access_activity($1,$2,$3,$4,t.activity_id) order by t.shipped_at desc limit 200",
      "line": 403,
      "id": "bk_r092",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "quantity": "numeric(20,6)",
        "received": "numeric(20,6)",
        "shipped_at": "timestamp with time zone",
        "source_name": "text",
        "source_site": "uuid",
        "display_name": "text",
        "destination_name": "text",
        "destination_site": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select exists(select 1 from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and a.id=$5 and a.status='active' and al.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id) and bootik.bk_has_capability($1,$2,a.universe_code,'sales')) as allowed",
      "line": 405,
      "id": "bk_r093",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "allowed": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select c.id,c.receipt_snapshot as receipt from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) and (c.actor=$3 or $6::boolean) and c.created_at>=now()-($7::integer*interval '1 day') and c.receipt_snapshot ? 'number' order by c.created_at desc,c.id limit 101",
      "line": 406,
      "id": "bk_r094",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "boolean",
        "integer"
      ],
      "columns": {
        "id": "uuid",
        "receipt": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_can_access_activity($1,$2,$3,$4,$5) and exists(select 1 from bootik.bk_activity_locations where organization_id=$1 and app_id=$2 and location_id=$4 and activity_id=$5) as allowed",
      "line": 444,
      "id": "bk_r095",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "allowed": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select r.id,r.code,r.name,exists(select 1 from bootik.bk_cash_sessions c where c.register_id=r.id and c.closed_at is null) as occupied from bootik.bk_registers r where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_activity_access($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) order by r.code",
      "line": 411,
      "id": "bk_r096",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "code": "text",
        "name": "text",
        "occupied": "boolean"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select c.id,c.register_id,r.name as register_name,c.opened_by=$3 as own,c.opening_float_fcfa,c.closed_at,c.expected_close_fcfa,c.counted_close_fcfa,(c.opening_float_fcfa+(select coalesce(sum(cash_fcfa),0) from bootik.bk_cash_checkouts where session_id=c.id)+(select coalesce(sum(case when kind='in' then amount_fcfa else -amount_fcfa end),0) from bootik.bk_cash_movements where session_id=c.id))::text as theoretical_fcfa from bootik.bk_cash_sessions c join bootik.bk_registers r on r.id=c.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_activity_access($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) and (c.opened_by=$3 or $6::boolean) order by c.opened_at desc limit 200",
      "line": 412,
      "id": "bk_r097",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "boolean"
      ],
      "columns": {
        "id": "uuid",
        "own": "boolean",
        "closed_at": "timestamp with time zone",
        "register_id": "uuid",
        "register_name": "text",
        "theoretical_fcfa": "text",
        "counted_close_fcfa": "bigint",
        "opening_float_fcfa": "bigint",
        "expected_close_fcfa": "bigint"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select id,display_name from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and status='active' order by display_name,id limit 500",
      "line": 413,
      "id": "bk_r098",
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "display_name": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_approval_preflight($1,$2,$3,$4,$5,$6::jsonb) as state",
      "line": 440,
      "id": "bk_r099",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "state": "text"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_cash_action($1,$2,$3,$4,$5,$6::jsonb) as receipt",
      "line": 425,
      "id": "bk_r100",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "receipt": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_purchase_group_create($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) as group_id",
      "line": 428,
      "id": "bk_r101",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "jsonb"
      ],
      "columns": {
        "group_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_purchase_group_list($1,$2,$3,$4,$5) as data",
      "line": 431,
      "id": "bk_r102",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_purchase_create($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as order_id",
      "line": 434,
      "id": "bk_r103",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "numeric",
        "bigint"
      ],
      "columns": {
        "order_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_purchase_receive($1,$2,$3,$4,$5,$6,$7,$8) as receipt_id",
      "line": 437,
      "id": "bk_r104",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "numeric",
        "bigint"
      ],
      "columns": {
        "receipt_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_purchase_pay($1,$2,$3,$4,$5,$6,$7,$8,$9) as payment_id",
      "line": 441,
      "id": "bk_r105",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "bigint",
        "text",
        "text"
      ],
      "columns": {
        "payment_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select o.id,o.reference,o.quantity,o.received_quantity,o.unit_cost_fcfa,o.received_amount_fcfa,o.paid_amount_fcfa,(o.received_amount_fcfa-o.paid_amount_fcfa) as payable_fcfa,case when o.quantity=o.received_quantity then 'received' when o.received_quantity>0 then 'partial' else 'ordered' end as state,c.display_name as item_name,s.display_name as supplier_name from bootik.bk_purchase_orders o join bootik.bk_inventory_balances b on b.id=o.balance_id join bootik.bk_catalog_items c on c.id=b.item_id join bootik.bk_suppliers s on s.id=o.supplier_id where o.organization_id=$1 and o.app_id=$2 and o.location_id=$4 and o.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,o.activity_id) order by o.created_at desc limit 201",
      "line": 445,
      "id": "bk_r106",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "id": "uuid",
        "state": "text",
        "quantity": "numeric(20,6)",
        "item_name": "text",
        "reference": "text",
        "payable_fcfa": "bigint",
        "supplier_name": "text",
        "unit_cost_fcfa": "bigint",
        "paid_amount_fcfa": "bigint",
        "received_quantity": "numeric(20,6)",
        "received_amount_fcfa": "bigint"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select c.id as item_id,c.sku,c.display_name,a.display_name as activity_name,coalesce(sum(b.quantity_on_hand),0)::text as quantity_on_hand,coalesce(sum(case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0)::text as available,r.minimum_quantity,r.target_quantity,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::int as uncosted_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else round(coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0))::text end as valuation_fcfa,count(*) filter(where b.quantity_on_hand>0 and l.expires_at between current_date and current_date+30 and l.quality_state='available')::int as expiring_balances,count(*) filter(where b.quantity_on_hand>0 and (l.expires_at<current_date or l.quality_state<>'available'))::int as blocked_balances from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on c.id=b.item_id and c.organization_id=b.organization_id and c.app_id=b.app_id and c.activity_id=b.activity_id join bootik.bk_activities a on a.id=b.activity_id and a.organization_id=b.organization_id and a.app_id=b.app_id left join bootik.bk_product_lots l on l.id=b.lot_id left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' group by c.id,c.sku,c.display_name,a.display_name,r.minimum_quantity,r.target_quantity order by c.display_name,c.id limit 10001",
      "line": 448,
      "id": "bk_r107",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "sku": "text",
        "item_id": "uuid",
        "available": "text",
        "display_name": "text",
        "activity_name": "text",
        "valuation_fcfa": "text",
        "target_quantity": "numeric(20,6)",
        "blocked_balances": "integer",
        "minimum_quantity": "numeric(20,6)",
        "quantity_on_hand": "text",
        "expiring_balances": "integer",
        "uncosted_balances": "integer"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select b.id as balance_id,c.id as item_id,c.sku,c.barcode,c.display_name,c.base_unit_code,c.is_serialized,a.profile_code,a.id as activity_id,a.display_name as activity_name,l.lot_code,l.expires_at::text,l.quality_state,sl.label as storage_label,sl.location_code,b.quantity_on_hand,b.quantity_reserved,b.quantity_damaged,b.updated_at::text as stock_version,p.unit_price_fcfa,case when $6::boolean then b.unit_cost_fcfa else null end as unit_cost_fcfa,case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end as available,r.minimum_quantity,r.target_quantity,(select coalesce(jsonb_agg(jsonb_build_object('unit_code',iu.unit_code,'factor',iu.to_base_factor) order by iu.unit_role,iu.unit_code),'[]'::jsonb) from bootik.bk_item_units iu where iu.item_id=c.id and iu.organization_id=c.organization_id and iu.app_id=c.app_id and iu.activity_id=c.activity_id and iu.unit_role in ('base','sale')) as sale_units from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on (c.id,c.organization_id,c.activity_id,c.app_id)=(b.item_id,b.organization_id,b.activity_id,b.app_id) join bootik.bk_sale_prices p on (p.item_id,p.organization_id,p.activity_id,p.app_id)=(b.item_id,b.organization_id,b.activity_id,b.app_id) join bootik.bk_activities a on (a.id,a.organization_id,a.app_id)=(b.activity_id,b.organization_id,b.app_id) left join bootik.bk_product_lots l on (l.id,l.item_id,l.activity_id,l.organization_id,l.app_id)=(b.lot_id,b.item_id,b.activity_id,b.organization_id,b.app_id) left join bootik.bk_storage_locations sl on (sl.id,sl.organization_id,sl.activity_id,sl.location_id,sl.app_id)=(b.storage_location_id,b.organization_id,b.activity_id,b.location_id,b.app_id) left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' and ($5::uuid is null or b.id>$5::uuid) order by b.id limit 501",
      "line": 454,
      "id": "bk_r108",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "boolean"
      ],
      "columns": {
        "sku": "text",
        "barcode": "text",
        "item_id": "uuid",
        "lot_code": "text",
        "available": "numeric",
        "balance_id": "uuid",
        "expires_at": "text",
        "sale_units": "jsonb",
        "activity_id": "uuid",
        "display_name": "text",
        "profile_code": "text",
        "activity_name": "text",
        "is_serialized": "boolean",
        "location_code": "text",
        "quality_state": "text",
        "stock_version": "text",
        "storage_label": "text",
        "base_unit_code": "text",
        "unit_cost_fcfa": "numeric",
        "target_quantity": "numeric(20,6)",
        "unit_price_fcfa": "bigint",
        "minimum_quantity": "numeric(20,6)",
        "quantity_damaged": "numeric(20,6)",
        "quantity_on_hand": "numeric(20,6)",
        "quantity_reserved": "numeric(20,6)"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_objective_state($1,$2,$3,$4,$5) as data",
      "line": 204,
      "id": "bk_r109",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_charge_state($1,$2,$3,$4,$5) as data",
      "line": 204,
      "id": "bk_r110",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_objective_create($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 211,
      "id": "bk_r111",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_charge_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id",
      "line": 211,
      "id": "bk_r112",
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "event_id": "uuid"
      },
      "error": null
    },
    {
      "role": "runtime",
      "q": "select bootik.bk_edge_auth_attempt($1) as allowed",
      "line": 0,
      "id": "bk_r113",
      "types": [
        "integer"
      ],
      "columns": {
        "allowed": "boolean"
      },
      "error": null
    },
    {
      "id": "bk_r114",
      "role": "runtime",
      "q": "select bootik.bk_reserve_activation_attempt($1,$2,$3,$4) as allowed",
      "line": 124,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "bigint"
      ],
      "columns": {
        "allowed": "boolean"
      },
      "error": null
    },
    {
      "id": "bk_r115",
      "role": "security",
      "q": "select bootik.bk_complete_setup($1,$2,$3,$4,$5,$6,$7,$8) as changed",
      "line": 156,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "text",
        "bigint",
        "text",
        "text",
        "text"
      ],
      "columns": {
        "changed": "boolean"
      },
      "error": null
    },
    {
      "id": "bk_r116",
      "role": "security",
      "q": "select bootik.bk_complete_recovery_v2($1,$2,$3,$4,$5,$6,$7,$8,$9) as completed",
      "line": 370,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "text",
        "text",
        "text"
      ],
      "columns": {
        "completed": "boolean"
      },
      "error": null
    },
    {
      "id": "bk_r117",
      "role": "runtime",
      "q": "select bootik.bk_consignment_return($1,$2,$3,$4,$5,$6::jsonb) as data",
      "line": 287,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "id": "bk_r118",
      "role": "runtime",
      "q": "select bootik.bk_network_trade($1,$2,$3,$4,$5,$6::jsonb) as data",
      "line": 291,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "id": "bk_r119",
      "role": "runtime",
      "q": "select bootik.bk_network_invitation($1,$2,$3,$4,$5,$6::jsonb) as data",
      "line": 295,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "id": "bk_r120",
      "role": "runtime",
      "q": "select bootik.bk_network_links($1,$2,$3,$4,$5) as data",
      "line": 298,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    },
    {
      "id": "bk_r121",
      "role": "runtime",
      "q": "select bootik.bk_scope_stamp($1,$2,$3) as scope_stamp,(select function_code from bootik.bk_member_functions where organization_id=$1 and app_id=$2 and user_id=$3) as function_code,(extract(epoch from clock_timestamp())*1000)::bigint as server_now,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes,(select (extract(epoch from min(valid_until))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and valid_until>now()) as assignment_end,(select (extract(epoch from min(valid_from))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and valid_from>now() and (valid_until is null or valid_until>valid_from)) as assignment_start,(select count(*)::int from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and (valid_until is null or valid_until>now())) as active_sites",
      "line": 66,
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "scope_stamp": "text",
        "function_code": "text",
        "server_now": "bigint",
        "offline_minutes": "integer",
        "assignment_end": "bigint",
        "assignment_start": "bigint",
        "active_sites": "integer"
      },
      "error": null
    },
    {
      "id": "bk_r122",
      "role": "runtime",
      "q": "select c.*,m.role,coalesce(pc.version,0) as version,coalesce(pc.requires_change,false) as requires_change,pc.activation_expires_at from bootik.bk_credentials c join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.identifier=$1 and m.active",
      "line": 120,
      "types": [
        "text"
      ],
      "columns": {
        "role": "text",
        "app_id": "uuid",
        "user_id": "uuid",
        "version": "bigint",
        "salt_hex": "text",
        "identifier": "text",
        "verifier_hex": "text",
        "organization_id": "uuid",
        "requires_change": "boolean",
        "activation_expires_at": "timestamp with time zone"
      },
      "error": null
    },
    {
      "id": "bk_r123",
      "role": "runtime",
      "q": "select c.salt_hex,c.verifier_hex,pc.version from bootik.bk_credentials c join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3 and pc.requires_change",
      "line": 154,
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "salt_hex": "text",
        "verifier_hex": "text",
        "version": "bigint"
      },
      "error": null
    },
    {
      "id": "bk_r124",
      "role": "runtime",
      "q": "select c.salt_hex,c.verifier_hex,coalesce(pc.version,0) as version,pc.activation_expires_at from bootik.bk_credentials c left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3",
      "line": 159,
      "types": [
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "salt_hex": "text",
        "verifier_hex": "text",
        "version": "bigint",
        "activation_expires_at": "timestamp with time zone"
      },
      "error": null
    },
    {
      "id": "bk_r125",
      "role": "runtime",
      "q": "select bootik.bk_has_capability($1,$2,$3,'finance') as enabled",
      "line": 273,
      "types": [
        "uuid",
        "uuid",
        "text"
      ],
      "columns": {
        "enabled": "boolean"
      },
      "error": null
    },
    {
      "id": "bk_r126",
      "role": "runtime",
      "q": "with eligible as (select a.id from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.universe_code=$5 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id)), sold as (select count(*)::text as sales_lines,coalesce(sum(s.total_fcfa),0)::text as revenue_fcfa from bootik.bk_sales s join eligible e on e.id=s.activity_id where s.organization_id=$1 and s.app_id=$2 and s.location_id=$4 and s.created_at>=(((now() at time zone 'Africa/Douala')::date-($6::int-1))::timestamp at time zone 'Africa/Douala') and s.created_at<=now())  , flags as (select bootik.bk_has_capability($1,$2,$5,'consolidation') as premium,bootik.bk_has_capability($1,$2,$5,'stock') as stock_allowed), physical as (select count(distinct (b.activity_id,b.item_id)) filter(where b.quantity_on_hand>0)::text as stocked_references,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::text as unknown_cost_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0)::text end as physical_value_fcfa from bootik.bk_inventory_balances b join eligible e on e.id=b.activity_id where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and (select premium and stock_allowed from flags)), transit as (select count(*)::text as outgoing_open_transfers,count(*) filter(where t.unit_cost_snapshot_fcfa is null)::text as unknown_cost_transfers,case when count(*) filter(where t.unit_cost_snapshot_fcfa is null)>0 then null else coalesce(sum((t.quantity-t.received)*t.unit_cost_snapshot_fcfa),0)::text end as transit_value_fcfa from bootik.bk_stock_transfers t join eligible e on e.id=t.activity_id join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(t.source_balance,t.organization_id,t.app_id,t.activity_id,t.source_site) where t.organization_id=$1 and t.app_id=$2 and t.source_site=$4 and t.quantity>t.received and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and (select premium and stock_allowed from flags)), posted_rows as (select f.id,f.activity_id,f.lines from bootik.bk_finance_entries f join eligible e on e.id=f.activity_id where f.organization_id=$1 and f.app_id=$2 and f.location_id=$4 and f.entry_date between (now() at time zone 'Africa/Douala')::date-($6::int-1) and (now() at time zone 'Africa/Douala')::date and (select premium from flags)), posted as (select count(*)::text as posted_entries from posted_rows), ledger as (select coalesce(sum((ln->>'debit_fcfa')::numeric),0)::text as debit_fcfa,coalesce(sum((ln->>'credit_fcfa')::numeric),0)::text as credit_fcfa,coalesce(sum(case when ac.category='revenue' then (ln->>'credit_fcfa')::numeric-(ln->>'debit_fcfa')::numeric else 0 end),0)::text as revenue_fcfa,coalesce(sum(case when ac.category='expense' then (ln->>'debit_fcfa')::numeric-(ln->>'credit_fcfa')::numeric else 0 end),0)::text as expense_fcfa,count(*) filter(where ac.id is null)::text as unmatched_lines from posted_rows f cross join lateral jsonb_array_elements(f.lines) ln left join bootik.bk_finance_accounts ac on ac.id=(ln->>'account_id')::uuid and ac.organization_id=$1 and ac.app_id=$2 and ac.activity_id=f.activity_id) select $5::text as universe,$6::int as days,now() as as_of,(select count(*)::int from eligible) as activity_count,sold.*,case when (select premium from flags) then jsonb_build_object('posted_entries',posted.posted_entries,'ledger',to_jsonb(ledger)||jsonb_build_object('start_date',((now() at time zone 'Africa/Douala')::date-($6::int-1))::text,'end_date',(now() at time zone 'Africa/Douala')::date::text),'inventory',case when (select stock_allowed from flags) then to_jsonb(physical)||to_jsonb(transit) else null end) else null end as consolidation from sold cross join physical cross join transit cross join posted cross join ledger",
      "line": 274,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "text",
        "integer"
      ],
      "columns": {
        "universe": "text",
        "days": "integer",
        "as_of": "timestamp with time zone",
        "activity_count": "integer",
        "sales_lines": "text",
        "revenue_fcfa": "text",
        "consolidation": "jsonb"
      },
      "error": null
    },
    {
      "id": "bk_r127",
      "role": "runtime",
      "q": "select bootik.bk_assert_business_scope($1,$2,$3,$4,$5,'dashboard')",
      "line": 277,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "bk_assert_business_scope": "text"
      },
      "error": null
    },
    {
      "id": "bk_r128",
      "role": "runtime",
      "q": "with period as (select ((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') as until_at,(((now() at time zone 'Africa/Douala')::date-$6::int)::timestamp at time zone 'Africa/Douala') as since_at), sold as (select b.item_id,sum(s.quantity) filter(where s.created_at>=p.since_at and s.created_at<p.until_at) as sold,min(s.created_at) as first_sale from bootik.bk_sales s join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(s.balance_id,s.organization_id,s.app_id,s.activity_id,s.location_id) cross join period p where s.organization_id=$1 and s.app_id=$2 and s.location_id=$4 and s.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,$5) and s.created_at<p.until_at group by b.item_id), stock as (select c.id,c.display_name,c.base_unit_code,r.safety_quantity,r.target_quantity,coalesce(sum(case when b.id is null or (b.lot_id is not null and (l.quality_state is distinct from 'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0) as available from bootik.bk_catalog_items c join bootik.bk_reorder_policies r on (r.item_id,r.organization_id,r.app_id,r.activity_id)=(c.id,c.organization_id,c.app_id,c.activity_id) and r.location_id=$4 left join bootik.bk_inventory_balances b on (b.item_id,b.organization_id,b.app_id,b.activity_id)=(c.id,c.organization_id,c.app_id,c.activity_id) and b.location_id=$4 left join bootik.bk_product_lots l on (l.id,l.item_id,l.organization_id,l.app_id,l.activity_id)=(b.lot_id,b.item_id,b.organization_id,b.app_id,b.activity_id) where c.organization_id=$1 and c.app_id=$2 and c.activity_id=$5 and c.status='active' and not c.is_serialized group by c.id,c.display_name,c.base_unit_code,r.safety_quantity,r.target_quantity), incoming as (select b.item_id,sum(o.quantity-o.received_quantity) as outstanding from bootik.bk_purchase_orders o join bootik.bk_inventory_balances b on (b.id,b.organization_id,b.app_id,b.activity_id,b.location_id)=(o.balance_id,o.organization_id,o.app_id,o.activity_id,o.location_id) where o.organization_id=$1 and o.app_id=$2 and o.location_id=$4 and o.activity_id=$5 and o.received_quantity<o.quantity group by b.item_id), estimates as (select t.*,s.sold,coalesce(i.outstanding,0) as outstanding,case when s.first_sale<=p.since_at and s.sold>0 then s.sold/$6::numeric end as daily from stock t left join sold s on s.item_id=t.id left join incoming i on i.item_id=t.id cross join period p) select id as item_id,display_name,base_unit_code,available::text,outstanding::text as open_purchase_quantity,case when daily is null then 'insufficient_history' else 'estimate' end as status,round(daily,6)::text as daily_demand,round(available/nullif(daily,0),2)::text as days_to_stockout,case when daily is not null then available-daily*$7::int<=safety_quantity end as at_risk,case when daily is not null then round(greatest(0,target_quantity-available+daily*$7::int),6)::text end as suggested_before_inbound from estimates order by (daily is not null and available-daily*$7::int<=safety_quantity) desc nulls last,display_name,id limit 201",
      "line": 279,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "integer",
        "integer"
      ],
      "columns": {
        "item_id": "uuid",
        "display_name": "text",
        "base_unit_code": "text",
        "available": "text",
        "open_purchase_quantity": "text",
        "status": "text",
        "daily_demand": "text",
        "days_to_stockout": "text",
        "at_risk": "boolean",
        "suggested_before_inbound": "text"
      },
      "error": null
    },
    {
      "id": "bk_r129",
      "role": "runtime",
      "q": "select c.id as item_id,c.sku,c.display_name,a.id as activity_id,a.display_name as activity_name,coalesce(sum(b.quantity_on_hand),0)::text as quantity_on_hand,coalesce(sum(case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0)::text as available,r.minimum_quantity,r.target_quantity,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::int as uncosted_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else round(coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0))::text end as valuation_fcfa,count(*) filter(where b.quantity_on_hand>0 and l.expires_at between current_date and current_date+30 and l.quality_state='available')::int as expiring_balances,count(*) filter(where b.quantity_on_hand>0 and (l.expires_at<current_date or l.quality_state<>'available'))::int as blocked_balances from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on c.id=b.item_id and c.organization_id=b.organization_id and c.app_id=b.app_id and c.activity_id=b.activity_id join bootik.bk_activities a on a.id=b.activity_id and a.organization_id=b.organization_id and a.app_id=b.app_id left join bootik.bk_product_lots l on l.id=b.lot_id left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' group by c.id,c.sku,c.display_name,a.id,a.display_name,r.minimum_quantity,r.target_quantity order by c.display_name,c.id limit 10001",
      "line": 508,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid"
      ],
      "columns": {
        "item_id": "uuid",
        "sku": "text",
        "display_name": "text",
        "activity_id": "uuid",
        "activity_name": "text",
        "quantity_on_hand": "text",
        "available": "text",
        "minimum_quantity": "numeric",
        "target_quantity": "numeric",
        "uncosted_balances": "integer",
        "valuation_fcfa": "text",
        "expiring_balances": "integer",
        "blocked_balances": "integer"
      },
      "error": null
    },
    {
      "id": "bk_r130",
      "role": "runtime",
      "q": "select bootik.bk_b2b_delivery_document($1,$2,$3,$4,$5,$6::jsonb) as data",
      "line": 184,
      "types": [
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "uuid",
        "jsonb"
      ],
      "columns": {
        "data": "jsonb"
      },
      "error": null
    }
  ]
};
