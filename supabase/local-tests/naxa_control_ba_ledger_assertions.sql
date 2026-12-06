begin;
insert into auth.users(id,email) values('1ba00000-0000-4000-8000-000000000001','ba-ledger@example.invalid'),('1ba00000-0000-4000-8000-000000000002','ba-fin@example.invalid');
insert into naxa_control_private.operators(user_id,role_code) values('1ba00000-0000-4000-8000-000000000001','brand_ambassador'),('1ba00000-0000-4000-8000-000000000002','finance');
update famille_core.applications set status='active' where code='bootik';
select set_config('control.ba.app',(select id::text from famille_core.applications where code='bootik'),true);
insert into naxa_control_private.operator_app_scopes(user_id,app_id) values('1ba00000-0000-4000-8000-000000000001',current_setting('control.ba.app')::uuid);
insert into famille_core.organizations(id,legal_name,organization_type) values('3ba00000-0000-4000-8000-000000000001','Fixture','fixture');
insert into famille_core.organization_apps(organization_id,app_id,status) values('3ba00000-0000-4000-8000-000000000001',current_setting('control.ba.app')::uuid,'active');
insert into famille_core.plans(id,app_id,code,name,amount_fcfa,billing_period) values('4ba00000-0000-4000-8000-000000000001',current_setting('control.ba.app')::uuid,'ba-fixture','Fixture',4000,'monthly');
insert into famille_core.subscriptions(id,organization_id,app_id,plan_id,status) values('5ba00000-0000-4000-8000-000000000001','3ba00000-0000-4000-8000-000000000001',current_setting('control.ba.app')::uuid,'4ba00000-0000-4000-8000-000000000001','active');
insert into famille_core.payment_intents(id,subscription_id,expected_amount_fcfa,channel,expires_at) values('6ba00000-0000-4000-8000-000000000001','5ba00000-0000-4000-8000-000000000001',3500,'fixture',clock_timestamp()+interval '1 hour');
do $$begin
 begin perform naxa_control_private.ba_freeze_quote('6ba00000-0000-4000-8000-000000000001','1ba00000-0000-4000-8000-000000000001');raise exception 'missing tier accepted';exception when raise_exception then if sqlerrm<>'BA_TIER_UNAPPROVED' then raise;end if;end;
end $$;
insert into naxa_control_private.ba_plan_tiers values('4ba00000-0000-4000-8000-000000000001','access','fixture-only');
select naxa_control_private.ba_freeze_quote('6ba00000-0000-4000-8000-000000000001','1ba00000-0000-4000-8000-000000000001');
select naxa_control_private.ba_freeze_quote('6ba00000-0000-4000-8000-000000000001','1ba00000-0000-4000-8000-000000000001');
do $$begin
 if (select count(*) from naxa_control_private.ba_renewal_quotes where payable_fcfa=3500 and commission_fcfa=300 and discount_fcfa=500)<>1 then raise exception 'quote not frozen';end if;
 begin perform naxa_control_private.ba_freeze_quote('6ba00000-0000-4000-8000-000000000001','1ba00000-0000-4000-8000-000000000002');raise exception 'quote reassigned';exception when raise_exception then if sqlerrm<>'BA_QUOTE_CONFLICT' then raise;end if;end;
 begin perform naxa_control_private.ba_record_commission('6ba00000-0000-4000-8000-000000000001');raise exception 'unverified commission';exception when raise_exception then if sqlerrm<>'BA_CANONICAL_EVIDENCE_REQUIRED' then raise;end if;end;
end $$;
update famille_core.payment_intents set status='matched' where id='6ba00000-0000-4000-8000-000000000001';
insert into famille_core.payment_matches(id,payment_intent_id,provider,transaction_reference,amount_fcfa,occurred_at,verified_by,verified_at,status)
values('7ba00000-0000-4000-8000-000000000001','6ba00000-0000-4000-8000-000000000001','fixture','ba-ledger-fixture',3500,clock_timestamp(),'1ba00000-0000-4000-8000-000000000002',clock_timestamp(),'confirmed');
insert into naxa_control_private.ba_renewal_evidence values('6ba00000-0000-4000-8000-000000000001','7ba00000-0000-4000-8000-000000000001',current_setting('control.ba.app')::uuid,'5ba00000-0000-4000-8000-000000000001','4ba00000-0000-4000-8000-000000000001','1ba00000-0000-4000-8000-000000000001','fixture-renewal',clock_timestamp()-interval '1 month',clock_timestamp(),clock_timestamp()+interval '1 month','fixture-eligibility',false);
do $$begin
 begin perform naxa_control_private.ba_record_commission('6ba00000-0000-4000-8000-000000000001');raise exception 'ineligible commission';exception when raise_exception then if sqlerrm<>'BA_RENEWAL_UNVERIFIED' then raise;end if;end;
end $$;
update naxa_control_private.ba_renewal_evidence set eligible_at_payment=true where intent_id='6ba00000-0000-4000-8000-000000000001';
select naxa_control_private.ba_record_commission('6ba00000-0000-4000-8000-000000000001');
select naxa_control_private.ba_record_commission('6ba00000-0000-4000-8000-000000000001');
do $$begin
 if (select count(*) from naxa_control_private.ba_commission_ledger where received_fcfa=3500 and commission_fcfa=300)<>1 then raise exception 'duplicate or incorrect commission';end if;
 if has_table_privilege('authenticated','naxa_control_private.ba_commission_ledger','select,insert,update,delete') or has_function_privilege('authenticated','naxa_control_private.ba_record_commission(uuid)','execute') or has_function_privilege('service_role','naxa_control_private.ba_record_commission(uuid)','execute') or has_table_privilege('anon','naxa_control_private.ba_renewal_quotes','select,insert,update,delete') then raise exception 'BA access leak';end if;
end $$;

insert into auth.users(id,email) values('1ba00000-0000-4000-8000-000000000003','ba-other@example.invalid'),('1ba00000-0000-4000-8000-000000000004','ba-support@example.invalid'),('1ba00000-0000-4000-8000-000000000005','ba-admin@example.invalid');
insert into naxa_control_private.operators(user_id,role_code) values('1ba00000-0000-4000-8000-000000000003','brand_ambassador'),('1ba00000-0000-4000-8000-000000000004','support'),('1ba00000-0000-4000-8000-000000000005','administrator');
insert into auth.sessions(id,user_id) select ('2ba00000-0000-4000-8000-00000000000'||n)::uuid,('1ba00000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,5)n;
insert into naxa_control_private.operator_app_scopes(user_id,app_id) values('1ba00000-0000-4000-8000-000000000003',current_setting('control.ba.app')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub','1ba00000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"2ba00000-0000-4000-8000-000000000001"}',true);
do $$declare d jsonb:=public.naxa_control_ba_commissions(null);begin
 if jsonb_array_length(d)<>1 or d->0->>'commission_fcfa'<>'300' or d->0->>'status'<>'recorded_not_payout_verified' or d->0->>'ambassador_id' is not null or (d->0)?'match_id' or (d->0)?'event_reference' then raise exception 'BA projection invalid';end if;
end $$;
select set_config('request.jwt.claims','{"aal":"aal1","session_id":"2ba00000-0000-4000-8000-000000000001"}',true);
do $$begin begin perform public.naxa_control_ba_commissions(null);raise exception 'AAL1 bypass';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','1ba00000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"2ba00000-0000-4000-8000-000000000003"}',true);
do $$begin if jsonb_array_length(public.naxa_control_ba_commissions(null))<>0 then raise exception 'BA ownership leak';end if;end $$;
select set_config('request.jwt.claim.sub','1ba00000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"2ba00000-0000-4000-8000-000000000002"}',true);
do $$begin if jsonb_array_length(public.naxa_control_ba_commissions(null))<>0 then raise exception 'finance scope leak';end if;begin perform public.naxa_control_ba_commissions(current_setting('control.ba.app')::uuid);raise exception 'finance scope bypass';exception when insufficient_privilege then null;end;end $$;
reset role;
insert into naxa_control_private.operator_app_scopes(user_id,app_id) values('1ba00000-0000-4000-8000-000000000002',current_setting('control.ba.app')::uuid);
set local role authenticated;
do $finance$begin if jsonb_array_length(public.naxa_control_ba_commissions(null))<>1 then raise exception 'finance scoped read failed';end if;end $finance$;
reset role;
insert into naxa_control_private.operator_territories(user_id,region_code,territory) values('1ba00000-0000-4000-8000-000000000002','LT','Douala');
set local role authenticated;
do $territory$begin
 if jsonb_array_length(public.naxa_control_ba_commissions(null)) is distinct from 0 then raise exception 'territorial finance commissions leaked';end if;
 begin perform public.naxa_control_ba_commissions(current_setting('control.ba.app')::uuid);raise exception 'territorial finance explicit filter allowed';exception when insufficient_privilege then null;end;
end $territory$;
reset role;
update naxa_control_private.operator_territories set region_code='ALL',territory=null where user_id='1ba00000-0000-4000-8000-000000000002';
set local role authenticated;
do $territory$begin
 if jsonb_array_length(public.naxa_control_ba_commissions(null)) is distinct from 1 then raise exception 'national finance commission read regression';end if;
end $territory$;
select 'MY_NAXA_FINANCE_BA_TERRITORY_BOUNDARY_PASS' as result;

select set_config('request.jwt.claim.sub','1ba00000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"2ba00000-0000-4000-8000-000000000004"}',true);
do $$begin begin perform public.naxa_control_ba_commissions(null);raise exception 'support bypass';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','1ba00000-0000-4000-8000-000000000005',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"2ba00000-0000-4000-8000-000000000005"}',true);
do $$begin if jsonb_array_length(public.naxa_control_ba_commissions(null))<>1 then raise exception 'admin read failed';end if;end $$;
do $inventory$declare v jsonb:=public.naxa_control_integration_inventory(); r jsonb;begin
 select x into r from jsonb_array_elements(v->'items')x where x->>'code'='bootik';
 if r->>'registry_status' is distinct from 'active' or r->>'ba_mapping_present' is distinct from 'true' or r->>'central_plan_present' is distinct from 'true' then raise exception 'inventory central evidence';end if;
 select x into r from jsonb_array_elements(v->'items')x where x->>'code'='widemeet';
 if r->>'registry_status' is distinct from 'unregistered' or r->>'app_id' is not null or r->>'ba_mapping_present' is not null then raise exception 'unregistered source conflated';end if;
 if exists(select 1 from jsonb_array_elements(v->'items')x where x->>'code'='loyable' and x->>'native_provision_record_present' is not null) then raise exception 'missing optional native source misclassified';end if;
 if has_function_privilege('anon','public.naxa_control_integration_inventory()','execute') then raise exception 'anonymous inventory';end if;
end $inventory$;
select set_config('request.jwt.claim.sub','1ba00000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"2ba00000-0000-4000-8000-000000000002"}',true);
do $inventory$begin begin perform public.naxa_control_integration_inventory();raise exception 'finance inventory access';exception when insufficient_privilege then null;end;end $inventory$;
reset role;
rollback;
