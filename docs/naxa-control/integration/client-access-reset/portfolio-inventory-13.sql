do $$ begin if md5(pg_get_functiondef('naxa_control_private.integration_inventory()'::regprocedure)) is distinct from '6a0458b5a386954d6aded81d5276e0e4' then raise exception 'Inventory baseline drift'; end if; end $$;
CREATE OR REPLACE FUNCTION naxa_control_private.integration_inventory()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare ly_record boolean;
begin
 if auth.uid() is null or naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if to_regclass('naxa_control_private.loyable_owner_requests') is not null then
  select exists(select 1 from naxa_control_private.loyable_owner_requests r where r.state='complete') into ly_record;
 end if;
 return jsonb_build_object('version',1,'observed_at',now(),'items',coalesce((
 select jsonb_agg(to_jsonb(x) order by x.product) from (
 select a.id as app_id,coalesce(a.code,m.code) as code,coalesce(a.display_name,m.product) as product,coalesce(a.status,'unregistered') as registry_status,
 coalesce((select jsonb_agg(jsonb_build_object('relation',r,'present',to_regclass(r) is not null) order by r) from unnest(m.sources) r),'[]'::jsonb) as native_sources,
 case when a.id is null then null else exists(select 1 from naxa_control_private.kyc_policies p where p.app_id=a.id and p.approved_at is not null and p.retired_at is null) end as kyc_policy_present,
 case when a.id is null then null else exists(select 1 from famille_core.plans p where p.app_id=a.id and p.status='active') end as central_plan_present,
 case when a.id is null then null else exists(select 1 from famille_core.plans p join naxa_control_private.ba_plan_tiers t on t.plan_id=p.id where p.app_id=a.id and p.status='active') end as ba_mapping_present,
 case when a.id is null then null else exists(select 1 from naxa_control_private.crm_portfolio_projection p where p.app_id=a.id and p.source_as_of between now()-interval '24 hours' and now()) end as recent_portfolio_projection,
 case when a.code='loyable' then ly_record when a.code='grillad' then exists(select 1 from naxa_control_private.client_provision_requests r where r.state='complete') when a.code in ('bootik','zipple') then exists(select 1 from naxa_control_private.native_client_requests r where r.app_code=a.code and r.state='complete') else null end as native_provision_record_present
 from famille_core.applications a full join (values
 ('loyable','LOYABLE',array['public.ly_auth_accounts','public.ly_auth_orgs','public.ly_bill_subscription','public.ly_bill_payment']::text[]),
 ('naxa_services','NAXA SERVICES',array['public.ns_organizations','public.ns_accounts','public.ns_subscriptions','public.ns_subscription_intents']),
 ('zipple','ZIPPLE',array['public.zp_organizations','public.zp_subscription_periods','public.zp_subscription_intents']),
 ('grillad','GRILLAD',array['grillad_private.subscription_proofs','grillad_private.subscription_reference_claims']),
 ('bootik','BOOTIK',array['bootik.bk_organizations','bootik.bk_members','bootik.bk_password_controls','bootik.bk_family_provision_events','bootik.bk_payment_intents']::text[]),
 ('cotiz','COTIZ',array['public.cz_b1_profiles','public.cz_b1_memberships','public.cz_b1_organizer_requests','public.cz_b1_recovery','public.cz_b2_ledger']::text[]),
 ('widemeet','WIDEMEET',array['public.wm_accounts','public.wm_workspaces','public.wm_room_entitlements','public.wm_billing_intents']),
 ('naxa','NAXA+',array[]::text[])
 ) m(code,product,sources) on a.code=m.code
 )x),'[]'::jsonb));
end $function$
;

do $$ begin if (select proacl::text from pg_proc where oid='naxa_control_private.integration_inventory()'::regprocedure) is distinct from '{postgres=X/postgres,authenticated=X/postgres}' then raise exception 'Inventory ACL changed'; end if; end $$;