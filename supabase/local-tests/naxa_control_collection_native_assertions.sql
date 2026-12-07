begin;
do $$
declare
 v uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); a uuid:=gen_random_uuid();
 i uuid; e uuid; n uuid; o uuid:=gen_random_uuid(); product_name text;
 ref text; key1 text; key2 text; c timestamptz:=now()-interval '1 hour';
 paid timestamptz:=now()-interval '10 minutes';
begin
 if has_function_privilege('anon','naxa_control_private.collection_apply_native_subscription(uuid)','EXECUTE') or has_function_privilege('authenticated','naxa_control_private.collection_apply_native_subscription(uuid)','EXECUTE') or has_function_privilege('service_role','naxa_control_private.collection_apply_native_subscription(uuid)','EXECUTE') then raise exception 'UNSAFE_ADAPTER_GRANT';end if;
 insert into naxa_control_private.collection_receiver_versions(id,purpose,receiver_id,provider,version,mode,beneficiary,phone,merchant_code,created_by) values(v,'subscription',r,'mtn_momo',1,'merchant','Fixture','699000001','123456',a);
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference,occurred_at) values(v,'verified',a,'fixture only',c-interval '1 minute');
 insert into naxa_control_private.collection_receiver_active values('subscription',r,'mtn_momo',v);
 begin perform naxa_control_private.collection_apply_native_subscription(gen_random_uuid());raise exception 'UNCLAIMED_APPLIED';exception when invalid_parameter_value then null;end;
 foreach product_name in array array['zipple','loyable','bootik'] loop
  i:=gen_random_uuid();e:=gen_random_uuid();n:=gen_random_uuid();ref:='REF'||upper(product_name)||'123456';
  insert into naxa_control_private.collection_credit_evidence(id,provider,reference,destination_version,payer_phone,amount_fcfa,occurred_at,verified_at,source,source_reference,verified_by) values(e,'mtn_momo',ref,v,'699000002',5000,paid,now()-interval '5 minutes','operator_statement','fixture only',a);
  insert into naxa_control_private.collection_native_intent(id,product,purpose,native_id,destination_version,receiver_id,payer_phone,reference,amount_fcfa,created_at,expires_at) values(i,product_name,'subscription',n,v,r,'699000002',ref,5000,c,now()+interval '1 hour');
  perform naxa_control_private.collection_claim_credit(i,e);
  if product_name='zipple' then
   insert into public.zp_subscription_intents values(n,o,'access','monthly',4999,'mtn_momo','pending',null,null,c);
   begin perform naxa_control_private.collection_apply_native_subscription(e);raise exception 'WRONG_AMOUNT_APPLIED';exception when invalid_parameter_value then null;end;
   update public.zp_subscription_intents set amount_xaf=5000 where id=n;
  elsif product_name='loyable' then
   insert into public.ly_bill_intent values(n,o,'mtn_momo',5000,c,'pending','access');
   begin perform naxa_control_private.collection_apply_native_subscription(e);raise exception 'MISSING_DECLARATION_APPLIED';exception when invalid_parameter_value then null;end;
   insert into public.ly_bill_declaration values(n,'mtn_momo',ref,'699000002',paid);
  else
   insert into bootik.bk_payment_intents values(n,o,gen_random_uuid(),'access','mtn_momo',5000,c,'awaiting_verification','699000001',null);
   insert into bootik.bk_payer_proofs values(n,'mtn_momo',ref,5000,'699000001','payer-fixture',paid);
   begin perform naxa_control_private.collection_apply_native_subscription(e);raise exception 'MISSING_CREDIT_APPLIED';exception when invalid_parameter_value then null;end;
   insert into bootik.bk_merchant_proofs values('mtn_momo',ref,5000,'699000001','merchant-fixture',paid);
  end if;
  if (select state from naxa_control_private.collection_application_queue where evidence_id=e)<>'pending' then raise exception 'REFUSAL_CHANGED_QUEUE';end if;
  key1:=naxa_control_private.collection_apply_native_subscription(e);
  key2:=naxa_control_private.collection_apply_native_subscription(e);
  if key1 is null or key1<>key2 or key1 not like product_name||':%' then raise exception 'RETRY_FAILED';end if;
  if (select state from naxa_control_private.collection_application_queue where evidence_id=e)<>'applied' then raise exception 'QUEUE_NOT_APPLIED';end if;
 end loop;
 if (select count(*) from public.zp_subscription_periods)<>1 or (select count(*) from public.ly_bill_period)<>1 or (select count(*) from bootik.bk_paid_periods)<>1 then raise exception 'DUPLICATE_PERIOD';end if;
end $$;
rollback;
