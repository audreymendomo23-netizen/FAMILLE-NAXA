-- Run within the disposable v15 + v21 fixture transaction, after v33.
reset role;
insert into public.ns_workstations(id,org_id,site_id,code,name,kind,status) values
 ('40000000-0000-4000-8000-000000000091','20000000-0000-4000-8000-000000000091','30000000-0000-4000-8000-000000000091','QAP1','QA post 1','cashier','active'),
 ('40000000-0000-4000-8000-000000000092','20000000-0000-4000-8000-000000000091','30000000-0000-4000-8000-000000000091','QAP2','QA post 2','cashier','active');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000091',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000091","session_id":"qa-91-session","role":"authenticated"}',true);
set local role authenticated;
do $qa$ declare o uuid:='20000000-0000-4000-8000-000000000091';s uuid:='30000000-0000-4000-8000-000000000091';p uuid:='40000000-0000-4000-8000-000000000091';r bigint;v jsonb;
begin
 select revision into r from public.ns_attendance_policies where org_id=o and site_id=s and event_type='staff_break_start';
 v:=public.ns_set_attendance_scope_rule(o,s,'staff_break_start','role','cashier',coalesce(r,0),false,true);r:=(v->>'revision')::bigint;
 v:=public.ns_set_attendance_scope_rule(o,s,'staff_break_start','post',p::text,r,true,false);
 if (v->>'revision')::bigint<>r+1 then raise exception 'Scoped revision not bumped';end if;
 if not exists(select 1 from public.ns_attendance_scope_history where org_id=o and site_id=s and scope_kind='post' and site_revision=r+1) then raise exception 'Missing audit';end if;
 begin perform public.ns_set_attendance_scope_rule(o,s,'staff_break_start','role','cashier',r,false,false);raise exception 'Stale write accepted';exception when others then if sqlerrm not like '%NS_ATTENDANCE_POLICY_CHANGED%' then raise;end if;end;
 begin perform public.ns_set_attendance_scope_rule(o,s,'staff_break_start','post','40000000-0000-4000-8000-000000000099',r+1,false,false);raise exception 'Unknown post accepted';exception when insufficient_privilege then null;end;
 begin update public.ns_attendance_scope_rules set require_selfie=false;raise exception 'Direct write accepted';exception when insufficient_privilege then null;end;
 if not exists(select 1 from public.ns_attendance_effective_rules(o,s,p) where event_type='staff_break_start' and require_gps and not require_selfie) then raise exception 'Wrong role inherited';end if;
end $qa$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000092',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000092","session_id":"qa-92-session","role":"authenticated"}',true);
set local role authenticated;
do $qa$ declare o uuid:='20000000-0000-4000-8000-000000000091';s uuid:='30000000-0000-4000-8000-000000000091';p uuid:='40000000-0000-4000-8000-000000000091';p2 uuid:='40000000-0000-4000-8000-000000000092';r bigint;t timestamptz:=clock_timestamp();
begin
 select revision into r from public.ns_attendance_effective_rules(o,s,p) where event_type='staff_break_start' and require_gps and require_selfie;
 if r is null then raise exception 'Role and post requirements not combined';end if;
 if not exists(select 1 from public.ns_attendance_effective_rules(o,s,null) where event_type='staff_break_start' and require_gps and require_selfie and revision=r) then raise exception 'Post omission bypass';end if;
 if not exists(select 1 from public.ns_attendance_effective_rules(o,s,p2) where event_type='staff_break_start' and require_selfie and revision=r) then raise exception 'Role rule missing at second post';end if;
 begin perform public.ns_stage_attendance_proof(gen_random_uuid(),o,s,p,'staff_break_start',t,r,null,null,null,null,null);raise exception 'Missing GPS accepted';exception when others then if sqlerrm not like '%NS_ATTENDANCE_GPS_REQUIRED%' then raise;end if;end;
 begin perform public.ns_stage_attendance_proof(gen_random_uuid(),o,s,p,'staff_break_start',t,r,4.1,9.7,10,t,null);raise exception 'Missing selfie accepted';exception when others then if sqlerrm not like '%NS_ATTENDANCE_SELFIE_REQUIRED%' then raise;end if;end;
 begin perform public.ns_stage_attendance_proof(gen_random_uuid(),o,s,p,'staff_break_start',t,r-1,4.1,9.7,10,t,null);raise exception 'Stale policy accepted';exception when others then if sqlerrm not like '%NS_ATTENDANCE_POLICY_CHANGED%' then raise;end if;end;
 begin perform public.ns_set_attendance_scope_rule(o,s,'staff_break_start','role','cashier',r,false,false);raise exception 'Staff changed rule';exception when insufficient_privilege then null;end;
 begin perform public.ns_attendance_effective_rules(o,s,'40000000-0000-4000-8000-000000000099');raise exception 'Unknown post accepted';exception when insufficient_privilege then null;end;
 if not exists(select 1 from public.ns_attendance_effective_rules(o,s,p) where event_type='staff_clock_in' and require_gps) then raise exception 'Mandatory shift GPS lost';end if;
end $qa$;
reset role;
select 'PASS scoped additive attendance, anti-bypass, stale revision, manager authorization, history and mandatory GPS';
