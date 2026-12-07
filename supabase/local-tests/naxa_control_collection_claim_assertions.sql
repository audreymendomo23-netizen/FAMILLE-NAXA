begin;
do $$
declare
 v uuid:='10000000-0000-4000-8000-000000000101';
 r uuid:='10000000-0000-4000-8000-000000000102';
 a uuid:='10000000-0000-4000-8000-000000000103';
 e uuid:='10000000-0000-4000-8000-000000000104';
 i uuid:='10000000-0000-4000-8000-000000000105';
 j uuid:='10000000-0000-4000-8000-000000000106';
 k uuid:='10000000-0000-4000-8000-000000000107';
begin
 if has_table_privilege('authenticated','naxa_control_private.collection_credit_evidence','INSERT') or has_function_privilege('authenticated','naxa_control_private.collection_claim_credit(uuid,uuid)','EXECUTE') or has_function_privilege('service_role','naxa_control_private.collection_claim_credit(uuid,uuid)','EXECUTE') then raise exception 'UNSAFE_CREDIT_GRANTS';end if;
 insert into naxa_control_private.collection_receiver_versions(id,purpose,receiver_id,provider,version,mode,beneficiary,phone,merchant_code,created_by) values(v,'subscription',r,'mtn_momo',1,'merchant','Fixture','699000001','123456',a);
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference,occurred_at) values(v,'verified',a,'fixture only',now()-interval '2 hours');
 insert into naxa_control_private.collection_receiver_active values('subscription',r,'mtn_momo',v);
 insert into naxa_control_private.collection_credit_evidence(id,provider,reference,destination_version,payer_phone,amount_fcfa,occurred_at,verified_at,source,source_reference,verified_by) values(e,'mtn_momo','REF123456',v,'699000001',5000,now()-interval '10 minutes',now()-interval '5 minutes','operator_statement','fixture only',a);
 insert into naxa_control_private.collection_native_intent(id,product,purpose,native_id,destination_version,receiver_id,payer_phone,reference,amount_fcfa,created_at,expires_at) values
 (i,'bootik','subscription',i,v,r,'699000001','REF123456',5000,now()-interval '1 hour',now()+interval '1 hour'),
 (k,'loyable','subscription',k,v,r,'699000001','REF123456',4000,now()-interval '1 hour',now()+interval '1 hour');
 begin perform naxa_control_private.collection_claim_credit(k,e);raise exception 'MISMATCH_ALLOWED';exception when invalid_parameter_value then null;end;
 begin
 insert into naxa_control_private.collection_native_intent(id,product,purpose,native_id,destination_version,receiver_id,payer_phone,reference,amount_fcfa,created_at,expires_at) values(j,'zipple','subscription',j,v,r,'699000001','REF123456',5000,now()-interval '1 hour',now()+interval '1 hour');
 perform naxa_control_private.collection_claim_credit(i,e);raise exception 'AMBIGUITY_ALLOWED';
 exception when invalid_parameter_value then if sqlerrm<>'CREDIT_AMBIGUOUS' then raise;end if;end;
 if naxa_control_private.collection_claim_credit(i,e)<>e or naxa_control_private.collection_claim_credit(i,e)<>e then raise exception 'RETRY_FAILED';end if;
 insert into naxa_control_private.collection_native_intent(id,product,purpose,native_id,destination_version,receiver_id,payer_phone,reference,amount_fcfa,created_at,expires_at) values(j,'zipple','subscription',j,v,r,'699000001','REF123456',5000,now()-interval '1 hour',now()+interval '1 hour');
 begin perform naxa_control_private.collection_claim_credit(j,e);raise exception 'REPLAY_ALLOWED';exception when unique_violation then null;end;
 if (select count(*) from naxa_control_private.collection_application_queue where evidence_id=e and state='pending')<>1 then raise exception 'QUEUE_FAILED';end if;
end $$;
rollback;
