-- LOYABLE CAP-36: read-only hosted readiness gate. No credentials, no calls to Gemini.
-- Existence and grants are necessary, not sufficient; validate RLS, session and full CI separately.
with required(name) as (values ('ly_n6_account'), ('ly_n6_owner_tools'), ('ly_n6_ai_context'), ('ly_n6_ai_reserve')),
checks as (
 select r.name, count(p.oid) as overloads,
 coalesce(bool_and(has_function_privilege('service_role',p.oid,'EXECUTE')) filter (where p.oid is not null),false) as service_role_can_execute,
 coalesce(bool_or(has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE')) filter (where p.oid is not null),false) as exposed_to_client_roles
 from required r left join (pg_proc p join pg_namespace n on n.oid=p.pronamespace and n.nspname='public') on p.proname=r.name
 group by r.name
)
select name, overloads, service_role_can_execute, exposed_to_client_roles,
 case when overloads=1 and service_role_can_execute and not exposed_to_client_roles then 'READY_CATALOG_ONLY' else 'BLOCKED' end as verdict
from checks order by name;
