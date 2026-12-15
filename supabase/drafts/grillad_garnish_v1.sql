-- G01 candidate, isolated qualification only. No sale mutation or hosted migration.
begin;
create table grillad_private.garnish_rule_versions(
 org uuid not null,site uuid not null,primary_item uuid not null,
 revision integer not null check(revision>0),
 rules jsonb not null check(jsonb_typeof(rules)='array' and jsonb_array_length(rules)<=20),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,primary_item,revision),
 foreign key(primary_item,org,site) references grillad_private.items(id,org,site)
);
alter table grillad_private.garnish_rule_versions enable row level security;
revoke all on grillad_private.garnish_rule_versions from public,anon,authenticated;

create function grillad_private.garnish_rules(p_org uuid,p_site uuid,p_primary_item uuid,p_revision integer default null,p_rules jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.garnish_rule_versions%rowtype;entry jsonb;side_id uuid;lo integer;hi integer;seen uuid[]:='{}';normalized jsonb:='[]';options jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','seller') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=p_primary_item and i.active and i.family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_PRIMARY' using errcode='22023';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or p_revision>=2147483647 or jsonb_typeof(p_rules) is distinct from 'array' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  if jsonb_array_length(p_rules)>20 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||p_primary_item,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  for entry in select value from jsonb_array_elements(p_rules) loop
   if jsonb_typeof(entry) is distinct from 'object' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
   if (select count(*) from jsonb_object_keys(entry))<>3 or not(entry ?& array['item','min','max']) or jsonb_typeof(entry->'item') is distinct from 'string' or jsonb_typeof(entry->'min') is distinct from 'number' or jsonb_typeof(entry->'max') is distinct from 'number' or (entry->>'min') !~ '^[0-9]{1,3}$' or (entry->>'max') !~ '^[0-9]{1,3}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
   side_id:=(entry->>'item')::uuid;lo:=(entry->>'min')::integer;hi:=(entry->>'max')::integer;
   if side_id=any(seen) or lo<0 or hi<1 or hi>100 or lo>hi or not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=side_id and i.active and i.family='Accompagnements') then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
   seen:=array_append(seen,side_id);
   normalized:=normalized||jsonb_build_array(jsonb_build_object('item',side_id,'min',lo,'max',hi));
  end loop;
  select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=p_primary_item order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.garnish_rule_versions(org,site,primary_item,revision,rules,changed_by) values(p_org,p_site,p_primary_item,p_revision+1,normalized,auth.uid()) returning * into v;
 else
  if p_rules is not null then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=p_primary_item order by revision desc limit 1;
 end if;
 -- Preserve historical choices but resolve current availability and price from the authorized site.
 select coalesce(jsonb_agg(jsonb_build_object('item',e.value->>'item','min',e.value->'min','max',e.value->'max','name',i.name,'price',case when i.active then i.price else null end,'remaining',case when i.active then greatest(0,i.prepared-i.sold-i.connect_reserved) else null end,'active',coalesce(i.active,false) and i.family='Accompagnements') order by e.ord),'[]'::jsonb) into options
 from jsonb_array_elements(coalesce(v.rules,'[]'::jsonb)) with ordinality e(value,ord)
 left join grillad_private.items i on i.org=p_org and i.site=p_site and i.id=(e.value->>'item')::uuid and i.family='Accompagnements';
 return jsonb_build_object('primary_item',p_primary_item,'revision',coalesce(v.revision,0),'configured',v.revision is not null,'options',options,'configuration_only',true);
end $fn$;
create function public.grillad_garnish_rules(p_org uuid,p_site uuid,p_primary_item uuid,p_revision integer default null,p_rules jsonb default null)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.garnish_rules(p_org,p_site,p_primary_item,p_revision,p_rules)$fn$;
revoke all on function grillad_private.garnish_rules(uuid,uuid,uuid,integer,jsonb),public.grillad_garnish_rules(uuid,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.garnish_rules(uuid,uuid,uuid,integer,jsonb),public.grillad_garnish_rules(uuid,uuid,uuid,integer,jsonb) to authenticated;
-- G02: one explicit primary SKU, paid sides at exact catalogue prices.
-- The existing sale engine remains responsible for stock, receipts, payment method and cancellation.
create table grillad_private.garnish_baskets(
 org uuid not null,site uuid not null,event uuid not null,actor uuid not null,
 primary_item uuid not null,revision integer not null,request jsonb not null,result jsonb not null,
 created_at timestamptz not null default now(),
 primary key(org,site,event),
 foreign key(org,site,event) references grillad_private.events(org,site,id),
 foreign key(org,site,primary_item,revision) references grillad_private.garnish_rule_versions(org,site,primary_item,revision)
);
alter table grillad_private.garnish_baskets enable row level security;
revoke all on grillad_private.garnish_baskets from public,anon,authenticated;

-- One immutable allocation per composition; no second stock or receipt ledger.
create table grillad_private.garnish_basket_allocations(
 org uuid not null,site uuid not null,event uuid not null,position integer not null check(position between 1 and 10),
 primary_item uuid not null,revision integer not null,allocation jsonb not null,
 primary key(org,site,event,position),
 foreign key(org,site,event) references grillad_private.garnish_baskets(org,site,event),
 foreign key(org,site,primary_item,revision) references grillad_private.garnish_rule_versions(org,site,primary_item,revision)
);
alter table grillad_private.garnish_basket_allocations enable row level security;
revoke all on grillad_private.garnish_basket_allocations from public,anon,authenticated;

create function grillad_private.sell_garnish_basket(p_org uuid,p_site uuid,p_event uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;u uuid:=auth.uid();old grillad_private.garnish_baskets%rowtype;v grillad_private.garnish_rule_versions%rowtype;
 main jsonb;side jsonb;rule jsonb;primary_id uuid;side_id uuid;main_qty bigint;side_qty bigint;actual_qty bigint;rev integer;lines jsonb;result jsonb;seen uuid[]:='{}';original_payload jsonb:=p_payload;compositions jsonb;composition jsonb;all_lines jsonb:='[]';allocations jsonb:='[]';first_primary uuid;first_revision integer;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','seller') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>8192 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','seller') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into old from grillad_private.garnish_baskets where org=p_org and site=p_site and event=p_event;
 if found then
  if old.actor is distinct from u or old.request is distinct from p_payload then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return old.result;
 end if;
 if exists(select 1 from grillad_private.events where org=p_org and site=p_site and id=p_event) then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
 if original_payload?'compositions' then
  if not(original_payload ?& array['compositions','received']) or exists(select 1 from jsonb_object_keys(original_payload) k where k not in ('compositions','received','method')) or jsonb_typeof(original_payload->'compositions') is distinct from 'array' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  compositions:=original_payload->'compositions';
  if jsonb_array_length(compositions) not between 1 and 10 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 else
  compositions:=jsonb_build_array(original_payload-'received'-'method');
 end if;
 for composition in select value from jsonb_array_elements(compositions) loop
  if jsonb_typeof(composition) is distinct from 'object' or exists(select 1 from jsonb_object_keys(composition) k where k not in ('primary','sides','revision')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  p_payload:=composition||jsonb_build_object('received',original_payload->'received','method',coalesce(original_payload->'method','"cash"'::jsonb));
  seen:='{}';
 if not(p_payload ?& array['primary','sides','revision','received']) or exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('primary','sides','revision','received','method')) or jsonb_typeof(p_payload->'primary') is distinct from 'object' or jsonb_typeof(p_payload->'sides') is distinct from 'array' or jsonb_typeof(p_payload->'revision') is distinct from 'number' or (p_payload->>'revision') !~ '^[0-9]{1,10}$' or jsonb_typeof(p_payload->'received') is distinct from 'number' or (p_payload->>'received') !~ '^[0-9]{1,17}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 if jsonb_array_length(p_payload->'sides')>19 or (p_payload->>'revision')::bigint not between 1 and 2147483647 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 if p_payload?'method' and (jsonb_typeof(p_payload->'method') is distinct from 'string' or p_payload->>'method' not in ('cash','mtn_momo','orange_money')) then raise exception 'GRILLAD_PAYMENT_METHOD' using errcode='22023';end if;
 main:=p_payload->'primary';rev:=(p_payload->>'revision')::integer;
 -- Validate both main and sides against the exact existing line contract.
 for side in select main union all select value from jsonb_array_elements(p_payload->'sides') loop
  if jsonb_typeof(side) is distinct from 'object' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  if (select count(*) from jsonb_object_keys(side))<>3 or not(side ?& array['item','qty','price']) or jsonb_typeof(side->'item') is distinct from 'string' or jsonb_typeof(side->'qty') is distinct from 'number' or jsonb_typeof(side->'price') is distinct from 'number' or (side->>'qty') !~ '^[0-9]{1,7}$' or (side->>'price') !~ '^[0-9]{1,10}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  side_id:=(side->>'item')::uuid;side_qty:=(side->>'qty')::bigint;
  if side_id=any(seen) or side_qty not between 1 and 1000000 or (side->>'price')::bigint not between 1 and 1000000000 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  seen:=array_append(seen,side_id);
 end loop;
 primary_id:=(main->>'item')::uuid;main_qty:=(main->>'qty')::bigint;
 perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||primary_id,0));
 if not exists(select 1 from grillad_private.items where org=p_org and site=p_site and id=primary_id and active and family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_PRIMARY' using errcode='22023';end if;
 select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=primary_id order by revision desc limit 1;
 if v.revision is distinct from rev then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
 for side in select value from jsonb_array_elements(p_payload->'sides') loop
  side_id:=(side->>'item')::uuid;
  if not exists(select 1 from jsonb_array_elements(v.rules) e where (e->>'item')::uuid=side_id) or not exists(select 1 from grillad_private.items where org=p_org and site=p_site and id=side_id and active and family='Accompagnements') then raise exception 'GRILLAD_GARNISH_INCOMPATIBLE' using errcode='22023';end if;
 end loop;
 -- Bounds are per portion of the primary item. Missing mandatory options count as zero.
 for rule in select value from jsonb_array_elements(v.rules) loop
  select coalesce(sum((e->>'qty')::bigint),0) into actual_qty from jsonb_array_elements(p_payload->'sides') e where (e->>'item')::uuid=(rule->>'item')::uuid;
  if actual_qty<main_qty*(rule->>'min')::bigint or actual_qty>main_qty*(rule->>'max')::bigint then raise exception 'GRILLAD_GARNISH_QUANTITY' using errcode='22023';end if;
 end loop;
  if first_primary is null then first_primary:=primary_id;first_revision:=rev;end if;
  allocations:=allocations||jsonb_build_array(composition);
  all_lines:=all_lines||jsonb_build_array(main)||(p_payload->'sides');
  if jsonb_array_length(all_lines)>20 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 end loop;
 -- A single sale and receipt. Shared garnishes are allocated in the original composition and summed only for stock/cash.
 if exists(select 1 from jsonb_array_elements(all_lines) z group by (z->>'item')::uuid having count(distinct (z->>'price')::bigint)>1) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 select jsonb_agg(jsonb_build_object('item',q.item,'qty',q.qty,'price',q.price) order by q.item) into lines from
 (select (z->>'item')::uuid item,sum((z->>'qty')::bigint) qty,min((z->>'price')::bigint) price from jsonb_array_elements(all_lines) z group by (z->>'item')::uuid) q;
 result:=public.grillad_action(p_org,p_site,p_event,'sell_basket',jsonb_build_object('lines',lines,'received',original_payload->'received','method',coalesce(original_payload->>'method','cash')));
 result:=result||jsonb_build_object('primary_item',first_primary,'garnish_revision',first_revision,'association_confirmed',true,'compositions',allocations);
 insert into grillad_private.garnish_baskets(org,site,event,actor,primary_item,revision,request,result) values(p_org,p_site,p_event,u,first_primary,first_revision,original_payload,result);
 insert into grillad_private.garnish_basket_allocations(org,site,event,position,primary_item,revision,allocation)
 select p_org,p_site,p_event,n::integer,(c->'primary'->>'item')::uuid,(c->>'revision')::integer,c from jsonb_array_elements(allocations) with ordinality as a(c,n);
 return result;
end $fn$;
create function public.grillad_sell_garnish_basket(p_org uuid,p_site uuid,p_event uuid,p_payload jsonb)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.sell_garnish_basket(p_org,p_site,p_event,p_payload)$fn$;
revoke all on function grillad_private.sell_garnish_basket(uuid,uuid,uuid,jsonb),public.grillad_sell_garnish_basket(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.sell_garnish_basket(uuid,uuid,uuid,jsonb),public.grillad_sell_garnish_basket(uuid,uuid,uuid,jsonb) to authenticated;
-- QR association validation: one explicitly composed primary per order, no price override.
-- Multi-composition QR contract. One line per stock SKU, separate group allocations for preparation.
create function grillad_private.validate_qr_garnish_groups(p_link uuid,p_org uuid,p_site uuid,p_lines jsonb) returns void
language plpgsql security invoker set search_path=pg_catalog as $fn$
declare main jsonb;g jsonb;a jsonb;rule jsonb;line jsonb;v grillad_private.garnish_rule_versions%rowtype;
 primary_id uuid;side_id uuid;item_id uuid;gqty bigint;aqty bigint;actual bigint;main_qty bigint;
 expected jsonb:='{}';seen uuid[];all_seen uuid[]:='{}';groups_count integer:=0;refs_count integer:=0;
begin
 if exists(select 1 from jsonb_array_elements(p_lines) x where x?'garnish_sides' or (x?'garnish_revision')<>(x?'garnish_groups')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 for main in select value from jsonb_array_elements(p_lines) where value?'garnish_groups' order by value->>'item' loop
  if jsonb_typeof(main->'garnish_groups') is distinct from 'array' or jsonb_typeof(main->'garnish_revision') is distinct from 'number' or (main->>'garnish_revision') !~ '^[0-9]{1,10}
language plpgsql security definer set search_path=pg_catalog as $fn$
declare main jsonb;rule jsonb;side jsonb;primary_id uuid;side_id uuid;v grillad_private.garnish_rule_versions%rowtype;q bigint;actual bigint;seen uuid[]:='{}';
begin
 if (select count(*) from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides')<>1 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 select z into main from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides';
 if jsonb_typeof(main->'garnish_revision') is distinct from 'number' or jsonb_typeof(main->'garnish_sides') is distinct from 'array' or (main->>'garnish_revision') !~ '^[0-9]{1,10}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 if jsonb_array_length(main->'garnish_sides')>19 or (main->>'garnish_revision')::bigint not between 1 and 2147483647 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 primary_id:=(main->>'item')::uuid;q:=(main->>'qty')::bigint;
 if q is null or q not between 1 and 1000 or not exists(select 1 from grillad_private.items where org=p_org and site=p_site and id=primary_id and active and family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||primary_id,0));
 select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=primary_id order by revision desc limit 1;
 if v.revision is distinct from (main->>'garnish_revision')::integer then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
 for side in select value from jsonb_array_elements(main->'garnish_sides') loop
  if jsonb_typeof(side) is distinct from 'string' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  side_id:=(side#>>'{}')::uuid;
  if side_id=primary_id or side_id=any(seen) or not exists(select 1 from jsonb_array_elements(v.rules) e where (e->>'item')::uuid=side_id) or not exists(select 1 from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.link=p_link and i.org=p_org and i.site=p_site and i.id=side_id and i.active and i.family='Accompagnements') or (select count(*) from jsonb_array_elements(p_lines) z where z->>'item'=side_id::text)<>1 then raise exception 'GRILLAD_GARNISH_INCOMPATIBLE' using errcode='22023';end if;
  seen:=array_append(seen,side_id);
 end loop;
 for rule in select value from jsonb_array_elements(v.rules) loop
  actual:=0;
  if (rule->>'item')::uuid=any(seen) then select (z->>'qty')::bigint into actual from jsonb_array_elements(p_lines) z where z->>'item'=rule->>'item';end if;
  if actual is null or actual<q*(rule->>'min')::bigint or actual>q*(rule->>'max')::bigint then raise exception 'GRILLAD_GARNISH_QUANTITY' using errcode='22023';end if;
 end loop;
 -- Every composed line carries the price shown to the guest. No silent price change.
 for side in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(side->'quoted_price') is distinct from 'number' or not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=(side->>'item')::uuid and i.active and i.price::text=side->>'quoted_price') then raise exception 'GRILLAD_PRICE_OR_STOCK' using errcode='22023';end if;
 end loop;
 -- Explicit compositions use only their own lines; no ambiguous allocation of extra quantities.
 if jsonb_array_length(p_lines)<>1+cardinality(seen) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
end $fn$;
revoke all on function grillad_private.validate_qr_garnish(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
create or replace function grillad_private.connect_public_catalog(p_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;v jsonb;
begin
 l:=grillad_private.connect_qr(p_hash);
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'family',i.family,'price',i.price,'available',i.prepared-i.sold-i.connect_reserved>0,'variant_revision',coalesce(vr.revision,0),'attributes',coalesce(vr.attributes,'{}'::jsonb),'garnish_revision',coalesce(gr.revision,0),'garnish_options',coalesce((select jsonb_agg(jsonb_build_object('item',case when exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements') then e->>'item' else null end,'min',e->'min','max',e->'max','published',exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements')) order by e->>'item') from jsonb_array_elements(gr.rules) e),'[]'::jsonb)) order by i.name),'[]'::jsonb) into v from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site left join grillad_private.menu_variants vr on vr.item=i.id and vr.org=i.org and vr.site=i.site left join lateral (select revision,rules from grillad_private.garnish_rule_versions g where g.org=i.org and g.site=i.site and g.primary_item=i.id order by revision desc limit 1) gr on true where c.link=l.id and i.active;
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
 -- Explicit composition metadata is attached only to its primary line. Legacy independent orders remain unchanged.
 if exists(select 1 from jsonb_array_elements(p_lines) z where z?'garnish_groups') then
  perform grillad_private.validate_qr_garnish_groups(l.id,l.org,l.site,p_lines);
 elsif exists(select 1 from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides') then
  perform grillad_private.validate_qr_garnish(l.id,l.org,l.site,p_lines);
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
-- Trusted market QR provenance. Store an opaque internal table reference, never expose QR hashes.
alter table grillad_private.connect_table_pairs add column table_ref uuid not null default gen_random_uuid(), add column verified_table_label text check(verified_table_label is null or (length(btrim(verified_table_label)) between 1 and 80 and verified_table_label !~ '[[:cntrl:]]'));
alter table grillad_private.connect_orders add column origin_table_ref uuid, add column origin_table_label text;
create or replace function grillad_private.market_request(p_table text,p_link uuid,p_action text,p_order uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype; pair grillad_private.connect_table_pairs%rowtype; old grillad_private.connect_orders%rowtype; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 l:=grillad_private.market_link(p_table,p_link);
 select * into pair from grillad_private.connect_table_pairs where link=l.id and zipple_hash=p_table and enabled;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 case p_action
 when 'catalog' then
  result:=grillad_private.connect_public_catalog(l.token_hash);
  if pair.zipple_guest_id is not null then result:=result||jsonb_build_object('resume_scope',encode(sha256(convert_to('grillad-guest-resume:'||pair.zipple_guest_id::text||':'||l.id::text,'UTF8')),'hex'));end if;
  return result;
 when 'design' then return grillad_private.menu_design_public(l.token_hash);
 when 'submit' then
  perform pg_advisory_xact_lock(hashtextextended(l.org::text||':'||l.site::text,0));
  select * into old from grillad_private.connect_orders where id=p_order;
  if found and (old.link<>l.id or old.origin_table_ref is distinct from pair.table_ref or old.origin_guest_ref is distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  result:=grillad_private.connect_submit(l.token_hash,p_order,p_lines);
  if old.id is null then update grillad_private.connect_orders set origin_table_ref=pair.table_ref,origin_table_label=pair.verified_table_label,origin_guest_ref=pair.zipple_guest_id where id=p_order and link=l.id;end if;
  return result||grillad_private.connect_public_status(l.token_hash,p_order);
 when 'status' then
  if not exists(select 1 from grillad_private.connect_orders where id=p_order and link=l.id and origin_table_ref=pair.table_ref and origin_guest_ref is not distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  return grillad_private.connect_public_status(l.token_hash,p_order);
 else raise exception 'MARKET_ACTION' using errcode='22023';
 end case;
end $fn$;
-- Only trusted bilateral provisioning may set the verified label; never a guest or seller.
create function grillad_private.connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 update grillad_private.connect_table_pairs set verified_table_label=btrim(p_label) where link=p_link and zipple_hash=p_table and proof_hash=p_proof and enabled and grillad_private.connect_active(p_link);
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return true;
end $fn$;
create function public.grillad_connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_table_label(p_link,p_table,p_proof,p_label)$fn$;
revoke all on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) from public,anon,authenticated;
grant execute on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) to service_role;

-- Explicit owner-configured target from submission to readiness; no invented default or retroactive deadline.
create table grillad_private.connect_deadline_versions(
 org uuid not null,site uuid not null,revision integer not null check(revision>0),minutes integer check(minutes between 1 and 240),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site)
);
alter table grillad_private.connect_deadline_versions enable row level security;
revoke all on grillad_private.connect_deadline_versions from public,anon,authenticated;
alter table grillad_private.connect_orders add column deadline_at timestamptz, add column deadline_revision integer,
 add constraint connect_deadline_version_fk foreign key(org,site,deadline_revision) references grillad_private.connect_deadline_versions(org,site,revision),
 add constraint connect_deadline_shape check(deadline_at is null or (deadline_revision is not null and deadline_at>created_at));
create function grillad_private.connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.connect_deadline_versions%rowtype;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or p_revision>=2147483647 or (p_minutes is not null and p_minutes not between 1 and 240) then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_DEADLINE_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.connect_deadline_versions(org,site,revision,minutes,changed_by) values(p_org,p_site,p_revision+1,p_minutes,auth.uid()) returning * into v;
 else
  if p_minutes is not null then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
 end if;
 return jsonb_build_object('revision',coalesce(v.revision,0),'minutes',v.minutes,'enabled',v.minutes is not null,'prospective_only',true);
end $fn$;
create function public.grillad_connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_deadline_policy(p_org,p_site,p_revision,p_minutes)$fn$;
revoke all on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) to authenticated;
create function grillad_private.connect_freeze_deadline() returns trigger language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_deadline_versions%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.org::text||':'||new.site::text,0));
 select * into v from grillad_private.connect_deadline_versions where org=new.org and site=new.site order by revision desc limit 1;
 new.deadline_revision:=v.revision;
 new.deadline_at:=case when v.minutes is not null then new.created_at+make_interval(mins=>v.minutes) else null end;
 return new;
end $fn$;
revoke all on function grillad_private.connect_freeze_deadline() from public,anon,authenticated;
create trigger connect_freeze_deadline before insert on grillad_private.connect_orders for each row execute function grillad_private.connect_freeze_deadline();

-- Trusted provisioning contract: bind table and verified label atomically through existing bilateral service.
create function public.grillad_connect_provision_table(p_link uuid,p_zipple_hash text,p_operator uuid,p_proof text,p_label text) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_zipple_hash,0));
 if not grillad_private.connect_pair_set(p_link,p_zipple_hash,p_operator,p_proof,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return grillad_private.connect_table_label(p_link,p_zipple_hash,p_proof,p_label);
end $fn$;
revoke all on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) to service_role;

-- C01 R2: actual ZIPPLE table and guest-session registries are the authority.
-- A separate short-lived ticket is returned only to the trusted ZIPPLE service.
-- The source table QR and ZIPPLE guest credential never cross the partner boundary.
alter table grillad_private.connect_table_pairs
 add column zipple_table_id uuid, add column zipple_source_hash text, add column zipple_guest_id uuid,
 add column partner_ticket_expires_at timestamptz,
 add constraint connect_registry_ticket_shape check(
 (zipple_table_id is null and zipple_source_hash is null and zipple_guest_id is null and partner_ticket_expires_at is null) or
 (zipple_table_id is not null and zipple_source_hash is not null and zipple_source_hash ~ '^[0-9a-f]{64}$' and zipple_guest_id is not null and partner_ticket_expires_at is not null and zipple_hash<>zipple_source_hash));
alter table grillad_private.connect_orders add column origin_guest_ref uuid;
create index grillad_connect_guest_ticket_idx on grillad_private.connect_table_pairs(zipple_guest_id,partner_ticket_expires_at) where zipple_guest_id is not null;
create function grillad_private.connect_pair_current(p_link uuid,p_ticket_hash text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare p grillad_private.connect_table_pairs%rowtype;l grillad_private.connect_links%rowtype;
begin
 select * into p from grillad_private.connect_table_pairs where link=p_link and zipple_hash=p_ticket_hash and enabled;
 if not found then return false;end if;
 -- Legacy direct partner pair contract is retained for isolated historical fixtures.
 if p.zipple_table_id is null then return true;end if;
 if p.partner_ticket_expires_at<=now() then return false;end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found then return false;end if;
 return exists(select 1 from public.zp_guest_sessions g
  join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
  join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
  join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
  join public.zp_organizations o on o.id=g.org_id and o.active
  where g.id=p.zipple_guest_id and g.expires_at>now() and z.id=p.zipple_table_id and z.org_id=l.zipple_org and z.site_id=l.zipple_site and z.qr_hash=p.zipple_source_hash and public.zp_operational_plan(g.org_id) is not null);
end $fn$;
revoke all on function grillad_private.connect_pair_current(uuid,text) from public,anon,authenticated;
create or replace function grillad_private.market_link(p_table text,p_link uuid) returns grillad_private.connect_links
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 if p_table is null or p_table!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found or not grillad_private.connect_active(l.id) or not grillad_private.connect_pair_current(l.id,p_table) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return l;
end $fn$;
create or replace function grillad_private.market_list(p_table text) returns jsonb
language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('partners',coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',s.name) order by s.name,l.id),'[]'::jsonb))
 from grillad_private.connect_table_pairs p join grillad_private.connect_links l on l.id=p.link join famille_core.locations s on s.id=l.site and s.organization_id=l.org
 where p.zipple_hash=p_table and p.enabled and grillad_private.connect_active(l.id) and grillad_private.connect_pair_current(l.id,p_table)
$fn$;
create function grillad_private.zipple_issue_ticket(p_guest_hash text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare source_row record;l record;ticket text;ticket_hash text;expiry timestamptz;n integer:=0;
begin
 if p_guest_hash is null or p_guest_hash!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 -- Identical scope constraints to ZIPPLE's existing zp_guest_menu; no client-provided table/label.
 select t.table_id,z.org_id,z.site_id,z.label,z.qr_hash,g.id as guest_id,g.expires_at into source_row
 from public.zp_guest_sessions g
 join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
 join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
 join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
 join public.zp_organizations o on o.id=g.org_id and o.active
 where g.token_hash=p_guest_hash and g.expires_at>now() and public.zp_operational_plan(g.org_id) is not null for update of g;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 if source_row.label is null or length(btrim(source_row.label)) not between 1 and 80 or source_row.label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 if (select count(distinct zipple_hash) from grillad_private.connect_table_pairs where zipple_guest_id=source_row.guest_id and partner_ticket_expires_at>now())>=10 then raise exception 'GRILLAD_TICKET_LIMIT' using errcode='22023';end if;
 expiry:=least(now()+interval '15 minutes',source_row.expires_at);
 ticket:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 ticket_hash:=encode(sha256(convert_to(ticket,'UTF8')),'hex');
 if exists(select 1 from public.zp_tables where qr_hash=ticket_hash) or exists(select 1 from grillad_private.connect_table_pairs where zipple_hash=ticket_hash) then raise exception 'GRILLAD_TICKET_COLLISION' using errcode='40001';end if;
 for l in select x.id,a.operator_id,a.partner_evidence from grillad_private.connect_links x
 join grillad_private.partner_approvals a on a.kind='zipple' and a.org=x.org and a.site=x.site and a.partner_org=x.zipple_org and a.partner_site=x.zipple_site
 where x.zipple_org=source_row.org_id and x.zipple_site=source_row.site_id and grillad_private.connect_active(x.id) order by x.id
 loop
  if not grillad_private.connect_pair_set(l.id,ticket_hash,l.operator_id,l.partner_evidence,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
  update grillad_private.connect_table_pairs set table_ref=source_row.table_id,verified_table_label=btrim(source_row.label),zipple_table_id=source_row.table_id,zipple_source_hash=source_row.qr_hash,zipple_guest_id=source_row.guest_id,partner_ticket_expires_at=expiry where link=l.id and zipple_hash=ticket_hash;
  n:=n+1;
 end loop;
 if n=0 then raise exception 'GRILLAD_PARTNER_UNAVAILABLE' using errcode='42501';end if;
 return jsonb_build_object('ticket',ticket,'expires_at',expiry,'partner_count',n);
end $fn$;
create function public.grillad_zipple_issue_ticket(p_guest_hash text) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.zipple_issue_ticket(p_guest_hash)$fn$;
revoke all on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) from public,anon,authenticated;
grant execute on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) to service_role;

-- C01: unify the duo QR with market routing and reject table-bound orders on legacy direct routes.
create or replace function grillad_private.connect_pair_check(p_hash text,p_zipple_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 perform grillad_private.market_link(p_zipple_hash,l.id);
 return jsonb_build_object('approved',true,'separate_orders',true,'separate_tenders',true,'link',l.id);
end $fn$;
create or replace function grillad_private.connect_public_status(p_hash text,p_order uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;o grillad_private.connect_orders%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 select * into o from grillad_private.connect_orders where id=p_order and link=l.id;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return jsonb_build_object('id',o.id,'status',o.status,'total',o.total,'target_ready_at',o.deadline_at,'target_not_guaranteed',true);
end $fn$;
-- Market calls the private functions after validating the table; direct public wrappers never disclose a bound order.
create or replace function public.grillad_connect_status(p_hash text,p_order uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_public_status(p_hash,p_order);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v;
end $fn$;
create or replace function public.grillad_connect_submit(p_hash text,p_order uuid,p_lines jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_submit(p_hash,p_order,p_lines);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v||grillad_private.connect_public_status(p_hash,p_order);
end $fn$;
-- Only existing owner/manager roles with an active site grant may be assigned. No finance rights are extended.
create table grillad_private.connect_assignments(
 org uuid not null,site uuid not null,order_id uuid not null,event uuid not null,assignee uuid,actor uuid not null,revision integer not null check(revision>0),created_at timestamptz not null default now(),
 primary key(order_id,revision),unique(order_id,event),foreign key(order_id,org,site) references grillad_private.connect_orders(id,org,site)
);
alter table grillad_private.connect_assignments enable row level security;
revoke all on grillad_private.connect_assignments from public,anon,authenticated;
create function grillad_private.connect_eligible(p_org uuid,p_site uuid,p_user uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $fn$
 select exists(select 1 from famille_core.memberships m join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=m.app_id and ra.organization_id=m.organization_id
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=m.app_id and ca.status='granted'
 join famille_core.applications a on a.id=m.app_id and a.code='grillad' and a.status='active'
 where m.user_id=p_user and m.organization_id=p_org and m.status='active' and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now()) and ((ra.role_code='owner' and ra.location_id is null) or (ra.role_code='manager' and ra.location_id=p_site))
 and exists(select 1 from famille_private.account_app_access g where g.user_id=m.user_id and g.app_code='grillad' and g.organization_id=p_org and (g.location_id is null or g.location_id=p_site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())))
$fn$;
revoke all on function grillad_private.connect_eligible(uuid,uuid,uuid) from public,anon,authenticated;
create function grillad_private.connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_assignments%rowtype;o grillad_private.connect_orders%rowtype;r text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null or p_revision is null or p_revision<0 or p_revision>=2147483647 then raise exception 'GRILLAD_ASSIGNMENT_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into o from grillad_private.connect_orders where id=p_order and org=p_org and site=p_site;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order and event=p_event;
 if found then
  if v.actor is distinct from auth.uid() or v.assignee is distinct from p_assignee or v.revision<>p_revision+1 then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
 end if;
 if o.status not in ('submitted','accepted','preparing','ready') then raise exception 'GRILLAD_STATUS' using errcode='22023';end if;
 if p_assignee is not null and not grillad_private.connect_eligible(p_org,p_site,p_assignee) then raise exception 'GRILLAD_ASSIGNMENT_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order order by revision desc limit 1;
 if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_ASSIGNMENT_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.connect_assignments(org,site,order_id,event,assignee,actor,revision) values(p_org,p_site,p_order,p_event,p_assignee,auth.uid(),p_revision+1) returning * into v;
 return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
end $fn$;
create function public.grillad_connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_assign(p_org,p_site,p_order,p_event,p_revision,p_assignee)$fn$;
revoke all on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) to authenticated;
-- Manager/owner preparation view uses stored order metadata, not current compatibility rules.
create function grillad_private.connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;v jsonb;links jsonb;summary jsonb;partners jsonb;total_rows bigint;lo timestamptz:=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala';hi timestamptz;
begin
 hi:=((lo at time zone 'Africa/Douala')+interval '1 day') at time zone 'Africa/Douala';
 r:=grillad_private.scope(p_org,p_site);
 if r='seller' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_offset is null or p_offset<0 or p_offset>1000000 or p_status is null or p_status not in ('all','active','overdue','submitted','accepted','preparing','ready','handed','refused','cancelled') then raise exception 'GRILLAD_QUEUE_FILTER' using errcode='22023';end if;
 select count(*) into total_rows from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status);
 select coalesce(jsonb_agg(to_jsonb(x) order by case when x.overdue then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then x.created_at end asc,x.created_at desc,x.id),'[]'::jsonb) into v from (
 select o.id,o.status,o.total,o.created_at,o.updated_at,o.link,z.name as partner_name,o.origin_table_label as table_label,(o.origin_table_ref is not null) as table_verified,greatest(0,floor(extract(epoch from (now()-o.created_at))/60))::bigint as elapsed_minutes,case when o.status in ('accepted','preparing','ready') then greatest(0,floor(extract(epoch from (now()-o.updated_at))/60))::bigint else null end as status_minutes,o.deadline_at,o.deadline_revision,(o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now()) as overdue,case when o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now() then floor(extract(epoch from (now()-o.deadline_at))/60)::bigint else null end as overdue_minutes,
 (select jsonb_build_object('revision',a.revision,'assignee',a.assignee,'eligible',a.assignee is not null and grillad_private.connect_eligible(o.org,o.site,a.assignee)) from grillad_private.connect_assignments a where a.order_id=o.id order by a.revision desc limit 1) assignment,
 (select coalesce(jsonb_agg(q.detail order by q.item,q.position),'[]'::jsonb) from (
 select m->>'item' item,0::bigint position,jsonb_build_object('primary_item',m->>'item','revision',m->'garnish_revision','sides',m->'garnish_sides') detail from jsonb_array_elements(o.request) m where m?'garnish_revision' and jsonb_typeof(m->'garnish_sides')='array'
 union all select m->>'item',g.n,jsonb_build_object('primary_item',m->>'item','revision',m->'garnish_revision','quantity',g.val->'qty','sides',coalesce((select jsonb_agg(a->'item') from jsonb_array_elements(g.val->'sides') a),'[]'::jsonb),'allocations',g.val->'sides') from jsonb_array_elements(o.request) m cross join lateral jsonb_array_elements(case when jsonb_typeof(m->'garnish_groups')='array' then m->'garnish_groups' else '[]'::jsonb end) with ordinality as g(val,n)
 ) q) compositions,(select coalesce(jsonb_agg(jsonb_build_object('item',c.item,'name',i.name,'qty',c.qty,'price',c.price,'attributes',coalesce((select x->'attributes' from jsonb_array_elements(o.request) x where x->>'item'=c.item::text limit 1),'{}'::jsonb))),'[]'::jsonb) from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item where c.order_id=o.id) lines
 from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status) order by case when o.status in ('submitted','accepted','preparing') and o.deadline_at<=now() then 0 else 1 end,case when o.status in ('submitted','accepted','preparing','ready') then 0 else 1 end, case when o.status in ('submitted','accepted','preparing','ready') then o.created_at end asc,o.created_at desc,o.id limit 100 offset p_offset) x;
 if r='owner' then select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'partner',z.name,'enabled',l.enabled,'available',grillad_private.connect_active(l.id),'grillad_approved',l.grillad_approved,'zipple_approved',l.zipple_approved,'expires_at',l.expires_at,'items',coalesce((select jsonb_agg(c.item order by c.item) from grillad_private.connect_catalog c where c.link=l.id),'[]'::jsonb)) order by z.name,l.id),'[]'::jsonb) into links from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site;end if;
 -- Queue counts use the complete point, independent of the 100-row display.
 select jsonb_build_object('submitted',count(*) filter(where status='submitted'),'accepted',count(*) filter(where status='accepted'),'preparing',count(*) filter(where status='preparing'),'ready',count(*) filter(where status='ready'),'pending_value',coalesce(sum(total) filter(where status in ('submitted','accepted','preparing','ready')),0),'oldest_pending_at',min(created_at) filter(where status='submitted'),'overdue',count(*) filter(where status in ('submitted','accepted','preparing') and deadline_at<=now())) into summary from grillad_private.connect_orders where org=p_org and site=p_site;
 -- Confirmed receipts are counted once by order, never by line and never as ZIPPLE revenue.
 select summary||jsonb_build_object('confirmed_today',count(*),'receipts_today',coalesce(sum(c.amount),0)) into summary from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed';
 select coalesce(jsonb_agg(to_jsonb(p) order by p.receipts_today desc,p.partner_name,p.link),'[]'::jsonb) into partners from (
 select l.id link,z.name partner_name,grillad_private.connect_active(l.id) active,
 (select count(*) from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and o.link=l.id and o.status in ('submitted','accepted','preparing','ready')) open_orders,
 (select coalesce(sum(c.amount),0) from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where o.link=l.id and c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed') receipts_today
 from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site) p;
 return jsonb_build_object('available',exists(select 1 from grillad_private.connect_links l where org=p_org and site=p_site and grillad_private.connect_active(l.id)),'orders',v,'links',coalesce(links,'[]'::jsonb),'summary',summary,'partners',partners,'offset',p_offset,'total_rows',total_rows,'has_more',p_offset+jsonb_array_length(v)<total_rows);
end $$;
create or replace function grillad_private.connect_list(p_org uuid,p_site uuid) returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,0,'all',null)$fn$;
create function public.grillad_connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,p_offset,p_status,p_link)$fn$;
revoke all on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) to authenticated;
create or replace function grillad_private.notice_feed(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;u uuid:=auth.uid();out jsonb;preferences jsonb;security_events jsonb:='[]'::jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r in ('owner','manager') then security_events:=coalesce(grillad_private.security_list(p_org,p_site)->'incidents','[]'::jsonb);end if;
 with all_events as (
 select 'event:'||e.id as id,case when action in ('sell','sell_basket') then 'sales' when action in ('prepare','adjust_stock') then 'stock' else 'cash' end as category,
 case when action in ('sell','sell_basket') then 'Vente confirmée' when action='prepare' then 'Préparation enregistrée' when action='adjust_stock' then 'Ajustement de stock enregistré' when action='cancel_expense' then 'Dépense annulée' when action='cash_recount_request' then 'Demande de recomptage enregistrée' when action='cash_recount_decide' then 'Décision de recomptage enregistrée' when action='close_cash' then 'Clôture de caisse enregistrée' else 'Dépense enregistrée' end as text,e.created_at at
 from grillad_private.events e where org=p_org and site=p_site and action in ('sell','sell_basket','prepare','adjust_stock','close_cash','expense','cancel_expense','cash_recount_request','cash_recount_decide') and (r<>'seller' or (e.actor=u and action in ('sell','sell_basket','prepare')))
 union all select 'zero-stock:'||i.id||':'||(now() at time zone 'Africa/Douala')::date,'stock','Article sans quantité disponible',((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') from grillad_private.items i where i.org=p_org and i.site=p_site and i.active and i.prepared>0 and i.prepared-i.sold-i.connect_reserved=0 and r<>'seller'
 union all select 'cash-gap:'||c.id,'cash','Écart de caisse à examiner',c.closed_at from grillad_private.cash c where c.org=p_org and c.site=p_site and c.closed_at is not null and c.counted<>c.expected and r<>'seller'
 union all select 'target:'||t.day,'target','Objectif de chiffre d’affaires atteint',t.day::timestamp at time zone 'Africa/Douala' from grillad_private.targets t where t.org=p_org and t.site=p_site and t.amount>0 and t.day=(now() at time zone 'Africa/Douala')::date and r<>'seller' and (select coalesce(sum(s.total),0) from grillad_private.sales s where s.org=p_org and s.site=p_site and s.cancelled_at is null and (s.created_at at time zone 'Africa/Douala')::date=t.day)>=t.amount
 union all select 'subscription:'||s.id||':'||s.ends_at::date,'subscription','Abonnement proche de son échéance',s.ends_at-interval '3 days' from famille_core.subscriptions s join famille_core.applications a on a.id=s.app_id where s.organization_id=p_org and a.code='grillad' and s.status='active' and s.ends_at between now() and now()+interval '3 days' and r='owner'
 union all select 'daily:'||service_day,'daily','Point journalier disponible',max(generated_at) from grillad_private.daily_summary where org=p_org and site=p_site and r<>'seller' group by service_day
 union all select 'attendance:'||a.id,'attendance','Pointage confirmé',a.received_at from grillad_private.attendance a where org=p_org and site=p_site and (r<>'seller' or a.actor=u)
 union all select 'correction:'||c.id,'attendance','Régularisation de pointage demandée',c.requested_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and (r<>'seller' or c.requester=u)
 union all select 'decision:'||c.id,'attendance',case when c.status='approved' then 'Régularisation approuvée' else 'Régularisation refusée' end,c.decided_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and c.status<>'pending' and (r<>'seller' or c.requester=u)
 union all select 'missing-arrival:'||m.id,'attendance','Arrivée manquante déclarée',m.requested_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-arrival-decision:'||m.id,'attendance','Décision arrivée manquante',m.decided_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'missing:'||m.id,'attendance','Départ manquant déclaré',m.requested_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-decision:'||m.id,'attendance',case when m.status='approved' then 'Départ manuel approuvé' else 'Départ manuel refusé' end,m.decided_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'connect:'||o.id,'connect','Commande GRILLAD Connect reçue',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||h.order_id||':'||h.event,'connect',case h.status when 'accepted' then 'Commande Connect acceptée' when 'preparing' then 'Commande Connect en préparation' when 'ready' then 'Commande Connect prête' when 'handed' then 'Commande Connect remise' when 'refused' then 'Commande Connect refusée' when 'cancelled' then 'Commande Connect annulée' else 'Statut GRILLAD Connect actualisé' end,h.created_at from grillad_private.connect_history h join grillad_private.connect_orders o on o.id=h.order_id where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||o.id||':overdue','connect','Commande Connect en retard',o.deadline_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()
 union all select 'connect:'||a.order_id||':assignment:'||a.event,'connect','Commande Connect attribuée',a.created_at from grillad_private.connect_assignments a join grillad_private.connect_orders o on o.id=a.order_id and o.org=a.org and o.site=a.site where a.org=p_org and a.site=p_site and a.assignee=u and r in ('owner','manager') and grillad_private.connect_eligible(p_org,p_site,u) and o.status in ('submitted','accepted','preparing','ready') and a.revision=(select max(a2.revision) from grillad_private.connect_assignments a2 where a2.order_id=a.order_id)
 union all select 'connect:'||o.id||':stock','connect','Stock ou prix à vérifier pour la commande Connect',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status='submitted' and exists(select 1 from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.order_id=o.id and (not i.active or i.price<>c.price or c.qty>i.prepared-i.sold-i.connect_reserved))
 union all select 'security:'||(i->>'id'),'security','Incident de sécurité signalé',(i->>'observed_at')::timestamptz from jsonb_array_elements(security_events) i where r<>'seller'
 ),recent as(select e.* from all_events e left join grillad_private.notice_preference p on p.org=p_org and p.site=p_site and p.actor=u and p.category=e.category where coalesce(p.enabled,true) order by e.at desc,e.id limit 100)
 select coalesce(jsonb_agg((jsonb_build_object('id',e.id,'category',e.category,'text',e.text,'at',e.at,'read',rr.read_at is not null)||case when e.category='connect' then coalesce((select jsonb_build_object('order_id',o.id,'partner_name',z.name,'destination','ZIPPLE Connect') from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and o.id::text=split_part(e.id,':',2) limit 1),'{}'::jsonb) else '{}'::jsonb end) order by e.at desc,e.id),'[]'::jsonb) into out from recent e left join grillad_private.notice_read rr on rr.org=p_org and rr.site=p_site and rr.actor=u and rr.notice_id=e.id;
 select coalesce(jsonb_object_agg(category,enabled),'{}'::jsonb) into preferences from grillad_private.notice_preference where org=p_org and site=p_site and actor=u;
 return jsonb_build_object('items',out,'preferences',preferences);
end $$;
commit;
 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  if jsonb_array_length(main->'garnish_groups') not between 1 and 10 or (main->>'garnish_revision')::bigint not between 1 and 2147483647 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  primary_id:=(main->>'item')::uuid;
  if primary_id is null or not exists(select 1 from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.link=p_link and i.org=p_org and i.site=p_site and i.id=primary_id and i.active and i.family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||primary_id,0));
  select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=primary_id order by revision desc limit 1;
  if v.revision is distinct from (main->>'garnish_revision')::integer then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
  main_qty:=0;
  for g in select value from jsonb_array_elements(main->'garnish_groups') loop
   groups_count:=groups_count+1;refs_count:=refs_count+1;
   if groups_count>10 or jsonb_typeof(g) is distinct from 'object' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
   if (select count(*) from jsonb_object_keys(g))<>2 or not(g?&array['qty','sides']) or jsonb_typeof(g->'qty') is distinct from 'number' or (g->>'qty') !~ '^[0-9]{1,4}
language plpgsql security definer set search_path=pg_catalog as $fn$
declare main jsonb;rule jsonb;side jsonb;primary_id uuid;side_id uuid;v grillad_private.garnish_rule_versions%rowtype;q bigint;actual bigint;seen uuid[]:='{}';
begin
 if (select count(*) from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides')<>1 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 select z into main from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides';
 if jsonb_typeof(main->'garnish_revision') is distinct from 'number' or jsonb_typeof(main->'garnish_sides') is distinct from 'array' or (main->>'garnish_revision') !~ '^[0-9]{1,10}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 if jsonb_array_length(main->'garnish_sides')>19 or (main->>'garnish_revision')::bigint not between 1 and 2147483647 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 primary_id:=(main->>'item')::uuid;q:=(main->>'qty')::bigint;
 if q is null or q not between 1 and 1000 or not exists(select 1 from grillad_private.items where org=p_org and site=p_site and id=primary_id and active and family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||primary_id,0));
 select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=primary_id order by revision desc limit 1;
 if v.revision is distinct from (main->>'garnish_revision')::integer then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
 for side in select value from jsonb_array_elements(main->'garnish_sides') loop
  if jsonb_typeof(side) is distinct from 'string' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  side_id:=(side#>>'{}')::uuid;
  if side_id=primary_id or side_id=any(seen) or not exists(select 1 from jsonb_array_elements(v.rules) e where (e->>'item')::uuid=side_id) or not exists(select 1 from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.link=p_link and i.org=p_org and i.site=p_site and i.id=side_id and i.active and i.family='Accompagnements') or (select count(*) from jsonb_array_elements(p_lines) z where z->>'item'=side_id::text)<>1 then raise exception 'GRILLAD_GARNISH_INCOMPATIBLE' using errcode='22023';end if;
  seen:=array_append(seen,side_id);
 end loop;
 for rule in select value from jsonb_array_elements(v.rules) loop
  actual:=0;
  if (rule->>'item')::uuid=any(seen) then select (z->>'qty')::bigint into actual from jsonb_array_elements(p_lines) z where z->>'item'=rule->>'item';end if;
  if actual is null or actual<q*(rule->>'min')::bigint or actual>q*(rule->>'max')::bigint then raise exception 'GRILLAD_GARNISH_QUANTITY' using errcode='22023';end if;
 end loop;
 -- Every composed line carries the price shown to the guest. No silent price change.
 for side in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(side->'quoted_price') is distinct from 'number' or not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=(side->>'item')::uuid and i.active and i.price::text=side->>'quoted_price') then raise exception 'GRILLAD_PRICE_OR_STOCK' using errcode='22023';end if;
 end loop;
 -- Explicit compositions use only their own lines; no ambiguous allocation of extra quantities.
 if jsonb_array_length(p_lines)<>1+cardinality(seen) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
end $fn$;
revoke all on function grillad_private.validate_qr_garnish(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
create or replace function grillad_private.connect_public_catalog(p_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;v jsonb;
begin
 l:=grillad_private.connect_qr(p_hash);
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'family',i.family,'price',i.price,'available',i.prepared-i.sold-i.connect_reserved>0,'variant_revision',coalesce(vr.revision,0),'attributes',coalesce(vr.attributes,'{}'::jsonb),'garnish_revision',coalesce(gr.revision,0),'garnish_options',coalesce((select jsonb_agg(jsonb_build_object('item',case when exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements') then e->>'item' else null end,'min',e->'min','max',e->'max','published',exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements')) order by e->>'item') from jsonb_array_elements(gr.rules) e),'[]'::jsonb)) order by i.name),'[]'::jsonb) into v from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site left join grillad_private.menu_variants vr on vr.item=i.id and vr.org=i.org and vr.site=i.site left join lateral (select revision,rules from grillad_private.garnish_rule_versions g where g.org=i.org and g.site=i.site and g.primary_item=i.id order by revision desc limit 1) gr on true where c.link=l.id and i.active;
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
 -- Explicit composition metadata is attached only to its primary line. Legacy independent orders remain unchanged.
 if exists(select 1 from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides') then
  perform grillad_private.validate_qr_garnish(l.id,l.org,l.site,p_lines);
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
-- Trusted market QR provenance. Store an opaque internal table reference, never expose QR hashes.
alter table grillad_private.connect_table_pairs add column table_ref uuid not null default gen_random_uuid(), add column verified_table_label text check(verified_table_label is null or (length(btrim(verified_table_label)) between 1 and 80 and verified_table_label !~ '[[:cntrl:]]'));
alter table grillad_private.connect_orders add column origin_table_ref uuid, add column origin_table_label text;
create or replace function grillad_private.market_request(p_table text,p_link uuid,p_action text,p_order uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype; pair grillad_private.connect_table_pairs%rowtype; old grillad_private.connect_orders%rowtype; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 l:=grillad_private.market_link(p_table,p_link);
 select * into pair from grillad_private.connect_table_pairs where link=l.id and zipple_hash=p_table and enabled;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 case p_action
 when 'catalog' then
  result:=grillad_private.connect_public_catalog(l.token_hash);
  if pair.zipple_guest_id is not null then result:=result||jsonb_build_object('resume_scope',encode(sha256(convert_to('grillad-guest-resume:'||pair.zipple_guest_id::text||':'||l.id::text,'UTF8')),'hex'));end if;
  return result;
 when 'design' then return grillad_private.menu_design_public(l.token_hash);
 when 'submit' then
  perform pg_advisory_xact_lock(hashtextextended(l.org::text||':'||l.site::text,0));
  select * into old from grillad_private.connect_orders where id=p_order;
  if found and (old.link<>l.id or old.origin_table_ref is distinct from pair.table_ref or old.origin_guest_ref is distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  result:=grillad_private.connect_submit(l.token_hash,p_order,p_lines);
  if old.id is null then update grillad_private.connect_orders set origin_table_ref=pair.table_ref,origin_table_label=pair.verified_table_label,origin_guest_ref=pair.zipple_guest_id where id=p_order and link=l.id;end if;
  return result||grillad_private.connect_public_status(l.token_hash,p_order);
 when 'status' then
  if not exists(select 1 from grillad_private.connect_orders where id=p_order and link=l.id and origin_table_ref=pair.table_ref and origin_guest_ref is not distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  return grillad_private.connect_public_status(l.token_hash,p_order);
 else raise exception 'MARKET_ACTION' using errcode='22023';
 end case;
end $fn$;
-- Only trusted bilateral provisioning may set the verified label; never a guest or seller.
create function grillad_private.connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 update grillad_private.connect_table_pairs set verified_table_label=btrim(p_label) where link=p_link and zipple_hash=p_table and proof_hash=p_proof and enabled and grillad_private.connect_active(p_link);
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return true;
end $fn$;
create function public.grillad_connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_table_label(p_link,p_table,p_proof,p_label)$fn$;
revoke all on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) from public,anon,authenticated;
grant execute on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) to service_role;

-- Explicit owner-configured target from submission to readiness; no invented default or retroactive deadline.
create table grillad_private.connect_deadline_versions(
 org uuid not null,site uuid not null,revision integer not null check(revision>0),minutes integer check(minutes between 1 and 240),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site)
);
alter table grillad_private.connect_deadline_versions enable row level security;
revoke all on grillad_private.connect_deadline_versions from public,anon,authenticated;
alter table grillad_private.connect_orders add column deadline_at timestamptz, add column deadline_revision integer,
 add constraint connect_deadline_version_fk foreign key(org,site,deadline_revision) references grillad_private.connect_deadline_versions(org,site,revision),
 add constraint connect_deadline_shape check(deadline_at is null or (deadline_revision is not null and deadline_at>created_at));
create function grillad_private.connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.connect_deadline_versions%rowtype;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or p_revision>=2147483647 or (p_minutes is not null and p_minutes not between 1 and 240) then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_DEADLINE_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.connect_deadline_versions(org,site,revision,minutes,changed_by) values(p_org,p_site,p_revision+1,p_minutes,auth.uid()) returning * into v;
 else
  if p_minutes is not null then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
 end if;
 return jsonb_build_object('revision',coalesce(v.revision,0),'minutes',v.minutes,'enabled',v.minutes is not null,'prospective_only',true);
end $fn$;
create function public.grillad_connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_deadline_policy(p_org,p_site,p_revision,p_minutes)$fn$;
revoke all on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) to authenticated;
create function grillad_private.connect_freeze_deadline() returns trigger language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_deadline_versions%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.org::text||':'||new.site::text,0));
 select * into v from grillad_private.connect_deadline_versions where org=new.org and site=new.site order by revision desc limit 1;
 new.deadline_revision:=v.revision;
 new.deadline_at:=case when v.minutes is not null then new.created_at+make_interval(mins=>v.minutes) else null end;
 return new;
end $fn$;
revoke all on function grillad_private.connect_freeze_deadline() from public,anon,authenticated;
create trigger connect_freeze_deadline before insert on grillad_private.connect_orders for each row execute function grillad_private.connect_freeze_deadline();

-- Trusted provisioning contract: bind table and verified label atomically through existing bilateral service.
create function public.grillad_connect_provision_table(p_link uuid,p_zipple_hash text,p_operator uuid,p_proof text,p_label text) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_zipple_hash,0));
 if not grillad_private.connect_pair_set(p_link,p_zipple_hash,p_operator,p_proof,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return grillad_private.connect_table_label(p_link,p_zipple_hash,p_proof,p_label);
end $fn$;
revoke all on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) to service_role;

-- C01 R2: actual ZIPPLE table and guest-session registries are the authority.
-- A separate short-lived ticket is returned only to the trusted ZIPPLE service.
-- The source table QR and ZIPPLE guest credential never cross the partner boundary.
alter table grillad_private.connect_table_pairs
 add column zipple_table_id uuid, add column zipple_source_hash text, add column zipple_guest_id uuid,
 add column partner_ticket_expires_at timestamptz,
 add constraint connect_registry_ticket_shape check(
 (zipple_table_id is null and zipple_source_hash is null and zipple_guest_id is null and partner_ticket_expires_at is null) or
 (zipple_table_id is not null and zipple_source_hash is not null and zipple_source_hash ~ '^[0-9a-f]{64}$' and zipple_guest_id is not null and partner_ticket_expires_at is not null and zipple_hash<>zipple_source_hash));
alter table grillad_private.connect_orders add column origin_guest_ref uuid;
create index grillad_connect_guest_ticket_idx on grillad_private.connect_table_pairs(zipple_guest_id,partner_ticket_expires_at) where zipple_guest_id is not null;
create function grillad_private.connect_pair_current(p_link uuid,p_ticket_hash text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare p grillad_private.connect_table_pairs%rowtype;l grillad_private.connect_links%rowtype;
begin
 select * into p from grillad_private.connect_table_pairs where link=p_link and zipple_hash=p_ticket_hash and enabled;
 if not found then return false;end if;
 -- Legacy direct partner pair contract is retained for isolated historical fixtures.
 if p.zipple_table_id is null then return true;end if;
 if p.partner_ticket_expires_at<=now() then return false;end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found then return false;end if;
 return exists(select 1 from public.zp_guest_sessions g
  join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
  join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
  join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
  join public.zp_organizations o on o.id=g.org_id and o.active
  where g.id=p.zipple_guest_id and g.expires_at>now() and z.id=p.zipple_table_id and z.org_id=l.zipple_org and z.site_id=l.zipple_site and z.qr_hash=p.zipple_source_hash and public.zp_operational_plan(g.org_id) is not null);
end $fn$;
revoke all on function grillad_private.connect_pair_current(uuid,text) from public,anon,authenticated;
create or replace function grillad_private.market_link(p_table text,p_link uuid) returns grillad_private.connect_links
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 if p_table is null or p_table!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found or not grillad_private.connect_active(l.id) or not grillad_private.connect_pair_current(l.id,p_table) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return l;
end $fn$;
create or replace function grillad_private.market_list(p_table text) returns jsonb
language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('partners',coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',s.name) order by s.name,l.id),'[]'::jsonb))
 from grillad_private.connect_table_pairs p join grillad_private.connect_links l on l.id=p.link join famille_core.locations s on s.id=l.site and s.organization_id=l.org
 where p.zipple_hash=p_table and p.enabled and grillad_private.connect_active(l.id) and grillad_private.connect_pair_current(l.id,p_table)
$fn$;
create function grillad_private.zipple_issue_ticket(p_guest_hash text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare source_row record;l record;ticket text;ticket_hash text;expiry timestamptz;n integer:=0;
begin
 if p_guest_hash is null or p_guest_hash!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 -- Identical scope constraints to ZIPPLE's existing zp_guest_menu; no client-provided table/label.
 select t.table_id,z.org_id,z.site_id,z.label,z.qr_hash,g.id as guest_id,g.expires_at into source_row
 from public.zp_guest_sessions g
 join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
 join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
 join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
 join public.zp_organizations o on o.id=g.org_id and o.active
 where g.token_hash=p_guest_hash and g.expires_at>now() and public.zp_operational_plan(g.org_id) is not null for update of g;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 if source_row.label is null or length(btrim(source_row.label)) not between 1 and 80 or source_row.label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 if (select count(distinct zipple_hash) from grillad_private.connect_table_pairs where zipple_guest_id=source_row.guest_id and partner_ticket_expires_at>now())>=10 then raise exception 'GRILLAD_TICKET_LIMIT' using errcode='22023';end if;
 expiry:=least(now()+interval '15 minutes',source_row.expires_at);
 ticket:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 ticket_hash:=encode(sha256(convert_to(ticket,'UTF8')),'hex');
 if exists(select 1 from public.zp_tables where qr_hash=ticket_hash) or exists(select 1 from grillad_private.connect_table_pairs where zipple_hash=ticket_hash) then raise exception 'GRILLAD_TICKET_COLLISION' using errcode='40001';end if;
 for l in select x.id,a.operator_id,a.partner_evidence from grillad_private.connect_links x
 join grillad_private.partner_approvals a on a.kind='zipple' and a.org=x.org and a.site=x.site and a.partner_org=x.zipple_org and a.partner_site=x.zipple_site
 where x.zipple_org=source_row.org_id and x.zipple_site=source_row.site_id and grillad_private.connect_active(x.id) order by x.id
 loop
  if not grillad_private.connect_pair_set(l.id,ticket_hash,l.operator_id,l.partner_evidence,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
  update grillad_private.connect_table_pairs set table_ref=source_row.table_id,verified_table_label=btrim(source_row.label),zipple_table_id=source_row.table_id,zipple_source_hash=source_row.qr_hash,zipple_guest_id=source_row.guest_id,partner_ticket_expires_at=expiry where link=l.id and zipple_hash=ticket_hash;
  n:=n+1;
 end loop;
 if n=0 then raise exception 'GRILLAD_PARTNER_UNAVAILABLE' using errcode='42501';end if;
 return jsonb_build_object('ticket',ticket,'expires_at',expiry,'partner_count',n);
end $fn$;
create function public.grillad_zipple_issue_ticket(p_guest_hash text) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.zipple_issue_ticket(p_guest_hash)$fn$;
revoke all on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) from public,anon,authenticated;
grant execute on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) to service_role;

-- C01: unify the duo QR with market routing and reject table-bound orders on legacy direct routes.
create or replace function grillad_private.connect_pair_check(p_hash text,p_zipple_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 perform grillad_private.market_link(p_zipple_hash,l.id);
 return jsonb_build_object('approved',true,'separate_orders',true,'separate_tenders',true,'link',l.id);
end $fn$;
create or replace function grillad_private.connect_public_status(p_hash text,p_order uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;o grillad_private.connect_orders%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 select * into o from grillad_private.connect_orders where id=p_order and link=l.id;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return jsonb_build_object('id',o.id,'status',o.status,'total',o.total,'target_ready_at',o.deadline_at,'target_not_guaranteed',true);
end $fn$;
-- Market calls the private functions after validating the table; direct public wrappers never disclose a bound order.
create or replace function public.grillad_connect_status(p_hash text,p_order uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_public_status(p_hash,p_order);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v;
end $fn$;
create or replace function public.grillad_connect_submit(p_hash text,p_order uuid,p_lines jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_submit(p_hash,p_order,p_lines);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v||grillad_private.connect_public_status(p_hash,p_order);
end $fn$;
-- Only existing owner/manager roles with an active site grant may be assigned. No finance rights are extended.
create table grillad_private.connect_assignments(
 org uuid not null,site uuid not null,order_id uuid not null,event uuid not null,assignee uuid,actor uuid not null,revision integer not null check(revision>0),created_at timestamptz not null default now(),
 primary key(order_id,revision),unique(order_id,event),foreign key(order_id,org,site) references grillad_private.connect_orders(id,org,site)
);
alter table grillad_private.connect_assignments enable row level security;
revoke all on grillad_private.connect_assignments from public,anon,authenticated;
create function grillad_private.connect_eligible(p_org uuid,p_site uuid,p_user uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $fn$
 select exists(select 1 from famille_core.memberships m join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=m.app_id and ra.organization_id=m.organization_id
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=m.app_id and ca.status='granted'
 join famille_core.applications a on a.id=m.app_id and a.code='grillad' and a.status='active'
 where m.user_id=p_user and m.organization_id=p_org and m.status='active' and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now()) and ((ra.role_code='owner' and ra.location_id is null) or (ra.role_code='manager' and ra.location_id=p_site))
 and exists(select 1 from famille_private.account_app_access g where g.user_id=m.user_id and g.app_code='grillad' and g.organization_id=p_org and (g.location_id is null or g.location_id=p_site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())))
$fn$;
revoke all on function grillad_private.connect_eligible(uuid,uuid,uuid) from public,anon,authenticated;
create function grillad_private.connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_assignments%rowtype;o grillad_private.connect_orders%rowtype;r text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null or p_revision is null or p_revision<0 or p_revision>=2147483647 then raise exception 'GRILLAD_ASSIGNMENT_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into o from grillad_private.connect_orders where id=p_order and org=p_org and site=p_site;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order and event=p_event;
 if found then
  if v.actor is distinct from auth.uid() or v.assignee is distinct from p_assignee or v.revision<>p_revision+1 then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
 end if;
 if o.status not in ('submitted','accepted','preparing','ready') then raise exception 'GRILLAD_STATUS' using errcode='22023';end if;
 if p_assignee is not null and not grillad_private.connect_eligible(p_org,p_site,p_assignee) then raise exception 'GRILLAD_ASSIGNMENT_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order order by revision desc limit 1;
 if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_ASSIGNMENT_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.connect_assignments(org,site,order_id,event,assignee,actor,revision) values(p_org,p_site,p_order,p_event,p_assignee,auth.uid(),p_revision+1) returning * into v;
 return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
end $fn$;
create function public.grillad_connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_assign(p_org,p_site,p_order,p_event,p_revision,p_assignee)$fn$;
revoke all on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) to authenticated;
-- Manager/owner preparation view uses stored order metadata, not current compatibility rules.
create function grillad_private.connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;v jsonb;links jsonb;summary jsonb;partners jsonb;total_rows bigint;lo timestamptz:=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala';hi timestamptz;
begin
 hi:=((lo at time zone 'Africa/Douala')+interval '1 day') at time zone 'Africa/Douala';
 r:=grillad_private.scope(p_org,p_site);
 if r='seller' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_offset is null or p_offset<0 or p_offset>1000000 or p_status is null or p_status not in ('all','active','overdue','submitted','accepted','preparing','ready','handed','refused','cancelled') then raise exception 'GRILLAD_QUEUE_FILTER' using errcode='22023';end if;
 select count(*) into total_rows from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status);
 select coalesce(jsonb_agg(to_jsonb(x) order by case when x.overdue then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then x.created_at end asc,x.created_at desc,x.id),'[]'::jsonb) into v from (
 select o.id,o.status,o.total,o.created_at,o.updated_at,o.link,z.name as partner_name,o.origin_table_label as table_label,(o.origin_table_ref is not null) as table_verified,greatest(0,floor(extract(epoch from (now()-o.created_at))/60))::bigint as elapsed_minutes,case when o.status in ('accepted','preparing','ready') then greatest(0,floor(extract(epoch from (now()-o.updated_at))/60))::bigint else null end as status_minutes,o.deadline_at,o.deadline_revision,(o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now()) as overdue,case when o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now() then floor(extract(epoch from (now()-o.deadline_at))/60)::bigint else null end as overdue_minutes,
 (select jsonb_build_object('revision',a.revision,'assignee',a.assignee,'eligible',a.assignee is not null and grillad_private.connect_eligible(o.org,o.site,a.assignee)) from grillad_private.connect_assignments a where a.order_id=o.id order by a.revision desc limit 1) assignment,
 (select coalesce(jsonb_agg(jsonb_build_object('primary_item',m->>'item','revision',m->'garnish_revision','sides',m->'garnish_sides') order by m->>'item'),'[]'::jsonb) from jsonb_array_elements(o.request) m where m?'garnish_revision' and jsonb_typeof(m->'garnish_sides')='array') compositions,(select coalesce(jsonb_agg(jsonb_build_object('item',c.item,'name',i.name,'qty',c.qty,'price',c.price,'attributes',coalesce((select x->'attributes' from jsonb_array_elements(o.request) x where x->>'item'=c.item::text limit 1),'{}'::jsonb))),'[]'::jsonb) from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item where c.order_id=o.id) lines
 from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status) order by case when o.status in ('submitted','accepted','preparing') and o.deadline_at<=now() then 0 else 1 end,case when o.status in ('submitted','accepted','preparing','ready') then 0 else 1 end, case when o.status in ('submitted','accepted','preparing','ready') then o.created_at end asc,o.created_at desc,o.id limit 100 offset p_offset) x;
 if r='owner' then select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'partner',z.name,'enabled',l.enabled,'available',grillad_private.connect_active(l.id),'grillad_approved',l.grillad_approved,'zipple_approved',l.zipple_approved,'expires_at',l.expires_at,'items',coalesce((select jsonb_agg(c.item order by c.item) from grillad_private.connect_catalog c where c.link=l.id),'[]'::jsonb)) order by z.name,l.id),'[]'::jsonb) into links from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site;end if;
 -- Queue counts use the complete point, independent of the 100-row display.
 select jsonb_build_object('submitted',count(*) filter(where status='submitted'),'accepted',count(*) filter(where status='accepted'),'preparing',count(*) filter(where status='preparing'),'ready',count(*) filter(where status='ready'),'pending_value',coalesce(sum(total) filter(where status in ('submitted','accepted','preparing','ready')),0),'oldest_pending_at',min(created_at) filter(where status='submitted'),'overdue',count(*) filter(where status in ('submitted','accepted','preparing') and deadline_at<=now())) into summary from grillad_private.connect_orders where org=p_org and site=p_site;
 -- Confirmed receipts are counted once by order, never by line and never as ZIPPLE revenue.
 select summary||jsonb_build_object('confirmed_today',count(*),'receipts_today',coalesce(sum(c.amount),0)) into summary from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed';
 select coalesce(jsonb_agg(to_jsonb(p) order by p.receipts_today desc,p.partner_name,p.link),'[]'::jsonb) into partners from (
 select l.id link,z.name partner_name,grillad_private.connect_active(l.id) active,
 (select count(*) from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and o.link=l.id and o.status in ('submitted','accepted','preparing','ready')) open_orders,
 (select coalesce(sum(c.amount),0) from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where o.link=l.id and c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed') receipts_today
 from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site) p;
 return jsonb_build_object('available',exists(select 1 from grillad_private.connect_links l where org=p_org and site=p_site and grillad_private.connect_active(l.id)),'orders',v,'links',coalesce(links,'[]'::jsonb),'summary',summary,'partners',partners,'offset',p_offset,'total_rows',total_rows,'has_more',p_offset+jsonb_array_length(v)<total_rows);
end $$;
create or replace function grillad_private.connect_list(p_org uuid,p_site uuid) returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,0,'all',null)$fn$;
create function public.grillad_connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,p_offset,p_status,p_link)$fn$;
revoke all on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) to authenticated;
create or replace function grillad_private.notice_feed(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;u uuid:=auth.uid();out jsonb;preferences jsonb;security_events jsonb:='[]'::jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r in ('owner','manager') then security_events:=coalesce(grillad_private.security_list(p_org,p_site)->'incidents','[]'::jsonb);end if;
 with all_events as (
 select 'event:'||e.id as id,case when action in ('sell','sell_basket') then 'sales' when action in ('prepare','adjust_stock') then 'stock' else 'cash' end as category,
 case when action in ('sell','sell_basket') then 'Vente confirmée' when action='prepare' then 'Préparation enregistrée' when action='adjust_stock' then 'Ajustement de stock enregistré' when action='cancel_expense' then 'Dépense annulée' when action='cash_recount_request' then 'Demande de recomptage enregistrée' when action='cash_recount_decide' then 'Décision de recomptage enregistrée' when action='close_cash' then 'Clôture de caisse enregistrée' else 'Dépense enregistrée' end as text,e.created_at at
 from grillad_private.events e where org=p_org and site=p_site and action in ('sell','sell_basket','prepare','adjust_stock','close_cash','expense','cancel_expense','cash_recount_request','cash_recount_decide') and (r<>'seller' or (e.actor=u and action in ('sell','sell_basket','prepare')))
 union all select 'zero-stock:'||i.id||':'||(now() at time zone 'Africa/Douala')::date,'stock','Article sans quantité disponible',((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') from grillad_private.items i where i.org=p_org and i.site=p_site and i.active and i.prepared>0 and i.prepared-i.sold-i.connect_reserved=0 and r<>'seller'
 union all select 'cash-gap:'||c.id,'cash','Écart de caisse à examiner',c.closed_at from grillad_private.cash c where c.org=p_org and c.site=p_site and c.closed_at is not null and c.counted<>c.expected and r<>'seller'
 union all select 'target:'||t.day,'target','Objectif de chiffre d’affaires atteint',t.day::timestamp at time zone 'Africa/Douala' from grillad_private.targets t where t.org=p_org and t.site=p_site and t.amount>0 and t.day=(now() at time zone 'Africa/Douala')::date and r<>'seller' and (select coalesce(sum(s.total),0) from grillad_private.sales s where s.org=p_org and s.site=p_site and s.cancelled_at is null and (s.created_at at time zone 'Africa/Douala')::date=t.day)>=t.amount
 union all select 'subscription:'||s.id||':'||s.ends_at::date,'subscription','Abonnement proche de son échéance',s.ends_at-interval '3 days' from famille_core.subscriptions s join famille_core.applications a on a.id=s.app_id where s.organization_id=p_org and a.code='grillad' and s.status='active' and s.ends_at between now() and now()+interval '3 days' and r='owner'
 union all select 'daily:'||service_day,'daily','Point journalier disponible',max(generated_at) from grillad_private.daily_summary where org=p_org and site=p_site and r<>'seller' group by service_day
 union all select 'attendance:'||a.id,'attendance','Pointage confirmé',a.received_at from grillad_private.attendance a where org=p_org and site=p_site and (r<>'seller' or a.actor=u)
 union all select 'correction:'||c.id,'attendance','Régularisation de pointage demandée',c.requested_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and (r<>'seller' or c.requester=u)
 union all select 'decision:'||c.id,'attendance',case when c.status='approved' then 'Régularisation approuvée' else 'Régularisation refusée' end,c.decided_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and c.status<>'pending' and (r<>'seller' or c.requester=u)
 union all select 'missing-arrival:'||m.id,'attendance','Arrivée manquante déclarée',m.requested_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-arrival-decision:'||m.id,'attendance','Décision arrivée manquante',m.decided_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'missing:'||m.id,'attendance','Départ manquant déclaré',m.requested_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-decision:'||m.id,'attendance',case when m.status='approved' then 'Départ manuel approuvé' else 'Départ manuel refusé' end,m.decided_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'connect:'||o.id,'connect','Commande GRILLAD Connect reçue',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||h.order_id||':'||h.event,'connect',case h.status when 'accepted' then 'Commande Connect acceptée' when 'preparing' then 'Commande Connect en préparation' when 'ready' then 'Commande Connect prête' when 'handed' then 'Commande Connect remise' when 'refused' then 'Commande Connect refusée' when 'cancelled' then 'Commande Connect annulée' else 'Statut GRILLAD Connect actualisé' end,h.created_at from grillad_private.connect_history h join grillad_private.connect_orders o on o.id=h.order_id where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||o.id||':overdue','connect','Commande Connect en retard',o.deadline_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()
 union all select 'connect:'||a.order_id||':assignment:'||a.event,'connect','Commande Connect attribuée',a.created_at from grillad_private.connect_assignments a join grillad_private.connect_orders o on o.id=a.order_id and o.org=a.org and o.site=a.site where a.org=p_org and a.site=p_site and a.assignee=u and r in ('owner','manager') and grillad_private.connect_eligible(p_org,p_site,u) and o.status in ('submitted','accepted','preparing','ready') and a.revision=(select max(a2.revision) from grillad_private.connect_assignments a2 where a2.order_id=a.order_id)
 union all select 'connect:'||o.id||':stock','connect','Stock ou prix à vérifier pour la commande Connect',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status='submitted' and exists(select 1 from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.order_id=o.id and (not i.active or i.price<>c.price or c.qty>i.prepared-i.sold-i.connect_reserved))
 union all select 'security:'||(i->>'id'),'security','Incident de sécurité signalé',(i->>'observed_at')::timestamptz from jsonb_array_elements(security_events) i where r<>'seller'
 ),recent as(select e.* from all_events e left join grillad_private.notice_preference p on p.org=p_org and p.site=p_site and p.actor=u and p.category=e.category where coalesce(p.enabled,true) order by e.at desc,e.id limit 100)
 select coalesce(jsonb_agg((jsonb_build_object('id',e.id,'category',e.category,'text',e.text,'at',e.at,'read',rr.read_at is not null)||case when e.category='connect' then coalesce((select jsonb_build_object('order_id',o.id,'partner_name',z.name,'destination','ZIPPLE Connect') from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and o.id::text=split_part(e.id,':',2) limit 1),'{}'::jsonb) else '{}'::jsonb end) order by e.at desc,e.id),'[]'::jsonb) into out from recent e left join grillad_private.notice_read rr on rr.org=p_org and rr.site=p_site and rr.actor=u and rr.notice_id=e.id;
 select coalesce(jsonb_object_agg(category,enabled),'{}'::jsonb) into preferences from grillad_private.notice_preference where org=p_org and site=p_site and actor=u;
 return jsonb_build_object('items',out,'preferences',preferences);
end $$;
commit;
 or jsonb_typeof(g->'sides') is distinct from 'array' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
   gqty:=(g->>'qty')::bigint;main_qty:=main_qty+gqty;seen:='{}';
   if gqty not between 1 and 1000 or main_qty>1000 or jsonb_array_length(g->'sides')>19 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
   for a in select value from jsonb_array_elements(g->'sides') loop
    refs_count:=refs_count+1;
    if refs_count>20 or jsonb_typeof(a) is distinct from 'object' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
    if (select count(*) from jsonb_object_keys(a))<>2 or not(a?&array['item','qty']) or jsonb_typeof(a->'item') is distinct from 'string' or jsonb_typeof(a->'qty') is distinct from 'number' or (a->>'qty') !~ '^[0-9]{1,4}
language plpgsql security definer set search_path=pg_catalog as $fn$
declare main jsonb;rule jsonb;side jsonb;primary_id uuid;side_id uuid;v grillad_private.garnish_rule_versions%rowtype;q bigint;actual bigint;seen uuid[]:='{}';
begin
 if (select count(*) from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides')<>1 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 select z into main from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides';
 if jsonb_typeof(main->'garnish_revision') is distinct from 'number' or jsonb_typeof(main->'garnish_sides') is distinct from 'array' or (main->>'garnish_revision') !~ '^[0-9]{1,10}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 if jsonb_array_length(main->'garnish_sides')>19 or (main->>'garnish_revision')::bigint not between 1 and 2147483647 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 primary_id:=(main->>'item')::uuid;q:=(main->>'qty')::bigint;
 if q is null or q not between 1 and 1000 or not exists(select 1 from grillad_private.items where org=p_org and site=p_site and id=primary_id and active and family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||primary_id,0));
 select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=primary_id order by revision desc limit 1;
 if v.revision is distinct from (main->>'garnish_revision')::integer then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
 for side in select value from jsonb_array_elements(main->'garnish_sides') loop
  if jsonb_typeof(side) is distinct from 'string' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  side_id:=(side#>>'{}')::uuid;
  if side_id=primary_id or side_id=any(seen) or not exists(select 1 from jsonb_array_elements(v.rules) e where (e->>'item')::uuid=side_id) or not exists(select 1 from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.link=p_link and i.org=p_org and i.site=p_site and i.id=side_id and i.active and i.family='Accompagnements') or (select count(*) from jsonb_array_elements(p_lines) z where z->>'item'=side_id::text)<>1 then raise exception 'GRILLAD_GARNISH_INCOMPATIBLE' using errcode='22023';end if;
  seen:=array_append(seen,side_id);
 end loop;
 for rule in select value from jsonb_array_elements(v.rules) loop
  actual:=0;
  if (rule->>'item')::uuid=any(seen) then select (z->>'qty')::bigint into actual from jsonb_array_elements(p_lines) z where z->>'item'=rule->>'item';end if;
  if actual is null or actual<q*(rule->>'min')::bigint or actual>q*(rule->>'max')::bigint then raise exception 'GRILLAD_GARNISH_QUANTITY' using errcode='22023';end if;
 end loop;
 -- Every composed line carries the price shown to the guest. No silent price change.
 for side in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(side->'quoted_price') is distinct from 'number' or not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=(side->>'item')::uuid and i.active and i.price::text=side->>'quoted_price') then raise exception 'GRILLAD_PRICE_OR_STOCK' using errcode='22023';end if;
 end loop;
 -- Explicit compositions use only their own lines; no ambiguous allocation of extra quantities.
 if jsonb_array_length(p_lines)<>1+cardinality(seen) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
end $fn$;
revoke all on function grillad_private.validate_qr_garnish(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
create or replace function grillad_private.connect_public_catalog(p_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;v jsonb;
begin
 l:=grillad_private.connect_qr(p_hash);
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'family',i.family,'price',i.price,'available',i.prepared-i.sold-i.connect_reserved>0,'variant_revision',coalesce(vr.revision,0),'attributes',coalesce(vr.attributes,'{}'::jsonb),'garnish_revision',coalesce(gr.revision,0),'garnish_options',coalesce((select jsonb_agg(jsonb_build_object('item',case when exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements') then e->>'item' else null end,'min',e->'min','max',e->'max','published',exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements')) order by e->>'item') from jsonb_array_elements(gr.rules) e),'[]'::jsonb)) order by i.name),'[]'::jsonb) into v from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site left join grillad_private.menu_variants vr on vr.item=i.id and vr.org=i.org and vr.site=i.site left join lateral (select revision,rules from grillad_private.garnish_rule_versions g where g.org=i.org and g.site=i.site and g.primary_item=i.id order by revision desc limit 1) gr on true where c.link=l.id and i.active;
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
 -- Explicit composition metadata is attached only to its primary line. Legacy independent orders remain unchanged.
 if exists(select 1 from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides') then
  perform grillad_private.validate_qr_garnish(l.id,l.org,l.site,p_lines);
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
-- Trusted market QR provenance. Store an opaque internal table reference, never expose QR hashes.
alter table grillad_private.connect_table_pairs add column table_ref uuid not null default gen_random_uuid(), add column verified_table_label text check(verified_table_label is null or (length(btrim(verified_table_label)) between 1 and 80 and verified_table_label !~ '[[:cntrl:]]'));
alter table grillad_private.connect_orders add column origin_table_ref uuid, add column origin_table_label text;
create or replace function grillad_private.market_request(p_table text,p_link uuid,p_action text,p_order uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype; pair grillad_private.connect_table_pairs%rowtype; old grillad_private.connect_orders%rowtype; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 l:=grillad_private.market_link(p_table,p_link);
 select * into pair from grillad_private.connect_table_pairs where link=l.id and zipple_hash=p_table and enabled;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 case p_action
 when 'catalog' then
  result:=grillad_private.connect_public_catalog(l.token_hash);
  if pair.zipple_guest_id is not null then result:=result||jsonb_build_object('resume_scope',encode(sha256(convert_to('grillad-guest-resume:'||pair.zipple_guest_id::text||':'||l.id::text,'UTF8')),'hex'));end if;
  return result;
 when 'design' then return grillad_private.menu_design_public(l.token_hash);
 when 'submit' then
  perform pg_advisory_xact_lock(hashtextextended(l.org::text||':'||l.site::text,0));
  select * into old from grillad_private.connect_orders where id=p_order;
  if found and (old.link<>l.id or old.origin_table_ref is distinct from pair.table_ref or old.origin_guest_ref is distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  result:=grillad_private.connect_submit(l.token_hash,p_order,p_lines);
  if old.id is null then update grillad_private.connect_orders set origin_table_ref=pair.table_ref,origin_table_label=pair.verified_table_label,origin_guest_ref=pair.zipple_guest_id where id=p_order and link=l.id;end if;
  return result||grillad_private.connect_public_status(l.token_hash,p_order);
 when 'status' then
  if not exists(select 1 from grillad_private.connect_orders where id=p_order and link=l.id and origin_table_ref=pair.table_ref and origin_guest_ref is not distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  return grillad_private.connect_public_status(l.token_hash,p_order);
 else raise exception 'MARKET_ACTION' using errcode='22023';
 end case;
end $fn$;
-- Only trusted bilateral provisioning may set the verified label; never a guest or seller.
create function grillad_private.connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 update grillad_private.connect_table_pairs set verified_table_label=btrim(p_label) where link=p_link and zipple_hash=p_table and proof_hash=p_proof and enabled and grillad_private.connect_active(p_link);
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return true;
end $fn$;
create function public.grillad_connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_table_label(p_link,p_table,p_proof,p_label)$fn$;
revoke all on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) from public,anon,authenticated;
grant execute on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) to service_role;

-- Explicit owner-configured target from submission to readiness; no invented default or retroactive deadline.
create table grillad_private.connect_deadline_versions(
 org uuid not null,site uuid not null,revision integer not null check(revision>0),minutes integer check(minutes between 1 and 240),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site)
);
alter table grillad_private.connect_deadline_versions enable row level security;
revoke all on grillad_private.connect_deadline_versions from public,anon,authenticated;
alter table grillad_private.connect_orders add column deadline_at timestamptz, add column deadline_revision integer,
 add constraint connect_deadline_version_fk foreign key(org,site,deadline_revision) references grillad_private.connect_deadline_versions(org,site,revision),
 add constraint connect_deadline_shape check(deadline_at is null or (deadline_revision is not null and deadline_at>created_at));
create function grillad_private.connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.connect_deadline_versions%rowtype;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or p_revision>=2147483647 or (p_minutes is not null and p_minutes not between 1 and 240) then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_DEADLINE_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.connect_deadline_versions(org,site,revision,minutes,changed_by) values(p_org,p_site,p_revision+1,p_minutes,auth.uid()) returning * into v;
 else
  if p_minutes is not null then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
 end if;
 return jsonb_build_object('revision',coalesce(v.revision,0),'minutes',v.minutes,'enabled',v.minutes is not null,'prospective_only',true);
end $fn$;
create function public.grillad_connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_deadline_policy(p_org,p_site,p_revision,p_minutes)$fn$;
revoke all on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) to authenticated;
create function grillad_private.connect_freeze_deadline() returns trigger language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_deadline_versions%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.org::text||':'||new.site::text,0));
 select * into v from grillad_private.connect_deadline_versions where org=new.org and site=new.site order by revision desc limit 1;
 new.deadline_revision:=v.revision;
 new.deadline_at:=case when v.minutes is not null then new.created_at+make_interval(mins=>v.minutes) else null end;
 return new;
end $fn$;
revoke all on function grillad_private.connect_freeze_deadline() from public,anon,authenticated;
create trigger connect_freeze_deadline before insert on grillad_private.connect_orders for each row execute function grillad_private.connect_freeze_deadline();

-- Trusted provisioning contract: bind table and verified label atomically through existing bilateral service.
create function public.grillad_connect_provision_table(p_link uuid,p_zipple_hash text,p_operator uuid,p_proof text,p_label text) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_zipple_hash,0));
 if not grillad_private.connect_pair_set(p_link,p_zipple_hash,p_operator,p_proof,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return grillad_private.connect_table_label(p_link,p_zipple_hash,p_proof,p_label);
end $fn$;
revoke all on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) to service_role;

-- C01 R2: actual ZIPPLE table and guest-session registries are the authority.
-- A separate short-lived ticket is returned only to the trusted ZIPPLE service.
-- The source table QR and ZIPPLE guest credential never cross the partner boundary.
alter table grillad_private.connect_table_pairs
 add column zipple_table_id uuid, add column zipple_source_hash text, add column zipple_guest_id uuid,
 add column partner_ticket_expires_at timestamptz,
 add constraint connect_registry_ticket_shape check(
 (zipple_table_id is null and zipple_source_hash is null and zipple_guest_id is null and partner_ticket_expires_at is null) or
 (zipple_table_id is not null and zipple_source_hash is not null and zipple_source_hash ~ '^[0-9a-f]{64}$' and zipple_guest_id is not null and partner_ticket_expires_at is not null and zipple_hash<>zipple_source_hash));
alter table grillad_private.connect_orders add column origin_guest_ref uuid;
create index grillad_connect_guest_ticket_idx on grillad_private.connect_table_pairs(zipple_guest_id,partner_ticket_expires_at) where zipple_guest_id is not null;
create function grillad_private.connect_pair_current(p_link uuid,p_ticket_hash text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare p grillad_private.connect_table_pairs%rowtype;l grillad_private.connect_links%rowtype;
begin
 select * into p from grillad_private.connect_table_pairs where link=p_link and zipple_hash=p_ticket_hash and enabled;
 if not found then return false;end if;
 -- Legacy direct partner pair contract is retained for isolated historical fixtures.
 if p.zipple_table_id is null then return true;end if;
 if p.partner_ticket_expires_at<=now() then return false;end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found then return false;end if;
 return exists(select 1 from public.zp_guest_sessions g
  join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
  join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
  join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
  join public.zp_organizations o on o.id=g.org_id and o.active
  where g.id=p.zipple_guest_id and g.expires_at>now() and z.id=p.zipple_table_id and z.org_id=l.zipple_org and z.site_id=l.zipple_site and z.qr_hash=p.zipple_source_hash and public.zp_operational_plan(g.org_id) is not null);
end $fn$;
revoke all on function grillad_private.connect_pair_current(uuid,text) from public,anon,authenticated;
create or replace function grillad_private.market_link(p_table text,p_link uuid) returns grillad_private.connect_links
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 if p_table is null or p_table!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found or not grillad_private.connect_active(l.id) or not grillad_private.connect_pair_current(l.id,p_table) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return l;
end $fn$;
create or replace function grillad_private.market_list(p_table text) returns jsonb
language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('partners',coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',s.name) order by s.name,l.id),'[]'::jsonb))
 from grillad_private.connect_table_pairs p join grillad_private.connect_links l on l.id=p.link join famille_core.locations s on s.id=l.site and s.organization_id=l.org
 where p.zipple_hash=p_table and p.enabled and grillad_private.connect_active(l.id) and grillad_private.connect_pair_current(l.id,p_table)
$fn$;
create function grillad_private.zipple_issue_ticket(p_guest_hash text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare source_row record;l record;ticket text;ticket_hash text;expiry timestamptz;n integer:=0;
begin
 if p_guest_hash is null or p_guest_hash!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 -- Identical scope constraints to ZIPPLE's existing zp_guest_menu; no client-provided table/label.
 select t.table_id,z.org_id,z.site_id,z.label,z.qr_hash,g.id as guest_id,g.expires_at into source_row
 from public.zp_guest_sessions g
 join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
 join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
 join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
 join public.zp_organizations o on o.id=g.org_id and o.active
 where g.token_hash=p_guest_hash and g.expires_at>now() and public.zp_operational_plan(g.org_id) is not null for update of g;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 if source_row.label is null or length(btrim(source_row.label)) not between 1 and 80 or source_row.label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 if (select count(distinct zipple_hash) from grillad_private.connect_table_pairs where zipple_guest_id=source_row.guest_id and partner_ticket_expires_at>now())>=10 then raise exception 'GRILLAD_TICKET_LIMIT' using errcode='22023';end if;
 expiry:=least(now()+interval '15 minutes',source_row.expires_at);
 ticket:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 ticket_hash:=encode(sha256(convert_to(ticket,'UTF8')),'hex');
 if exists(select 1 from public.zp_tables where qr_hash=ticket_hash) or exists(select 1 from grillad_private.connect_table_pairs where zipple_hash=ticket_hash) then raise exception 'GRILLAD_TICKET_COLLISION' using errcode='40001';end if;
 for l in select x.id,a.operator_id,a.partner_evidence from grillad_private.connect_links x
 join grillad_private.partner_approvals a on a.kind='zipple' and a.org=x.org and a.site=x.site and a.partner_org=x.zipple_org and a.partner_site=x.zipple_site
 where x.zipple_org=source_row.org_id and x.zipple_site=source_row.site_id and grillad_private.connect_active(x.id) order by x.id
 loop
  if not grillad_private.connect_pair_set(l.id,ticket_hash,l.operator_id,l.partner_evidence,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
  update grillad_private.connect_table_pairs set table_ref=source_row.table_id,verified_table_label=btrim(source_row.label),zipple_table_id=source_row.table_id,zipple_source_hash=source_row.qr_hash,zipple_guest_id=source_row.guest_id,partner_ticket_expires_at=expiry where link=l.id and zipple_hash=ticket_hash;
  n:=n+1;
 end loop;
 if n=0 then raise exception 'GRILLAD_PARTNER_UNAVAILABLE' using errcode='42501';end if;
 return jsonb_build_object('ticket',ticket,'expires_at',expiry,'partner_count',n);
end $fn$;
create function public.grillad_zipple_issue_ticket(p_guest_hash text) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.zipple_issue_ticket(p_guest_hash)$fn$;
revoke all on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) from public,anon,authenticated;
grant execute on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) to service_role;

-- C01: unify the duo QR with market routing and reject table-bound orders on legacy direct routes.
create or replace function grillad_private.connect_pair_check(p_hash text,p_zipple_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 perform grillad_private.market_link(p_zipple_hash,l.id);
 return jsonb_build_object('approved',true,'separate_orders',true,'separate_tenders',true,'link',l.id);
end $fn$;
create or replace function grillad_private.connect_public_status(p_hash text,p_order uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;o grillad_private.connect_orders%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 select * into o from grillad_private.connect_orders where id=p_order and link=l.id;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return jsonb_build_object('id',o.id,'status',o.status,'total',o.total,'target_ready_at',o.deadline_at,'target_not_guaranteed',true);
end $fn$;
-- Market calls the private functions after validating the table; direct public wrappers never disclose a bound order.
create or replace function public.grillad_connect_status(p_hash text,p_order uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_public_status(p_hash,p_order);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v;
end $fn$;
create or replace function public.grillad_connect_submit(p_hash text,p_order uuid,p_lines jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_submit(p_hash,p_order,p_lines);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v||grillad_private.connect_public_status(p_hash,p_order);
end $fn$;
-- Only existing owner/manager roles with an active site grant may be assigned. No finance rights are extended.
create table grillad_private.connect_assignments(
 org uuid not null,site uuid not null,order_id uuid not null,event uuid not null,assignee uuid,actor uuid not null,revision integer not null check(revision>0),created_at timestamptz not null default now(),
 primary key(order_id,revision),unique(order_id,event),foreign key(order_id,org,site) references grillad_private.connect_orders(id,org,site)
);
alter table grillad_private.connect_assignments enable row level security;
revoke all on grillad_private.connect_assignments from public,anon,authenticated;
create function grillad_private.connect_eligible(p_org uuid,p_site uuid,p_user uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $fn$
 select exists(select 1 from famille_core.memberships m join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=m.app_id and ra.organization_id=m.organization_id
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=m.app_id and ca.status='granted'
 join famille_core.applications a on a.id=m.app_id and a.code='grillad' and a.status='active'
 where m.user_id=p_user and m.organization_id=p_org and m.status='active' and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now()) and ((ra.role_code='owner' and ra.location_id is null) or (ra.role_code='manager' and ra.location_id=p_site))
 and exists(select 1 from famille_private.account_app_access g where g.user_id=m.user_id and g.app_code='grillad' and g.organization_id=p_org and (g.location_id is null or g.location_id=p_site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())))
$fn$;
revoke all on function grillad_private.connect_eligible(uuid,uuid,uuid) from public,anon,authenticated;
create function grillad_private.connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_assignments%rowtype;o grillad_private.connect_orders%rowtype;r text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null or p_revision is null or p_revision<0 or p_revision>=2147483647 then raise exception 'GRILLAD_ASSIGNMENT_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into o from grillad_private.connect_orders where id=p_order and org=p_org and site=p_site;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order and event=p_event;
 if found then
  if v.actor is distinct from auth.uid() or v.assignee is distinct from p_assignee or v.revision<>p_revision+1 then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
 end if;
 if o.status not in ('submitted','accepted','preparing','ready') then raise exception 'GRILLAD_STATUS' using errcode='22023';end if;
 if p_assignee is not null and not grillad_private.connect_eligible(p_org,p_site,p_assignee) then raise exception 'GRILLAD_ASSIGNMENT_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order order by revision desc limit 1;
 if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_ASSIGNMENT_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.connect_assignments(org,site,order_id,event,assignee,actor,revision) values(p_org,p_site,p_order,p_event,p_assignee,auth.uid(),p_revision+1) returning * into v;
 return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
end $fn$;
create function public.grillad_connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_assign(p_org,p_site,p_order,p_event,p_revision,p_assignee)$fn$;
revoke all on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) to authenticated;
-- Manager/owner preparation view uses stored order metadata, not current compatibility rules.
create function grillad_private.connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;v jsonb;links jsonb;summary jsonb;partners jsonb;total_rows bigint;lo timestamptz:=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala';hi timestamptz;
begin
 hi:=((lo at time zone 'Africa/Douala')+interval '1 day') at time zone 'Africa/Douala';
 r:=grillad_private.scope(p_org,p_site);
 if r='seller' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_offset is null or p_offset<0 or p_offset>1000000 or p_status is null or p_status not in ('all','active','overdue','submitted','accepted','preparing','ready','handed','refused','cancelled') then raise exception 'GRILLAD_QUEUE_FILTER' using errcode='22023';end if;
 select count(*) into total_rows from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status);
 select coalesce(jsonb_agg(to_jsonb(x) order by case when x.overdue then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then x.created_at end asc,x.created_at desc,x.id),'[]'::jsonb) into v from (
 select o.id,o.status,o.total,o.created_at,o.updated_at,o.link,z.name as partner_name,o.origin_table_label as table_label,(o.origin_table_ref is not null) as table_verified,greatest(0,floor(extract(epoch from (now()-o.created_at))/60))::bigint as elapsed_minutes,case when o.status in ('accepted','preparing','ready') then greatest(0,floor(extract(epoch from (now()-o.updated_at))/60))::bigint else null end as status_minutes,o.deadline_at,o.deadline_revision,(o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now()) as overdue,case when o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now() then floor(extract(epoch from (now()-o.deadline_at))/60)::bigint else null end as overdue_minutes,
 (select jsonb_build_object('revision',a.revision,'assignee',a.assignee,'eligible',a.assignee is not null and grillad_private.connect_eligible(o.org,o.site,a.assignee)) from grillad_private.connect_assignments a where a.order_id=o.id order by a.revision desc limit 1) assignment,
 (select coalesce(jsonb_agg(jsonb_build_object('primary_item',m->>'item','revision',m->'garnish_revision','sides',m->'garnish_sides') order by m->>'item'),'[]'::jsonb) from jsonb_array_elements(o.request) m where m?'garnish_revision' and jsonb_typeof(m->'garnish_sides')='array') compositions,(select coalesce(jsonb_agg(jsonb_build_object('item',c.item,'name',i.name,'qty',c.qty,'price',c.price,'attributes',coalesce((select x->'attributes' from jsonb_array_elements(o.request) x where x->>'item'=c.item::text limit 1),'{}'::jsonb))),'[]'::jsonb) from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item where c.order_id=o.id) lines
 from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status) order by case when o.status in ('submitted','accepted','preparing') and o.deadline_at<=now() then 0 else 1 end,case when o.status in ('submitted','accepted','preparing','ready') then 0 else 1 end, case when o.status in ('submitted','accepted','preparing','ready') then o.created_at end asc,o.created_at desc,o.id limit 100 offset p_offset) x;
 if r='owner' then select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'partner',z.name,'enabled',l.enabled,'available',grillad_private.connect_active(l.id),'grillad_approved',l.grillad_approved,'zipple_approved',l.zipple_approved,'expires_at',l.expires_at,'items',coalesce((select jsonb_agg(c.item order by c.item) from grillad_private.connect_catalog c where c.link=l.id),'[]'::jsonb)) order by z.name,l.id),'[]'::jsonb) into links from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site;end if;
 -- Queue counts use the complete point, independent of the 100-row display.
 select jsonb_build_object('submitted',count(*) filter(where status='submitted'),'accepted',count(*) filter(where status='accepted'),'preparing',count(*) filter(where status='preparing'),'ready',count(*) filter(where status='ready'),'pending_value',coalesce(sum(total) filter(where status in ('submitted','accepted','preparing','ready')),0),'oldest_pending_at',min(created_at) filter(where status='submitted'),'overdue',count(*) filter(where status in ('submitted','accepted','preparing') and deadline_at<=now())) into summary from grillad_private.connect_orders where org=p_org and site=p_site;
 -- Confirmed receipts are counted once by order, never by line and never as ZIPPLE revenue.
 select summary||jsonb_build_object('confirmed_today',count(*),'receipts_today',coalesce(sum(c.amount),0)) into summary from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed';
 select coalesce(jsonb_agg(to_jsonb(p) order by p.receipts_today desc,p.partner_name,p.link),'[]'::jsonb) into partners from (
 select l.id link,z.name partner_name,grillad_private.connect_active(l.id) active,
 (select count(*) from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and o.link=l.id and o.status in ('submitted','accepted','preparing','ready')) open_orders,
 (select coalesce(sum(c.amount),0) from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where o.link=l.id and c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed') receipts_today
 from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site) p;
 return jsonb_build_object('available',exists(select 1 from grillad_private.connect_links l where org=p_org and site=p_site and grillad_private.connect_active(l.id)),'orders',v,'links',coalesce(links,'[]'::jsonb),'summary',summary,'partners',partners,'offset',p_offset,'total_rows',total_rows,'has_more',p_offset+jsonb_array_length(v)<total_rows);
end $$;
create or replace function grillad_private.connect_list(p_org uuid,p_site uuid) returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,0,'all',null)$fn$;
create function public.grillad_connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,p_offset,p_status,p_link)$fn$;
revoke all on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) to authenticated;
create or replace function grillad_private.notice_feed(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;u uuid:=auth.uid();out jsonb;preferences jsonb;security_events jsonb:='[]'::jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r in ('owner','manager') then security_events:=coalesce(grillad_private.security_list(p_org,p_site)->'incidents','[]'::jsonb);end if;
 with all_events as (
 select 'event:'||e.id as id,case when action in ('sell','sell_basket') then 'sales' when action in ('prepare','adjust_stock') then 'stock' else 'cash' end as category,
 case when action in ('sell','sell_basket') then 'Vente confirmée' when action='prepare' then 'Préparation enregistrée' when action='adjust_stock' then 'Ajustement de stock enregistré' when action='cancel_expense' then 'Dépense annulée' when action='cash_recount_request' then 'Demande de recomptage enregistrée' when action='cash_recount_decide' then 'Décision de recomptage enregistrée' when action='close_cash' then 'Clôture de caisse enregistrée' else 'Dépense enregistrée' end as text,e.created_at at
 from grillad_private.events e where org=p_org and site=p_site and action in ('sell','sell_basket','prepare','adjust_stock','close_cash','expense','cancel_expense','cash_recount_request','cash_recount_decide') and (r<>'seller' or (e.actor=u and action in ('sell','sell_basket','prepare')))
 union all select 'zero-stock:'||i.id||':'||(now() at time zone 'Africa/Douala')::date,'stock','Article sans quantité disponible',((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') from grillad_private.items i where i.org=p_org and i.site=p_site and i.active and i.prepared>0 and i.prepared-i.sold-i.connect_reserved=0 and r<>'seller'
 union all select 'cash-gap:'||c.id,'cash','Écart de caisse à examiner',c.closed_at from grillad_private.cash c where c.org=p_org and c.site=p_site and c.closed_at is not null and c.counted<>c.expected and r<>'seller'
 union all select 'target:'||t.day,'target','Objectif de chiffre d’affaires atteint',t.day::timestamp at time zone 'Africa/Douala' from grillad_private.targets t where t.org=p_org and t.site=p_site and t.amount>0 and t.day=(now() at time zone 'Africa/Douala')::date and r<>'seller' and (select coalesce(sum(s.total),0) from grillad_private.sales s where s.org=p_org and s.site=p_site and s.cancelled_at is null and (s.created_at at time zone 'Africa/Douala')::date=t.day)>=t.amount
 union all select 'subscription:'||s.id||':'||s.ends_at::date,'subscription','Abonnement proche de son échéance',s.ends_at-interval '3 days' from famille_core.subscriptions s join famille_core.applications a on a.id=s.app_id where s.organization_id=p_org and a.code='grillad' and s.status='active' and s.ends_at between now() and now()+interval '3 days' and r='owner'
 union all select 'daily:'||service_day,'daily','Point journalier disponible',max(generated_at) from grillad_private.daily_summary where org=p_org and site=p_site and r<>'seller' group by service_day
 union all select 'attendance:'||a.id,'attendance','Pointage confirmé',a.received_at from grillad_private.attendance a where org=p_org and site=p_site and (r<>'seller' or a.actor=u)
 union all select 'correction:'||c.id,'attendance','Régularisation de pointage demandée',c.requested_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and (r<>'seller' or c.requester=u)
 union all select 'decision:'||c.id,'attendance',case when c.status='approved' then 'Régularisation approuvée' else 'Régularisation refusée' end,c.decided_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and c.status<>'pending' and (r<>'seller' or c.requester=u)
 union all select 'missing-arrival:'||m.id,'attendance','Arrivée manquante déclarée',m.requested_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-arrival-decision:'||m.id,'attendance','Décision arrivée manquante',m.decided_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'missing:'||m.id,'attendance','Départ manquant déclaré',m.requested_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-decision:'||m.id,'attendance',case when m.status='approved' then 'Départ manuel approuvé' else 'Départ manuel refusé' end,m.decided_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'connect:'||o.id,'connect','Commande GRILLAD Connect reçue',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||h.order_id||':'||h.event,'connect',case h.status when 'accepted' then 'Commande Connect acceptée' when 'preparing' then 'Commande Connect en préparation' when 'ready' then 'Commande Connect prête' when 'handed' then 'Commande Connect remise' when 'refused' then 'Commande Connect refusée' when 'cancelled' then 'Commande Connect annulée' else 'Statut GRILLAD Connect actualisé' end,h.created_at from grillad_private.connect_history h join grillad_private.connect_orders o on o.id=h.order_id where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||o.id||':overdue','connect','Commande Connect en retard',o.deadline_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()
 union all select 'connect:'||a.order_id||':assignment:'||a.event,'connect','Commande Connect attribuée',a.created_at from grillad_private.connect_assignments a join grillad_private.connect_orders o on o.id=a.order_id and o.org=a.org and o.site=a.site where a.org=p_org and a.site=p_site and a.assignee=u and r in ('owner','manager') and grillad_private.connect_eligible(p_org,p_site,u) and o.status in ('submitted','accepted','preparing','ready') and a.revision=(select max(a2.revision) from grillad_private.connect_assignments a2 where a2.order_id=a.order_id)
 union all select 'connect:'||o.id||':stock','connect','Stock ou prix à vérifier pour la commande Connect',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status='submitted' and exists(select 1 from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.order_id=o.id and (not i.active or i.price<>c.price or c.qty>i.prepared-i.sold-i.connect_reserved))
 union all select 'security:'||(i->>'id'),'security','Incident de sécurité signalé',(i->>'observed_at')::timestamptz from jsonb_array_elements(security_events) i where r<>'seller'
 ),recent as(select e.* from all_events e left join grillad_private.notice_preference p on p.org=p_org and p.site=p_site and p.actor=u and p.category=e.category where coalesce(p.enabled,true) order by e.at desc,e.id limit 100)
 select coalesce(jsonb_agg((jsonb_build_object('id',e.id,'category',e.category,'text',e.text,'at',e.at,'read',rr.read_at is not null)||case when e.category='connect' then coalesce((select jsonb_build_object('order_id',o.id,'partner_name',z.name,'destination','ZIPPLE Connect') from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and o.id::text=split_part(e.id,':',2) limit 1),'{}'::jsonb) else '{}'::jsonb end) order by e.at desc,e.id),'[]'::jsonb) into out from recent e left join grillad_private.notice_read rr on rr.org=p_org and rr.site=p_site and rr.actor=u and rr.notice_id=e.id;
 select coalesce(jsonb_object_agg(category,enabled),'{}'::jsonb) into preferences from grillad_private.notice_preference where org=p_org and site=p_site and actor=u;
 return jsonb_build_object('items',out,'preferences',preferences);
end $$;
commit;
 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
    side_id:=(a->>'item')::uuid;aqty:=(a->>'qty')::bigint;
    if side_id=any(seen) or aqty not between 1 and 1000 or not exists(select 1 from jsonb_array_elements(v.rules) z where (z->>'item')::uuid=side_id) or not exists(select 1 from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.link=p_link and i.org=p_org and i.site=p_site and i.id=side_id and i.active and i.family='Accompagnements') then raise exception 'GRILLAD_GARNISH_INCOMPATIBLE' using errcode='22023';end if;
    seen:=array_append(seen,side_id);
    expected:=jsonb_set(expected,array[side_id::text],to_jsonb(coalesce((expected->>side_id::text)::bigint,0)+aqty));
   end loop;
   for rule in select value from jsonb_array_elements(v.rules) loop
    select coalesce(sum((z->>'qty')::bigint),0) into actual from jsonb_array_elements(g->'sides') z where (z->>'item')::uuid=(rule->>'item')::uuid;
    if actual<gqty*(rule->>'min')::bigint or actual>gqty*(rule->>'max')::bigint then raise exception 'GRILLAD_GARNISH_QUANTITY' using errcode='22023';end if;
   end loop;
  end loop;
  expected:=jsonb_set(expected,array[primary_id::text],to_jsonb(coalesce((expected->>primary_id::text)::bigint,0)+main_qty));
 end loop;
 if groups_count=0 or (select count(*) from jsonb_object_keys(expected))<>jsonb_array_length(p_lines) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 for line in select value from jsonb_array_elements(p_lines) loop
  item_id:=(line->>'item')::uuid;
  if item_id is null or item_id=any(all_seen) or jsonb_typeof(line->'qty') is distinct from 'number' or (line->>'qty') !~ '^[0-9]{1,4}
language plpgsql security definer set search_path=pg_catalog as $fn$
declare main jsonb;rule jsonb;side jsonb;primary_id uuid;side_id uuid;v grillad_private.garnish_rule_versions%rowtype;q bigint;actual bigint;seen uuid[]:='{}';
begin
 if (select count(*) from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides')<>1 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 select z into main from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides';
 if jsonb_typeof(main->'garnish_revision') is distinct from 'number' or jsonb_typeof(main->'garnish_sides') is distinct from 'array' or (main->>'garnish_revision') !~ '^[0-9]{1,10}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 if jsonb_array_length(main->'garnish_sides')>19 or (main->>'garnish_revision')::bigint not between 1 and 2147483647 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 primary_id:=(main->>'item')::uuid;q:=(main->>'qty')::bigint;
 if q is null or q not between 1 and 1000 or not exists(select 1 from grillad_private.items where org=p_org and site=p_site and id=primary_id and active and family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||primary_id,0));
 select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=primary_id order by revision desc limit 1;
 if v.revision is distinct from (main->>'garnish_revision')::integer then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
 for side in select value from jsonb_array_elements(main->'garnish_sides') loop
  if jsonb_typeof(side) is distinct from 'string' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  side_id:=(side#>>'{}')::uuid;
  if side_id=primary_id or side_id=any(seen) or not exists(select 1 from jsonb_array_elements(v.rules) e where (e->>'item')::uuid=side_id) or not exists(select 1 from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.link=p_link and i.org=p_org and i.site=p_site and i.id=side_id and i.active and i.family='Accompagnements') or (select count(*) from jsonb_array_elements(p_lines) z where z->>'item'=side_id::text)<>1 then raise exception 'GRILLAD_GARNISH_INCOMPATIBLE' using errcode='22023';end if;
  seen:=array_append(seen,side_id);
 end loop;
 for rule in select value from jsonb_array_elements(v.rules) loop
  actual:=0;
  if (rule->>'item')::uuid=any(seen) then select (z->>'qty')::bigint into actual from jsonb_array_elements(p_lines) z where z->>'item'=rule->>'item';end if;
  if actual is null or actual<q*(rule->>'min')::bigint or actual>q*(rule->>'max')::bigint then raise exception 'GRILLAD_GARNISH_QUANTITY' using errcode='22023';end if;
 end loop;
 -- Every composed line carries the price shown to the guest. No silent price change.
 for side in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(side->'quoted_price') is distinct from 'number' or not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=(side->>'item')::uuid and i.active and i.price::text=side->>'quoted_price') then raise exception 'GRILLAD_PRICE_OR_STOCK' using errcode='22023';end if;
 end loop;
 -- Explicit compositions use only their own lines; no ambiguous allocation of extra quantities.
 if jsonb_array_length(p_lines)<>1+cardinality(seen) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
end $fn$;
revoke all on function grillad_private.validate_qr_garnish(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
create or replace function grillad_private.connect_public_catalog(p_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;v jsonb;
begin
 l:=grillad_private.connect_qr(p_hash);
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'family',i.family,'price',i.price,'available',i.prepared-i.sold-i.connect_reserved>0,'variant_revision',coalesce(vr.revision,0),'attributes',coalesce(vr.attributes,'{}'::jsonb),'garnish_revision',coalesce(gr.revision,0),'garnish_options',coalesce((select jsonb_agg(jsonb_build_object('item',case when exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements') then e->>'item' else null end,'min',e->'min','max',e->'max','published',exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements')) order by e->>'item') from jsonb_array_elements(gr.rules) e),'[]'::jsonb)) order by i.name),'[]'::jsonb) into v from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site left join grillad_private.menu_variants vr on vr.item=i.id and vr.org=i.org and vr.site=i.site left join lateral (select revision,rules from grillad_private.garnish_rule_versions g where g.org=i.org and g.site=i.site and g.primary_item=i.id order by revision desc limit 1) gr on true where c.link=l.id and i.active;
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
 -- Explicit composition metadata is attached only to its primary line. Legacy independent orders remain unchanged.
 if exists(select 1 from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides') then
  perform grillad_private.validate_qr_garnish(l.id,l.org,l.site,p_lines);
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
-- Trusted market QR provenance. Store an opaque internal table reference, never expose QR hashes.
alter table grillad_private.connect_table_pairs add column table_ref uuid not null default gen_random_uuid(), add column verified_table_label text check(verified_table_label is null or (length(btrim(verified_table_label)) between 1 and 80 and verified_table_label !~ '[[:cntrl:]]'));
alter table grillad_private.connect_orders add column origin_table_ref uuid, add column origin_table_label text;
create or replace function grillad_private.market_request(p_table text,p_link uuid,p_action text,p_order uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype; pair grillad_private.connect_table_pairs%rowtype; old grillad_private.connect_orders%rowtype; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 l:=grillad_private.market_link(p_table,p_link);
 select * into pair from grillad_private.connect_table_pairs where link=l.id and zipple_hash=p_table and enabled;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 case p_action
 when 'catalog' then
  result:=grillad_private.connect_public_catalog(l.token_hash);
  if pair.zipple_guest_id is not null then result:=result||jsonb_build_object('resume_scope',encode(sha256(convert_to('grillad-guest-resume:'||pair.zipple_guest_id::text||':'||l.id::text,'UTF8')),'hex'));end if;
  return result;
 when 'design' then return grillad_private.menu_design_public(l.token_hash);
 when 'submit' then
  perform pg_advisory_xact_lock(hashtextextended(l.org::text||':'||l.site::text,0));
  select * into old from grillad_private.connect_orders where id=p_order;
  if found and (old.link<>l.id or old.origin_table_ref is distinct from pair.table_ref or old.origin_guest_ref is distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  result:=grillad_private.connect_submit(l.token_hash,p_order,p_lines);
  if old.id is null then update grillad_private.connect_orders set origin_table_ref=pair.table_ref,origin_table_label=pair.verified_table_label,origin_guest_ref=pair.zipple_guest_id where id=p_order and link=l.id;end if;
  return result||grillad_private.connect_public_status(l.token_hash,p_order);
 when 'status' then
  if not exists(select 1 from grillad_private.connect_orders where id=p_order and link=l.id and origin_table_ref=pair.table_ref and origin_guest_ref is not distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  return grillad_private.connect_public_status(l.token_hash,p_order);
 else raise exception 'MARKET_ACTION' using errcode='22023';
 end case;
end $fn$;
-- Only trusted bilateral provisioning may set the verified label; never a guest or seller.
create function grillad_private.connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 update grillad_private.connect_table_pairs set verified_table_label=btrim(p_label) where link=p_link and zipple_hash=p_table and proof_hash=p_proof and enabled and grillad_private.connect_active(p_link);
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return true;
end $fn$;
create function public.grillad_connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_table_label(p_link,p_table,p_proof,p_label)$fn$;
revoke all on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) from public,anon,authenticated;
grant execute on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) to service_role;

-- Explicit owner-configured target from submission to readiness; no invented default or retroactive deadline.
create table grillad_private.connect_deadline_versions(
 org uuid not null,site uuid not null,revision integer not null check(revision>0),minutes integer check(minutes between 1 and 240),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site)
);
alter table grillad_private.connect_deadline_versions enable row level security;
revoke all on grillad_private.connect_deadline_versions from public,anon,authenticated;
alter table grillad_private.connect_orders add column deadline_at timestamptz, add column deadline_revision integer,
 add constraint connect_deadline_version_fk foreign key(org,site,deadline_revision) references grillad_private.connect_deadline_versions(org,site,revision),
 add constraint connect_deadline_shape check(deadline_at is null or (deadline_revision is not null and deadline_at>created_at));
create function grillad_private.connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.connect_deadline_versions%rowtype;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or p_revision>=2147483647 or (p_minutes is not null and p_minutes not between 1 and 240) then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_DEADLINE_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.connect_deadline_versions(org,site,revision,minutes,changed_by) values(p_org,p_site,p_revision+1,p_minutes,auth.uid()) returning * into v;
 else
  if p_minutes is not null then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
 end if;
 return jsonb_build_object('revision',coalesce(v.revision,0),'minutes',v.minutes,'enabled',v.minutes is not null,'prospective_only',true);
end $fn$;
create function public.grillad_connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_deadline_policy(p_org,p_site,p_revision,p_minutes)$fn$;
revoke all on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) to authenticated;
create function grillad_private.connect_freeze_deadline() returns trigger language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_deadline_versions%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.org::text||':'||new.site::text,0));
 select * into v from grillad_private.connect_deadline_versions where org=new.org and site=new.site order by revision desc limit 1;
 new.deadline_revision:=v.revision;
 new.deadline_at:=case when v.minutes is not null then new.created_at+make_interval(mins=>v.minutes) else null end;
 return new;
end $fn$;
revoke all on function grillad_private.connect_freeze_deadline() from public,anon,authenticated;
create trigger connect_freeze_deadline before insert on grillad_private.connect_orders for each row execute function grillad_private.connect_freeze_deadline();

-- Trusted provisioning contract: bind table and verified label atomically through existing bilateral service.
create function public.grillad_connect_provision_table(p_link uuid,p_zipple_hash text,p_operator uuid,p_proof text,p_label text) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_zipple_hash,0));
 if not grillad_private.connect_pair_set(p_link,p_zipple_hash,p_operator,p_proof,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return grillad_private.connect_table_label(p_link,p_zipple_hash,p_proof,p_label);
end $fn$;
revoke all on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) to service_role;

-- C01 R2: actual ZIPPLE table and guest-session registries are the authority.
-- A separate short-lived ticket is returned only to the trusted ZIPPLE service.
-- The source table QR and ZIPPLE guest credential never cross the partner boundary.
alter table grillad_private.connect_table_pairs
 add column zipple_table_id uuid, add column zipple_source_hash text, add column zipple_guest_id uuid,
 add column partner_ticket_expires_at timestamptz,
 add constraint connect_registry_ticket_shape check(
 (zipple_table_id is null and zipple_source_hash is null and zipple_guest_id is null and partner_ticket_expires_at is null) or
 (zipple_table_id is not null and zipple_source_hash is not null and zipple_source_hash ~ '^[0-9a-f]{64}$' and zipple_guest_id is not null and partner_ticket_expires_at is not null and zipple_hash<>zipple_source_hash));
alter table grillad_private.connect_orders add column origin_guest_ref uuid;
create index grillad_connect_guest_ticket_idx on grillad_private.connect_table_pairs(zipple_guest_id,partner_ticket_expires_at) where zipple_guest_id is not null;
create function grillad_private.connect_pair_current(p_link uuid,p_ticket_hash text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare p grillad_private.connect_table_pairs%rowtype;l grillad_private.connect_links%rowtype;
begin
 select * into p from grillad_private.connect_table_pairs where link=p_link and zipple_hash=p_ticket_hash and enabled;
 if not found then return false;end if;
 -- Legacy direct partner pair contract is retained for isolated historical fixtures.
 if p.zipple_table_id is null then return true;end if;
 if p.partner_ticket_expires_at<=now() then return false;end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found then return false;end if;
 return exists(select 1 from public.zp_guest_sessions g
  join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
  join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
  join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
  join public.zp_organizations o on o.id=g.org_id and o.active
  where g.id=p.zipple_guest_id and g.expires_at>now() and z.id=p.zipple_table_id and z.org_id=l.zipple_org and z.site_id=l.zipple_site and z.qr_hash=p.zipple_source_hash and public.zp_operational_plan(g.org_id) is not null);
end $fn$;
revoke all on function grillad_private.connect_pair_current(uuid,text) from public,anon,authenticated;
create or replace function grillad_private.market_link(p_table text,p_link uuid) returns grillad_private.connect_links
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 if p_table is null or p_table!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found or not grillad_private.connect_active(l.id) or not grillad_private.connect_pair_current(l.id,p_table) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return l;
end $fn$;
create or replace function grillad_private.market_list(p_table text) returns jsonb
language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('partners',coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',s.name) order by s.name,l.id),'[]'::jsonb))
 from grillad_private.connect_table_pairs p join grillad_private.connect_links l on l.id=p.link join famille_core.locations s on s.id=l.site and s.organization_id=l.org
 where p.zipple_hash=p_table and p.enabled and grillad_private.connect_active(l.id) and grillad_private.connect_pair_current(l.id,p_table)
$fn$;
create function grillad_private.zipple_issue_ticket(p_guest_hash text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare source_row record;l record;ticket text;ticket_hash text;expiry timestamptz;n integer:=0;
begin
 if p_guest_hash is null or p_guest_hash!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 -- Identical scope constraints to ZIPPLE's existing zp_guest_menu; no client-provided table/label.
 select t.table_id,z.org_id,z.site_id,z.label,z.qr_hash,g.id as guest_id,g.expires_at into source_row
 from public.zp_guest_sessions g
 join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
 join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
 join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
 join public.zp_organizations o on o.id=g.org_id and o.active
 where g.token_hash=p_guest_hash and g.expires_at>now() and public.zp_operational_plan(g.org_id) is not null for update of g;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 if source_row.label is null or length(btrim(source_row.label)) not between 1 and 80 or source_row.label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 if (select count(distinct zipple_hash) from grillad_private.connect_table_pairs where zipple_guest_id=source_row.guest_id and partner_ticket_expires_at>now())>=10 then raise exception 'GRILLAD_TICKET_LIMIT' using errcode='22023';end if;
 expiry:=least(now()+interval '15 minutes',source_row.expires_at);
 ticket:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 ticket_hash:=encode(sha256(convert_to(ticket,'UTF8')),'hex');
 if exists(select 1 from public.zp_tables where qr_hash=ticket_hash) or exists(select 1 from grillad_private.connect_table_pairs where zipple_hash=ticket_hash) then raise exception 'GRILLAD_TICKET_COLLISION' using errcode='40001';end if;
 for l in select x.id,a.operator_id,a.partner_evidence from grillad_private.connect_links x
 join grillad_private.partner_approvals a on a.kind='zipple' and a.org=x.org and a.site=x.site and a.partner_org=x.zipple_org and a.partner_site=x.zipple_site
 where x.zipple_org=source_row.org_id and x.zipple_site=source_row.site_id and grillad_private.connect_active(x.id) order by x.id
 loop
  if not grillad_private.connect_pair_set(l.id,ticket_hash,l.operator_id,l.partner_evidence,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
  update grillad_private.connect_table_pairs set table_ref=source_row.table_id,verified_table_label=btrim(source_row.label),zipple_table_id=source_row.table_id,zipple_source_hash=source_row.qr_hash,zipple_guest_id=source_row.guest_id,partner_ticket_expires_at=expiry where link=l.id and zipple_hash=ticket_hash;
  n:=n+1;
 end loop;
 if n=0 then raise exception 'GRILLAD_PARTNER_UNAVAILABLE' using errcode='42501';end if;
 return jsonb_build_object('ticket',ticket,'expires_at',expiry,'partner_count',n);
end $fn$;
create function public.grillad_zipple_issue_ticket(p_guest_hash text) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.zipple_issue_ticket(p_guest_hash)$fn$;
revoke all on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) from public,anon,authenticated;
grant execute on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) to service_role;

-- C01: unify the duo QR with market routing and reject table-bound orders on legacy direct routes.
create or replace function grillad_private.connect_pair_check(p_hash text,p_zipple_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 perform grillad_private.market_link(p_zipple_hash,l.id);
 return jsonb_build_object('approved',true,'separate_orders',true,'separate_tenders',true,'link',l.id);
end $fn$;
create or replace function grillad_private.connect_public_status(p_hash text,p_order uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;o grillad_private.connect_orders%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 select * into o from grillad_private.connect_orders where id=p_order and link=l.id;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return jsonb_build_object('id',o.id,'status',o.status,'total',o.total,'target_ready_at',o.deadline_at,'target_not_guaranteed',true);
end $fn$;
-- Market calls the private functions after validating the table; direct public wrappers never disclose a bound order.
create or replace function public.grillad_connect_status(p_hash text,p_order uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_public_status(p_hash,p_order);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v;
end $fn$;
create or replace function public.grillad_connect_submit(p_hash text,p_order uuid,p_lines jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_submit(p_hash,p_order,p_lines);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v||grillad_private.connect_public_status(p_hash,p_order);
end $fn$;
-- Only existing owner/manager roles with an active site grant may be assigned. No finance rights are extended.
create table grillad_private.connect_assignments(
 org uuid not null,site uuid not null,order_id uuid not null,event uuid not null,assignee uuid,actor uuid not null,revision integer not null check(revision>0),created_at timestamptz not null default now(),
 primary key(order_id,revision),unique(order_id,event),foreign key(order_id,org,site) references grillad_private.connect_orders(id,org,site)
);
alter table grillad_private.connect_assignments enable row level security;
revoke all on grillad_private.connect_assignments from public,anon,authenticated;
create function grillad_private.connect_eligible(p_org uuid,p_site uuid,p_user uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $fn$
 select exists(select 1 from famille_core.memberships m join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=m.app_id and ra.organization_id=m.organization_id
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=m.app_id and ca.status='granted'
 join famille_core.applications a on a.id=m.app_id and a.code='grillad' and a.status='active'
 where m.user_id=p_user and m.organization_id=p_org and m.status='active' and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now()) and ((ra.role_code='owner' and ra.location_id is null) or (ra.role_code='manager' and ra.location_id=p_site))
 and exists(select 1 from famille_private.account_app_access g where g.user_id=m.user_id and g.app_code='grillad' and g.organization_id=p_org and (g.location_id is null or g.location_id=p_site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())))
$fn$;
revoke all on function grillad_private.connect_eligible(uuid,uuid,uuid) from public,anon,authenticated;
create function grillad_private.connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_assignments%rowtype;o grillad_private.connect_orders%rowtype;r text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null or p_revision is null or p_revision<0 or p_revision>=2147483647 then raise exception 'GRILLAD_ASSIGNMENT_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into o from grillad_private.connect_orders where id=p_order and org=p_org and site=p_site;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order and event=p_event;
 if found then
  if v.actor is distinct from auth.uid() or v.assignee is distinct from p_assignee or v.revision<>p_revision+1 then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
 end if;
 if o.status not in ('submitted','accepted','preparing','ready') then raise exception 'GRILLAD_STATUS' using errcode='22023';end if;
 if p_assignee is not null and not grillad_private.connect_eligible(p_org,p_site,p_assignee) then raise exception 'GRILLAD_ASSIGNMENT_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order order by revision desc limit 1;
 if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_ASSIGNMENT_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.connect_assignments(org,site,order_id,event,assignee,actor,revision) values(p_org,p_site,p_order,p_event,p_assignee,auth.uid(),p_revision+1) returning * into v;
 return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
end $fn$;
create function public.grillad_connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_assign(p_org,p_site,p_order,p_event,p_revision,p_assignee)$fn$;
revoke all on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) to authenticated;
-- Manager/owner preparation view uses stored order metadata, not current compatibility rules.
create function grillad_private.connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;v jsonb;links jsonb;summary jsonb;partners jsonb;total_rows bigint;lo timestamptz:=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala';hi timestamptz;
begin
 hi:=((lo at time zone 'Africa/Douala')+interval '1 day') at time zone 'Africa/Douala';
 r:=grillad_private.scope(p_org,p_site);
 if r='seller' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_offset is null or p_offset<0 or p_offset>1000000 or p_status is null or p_status not in ('all','active','overdue','submitted','accepted','preparing','ready','handed','refused','cancelled') then raise exception 'GRILLAD_QUEUE_FILTER' using errcode='22023';end if;
 select count(*) into total_rows from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status);
 select coalesce(jsonb_agg(to_jsonb(x) order by case when x.overdue then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then x.created_at end asc,x.created_at desc,x.id),'[]'::jsonb) into v from (
 select o.id,o.status,o.total,o.created_at,o.updated_at,o.link,z.name as partner_name,o.origin_table_label as table_label,(o.origin_table_ref is not null) as table_verified,greatest(0,floor(extract(epoch from (now()-o.created_at))/60))::bigint as elapsed_minutes,case when o.status in ('accepted','preparing','ready') then greatest(0,floor(extract(epoch from (now()-o.updated_at))/60))::bigint else null end as status_minutes,o.deadline_at,o.deadline_revision,(o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now()) as overdue,case when o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now() then floor(extract(epoch from (now()-o.deadline_at))/60)::bigint else null end as overdue_minutes,
 (select jsonb_build_object('revision',a.revision,'assignee',a.assignee,'eligible',a.assignee is not null and grillad_private.connect_eligible(o.org,o.site,a.assignee)) from grillad_private.connect_assignments a where a.order_id=o.id order by a.revision desc limit 1) assignment,
 (select coalesce(jsonb_agg(jsonb_build_object('primary_item',m->>'item','revision',m->'garnish_revision','sides',m->'garnish_sides') order by m->>'item'),'[]'::jsonb) from jsonb_array_elements(o.request) m where m?'garnish_revision' and jsonb_typeof(m->'garnish_sides')='array') compositions,(select coalesce(jsonb_agg(jsonb_build_object('item',c.item,'name',i.name,'qty',c.qty,'price',c.price,'attributes',coalesce((select x->'attributes' from jsonb_array_elements(o.request) x where x->>'item'=c.item::text limit 1),'{}'::jsonb))),'[]'::jsonb) from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item where c.order_id=o.id) lines
 from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status) order by case when o.status in ('submitted','accepted','preparing') and o.deadline_at<=now() then 0 else 1 end,case when o.status in ('submitted','accepted','preparing','ready') then 0 else 1 end, case when o.status in ('submitted','accepted','preparing','ready') then o.created_at end asc,o.created_at desc,o.id limit 100 offset p_offset) x;
 if r='owner' then select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'partner',z.name,'enabled',l.enabled,'available',grillad_private.connect_active(l.id),'grillad_approved',l.grillad_approved,'zipple_approved',l.zipple_approved,'expires_at',l.expires_at,'items',coalesce((select jsonb_agg(c.item order by c.item) from grillad_private.connect_catalog c where c.link=l.id),'[]'::jsonb)) order by z.name,l.id),'[]'::jsonb) into links from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site;end if;
 -- Queue counts use the complete point, independent of the 100-row display.
 select jsonb_build_object('submitted',count(*) filter(where status='submitted'),'accepted',count(*) filter(where status='accepted'),'preparing',count(*) filter(where status='preparing'),'ready',count(*) filter(where status='ready'),'pending_value',coalesce(sum(total) filter(where status in ('submitted','accepted','preparing','ready')),0),'oldest_pending_at',min(created_at) filter(where status='submitted'),'overdue',count(*) filter(where status in ('submitted','accepted','preparing') and deadline_at<=now())) into summary from grillad_private.connect_orders where org=p_org and site=p_site;
 -- Confirmed receipts are counted once by order, never by line and never as ZIPPLE revenue.
 select summary||jsonb_build_object('confirmed_today',count(*),'receipts_today',coalesce(sum(c.amount),0)) into summary from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed';
 select coalesce(jsonb_agg(to_jsonb(p) order by p.receipts_today desc,p.partner_name,p.link),'[]'::jsonb) into partners from (
 select l.id link,z.name partner_name,grillad_private.connect_active(l.id) active,
 (select count(*) from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and o.link=l.id and o.status in ('submitted','accepted','preparing','ready')) open_orders,
 (select coalesce(sum(c.amount),0) from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where o.link=l.id and c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed') receipts_today
 from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site) p;
 return jsonb_build_object('available',exists(select 1 from grillad_private.connect_links l where org=p_org and site=p_site and grillad_private.connect_active(l.id)),'orders',v,'links',coalesce(links,'[]'::jsonb),'summary',summary,'partners',partners,'offset',p_offset,'total_rows',total_rows,'has_more',p_offset+jsonb_array_length(v)<total_rows);
end $$;
create or replace function grillad_private.connect_list(p_org uuid,p_site uuid) returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,0,'all',null)$fn$;
create function public.grillad_connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,p_offset,p_status,p_link)$fn$;
revoke all on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) to authenticated;
create or replace function grillad_private.notice_feed(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;u uuid:=auth.uid();out jsonb;preferences jsonb;security_events jsonb:='[]'::jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r in ('owner','manager') then security_events:=coalesce(grillad_private.security_list(p_org,p_site)->'incidents','[]'::jsonb);end if;
 with all_events as (
 select 'event:'||e.id as id,case when action in ('sell','sell_basket') then 'sales' when action in ('prepare','adjust_stock') then 'stock' else 'cash' end as category,
 case when action in ('sell','sell_basket') then 'Vente confirmée' when action='prepare' then 'Préparation enregistrée' when action='adjust_stock' then 'Ajustement de stock enregistré' when action='cancel_expense' then 'Dépense annulée' when action='cash_recount_request' then 'Demande de recomptage enregistrée' when action='cash_recount_decide' then 'Décision de recomptage enregistrée' when action='close_cash' then 'Clôture de caisse enregistrée' else 'Dépense enregistrée' end as text,e.created_at at
 from grillad_private.events e where org=p_org and site=p_site and action in ('sell','sell_basket','prepare','adjust_stock','close_cash','expense','cancel_expense','cash_recount_request','cash_recount_decide') and (r<>'seller' or (e.actor=u and action in ('sell','sell_basket','prepare')))
 union all select 'zero-stock:'||i.id||':'||(now() at time zone 'Africa/Douala')::date,'stock','Article sans quantité disponible',((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') from grillad_private.items i where i.org=p_org and i.site=p_site and i.active and i.prepared>0 and i.prepared-i.sold-i.connect_reserved=0 and r<>'seller'
 union all select 'cash-gap:'||c.id,'cash','Écart de caisse à examiner',c.closed_at from grillad_private.cash c where c.org=p_org and c.site=p_site and c.closed_at is not null and c.counted<>c.expected and r<>'seller'
 union all select 'target:'||t.day,'target','Objectif de chiffre d’affaires atteint',t.day::timestamp at time zone 'Africa/Douala' from grillad_private.targets t where t.org=p_org and t.site=p_site and t.amount>0 and t.day=(now() at time zone 'Africa/Douala')::date and r<>'seller' and (select coalesce(sum(s.total),0) from grillad_private.sales s where s.org=p_org and s.site=p_site and s.cancelled_at is null and (s.created_at at time zone 'Africa/Douala')::date=t.day)>=t.amount
 union all select 'subscription:'||s.id||':'||s.ends_at::date,'subscription','Abonnement proche de son échéance',s.ends_at-interval '3 days' from famille_core.subscriptions s join famille_core.applications a on a.id=s.app_id where s.organization_id=p_org and a.code='grillad' and s.status='active' and s.ends_at between now() and now()+interval '3 days' and r='owner'
 union all select 'daily:'||service_day,'daily','Point journalier disponible',max(generated_at) from grillad_private.daily_summary where org=p_org and site=p_site and r<>'seller' group by service_day
 union all select 'attendance:'||a.id,'attendance','Pointage confirmé',a.received_at from grillad_private.attendance a where org=p_org and site=p_site and (r<>'seller' or a.actor=u)
 union all select 'correction:'||c.id,'attendance','Régularisation de pointage demandée',c.requested_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and (r<>'seller' or c.requester=u)
 union all select 'decision:'||c.id,'attendance',case when c.status='approved' then 'Régularisation approuvée' else 'Régularisation refusée' end,c.decided_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and c.status<>'pending' and (r<>'seller' or c.requester=u)
 union all select 'missing-arrival:'||m.id,'attendance','Arrivée manquante déclarée',m.requested_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-arrival-decision:'||m.id,'attendance','Décision arrivée manquante',m.decided_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'missing:'||m.id,'attendance','Départ manquant déclaré',m.requested_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-decision:'||m.id,'attendance',case when m.status='approved' then 'Départ manuel approuvé' else 'Départ manuel refusé' end,m.decided_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'connect:'||o.id,'connect','Commande GRILLAD Connect reçue',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||h.order_id||':'||h.event,'connect',case h.status when 'accepted' then 'Commande Connect acceptée' when 'preparing' then 'Commande Connect en préparation' when 'ready' then 'Commande Connect prête' when 'handed' then 'Commande Connect remise' when 'refused' then 'Commande Connect refusée' when 'cancelled' then 'Commande Connect annulée' else 'Statut GRILLAD Connect actualisé' end,h.created_at from grillad_private.connect_history h join grillad_private.connect_orders o on o.id=h.order_id where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||o.id||':overdue','connect','Commande Connect en retard',o.deadline_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()
 union all select 'connect:'||a.order_id||':assignment:'||a.event,'connect','Commande Connect attribuée',a.created_at from grillad_private.connect_assignments a join grillad_private.connect_orders o on o.id=a.order_id and o.org=a.org and o.site=a.site where a.org=p_org and a.site=p_site and a.assignee=u and r in ('owner','manager') and grillad_private.connect_eligible(p_org,p_site,u) and o.status in ('submitted','accepted','preparing','ready') and a.revision=(select max(a2.revision) from grillad_private.connect_assignments a2 where a2.order_id=a.order_id)
 union all select 'connect:'||o.id||':stock','connect','Stock ou prix à vérifier pour la commande Connect',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status='submitted' and exists(select 1 from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.order_id=o.id and (not i.active or i.price<>c.price or c.qty>i.prepared-i.sold-i.connect_reserved))
 union all select 'security:'||(i->>'id'),'security','Incident de sécurité signalé',(i->>'observed_at')::timestamptz from jsonb_array_elements(security_events) i where r<>'seller'
 ),recent as(select e.* from all_events e left join grillad_private.notice_preference p on p.org=p_org and p.site=p_site and p.actor=u and p.category=e.category where coalesce(p.enabled,true) order by e.at desc,e.id limit 100)
 select coalesce(jsonb_agg((jsonb_build_object('id',e.id,'category',e.category,'text',e.text,'at',e.at,'read',rr.read_at is not null)||case when e.category='connect' then coalesce((select jsonb_build_object('order_id',o.id,'partner_name',z.name,'destination','ZIPPLE Connect') from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and o.id::text=split_part(e.id,':',2) limit 1),'{}'::jsonb) else '{}'::jsonb end) order by e.at desc,e.id),'[]'::jsonb) into out from recent e left join grillad_private.notice_read rr on rr.org=p_org and rr.site=p_site and rr.actor=u and rr.notice_id=e.id;
 select coalesce(jsonb_object_agg(category,enabled),'{}'::jsonb) into preferences from grillad_private.notice_preference where org=p_org and site=p_site and actor=u;
 return jsonb_build_object('items',out,'preferences',preferences);
end $$;
commit;
 or jsonb_typeof(line->'quoted_price') is distinct from 'number' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  if (line->>'qty')::bigint not between 1 and 1000 or (expected->>item_id::text)::bigint is distinct from (line->>'qty')::bigint or not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=item_id and i.active and i.price::text=line->>'quoted_price') then raise exception 'GRILLAD_PRICE_OR_STOCK' using errcode='22023';end if;
  all_seen:=array_append(all_seen,item_id);
 end loop;
end $fn$;
revoke all on function grillad_private.validate_qr_garnish_groups(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
create function grillad_private.validate_qr_garnish(p_link uuid,p_org uuid,p_site uuid,p_lines jsonb) returns void
language plpgsql security definer set search_path=pg_catalog as $fn$
declare main jsonb;rule jsonb;side jsonb;primary_id uuid;side_id uuid;v grillad_private.garnish_rule_versions%rowtype;q bigint;actual bigint;seen uuid[]:='{}';
begin
 if (select count(*) from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides')<>1 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 select z into main from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides';
 if jsonb_typeof(main->'garnish_revision') is distinct from 'number' or jsonb_typeof(main->'garnish_sides') is distinct from 'array' or (main->>'garnish_revision') !~ '^[0-9]{1,10}$' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 if jsonb_array_length(main->'garnish_sides')>19 or (main->>'garnish_revision')::bigint not between 1 and 2147483647 then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 primary_id:=(main->>'item')::uuid;q:=(main->>'qty')::bigint;
 if q is null or q not between 1 and 1000 or not exists(select 1 from grillad_private.items where org=p_org and site=p_site and id=primary_id and active and family in ('Porc','Poulet','Poisson','Brochettes','Omelettes')) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-garnish:'||p_org||':'||p_site||':'||primary_id,0));
 select * into v from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=primary_id order by revision desc limit 1;
 if v.revision is distinct from (main->>'garnish_revision')::integer then raise exception 'GRILLAD_GARNISH_CONFLICT' using errcode='40001';end if;
 for side in select value from jsonb_array_elements(main->'garnish_sides') loop
  if jsonb_typeof(side) is distinct from 'string' then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
  side_id:=(side#>>'{}')::uuid;
  if side_id=primary_id or side_id=any(seen) or not exists(select 1 from jsonb_array_elements(v.rules) e where (e->>'item')::uuid=side_id) or not exists(select 1 from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.link=p_link and i.org=p_org and i.site=p_site and i.id=side_id and i.active and i.family='Accompagnements') or (select count(*) from jsonb_array_elements(p_lines) z where z->>'item'=side_id::text)<>1 then raise exception 'GRILLAD_GARNISH_INCOMPATIBLE' using errcode='22023';end if;
  seen:=array_append(seen,side_id);
 end loop;
 for rule in select value from jsonb_array_elements(v.rules) loop
  actual:=0;
  if (rule->>'item')::uuid=any(seen) then select (z->>'qty')::bigint into actual from jsonb_array_elements(p_lines) z where z->>'item'=rule->>'item';end if;
  if actual is null or actual<q*(rule->>'min')::bigint or actual>q*(rule->>'max')::bigint then raise exception 'GRILLAD_GARNISH_QUANTITY' using errcode='22023';end if;
 end loop;
 -- Every composed line carries the price shown to the guest. No silent price change.
 for side in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(side->'quoted_price') is distinct from 'number' or not exists(select 1 from grillad_private.items i where i.org=p_org and i.site=p_site and i.id=(side->>'item')::uuid and i.active and i.price::text=side->>'quoted_price') then raise exception 'GRILLAD_PRICE_OR_STOCK' using errcode='22023';end if;
 end loop;
 -- Explicit compositions use only their own lines; no ambiguous allocation of extra quantities.
 if jsonb_array_length(p_lines)<>1+cardinality(seen) then raise exception 'GRILLAD_GARNISH_INPUT' using errcode='22023';end if;
end $fn$;
revoke all on function grillad_private.validate_qr_garnish(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
create or replace function grillad_private.connect_public_catalog(p_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;v jsonb;
begin
 l:=grillad_private.connect_qr(p_hash);
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'family',i.family,'price',i.price,'available',i.prepared-i.sold-i.connect_reserved>0,'variant_revision',coalesce(vr.revision,0),'attributes',coalesce(vr.attributes,'{}'::jsonb),'garnish_revision',coalesce(gr.revision,0),'garnish_options',coalesce((select jsonb_agg(jsonb_build_object('item',case when exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements') then e->>'item' else null end,'min',e->'min','max',e->'max','published',exists(select 1 from grillad_private.connect_catalog cc join grillad_private.items si on si.id=cc.item and si.org=cc.org and si.site=cc.site where cc.link=l.id and si.id=(e->>'item')::uuid and si.active and si.family='Accompagnements')) order by e->>'item') from jsonb_array_elements(gr.rules) e),'[]'::jsonb)) order by i.name),'[]'::jsonb) into v from grillad_private.connect_catalog c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site left join grillad_private.menu_variants vr on vr.item=i.id and vr.org=i.org and vr.site=i.site left join lateral (select revision,rules from grillad_private.garnish_rule_versions g where g.org=i.org and g.site=i.site and g.primary_item=i.id order by revision desc limit 1) gr on true where c.link=l.id and i.active;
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
 -- Explicit composition metadata is attached only to its primary line. Legacy independent orders remain unchanged.
 if exists(select 1 from jsonb_array_elements(p_lines) z where z?'garnish_revision' or z?'garnish_sides') then
  perform grillad_private.validate_qr_garnish(l.id,l.org,l.site,p_lines);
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
-- Trusted market QR provenance. Store an opaque internal table reference, never expose QR hashes.
alter table grillad_private.connect_table_pairs add column table_ref uuid not null default gen_random_uuid(), add column verified_table_label text check(verified_table_label is null or (length(btrim(verified_table_label)) between 1 and 80 and verified_table_label !~ '[[:cntrl:]]'));
alter table grillad_private.connect_orders add column origin_table_ref uuid, add column origin_table_label text;
create or replace function grillad_private.market_request(p_table text,p_link uuid,p_action text,p_order uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype; pair grillad_private.connect_table_pairs%rowtype; old grillad_private.connect_orders%rowtype; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 l:=grillad_private.market_link(p_table,p_link);
 select * into pair from grillad_private.connect_table_pairs where link=l.id and zipple_hash=p_table and enabled;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 case p_action
 when 'catalog' then
  result:=grillad_private.connect_public_catalog(l.token_hash);
  if pair.zipple_guest_id is not null then result:=result||jsonb_build_object('resume_scope',encode(sha256(convert_to('grillad-guest-resume:'||pair.zipple_guest_id::text||':'||l.id::text,'UTF8')),'hex'));end if;
  return result;
 when 'design' then return grillad_private.menu_design_public(l.token_hash);
 when 'submit' then
  perform pg_advisory_xact_lock(hashtextextended(l.org::text||':'||l.site::text,0));
  select * into old from grillad_private.connect_orders where id=p_order;
  if found and (old.link<>l.id or old.origin_table_ref is distinct from pair.table_ref or old.origin_guest_ref is distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  result:=grillad_private.connect_submit(l.token_hash,p_order,p_lines);
  if old.id is null then update grillad_private.connect_orders set origin_table_ref=pair.table_ref,origin_table_label=pair.verified_table_label,origin_guest_ref=pair.zipple_guest_id where id=p_order and link=l.id;end if;
  return result||grillad_private.connect_public_status(l.token_hash,p_order);
 when 'status' then
  if not exists(select 1 from grillad_private.connect_orders where id=p_order and link=l.id and origin_table_ref=pair.table_ref and origin_guest_ref is not distinct from pair.zipple_guest_id) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
  return grillad_private.connect_public_status(l.token_hash,p_order);
 else raise exception 'MARKET_ACTION' using errcode='22023';
 end case;
end $fn$;
-- Only trusted bilateral provisioning may set the verified label; never a guest or seller.
create function grillad_private.connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 update grillad_private.connect_table_pairs set verified_table_label=btrim(p_label) where link=p_link and zipple_hash=p_table and proof_hash=p_proof and enabled and grillad_private.connect_active(p_link);
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return true;
end $fn$;
create function public.grillad_connect_table_label(p_link uuid,p_table text,p_proof text,p_label text) returns boolean language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_table_label(p_link,p_table,p_proof,p_label)$fn$;
revoke all on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) from public,anon,authenticated;
grant execute on function grillad_private.connect_table_label(uuid,text,text,text),public.grillad_connect_table_label(uuid,text,text,text) to service_role;

-- Explicit owner-configured target from submission to readiness; no invented default or retroactive deadline.
create table grillad_private.connect_deadline_versions(
 org uuid not null,site uuid not null,revision integer not null check(revision>0),minutes integer check(minutes between 1 and 240),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site)
);
alter table grillad_private.connect_deadline_versions enable row level security;
revoke all on grillad_private.connect_deadline_versions from public,anon,authenticated;
alter table grillad_private.connect_orders add column deadline_at timestamptz, add column deadline_revision integer,
 add constraint connect_deadline_version_fk foreign key(org,site,deadline_revision) references grillad_private.connect_deadline_versions(org,site,revision),
 add constraint connect_deadline_shape check(deadline_at is null or (deadline_revision is not null and deadline_at>created_at));
create function grillad_private.connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.connect_deadline_versions%rowtype;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision<0 or p_revision>=2147483647 or (p_minutes is not null and p_minutes not between 1 and 240) then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_DEADLINE_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.connect_deadline_versions(org,site,revision,minutes,changed_by) values(p_org,p_site,p_revision+1,p_minutes,auth.uid()) returning * into v;
 else
  if p_minutes is not null then raise exception 'GRILLAD_DEADLINE_INPUT' using errcode='22023';end if;
  select * into v from grillad_private.connect_deadline_versions where org=p_org and site=p_site order by revision desc limit 1;
 end if;
 return jsonb_build_object('revision',coalesce(v.revision,0),'minutes',v.minutes,'enabled',v.minutes is not null,'prospective_only',true);
end $fn$;
create function public.grillad_connect_deadline_policy(p_org uuid,p_site uuid,p_revision integer default null,p_minutes integer default null) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_deadline_policy(p_org,p_site,p_revision,p_minutes)$fn$;
revoke all on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function grillad_private.connect_deadline_policy(uuid,uuid,integer,integer),public.grillad_connect_deadline_policy(uuid,uuid,integer,integer) to authenticated;
create function grillad_private.connect_freeze_deadline() returns trigger language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_deadline_versions%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.org::text||':'||new.site::text,0));
 select * into v from grillad_private.connect_deadline_versions where org=new.org and site=new.site order by revision desc limit 1;
 new.deadline_revision:=v.revision;
 new.deadline_at:=case when v.minutes is not null then new.created_at+make_interval(mins=>v.minutes) else null end;
 return new;
end $fn$;
revoke all on function grillad_private.connect_freeze_deadline() from public,anon,authenticated;
create trigger connect_freeze_deadline before insert on grillad_private.connect_orders for each row execute function grillad_private.connect_freeze_deadline();

-- Trusted provisioning contract: bind table and verified label atomically through existing bilateral service.
create function public.grillad_connect_provision_table(p_link uuid,p_zipple_hash text,p_operator uuid,p_proof text,p_label text) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $fn$
begin
 if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_zipple_hash,0));
 if not grillad_private.connect_pair_set(p_link,p_zipple_hash,p_operator,p_proof,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return grillad_private.connect_table_label(p_link,p_zipple_hash,p_proof,p_label);
end $fn$;
revoke all on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.grillad_connect_provision_table(uuid,text,uuid,text,text) to service_role;

-- C01 R2: actual ZIPPLE table and guest-session registries are the authority.
-- A separate short-lived ticket is returned only to the trusted ZIPPLE service.
-- The source table QR and ZIPPLE guest credential never cross the partner boundary.
alter table grillad_private.connect_table_pairs
 add column zipple_table_id uuid, add column zipple_source_hash text, add column zipple_guest_id uuid,
 add column partner_ticket_expires_at timestamptz,
 add constraint connect_registry_ticket_shape check(
 (zipple_table_id is null and zipple_source_hash is null and zipple_guest_id is null and partner_ticket_expires_at is null) or
 (zipple_table_id is not null and zipple_source_hash is not null and zipple_source_hash ~ '^[0-9a-f]{64}$' and zipple_guest_id is not null and partner_ticket_expires_at is not null and zipple_hash<>zipple_source_hash));
alter table grillad_private.connect_orders add column origin_guest_ref uuid;
create index grillad_connect_guest_ticket_idx on grillad_private.connect_table_pairs(zipple_guest_id,partner_ticket_expires_at) where zipple_guest_id is not null;
create function grillad_private.connect_pair_current(p_link uuid,p_ticket_hash text) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare p grillad_private.connect_table_pairs%rowtype;l grillad_private.connect_links%rowtype;
begin
 select * into p from grillad_private.connect_table_pairs where link=p_link and zipple_hash=p_ticket_hash and enabled;
 if not found then return false;end if;
 -- Legacy direct partner pair contract is retained for isolated historical fixtures.
 if p.zipple_table_id is null then return true;end if;
 if p.partner_ticket_expires_at<=now() then return false;end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found then return false;end if;
 return exists(select 1 from public.zp_guest_sessions g
  join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
  join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
  join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
  join public.zp_organizations o on o.id=g.org_id and o.active
  where g.id=p.zipple_guest_id and g.expires_at>now() and z.id=p.zipple_table_id and z.org_id=l.zipple_org and z.site_id=l.zipple_site and z.qr_hash=p.zipple_source_hash and public.zp_operational_plan(g.org_id) is not null);
end $fn$;
revoke all on function grillad_private.connect_pair_current(uuid,text) from public,anon,authenticated;
create or replace function grillad_private.market_link(p_table text,p_link uuid) returns grillad_private.connect_links
language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 if p_table is null or p_table!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found or not grillad_private.connect_active(l.id) or not grillad_private.connect_pair_current(l.id,p_table) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return l;
end $fn$;
create or replace function grillad_private.market_list(p_table text) returns jsonb
language sql stable security definer set search_path=pg_catalog as $fn$
 select jsonb_build_object('partners',coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',s.name) order by s.name,l.id),'[]'::jsonb))
 from grillad_private.connect_table_pairs p join grillad_private.connect_links l on l.id=p.link join famille_core.locations s on s.id=l.site and s.organization_id=l.org
 where p.zipple_hash=p_table and p.enabled and grillad_private.connect_active(l.id) and grillad_private.connect_pair_current(l.id,p_table)
$fn$;
create function grillad_private.zipple_issue_ticket(p_guest_hash text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $fn$
declare source_row record;l record;ticket text;ticket_hash text;expiry timestamptz;n integer:=0;
begin
 if p_guest_hash is null or p_guest_hash!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 -- Identical scope constraints to ZIPPLE's existing zp_guest_menu; no client-provided table/label.
 select t.table_id,z.org_id,z.site_id,z.label,z.qr_hash,g.id as guest_id,g.expires_at into source_row
 from public.zp_guest_sessions g
 join public.zp_table_sessions t on t.id=g.table_session_id and t.org_id=g.org_id and t.site_id=g.site_id and t.closed_at is null
 join public.zp_tables z on z.id=t.table_id and z.org_id=t.org_id and z.site_id=t.site_id
 join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id and s.active
 join public.zp_organizations o on o.id=g.org_id and o.active
 where g.token_hash=p_guest_hash and g.expires_at>now() and public.zp_operational_plan(g.org_id) is not null for update of g;
 if not found then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 if source_row.label is null or length(btrim(source_row.label)) not between 1 and 80 or source_row.label ~ '[[:cntrl:]]' then raise exception 'GRILLAD_TABLE_LABEL' using errcode='22023';end if;
 if (select count(distinct zipple_hash) from grillad_private.connect_table_pairs where zipple_guest_id=source_row.guest_id and partner_ticket_expires_at>now())>=10 then raise exception 'GRILLAD_TICKET_LIMIT' using errcode='22023';end if;
 expiry:=least(now()+interval '15 minutes',source_row.expires_at);
 ticket:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 ticket_hash:=encode(sha256(convert_to(ticket,'UTF8')),'hex');
 if exists(select 1 from public.zp_tables where qr_hash=ticket_hash) or exists(select 1 from grillad_private.connect_table_pairs where zipple_hash=ticket_hash) then raise exception 'GRILLAD_TICKET_COLLISION' using errcode='40001';end if;
 for l in select x.id,a.operator_id,a.partner_evidence from grillad_private.connect_links x
 join grillad_private.partner_approvals a on a.kind='zipple' and a.org=x.org and a.site=x.site and a.partner_org=x.zipple_org and a.partner_site=x.zipple_site
 where x.zipple_org=source_row.org_id and x.zipple_site=source_row.site_id and grillad_private.connect_active(x.id) order by x.id
 loop
  if not grillad_private.connect_pair_set(l.id,ticket_hash,l.operator_id,l.partner_evidence,true) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
  update grillad_private.connect_table_pairs set table_ref=source_row.table_id,verified_table_label=btrim(source_row.label),zipple_table_id=source_row.table_id,zipple_source_hash=source_row.qr_hash,zipple_guest_id=source_row.guest_id,partner_ticket_expires_at=expiry where link=l.id and zipple_hash=ticket_hash;
  n:=n+1;
 end loop;
 if n=0 then raise exception 'GRILLAD_PARTNER_UNAVAILABLE' using errcode='42501';end if;
 return jsonb_build_object('ticket',ticket,'expires_at',expiry,'partner_count',n);
end $fn$;
create function public.grillad_zipple_issue_ticket(p_guest_hash text) returns jsonb
language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.zipple_issue_ticket(p_guest_hash)$fn$;
revoke all on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) from public,anon,authenticated;
grant execute on function grillad_private.zipple_issue_ticket(text),public.grillad_zipple_issue_ticket(text) to service_role;

-- C01: unify the duo QR with market routing and reject table-bound orders on legacy direct routes.
create or replace function grillad_private.connect_pair_check(p_hash text,p_zipple_hash text) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 perform grillad_private.market_link(p_zipple_hash,l.id);
 return jsonb_build_object('approved',true,'separate_orders',true,'separate_tenders',true,'link',l.id);
end $fn$;
create or replace function grillad_private.connect_public_status(p_hash text,p_order uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;o grillad_private.connect_orders%rowtype;
begin
 l:=grillad_private.connect_qr(p_hash);
 select * into o from grillad_private.connect_orders where id=p_order and link=l.id;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return jsonb_build_object('id',o.id,'status',o.status,'total',o.total,'target_ready_at',o.deadline_at,'target_not_guaranteed',true);
end $fn$;
-- Market calls the private functions after validating the table; direct public wrappers never disclose a bound order.
create or replace function public.grillad_connect_status(p_hash text,p_order uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_public_status(p_hash,p_order);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v;
end $fn$;
create or replace function public.grillad_connect_submit(p_hash text,p_order uuid,p_lines jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v jsonb;
begin
 v:=grillad_private.connect_submit(p_hash,p_order,p_lines);
 if exists(select 1 from grillad_private.connect_orders where id=p_order and origin_table_ref is not null) then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 return v||grillad_private.connect_public_status(p_hash,p_order);
end $fn$;
-- Only existing owner/manager roles with an active site grant may be assigned. No finance rights are extended.
create table grillad_private.connect_assignments(
 org uuid not null,site uuid not null,order_id uuid not null,event uuid not null,assignee uuid,actor uuid not null,revision integer not null check(revision>0),created_at timestamptz not null default now(),
 primary key(order_id,revision),unique(order_id,event),foreign key(order_id,org,site) references grillad_private.connect_orders(id,org,site)
);
alter table grillad_private.connect_assignments enable row level security;
revoke all on grillad_private.connect_assignments from public,anon,authenticated;
create function grillad_private.connect_eligible(p_org uuid,p_site uuid,p_user uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $fn$
 select exists(select 1 from famille_core.memberships m join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=m.app_id and ra.organization_id=m.organization_id
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=m.app_id and ca.status='granted'
 join famille_core.applications a on a.id=m.app_id and a.code='grillad' and a.status='active'
 where m.user_id=p_user and m.organization_id=p_org and m.status='active' and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now()) and ((ra.role_code='owner' and ra.location_id is null) or (ra.role_code='manager' and ra.location_id=p_site))
 and exists(select 1 from famille_private.account_app_access g where g.user_id=m.user_id and g.app_code='grillad' and g.organization_id=p_org and (g.location_id is null or g.location_id=p_site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())))
$fn$;
revoke all on function grillad_private.connect_eligible(uuid,uuid,uuid) from public,anon,authenticated;
create function grillad_private.connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.connect_assignments%rowtype;o grillad_private.connect_orders%rowtype;r text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null or p_revision is null or p_revision<0 or p_revision>=2147483647 then raise exception 'GRILLAD_ASSIGNMENT_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 r:=grillad_private.scope(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 select * into o from grillad_private.connect_orders where id=p_order and org=p_org and site=p_site;
 if not found then raise exception 'GRILLAD_ORDER_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order and event=p_event;
 if found then
  if v.actor is distinct from auth.uid() or v.assignee is distinct from p_assignee or v.revision<>p_revision+1 then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
 end if;
 if o.status not in ('submitted','accepted','preparing','ready') then raise exception 'GRILLAD_STATUS' using errcode='22023';end if;
 if p_assignee is not null and not grillad_private.connect_eligible(p_org,p_site,p_assignee) then raise exception 'GRILLAD_ASSIGNMENT_DENIED' using errcode='42501';end if;
 select * into v from grillad_private.connect_assignments where order_id=p_order order by revision desc limit 1;
 if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_ASSIGNMENT_CONFLICT' using errcode='40001';end if;
 insert into grillad_private.connect_assignments(org,site,order_id,event,assignee,actor,revision) values(p_org,p_site,p_order,p_event,p_assignee,auth.uid(),p_revision+1) returning * into v;
 return jsonb_build_object('revision',v.revision,'assignee',v.assignee);
end $fn$;
create function public.grillad_connect_assign(p_org uuid,p_site uuid,p_order uuid,p_event uuid,p_revision integer,p_assignee uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_assign(p_org,p_site,p_order,p_event,p_revision,p_assignee)$fn$;
revoke all on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_assign(uuid,uuid,uuid,uuid,integer,uuid),public.grillad_connect_assign(uuid,uuid,uuid,uuid,integer,uuid) to authenticated;
-- Manager/owner preparation view uses stored order metadata, not current compatibility rules.
create function grillad_private.connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;v jsonb;links jsonb;summary jsonb;partners jsonb;total_rows bigint;lo timestamptz:=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala';hi timestamptz;
begin
 hi:=((lo at time zone 'Africa/Douala')+interval '1 day') at time zone 'Africa/Douala';
 r:=grillad_private.scope(p_org,p_site);
 if r='seller' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_offset is null or p_offset<0 or p_offset>1000000 or p_status is null or p_status not in ('all','active','overdue','submitted','accepted','preparing','ready','handed','refused','cancelled') then raise exception 'GRILLAD_QUEUE_FILTER' using errcode='22023';end if;
 select count(*) into total_rows from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status);
 select coalesce(jsonb_agg(to_jsonb(x) order by case when x.overdue then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then 0 else 1 end,case when x.status in ('submitted','accepted','preparing','ready') then x.created_at end asc,x.created_at desc,x.id),'[]'::jsonb) into v from (
 select o.id,o.status,o.total,o.created_at,o.updated_at,o.link,z.name as partner_name,o.origin_table_label as table_label,(o.origin_table_ref is not null) as table_verified,greatest(0,floor(extract(epoch from (now()-o.created_at))/60))::bigint as elapsed_minutes,case when o.status in ('accepted','preparing','ready') then greatest(0,floor(extract(epoch from (now()-o.updated_at))/60))::bigint else null end as status_minutes,o.deadline_at,o.deadline_revision,(o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now()) as overdue,case when o.status in ('submitted','accepted','preparing') and o.deadline_at is not null and o.deadline_at<=now() then floor(extract(epoch from (now()-o.deadline_at))/60)::bigint else null end as overdue_minutes,
 (select jsonb_build_object('revision',a.revision,'assignee',a.assignee,'eligible',a.assignee is not null and grillad_private.connect_eligible(o.org,o.site,a.assignee)) from grillad_private.connect_assignments a where a.order_id=o.id order by a.revision desc limit 1) assignment,
 (select coalesce(jsonb_agg(jsonb_build_object('primary_item',m->>'item','revision',m->'garnish_revision','sides',m->'garnish_sides') order by m->>'item'),'[]'::jsonb) from jsonb_array_elements(o.request) m where m?'garnish_revision' and jsonb_typeof(m->'garnish_sides')='array') compositions,(select coalesce(jsonb_agg(jsonb_build_object('item',c.item,'name',i.name,'qty',c.qty,'price',c.price,'attributes',coalesce((select x->'attributes' from jsonb_array_elements(o.request) x where x->>'item'=c.item::text limit 1),'{}'::jsonb))),'[]'::jsonb) from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item where c.order_id=o.id) lines
 from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and (p_link is null or o.link=p_link) and (p_status='all' or (p_status='active' and o.status in ('submitted','accepted','preparing','ready')) or (p_status='overdue' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()) or o.status=p_status) order by case when o.status in ('submitted','accepted','preparing') and o.deadline_at<=now() then 0 else 1 end,case when o.status in ('submitted','accepted','preparing','ready') then 0 else 1 end, case when o.status in ('submitted','accepted','preparing','ready') then o.created_at end asc,o.created_at desc,o.id limit 100 offset p_offset) x;
 if r='owner' then select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'partner',z.name,'enabled',l.enabled,'available',grillad_private.connect_active(l.id),'grillad_approved',l.grillad_approved,'zipple_approved',l.zipple_approved,'expires_at',l.expires_at,'items',coalesce((select jsonb_agg(c.item order by c.item) from grillad_private.connect_catalog c where c.link=l.id),'[]'::jsonb)) order by z.name,l.id),'[]'::jsonb) into links from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site;end if;
 -- Queue counts use the complete point, independent of the 100-row display.
 select jsonb_build_object('submitted',count(*) filter(where status='submitted'),'accepted',count(*) filter(where status='accepted'),'preparing',count(*) filter(where status='preparing'),'ready',count(*) filter(where status='ready'),'pending_value',coalesce(sum(total) filter(where status in ('submitted','accepted','preparing','ready')),0),'oldest_pending_at',min(created_at) filter(where status='submitted'),'overdue',count(*) filter(where status in ('submitted','accepted','preparing') and deadline_at<=now())) into summary from grillad_private.connect_orders where org=p_org and site=p_site;
 -- Confirmed receipts are counted once by order, never by line and never as ZIPPLE revenue.
 select summary||jsonb_build_object('confirmed_today',count(*),'receipts_today',coalesce(sum(c.amount),0)) into summary from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed';
 select coalesce(jsonb_agg(to_jsonb(p) order by p.receipts_today desc,p.partner_name,p.link),'[]'::jsonb) into partners from (
 select l.id link,z.name partner_name,grillad_private.connect_active(l.id) active,
 (select count(*) from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and o.link=l.id and o.status in ('submitted','accepted','preparing','ready')) open_orders,
 (select coalesce(sum(c.amount),0) from grillad_private.cash_receipts c join grillad_private.connect_orders o on o.id=c.id and o.org=c.org and o.site=c.site where o.link=l.id and c.org=p_org and c.site=p_site and c.source='connect' and c.reversed_at is null and c.recorded_at>=lo and c.recorded_at<hi and o.status='handed') receipts_today
 from grillad_private.connect_links l join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where l.org=p_org and l.site=p_site) p;
 return jsonb_build_object('available',exists(select 1 from grillad_private.connect_links l where org=p_org and site=p_site and grillad_private.connect_active(l.id)),'orders',v,'links',coalesce(links,'[]'::jsonb),'summary',summary,'partners',partners,'offset',p_offset,'total_rows',total_rows,'has_more',p_offset+jsonb_array_length(v)<total_rows);
end $$;
create or replace function grillad_private.connect_list(p_org uuid,p_site uuid) returns jsonb language sql stable security definer set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,0,'all',null)$fn$;
create function public.grillad_connect_page(p_org uuid,p_site uuid,p_offset integer,p_status text,p_link uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog as $fn$select grillad_private.connect_page(p_org,p_site,p_offset,p_status,p_link)$fn$;
revoke all on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) from public,anon,authenticated;
grant execute on function grillad_private.connect_page(uuid,uuid,integer,text,uuid),public.grillad_connect_page(uuid,uuid,integer,text,uuid) to authenticated;
create or replace function grillad_private.notice_feed(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;u uuid:=auth.uid();out jsonb;preferences jsonb;security_events jsonb:='[]'::jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r in ('owner','manager') then security_events:=coalesce(grillad_private.security_list(p_org,p_site)->'incidents','[]'::jsonb);end if;
 with all_events as (
 select 'event:'||e.id as id,case when action in ('sell','sell_basket') then 'sales' when action in ('prepare','adjust_stock') then 'stock' else 'cash' end as category,
 case when action in ('sell','sell_basket') then 'Vente confirmée' when action='prepare' then 'Préparation enregistrée' when action='adjust_stock' then 'Ajustement de stock enregistré' when action='cancel_expense' then 'Dépense annulée' when action='cash_recount_request' then 'Demande de recomptage enregistrée' when action='cash_recount_decide' then 'Décision de recomptage enregistrée' when action='close_cash' then 'Clôture de caisse enregistrée' else 'Dépense enregistrée' end as text,e.created_at at
 from grillad_private.events e where org=p_org and site=p_site and action in ('sell','sell_basket','prepare','adjust_stock','close_cash','expense','cancel_expense','cash_recount_request','cash_recount_decide') and (r<>'seller' or (e.actor=u and action in ('sell','sell_basket','prepare')))
 union all select 'zero-stock:'||i.id||':'||(now() at time zone 'Africa/Douala')::date,'stock','Article sans quantité disponible',((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala') from grillad_private.items i where i.org=p_org and i.site=p_site and i.active and i.prepared>0 and i.prepared-i.sold-i.connect_reserved=0 and r<>'seller'
 union all select 'cash-gap:'||c.id,'cash','Écart de caisse à examiner',c.closed_at from grillad_private.cash c where c.org=p_org and c.site=p_site and c.closed_at is not null and c.counted<>c.expected and r<>'seller'
 union all select 'target:'||t.day,'target','Objectif de chiffre d’affaires atteint',t.day::timestamp at time zone 'Africa/Douala' from grillad_private.targets t where t.org=p_org and t.site=p_site and t.amount>0 and t.day=(now() at time zone 'Africa/Douala')::date and r<>'seller' and (select coalesce(sum(s.total),0) from grillad_private.sales s where s.org=p_org and s.site=p_site and s.cancelled_at is null and (s.created_at at time zone 'Africa/Douala')::date=t.day)>=t.amount
 union all select 'subscription:'||s.id||':'||s.ends_at::date,'subscription','Abonnement proche de son échéance',s.ends_at-interval '3 days' from famille_core.subscriptions s join famille_core.applications a on a.id=s.app_id where s.organization_id=p_org and a.code='grillad' and s.status='active' and s.ends_at between now() and now()+interval '3 days' and r='owner'
 union all select 'daily:'||service_day,'daily','Point journalier disponible',max(generated_at) from grillad_private.daily_summary where org=p_org and site=p_site and r<>'seller' group by service_day
 union all select 'attendance:'||a.id,'attendance','Pointage confirmé',a.received_at from grillad_private.attendance a where org=p_org and site=p_site and (r<>'seller' or a.actor=u)
 union all select 'correction:'||c.id,'attendance','Régularisation de pointage demandée',c.requested_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and (r<>'seller' or c.requester=u)
 union all select 'decision:'||c.id,'attendance',case when c.status='approved' then 'Régularisation approuvée' else 'Régularisation refusée' end,c.decided_at from grillad_private.attendance_corrections c where c.org=p_org and c.site=p_site and c.status<>'pending' and (r<>'seller' or c.requester=u)
 union all select 'missing-arrival:'||m.id,'attendance','Arrivée manquante déclarée',m.requested_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-arrival-decision:'||m.id,'attendance','Décision arrivée manquante',m.decided_at from grillad_private.missing_arrivals m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'missing:'||m.id,'attendance','Départ manquant déclaré',m.requested_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and (r<>'seller' or m.requester=u)
 union all select 'missing-decision:'||m.id,'attendance',case when m.status='approved' then 'Départ manuel approuvé' else 'Départ manuel refusé' end,m.decided_at from grillad_private.missing_departures m where m.org=p_org and m.site=p_site and m.status<>'pending' and (r<>'seller' or m.requester=u)
 union all select 'connect:'||o.id,'connect','Commande GRILLAD Connect reçue',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||h.order_id||':'||h.event,'connect',case h.status when 'accepted' then 'Commande Connect acceptée' when 'preparing' then 'Commande Connect en préparation' when 'ready' then 'Commande Connect prête' when 'handed' then 'Commande Connect remise' when 'refused' then 'Commande Connect refusée' when 'cancelled' then 'Commande Connect annulée' else 'Statut GRILLAD Connect actualisé' end,h.created_at from grillad_private.connect_history h join grillad_private.connect_orders o on o.id=h.order_id where o.org=p_org and o.site=p_site and r<>'seller'
 union all select 'connect:'||o.id||':overdue','connect','Commande Connect en retard',o.deadline_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status in ('submitted','accepted','preparing') and o.deadline_at<=now()
 union all select 'connect:'||a.order_id||':assignment:'||a.event,'connect','Commande Connect attribuée',a.created_at from grillad_private.connect_assignments a join grillad_private.connect_orders o on o.id=a.order_id and o.org=a.org and o.site=a.site where a.org=p_org and a.site=p_site and a.assignee=u and r in ('owner','manager') and grillad_private.connect_eligible(p_org,p_site,u) and o.status in ('submitted','accepted','preparing','ready') and a.revision=(select max(a2.revision) from grillad_private.connect_assignments a2 where a2.order_id=a.order_id)
 union all select 'connect:'||o.id||':stock','connect','Stock ou prix à vérifier pour la commande Connect',o.created_at from grillad_private.connect_orders o where o.org=p_org and o.site=p_site and r<>'seller' and o.status='submitted' and exists(select 1 from grillad_private.connect_lines c join grillad_private.items i on i.id=c.item and i.org=c.org and i.site=c.site where c.order_id=o.id and (not i.active or i.price<>c.price or c.qty>i.prepared-i.sold-i.connect_reserved))
 union all select 'security:'||(i->>'id'),'security','Incident de sécurité signalé',(i->>'observed_at')::timestamptz from jsonb_array_elements(security_events) i where r<>'seller'
 ),recent as(select e.* from all_events e left join grillad_private.notice_preference p on p.org=p_org and p.site=p_site and p.actor=u and p.category=e.category where coalesce(p.enabled,true) order by e.at desc,e.id limit 100)
 select coalesce(jsonb_agg((jsonb_build_object('id',e.id,'category',e.category,'text',e.text,'at',e.at,'read',rr.read_at is not null)||case when e.category='connect' then coalesce((select jsonb_build_object('order_id',o.id,'partner_name',z.name,'destination','ZIPPLE Connect') from grillad_private.connect_orders o join grillad_private.connect_links l on l.id=o.link and l.org=o.org and l.site=o.site join famille_core.locations z on z.id=l.zipple_site and z.organization_id=l.zipple_org where o.org=p_org and o.site=p_site and o.id::text=split_part(e.id,':',2) limit 1),'{}'::jsonb) else '{}'::jsonb end) order by e.at desc,e.id),'[]'::jsonb) into out from recent e left join grillad_private.notice_read rr on rr.org=p_org and rr.site=p_site and rr.actor=u and rr.notice_id=e.id;
 select coalesce(jsonb_object_agg(category,enabled),'{}'::jsonb) into preferences from grillad_private.notice_preference where org=p_org and site=p_site and actor=u;
 return jsonb_build_object('items',out,'preferences',preferences);
end $$;
commit;
