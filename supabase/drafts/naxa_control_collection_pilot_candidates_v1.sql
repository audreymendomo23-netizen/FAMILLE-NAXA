-- Authorized administrator selection of existing native client accounts.
begin;
set local lock_timeout='2s';
set local statement_timeout='30s';
create function naxa_control_private.collection_admin_pilot_candidates(p_product text) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 perform naxa_control_private.collection_admin_receiver();
 if p_product is null or p_product not in ('loyable','bootik','naxa-services','grillad','zipple') then raise exception 'PILOT_PRODUCT_INVALID' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.organization_name,x.account_name,x.actor_id) from (
 select c.actor_id,c.org_id,c.organization_name,c.account_name,p.expires_at,p.revoked_at
 from (
 select a.auth_user_id actor_id,a.org_id,o.name organization_name,a.display_name account_name
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where p_product='loyable' and o.active and a.role_code in ('owner','landlord')
 union all
 select m.user_id,m.organization_id,o.display_name,u.email::text from bootik.bk_members m join famille_core.applications a on a.id=m.app_id and a.code='bootik' join bootik.bk_organizations o on o.organization_id=m.organization_id and o.app_id=m.app_id join auth.users u on u.id=m.user_id where p_product='bootik'
 union all
 select m.auth_user_id,m.org_id,o.name,m.login_id from public.zp_members m join public.zp_organizations o on o.id=m.org_id where p_product='zipple' and o.active
 union all
 select a.auth_user_id,m.org_id,o.display_name,m.display_name from public.ns_accounts a join public.ns_members m on m.account_id=a.id join public.ns_organizations o on o.id=m.org_id where p_product='naxa-services' and o.status='active'
 union all
 select m.user_id,m.organization_id,o.legal_name,u.email::text from famille_core.memberships m join famille_core.applications a on a.id=m.app_id and a.code='grillad' join famille_core.organizations o on o.id=m.organization_id join auth.users u on u.id=m.user_id where p_product='grillad' and o.status='active' and o.deleted_at is null
 ) c left join naxa_control_private.collection_pilot_accounts p on p.product=p_product and p.actor_id=c.actor_id and p.org_id=c.org_id
 where c.actor_id is not null and naxa_control_private.collection_pilot_native_member(p_product,c.actor_id,c.org_id)
 order by c.organization_name,c.account_name,c.actor_id limit 100
 ) x),'[]'::jsonb);
end $$;
create function public.naxa_control_collection_pilot_candidates(p_product text) returns jsonb
language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_pilot_candidates(p_product)$$;
revoke all on function naxa_control_private.collection_admin_pilot_candidates(text),public.naxa_control_collection_pilot_candidates(text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.collection_admin_pilot_candidates(text),public.naxa_control_collection_pilot_candidates(text) to authenticated;
commit;
