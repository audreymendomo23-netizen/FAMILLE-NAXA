-- Disposable synthetic fixtures only. No hosted users or payment events.
begin;
alter table famille_core.role_assignments alter column status set default 'active';
do $test$
declare
 actor uuid:='10000000-0000-4000-8000-000000000001';
 customer uuid:='10000000-0000-4000-8000-000000000002';
 foreign_user uuid:='10000000-0000-4000-8000-000000000003';
 event uuid:='20000000-0000-4000-8000-000000000001';
 staff_session uuid:='30000000-0000-4000-8000-000000000001';
 old_session uuid:='30000000-0000-4000-8000-000000000002';
 new_session uuid:='30000000-0000-4000-8000-000000000003';
 installation uuid:='40000000-0000-4000-8000-000000000001';
 attempt uuid:='50000000-0000-4000-8000-000000000001';
 app uuid:='60000000-0000-4000-8000-000000000001';
 plan uuid:='70000000-0000-4000-8000-000000000001';
 username text:='gr-'||left(replace(event::text,'-',''),20);
 phone text:='+10000000000';
 result jsonb; org_id uuid; site_id uuid;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values
 (actor,'fixture-operator@example.invalid',now(),'{"app_code":"naxa-control"}'),
 (foreign_user,'foreign@example.invalid',now(),'{}'),
 (customer,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||username,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),
 jsonb_build_object('grillad_internal',true,'grillad_username',username,'control_client_request',event::text,'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||event::text||':'||phone,'UTF8')),'hex'),'must_change_password',true));
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values
 (staff_session,actor,now(),'aal1',now()+interval '10 minutes'),
 (old_session,customer,now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(staff_session,'password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(actor,'administrator',true);
 insert into famille_core.applications(id,code,status) values(app,'grillad','planned');
 insert into famille_core.plans(id,app_id,code,amount_fcfa,billing_period,status) values(plan,app,'grillad_access_month',2000,'monthly','active');
 insert into famille_core.role_catalog(app_id,role_code,scope_type) values(app,'owner','organization');
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state) values(event,actor,phone,'Fixture restaurant','Site test','grillad_access_month','reserved');
 begin
 perform naxa_control_private.client_grillad_finish(event,actor,old_session,customer);
 raise exception 'foreign staff session accepted';
 exception when insufficient_privilege then null; end;
 result:=naxa_control_private.client_grillad_finish(event,actor,staff_session,customer);
 if result->>'status' is distinct from 'billing_only' then raise exception 'billing-only expected';end if;
 org_id:=(result->>'org')::uuid;site_id:=(result->>'site')::uuid;
 if not exists(select 1 from famille_core.subscriptions where organization_id=org_id and status='expired') then raise exception 'unpaid state missing';end if;
 if grillad_private.auth_finish(repeat('a',64),customer,old_session,installation,'web') then raise exception 'temporary credential session accepted';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',customer,'session_id',old_session)::text,true);
 begin perform grillad_private.business_scope_base(org_id,site_id);raise exception 'pending access accepted';exception when insufficient_privilege then null;end;
 if grillad_private.renewal_workspace() is distinct from '[]'::jsonb then raise exception 'pending renewal access accepted';end if;
 if not public.grillad_first_use_begin(customer,event,attempt) then raise exception 'rotation reserve failed';end if;
 if public.grillad_first_use_finish(customer,event,attempt) then raise exception 'rotation without marker accepted';end if;
 update auth.users set raw_app_meta_data=raw_app_meta_data||jsonb_build_object('must_change_password',false,'grillad_first_use_attempt',attempt::text) where id=customer;
 if not public.grillad_first_use_finish(customer,event,attempt) then raise exception 'rotation finish failed';end if;
 if grillad_private.auth_finish(repeat('a',64),customer,old_session,installation,'web') then raise exception 'pre-rotation session accepted';end if;
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(new_session,customer,clock_timestamp()+interval '1 millisecond','aal1',now()+interval '10 minutes');
 if not grillad_private.auth_finish(repeat('a',64),customer,new_session,installation,'web') then raise exception 'fresh native session refused';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',customer,'session_id',new_session)::text,true);
 if jsonb_array_length(grillad_private.renewal_workspace())<>1 then raise exception 'billing workspace missing';end if;
 begin perform grillad_private.business_scope_base(org_id,site_id);raise exception 'unpaid business scope accepted';exception when insufficient_privilege then null;end;
 -- Simulate an active entitlement ONLY in the disposable CI database.
 update famille_core.subscriptions set status='active',ends_at=now()+interval '30 days' where organization_id=org_id;
 if grillad_private.business_scope_base(org_id,site_id) is distinct from 'owner' then raise exception 'paid owner scope missing';end if;
 begin perform grillad_private.business_scope_base(gen_random_uuid(),site_id);raise exception 'foreign organization accepted';exception when insufficient_privilege then null;end;
 raise notice 'GRILLAD_NATIVE_HOOKS_CONTRACT_PASS';
end $test$;
rollback;
