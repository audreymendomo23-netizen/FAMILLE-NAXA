-- Disposable SQL qualification only; no production identities or secrets.
begin;
do $test$
declare actor uuid:='10000000-0000-4000-8000-000000000001'; session uuid:='30000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); phone text:='+10000000000'; login text; alias text; result jsonb; op uuid; i int; fresh_session uuid:=gen_random_uuid();
begin
 insert into famille_core.applications(id,code,status) values(gen_random_uuid(),'grillad','active');
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(actor,'admin@example.invalid',now(),'{"app_code":"naxa-control"}');
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(session,actor,now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(session,'password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(actor,'administrator',true);
 login:='gr-'||left(replace(req::text,'-',''),20);
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||login,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),jsonb_build_object('grillad_internal',true,'grillad_username',login,'control_client_request',req::text,'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||req::text||':'||phone,'UTF8')),'hex'),'must_change_password',true));
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user) values(req,actor,phone,'Fixture','Site','grillad_access_month','complete',u);
 alias:=public.naxa_control_assign_client_login_alias('grillad',login,'MENDOMO',actor,session);
 if alias is distinct from 'GR-MENDOMO' then raise exception 'alias';end if;
 if naxa_control_private.activation_v2_issue(u,session,u,repeat('a',64)) then raise exception 'foreign issue';end if;
 if not naxa_control_private.activation_v2_issue(actor,session,u,repeat('a',64)) then raise exception 'issue';end if;
 begin
  perform grillad_private.first_use_begin(u,req,gen_random_uuid());
  raise exception 'legacy bypass accepted';
 exception when insufficient_privilege then null;end;
 for i in 1..5 loop
  if naxa_control_private.activation_v2_exchange(alias,repeat('b',64),repeat('c',64)) then raise exception 'bad code';end if;
 end loop;
 if naxa_control_private.activation_v2_exchange(alias,repeat('a',64),repeat('c',64)) or naxa_control_private.activation_v2_issue(actor,session,u,repeat('d',64)) then raise exception 'lock bypass';end if;
 update naxa_control_private.activation_v2 set blocked_until=clock_timestamp()-interval '1 minute' where user_id=u;
 if not naxa_control_private.activation_v2_issue(actor,session,u,repeat('d',64)) then raise exception 'reissue';end if;
 if naxa_control_private.activation_v2_exchange(alias,repeat('a',64),repeat('c',64)) then raise exception 'old code';end if;
 if not naxa_control_private.activation_v2_exchange(alias,repeat('d',64),repeat('e',64)) then raise exception 'exchange';end if;
 if naxa_control_private.activation_v2_exchange(alias,repeat('d',64),repeat('c',64)) then raise exception 'code replay';end if;
 result:=naxa_control_private.activation_v2_reserve(repeat('e',64),'gr-definitif');
 if result->>'ok' is distinct from 'true' then raise exception 'reservation: %',result;end if;
 op:=(result->>'operation')::uuid;
 if naxa_control_private.activation_v2_reserve(repeat('e',64),'GR-AUTRE') is not null then raise exception 'ticket replay';end if;
 if naxa_control_private.gr_v2_rotation_context(op,u,req)->>'user_id' is distinct from u::text then raise exception 'native context';end if;
 if naxa_control_private.gr_v2_rotation_context(op,actor,req) is not null then raise exception 'wrong scope';end if;
 if naxa_control_private.gr_v2_finish_verified(op) then raise exception 'premature finish';end if;
 insert into auth.sessions(id,user_id,created_at,aal,not_after,tag) values(fresh_session,u,clock_timestamp(),'aal1',now()+interval '10 minutes','famille:grillad');
 if naxa_control_private.gr_v2_rotation_context(op,u,req) is not null then raise exception 'existing session not rejected';end if;
 update auth.users set raw_app_meta_data=raw_app_meta_data||jsonb_build_object('must_change_password',false,'grillad_first_use_attempt',op::text) where id=u;
 if naxa_control_private.gr_v2_finish_verified(op) then raise exception 'live session accepted';end if;
 if grillad_private.first_use_ready(u,fresh_session,true) then raise exception 'access before V2 commit';end if;
 delete from auth.sessions where id=fresh_session;
 if not naxa_control_private.gr_v2_finish_verified(op) then raise exception 'verified completion';end if;
 if naxa_control_private.gr_v2_finish_verified(op) then raise exception 'replay';end if;
 insert into auth.sessions(id,user_id,created_at,aal,not_after,tag) values(fresh_session,u,clock_timestamp()+interval '1 second','aal1',now()+interval '10 minutes','famille:grillad');
 if public.naxa_control_resolve_client_login_alias('grillad','GR-MENDOMO') is not null or public.naxa_control_resolve_client_login_alias('grillad','gr-definitif') is distinct from login then raise exception 'alias switch';end if;
 if not grillad_private.first_use_ready(u,fresh_session,true) then raise exception 'native access after completion';end if;
 if not exists(select 1 from naxa_control_private.activation_v2_alias_reservations where public_login='GR-MENDOMO' and retired) then raise exception 'tombstone';end if;
 if has_function_privilege('anon','naxa_control_private.activation_v2_exchange(text,text,text)','execute') or has_function_privilege('authenticated','naxa_control_private.activation_v2_reserve(text,text)','execute') or has_table_privilege('service_role','naxa_control_private.activation_v2','select') then raise exception 'ACL';end if;
 raise notice 'IDENTITY_V2_GRILLAD_NATIVE_BRIDGE_PASS';
end $test$;
rollback;
