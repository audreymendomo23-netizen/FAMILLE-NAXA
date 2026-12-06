-- Reuse hosted-shape fixture, not production data.
begin;
do $test$
declare actor uuid:='10000000-0000-4000-8000-000000000001'; customer uuid:='10000000-0000-4000-8000-000000000002'; event uuid:='20000000-0000-4000-8000-000000000001'; staff_session uuid:='30000000-0000-4000-8000-000000000001'; gen uuid:='40000000-0000-4000-8000-000000000001'; attempt uuid:='50000000-0000-4000-8000-000000000001'; login text:='gr-'||left(replace(event::text,'-',''),20); phone text:='+10000000000'; v_result jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(actor,'admin@example.invalid',now(),'{"app_code":"naxa-control"}'),(customer,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||login,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),jsonb_build_object('grillad_internal',true,'grillad_username',login,'control_client_request',event::text,'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||event::text||':'||phone,'UTF8')),'hex'),'must_change_password',true));
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(staff_session,actor,now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(staff_session,'password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(actor,'administrator',true);
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user) values(event,actor,phone,'Fixture','Site','grillad_access_month','complete',customer);
 if public.naxa_control_client_access_reset_reserve('bootik',login,gen,actor,staff_session,'Verified fixture reason') is not null then raise exception 'other app allowed';end if;
 if public.naxa_control_client_access_reset_reserve('grillad',login,gen,customer,staff_session,'Verified fixture reason') is not null then raise exception 'foreign actor allowed';end if;
 v_result:=public.naxa_control_client_access_reset_reserve('grillad',login,gen,actor,staff_session,'Verified fixture reason');
 if v_result->>'user_id' is distinct from customer::text then raise exception 'reserve failed';end if;
 if public.grillad_first_use_begin(customer,event,attempt) then raise exception 'legacy begin after reserve';end if;
 if public.grillad_first_use_begin_generation(customer,event,attempt,gen) then raise exception 'premature generation';end if;
 if public.naxa_control_client_access_reset_finish(gen,actor,staff_session,true) then raise exception 'finish without metadata';end if;
 update auth.users set raw_app_meta_data=raw_app_meta_data||jsonb_build_object('grillad_reset_generation',gen::text) where id=customer;
 if not public.naxa_control_client_access_reset_finish(gen,actor,staff_session,true) then raise exception 'finish refused';end if;
 if public.naxa_control_client_access_reset_reserve('grillad',login,gen_random_uuid(),actor,staff_session,'Verified fixture reason') is not null then raise exception 'second reset allowed';end if;
 if public.grillad_first_use_begin_generation(customer,event,attempt,gen_random_uuid()) then raise exception 'wrong generation accepted';end if;
 if not public.grillad_first_use_begin_generation(customer,event,attempt,gen) then raise exception 'valid generation denied';end if;
 if has_function_privilege('authenticated','public.naxa_control_client_access_reset_reserve(text,text,uuid,uuid,uuid,text)','execute') or has_function_privilege('anon','public.naxa_control_client_access_reset_finish(uuid,uuid,uuid,boolean)','execute') then raise exception 'public access';end if;
 raise notice 'CLIENT_ACCESS_RESET_SQL_PASS';
end $test$;
rollback;
