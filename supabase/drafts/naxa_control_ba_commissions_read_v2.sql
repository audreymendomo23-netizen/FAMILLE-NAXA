-- Candidate read model only. No financial mutation or payout endpoint.
begin;
create function naxa_control_private.ba_commissions(p_app uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); u uuid:=auth.uid();
begin
 if u is null or r is null or r not in ('administrator','finance','brand_ambassador') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_app is not null and not exists(select 1 from famille_core.applications a where a.id=p_app and a.status='active' and (r='administrator' or (r='finance' and naxa_control_private.scoped_active_app(a.id)) or (r='brand_ambassador' and exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=u and g.app_id=a.id and g.revoked_at is null)))) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.recorded_at desc,x.intent_id) from (
 select l.intent_id,a.display_name as product,q.tier,q.base_fcfa::text as base_fcfa,q.discount_fcfa::text as discount_fcfa,l.received_fcfa::text as received_fcfa,l.commission_fcfa::text as commission_fcfa,l.recorded_at,
 case when r in ('administrator','finance') then l.ambassador_id else null end as ambassador_id,
 'recorded_not_payout_verified'::text as status
 from naxa_control_private.ba_commission_ledger l
 join naxa_control_private.ba_renewal_quotes q on q.intent_id=l.intent_id and q.app_id=l.app_id and q.ambassador_id=l.ambassador_id
 join famille_core.applications a on a.id=l.app_id and a.status='active'
 where (p_app is null or a.id=p_app)
 and (r='administrator' or (r='finance' and naxa_control_private.scoped_active_app(a.id)) or (r='brand_ambassador' and exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=u and g.app_id=a.id and g.revoked_at is null)))
 and (r<>'brand_ambassador' or l.ambassador_id=u)
 order by l.recorded_at desc,l.intent_id limit 200)x),'[]'::jsonb);
end $$;
create function public.naxa_control_ba_commissions(p_app uuid default null) returns jsonb
language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.ba_commissions(p_app)$$;
revoke all on function naxa_control_private.ba_commissions(uuid),public.naxa_control_ba_commissions(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.ba_commissions(uuid),public.naxa_control_ba_commissions(uuid) to authenticated;
commit;
