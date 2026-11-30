-- Fail closed before domain tests; no hosted database, no provider traffic.
do $preflight$
declare t record; f record; table_count integer; function_count integer; trigger_count integer;
begin
 select count(*) into table_count from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and left(c.relname,6)='ly_n6_';
 select count(*) into function_count from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_';
 select count(*) into trigger_count from pg_trigger trg join pg_proc p on p.oid=trg.tgfoid join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' and not trg.tgisinternal;
 if table_count<>22 or function_count<>42 or trigger_count<>37 then raise exception 'N6 inventory mismatch tables %, functions %, triggers %',table_count,function_count,trigger_count;end if;
 for t in select c.oid,c.relname,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and left(c.relname,6)='ly_n6_' loop
  if not t.relrowsecurity or not t.relforcerowsecurity or has_table_privilege('anon',t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or not has_table_privilege('service_role',t.oid,'SELECT') then raise exception 'N6 table boundary %',t.relname;end if;
 end loop;
 for f in select p.oid,p.proname,p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and left(p.proname,6)='ly_n6_' loop
  if f.prosecdef or has_function_privilege('anon',f.oid,'EXECUTE') or has_function_privilege('authenticated',f.oid,'EXECUTE') or not has_function_privilege('service_role',f.oid,'EXECUTE') then raise exception 'N6 RPC boundary %',f.proname;end if;
 end loop;
 raise notice 'LOYABLE_N6_SCHEMA_PREFLIGHT_PASS tables=% functions=% triggers=%',table_count,function_count,trigger_count;
end $preflight$;
