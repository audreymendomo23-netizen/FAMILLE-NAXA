-- Local synthetic fixtures only. Tests existing B1 authority against B4-B6 contracts.
begin;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'),('33333333-3333-4333-8333-333333333333');
insert into public.cz_b1_profiles(id,phone,name,consent_version,verified,organizer,phone_verified) values
 ('11111111-1111-4111-8111-111111111111','fixture-1','Fixture owner','fixture',true,true,true),
 ('22222222-2222-4222-8222-222222222222','fixture-2','Fixture member','fixture',true,false,true),
 ('33333333-3333-4333-8333-333333333333','fixture-3','Fixture visitor','fixture',false,false,false);
insert into auth.sessions values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222'),('cccccccc-cccc-4ccc-8ccc-cccccccccccc','33333333-3333-4333-8333-333333333333');
insert into public.cz_b1_devices(session_id,member_id,device_id,label) select id,user_id,gen_random_uuid(),'fixture' from auth.sessions;
insert into public.cz_b1_groups(id,creator,dossier,state) values
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','11111111-1111-4111-8111-111111111111','{"name":"Public fixture","city":"Douala","region":"Littoral","category":"fixture","periodicity":"monthly","capacity_max":10,"visibility":"public","location_approx":"private sentinel","rules":"private sentinel"}','active'),
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','11111111-1111-4111-8111-111111111111','{"name":"Private fixture","capacity_max":10,"visibility":"private"}','active');
insert into public.cz_b1_memberships values('dddddddd-dddd-4ddd-8ddd-dddddddddddd','11111111-1111-4111-8111-111111111111',true),('dddddddd-dddd-4ddd-8ddd-dddddddddddd','22222222-2222-4222-8222-222222222222',true);
do $proof$
declare a uuid:='11111111-1111-4111-8111-111111111111'; b uuid:='22222222-2222-4222-8222-222222222222'; c uuid:='33333333-3333-4333-8333-333333333333'; sa uuid:='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; sb uuid:='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; sc uuid:='cccccccc-cccc-4ccc-8ccc-cccccccccccc'; g uuid:='dddddddd-dddd-4ddd-8ddd-dddddddddddd'; hidden uuid:='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'; ev uuid:=gen_random_uuid(); n uuid; j jsonb; stamp text; v text;
begin
 j:=public.cz_b4_discover(c,sc,'list','{"city":"Douala"}');
 if jsonb_array_length(j)<>1 or j->0->>'id'<>g::text or j::text like '%private sentinel%' or j::text like '%Private fixture%' or (j->0->>'available')::int<>8 then raise exception 'B4 projection';end if;
 if (public.cz_b4_discover(c,sc,'view',jsonb_build_object('group_id',g))->>'recorded')::boolean is not true then raise exception 'B4 view';end if;
 if (public.cz_b4_discover(c,sc,'view',jsonb_build_object('group_id',g))->>'recorded')::boolean is not false then raise exception 'B4 duplicate';end if;
 begin perform public.cz_b4_discover(c,sc,'view',jsonb_build_object('group_id',hidden));raise exception 'unexpected allow';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 raise notice 'COTIZ_B4_PUBLIC_PROJECTION_DEDUP_PASS';
 n:=public.cz_b5_enqueue(b,g,ev,'meeting',g);
 if public.cz_b5_enqueue(b,g,ev,'meeting',g)<>n then raise exception 'B5 idempotence';end if;
 begin perform public.cz_b5_enqueue(b,g,ev,'vote',g);raise exception 'unexpected allow';exception when others then if sqlerrm<>'idempotency_conflict' then raise;end if;end;
 if jsonb_array_length(public.cz_b5_inbox(b,sb,'list'))<>1 or jsonb_array_length(public.cz_b5_inbox(c,sc,'list'))<>0 then raise exception 'B5 isolation';end if;
 begin perform public.cz_b5_inbox(c,sc,'read',n);raise exception 'unexpected allow';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 stamp:=public.cz_b5_inbox(b,sb,'read',n)->>'read_at';
 if stamp is null or public.cz_b5_inbox(b,sb,'read',n)->>'read_at' is distinct from stamp then raise exception 'B5 read idempotence';end if;
 update public.cz_b1_memberships set active=false where member_id=b and group_id=g;
 if jsonb_array_length(public.cz_b5_inbox(b,sb,'list'))<>0 then raise exception 'B5 stale access';end if;
 raise notice 'COTIZ_B5_INBOX_SCOPE_IDEMPOTENCE_PASS';
 j:=public.cz_b6_quote(a,sa,g,12);
 if j->>'offer'<>'decouverte' or j->>'amount_xaf'<>'0' or j->>'active_members'<>'1' then raise exception 'B6 active count';end if;
 begin perform public.cz_b6_quote(a,sa,g,6);raise exception 'unexpected allow';exception when others then if sqlerrm<>'unsupported_package' then raise;end if;end;
 begin perform public.cz_b6_quote(c,sc,g,1);raise exception 'unexpected allow';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 perform public.cz_b6_referral(a,sa,'create',repeat('a',64));
 begin perform public.cz_b6_referral(a,sa,'attribute',repeat('a',64));raise exception 'unexpected allow';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 if public.cz_b6_referral(c,sc,'attribute',repeat('a',64))->>'reward'<>'not_awarded' then raise exception 'B6 reward';end if;
 perform public.cz_b6_referral(b,sb,'create',repeat('b',64));
 begin perform public.cz_b6_referral(c,sc,'attribute',repeat('b',64));raise exception 'unexpected allow';exception when others then if sqlerrm<>'already_attributed' then raise;end if;end;
 perform public.cz_b6_referral(a,sa,'revoke');
 begin perform public.cz_b6_referral(b,sb,'attribute',repeat('a',64));raise exception 'unexpected allow';exception when others then if sqlerrm<>'forbidden' then raise;end if;end;
 raise notice 'COTIZ_B6_QUOTE_REFERRAL_GUARDS_PASS';
 if exists(select 1 from pg_class x join pg_namespace y on y.oid=x.relnamespace where y.nspname='public' and x.relkind='r' and left(x.relname,6) in ('cz_b4_','cz_b5_','cz_b6_') and (not x.relrowsecurity or has_table_privilege('anon',x.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',x.oid,'SELECT,INSERT,UPDATE,DELETE'))) then raise exception 'new table ACL';end if;
 if exists(select 1 from pg_proc x join pg_namespace y on y.oid=x.pronamespace where y.nspname='public' and left(x.proname,6) in ('cz_b4_','cz_b5_','cz_b6_') and (has_function_privilege('anon',x.oid,'EXECUTE') or has_function_privilege('authenticated',x.oid,'EXECUTE'))) then raise exception 'new RPC ACL';end if;
 raise notice 'COTIZ_B4_B6_ACL_PASS';
end $proof$;
rollback;
