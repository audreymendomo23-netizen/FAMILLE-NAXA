begin;
do $test$
declare actor uuid:='10000000-0000-4000-8000-000000000001'; session uuid:='30000000-0000-4000-8000-000000000001'; req uuid; u uuid; phone text:='+10000000000'; login text; v text; n integer; acc uuid; alias text;
begin
 insert into famille_core.applications(id,code,status) values(gen_random_uuid(),'grillad','active'),(gen_random_uuid(),'naxa_services','planned');
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(actor,'admin@example.invalid',now(),'{"app_code":"naxa-control"}');
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(session,actor,now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(session,'password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(actor,'administrator',true);
 for n in 1..2 loop
  req:=('2000000'||n||'-0000-4000-8000-000000000001')::uuid; u:=gen_random_uuid(); login:='gr-'||left(replace(req::text,'-',''),20);
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||login,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),jsonb_build_object('grillad_internal',true,'grillad_username',login,'control_client_request',req::text,'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||req::text||':'||phone,'UTF8')),'hex'),'must_change_password',true));
  insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user) values(req,actor,phone,'Fixture','Site','grillad_access_month','complete',u);
  if public.naxa_control_assign_client_login_alias('grillad',login,'MENDOMO',u,session) is not null then raise exception 'foreign actor accepted';end if;
  v:=public.naxa_control_assign_client_login_alias('grillad',login,'MENDOMO',actor,session);
  if (n=1 and v is distinct from 'GR-MENDOMO') or (n=2 and v is distinct from 'GR-MENDOMO-2') then raise exception 'homonym allocation failed: %',v;end if;
  if public.naxa_control_resolve_client_login_alias('grillad',lower(v)) is distinct from login then raise exception 'case-insensitive lookup failed';end if;
  if public.naxa_control_assign_client_login_alias('grillad',login,'OTHER',actor,session) is distinct from v then raise exception 'identity reassigned';end if;
  if public.naxa_control_resolve_client_login_alias('naxa_services',v) is not null then raise exception 'cross-app resolution';end if;
 end loop;
 req:=gen_random_uuid();u:=gen_random_uuid();acc:=gen_random_uuid();login:='NS-0123456789AB';alias:='ns-'||req||'@example.invalid';
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u,alias,now(),jsonb_build_object('app_code','naxa-services','control_naxa_services_request',req::text));
 insert into public.ns_accounts(id,auth_user_id,login_id,auth_alias,status) values(acc,u,login,alias,'active');
 insert into ns_control_private.promoter_requests(id,login_id,auth_alias,completed_at,auth_user_id,account_id) values(req,login,alias,now(),u,acc);
 if public.naxa_control_assign_client_login_alias('naxa_services',login,'MENDOMO',actor,session) is distinct from 'NS-MENDOMO' then raise exception 'NS alias allocation';end if;
 if public.naxa_control_resolve_client_login_alias('naxa_services','ns-mendomo') is distinct from login then raise exception 'NS resolution';end if;
 begin
  insert into public.ns_accounts(id,login_id,status) values(gen_random_uuid(),'NS-MENDOMO','active');
  raise exception 'native namespace collision accepted';
 exception when unique_violation then null; end;
 update public.ns_accounts set status='inactive' where id=acc;
 if public.naxa_control_resolve_client_login_alias('naxa_services','NS-MENDOMO') is not null then raise exception 'disabled identity resolved';end if;
 if has_function_privilege('authenticated','public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid)','execute') or has_function_privilege('anon','public.naxa_control_resolve_client_login_alias(text,text)','execute') then raise exception 'public access';end if;
 raise notice 'CLIENT_LOGIN_ALIAS_CONTRACT_PASS';
end $test$;
rollback;
