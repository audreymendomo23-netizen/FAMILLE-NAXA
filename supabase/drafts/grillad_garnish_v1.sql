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

create function grillad_private.sell_garnish_basket(p_org uuid,p_site uuid,p_event uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;u uuid:=auth.uid();old grillad_private.garnish_baskets%rowtype;v grillad_private.garnish_rule_versions%rowtype;
 main jsonb;side jsonb;rule jsonb;primary_id uuid;side_id uuid;main_qty bigint;side_qty bigint;actual_qty bigint;rev integer;lines jsonb;result jsonb;seen uuid[]:='{}';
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
 lines:=jsonb_build_array(main)||(p_payload->'sides');
 result:=public.grillad_action(p_org,p_site,p_event,'sell_basket',jsonb_build_object('lines',lines,'received',p_payload->'received','method',coalesce(p_payload->>'method','cash')));
 result:=result||jsonb_build_object('primary_item',primary_id,'garnish_revision',rev,'association_confirmed',true);
 insert into grillad_private.garnish_baskets(org,site,event,actor,primary_item,revision,request,result) values(p_org,p_site,p_event,u,primary_id,rev,p_payload,result);
 return result;
end $fn$;
create function public.grillad_sell_garnish_basket(p_org uuid,p_site uuid,p_event uuid,p_payload jsonb)
returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.sell_garnish_basket(p_org,p_site,p_event,p_payload)$fn$;
revoke all on function grillad_private.sell_garnish_basket(uuid,uuid,uuid,jsonb),public.grillad_sell_garnish_basket(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.sell_garnish_basket(uuid,uuid,uuid,jsonb),public.grillad_sell_garnish_basket(uuid,uuid,uuid,jsonb) to authenticated;
commit;
