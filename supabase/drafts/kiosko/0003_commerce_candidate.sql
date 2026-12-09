-- KIOSKO commercial stock and sales candidate; local qualification only.
-- Reuses BOOTIK catalog/stock pattern and ZIPPLE integer cash arithmetic; no donor tables.
begin;
create table kiosko_private.products(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,product_id uuid not null,
 sku text not null check(length(sku) between 1 and 64),name text not null check(length(name) between 1 and 120),
 price bigint not null check(price between 1 and 9007199254740991),stock bigint not null default 0 check(stock between 0 and 9007199254740991),
 version bigint not null default 0 check(version between 0 and 9007199254740991),actor uuid not null references auth.users(id),
 primary key(org_id,app_id,site_id,product_id),unique(org_id,app_id,site_id,sku),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id)
);
create table kiosko_private.suppliers(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,supplier_id uuid not null,
 name text not null check(length(name) between 1 and 120),actor uuid not null references auth.users(id),
 primary key(org_id,app_id,site_id,supplier_id),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id)
);
create table kiosko_private.stock_movements(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,product_id uuid not null,
 actor uuid not null references auth.users(id),kind text not null check(kind in ('receive','sale')),
 supplier_id uuid,quantity bigint not null check(quantity between 1 and 1000000),
 unit_amount bigint not null check(unit_amount between 0 and 9007199254740991),
 total bigint not null check(total between 0 and 9007199254740991),
 expected_version bigint not null,result_version bigint not null,stock_after bigint not null check(stock_after>=0),
 status text not null default 'recorded_unverified' check(status='recorded_unverified'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),
 unique(org_id,app_id,site_id,product_id,result_version),
 foreign key(org_id,app_id,site_id,product_id) references kiosko_private.products(org_id,app_id,site_id,product_id),
 foreign key(org_id,app_id,site_id,supplier_id) references kiosko_private.suppliers(org_id,app_id,site_id,supplier_id),
 check(result_version=expected_version+1),check((kind='receive' and supplier_id is not null) or (kind='sale' and supplier_id is null)),
 check(total::numeric=quantity::numeric*unit_amount::numeric)
);
alter table kiosko_private.products enable row level security;
alter table kiosko_private.suppliers enable row level security;
alter table kiosko_private.stock_movements enable row level security;
revoke all on kiosko_private.products,kiosko_private.suppliers,kiosko_private.stock_movements from public,anon,authenticated;
create function kiosko_private.create_product(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_sku text,p_name text,p_price bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare p kiosko_private.products%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_sku is null or length(trim(p_sku)) not between 1 and 64 or p_name is null or length(trim(p_name)) not between 1 and 120 or p_price is null or p_price not between 1 and 9007199254740991 then raise exception 'invalid_product' using errcode='22023';end if;
 insert into kiosko_private.products(org_id,app_id,site_id,product_id,sku,name,price,actor) values(p_org,p_app,p_site,p_id,upper(trim(p_sku)),trim(p_name),p_price,auth.uid()) on conflict(org_id,app_id,site_id,product_id) do nothing;
 select * into p from kiosko_private.products where org_id=p_org and app_id=p_app and site_id=p_site and product_id=p_id;
 if p.actor<>auth.uid() or p.sku<>upper(trim(p_sku)) or p.name<>trim(p_name) or p.price<>p_price then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(p);
end $body$;
create function kiosko_private.create_supplier(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_name text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare s kiosko_private.suppliers%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_name is null or length(trim(p_name)) not between 1 and 120 then raise exception 'invalid_supplier' using errcode='22023';end if;
 insert into kiosko_private.suppliers(org_id,app_id,site_id,supplier_id,name,actor) values(p_org,p_app,p_site,p_id,trim(p_name),auth.uid()) on conflict(org_id,app_id,site_id,supplier_id) do nothing;
 select * into s from kiosko_private.suppliers where org_id=p_org and app_id=p_app and site_id=p_site and supplier_id=p_id;
 if s.actor<>auth.uid() or s.name<>trim(p_name) then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(s);
end $body$;
create function kiosko_private.post_stock(p_org uuid,p_app uuid,p_site uuid,p_event uuid,p_product uuid,p_kind text,p_supplier uuid,p_qty bigint,p_unit bigint,p_version bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare p kiosko_private.products%rowtype; m kiosko_private.stock_movements%rowtype; next_stock bigint; v_total numeric;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_event is null or p_product is null or p_kind is null or p_kind not in ('receive','sale') or p_qty is null or p_qty not between 1 and 1000000 or p_unit is null or p_unit not between 0 and 9007199254740991 or p_version is null or p_version not between 0 and 9007199254740990 or (p_kind='receive')<>(p_supplier is not null) then raise exception 'invalid_movement' using errcode='22023';end if;
 -- Site lock before product lock; serializes closing a shift against a sale.
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 select * into p from kiosko_private.products where org_id=p_org and app_id=p_app and site_id=p_site and product_id=p_product for update;
 if not found then raise exception 'product_not_found' using errcode='P0002';end if;
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into m from kiosko_private.stock_movements where org_id=p_org and app_id=p_app and event_id=p_event;
 if found then
  if m.actor<>auth.uid() or m.site_id<>p_site or m.product_id<>p_product or m.kind<>p_kind or m.supplier_id is distinct from p_supplier or m.quantity<>p_qty or m.unit_amount<>p_unit or m.expected_version<>p_version then raise exception 'event_conflict' using errcode='23505';end if;
  return to_jsonb(m);
 end if;
 if p.version<>p_version then raise exception 'version_conflict' using errcode='40001';end if;
 if p_kind='sale' then
  if not exists(select 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site and shift_open) or p_unit<>p.price then raise exception 'invalid_sale' using errcode='22023';end if;
  next_stock:=p.stock-p_qty;
 else
  if not exists(select 1 from kiosko_private.suppliers where org_id=p_org and app_id=p_app and site_id=p_site and supplier_id=p_supplier) then raise exception 'invalid_supplier' using errcode='22023';end if;
  next_stock:=p.stock+p_qty;
 end if;
 v_total:=p_qty::numeric*p_unit::numeric;
 if next_stock not between 0 and 9007199254740991 or v_total>9007199254740991 then raise exception 'insufficient_or_overflow' using errcode='22023';end if;
 update kiosko_private.products set stock=next_stock,version=p_version+1 where org_id=p_org and app_id=p_app and site_id=p_site and product_id=p_product;
 insert into kiosko_private.stock_movements(org_id,app_id,site_id,event_id,product_id,actor,kind,supplier_id,quantity,unit_amount,total,expected_version,result_version,stock_after)
 values(p_org,p_app,p_site,p_event,p_product,auth.uid(),p_kind,p_supplier,p_qty,p_unit,v_total::bigint,p_version,p_version+1,next_stock) returning * into m;
 return to_jsonb(m);
end $body$;
create function kiosko_private.commercial_summary(p_org uuid,p_app uuid,p_site uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 -- Exact decimal strings; purchase outlay is not COGS, declared sale is not settled cash.
 return (select jsonb_build_object('declared_sales_xaf',coalesce(sum(total) filter(where kind='sale'),0)::text,'declared_receipts_xaf',coalesce(sum(total) filter(where kind='receive'),0)::text,'status','declared_unverified') from kiosko_private.stock_movements where org_id=p_org and app_id=p_app and site_id=p_site);
end $body$;
revoke all on function kiosko_private.create_product(uuid,uuid,uuid,uuid,text,text,bigint),kiosko_private.create_supplier(uuid,uuid,uuid,uuid,text),kiosko_private.post_stock(uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,bigint,bigint),kiosko_private.commercial_summary(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.create_product(uuid,uuid,uuid,uuid,text,text,bigint),kiosko_private.create_supplier(uuid,uuid,uuid,uuid,text),kiosko_private.post_stock(uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,bigint,bigint),kiosko_private.commercial_summary(uuid,uuid,uuid) to authenticated;
commit;
