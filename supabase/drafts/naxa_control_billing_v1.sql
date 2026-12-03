-- B4/B6 diagnostic only, against shared proposed schema. No payment or subscription mutations.
begin;
create function naxa_control_private.billing_reconciliation(p_app uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or r not in ('administrator','finance') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_app is not null and not exists(select 1 from famille_core.applications a where a.id=p_app and a.status='active' and (r='administrator' or exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=auth.uid() and g.app_id=a.id and g.revoked_at is null))) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.intent_id) from (
 select i.id as intent_id,s.id as subscription_id,a.id as app_id,a.display_name as product,i.expected_amount_fcfa,i.status as intent_status,s.status as subscription_status,s.ends_at,i.created_at,m.confirmed_count,
 case when i.status in ('cancelled','rejected') then 'closed_intent'
 when m.confirmed_count>1 then 'ambiguous_payment'
 when m.confirmed_count=0 then 'payment_unconfirmed'
 when m.valid_count<>1 then 'payment_mismatch'
 when i.status<>'matched' then 'reconciliation_pending'
 else 'canonical_activation_unverified' end as reconciliation_status
 from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id
 join famille_core.applications a on a.id=s.app_id and a.status='active'
 join lateral (
 select count(*) filter(where p.status='confirmed') as confirmed_count,
 count(*) filter(where p.status='confirmed' and p.amount_fcfa=i.expected_amount_fcfa and p.verified_at is not null and p.verified_by is not null and p.occurred_at is not null and p.occurred_at<=p.verified_at and p.verified_at<=now()) as valid_count
 from famille_core.payment_matches p where p.payment_intent_id=i.id
 )m on true
 where (p_app is null or a.id=p_app) and (r='administrator' or exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=auth.uid() and g.app_id=a.id and g.revoked_at is null))
 order by i.created_at desc,i.id limit 200)x),'[]'::jsonb);
end $$;
create function public.naxa_control_billing_reconciliation(p_app uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.billing_reconciliation(p_app)$$;
revoke all on function naxa_control_private.billing_reconciliation(uuid),public.naxa_control_billing_reconciliation(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.billing_reconciliation(uuid),public.naxa_control_billing_reconciliation(uuid) to authenticated;
commit;
