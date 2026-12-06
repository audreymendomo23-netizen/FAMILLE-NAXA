-- My NAXA only. Read-only inventory, no migration and no personal data.
-- Run before planning an exact qualified hosted release; missing markers are blockers.
begin read only;
select count(*) as private_tables,count(*) filter(where c.relrowsecurity) as rls_tables
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='naxa_control_private' and c.relkind='r';
with expected(name,marker) as (values
 ('operator_role','scoped_staff_password_session'),
 ('password_status','scoped_staff_password_session'),
 ('staff_bind','staff_scoped_provisionable'),
 ('password_pending_identity','staff_scoped_provisionable'),
 ('scoped_active_app','operator_territories'),
 ('chat_agent','scoped_active_app'),
 ('billing_reconciliation','scoped_active_app'),
 ('ba_commissions','scoped_active_app'),
 ('staff_scoped_provisionable','region_code'),
 ('scoped_staff_password_session','mfa_amr_claims'),
 ('scoped_staff_grant_snapshot','eligible'),
 ('scoped_staff_grant_change','pg_advisory_xact_lock'))
select e.name,p.oid is not null as present,
 coalesce(position(e.marker in pg_get_functiondef(p.oid))>0,false) as candidate_marker,
 md5(pg_get_functiondef(p.oid)) as definition_hash,
 case when p.oid is not null then has_function_privilege('anon',p.oid,'EXECUTE') end as anon_execute
from expected e left join pg_namespace n on n.nspname='naxa_control_private'
left join pg_proc p on p.pronamespace=n.oid and p.proname=e.name order by e.name;
select to_regclass('naxa_control_private.scoped_staff_password_grants') is not null as v9_grants_table;
-- Presence/marker checks do not prove correct behavior or exact migration equivalence.
-- Never execute candidate drafts blindly on an existing production schema.
rollback;
