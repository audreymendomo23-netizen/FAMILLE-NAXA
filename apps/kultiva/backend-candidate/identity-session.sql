-- Candidate session endpoints. No password creation, real identity provider or production migration.
begin;
create function agricolte_candidate.site_session(p_site uuid,p_org uuid,p_actor uuid)
returns jsonb language plpgsql set search_path=pg_catalog as $f$
declare r agricolte_candidate.site_roles%rowtype;
begin
 select sr.* into r from agricolte_candidate.site_roles sr join agricolte_candidate.memberships m on m.organization_id=sr.organization_id and m.user_id=sr.user_id
 where sr.site_id=p_site and sr.organization_id=p_org and sr.user_id=p_actor and sr.active and m.active;
 if not found then raise exception 'denied' using errcode='42501';end if;
 return jsonb_build_object('siteId',p_site,'organizationId',p_org,'actorId',p_actor,'role',r.role,'roleVersion',r.version,'active',true);
end $f$;
create function agricolte_candidate.site_role_directory(p_site uuid,p_org uuid,p_actor uuid)
returns jsonb language plpgsql set search_path=pg_catalog as $f$
begin
 if not agricolte_candidate.canonical_admin(p_site,p_org,p_actor) then raise exception 'denied' using errcode='42501';end if;
 return jsonb_build_object('siteId',p_site,'organizationId',p_org,'members',coalesce((select jsonb_agg(jsonb_build_object('actorId',m.user_id,'role',r.role,'active',coalesce(r.active,false),'version',coalesce(r.version,0)) order by m.user_id) from agricolte_candidate.memberships m left join agricolte_candidate.site_roles r on r.site_id=p_site and r.organization_id=m.organization_id and r.user_id=m.user_id where m.organization_id=p_org and m.active),'[]'::jsonb));
end $f$;
create function agricolte_candidate.site_role_change(p_site uuid,p_org uuid,p_actor uuid,p_target uuid,p_role text,p_active boolean,p_expected integer)
returns jsonb language plpgsql set search_path=pg_catalog as $f$
declare v integer;
begin
 perform 1 from agricolte_candidate.sites where id=p_site and organization_id=p_org for update;
 if not found or not agricolte_candidate.canonical_admin(p_site,p_org,p_actor) then raise exception 'denied' using errcode='42501';end if;
 perform set_config('request.jwt.claim.sub',p_actor::text,true);
 v=agricolte_candidate.assign_site_role(p_site,p_target,p_role,p_active,p_expected);
 return jsonb_build_object('siteId',p_site,'organizationId',p_org,'actorId',p_target,'role',p_role,'active',p_active,'version',v);
end $f$;
revoke all on function agricolte_candidate.site_session(uuid,uuid,uuid),agricolte_candidate.site_role_directory(uuid,uuid,uuid),agricolte_candidate.site_role_change(uuid,uuid,uuid,uuid,text,boolean,integer) from public,anon,authenticated;
commit;
