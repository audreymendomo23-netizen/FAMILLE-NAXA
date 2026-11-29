-- All LOYABLE private tables and RPCs in the isolated B1-B4 candidate.
-- Tests effective PostgreSQL grants (including inherited PUBLIC privileges), not source strings.
do $matrix$
declare t record; f record; r text; p text; checks integer:=0; failures text[]:='{}';
begin
 for t in select c.oid,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'ly\\_%' escape '\\' and c.relkind in ('r','p') loop
  checks:=checks+1; if not t.relrowsecurity then failures:=array_append(failures,t.relname||': RLS disabled');end if;
  foreach r in array array['anon','authenticated'] loop
   foreach p in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
    checks:=checks+1; if has_table_privilege(r,t.oid,p) then failures:=array_append(failures,t.relname||':'||r||':'||p);end if;
   end loop;
  end loop;
 end loop;
 for f in select p.oid,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'ly\\_%' escape '\\' loop
  foreach r in array array['anon','authenticated'] loop
   checks:=checks+1;if has_function_privilege(r,f.oid,'EXECUTE') then failures:=array_append(failures,f.proname||':'||r||':EXECUTE');end if;
  end loop;
 end loop;
 if checks<100 then raise exception 'B1-B4 ACL inventory unexpectedly small: %',checks;end if;
 raise notice 'LOYABLE_B1_B4_ACL_MATRIX checks=% failures=%',checks,cardinality(failures);
 if cardinality(failures)>0 then raise exception 'ACL violations: %',array_to_string(failures,', ');end if;
end $matrix$;
