-- Run against the authorized hosted database in a read-only transaction.
-- Aggregate readiness only: no identity, phone, merchant code, reference or amount disclosed.
begin read only;
select 'bootik_destinations' as gate,count(*) as configured,count(*) filter(where active) as ready from bootik.bk_payment_destinations
union all select 'grillad_destinations',count(*),count(*) filter(where enabled) from grillad_private.subscription_destinations
union all select 'services_destinations',count(*),count(*) filter(where active) from public.ns_subscription_destinations
union all select 'bootik_receivers',count(*),count(*) filter(where active) from bootik.bk_merchant_devices
union all select 'services_receivers',count(*),count(*) filter(where active and sms_capture_allowed) from public.ns_subscription_admin_devices
union all select 'loyable_receivers',count(*),count(*) filter(where active) from public.ly_bill_beneficiary_device
union all select 'loyable_pending_subscription_intents',count(*),count(*) filter(where status='pending' and amount>0) from public.ly_bill_intent
union all select 'loyable_rent_due_rows',count(*),count(*) filter(where amount>0) from public.ly_property_due;
select channel,count(*) filter(where status='pending' and amount>0) as pending_positive_quotes from public.ly_bill_intent group by channel;
select count(*) as installed_collection_tables from information_schema.tables where table_schema='naxa_control_private' and table_name like 'collection_%';
rollback;
