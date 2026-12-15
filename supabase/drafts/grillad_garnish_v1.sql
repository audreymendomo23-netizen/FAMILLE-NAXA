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
commit;
