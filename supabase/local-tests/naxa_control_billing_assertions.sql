begin;
insert into auth.users(id,email) select ('19000000-0000-4000-8000-00000000000'||n)::uuid,'billing-'||n||'@example.invalid' from generate_series(1,4)n;
insert into auth.sessions(id,user_id) select ('29000000-0000-4000-8000-00000000000'||n)::uuid,('19000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4)n;
insert into naxa_control_private.operators(user_id,role_code) select ('19000000-0000-4000-8000-00000000000'||n)::uuid,(array['administrator','finance','finance','commercial'])[n] from generate_series(1,4)n;
update famille_core.applications set status='active' where code='bootik';
select set_config('control.test.app',(select id::text from famille_core.applications where code='bootik'),true);
insert into naxa_control_private.operator_app_scopes(user_id,app_id) values('19000000-0000-4000-8000-000000000002',current_setting('control.test.app')::uuid);
insert into famille_core.organizations(id,legal_name,organization_type) values('39000000-0000-4000-8000-000000000001','Fixture organization','fixture');
insert into famille_core.organization_apps(organization_id,app_id,status) values('39000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'active');
insert into famille_core.plans(id,app_id,code,name,amount_fcfa,billing_period) values('49000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'fixture','Fixture',4000,'monthly');
insert into famille_core.subscriptions(id,organization_id,app_id,plan_id,status,starts_at,ends_at) values('59000000-0000-4000-8000-000000000001','39000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'49000000-0000-4000-8000-000000000001','active',now(),now()+interval '1 month');
insert into famille_core.payment_intents(id,subscription_id,expected_amount_fcfa,channel,status) select ('69000000-0000-4000-8000-00000000000'||n)::uuid,'59000000-0000-4000-8000-000000000001',4000,'fixture','matched' from generate_series(1,3)n;
insert into famille_core.payment_matches(payment_intent_id,provider,transaction_reference,amount_fcfa,occurred_at,verified_by,verified_at,status) values
('69000000-0000-4000-8000-000000000001','fixture','fixture-ok',4000,now()-interval '1 minute','19000000-0000-4000-8000-000000000001',now(),'confirmed'),
('69000000-0000-4000-8000-000000000002','fixture','fixture-partial',3000,now()-interval '1 minute','19000000-0000-4000-8000-000000000001',now(),'confirmed');
set local role authenticated;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000002"}',true);
do $$declare d jsonb:=public.naxa_control_billing_reconciliation(null);begin
 if jsonb_array_length(d)<>3 then raise exception 'billing count';end if;
 if jsonb_array_length(public.naxa_control_dashboard(null)->'payments') is distinct from 3 then raise exception 'finance dashboard disagrees with diagnostic scope';end if;
 if not exists(select 1 from jsonb_array_elements(d)x where x->>'reconciliation_status'='canonical_activation_unverified') or not exists(select 1 from jsonb_array_elements(d)x where x->>'reconciliation_status'='payment_mismatch') or not exists(select 1 from jsonb_array_elements(d)x where x->>'reconciliation_status'='payment_unconfirmed') then raise exception 'billing classification';end if;
 if exists(select 1 from jsonb_array_elements(d)x where x?'transaction_reference') then raise exception 'provider reference exposed';end if;
end $$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000003"}',true);
do $$begin if jsonb_array_length(public.naxa_control_dashboard(null)->'payments') is distinct from 0 then raise exception 'finance dashboard scope leak';end if; if jsonb_array_length(public.naxa_control_billing_reconciliation(null))<>0 then raise exception 'finance scope leak';end if;begin perform public.naxa_control_billing_reconciliation(current_setting('control.test.app')::uuid);raise exception 'scope bypass';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','19000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"29000000-0000-4000-8000-000000000004"}',true);
do $$begin begin perform public.naxa_control_billing_reconciliation(null);raise exception 'commercial financial detail';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
