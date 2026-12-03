\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004');
insert into auth.sessions(id,user_id) select ('20000000-0000-4000-8000-00000000000'||n)::uuid,('10000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4)n;
insert into naxa_control_private.operators(user_id,role_code) values('10000000-0000-4000-8000-000000000001','administrator'),('10000000-0000-4000-8000-000000000002','finance'),('10000000-0000-4000-8000-000000000003','support');
insert into famille_core.applications(id,code,display_name,status) values('30000000-0000-4000-8000-000000000001','grillad','GRILLAD','active') on conflict(code) do nothing;
insert into famille_core.client_app_access(user_id,app_id,status) select '10000000-0000-4000-8000-000000000004',id,'pending' from famille_core.applications where code='grillad';
set local role authenticated;
do $$declare n int; d jsonb; begin
 for n in 1..4 loop
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-00000000000'||n,true);
 perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id','20000000-0000-4000-8000-00000000000'||n)::text,true);
 if n=4 then begin perform public.naxa_control_dashboard(null);raise exception 'ordinary user allowed';exception when insufficient_privilege then null;end;
 else
 d:=public.naxa_control_dashboard(null);
 if n=1 and (not d?'accounts' or d?'payments' or d?'tickets') then raise exception 'admin isolation';end if;
 if n=2 and (not d?'payments' or d?'accounts' or d?'tickets') then raise exception 'finance isolation';end if;
 if n=3 and (not d?'tickets' or d?'payments' or d?'accounts') then raise exception 'support isolation';end if;
 if n<>1 then begin perform public.naxa_control_account_decide('10000000-0000-4000-8000-000000000004',gen_random_uuid(),'granted','test reason');raise exception 'cross-role approval';exception when insufficient_privilege then null;end;end if;
 if n<>3 then begin perform public.naxa_control_ticket_transition(gen_random_uuid(),'open','in_progress','test reason');raise exception 'cross-role write';exception when insufficient_privilege then null;end;end if;
 end if;
 end loop;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"aal":"aal1","session_id":"20000000-0000-4000-8000-000000000001"}',true);
 begin perform public.naxa_control_dashboard(null);raise exception 'aal1 allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$declare a uuid;begin select id into a from famille_core.applications where code='grillad'; perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"20000000-0000-4000-8000-000000000001"}',true);begin perform public.naxa_control_account_decide('10000000-0000-4000-8000-000000000004',a,'granted','test incomplete account');raise exception 'incomplete account approved';exception when insufficient_privilege then null;end;perform public.naxa_control_account_decide('10000000-0000-4000-8000-000000000004',a,'revoked','test refusal reason');if not exists(select 1 from naxa_control_private.account_decisions where app_id=a and decision='revoked') then raise exception 'missing audit';end if;end $$;
rollback;

-- B1 six-profile extension: isolated fixtures; no grants to real identities.
begin;
insert into auth.users(id) select ('11000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,5)n;
insert into auth.sessions(id,user_id) select ('21000000-0000-4000-8000-00000000000'||n)::uuid,('11000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,5)n;
insert into naxa_control_private.operators(user_id,role_code) values
 ('11000000-0000-4000-8000-000000000001','commercial'),
 ('11000000-0000-4000-8000-000000000002','technical'),
 ('11000000-0000-4000-8000-000000000003','brand_ambassador'),
 ('11000000-0000-4000-8000-000000000004','commercial');
update famille_core.applications set status='active' where code in ('bootik','zipple');
insert into naxa_control_private.operator_app_scopes(user_id,app_id)
 select o.user_id,a.id from naxa_control_private.operators o cross join famille_core.applications a
 where o.user_id in ('11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000003') and a.code='bootik';
insert into naxa_control_private.operator_app_scopes(user_id,app_id,revoked_at)
 select '11000000-0000-4000-8000-000000000004',id,now() from famille_core.applications where code='bootik';
insert into famille_core.client_app_access(user_id,app_id,status)
 select '11000000-0000-4000-8000-000000000005',id,'pending' from famille_core.applications where code in ('bootik','zipple');
select set_config('control.test.bootik',(select id::text from famille_core.applications where code='bootik'),true);
select set_config('control.test.zipple',(select id::text from famille_core.applications where code='zipple'),true);
set local role authenticated;
do $test$
declare n int; d jsonb; target uuid:=current_setting('control.test.zipple')::uuid; own_app uuid:=current_setting('control.test.bootik')::uuid;
begin
 for n in 1..4 loop
  perform set_config('request.jwt.claim.sub','11000000-0000-4000-8000-00000000000'||n,true);
  perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id','21000000-0000-4000-8000-00000000000'||n)::text,true);
  d:=public.naxa_control_dashboard(null);
  if d->>'role' is distinct from (case n when 1 then 'commercial' when 2 then 'technical' when 3 then 'brand_ambassador' else 'commercial' end) then raise exception 'wrong role';end if;
  if d?'accounts' or d?'payments' or d?'tickets' or d?'organizations' then raise exception 'legacy data leaked';end if;
  if n=4 then
   if jsonb_array_length(d->'applications')<>0 then raise exception 'revoked scope leaked';end if;
   begin perform public.naxa_control_dashboard(own_app);raise exception 'revoked scope allowed';exception when insufficient_privilege then null;end;
  else
   if jsonb_array_length(d->'applications')<>1 or d->'applications'->0->>'code'<>'bootik' then raise exception 'scope isolation';end if;
   perform public.naxa_control_dashboard(own_app);
  end if;
  if n=2 then
   if jsonb_array_length(d->'access_counts')<>1 or d->'access_counts'->0->>'status'<>'pending' or d->'access_counts'->0->>'account_count'<>'1' or d->'access_counts'->0?'user_id' then raise exception 'aggregate isolation';end if;
  elsif d?'access_counts' then raise exception 'BI data leaked';end if;
  begin perform public.naxa_control_dashboard(target);raise exception 'foreign scope allowed';exception when insufficient_privilege then null;end;
  begin perform public.naxa_control_account_decide('11000000-0000-4000-8000-000000000005',own_app,'granted','test unauthorized approval');raise exception 'cross role approval';exception when insufficient_privilege then null;end;
  begin perform public.naxa_control_ticket_transition(gen_random_uuid(),'open','in_progress','test unauthorized transition');raise exception 'cross role ticket';exception when insufficient_privilege then null;end;
  begin perform 1 from naxa_control_private.operator_app_scopes;raise exception 'scope table readable';exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"aal":"aal1","session_id":"21000000-0000-4000-8000-000000000002"}',true);
 begin perform public.naxa_control_dashboard(null);raise exception 'AAL1 allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
update naxa_control_private.operators set active=false where user_id='11000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$begin
 perform set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000003',true);
 perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"21000000-0000-4000-8000-000000000003"}',true);
 begin perform public.naxa_control_dashboard(null);raise exception 'blocked BA allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
