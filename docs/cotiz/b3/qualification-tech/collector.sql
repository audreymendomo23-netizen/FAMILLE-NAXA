-- Standalone collector database, with no identity tables or auth sessions.
begin;
do $$ declare t record;begin
 for t in select c.oid,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='cotiz_b3_anonymous' and c.relkind='r' loop
 if not t.relrowsecurity or has_table_privilege('anon',t.oid,'SELECT') or has_table_privilege('authenticated',t.oid,'SELECT') then raise exception 'anonymous RLS %',t.relname;end if;end loop;
 if exists(select 1 from information_schema.columns where table_schema='cotiz_b3_anonymous' and column_name in ('member_id','session_id','ip','device_id','created_at','actor')) then raise exception 'identity correlation field';end if;
end $$;
insert into cotiz_b3_anonymous.manifests values('00000000-0000-4000-8000-000000000501',1,'fixture','fixture-key',1,2,2,now()-interval '1 hour',now()+interval '1 hour',repeat('a',64));
set local role service_role;
do $$ declare e uuid:='00000000-0000-4000-8000-000000000501'; r uuid;r2 uuid;refused boolean:=false;cipher bytea:=decode(repeat('ab',384),'hex');begin
 r:=public.cz_b3_anonymous_insert(e,1,'fixture',repeat('b',64),cipher);r2:=public.cz_b3_anonymous_insert(e,1,'fixture',repeat('b',64),cipher);if r<>r2 then raise exception 'replay';end if;
 begin perform public.cz_b3_anonymous_insert(e,1,'fixture',repeat('b',64),decode(repeat('cd',384),'hex'));exception when others then refused:=true;end;if not refused then raise exception 'changed replay';end if;
 refused:=false;begin perform public.cz_b3_anonymous_tally_input(e,1);exception when others then refused:=true;end;if not refused then raise exception 'early tally';end if;
 raise notice 'B3_COLLECTOR_PASS isolated fields replay early tally';
end $$;
rollback;
