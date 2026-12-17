-- B5-01: read-only preflight of the SQL contracts used by the candidate Edge functions.
-- Run against the intended target before promotion. A clean result does not prove runtime parity.
begin read only;
with checks(kind, target, ok) as (
  select 'rpc-service-only', sig,
    coalesce(has_function_privilege('service_role', to_regprocedure(sig), 'EXECUTE')
      and not has_function_privilege('authenticated', to_regprocedure(sig), 'EXECUTE')
      and not has_function_privilege('anon', to_regprocedure(sig), 'EXECUTE'), false)
  from (values
    ('public.ns_suspend_staff_b1(uuid,text,uuid)'),
    ('public.ns_consume_notification_dispatch_ticket(text)'),
    ('public.ns_pending_push_targets(uuid,uuid)'),
    ('public.ns_register_bound_push_token(uuid,uuid,uuid,text,text,text,text,text,text)')
  ) expected(sig)
  union all
  select 'rpc-authenticated', sig,
    coalesce(has_function_privilege('authenticated', to_regprocedure(sig), 'EXECUTE')
      and not has_function_privilege('anon', to_regprocedure(sig), 'EXECUTE'), false)
  from (values ('public.ns_can_manage_site(uuid,uuid)')) expected(sig)
  union all
  select 'table-rls-no-anonymous-reads', name,
    coalesce((select relrowsecurity from pg_class where oid = to_regclass(name))
      and not has_table_privilege('anon', to_regclass(name), 'SELECT'), false)
  from (values ('public.ns_inventory_items'), ('public.ns_push_tokens'),
    ('public.ns_referral_codes'), ('public.ns_referrals'), ('public.ns_workstations')) expected(name)
)
select kind, target, ok from checks order by ok, kind, target;
rollback;
