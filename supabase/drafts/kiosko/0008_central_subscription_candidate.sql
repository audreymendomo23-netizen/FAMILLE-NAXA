-- Local candidate: read central subscription even after expiry, no activation or payment.
begin;
create function kiosko_private.billing_snapshot(p_org uuid,p_app uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if auth.uid() is null or auth.jwt()->'app_metadata'->>'must_change_password'='true' or famille_core.current_app_id() is distinct from p_app
 or not exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id')
 or not exists(select 1 from famille_core.identities i where i.user_id=auth.uid() and i.status='active')
 or not exists(select 1 from famille_core.client_app_access c where c.user_id=auth.uid() and c.app_id=p_app and c.status='granted')
 or not exists(select 1 from famille_core.applications a where a.id=p_app and a.code='kiosko' and a.status='active')
 or not exists(select 1 from famille_core.organization_apps oa join famille_core.organizations o on o.id=oa.organization_id where oa.organization_id=p_org and oa.app_id=p_app and oa.status in ('active','suspended','pending') and o.status in ('active','pending','suspended'))
 or not famille_core.can_manage_billing(p_org,p_app) then raise exception 'scope_denied' using errcode='42501';end if;
 return (select jsonb_build_object('org_id',p_org,'app_id',p_app,'source','famille_core','subscriptions',
 coalesce(jsonb_agg(jsonb_build_object('id',s.id,'status',s.status,'plan_code',p.code,'billing_period',p.billing_period,'amount_xaf',p.amount_fcfa::text,'starts_at',s.starts_at,'ends_at',s.ends_at,'grace_until',s.grace_until) order by s.created_at desc),'[]'::jsonb),
 'workspace_allowed',famille_core.subscription_allows_workspace(p_org,p_app))
 from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id where s.organization_id=p_org and s.app_id=p_app);
end;
$body$;
revoke all on function kiosko_private.billing_snapshot(uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.billing_snapshot(uuid,uuid) to authenticated;
commit;
