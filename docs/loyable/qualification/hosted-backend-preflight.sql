-- Hosted LOYABLE read-only inventory. Does not access other apps' business records.
with ly_tables as (
 select c.oid,c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and left(c.relname,3)='ly_' and c.relkind in ('r','p')
), ly_functions as (
 select f.oid,f.proname from pg_proc f join pg_namespace n on n.oid=f.pronamespace
 where n.nspname='public' and left(f.proname,3)='ly_'
), metrics as (
 select (select count(*) from ly_tables) tables,
 (select count(*) from ly_functions) functions,
 (select count(*) from pg_trigger t join ly_tables c on c.oid=t.tgrelid where not t.tgisinternal) triggers,
 (select count(*) from ly_tables where not relrowsecurity) missing_rls,
 (select count(*) from ly_tables where has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) exposed_tables,
 (select count(*) from ly_functions where has_function_privilege('anon',oid,'EXECUTE') or has_function_privilege('authenticated',oid,'EXECUTE')) exposed_functions,
 (select count(*) from storage.buckets where not public and ((id='loyable-private-staging' and file_size_limit=2097152) or (id='loyable-recordings' and file_size_limit=33554432))) private_buckets,
 (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and permissive='RESTRICTIVE' and policyname in ('ly_private_staging_no_direct','ly_recordings_no_direct')) bucket_guards,
 (select count(*) from public.ly_auth_operators where active) active_operators,
 (select count(*) from public.ly_auth_legal_documents where approved and version='2026-11-v1' and locale in ('fr','en','ff-CM','ar')) approved_legal_documents
)
select *,tables=137 and functions=115 and triggers=44 and missing_rls=0 and exposed_tables=0 and exposed_functions=0 and private_buckets=2 and bucket_guards=2 as baseline_pass,
 active_operators>0 and approved_legal_documents=8 as initialization_ready from metrics;
