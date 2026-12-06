-- Add the three missing portfolio entries without enabling commercial or authentication access.
-- This is registry-only: no app role, membership, entitlement, KYC policy, plan or operator grant is created.
do $$
declare existing text[];
begin
 select array_agg(code order by code) into existing from famille_core.applications;
 if existing is distinct from array['bootik','campus237','cotiz','grillad','kiosko','loyable','naxa_hotel','naxa_security','naxa_services','zipple']::text[] then
  raise exception 'Unexpected central application registry; reconcile before migration';
 end if;
 if not exists(select 1 from pg_constraint where conrelid='famille_core.applications'::regclass and conname='applications_code_check' and contype='c') then raise exception 'Registry constraint missing'; end if;
end $$;
alter table famille_core.applications drop constraint applications_code_check;
alter table famille_core.applications add constraint applications_code_check check(code in ('kiosko','bootik','zipple','naxa_services','cotiz','loyable','naxa_hotel','campus237','naxa_security','grillad','naxa','jobly','widemeet'));
insert into famille_core.applications(code,display_name,status) values ('naxa','NAXA+','planned'),('jobly','JOBLY','planned'),('widemeet','WIDEMEET','planned');
do $$
begin
 if (select count(*) from famille_core.applications)<>13 or (select count(*) from famille_core.applications where code in ('naxa','jobly','widemeet') and status='planned')<>3 then raise exception 'Registry verification failed';end if;
 if exists(select 1 from famille_core.client_app_access x join famille_core.applications a on a.id=x.app_id where a.code in ('naxa','jobly','widemeet')) or exists(select 1 from famille_core.memberships x join famille_core.applications a on a.id=x.app_id where a.code in ('naxa','jobly','widemeet')) or exists(select 1 from naxa_control_private.operator_app_scopes x join famille_core.applications a on a.id=x.app_id where a.code in ('naxa','jobly','widemeet')) then raise exception 'Unexpected access created';end if;
end $$;
