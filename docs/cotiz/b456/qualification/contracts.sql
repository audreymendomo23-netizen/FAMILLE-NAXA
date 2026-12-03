-- Synthetic fixture only; every mutation rolled back. Service-role RPC contract, not UI E2E.
begin;
\ir ../../b3/qualification-metier/seed.sql
update public.cz_b1_groups set dossier=dossier||'{"visibility":"public","city":"Douala","region":"Littoral","category":"community","private_marker":"DO_NOT_EXPOSE"}'::jsonb where id='00000000-0000-4000-8000-000000000300';
insert into public.cz_b1_mandates(group_id,member_id,role,state) values
('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000101','communication','accepted');
insert into public.cz_b1_groups(id,creator,dossier,state) values('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000101','{"name":"Private sentinel","capacity_max":10,"visibility":"private"}','active');
update public.cz_b1_profiles set verified=false,phone_verified=false,organizer=false where id='00000000-0000-4000-8000-000000000104';
insert into cotiz_network_private.statuses(group_id,author,body,published_at,expires_at) values('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000101','Expired sentinel',now()-interval '48 hours',now()-interval '24 hours');
set local role service_role;
do $proof$
declare g uuid:='00000000-0000-4000-8000-000000000300';a uuid:='00000000-0000-4000-8000-000000000101';b uuid:='00000000-0000-4000-8000-000000000102';c uuid:='00000000-0000-4000-8000-000000000103';o uuid:='00000000-0000-4000-8000-000000000104';
 sa uuid:='00000000-0000-4000-8000-000000000201';sb uuid:='00000000-0000-4000-8000-000000000202';sc uuid:='00000000-0000-4000-8000-000000000203';so uuid:='00000000-0000-4000-8000-000000000204';
 j jsonb; k jsonb; p jsonb; rid uuid; sid uuid; mid uuid; nid uuid;
begin
 j:=public.cz_network_candidate(o,so,'directory','{"city":"Douala"}',gen_random_uuid());
 if jsonb_array_length(j)<>1 or j::text like '%DO_NOT_EXPOSE%' or j::text like '%Private sentinel%' then raise exception 'directory leak';end if;
 begin perform public.cz_network_candidate(c,sc,'status_publish',jsonb_build_object('group_id',g,'body','Fixture','editorial_consent',true),gen_random_uuid());raise exception 'unexpected success';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 p:=jsonb_build_object('group_id',g,'body','Fixture','editorial_consent',true);rid:=gen_random_uuid();j:=public.cz_network_candidate(a,sa,'status_publish',p,rid);sid:=(j->>'id')::uuid;
 if j<>public.cz_network_candidate(a,sa,'status_publish',p,rid) then raise exception 'status replay';end if;
 perform public.cz_network_candidate(o,so,'status_view',jsonb_build_object('id',sid),gen_random_uuid());
 perform public.cz_network_candidate(o,so,'status_view',jsonb_build_object('id',sid),gen_random_uuid());
 j:=public.cz_network_candidate(a,sa,'status_metrics',jsonb_build_object('group_id',g),gen_random_uuid());
 if not exists(select 1 from jsonb_array_elements(j) x where x->>'id'=sid::text and (x->>'unique_views')::int=1) then raise exception 'view dedup';end if;
 if public.cz_network_candidate(o,so,'status_feed','{}',gen_random_uuid())::text like '%Expired sentinel%' then raise exception 'expiry leak';end if;
 perform public.cz_network_candidate(a,sa,'status_withdraw',jsonb_build_object('group_id',g,'id',sid),gen_random_uuid());
 if jsonb_array_length(public.cz_network_candidate(o,so,'status_feed','{}',gen_random_uuid()))<>0 then raise exception 'withdrawn feed';end if;
 p:=jsonb_build_object('group_id',g,'body','Group message');rid:=gen_random_uuid();j:=public.cz_network_candidate(c,sc,'chat_send',p,rid);
 if j<>public.cz_network_candidate(c,sc,'chat_send',p,rid) then raise exception 'chat replay';end if;
 begin perform public.cz_network_candidate(c,sc,'chat_send',p||'{"body":"Changed"}',rid);raise exception 'unexpected success';exception when others then if sqlerrm<>'conflict' then raise;end if;end;
 begin perform public.cz_network_candidate(c,sc,'chat_send',p||'{"extra":"not allowed"}',gen_random_uuid());raise exception 'unexpected success';exception when others then if sqlerrm<>'invalid_fields' then raise;end if;end;
 begin perform public.cz_network_candidate(o,so,'chat_list',jsonb_build_object('group_id',g),gen_random_uuid());raise exception 'unexpected success';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 if jsonb_array_length(public.cz_network_candidate(b,sb,'chat_list',jsonb_build_object('group_id',g),gen_random_uuid()))<>1 then raise exception 'chat list';end if;
 raise notice 'COTIZ_B4_DIRECTORY_STATUS_CHAT_PASS';
 p:=jsonb_build_object('group_id',g,'title','Fixture meeting','starts_at',now()+interval '1 day','recipients',jsonb_build_array(c,c));rid:=gen_random_uuid();
 j:=public.cz_network_candidate(b,sb,'meeting_schedule',p,rid);mid:=(j->>'id')::uuid;
 if j<>public.cz_network_candidate(b,sb,'meeting_schedule',p,rid) then raise exception 'meeting replay';end if;
 j:=public.cz_network_candidate(c,sc,'inbox','{}',gen_random_uuid());if jsonb_array_length(j)<>1 then raise exception 'inbox count';end if;nid:=(j->0->>'id')::uuid;
 if jsonb_array_length(public.cz_network_candidate(a,sa,'inbox','{}',gen_random_uuid()))<>0 then raise exception 'inbox leak';end if;
 begin perform public.cz_network_candidate(a,sa,'inbox_read',jsonb_build_object('id',nid),gen_random_uuid());raise exception 'unexpected success';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 perform public.cz_network_candidate(c,sc,'inbox_read',jsonb_build_object('id',nid),gen_random_uuid());
 j:=public.cz_network_candidate(c,sc,'inbox','{}',gen_random_uuid());if j->0->>'read_at' is null then raise exception 'read not persistent';end if;
 raise notice 'COTIZ_B5_MEETING_INBOX_SCOPE_PASS';
 j:=public.cz_network_candidate(a,sa,'subscription_quote',jsonb_build_object('group_id',g),gen_random_uuid());
 if j->>'plan'<>'discovery' or (j->>'active_members')::int<>3 or (j->>'annual_xaf')::int<>0 or j->>'commercial_activation'<>'false' then raise exception 'quote';end if;
 perform public.cz_network_candidate(a,sa,'referral_register',jsonb_build_object('code_hash',repeat('a',64)),gen_random_uuid());
 begin perform public.cz_network_candidate(a,sa,'referral_claim',jsonb_build_object('code_hash',repeat('a',64),'consent',true),gen_random_uuid());raise exception 'unexpected success';exception when others then if sqlerrm<>'invalid_referral' then raise;end if;end;
 p:=jsonb_build_object('code_hash',repeat('a',64),'consent',true);rid:=gen_random_uuid();j:=public.cz_network_candidate(c,sc,'referral_claim',p,rid);
 if j->>'reward'<>'not_enabled' or j<>public.cz_network_candidate(c,sc,'referral_claim',p,rid) then raise exception 'referral replay';end if;
 if exists(select 1 from public.cz_b2_ledger) or exists(select 1 from public.cz_b2_declarations) or exists(select 1 from public.cz_b2_cycles) then raise exception 'commercial action changed B2 finance';end if;
 raise notice 'COTIZ_B2_B6_FINANCE_SEPARATION_PASS';
 raise notice 'COTIZ_B6_QUOTE_REFERRAL_NO_REWARD_PASS';
 if has_function_privilege('authenticated','public.cz_network_candidate(uuid,uuid,text,jsonb,uuid)','EXECUTE') or has_function_privilege('anon','public.cz_network_candidate(uuid,uuid,text,jsonb,uuid)','EXECUTE') or has_schema_privilege('authenticated','cotiz_network_private','USAGE') then raise exception 'ACL';end if;
 begin perform public.cz_network_candidate(c,sa,'inbox','{}',gen_random_uuid());raise exception 'unexpected success';exception when others then if sqlerrm<>'unauthorized' then raise;end if;end;
 raise notice 'COTIZ_B1_B4_B5_B6_SESSION_ACL_PASS';
end $proof$;
reset role;
rollback;
