begin;
do $$
declare
 v uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); a uuid:=gen_random_uuid();
 i uuid; e uuid; n uuid; o uuid:=gen_random_uuid(); payer uuid:=gen_random_uuid(); p uuid;
 app_id uuid:=gen_random_uuid(); sub_id uuid:=gen_random_uuid(); req_id uuid:=gen_random_uuid();
 product_name text; ref text; key1 text; key2 text;
 c timestamptz:=now()-interval '1 hour'; paid timestamptz:=now()-interval '10 minutes';
begin
 if has_function_privilege('anon','naxa_control_private.collection_recover_native_subscription(uuid)','EXECUTE') or has_function_privilege('authenticated','naxa_control_private.collection_recover_native_subscription(uuid)','EXECUTE') or has_function_privilege('service_role','naxa_control_private.collection_recover_native_subscription(uuid)','EXECUTE') then raise exception 'UNSAFE_RECOVERY_GRANT';end if;
 insert into naxa_control_private.collection_receiver_versions(id,purpose,receiver_id,provider,version,mode,beneficiary,phone,merchant_code,created_by) values(v,'subscription',r,'mtn_momo',1,'merchant','Fixture','699000001','123456',a);
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference,occurred_at) values(v,'verified',a,'fixture only',c-interval '1 minute');
 insert into naxa_control_private.collection_receiver_active values('subscription',r,'mtn_momo',v);
 begin perform naxa_control_private.collection_recover_native_subscription(gen_random_uuid());raise exception 'UNCLAIMED_APPLIED';exception when invalid_parameter_value then null;end;
 foreach product_name in array array['grillad','naxa-services'] loop
  i:=gen_random_uuid();e:=gen_random_uuid();n:=gen_random_uuid();p:=gen_random_uuid();ref:=case product_name when 'grillad' then 'REFGR123456' else 'REFNS123456' end;
  insert into naxa_control_private.collection_credit_evidence(id,provider,reference,destination_version,payer_phone,amount_fcfa,occurred_at,verified_at,source,source_reference,verified_by) values(e,'mtn_momo',ref,v,'699000002',5000,paid,now()-interval '5 minutes','operator_statement','fixture only',a);
  insert into naxa_control_private.collection_native_intent(id,product,purpose,native_id,destination_version,receiver_id,payer_phone,reference,amount_fcfa,created_at,expires_at) values(i,product_name,'subscription',n,v,r,'699000002',ref,5000,c,now()+interval '1 hour');
  perform naxa_control_private.collection_claim_credit(i,e);
  begin perform naxa_control_private.collection_recover_native_subscription(e);raise exception 'NATIVE_ABSENT_APPLIED';exception when object_not_in_prerequisite_state then null;end;
  if product_name='naxa-services' then
   insert into public.ns_subscription_intents values(n,o,c,'confirmed','mtn_momo',5000,ref,'699000002','699000001','123456',repeat('a',64),now(),'FIXTURE',current_date,current_date+30);
   insert into public.ns_subscriptions values(o,current_date+30);
   insert into public.ns_subscription_credit_proofs values(p,n,'mtn_momo',ref,4999,'699000002','699000001',repeat('b',64),paid);
   begin perform naxa_control_private.collection_recover_native_subscription(e);raise exception 'WRONG_AMOUNT_APPLIED';exception when object_not_in_prerequisite_state then null;end;
   update public.ns_subscription_credit_proofs set amount_xaf=5000 where id=p;
  else
   insert into famille_core.applications values(app_id,'grillad');
   insert into famille_core.subscriptions values(sub_id,o,app_id,now(),now()+interval '1 month');
   insert into famille_core.payment_intents values(n,sub_id,c,'mtn_momo',5000,'FCFA','matched');
   insert into famille_core.payment_matches values(p,n,'confirmed','mtn_momo',ref,5000,a,paid);
   insert into grillad_private.central_requests values(req_id,o,payer,p::text,'processed','renewal');
   insert into grillad_private.renewal_payment_links values(req_id,n,repeat('b',64));
   insert into grillad_private.subscription_intent_destinations values(n,'mtn_momo','699000001');
   insert into grillad_private.subscription_proofs values(n,1,payer,'mtn_momo',ref,ref,5000,'699000002','699000001',paid,repeat('a',64));
   begin perform naxa_control_private.collection_recover_native_subscription(e);raise exception 'MISSING_CREDIT_APPLIED';exception when object_not_in_prerequisite_state then null;end;
   insert into grillad_private.subscription_proofs values(n,2,a,'mtn_momo',ref,ref,5000,'699000002','699000001',paid,repeat('b',64));
  end if;
  if (select state from naxa_control_private.collection_application_queue where evidence_id=e)<>'pending' then raise exception 'REFUSAL_CHANGED_QUEUE';end if;
  key1:=naxa_control_private.collection_recover_native_subscription(e);
  key2:=naxa_control_private.collection_recover_native_subscription(e);
  if key1 is null or key1<>key2 or key1<>product_name||':'||p::text then raise exception 'RECOVERY_RETRY_FAILED';end if;
  if (select state from naxa_control_private.collection_application_queue where evidence_id=e)<>'applied' then raise exception 'QUEUE_NOT_APPLIED';end if;
 end loop;
 if (select count(*) from public.ns_subscriptions)<>1 or (select count(*) from famille_core.subscriptions)<>1 then raise exception 'DUPLICATE_PERIOD';end if;
end $$;
rollback;
