-- Real local PostgreSQL/Supabase; synthetic identities only. Everything is rolled back.
begin;
insert into auth.users(id,aud,role,email) values
 ('00000000-0000-4000-8000-000000000101','authenticated','authenticated','b3-president@example.invalid'),
 ('00000000-0000-4000-8000-000000000102','authenticated','authenticated','b3-secretary@example.invalid'),
 ('00000000-0000-4000-8000-000000000103','authenticated','authenticated','b3-member@example.invalid'),
 ('00000000-0000-4000-8000-000000000104','authenticated','authenticated','b3-outsider@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) select ('00000000-0000-4000-8000-00000000020'||right(id::text,1))::uuid,id,now(),now() from auth.users where email like 'b3-%@example.invalid';
insert into public.cz_b1_profiles(id,phone,name,verified,phone_verified,organizer,consent_version)
 select id,'+23700000010'||right(id::text,1),email,true,true,true,'fixture-b3' from auth.users where email like 'b3-%@example.invalid';
insert into public.cz_b1_devices(session_id,member_id,device_id,label) select id,user_id,gen_random_uuid(),'fixture' from auth.sessions where user_id in(select id from public.cz_b1_profiles);
insert into public.cz_b1_groups(id,creator,dossier,state,version) values('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000101','{"name":"B3 fixture","capacity_max":20,"capacity_min":1,"capacity_target":3,"parts":1,"visibility":"private"}','active',1);
insert into public.cz_b1_memberships(group_id,member_id) select '00000000-0000-4000-8000-000000000300',id from public.cz_b1_profiles where id<>'00000000-0000-4000-8000-000000000104';
insert into public.cz_b1_mandates(group_id,member_id,role,state) values
 ('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000101','president','accepted'),
 ('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000102','secretary','accepted');
do $$ declare t record;f record;begin
 for t in select c.oid,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='cotiz_b3_private' and c.relkind='r' loop
 if not t.relrowsecurity or has_table_privilege('anon',t.oid,'SELECT') or has_table_privilege('authenticated',t.oid,'SELECT') or has_table_privilege('authenticated',t.oid,'INSERT') then raise exception 'B3 table privileges %',t.relname;end if;
 end loop;
 for f in select p.oid,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'cz_b3_%' loop
 if has_function_privilege('anon',f.oid,'EXECUTE') or has_function_privilege('authenticated',f.oid,'EXECUTE') or not has_function_privilege('service_role',f.oid,'EXECUTE') then raise exception 'B3 RPC privileges %',f.proname;end if;
 end loop;
 if exists(select 1 from storage.buckets where id='cotiz-b3-evidence-private' and public) then raise exception 'public evidence';end if;
 raise notice 'B3_SQL_PASS grants RLS private storage';
end $$;
set local role service_role;
do $$ declare
 g uuid:='00000000-0000-4000-8000-000000000300';a uuid:='00000000-0000-4000-8000-000000000101';b uuid:='00000000-0000-4000-8000-000000000102';c uuid:='00000000-0000-4000-8000-000000000103';o uuid:='00000000-0000-4000-8000-000000000104';
 sa uuid:='00000000-0000-4000-8000-000000000201';sb uuid:='00000000-0000-4000-8000-000000000202';sc uuid:='00000000-0000-4000-8000-000000000203';so uuid:='00000000-0000-4000-8000-000000000204';
 req uuid:=gen_random_uuid();p jsonb;r jsonb;r2 jsonb;meeting uuid;el uuid;cand uuid;refused boolean;
begin
 p:=jsonb_build_object('group_id',g,'title','B3 test meeting','kind','ordinary','starts_at',now(),'agenda','Fixture agenda','rule_version','1');
 r:=public.cz_b3_action(a,sa,'meeting',p,req);meeting:=(r->>'id')::uuid;
 r2:=public.cz_b3_action(a,sa,'meeting',p,req);if r is distinct from r2 then raise exception 'replay differs';end if;
 refused:=false;begin perform public.cz_b3_action(a,sa,'meeting',p||'{"title":"changed"}',req);exception when others then refused:=true;end;if not refused then raise exception 'conflicting replay accepted';end if;
 refused:=false;begin perform public.cz_b3_page_read(o,so,'page_read',jsonb_build_object('group_id',g),gen_random_uuid());exception when others then refused:=true;end;if not refused then raise exception 'outsider read';end if;
 refused:=false;begin perform public.cz_b3_action(c,sc,'meeting',p,gen_random_uuid());exception when others then refused:=true;end;if not refused then raise exception 'member created meeting';end if;
 raise notice 'B3_SQL_PASS meeting idempotence role and group isolation';
 p:=jsonb_build_object('group_id',g,'event_id',meeting,'post','president','rule_version',1,'mode','named','weighting','person','rounds',1,'quorum_basis','persons','majority_basis','persons','quorum_percent',50,'majority_percent',50,'allow_blank',true,'allow_abstain',true,'count_blank',true,'count_abstain',true,'first_round_conclusive',true,'ties','rule','appeal_rules','rule','electorate',jsonb_build_array(a,b,c),'conflicts','rule','runoff','rule','opens_at',now()-interval '1 minute','closes_at',now()+interval '10 minutes');
 r:=public.cz_b3_action(a,sa,'election',p,gen_random_uuid());el:=(r->>'id')::uuid;
 r:=public.cz_b3_action(a,sa,'candidate_add',jsonb_build_object('group_id',g,'election_id',el,'member_id',c,'label','Fixture candidate'),gen_random_uuid());cand:=(r->>'id')::uuid;
 perform public.cz_b3_action(b,sb,'candidate_qualify',jsonb_build_object('group_id',g,'election_id',el,'candidate_id',cand),gen_random_uuid());
 perform public.cz_b3_action(b,sb,'election_open',jsonb_build_object('group_id',g,'election_id',el),gen_random_uuid());
 p:=jsonb_build_object('group_id',g,'election_id',el,'round',1,'choice',cand::text,'confirmed',true);
 r:=public.cz_b3_action(c,sc,'ballot',p,gen_random_uuid());r2:=public.cz_b3_action(c,sc,'ballot',p,gen_random_uuid());if r is distinct from r2 then raise exception 'ballot replay';end if;
 refused:=false;begin perform public.cz_b3_action(c,sc,'ballot',p||'{"choice":"blank"}',gen_random_uuid());exception when others then refused:=true;end;if not refused then raise exception 'duplicate ballot accepted';end if;
 raise notice 'B3_SQL_PASS named ballot freeze unique submission';
 r:=public.cz_b3_complete(c,sc,'trust_read',jsonb_build_object('group_id',g),gen_random_uuid());if r->'personal'->>'score' is not null or r->'internal'->>'score' is not null then raise exception 'invented Trust score';end if;
 raise notice 'B3_SQL_PASS Trust no unapproved score';
end $$;
reset role;
update public.cz_b1_devices set revoked_at=now() where session_id='00000000-0000-4000-8000-000000000203';
set local role service_role;
do $$ declare refused boolean:=false;begin
 begin perform public.cz_b3_page_read('00000000-0000-4000-8000-000000000103','00000000-0000-4000-8000-000000000203','page_read','{"group_id":"00000000-0000-4000-8000-000000000300"}',gen_random_uuid());exception when others then refused:=true;end;
 if not refused then raise exception 'revoked session accepted';end if;raise notice 'B3_SQL_PASS revoked session';
end $$;
rollback;
