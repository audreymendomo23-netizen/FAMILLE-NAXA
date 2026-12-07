begin;
do $$
declare
 v uuid:='10000000-0000-4000-8000-000000000001';
 r uuid:='10000000-0000-4000-8000-000000000002';
 a uuid:='10000000-0000-4000-8000-000000000003';
begin
 if has_table_privilege('authenticated','naxa_control_private.collection_receiver_versions','SELECT') or has_table_privilege('anon','naxa_control_private.collection_receiver_active','INSERT') or has_table_privilege('service_role','naxa_control_private.collection_receiver_events','INSERT') then raise exception 'UNSAFE_GRANTS'; end if;
 insert into naxa_control_private.collection_receiver_versions(id,purpose,receiver_id,provider,version,mode,beneficiary,phone,merchant_code,created_by) values(v,'rent',r,'mtn_momo',1,'merchant','Fixture','699000001','123456',a);
 begin
 insert into naxa_control_private.collection_receiver_active values('rent',r,'mtn_momo',v);
 raise exception 'TEST_FAILED_UNVERIFIED';
 exception when raise_exception then if sqlerrm<>'COLLECTION_VERSION_NOT_ELIGIBLE' then raise; end if; end;
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference) values(v,'verified',a,'fixture');
 begin
 insert into naxa_control_private.collection_receiver_active values('subscription',r,'mtn_momo',v);
 raise exception 'TEST_FAILED_SCOPE';
 exception when foreign_key_violation then null; end;
 insert into naxa_control_private.collection_receiver_active values('rent',r,'mtn_momo',v);
 begin
 update naxa_control_private.collection_receiver_versions set beneficiary='Changed' where id=v;
 raise exception 'TEST_FAILED_MUTATION';
 exception when raise_exception then if sqlerrm<>'COLLECTION_HISTORY_IMMUTABLE' then raise; end if; end;
 begin
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference) values(v,'disabled',a,'fixture');
 raise exception 'TEST_FAILED_DISABLE';
 exception when raise_exception then if sqlerrm<>'COLLECTION_REMOVE_ACTIVE_POINTER_FIRST' then raise; end if; end;
 delete from naxa_control_private.collection_receiver_active where version_id=v;
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference) values(v,'disabled',a,'fixture');
 begin
 insert into naxa_control_private.collection_receiver_active values('rent',r,'mtn_momo',v);
 raise exception 'TEST_FAILED_REACTIVATE';
 exception when raise_exception then if sqlerrm<>'COLLECTION_VERSION_NOT_ELIGIBLE' then raise; end if; end;
end $$;
rollback;
