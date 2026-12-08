-- Run inside the candidate transaction. Role login provisioning is a separate approved step.
revoke all on schema bootik from public, anon, authenticated, service_role;
revoke all on all tables in schema bootik from public, anon, authenticated, service_role;
revoke all on all sequences in schema bootik from public, anon, authenticated, service_role;
revoke all on all functions in schema bootik from public, anon, authenticated, service_role;
do $check$
declare r record; client_role text;
begin
 if (select count(*) from pg_roles where rolname in ('bootik_runtime','bootik_security_runtime','bootik_provision_runtime','bootik_payment_runtime','bootik_refund_runtime') and not rolcanlogin and not rolsuper and not rolcreatedb and not rolcreaterole and not rolbypassrls and not rolreplication and not rolinherit)<>5 then raise exception 'BOOTIK_RUNTIME_ROLES_NOT_CLOSED'; end if;
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='bootik' and c.relkind='r')<20 then raise exception 'BOOTIK_SCHEMA_INCOMPLETE'; end if;
 foreach client_role in array array['anon','authenticated','service_role'] loop
  if has_schema_privilege(client_role,'bootik','USAGE') then raise exception 'BOOTIK_SCHEMA_PUBLIC'; end if;
  for r in select c.oid,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='bootik' and c.relkind='r' loop
   if not r.relrowsecurity or not r.relforcerowsecurity or has_table_privilege(client_role,r.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege(client_role,r.oid,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'BOOTIK_TABLE_EXPOSED'; end if;
  end loop;
  if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='bootik' and has_function_privilege(client_role,p.oid,'EXECUTE')) then raise exception 'BOOTIK_FUNCTION_EXPOSED'; end if;
 end loop;
 if not has_function_privilege('bootik_provision_runtime','bootik.bk_family_provision(uuid,uuid,jsonb,text,text)','EXECUTE') or has_function_privilege('bootik_runtime','bootik.bk_family_provision(uuid,uuid,jsonb,text,text)','EXECUTE') or has_function_privilege('bootik_security_runtime','bootik.bk_family_provision(uuid,uuid,jsonb,text,text)','EXECUTE') then raise exception 'BOOTIK_PROVISION_ROLE_SCOPE';end if;
 if has_table_privilege('bootik_provision_runtime','bootik.bk_credentials','SELECT') or has_column_privilege('bootik_provision_runtime','bootik.bk_credentials','verifier_hex','SELECT') then raise exception 'BOOTIK_CREDENTIAL_READ';end if;

 if not has_function_privilege('bootik_runtime','bootik.bk_reserve_activation_attempt(uuid,uuid,uuid,bigint)','EXECUTE') or has_function_privilege('bootik_runtime','bootik.bk_complete_setup(uuid,uuid,uuid,text,bigint,text,text,text)','EXECUTE') or not has_function_privilege('bootik_security_runtime','bootik.bk_complete_setup(uuid,uuid,uuid,text,bigint,text,text,text)','EXECUTE') then raise exception 'BOOTIK_IDENTITY_ROLE_SCOPE';end if;
 if has_any_column_privilege('bootik_runtime','bootik.bk_retired_identifiers','INSERT,UPDATE') or has_any_column_privilege('bootik_provision_runtime','bootik.bk_retired_identifiers','INSERT,UPDATE') or has_column_privilege('bootik_security_runtime','bootik.bk_credentials','verifier_hex','SELECT') then raise exception 'BOOTIK_ALIAS_ROLE_SCOPE';end if;
 if exists(select 1 from bootik.bk_members) or exists(select 1 from bootik.bk_credentials) or exists(select 1 from bootik.bk_family_provision_events) then raise exception 'BOOTIK_UNEXPECTED_CUSTOMERS';end if;
end $check$;
select 'BOOTIK_PRODUCTION_CANDIDATE_ISOLATION_PASS' as proof;
