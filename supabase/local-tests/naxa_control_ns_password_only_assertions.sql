begin;
insert into auth.users values
('10000000-0000-4000-8000-000000000001',now(),'{"app_code":"naxa-control"}'),
('10000000-0000-4000-8000-000000000002',now(),'{"app_code":"naxa-control","control_password_managed":true}'),
('10000000-0000-4000-8000-000000000003',now(),'{"app_code":"loyable"}');
insert into naxa_control_private.operators values
('10000000-0000-4000-8000-000000000001','administrator',true,null),
('10000000-0000-4000-8000-000000000002','support',true,null),
('10000000-0000-4000-8000-000000000003','administrator',true,null);
insert into auth.sessions select ('20000000-0000-4000-8000-00000000000'||right(id::text,1))::uuid,id,'aal1',now(),now()+interval '15 minutes' from auth.users;
insert into auth.mfa_amr_claims select id,'password',now() from auth.sessions;
insert into naxa_control_private.password_lifecycle values ('10000000-0000-4000-8000-000000000002','temporary',gen_random_uuid(),now()+interval '1 hour',now());
do $$
declare a uuid:='10000000-0000-4000-8000-000000000001'; s uuid:='20000000-0000-4000-8000-000000000001';
begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',s,'aal','aal1')::text,true);
 if naxa_control_private.operator_role() is distinct from 'administrator' or (naxa_control_private.password_status()->>'mfa_required') is distinct from 'false' or not naxa_control_private.native_client_admin(a,s) then raise exception 'authorized administrator refused';end if;
 if not ns_control_private.promoter_operator_allowed(a,s) then raise exception 'NAXA Services authorized password session rejected';end if;
 if ns_control_private.promoter_operator_allowed(a,'20000000-0000-4000-8000-000000000002') then raise exception 'NAXA Services cross-session accepted';end if;
 if naxa_control_private.staff_password_session(a,'20000000-0000-4000-8000-000000000002') then raise exception 'cross-session accepted';end if;
 update auth.mfa_amr_claims set authentication_method='oauth' where session_id=s;
 if naxa_control_private.operator_role() is not null or naxa_control_private.native_client_admin(a,s) then raise exception 'oauth accepted as password';end if;
 if ns_control_private.promoter_operator_allowed(a,s) then raise exception 'NAXA Services oauth session accepted';end if;
 update auth.mfa_amr_claims set authentication_method='password' where session_id=s;
 update auth.sessions set not_after=now()-interval '1 second' where id=s;
 if naxa_control_private.operator_role() is not null then raise exception 'expired session accepted';end if;
 if ns_control_private.promoter_operator_allowed(a,s) then raise exception 'NAXA Services expired session accepted';end if;
 update auth.sessions set not_after=now()+interval '10 minutes' where id=s;
 update naxa_control_private.operators set active=false where user_id=a;
 if naxa_control_private.operator_role() is not null then raise exception 'disabled operator accepted';end if;
 if ns_control_private.promoter_operator_allowed(a,s) then raise exception 'NAXA Services disabled operator accepted';end if;
 perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","session_id":"20000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
 if naxa_control_private.operator_role() is not null or naxa_control_private.password_status()->>'state' is distinct from 'temporary' then raise exception 'rotation bypass';end if;
 update naxa_control_private.password_lifecycle set state='ready' where user_id='10000000-0000-4000-8000-000000000002';
 if ns_control_private.promoter_operator_allowed('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002') then raise exception 'NAXA Services support accepted';end if;
 if naxa_control_private.operator_role() is distinct from 'support' or (naxa_control_private.password_status()->>'mfa_required') is distinct from 'false' then raise exception 'authorized support refused';end if;
 perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","session_id":"20000000-0000-4000-8000-000000000003","aal":"aal1"}',true);
 if naxa_control_private.operator_role() is not null then raise exception 'foreign application accepted';end if;
 if has_function_privilege('authenticated','naxa_control_private.staff_password_session(uuid,uuid)','EXECUTE') then raise exception 'private helper exposed';end if;
 if has_function_privilege('authenticated','ns_control_private.promoter_operator_allowed(uuid,uuid)','EXECUTE') or has_function_privilege('anon','ns_control_private.promoter_operator_allowed(uuid,uuid)','EXECUTE') or has_function_privilege('service_role','ns_control_private.promoter_operator_allowed(uuid,uuid)','EXECUTE') then raise exception 'NAXA Services private guard exposed';end if;
 raise notice 'CONTROL_STAFF_PASSWORD_ONLY_POLICY_AND_NS_ADAPTER_PASS';
end $$;
rollback;
