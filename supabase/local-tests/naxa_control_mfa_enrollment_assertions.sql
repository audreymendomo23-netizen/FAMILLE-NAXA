\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values('10000000-0000-4000-8000-000000000011'),('10000000-0000-4000-8000-000000000012'),('10000000-0000-4000-8000-000000000013');
insert into auth.sessions(id,user_id) select ('20000000-0000-4000-8000-0000000000'||n)::uuid,('10000000-0000-4000-8000-0000000000'||n)::uuid from generate_series(11,13)n;
insert into naxa_control_private.operators(user_id,role_code,active) values('10000000-0000-4000-8000-000000000011','support',true),('10000000-0000-4000-8000-000000000012','support',false);
set local role authenticated;
do $$declare n int;begin
 for n in 11..13 loop
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000'||n,true);
 perform set_config('request.jwt.claims',jsonb_build_object('aal','aal1','session_id','20000000-0000-4000-8000-0000000000'||n)::text,true);
 if public.naxa_control_mfa_enrollment_allowed() is distinct from (n=11) then raise exception 'enrollment gate failed';end if;
 begin perform public.naxa_control_dashboard(null);raise exception 'aal1 granted data';exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000011',true);
 perform set_config('request.jwt.claims',jsonb_build_object('aal','aal1','session_id',gen_random_uuid())::text,true);
 if public.naxa_control_mfa_enrollment_allowed() then raise exception 'bad session accepted';end if;
end $$;
reset role;
set local role anon;
do $$begin begin perform public.naxa_control_mfa_enrollment_allowed();raise exception 'anon allowed';exception when insufficient_privilege then null;end;end $$;
rollback;
