-- Fail closed before domain tests; no hosted database, no provider traffic.
do $preflight$
declare t record; f record; table_count integer; function_count integer; trigger_count integer; trigger_diff text;
begin
 select count(*) into table_count from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and left(c.relname,6)='ly_n6_';
 select count(*) into function_count from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_';
 select count(*) into trigger_count from pg_trigger trg join pg_proc p on p.oid=trg.tgfoid join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' and not trg.tgisinternal;
 if table_count<>29 or function_count<>57 or trigger_count<>39 then raise exception 'N6 inventory mismatch tables %, functions %, triggers %',table_count,function_count,trigger_count;end if;
 -- Explicit reviewed inventory; event bitmask 5=AFTER ROW INSERT, 17=UPDATE, 21=INSERT OR UPDATE.
 with expected(rel,trg,fn,event_mask,enabled) as (values
  ('ly_property_declaration','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_payment','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_receipt','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_quittance','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_declaration_decision','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_contract','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_deposit','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_advance','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_rebill','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_lease_request','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_lease_request_decision','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_reminder_delivery','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_property_mail_sent','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_bill_reminder','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_associate_notice','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_manager_task','ly_n6_notify','ly_n6_business_event',5,'O'),
  ('ly_bill_subscription','ly_n6_notify','ly_n6_business_event',21,'O'),
  ('ly_bill_reward','ly_n6_notify','ly_n6_business_event',21,'O'),
  ('ly_n5_maintenance_request','ly_n6_notify','ly_n6_business_event',21,'O'),
  ('ly_n5_listing','ly_n6_notify','ly_n6_business_event',21,'O'),
  ('ly_auth_tenant_memberships','ly_n6_notify','ly_n6_business_event',21,'O'),
  ('ly_property_lease_renewal','ly_n6_additional_notify','ly_n6_additional_event',5,'O'),
  ('ly_property_lease_close','ly_n6_additional_notify','ly_n6_additional_event',5,'O'),
  ('ly_property_lease_notice','ly_n6_additional_notify','ly_n6_additional_event',5,'O'),
  ('ly_property_advance_refund','ly_n6_additional_notify','ly_n6_additional_event',5,'O'),
  ('ly_property_advance_allocation','ly_n6_additional_notify','ly_n6_additional_event',5,'O'),
  ('ly_auth_audit','ly_n6_additional_notify','ly_n6_additional_event',5,'O'),
  ('ly_n5_message','ly_n6_additional_notify','ly_n6_additional_event',5,'O'),
  ('ly_property_mail_attempt','ly_n6_additional_notify','ly_n6_additional_event',21,'O'),
  ('ly_n5_quote','ly_n6_additional_notify','ly_n6_additional_event',21,'O'),
  ('ly_n5_mission','ly_n6_additional_notify','ly_n6_additional_event',21,'O'),
  ('ly_manager_grant','ly_n6_additional_notify','ly_n6_additional_event',21,'O'),
  ('ly_n5_camera_grant','ly_n6_additional_notify','ly_n6_additional_event',21,'O'),
  ('ly_n5_listing','ly_n6_additional_notify','ly_n6_additional_event',21,'O'),
  ('ly_n5_mission','ly_n6_mission_outbox_trigger','ly_n6_mission_event',17,'O'),
  ('ly_n6_ticket','ly_n6_ticket_sync','ly_n6_external_event',21,'O'),
  ('ly_n6_ticket_message','ly_n6_ticket_message_sync','ly_n6_external_event',5,'O'),
  ('ly_n5_message','ly_n6_provider_message_sync','ly_n6_external_event',5,'O'),
  ('ly_n5_message_read','ly_n6_provider_read_sync','ly_n6_external_event',21,'O')
 ), actual as (
  select c.relname::text,trg.tgname::text,p.proname::text,trg.tgtype::integer,trg.tgenabled::text
  from pg_trigger trg join pg_proc p on p.oid=trg.tgfoid join pg_namespace n on n.oid=p.pronamespace join pg_class c on c.oid=trg.tgrelid join pg_namespace rel_ns on rel_ns.oid=c.relnamespace
  where n.nspname='public' and rel_ns.nspname='public' and left(p.proname,6)='ly_n6_' and not trg.tgisinternal
 ), differences as (
  select 'missing' as direction,d.* from (select * from expected except select * from actual) d
  union all
  select 'unexpected' as direction,d.* from (select * from actual except select * from expected) d
 )
 select string_agg(concat_ws('/',direction,rel,trg,fn,event_mask,enabled),'; ' order by direction,rel,trg) into trigger_diff from differences;
 if trigger_diff is not null then raise exception 'N6 trigger identity mismatch %',trigger_diff;end if;
 for t in select c.oid,c.relname,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and left(c.relname,6)='ly_n6_' loop
  if not t.relrowsecurity or not t.relforcerowsecurity or has_table_privilege('anon',t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or not has_table_privilege('service_role',t.oid,'SELECT') then raise exception 'N6 table boundary %',t.relname;end if;
 end loop;
 for f in select p.oid,p.proname,p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop
  if f.prosecdef or has_function_privilege('anon',f.oid,'EXECUTE') or has_function_privilege('authenticated',f.oid,'EXECUTE') or not has_function_privilege('service_role',f.oid,'EXECUTE') then raise exception 'N6 RPC boundary %',f.proname;end if;
 end loop;
 if not has_table_privilege('service_role','public.ly_n6_owner_decision_review','INSERT') or has_table_privilege('service_role','public.ly_n6_owner_decision_review','UPDATE,DELETE,TRUNCATE') then raise exception 'Decision journal must be append-only';end if;
 if to_regprocedure('public.ly_n6_owner_decision_journal(uuid,uuid,uuid,text,jsonb)') is null then raise exception 'Decision journal RPC missing';end if;
 raise notice 'LOYABLE_N6_SCHEMA_PREFLIGHT_PASS tables=% functions=% triggers=%',table_count,function_count,trigger_count;
end $preflight$;
