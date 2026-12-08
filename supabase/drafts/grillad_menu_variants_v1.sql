-- Candidate: each composition is a real SKU with its own stock and price.
begin;
create table grillad_private.menu_variants(
 item uuid primary key,org uuid not null,site uuid not null,revision bigint not null check(revision>=1),
 attributes jsonb not null,foreign key(item,org,site) references grillad_private.items(id,org,site)
);
alter table grillad_private.menu_variants enable row level security;
revoke all on grillad_private.menu_variants from public,anon,authenticated;
create function grillad_private.variant_read(p_org uuid,p_site uuid,p_item uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare v grillad_private.menu_variants%rowtype;
begin
 if grillad_private.scope(p_org,p_site) not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if not exists(select 1 from grillad_private.items where id=p_item and org=p_org and site=p_site and active) then raise exception 'GRILLAD_SCOPE' using errcode='42501';end if;
 select * into v from grillad_private.menu_variants where item=p_item and org=p_org and site=p_site;
 return jsonb_build_object('revision',coalesce(v.revision,0),'attributes',coalesce(v.attributes,'{}'::jsonb));
end $fn$;
create function grillad_private.variant_write(p_org uuid,p_site uuid,p_item uuid,p_revision bigint,p_attributes jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;k text;value jsonb;
begin
 if grillad_private.scope(p_org,p_site) not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is null or p_revision<0 or p_attributes is null or jsonb_typeof(p_attributes)<>'object' or octet_length(p_attributes::text)>2048 then raise exception 'MENU_VARIANT_INVALID' using errcode='22023';end if;
 for k,value in select * from jsonb_each(p_attributes) loop
  if k not in ('type','portion','cuisson','assaisonnement') or jsonb_typeof(value)<>'string' or length(btrim(value#>>'{}')) not between 1 and 60 or (value#>>'{}')<>btrim(value#>>'{}') or (value#>>'{}')~'[[:cntrl:]]' then raise exception 'MENU_VARIANT_INVALID' using errcode='22023';end if;
 end loop;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 v:=grillad_private.variant_read(p_org,p_site,p_item);
 if (v->>'revision')::bigint<>p_revision then raise exception 'MENU_REVISION_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.menu_variants(item,org,site,revision,attributes) values(p_item,p_org,p_site,p_revision+1,p_attributes)
 on conflict(item) do update set revision=excluded.revision,attributes=excluded.attributes;
 return grillad_private.variant_read(p_org,p_site,p_item);
end $fn$;
create function public.grillad_variant_read(p_org uuid,p_site uuid,p_item uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog as $fn$select grillad_private.variant_read(p_org,p_site,p_item)$fn$;
create function public.grillad_variant_write(p_org uuid,p_site uuid,p_item uuid,p_revision bigint,p_attributes jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.variant_write(p_org,p_site,p_item,p_revision,p_attributes)$fn$;
revoke all on function grillad_private.variant_read(uuid,uuid,uuid),grillad_private.variant_write(uuid,uuid,uuid,bigint,jsonb),public.grillad_variant_read(uuid,uuid,uuid),public.grillad_variant_write(uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.variant_read(uuid,uuid,uuid),grillad_private.variant_write(uuid,uuid,uuid,bigint,jsonb),public.grillad_variant_read(uuid,uuid,uuid),public.grillad_variant_write(uuid,uuid,uuid,bigint,jsonb) to authenticated;
create or replace function grillad_private.connect_public_catalog(p_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;v jsonb;
begin
 l:=grillad_private.connect_qr(p_hash);
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'family',i.family,'price',i.price,'available',i.prepared-i.sold-i.connect_reserved>0,'variant_revision',coalesce(vr.revision,0),'attributes',coalesce(vr.attributes,'{}'::jsonb)) order by i.name),'[]'::jsonb) into v from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site left join grillad_private.menu_variants vr on vr.item=i.id and vr.org=i.org and vr.site=i.site where c.link=l.id and i.active;
 return jsonb_build_object('merchant','GRILLAD','currency','FCFA','payment','separate_cash_candidate','items',v);
end $$;
create or replace function grillad_private.connect_submit(p_hash text,p_order uuid,p_lines jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;o grillad_private.connect_orders%rowtype;i grillad_private.items%rowtype;line jsonb;item_id uuid;vr grillad_private.menu_variants%rowtype;q bigint;t bigint:=0;
begin
 l:=grillad_private.connect_qr(p_hash);
 if p_order is null or p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines) not between 1 and 20 or octet_length(p_lines::text)>10000 then raise exception 'GRILLAD_ORDER' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(l.org::text||':'||l.site::text,0));
 l:=grillad_private.connect_qr(p_hash);
 select * into o from grillad_private.connect_orders where id=p_order;
 if found then
  if o.link<>l.id or o.request<>p_lines then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('id',o.id,'status',o.status,'total',o.total);
 end if;
 -- Abuse guard on unconfirmed QR requests, not a commercial point/seller limit.
 if (select count(*) from grillad_private.connect_orders where link=l.id and status='submitted')>=50 or (select count(*) from grillad_private.connect_orders where link=l.id and created_at>now()-interval '1 minute')>=10 then raise exception 'GRILLAD_QUEUE_BUSY' using errcode='22023';end if;
 for line in select value from jsonb_array_elements(p_lines) loop
  item_id:=(line->>'item')::uuid;q:=(line->>'qty')::bigint;
  if q is null or q not between 1 and 1000 or (select count(*) from jsonb_array_elements(p_lines) z where z->>'item'=item_id::text)<>1 then raise exception 'GRILLAD_ORDER_LINE' using errcode='22023';end if;
  select x.* into i from grillad_private.items x join grillad_private.connect_catalog c on c.item=x.id and c.org=x.org and c.site=x.site where c.link=l.id and x.id=item_id and x.active;
  if not found or q>i.prepared-i.sold-i.connect_reserved then raise exception 'GRILLAD_NOT_AVAILABLE' using errcode='22023';end if;
  select * into vr from grillad_private.menu_variants where item=i.id and org=l.org and site=l.site;
  if coalesce(vr.revision,0)>0 then
   if jsonb_typeof(line->'variant_revision') is distinct from 'number' or line->>'variant_revision' is distinct from vr.revision::text or line->'attributes' is distinct from vr.attributes then raise exception 'MENU_VARIANT_STALE' using errcode='22023';end if;
  elsif (line ? 'variant_revision' and line->>'variant_revision' is distinct from '0') or (line ? 'attributes' and line->'attributes' is distinct from '{}'::jsonb) then raise exception 'MENU_VARIANT_INVALID' using errcode='22023';end if;
  t:=t+q*i.price;
 end loop;
 insert into grillad_private.connect_orders(id,link,org,site,request,total) values(p_order,l.id,l.org,l.site,p_lines,t);
 for line in select value from jsonb_array_elements(p_lines) loop
  item_id:=(line->>'item')::uuid;q:=(line->>'qty')::bigint;
  select * into i from grillad_private.items where id=item_id and org=l.org and site=l.site;
  insert into grillad_private.connect_lines values(p_order,l.org,l.site,i.id,q,i.price,i.cost);
 end loop;
 return jsonb_build_object('id',p_order,'status','submitted','total',t,'reserved',false);
end $$;
create or replace function grillad_private.connect_list(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;v jsonb;links jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r='seller' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v from (
 select o.id,o.status,o.total,o.created_at,o.updated_at,(select coalesce(jsonb_agg(jsonb_build_object('name',i.name,'qty',c.qty,'price',c.price,'attributes',coalesce((select x->'attributes' from jsonb_array_elements(o.request) x where x->>'item'=c.item::text limit 1),'{}'::jsonb))),'[]'::jsonb) from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item where c.order_id=o.id) lines
 from grillad_private.connect_orders o where o.org=p_org and o.site=p_site order by o.created_at desc limit 100) x;
 if r='owner' then select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'partner',z.name,'enabled',l.enabled,'available',grillad_private.connect_active(l.id),'grillad_approved',l.grillad_approved,'zipple_approved',l.zipple_approved,'expires_at',l.expires_at,'items',coalesce((select jsonb_agg(c.item order by c.item) from grillad_private.connect_catalog c where c.link=l.id),'[]'::jsonb)) order by z.name,l.id),'[]'::jsonb) into links from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site;end if;
 return jsonb_build_object('available',exists(select 1 from grillad_private.connect_links l where org=p_org and site=p_site and grillad_private.connect_active(l.id)),'orders',v,'links',coalesce(links,'[]'::jsonb));
end $$;
commit;
