-- Disposable PostgreSQL only: real ZIPPLE actor and scope, synthetic identities.
begin;
insert into auth.users(id) values('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
insert into public.zp_organizations(id,name) values('20000000-0000-0000-0000-000000000001','Fixture A'),('20000000-0000-0000-0000-000000000002','Fixture B');
insert into public.zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values
('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','ZP-FIXTURE-A','fixture-a@example.test','staff'),
('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','ZP-FIXTURE-B','fixture-b@example.test','promoteur');
insert into public.zp_sites(id,org_id,name) values('40000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','A'),('40000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','B');
insert into public.zp_site_scopes(member_id,org_id,site_id) values
('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001'),
('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000002');
insert into public.zp_sessions(member_id,access_hash,access_until) values
('30000000-0000-0000-0000-000000000001',repeat('a',64),now()+interval '10 minutes'),
('30000000-0000-0000-0000-000000000002',repeat('b',64),now()+interval '10 minutes');
do $$begin
 if has_table_privilege('authenticated','public.zp_personal_preferences','SELECT') or has_function_privilege('anon','public.zp_own_preferences(text,uuid,text,text,boolean)','EXECUTE') then raise exception 'DIRECT_ACCESS';end if;
end$$;
set local role service_role;
do $$
declare a uuid:='40000000-0000-0000-0000-000000000001';b uuid:='40000000-0000-0000-0000-000000000002';ta text:=repeat('a',64);tb text:=repeat('b',64);p text:=encode(decode('ffd8ff' || repeat('00',20) || 'ffd9','hex'),'base64');v jsonb;
begin
 v:=public.zp_own_preferences(ta,a,'get');if v is distinct from '{"photo":null,"large_text":false}'::jsonb then raise exception 'DEFAULT_FAILED';end if;
 -- Structural bytes fixture: gateway separately verifies image markers/dimensions.
 v:=public.zp_own_preferences(ta,a,'put_photo',p);if v->>'photo' is distinct from p then raise exception 'PHOTO_FAILED';end if;
 v:=public.zp_own_preferences(ta,a,'set_accessibility',null,true);if v->>'photo' is distinct from p or v->>'large_text' is distinct from 'true' then raise exception 'PREFERENCES_FAILED';end if;
 v:=public.zp_own_preferences(tb,b,'get');if v is distinct from '{"photo":null,"large_text":false}'::jsonb then raise exception 'CROSS_MEMBER_LEAK';end if;
 begin perform public.zp_own_preferences(ta,b,'get');raise exception 'CROSS_SITE_ALLOWED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_own_preferences(ta,a,'put_photo','AAAA');raise exception 'BAD_IMAGE_ALLOWED';exception when others then if sqlerrm<>'INVALID_INPUT' then raise;end if;end;
 v:=public.zp_own_preferences(ta,a,'delete_photo');if v is distinct from '{"photo":null,"large_text":true}'::jsonb then raise exception 'DELETE_FAILED';end if;
 v:=public.zp_own_history(ta,a);
 if jsonb_array_length(v->'events')<>3 then raise exception 'HISTORY_COUNT';end if;
 if (select count(distinct x->>'event') from jsonb_array_elements(v->'events')x)<>3 then raise exception 'HISTORY_TYPES';end if;
 if exists(select 1 from jsonb_array_elements(v->'events')x where x ? 'photo' or x ? 'payload' or x ? 'member_id') then raise exception 'HISTORY_PRIVACY';end if;
 perform public.zp_own_preferences(ta,a,'delete_photo');perform public.zp_own_preferences(ta,a,'set_accessibility',null,true);
 if jsonb_array_length(public.zp_own_history(ta,a)->'events')<>3 then raise exception 'DUPLICATE_EVENTS';end if;
 if jsonb_array_length(public.zp_own_history(tb,b)->'events')<>0 then raise exception 'HISTORY_LEAK';end if;
 begin perform public.zp_own_history(ta,b);raise exception 'HISTORY_WRONG_SITE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 update public.zp_sessions set revoked=true where access_hash=ta;
 begin perform public.zp_own_history(ta,a);raise exception 'HISTORY_REVOKED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_own_preferences(ta,a,'get');raise exception 'REVOKED_SESSION_ALLOWED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
end$$;
reset role;
rollback;
