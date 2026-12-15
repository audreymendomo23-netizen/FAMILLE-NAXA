-- Commercial extension: real net sales, prospective roster, virtual envelopes and documentary payroll.
begin;
alter table grillad_private.sales drop constraint sales_price_check;
alter table grillad_private.sales add constraint sales_price_check check(price>0 or (price=0 and source='direct' and direct_order is not null));

create table grillad_private.offer_versions(
 org uuid not null,site uuid not null,offer uuid not null,revision integer not null check(revision>0),
 label text not null check(length(label) between 1 and 120),kind text not null check(kind in ('formula','gift','discount')),
 active boolean not null,lines jsonb not null,net_total bigint not null check(net_total>0),gross_total bigint not null check(gross_total>=net_total),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,offer,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site));
alter table grillad_private.offer_versions enable row level security;
revoke all on grillad_private.offer_versions from public,anon,authenticated;

-- Lock and validate exact catalog, stock and required garnish associations for a configured offer.
create function grillad_private.offer_lines(p_org uuid,p_site uuid,p_lines jsonb,p_kind text,p_stock boolean)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $fn$
declare l jsonb;x grillad_private.items%rowtype;g jsonb;rule jsonb;qty bigint;unit_net bigint;side_qty bigint;seen uuid[]:='{}';normalized jsonb:='[]';gross bigint:=0;net bigint:=0;free_count integer:=0;primary_count integer:=0;other_primary integer:=0;
begin
 if p_kind is null or p_kind not in ('formula','gift','discount') or jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'GRILLAD_OFFER_INPUT' using errcode='22023';end if;
 if jsonb_array_length(p_lines) not between 1 and 20 then raise exception 'GRILLAD_OFFER_INPUT' using errcode='22023';end if;
 for l in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(l) is distinct from 'object' or not(l ?& array['item','qty','catalog_price','net_price']) or (select count(*) from jsonb_object_keys(l))<>4
    or jsonb_typeof(l->'qty') is distinct from 'number' or jsonb_typeof(l->'net_price') is distinct from 'number' or jsonb_typeof(l->'catalog_price') is distinct from 'number'
    or coalesce(l->>'qty','')!~'^[0-9]{1,4}$' or coalesce(l->>'net_price','')!~'^[0-9]{1,10}$' or coalesce(l->>'catalog_price','')!~'^[0-9]{1,10}$' then raise exception 'GRILLAD_OFFER_INPUT' using errcode='22023';end if;
  select * into x from grillad_private.items where org=p_org and site=p_site and id=(l->>'item')::uuid and active;
  qty:=(l->>'qty')::bigint;unit_net:=(l->>'net_price')::bigint;
  if not found or x.id=any(seen) or qty not between 1 and 1000 or unit_net not between 0 and x.price or (l->>'catalog_price')::bigint is distinct from x.price or (p_stock and qty>x.prepared-x.sold-x.connect_reserved) then raise exception 'GRILLAD_OFFER_PRICE_STOCK' using errcode='22023';end if;
  seen:=array_append(seen,x.id);gross:=gross+qty*x.price;net:=net+qty*unit_net;
  if unit_net=0 then free_count:=free_count+1;end if;
  if x.family<>'Accompagnements' then primary_count:=primary_count+1;
   select rules into g from grillad_private.garnish_rule_versions where org=p_org and site=p_site and primary_item=x.id order by revision desc limit 1;
   if coalesce(jsonb_array_length(g),0)>0 then
    -- One primary with mandatory/optional sides; ambiguous shared side allocations use the existing composed-basket flow.
    other_primary:=other_primary+1;
    for rule in select value from jsonb_array_elements(g) loop
     select coalesce(sum((z->>'qty')::bigint),0) into side_qty from jsonb_array_elements(p_lines) z where z->>'item'=rule->>'item';
     if side_qty<qty*(rule->>'min')::bigint or side_qty>qty*(rule->>'max')::bigint then raise exception 'GRILLAD_OFFER_GARNISH' using errcode='22023';end if;
    end loop;
   end if;
  end if;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('item',x.id,'qty',qty,'catalog_price',x.price,'net_price',unit_net));
 end loop;
 if (other_primary>0 and primary_count>1) or net<=0 or net>1000000000 or gross>2000000000 or
 (p_kind='formula' and cardinality(seen)<2) or (p_kind='gift' and (free_count=0 or net>=gross)) or
 (p_kind='discount' and (free_count>0 or net>=gross)) then raise exception 'GRILLAD_OFFER_SHAPE' using errcode='22023';end if;
 return jsonb_build_object('lines',normalized,'gross_total',gross,'net_total',net);
end $fn$;
revoke all on function grillad_private.offer_lines(uuid,uuid,jsonb,text,boolean) from public,anon,authenticated;

create function grillad_private.offers(p_org uuid,p_site uuid,p_offer uuid default null,p_revision integer default null,p_rule jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.offer_versions%rowtype;checked jsonb;out jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r not in ('owner','manager','seller') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_offer is null or p_revision not between 0 and 2147483646 or jsonb_typeof(p_rule) is distinct from 'object' or not(p_rule ?& array['label','kind','active','lines']) or (select count(*) from jsonb_object_keys(p_rule))<>4 or jsonb_typeof(p_rule->'active') is distinct from 'boolean' or length(btrim(coalesce(p_rule->>'label',''))) not between 1 and 120 then raise exception 'GRILLAD_OFFER_INPUT' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.offer_versions where org=p_org and site=p_site and offer=p_offer order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_OFFER_CONFLICT' using errcode='40001';end if;
  if (p_rule->>'active')::boolean then
   checked:=grillad_private.offer_lines(p_org,p_site,p_rule->'lines',p_rule->>'kind',false);
  else
   if v.revision is null then raise exception 'GRILLAD_OFFER_INPUT' using errcode='22023';end if;
   checked:=jsonb_build_object('lines',v.lines,'gross_total',v.gross_total,'net_total',v.net_total);
   p_rule:=jsonb_build_object('label',v.label,'kind',v.kind,'active',false);
  end if;
  insert into grillad_private.offer_versions values(p_org,p_site,p_offer,p_revision+1,btrim(p_rule->>'label'),p_rule->>'kind',(p_rule->>'active')::boolean,checked->'lines',(checked->>'net_total')::bigint,(checked->>'gross_total')::bigint,auth.uid(),now());
 elsif p_rule is not null then raise exception 'GRILLAD_OFFER_INPUT' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(q)-'org'-'site'-'changed_by' order by q.label,q.offer),'[]') into out from
 (select distinct on (offer) * from grillad_private.offer_versions where org=p_org and site=p_site and (p_offer is null or offer=p_offer) order by offer,revision desc)q where q.active or r='owner';
 return jsonb_build_object('offers',out);
end $fn$;

create function grillad_private.sell_offer(p_org uuid,p_site uuid,p_event uuid,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;u uuid:=auth.uid();old grillad_private.events%rowtype;v grillad_private.offer_versions%rowtype;c grillad_private.cash%rowtype;x grillad_private.items%rowtype;l jsonb;checked jsonb;result jsonb;qty bigint;method text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r not in ('owner','manager','seller') then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null or jsonb_typeof(p_payload) is distinct from 'object' or not(p_payload ?& array['offer','revision','received','method']) or (select count(*) from jsonb_object_keys(p_payload))<>4 or jsonb_typeof(p_payload->'revision') is distinct from 'number' or jsonb_typeof(p_payload->'received') is distinct from 'number' then raise exception 'GRILLAD_OFFER_INPUT' using errcode='22023';end if;
 method:=p_payload->>'method';
 if method is null or method not in ('cash','mtn_momo','orange_money') then raise exception 'GRILLAD_PAYMENT_METHOD' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 r:=grillad_private.scope(p_org,p_site);
 select * into old from grillad_private.events where org=p_org and site=p_site and id=p_event;
 if found then
  if old.actor is distinct from u or old.action is distinct from 'sell_offer' or old.payload is distinct from p_payload then raise exception 'GRILLAD_REPLAY_CONFLICT' using errcode='22023';end if;
  return old.result;
 end if;
 select * into v from grillad_private.offer_versions where org=p_org and site=p_site and offer=(p_payload->>'offer')::uuid order by revision desc limit 1;
 if not found or not v.active or v.revision is distinct from (p_payload->>'revision')::integer then raise exception 'GRILLAD_OFFER_STALE' using errcode='22023';end if;
 select * into c from grillad_private.cash where org=p_org and site=p_site and closed_at is null;
 if not found then raise exception 'GRILLAD_CASH_CLOSED' using errcode='22023';end if;
 checked:=grillad_private.offer_lines(p_org,p_site,v.lines,v.kind,true);
 if (checked->>'net_total')::bigint is distinct from v.net_total or (p_payload->>'received')::bigint is distinct from v.net_total then raise exception 'GRILLAD_CASH_DECLARATION' using errcode='22023';end if;
 for l in select value from jsonb_array_elements(v.lines) loop
  select * into strict x from grillad_private.items where org=p_org and site=p_site and id=(l->>'item')::uuid;
  qty:=(l->>'qty')::bigint;
  insert into grillad_private.sales(id,org,site,item,cash,actor,qty,price,cost,direct_order) values(gen_random_uuid(),p_org,p_site,x.id,c.id,u,qty,(l->>'net_price')::bigint,x.cost,p_event);
  update grillad_private.items set sold=sold+qty where id=x.id and org=p_org and site=p_site;
 end loop;
 insert into grillad_private.cash_receipts(id,org,site,cash,actor,source,amount,method) values(p_event,p_org,p_site,c.id,u,'direct',v.net_total,method);
 result:=jsonb_build_object('id',p_event,'total',v.net_total,'received',v.net_total,'gross',v.gross_total,'discount',v.gross_total-v.net_total,'offer',v.offer,'revision',v.revision,'kind',v.kind,'label',v.label);
 insert into grillad_private.events values(p_org,p_site,p_event,u,'sell_offer',p_payload,result,now());
 return result;
end $fn$;

-- Employee entitlement is derived from the existing scoped active assignment.
create function grillad_private.planned_employee(p_org uuid,p_site uuid,p_employee uuid) returns boolean
language sql stable security invoker set search_path=pg_catalog as $fn$
 select exists(select 1 from famille_core.memberships m join famille_core.role_assignments a on a.membership_id=m.id and a.app_id=m.app_id and a.organization_id=m.organization_id
 where m.user_id=p_employee and m.organization_id=p_org and m.app_id=famille_core.current_app_id() and m.status='active' and a.location_id=p_site and a.role_code in ('seller','manager') and a.status='active' and a.starts_at<=now() and (a.expires_at is null or a.expires_at>now()))
$fn$;
revoke all on function grillad_private.planned_employee(uuid,uuid,uuid) from public,anon,authenticated;
create table grillad_private.roster_versions(
 org uuid not null,site uuid not null,employee uuid not null,month_start date not null,revision integer not null check(revision>0),
 days jsonb not null,changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,employee,month_start,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site));
alter table grillad_private.roster_versions enable row level security;
revoke all on grillad_private.roster_versions from public,anon,authenticated;

create function grillad_private.roster(p_org uuid,p_site uuid,p_employee uuid,p_month date,p_revision integer default null,p_days jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.roster_versions%rowtype;g grillad_private.monthly_goal_versions%rowtype;l jsonb;d date;last_day date;today date;norm jsonb;work date[];start_m int;end_m int;entries jsonb:='[]';day_state text;lo timestamptz;hi timestamptz;arrived boolean;finished boolean;synced boolean:=false;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r not in ('owner','manager','seller') or (r='seller' and p_employee is distinct from auth.uid()) or not grillad_private.planned_employee(p_org,p_site,p_employee) then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_month is null or p_month<>date_trunc('month',p_month::timestamp)::date or p_month not between date '2020-01-01' and date '2100-01-01' then raise exception 'GRILLAD_ROSTER_INPUT' using errcode='22023';end if;
 last_day:=(p_month+interval '1 month - 1 day')::date;today:=(now() at time zone 'Africa/Douala')::date;
 if p_revision is not null then
  if r<>'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  if p_revision not between 0 and 2147483646 or last_day<today or jsonb_typeof(p_days) is distinct from 'array' then raise exception 'GRILLAD_ROSTER_INPUT' using errcode='22023';end if;
  if jsonb_array_length(p_days)<>last_day-p_month+1 then raise exception 'GRILLAD_ROSTER_INPUT' using errcode='22023';end if;
  norm:='[]';
  for l in select value from jsonb_array_elements(p_days) order by value->>'day' loop
   if jsonb_typeof(l) is distinct from 'object' or not(l ?& array['day','state','start_minute','end_minute']) or (select count(*) from jsonb_object_keys(l))<>4 or coalesce(l->>'state','') not in ('work','rest','excused','unplanned') then raise exception 'GRILLAD_ROSTER_INPUT' using errcode='22023';end if;
   d:=(l->>'day')::date;start_m:=(l->>'start_minute')::int;end_m:=(l->>'end_minute')::int;
   if d is null or d<p_month or d>last_day or (l->>'state'='unplanned' and d>=today) or exists(select 1 from jsonb_array_elements(norm) z where z->>'day'=d::text) or
    (l->>'state'='work' and (start_m is null or end_m is null or start_m not between 0 and 1439 or end_m<=start_m or end_m>start_m+1440)) or (l->>'state'<>'work' and (start_m is not null or end_m is not null)) then raise exception 'GRILLAD_ROSTER_INPUT' using errcode='22023';end if;
   norm:=norm||jsonb_build_array(jsonb_build_object('day',d,'state',l->>'state','start_minute',start_m,'end_minute',end_m));
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('grillad-roster:'||p_org||':'||p_site||':'||p_employee||':'||p_month,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
  select * into v from grillad_private.roster_versions where org=p_org and site=p_site and employee=p_employee and month_start=p_month order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_ROSTER_CONFLICT' using errcode='40001';end if;
  if v.revision is null and exists(select 1 from jsonb_array_elements(norm) z where (z->>'day')::date<today and z->>'state'<>'unplanned') then raise exception 'GRILLAD_ROSTER_HISTORY' using errcode='22023';end if;
  if v.revision is not null and exists(select 1 from jsonb_array_elements(norm) z where (z->>'day')::date<today and not exists(select 1 from jsonb_array_elements(v.days) old where old=z)) then raise exception 'GRILLAD_ROSTER_HISTORY' using errcode='22023';end if;
  insert into grillad_private.roster_versions values(p_org,p_site,p_employee,p_month,p_revision+1,norm,auth.uid(),now()) returning * into v;
  select * into g from grillad_private.monthly_goal_versions where org=p_org and site=p_site and subject=p_employee::text and month_start=p_month order by revision desc limit 1;
  if g.revision is not null then
   select array_agg(x order by x) into work from (select distinct x from unnest(g.work_days) x where x<today union select (z->>'day')::date from jsonb_array_elements(norm) z where (z->>'day')::date>=today and z->>'state'='work')q;
   if coalesce(cardinality(work),0)=0 then raise exception 'GRILLAD_ROSTER_GOAL_EMPTY' using errcode='22023';end if;
   perform grillad_private.monthly_goal(p_org,p_site,p_employee::text,p_month,g.revision,g.amount,work,'Synchronisation planning révision '||v.revision);
   synced:=true;
  end if;
 elsif p_days is not null then raise exception 'GRILLAD_ROSTER_INPUT' using errcode='22023';
 else select * into v from grillad_private.roster_versions where org=p_org and site=p_site and employee=p_employee and month_start=p_month order by revision desc limit 1;
 end if;
 for l in select value from jsonb_array_elements(coalesce(v.days,'[]'::jsonb)) loop
  d:=(l->>'day')::date;day_state:=l->>'state';
  if day_state='work' then
   lo:=(d::timestamp+make_interval(mins=>(l->>'start_minute')::int)) at time zone 'Africa/Douala';hi:=(d::timestamp+make_interval(mins=>(l->>'end_minute')::int)) at time zone 'Africa/Douala';
   select exists(select 1 from grillad_private.attendance a where a.org=p_org and a.site=p_site and a.actor=p_employee and a.kind='arrival' and a.captured_at>=lo-interval '2 hours' and a.captured_at<hi) into arrived;
   select exists(select 1 from grillad_private.attendance a where a.org=p_org and a.site=p_site and a.actor=p_employee and a.kind='arrival' and a.captured_at>=lo-interval '2 hours' and a.captured_at<hi and (exists(select 1 from grillad_private.attendance b where b.paired_arrival=a.id and b.captured_at<=hi+interval '4 hours') or exists(select 1 from grillad_private.missing_departures m where m.arrival=a.id and m.status='approved' and m.proposed_at<=hi+interval '4 hours'))) into finished;
   day_state:=case when finished then 'worked' when now()<hi then 'pending' when arrived then 'incomplete' else 'absence_to_review' end;
  end if;
  entries:=entries||jsonb_build_array(l||jsonb_build_object('observed',day_state));
 end loop;
 return jsonb_build_object('employee',p_employee,'month',p_month,'revision',coalesce(v.revision,0),'days',entries,'goal_synchronized',synced);
end $fn$;

-- Only an owner-declared available balance is allocated: never equate CA or mobile receipts with cash.
create function grillad_private.envelopes(p_org uuid,p_site uuid,p_available bigint,p_personnel bigint)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $fn$
declare v grillad_private.financial_policy_versions%rowtype;capital bigint;bills bigint;staff bigint;rest bigint;personal bigint;reinvest bigint;reserve bigint;tax bigint;
begin
 if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_available is null or p_personnel is null or p_available not between 0 and 1000000000000 or p_personnel not between 0 and 1000000000000 then raise exception 'GRILLAD_ENVELOPES_INPUT' using errcode='22023';end if;
 select * into v from grillad_private.financial_policy_versions where org=p_org and site=p_site and effective_from<=(now() at time zone 'Africa/Douala')::date order by effective_from desc,revision desc limit 1;
 if not found then return jsonb_build_object('configured',false,'available',p_available,'virtual_only',true);end if;
 capital:=least(p_available,v.working_capital_min);bills:=least(p_available-capital,v.bills_reserve);staff:=least(p_available-capital-bills,p_personnel);rest:=p_available-capital-bills-staff;
 personal:=floor(rest::numeric*v.personal_bp/10000);reinvest:=floor(rest::numeric*v.reinvest_bp/10000);reserve:=floor(rest::numeric*v.reserve_bp/10000);tax:=floor(rest::numeric*v.tax_bp/10000);
 return jsonb_build_object('configured',true,'virtual_only',true,'available',p_available,'policy_revision',v.revision,'capital',capital,'bills',bills,'personnel',staff,'owner_draw',personal,'reinvestment',reinvest,'reserve',reserve,'tax',tax,'retained',rest-personal-reinvest-reserve-tax,'unfunded_capital',v.working_capital_min-capital,'unfunded_bills',v.bills_reserve-bills,'unfunded_personnel',p_personnel-staff);
end $fn$;

create table grillad_private.team_bonus_versions(
 org uuid not null,site uuid not null,month_start date not null,revision integer not null check(revision>0),pool bigint not null check(pool between 0 and 1000000000),employees uuid[] not null check(cardinality(employees) between 1 and 100),
 changed_by uuid not null,changed_at timestamptz not null default now(),
 primary key(org,site,month_start,revision),foreign key(org,site) references grillad_private.enabled_sites(org,site));
alter table grillad_private.team_bonus_versions enable row level security;
revoke all on grillad_private.team_bonus_versions from public,anon,authenticated;
create function grillad_private.team_bonus(p_org uuid,p_site uuid,p_month date,p_revision integer default null,p_pool bigint default null,p_employees uuid[] default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare v grillad_private.team_bonus_versions%rowtype;who uuid;norm uuid[];
begin
 if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_month is null or p_month<>date_trunc('month',p_month::timestamp)::date or p_month not between date '2020-01-01' and date '2100-01-01' then raise exception 'GRILLAD_BONUS_INPUT' using errcode='22023';end if;
 if p_revision is not null then
  if p_revision not between 0 and 2147483646 or p_pool is null or p_pool not between 0 and 1000000000 or p_month<(date_trunc('month',now() at time zone 'Africa/Douala'))::date or coalesce(cardinality(p_employees),0) not between 1 and 100 then raise exception 'GRILLAD_BONUS_INPUT' using errcode='22023';end if;
  select array_agg(distinct e order by e) into norm from unnest(p_employees) e;
  if cardinality(norm)<>cardinality(p_employees) then raise exception 'GRILLAD_BONUS_INPUT' using errcode='22023';end if;
  foreach who in array norm loop
   if not grillad_private.planned_employee(p_org,p_site,who) then raise exception 'GRILLAD_ACTOR_DENIED' using errcode='42501';end if;
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('grillad-team-bonus:'||p_org||':'||p_site||':'||p_month,0));
  select * into v from grillad_private.team_bonus_versions where org=p_org and site=p_site and month_start=p_month order by revision desc limit 1;
  if coalesce(v.revision,0)<>p_revision then raise exception 'GRILLAD_BONUS_CONFLICT' using errcode='40001';end if;
  insert into grillad_private.team_bonus_versions values(p_org,p_site,p_month,p_revision+1,p_pool,norm,auth.uid(),now()) returning * into v;
 elsif p_pool is not null or p_employees is not null then raise exception 'GRILLAD_BONUS_INPUT' using errcode='22023';
 else select * into v from grillad_private.team_bonus_versions where org=p_org and site=p_site and month_start=p_month order by revision desc limit 1;
 end if;
 return jsonb_build_object('month',p_month,'revision',coalesce(v.revision,0),'pool',v.pool,'employees',v.employees,'allocation','equal_split_uuid_order_remainder');
end $fn$;

create table grillad_private.payroll_awards(
 org uuid not null,site uuid not null,employee uuid not null,kind text not null check(kind in ('fixed','individual_bonus','collective_bonus')),
 period_start date not null,period_end date not null,amount bigint not null check(amount>=0),evidence jsonb not null,event uuid not null,approved_by uuid not null,approved_at timestamptz not null default now(),
 primary key(org,site,employee,kind,period_start,period_end),unique(org,site,event),foreign key(org,site) references grillad_private.enabled_sites(org,site));
alter table grillad_private.payroll_awards enable row level security;
revoke all on grillad_private.payroll_awards from public,anon,authenticated;

create function grillad_private.payroll_award(p_org uuid,p_site uuid,p_employee uuid,p_kind text,p_start date,p_end date,p_event uuid default null,p_expected bigint default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;v grillad_private.compensation_rule_versions%rowtype;g grillad_private.monthly_goal_versions%rowtype;t grillad_private.team_bonus_versions%rowtype;a grillad_private.payroll_awards%rowtype;roster jsonb;d date;m date;lo timestamptz;hi timestamptz;actual bigint;amount bigint;planned int:=0;worked int:=0;complete boolean:=true;obs text;idx int;n int;award_evidence jsonb;state text:='review_required';
begin
 r:=grillad_private.scope(p_org,p_site);
 if r not in ('owner','manager','seller') or (r<>'owner' and p_employee is distinct from auth.uid()) or not grillad_private.planned_employee(p_org,p_site,p_employee) then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_kind is null or p_kind not in ('fixed','individual_bonus','collective_bonus') or p_start is null or p_end is null or p_end<p_start or p_end-p_start>30 or p_start<date '2020-01-01' or p_end>date '2100-01-01' then raise exception 'GRILLAD_PAYROLL_INPUT' using errcode='22023';end if;
 if p_event is not null and (r<>'owner' or p_expected is null or p_expected<0) then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_event is null and p_expected is not null then raise exception 'GRILLAD_PAYROLL_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
 select * into a from grillad_private.payroll_awards where org=p_org and site=p_site and employee=p_employee and kind=p_kind and period_start=p_start and period_end=p_end;
 if found then
  if p_event is not null and (a.event<>p_event or a.amount<>p_expected) then raise exception 'GRILLAD_PAYROLL_ALREADY_APPROVED' using errcode='22023';end if;
  return jsonb_build_object('state','approved','amount',a.amount,'evidence',a.evidence,'paid',null,'event',a.event);
 end if;
 if p_kind='fixed' then
  if exists(select 1 from grillad_private.payroll_awards z where z.org=p_org and z.site=p_site and z.employee=p_employee and z.kind='fixed' and z.period_start<=p_end and z.period_end>=p_start) then return jsonb_build_object('state','overlap_review','amount',null,'paid',null);end if;
  select * into v from grillad_private.compensation_rule_versions where org=p_org and site=p_site and employee=p_employee and effective_from<=p_start and changed_at<=((p_start+1)::timestamp at time zone 'Africa/Douala') order by effective_from desc,revision desc limit 1;
  if not found then return jsonb_build_object('state','rule_missing','amount',null,'paid',null);end if;
  if not ((v.fixed_period='day' and p_start=p_end) or (v.fixed_period='week' and extract(isodow from p_start)=1 and p_end=p_start+6) or (v.fixed_period='month' and p_start=date_trunc('month',p_start::timestamp)::date and p_end=(p_start+interval '1 month - 1 day')::date)) then raise exception 'GRILLAD_PAYROLL_PERIOD' using errcode='22023';end if;
  if exists(select 1 from grillad_private.compensation_rule_versions z where z.org=p_org and z.site=p_site and z.employee=p_employee and z.effective_from>p_start and z.effective_from<=p_end) then return jsonb_build_object('state','rule_changed_review','amount',null,'paid',null);end if;
 else
  if p_start<>date_trunc('month',p_start::timestamp)::date or p_end<>(p_start+interval '1 month - 1 day')::date then raise exception 'GRILLAD_PAYROLL_PERIOD' using errcode='22023';end if;
 end if;
 hi:=grillad_private.service_boundary(p_org,p_site,p_end+1);
 if hi is null or hi>now() then return jsonb_build_object('state','period_open','amount',null,'paid',null);end if;
 if p_kind='fixed' then
  m:=null;
  for d in select p_start+i from generate_series(0,p_end-p_start)i loop
   if m is distinct from date_trunc('month',d::timestamp)::date then
    m:=date_trunc('month',d::timestamp)::date;roster:=grillad_private.roster(p_org,p_site,p_employee,m);
   end if;
   select z->>'observed' into obs from jsonb_array_elements(roster->'days') z where z->>'day'=d::text;
   if obs is null then complete:=false;elsif obs='worked' then planned:=planned+1;worked:=worked+1;elsif obs in ('pending','incomplete','absence_to_review','unplanned','excused') then planned:=planned+1;complete:=false;end if;
  end loop;
  if complete then amount:=case when worked>0 then v.fixed_amount else 0 end;state:='ready';end if;
  award_evidence:=jsonb_build_object('rule_revision',v.revision,'period',v.fixed_period,'planned_days',planned,'worked_days',worked,'absence_policy','unresolved_absence_requires_review');
 else
  select * into g from grillad_private.monthly_goal_versions where org=p_org and site=p_site and subject=case when p_kind='collective_bonus' then 'site' else p_employee::text end and month_start=p_start and changed_at<hi order by revision desc limit 1;
  if not found or g.amount<=0 then return jsonb_build_object('state','goal_missing','amount',null,'paid',null);end if;
  if exists(select 1 from unnest(g.work_days) as wd(work_day) where not exists(select 1 from grillad_private.daily_summary y where y.org=p_org and y.site=p_site and y.service_day=wd.work_day and y.version=(select max(z.version) from grillad_private.daily_summary z where z.org=p_org and z.site=p_site and z.service_day=wd.work_day) and y.data->>'provisional'='false')) then return jsonb_build_object('state','services_unconfirmed','amount',null,'paid',null);end if;
  lo:=grillad_private.service_boundary(p_org,p_site,p_start);
  if lo is null then return jsonb_build_object('state','services_unconfirmed','amount',null,'paid',null);end if;
  select coalesce(sum(s.total),0) into actual from grillad_private.sales s where s.org=p_org and s.site=p_site and s.cancelled_at is null and s.created_at>=lo and s.created_at<hi and (p_kind='collective_bonus' or s.actor=p_employee);
  if p_kind='individual_bonus' then
   select * into v from grillad_private.compensation_rule_versions where org=p_org and site=p_site and employee=p_employee and effective_from<=p_start and changed_at<=lo order by effective_from desc,revision desc limit 1;
   if not found then return jsonb_build_object('state','rule_missing','amount',null,'paid',null);end if;
   amount:=case when actual>=g.amount then v.objective_bonus else 0 end;
   award_evidence:=jsonb_build_object('goal_revision',g.revision,'rule_revision',v.revision,'target',g.amount,'actual',actual);
  else
   select * into t from grillad_private.team_bonus_versions where org=p_org and site=p_site and month_start=p_start and changed_at<hi order by revision desc limit 1;
   if not found then return jsonb_build_object('state','rule_missing','amount',null,'paid',null);end if;
   idx:=array_position(t.employees,p_employee);n:=cardinality(t.employees);
   if idx is null then return jsonb_build_object('state','not_eligible','amount',null,'paid',null);end if;
   amount:=case when actual>=g.amount then t.pool/n+case when idx<=t.pool%n then 1 else 0 end else 0 end;
   award_evidence:=jsonb_build_object('goal_revision',g.revision,'team_revision',t.revision,'target',g.amount,'actual',actual,'pool',t.pool,'participants',n);
  end if;
  state:='ready';
 end if;
 if p_event is not null then
  if p_kind='collective_bonus' and exists(select 1 from grillad_private.payroll_awards z where z.org=p_org and z.site=p_site and z.kind=p_kind and z.period_start=p_start and z.period_end=p_end and z.evidence is distinct from award_evidence) then raise exception 'GRILLAD_PAYROLL_TEAM_REVIEW' using errcode='22023';end if;
  if state<>'ready' or amount is distinct from p_expected then raise exception 'GRILLAD_PAYROLL_REVIEW' using errcode='22023';end if;
  insert into grillad_private.payroll_awards values(p_org,p_site,p_employee,p_kind,p_start,p_end,amount,award_evidence,p_event,auth.uid(),now());state:='approved';
 end if;
 return jsonb_build_object('state',state,'amount',amount,'evidence',award_evidence,'paid',null,'event',p_event);
end $fn$;

-- Public RPCs are invokers; private functions independently enforce scope.
create function public.grillad_offers(p_org uuid,p_site uuid,p_offer uuid default null,p_revision integer default null,p_rule jsonb default null) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.offers(p_org,p_site,p_offer,p_revision,p_rule)$fn$;
revoke all on function grillad_private.offers(uuid,uuid,uuid,integer,jsonb),public.grillad_offers(uuid,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.offers(uuid,uuid,uuid,integer,jsonb),public.grillad_offers(uuid,uuid,uuid,integer,jsonb) to authenticated;
create function public.grillad_sell_offer(p_org uuid,p_site uuid,p_event uuid,p_payload jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.sell_offer(p_org,p_site,p_event,p_payload)$fn$;
revoke all on function grillad_private.sell_offer(uuid,uuid,uuid,jsonb),public.grillad_sell_offer(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.sell_offer(uuid,uuid,uuid,jsonb),public.grillad_sell_offer(uuid,uuid,uuid,jsonb) to authenticated;
create function public.grillad_roster(p_org uuid,p_site uuid,p_employee uuid,p_month date,p_revision integer default null,p_days jsonb default null) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.roster(p_org,p_site,p_employee,p_month,p_revision,p_days)$fn$;
revoke all on function grillad_private.roster(uuid,uuid,uuid,date,integer,jsonb),public.grillad_roster(uuid,uuid,uuid,date,integer,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.roster(uuid,uuid,uuid,date,integer,jsonb),public.grillad_roster(uuid,uuid,uuid,date,integer,jsonb) to authenticated;
create function public.grillad_envelopes(p_org uuid,p_site uuid,p_available bigint,p_personnel bigint) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.envelopes(p_org,p_site,p_available,p_personnel)$fn$;
revoke all on function grillad_private.envelopes(uuid,uuid,bigint,bigint),public.grillad_envelopes(uuid,uuid,bigint,bigint) from public,anon,authenticated;
grant execute on function grillad_private.envelopes(uuid,uuid,bigint,bigint),public.grillad_envelopes(uuid,uuid,bigint,bigint) to authenticated;
create function public.grillad_team_bonus(p_org uuid,p_site uuid,p_month date,p_revision integer default null,p_pool bigint default null,p_employees uuid[] default null) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.team_bonus(p_org,p_site,p_month,p_revision,p_pool,p_employees)$fn$;
revoke all on function grillad_private.team_bonus(uuid,uuid,date,integer,bigint,uuid[]),public.grillad_team_bonus(uuid,uuid,date,integer,bigint,uuid[]) from public,anon,authenticated;
grant execute on function grillad_private.team_bonus(uuid,uuid,date,integer,bigint,uuid[]),public.grillad_team_bonus(uuid,uuid,date,integer,bigint,uuid[]) to authenticated;
create function public.grillad_payroll_award(p_org uuid,p_site uuid,p_employee uuid,p_kind text,p_start date,p_end date,p_event uuid default null,p_expected bigint default null) returns jsonb language sql security invoker set search_path=pg_catalog as $fn$select grillad_private.payroll_award(p_org,p_site,p_employee,p_kind,p_start,p_end,p_event,p_expected)$fn$;
revoke all on function grillad_private.payroll_award(uuid,uuid,uuid,text,date,date,uuid,bigint),public.grillad_payroll_award(uuid,uuid,uuid,text,date,date,uuid,bigint) from public,anon,authenticated;
grant execute on function grillad_private.payroll_award(uuid,uuid,uuid,text,date,date,uuid,bigint),public.grillad_payroll_award(uuid,uuid,uuid,text,date,date,uuid,bigint) to authenticated;

-- Treat paid promotional baskets as sales notifications; free lines earn no per-unit commission.
create or replace function grillad_private.commission_sale(p_org uuid,p_site uuid,p_sale uuid,p_confirm boolean default false)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $fn$
declare r text;s grillad_private.sales%rowtype;v grillad_private.compensation_rule_versions%rowtype;a grillad_private.commission_journal%rowtype;
 rev grillad_private.commission_journal%rowtype;estimate bigint;basis_value numeric;state text;
begin
 r:=grillad_private.scope(p_org,p_site);
 if p_confirm is null or p_sale is null then raise exception 'GRILLAD_COMPENSATION_INPUT' using errcode='22023';end if;
 if p_confirm and r is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 if p_confirm then
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,0));
  if grillad_private.scope(p_org,p_site) is distinct from 'owner' then raise exception 'GRILLAD_ROLE' using errcode='42501';end if;
 end if;
 select * into s from grillad_private.sales where org=p_org and site=p_site and id=p_sale;
 if not found or (r is distinct from 'owner' and s.actor is distinct from auth.uid()) then raise exception 'GRILLAD_ACTOR_DENIED' using errcode='42501';end if;
 select * into a from grillad_private.commission_journal where org=p_org and site=p_site and sale=p_sale and kind='accrual';
 select * into rev from grillad_private.commission_journal where org=p_org and site=p_site and sale=p_sale and kind='reversal';
 select * into v from grillad_private.compensation_rule_versions where org=p_org and site=p_site and employee=s.actor and effective_from<=(s.created_at at time zone 'Africa/Douala')::date and changed_at<=s.created_at order by effective_from desc,revision desc limit 1;
 if v.revision is not null then
  basis_value:=case v.commission_basis when 'confirmed_revenue' then s.total::numeric when 'known_margin' then case when s.cost is not null then greatest(0,s.total::numeric-s.qty::numeric*s.cost) end when 'per_item' then case when s.total>0 then s.qty::numeric else 0 end end;
  if basis_value is not null then estimate:=case when v.commission_basis='per_item' then basis_value*v.per_item_amount else floor(basis_value*v.commission_bp/10000) end;end if;
 end if;
 if p_confirm then
  if s.cancelled_at is not null then
   if a.sale is not null and rev.sale is null then
    insert into grillad_private.commission_journal(org,site,sale,employee,rule_revision,kind,amount,recorded_by)
    values(p_org,p_site,p_sale,a.employee,a.rule_revision,'reversal',-a.amount,auth.uid()) returning * into rev;
   end if;
  elsif a.sale is null then
   if estimate is null then raise exception 'GRILLAD_COMMISSION_BASIS_UNKNOWN' using errcode='22023';end if;
   insert into grillad_private.commission_journal(org,site,sale,employee,rule_revision,kind,amount,recorded_by)
   values(p_org,p_site,p_sale,s.actor,v.revision,'accrual',estimate,auth.uid()) returning * into a;
  end if;
 end if;
 state:=case when rev.sale is not null then 'reversed' when s.cancelled_at is not null and a.sale is not null then 'reversal_required' when s.cancelled_at is not null then 'cancelled' when a.sale is not null then 'accrued' when estimate is null then 'unknown' else 'estimated' end;
 return jsonb_build_object('sale',p_sale,'employee',s.actor,'rule_revision',coalesce(a.rule_revision,v.revision),'state',state,
 'estimated',case when s.cancelled_at is null then estimate else null end,'accrued',a.amount,'reversed',rev.amount,
 'net_journal',case when a.sale is not null then a.amount+coalesce(rev.amount,0) end,'paid',null,'payment_recorded',false);
end $fn$;
create or replace function grillad_private.notice_feed(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text;u uuid:=auth.uid();out jsonb;preferences jsonb;security_events jsonb:='[]'::jsonb;
begin
 r:=grillad_private.scope(p_org,p_site);
 if r in ('owner','manager') then security_events:=coalesce(grillad_private.security_list(p_org,p_site)->'incidents','[]'::jsonb);end if;
 with all_events as (
 select 'event:'||e.id as id,case when action in ('sell','sell_basket','sell_offer') then 'sales' when action in ('prepare','adjust_stock') then 'stock' else 'cash' end as category,
 case when action in ('sell','sell_basket','sell_offer') then 'Vente confirmée' when action='prepare' then 'Préparation enregistrée' when action='adjust_stock' then 'Ajustement de stock enregistré' when action='cancel_expense' then 'Dépense annulée' when action='cash_recount_request' then 'Demande de recomptage enregistrée' when action='cash_recount_decide' then 'Décision de recomptage enregistrée' when action='close_cash' then 'Clôture de caisse enregistrée' else 'Dépense enregistrée' end as text,e.created_at at
 from grillad_private.events e where org=p_org and site=p_site and action in ('sell','sell_basket','sell_offer','prepare','adjust_stock','close_cash','expense','cancel_expense','cash_recount_request','cash_recount_decide') and (r<>'seller' or (e.actor=u and action in ('sell','sell_basket','sell_offer','prepare')))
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
