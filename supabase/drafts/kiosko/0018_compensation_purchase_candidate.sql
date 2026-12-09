-- Local qualification only. No external reversal or payment.
begin;
create table kiosko_private.compensations(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,original_id uuid not null,event_id uuid not null,reason text not null check(length(reason) between 3 and 250),actor uuid not null references auth.users(id),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,original_id),
 foreign key(org_id,app_id,original_id) references kiosko_private.journal(org_id,app_id,event_id),
 foreign key(org_id,app_id,event_id) references kiosko_private.journal(org_id,app_id,event_id),check(original_id<>event_id));
alter table kiosko_private.compensations enable row level security;
revoke all on kiosko_private.compensations from public,anon,authenticated;
create function kiosko_private.compensate_manual(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_original uuid,p_reason text,p_version bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare j kiosko_private.journal%rowtype;c kiosko_private.compensations%rowtype;r jsonb;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_original is null or p_id=p_original or p_reason is null or length(trim(p_reason)) not between 3 and 250 or p_version is null then raise exception 'invalid_compensation' using errcode='22023';end if;
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into j from kiosko_private.journal where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_original;
 if not found or j.kind not in ('deposit','withdrawal') or j.actor=auth.uid() or exists(select 1 from kiosko_private.compensations where org_id=p_org and app_id=p_app and event_id=p_original) then raise exception 'invalid_original' using errcode='22023';end if;
 select * into c from kiosko_private.compensations where org_id=p_org and app_id=p_app and original_id=p_original;
 if found then
  if c.event_id<>p_id or c.actor<>auth.uid() or c.reason<>trim(p_reason) or c.site_id<>p_site then raise exception 'event_conflict' using errcode='23505';end if;
  select to_jsonb(x) into r from kiosko_private.journal x where x.org_id=p_org and x.app_id=p_app and x.event_id=p_id and x.expected_version=p_version;
  if r is null then raise exception 'event_conflict' using errcode='23505';end if;
 else
  if exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_id) then raise exception 'event_conflict' using errcode='23505';end if;
  r:=kiosko_private.post_manual_internal(p_org,p_app,p_site,p_id,case when j.kind='deposit' then 'withdrawal' else 'deposit' end,j.network,j.amount,p_version);
  insert into kiosko_private.compensations values(p_org,p_app,p_site,p_original,p_id,trim(p_reason),auth.uid());
 end if;
 return r||jsonb_build_object('original_id',p_original,'reason',trim(p_reason),'external_reversal',false);
end $body$;
create table kiosko_private.purchase_lines(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,line_id uuid not null,product_id uuid not null,supplier_id uuid not null,ordered bigint not null check(ordered between 1 and 1000000),received bigint not null default 0 check(received>=0 and received<=ordered),unit_cost bigint not null check(unit_cost between 0 and 9007199254740991),actor uuid not null references auth.users(id),
 primary key(org_id,app_id,site_id,line_id),
 foreign key(org_id,app_id,site_id,product_id) references kiosko_private.products(org_id,app_id,site_id,product_id),
 foreign key(org_id,app_id,site_id,supplier_id) references kiosko_private.suppliers(org_id,app_id,site_id,supplier_id));
create table kiosko_private.purchase_receipts(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,line_id uuid not null,event_id uuid not null,received_after bigint not null,actor uuid not null references auth.users(id),
 primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id,line_id) references kiosko_private.purchase_lines(org_id,app_id,site_id,line_id),
 foreign key(org_id,app_id,event_id) references kiosko_private.stock_movements(org_id,app_id,event_id));
alter table kiosko_private.purchase_lines enable row level security;
alter table kiosko_private.purchase_receipts enable row level security;
revoke all on kiosko_private.purchase_lines,kiosko_private.purchase_receipts from public,anon,authenticated;
create function kiosko_private.order_purchase_line(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_product uuid,p_supplier uuid,p_qty bigint,p_unit bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare l kiosko_private.purchase_lines%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_product is null or p_supplier is null or p_qty is null or p_qty not between 1 and 1000000 or p_unit is null or p_unit<0 or p_qty::numeric*p_unit::numeric>9007199254740991 then raise exception 'invalid_order' using errcode='22023';end if;
 insert into kiosko_private.purchase_lines(org_id,app_id,site_id,line_id,product_id,supplier_id,ordered,unit_cost,actor) values(p_org,p_app,p_site,p_id,p_product,p_supplier,p_qty,p_unit,auth.uid()) on conflict do nothing;
 select * into l from kiosko_private.purchase_lines where org_id=p_org and app_id=p_app and site_id=p_site and line_id=p_id;
 if l.actor<>auth.uid() or l.product_id<>p_product or l.supplier_id<>p_supplier or l.ordered<>p_qty or l.unit_cost<>p_unit then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(l);
end $body$;
create function kiosko_private.receive_purchase_line(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_line uuid,p_qty bigint,p_version bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare l kiosko_private.purchase_lines%rowtype;c kiosko_private.purchase_receipts%rowtype;r jsonb;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_line is null or p_qty is null or p_qty not between 1 and 1000000 or p_version is null then raise exception 'invalid_receipt' using errcode='22023';end if;
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 select * into l from kiosko_private.purchase_lines where org_id=p_org and app_id=p_app and site_id=p_site and line_id=p_line for update;
 if not found then raise exception 'order_missing' using errcode='P0002';end if;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into c from kiosko_private.purchase_receipts where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
  if c.actor<>auth.uid() or c.site_id<>p_site or c.line_id<>p_line then raise exception 'event_conflict' using errcode='23505';end if;
  r:=kiosko_private.post_stock(p_org,p_app,p_site,p_id,l.product_id,'receive',l.supplier_id,p_qty,l.unit_cost,p_version);
 else
  if p_qty>l.ordered-l.received or exists(select 1 from kiosko_private.stock_movements where org_id=p_org and app_id=p_app and event_id=p_id) then raise exception 'over_receipt_or_conflict' using errcode='22023';end if;
  r:=kiosko_private.post_stock(p_org,p_app,p_site,p_id,l.product_id,'receive',l.supplier_id,p_qty,l.unit_cost,p_version);
  update kiosko_private.purchase_lines set received=received+p_qty where org_id=p_org and app_id=p_app and site_id=p_site and line_id=p_line returning * into l;
  insert into kiosko_private.purchase_receipts values(p_org,p_app,p_site,p_line,p_id,l.received,auth.uid()) returning * into c;
 end if;
 return r||jsonb_build_object('line_id',p_line,'ordered',l.ordered,'received_after',c.received_after,'remaining',l.ordered-c.received_after);
end $body$;
revoke all on function kiosko_private.compensate_manual(uuid,uuid,uuid,uuid,uuid,text,bigint),kiosko_private.order_purchase_line(uuid,uuid,uuid,uuid,uuid,uuid,bigint,bigint),kiosko_private.receive_purchase_line(uuid,uuid,uuid,uuid,uuid,bigint,bigint) from public,anon,authenticated;
grant execute on function kiosko_private.compensate_manual(uuid,uuid,uuid,uuid,uuid,text,bigint),kiosko_private.order_purchase_line(uuid,uuid,uuid,uuid,uuid,uuid,bigint,bigint),kiosko_private.receive_purchase_line(uuid,uuid,uuid,uuid,uuid,bigint,bigint) to authenticated;
commit;
