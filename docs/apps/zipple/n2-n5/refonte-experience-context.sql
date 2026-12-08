-- Candidate read-only role/context evidence independent of order snapshot and payment state.
begin;
create function public.zp_experience_context(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;mode public.zp_site_modes;roles jsonb;plan text;
begin
 m:=public.zp_actor(p_access,p_site);
 select * into mode from public.zp_site_modes where site_id=p_site and org_id=m.org_id;
 plan:=public.zp_operational_plan(m.org_id);
 select coalesce(jsonb_agg(g.role order by g.role),'[]'::jsonb) into roles from public.zp_operational_grants g where g.member_id=m.id and g.org_id=m.org_id and g.site_id=p_site;
 return jsonb_build_object('space',mode.space,'bar_enabled',coalesce(mode.bar_enabled,false),'delivery_enabled',coalesce(mode.delivery_enabled,false),
 'configured',mode.site_id is not null,'business_access',plan is not null and (plan<>'ACCESS' or m.role_code='promoteur'),
 'role',m.role_code,'operation_roles',roles);
end $f$;
revoke all on function public.zp_experience_context(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_experience_context(text,uuid) to service_role;
commit;
