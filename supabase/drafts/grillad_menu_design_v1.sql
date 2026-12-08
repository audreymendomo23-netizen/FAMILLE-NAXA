-- Candidate, isolated qualification only. No automatic hosted migration.
begin;
create table grillad_private.menu_design(
 org uuid not null,site uuid not null,revision bigint not null default 0,
 draft jsonb not null,published jsonb,published_revision bigint,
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
  if jsonb_typeof(p->k)='null' then continue;end if;
  v:=p->>k;
  if jsonb_typeof(p->k)<>'string' or length(v)>340000 or v !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2} then raise exception 'MENU_IMAGE_INVALID' using errcode='22023';end if;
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
commit;
