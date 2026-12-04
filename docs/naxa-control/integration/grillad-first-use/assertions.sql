do $test$
declare u uuid:='10000000-0000-4000-8000-000000000001'; other uuid:='10000000-0000-4000-8000-000000000002'; rid uuid:='20000000-0000-4000-8000-000000000001'; attempt uuid:='30000000-0000-4000-8000-000000000001'; old_session uuid:='40000000-0000-4000-8000-000000000001'; new_session uuid:='40000000-0000-4000-8000-000000000002'; login text:='gr-'||left(replace(rid::text,'-',''),20); fixture_phone text:='+10000000000';
begin
 insert into auth.users values(u,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||login,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),jsonb_build_object('grillad_internal',true,'grillad_username',login,'control_client_request',rid::text,'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||rid::text||':'||fixture_phone,'UTF8')),'hex'),'must_change_password',true)),(other,'legacy@example.invalid',now(),'{}');
 insert into naxa_control_private.client_provision_requests values(rid,u,fixture_phone,'complete');
 insert into auth.sessions values(old_session,u,clock_timestamp()-interval '1 minute',now()+interval '1 hour','famille:grillad');
 if grillad_private.first_use_ready(u,old_session,true) or not grillad_private.first_use_ready(other,null,true) then raise exception 'FIRST_USE_PENDING_OR_LEGACY';end if;
 if grillad_private.first_use_context(other,rid) is not null or grillad_private.first_use_finish(u,rid,attempt) then raise exception 'FIRST_USE_BAD_SCOPE';end if;
 if not public.grillad_first_use_begin(u,rid,attempt) or public.grillad_first_use_begin(u,rid,gen_random_uuid()) then raise exception 'FIRST_USE_RESERVATION';end if;
 if public.grillad_first_use_finish(u,rid,attempt) then raise exception 'FIRST_USE_UNPROVED';end if;
 update auth.users set raw_app_meta_data=raw_app_meta_data||jsonb_build_object('grillad_first_use_attempt',attempt::text,'must_change_password',false) where id=u;
 if not public.grillad_first_use_finish(u,rid,attempt) or not public.grillad_first_use_finish(u,rid,attempt) then raise exception 'FIRST_USE_RECONCILE';end if;
 if grillad_private.first_use_ready(u,old_session,true) then raise exception 'FIRST_USE_OLD_SESSION';end if;
 insert into auth.sessions values(new_session,u,clock_timestamp(),now()+interval '1 hour',null);
 if not grillad_private.first_use_ready(u,new_session,false) or grillad_private.first_use_ready(u,new_session,true) then raise exception 'FIRST_USE_UNBOUND_SESSION';end if;
 update auth.sessions set tag='famille:grillad' where id=new_session;
 if not grillad_private.first_use_ready(u,new_session,true) then raise exception 'FIRST_USE_NEW_SESSION';end if;
 update auth.sessions set not_after=now()-interval '1 second' where id=new_session;
 if grillad_private.first_use_ready(u,new_session,true) then raise exception 'FIRST_USE_EXPIRED_SESSION';end if;
 if has_function_privilege('authenticated','public.grillad_first_use_begin(uuid,uuid,uuid)','EXECUTE') or has_function_privilege('anon','public.grillad_first_use_finish(uuid,uuid,uuid)','EXECUTE') or has_table_privilege('service_role','grillad_private.first_use_rotation','UPDATE') or not has_function_privilege('service_role','public.grillad_first_use_finish(uuid,uuid,uuid)','EXECUTE') then raise exception 'FIRST_USE_ACL';end if;
end $test$;
select 'GRILLAD_FIRST_USE_GUARD_PASS' as proof;
