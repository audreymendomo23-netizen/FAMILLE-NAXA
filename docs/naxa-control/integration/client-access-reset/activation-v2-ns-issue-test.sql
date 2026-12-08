begin;
do $test$
declare actor uuid:=gen_random_uuid(); sess uuid:=gen_random_uuid(); req uuid; u uuid; acc uuid; org uuid; m uuid; native text; alias text; p jsonb; i int; v text;
begin
 insert into famille_core.applications(id,code,status) values(gen_random_uuid(),'naxa_services','active');
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(actor,'ns-admin@example.invalid',now(),'{"app_code":"naxa-control"}');
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(sess,actor,now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(sess,'password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(actor,'administrator',true);
 for i in 1..2 loop
 req:=gen_random_uuid();u:=gen_random_uuid();acc:=gen_random_uuid();org:=gen_random_uuid();m:=gen_random_uuid();native:='NS-ABCDEF12345'||i;alias:='ns-'||req::text||'@example.invalid';
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u,alias,now(),jsonb_build_object('app_code','naxa-services','control_naxa_services_request',req::text));
 insert into public.ns_accounts(id,auth_user_id,login_id,auth_alias,status,password_change_required) values(acc,u,native,alias,'active',true);
 insert into public.ns_organizations values(org,'active');
 insert into public.ns_members values(m,org,acc,'promoter','active');
 insert into ns_control_private.promoter_requests(id,actor,org_id,member_id,login_id,auth_alias,completed_at,auth_user_id,account_id) values(req,actor,org,m,native,alias,now(),u,acc);
 if naxa_control_private.ns_v2_prepare(actor,sess,req,u,gen_random_uuid(),native,'MENDOMO') is not null then raise exception 'foreign org';end if;
 p:=naxa_control_private.ns_v2_prepare(actor,sess,req,u,org,native,'MENDOMO');
 v:='NS-MENDOMO'||case when i=1 then '' else i::text end;
 if p->>'identifier' is distinct from v or p->>'native_account_id' is distinct from acc::text then raise exception 'allocation';end if;
 if naxa_control_private.ns_v2_prepare(actor,sess,req,u,org,native,'OTHER') is distinct from p then raise exception 'pre-issue retry changed reservation';end if;
 begin
 insert into public.ns_accounts(id,login_id,status) values(gen_random_uuid(),v,'active');
 raise exception 'native account claimed pending alias';
 exception when unique_violation then null;end;
 begin
 insert into ns_control_private.promoter_requests(id,login_id) values(gen_random_uuid(),v);
 raise exception 'native request claimed pending alias';
 exception when unique_violation then null;end;
 begin
 insert into naxa_control_private.client_login_aliases(app_code,public_login,native_login,user_id,provision_id,assigned_by) values('naxa_services',v,'NS-OTHER',gen_random_uuid(),gen_random_uuid(),actor);
 raise exception 'legacy alias claimed pending alias';
 exception when unique_violation then null;end;
 begin
 perform public.naxa_control_assign_client_login_alias('naxa_services',native,'OTHER',actor,sess);
 raise exception 'pending user acquired legacy alias';
 exception when unique_violation then null;end;
 if naxa_control_private.ns_v2_issue_bound(actor,sess,req,u,org,native,gen_random_uuid(),v,repeat('a',64)) then raise exception 'foreign account';end if;
 if not naxa_control_private.ns_v2_issue_bound(actor,sess,req,u,org,native,acc,v,repeat('a',64)) then raise exception 'issue';end if;
 if naxa_control_private.ns_v2_issue_bound(actor,sess,req,u,org,native,acc,v,repeat('b',64)) then raise exception 'reissue';end if;
 if naxa_control_private.ns_v2_prepare(actor,sess,req,u,org,native,'MENDOMO') is not null then raise exception 'post-issue preparation replay';end if;
 if public.naxa_control_resolve_client_login_alias('naxa_services',v) is not null then raise exception 'premature publication';end if;
 if i=1 then
  if naxa_control_private.ns_v2_exchange(v,repeat('b',64),repeat('c',64)) then raise exception 'wrong code';end if;
  if not naxa_control_private.ns_v2_exchange(v,repeat('a',64),repeat('c',64)) then raise exception 'exchange';end if;
  if not exists(select 1 from naxa_control_private.ns_v2_pending_issue where request_id=req and state='setup' and code_digest is null and ticket_digest=repeat('c',64) and ticket_until>now() and failures=1) then raise exception 'ticket scope';end if;
  if naxa_control_private.ns_v2_exchange(v,repeat('a',64),repeat('d',64)) then raise exception 'code replay';end if;
  if naxa_control_private.ns_v2_prepare(actor,sess,req,u,org,native,'MENDOMO') is not null then raise exception 'consumed code reissue';end if;
  if naxa_control_private.ns_v2_reserve(repeat('d',64),'NS-FINAL') is not null then raise exception 'foreign ticket';end if;
  if naxa_control_private.ns_v2_reserve(repeat('c',64),native) is not null then raise exception 'reserved namespace';end if;
  update naxa_control_private.ns_v2_pending_issue set ticket_until=clock_timestamp()-interval '1 second' where request_id=req;
  if naxa_control_private.ns_v2_reserve(repeat('c',64),'NS-FINAL') is not null then raise exception 'expired ticket';end if;
  update naxa_control_private.ns_v2_pending_issue set ticket_until=clock_timestamp()+interval '1 minute' where request_id=req;
  p:=naxa_control_private.ns_v2_reserve(repeat('c',64),'NS-FINAL');
  if p->>'ok' is distinct from 'true' or p->>'account_id' is distinct from acc::text or p->>'organization_id' is distinct from org::text then raise exception 'reservation';end if;
  if naxa_control_private.ns_v2_reserve(repeat('c',64),'NS-OTHER') is not null then raise exception 'ticket replay';end if;
  begin
   insert into public.ns_accounts(id,login_id,status) values(gen_random_uuid(),'NS-FINAL','active');
   raise exception 'final alias claimed';
  exception when unique_violation then null;end;
  if not naxa_control_private.ns_v2_review((p->>'operation')::uuid) then raise exception 'review';end if;
  if not exists(select 1 from naxa_control_private.ns_v2_pending_issue where request_id=req and state='review' and ticket_digest is null and next_identifier='NS-FINAL') then raise exception 'review state';end if;
  if public.naxa_control_resolve_client_login_alias('naxa_services','NS-FINAL') is not null then raise exception 'premature final alias';end if;
 else
  for j in 1..5 loop
   if naxa_control_private.ns_v2_exchange(v,repeat('b',64),repeat('d',64)) then raise exception 'wrong code';end if;
  end loop;
  if naxa_control_private.ns_v2_exchange(v,repeat('a',64),repeat('d',64)) then raise exception 'attempt limit';end if;
  if not exists(select 1 from naxa_control_private.ns_v2_pending_issue where request_id=req and failures=5 and state='issued') then raise exception 'attempt counter';end if;
 end if;
 if not (select password_change_required from public.ns_accounts where id=acc) then raise exception 'native gate cleared';end if;
 end loop;
 if has_function_privilege('service_role','naxa_control_private.ns_v2_prepare(uuid,uuid,uuid,uuid,uuid,text,text)','execute') then raise exception 'ACL';end if;
end $test$;
rollback;
