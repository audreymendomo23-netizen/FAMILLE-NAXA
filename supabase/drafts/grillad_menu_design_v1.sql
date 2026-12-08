-- Candidate, isolated qualification only. No automatic hosted migration.
begin;
create table grillad_private.menu_design(
 org uuid not null,site uuid not null,revision bigint not null default 0,
 draft jsonb not null,published jsonb,published_revision bigint,public_slug uuid unique,
 updated_at timestamptz not null default now(),
 primary key(org,site),foreign key(org,site) references grillad_private.enabled_sites(org,site),
 check(revision>=1),check(published_revision is null or published_revision<=revision)
);
alter table grillad_private.menu_design enable row level security;
revoke all on grillad_private.menu_design from public,anon,authenticated;
create function grillad_private.menu_design_validate(p jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog as $$
declare k text;v text;
begin
 if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>690000 or
  not(p ?& array['title','accent','photos','logo','cover']) or
  exists(select 1 from jsonb_object_keys(p) as keys(key) where key not in ('title','accent','photos','logo','cover'))
  or jsonb_typeof(p->'title')<>'string' or length(btrim(p->>'title')) not between 1 and 80
  or jsonb_typeof(p->'accent')<>'string' or p->>'accent' !~ '^#[0-9A-Fa-f]{6}$'
  or jsonb_typeof(p->'photos')<>'boolean' then raise exception 'MENU_INVALID' using errcode='22023';end if;
 foreach k in array array['logo','cover'] loop
  if jsonb_typeof(p->k)<>'string' or length(v)>340000 or v !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$' or mod(length(split_part(v,',',2)),4)<>0 then raise exception 'MENU_IMAGE_INVALID' using errcode='22023';end if;
 end loop;
 return p;
end $$;
create function grillad_private.menu_design_read(p_org uuid,p_site uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare m grillad_private.menu_design%rowtype;
begin
 if grillad_private.scope(p_org,p_site) not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into m from grillad_private.menu_design where org=p_org and site=p_site;
 return jsonb_build_object('revision',coalesce(m.revision,0),'draft',m.draft,'published_revision',m.published_revision,'public_slug',m.public_slug);
end $$;
create function grillad_private.menu_design_write(p_org uuid,p_site uuid,p_revision bigint,p_design jsonb,p_publish boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare m grillad_private.menu_design%rowtype;v jsonb;
begin
 if grillad_private.scope(p_org,p_site)<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is null or p_revision<0 or p_publish is null then raise exception 'MENU_REVISION' using errcode='22023';end if;
 v:=grillad_private.menu_design_validate(p_design);
 perform pg_advisory_xact_lock(hashtextextended('grillad-menu:'||p_org::text||':'||p_site::text,0));
 select * into m from grillad_private.menu_design where org=p_org and site=p_site for update;
 if coalesce(m.revision,0)<>p_revision then raise exception 'MENU_REVISION_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.menu_design(org,site,revision,draft,published,published_revision)
 values(p_org,p_site,p_revision+1,v,case when p_publish then v else null end,case when p_publish then p_revision+1 else null end)
 on conflict(org,site) do update set revision=excluded.revision,draft=excluded.draft,
 published=case when p_publish then excluded.published else menu_design.published end,
 published_revision=case when p_publish then excluded.published_revision else menu_design.published_revision end,updated_at=now();
 return grillad_private.menu_design_read(p_org,p_site);
end $$;
create function grillad_private.menu_design_public(p_hash text) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;m grillad_private.menu_design%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 select * into m from grillad_private.menu_design where org=l.org and site=l.site;
 return jsonb_build_object('revision',m.published_revision,'design',m.published);
end $$;
create function public.grillad_menu_design_read(p_org uuid,p_site uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select grillad_private.menu_design_read(p_org,p_site)$$;
create function public.grillad_menu_design_write(p_org uuid,p_site uuid,p_revision bigint,p_design jsonb,p_publish boolean) returns jsonb language sql security invoker set search_path=pg_catalog as $$select grillad_private.menu_design_write(p_org,p_site,p_revision,p_design,p_publish)$$;
create function public.grillad_menu_design_public(p_hash text) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select grillad_private.menu_design_public(p_hash)$$;
revoke all on function grillad_private.menu_design_validate(jsonb),grillad_private.menu_design_read(uuid,uuid),grillad_private.menu_design_write(uuid,uuid,bigint,jsonb,boolean),grillad_private.menu_design_public(text),public.grillad_menu_design_read(uuid,uuid),public.grillad_menu_design_write(uuid,uuid,bigint,jsonb,boolean),public.grillad_menu_design_public(text) from public,anon,authenticated;
grant execute on function grillad_private.menu_design_read(uuid,uuid),grillad_private.menu_design_write(uuid,uuid,bigint,jsonb,boolean),public.grillad_menu_design_read(uuid,uuid),public.grillad_menu_design_write(uuid,uuid,bigint,jsonb,boolean) to authenticated;
grant execute on function grillad_private.menu_design_public(text),public.grillad_menu_design_public(text) to service_role;
commit;
 or mod(length(split_part(v,',',2)),4)<>0 then raise exception 'MENU_IMAGE_INVALID' using errcode='22023';end if;
 end loop;
 return p;
end $$;
create function grillad_private.menu_design_read(p_org uuid,p_site uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare m grillad_private.menu_design%rowtype;
begin
 if grillad_private.scope(p_org,p_site) not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into m from grillad_private.menu_design where org=p_org and site=p_site;
 return jsonb_build_object('revision',coalesce(m.revision,0),'draft',m.draft,'published_revision',m.published_revision);
end $$;
create function grillad_private.menu_design_write(p_org uuid,p_site uuid,p_revision bigint,p_design jsonb,p_publish boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare m grillad_private.menu_design%rowtype;v jsonb;
begin
 if grillad_private.scope(p_org,p_site)<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is null or p_revision<0 or p_publish is null then raise exception 'MENU_REVISION' using errcode='22023';end if;
 v:=grillad_private.menu_design_validate(p_design);
 perform pg_advisory_xact_lock(hashtextextended('grillad-menu:'||p_org::text||':'||p_site::text,0));
 select * into m from grillad_private.menu_design where org=p_org and site=p_site for update;
 if coalesce(m.revision,0)<>p_revision then raise exception 'MENU_REVISION_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.menu_design(org,site,revision,draft,published,published_revision)
 values(p_org,p_site,p_revision+1,v,case when p_publish then v else null end,case when p_publish then p_revision+1 else null end)
 on conflict(org,site) do update set revision=excluded.revision,draft=excluded.draft,
 published=case when p_publish then excluded.published else menu_design.published end,
 published_revision=case when p_publish then excluded.published_revision else menu_design.published_revision end,updated_at=now();
 return grillad_private.menu_design_read(p_org,p_site);
end $$;
create function grillad_private.menu_design_public(p_hash text) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;m grillad_private.menu_design%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 select * into m from grillad_private.menu_design where org=l.org and site=l.site;
 return jsonb_build_object('revision',m.published_revision,'design',m.published);
end $$;
create function public.grillad_menu_design_read(p_org uuid,p_site uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select grillad_private.menu_design_read(p_org,p_site)$$;
create function public.grillad_menu_design_write(p_org uuid,p_site uuid,p_revision bigint,p_design jsonb,p_publish boolean) returns jsonb language sql security invoker set search_path=pg_catalog as $$select grillad_private.menu_design_write(p_org,p_site,p_revision,p_design,p_publish)$$;
create function public.grillad_menu_design_public(p_hash text) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select grillad_private.menu_design_public(p_hash)$$;
revoke all on function grillad_private.menu_design_validate(jsonb),grillad_private.menu_design_read(uuid,uuid),grillad_private.menu_design_write(uuid,uuid,bigint,jsonb,boolean),grillad_private.menu_design_public(text),public.grillad_menu_design_read(uuid,uuid),public.grillad_menu_design_write(uuid,uuid,bigint,jsonb,boolean),public.grillad_menu_design_public(text) from public,anon,authenticated;
grant execute on function grillad_private.menu_design_read(uuid,uuid),grillad_private.menu_design_write(uuid,uuid,bigint,jsonb,boolean),public.grillad_menu_design_read(uuid,uuid),public.grillad_menu_design_write(uuid,uuid,bigint,jsonb,boolean) to authenticated;
grant execute on function grillad_private.menu_design_public(text),public.grillad_menu_design_public(text) to service_role;
-- Autonomous public menu is deliberately read-only; no partner/order/payment credentials.
create function grillad_private.menu_public_toggle(p_org uuid,p_site uuid,p_enabled boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $
begin
 if grillad_private.scope(p_org,p_site)<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_enabled is null then raise exception 'MENU_INVALID' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-menu:'||p_org::text||':'||p_site::text,0));
 update grillad_private.menu_design set public_slug=case when p_enabled then coalesce(public_slug,gen_random_uuid()) else null end,updated_at=now()
 where org=p_org and site=p_site and published is not null;
 if not found then raise exception 'MENU_NOT_PUBLISHED' using errcode='22023';end if;
 return grillad_private.menu_design_read(p_org,p_site);
end $;
create function grillad_private.menu_public_read(p_slug uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $
declare m grillad_private.menu_design%rowtype;site_name text;items jsonb;
begin
 select d.* into m from grillad_private.menu_design d
 join grillad_private.enabled_sites e on e.org=d.org and e.site=d.site and e.enabled
 join famille_core.locations l on l.id=d.site and l.organization_id=d.org and l.status='active'
 join famille_core.organizations o on o.id=d.org and o.status='active'
 join famille_core.applications a on a.code='grillad' and a.status='active'
 join famille_core.organization_apps oa on oa.organization_id=d.org and oa.app_id=a.id and oa.status='active'
 where d.public_slug=p_slug and d.published is not null and (select count(*) from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id where s.organization_id=d.org and s.app_id=a.id and p.status='active' and ((s.status='active' and (s.starts_at is null or s.starts_at<=now()) and (s.ends_at is null or s.ends_at>=now())) or (s.status='past_due' and s.grace_until>=now())) and ((p.code='grillad_access_month' and p.amount_fcfa=2000 and p.billing_period='monthly' and (select count(*) from grillad_private.enabled_sites es where es.org=d.org and es.enabled)=1) or (p.code='grillad_access_year' and p.amount_fcfa=24000 and p.billing_period='yearly' and (select count(*) from grillad_private.enabled_sites es where es.org=d.org and es.enabled)=1) or (p.code='grillad_premium_month' and p.amount_fcfa=6000 and p.billing_period='monthly') or (p.code='grillad_premium_year' and p.amount_fcfa=60000 and p.billing_period='yearly')))=1;
 if not found then raise exception 'MENU_UNAVAILABLE' using errcode='42501';end if;
 select name into site_name from famille_core.locations where id=m.site and organization_id=m.org;
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'family',i.family,'price',i.price,'available',i.prepared-i.sold-i.connect_reserved>0) order by i.family,i.name),'[]'::jsonb)
 into items from grillad_private.items i where i.org=m.org and i.site=m.site and i.active;
 return jsonb_build_object('site_name',site_name,'revision',m.published_revision,'design',m.published,'items',items);
end $;
create function public.grillad_menu_public_toggle(p_org uuid,p_site uuid,p_enabled boolean) returns jsonb language sql security invoker set search_path=pg_catalog as $$select grillad_private.menu_public_toggle(p_org,p_site,p_enabled)$$;
create function public.grillad_menu_public_read(p_slug uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select grillad_private.menu_public_read(p_slug)$$;
revoke all on function grillad_private.menu_public_toggle(uuid,uuid,boolean),grillad_private.menu_public_read(uuid),public.grillad_menu_public_toggle(uuid,uuid,boolean),public.grillad_menu_public_read(uuid) from public,anon,authenticated;
grant execute on function grillad_private.menu_public_toggle(uuid,uuid,boolean),public.grillad_menu_public_toggle(uuid,uuid,boolean) to authenticated;
grant execute on function grillad_private.menu_public_read(uuid),public.grillad_menu_public_read(uuid) to service_role;
commit;
