begin;
-- Adaptation of NAXA/ZIPPLE balanced journal and scoped account plan.
-- No fiscal default, no automatic posting or implicit cash recognition.
create table bootik.bk_finance_accounts(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,
 code text not null check(code ~ '^[A-Z0-9][A-Z0-9._-]{1,19}$'),label text not null check(length(label) between 2 and 120),
 category text not null check(category in ('cash','bank','mobile_money','receivable','payable','inventory','revenue','expense','equity','other')),
 actor uuid not null,created_at timestamptz not null default clock_timestamp(),
 unique(organization_id,app_id,activity_id,code),unique(id,organization_id,app_id,activity_id),
 foreign key(activity_id,organization_id,app_id) references bootik.bk_activities(id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id)
);
create table bootik.bk_finance_entries(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,actor uuid not null,
 journal text not null check(journal in ('sales','purchases','cash','bank','general')),
 entry_date date not null,label text not null check(length(label) between 3 and 200),
 source_kind text not null check(source_kind in ('manual','sale','cost','purchase_receipt','supplier_payment','cash_expense','cash_in','cash_out','sale_return')),
 source_id uuid,lines jsonb not null,amount_fcfa numeric not null check(amount_fcfa>0),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id),
 check((source_kind='manual')=(source_id is null)),check(jsonb_typeof(lines)='array' and jsonb_array_length(lines) between 2 and 20)
);
create unique index bk_finance_unique_source on bootik.bk_finance_entries(organization_id,app_id,activity_id,location_id,source_kind,source_id) where source_id is not null;
create index bk_finance_period on bootik.bk_finance_entries(organization_id,app_id,activity_id,location_id,entry_date);
alter table bootik.bk_finance_accounts enable row level security;
alter table bootik.bk_finance_accounts force row level security;
alter table bootik.bk_finance_entries enable row level security;
alter table bootik.bk_finance_entries force row level security;
revoke all on bootik.bk_finance_accounts,bootik.bk_finance_entries from public,anon,authenticated;
create policy bk_runtime_finance_accounts on bootik.bk_finance_accounts to bootik_runtime using(true) with check(true);
create policy bk_runtime_finance_entries on bootik.bk_finance_entries to bootik_runtime using(true) with check(true);
grant select,insert on bootik.bk_finance_accounts,bootik.bk_finance_entries to bootik_runtime;

create function bootik.bk_finance_scope(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_write boolean default false)
returns text language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare u text; f text;
begin
 u:=bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'dashboard');
 if p_write then
  select function_code into f from bootik.bk_member_functions where organization_id=p_org and app_id=p_app and user_id=p_actor;
  if found and f not in ('director','site_manager','accountant') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 end if;
 return u;
end $$;
create function bootik.bk_finance_account_create(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_code text,p_label text,p_category text)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare old bootik.bk_finance_accounts%rowtype; c text; l text;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 if not exists(select 1 from bootik.bk_members where organization_id=p_org and app_id=p_app and user_id=p_actor and role='promoteur') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 c:=upper(btrim(coalesce(p_code,'')));l:=btrim(coalesce(p_label,''));
 if p_id is null or c !~ '^[A-Z0-9][A-Z0-9._-]{1,19}$' or length(l) not between 2 and 120 or p_category is null or p_category not in ('cash','bank','mobile_money','receivable','payable','inventory','revenue','expense','equity','other') then raise exception 'BOOTIK_ACCOUNT_INVALID';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':finance-account:'||p_id::text,0));
 select * into old from bootik.bk_finance_accounts where id=p_id and organization_id=p_org and app_id=p_app;
 if found then
  if (old.activity_id,old.actor,old.code,old.label,old.category) is distinct from (p_activity,p_actor,c,l,p_category) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;
 end if;
 insert into bootik.bk_finance_accounts(id,organization_id,app_id,activity_id,code,label,category,actor) values(p_id,p_org,p_app,p_activity,c,l,p_category,p_actor);
 return p_id;
end $$;
-- Internal source catalog: amounts from immutable operational records, no duplicate checkout revenue.
create function bootik.bk_finance_sources(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_start date,p_end date)
returns table(kind text,source_id uuid,event_date date,amount numeric,label text)
language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity);
 return query
 select q.kind,q.id,q.d,q.amt,q.lbl from (
 select 'sale'::text as kind,s.id,(s.created_at at time zone 'Africa/Douala')::date as d,s.total_fcfa::numeric as amt,'Vente enregistrée'::text as lbl
 from bootik.bk_sales s where (s.organization_id,s.app_id,s.activity_id,s.location_id)=(p_org,p_app,p_activity,p_site)
 union all
 select 'cost',s.id,(s.created_at at time zone 'Africa/Douala')::date,s.cost_of_goods_fcfa,'Coût des marchandises vendues'
 from bootik.bk_sales s where (s.organization_id,s.app_id,s.activity_id,s.location_id)=(p_org,p_app,p_activity,p_site) and s.cost_of_goods_fcfa is not null
 union all
 select 'purchase_receipt',p.id,(p.created_at at time zone 'Africa/Douala')::date,p.amount_fcfa::numeric,'Réception fournisseur (hors fret)'
 from bootik.bk_purchase_receipts p join bootik.bk_purchase_orders o on o.id=p.order_id where (o.organization_id,o.app_id,o.activity_id,o.location_id)=(p_org,p_app,p_activity,p_site)
 union all
 select 'sale_return',r.id,(r.created_at at time zone 'Africa/Douala')::date,r.amount_fcfa::numeric,'Avoir de gestion sur retour espèces'
 from bootik.bk_customer_returns r where (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site)
 union all
 select 'supplier_payment',p.id,(p.created_at at time zone 'Africa/Douala')::date,p.amount_fcfa::numeric,'Règlement fournisseur déclaré'
 from bootik.bk_supplier_payments p join bootik.bk_purchase_orders o on o.id=p.order_id where (o.organization_id,o.app_id,o.activity_id,o.location_id)=(p_org,p_app,p_activity,p_site)
 union all
 select case m.kind when 'expense' then 'cash_expense' when 'in' then 'cash_in' else 'cash_out' end,m.id,(m.created_at at time zone 'Africa/Douala')::date,m.amount_fcfa::numeric,m.reason
 from bootik.bk_cash_movements m join bootik.bk_cash_sessions s on s.id=m.session_id join bootik.bk_registers r on r.id=s.register_id
 where (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site)
 ) q where q.amt>0 and q.d between p_start and p_end;
end $$;
create function bootik.bk_finance_post(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare old bootik.bk_finance_entries%rowtype; j text; lbl text; k text; sid uuid; day date; today date;
 raw jsonb; line jsonb; norm jsonb:='[]'::jsonb; aid uuid; dr numeric; cr numeric; td numeric:=0; tc numeric:=0; seen uuid[]:=array[]::uuid[]; src record;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 if p_id is null or jsonb_typeof(p_data) is distinct from 'object' then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
 j:=p_data->>'journal';lbl:=btrim(coalesce(p_data->>'label',''));k:=p_data->>'source_kind';raw:=p_data->'lines';
 today:=(now() at time zone 'Africa/Douala')::date;
 if j is null or j not in ('sales','purchases','cash','bank','general') or length(lbl) not between 3 and 200 or k is null or k not in ('manual','sale','cost','purchase_receipt','supplier_payment','cash_expense','cash_in','cash_out','sale_return') or jsonb_typeof(raw) is distinct from 'array' then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
 if jsonb_array_length(raw) not between 2 and 20 then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
 if k='manual' then
  if p_data->>'source_id' is not null or coalesce(p_data->>'entry_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
  day:=(p_data->>'entry_date')::date;
  if day>today or day<today-1826 then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
 else
  sid:=(p_data->>'source_id')::uuid;
  if sid is null then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
  select * into src from bootik.bk_finance_sources(p_org,p_app,p_actor,p_site,p_activity,today-1826,today) s where s.kind=k and s.source_id=sid;
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;day:=src.event_date;
 end if;
 for line in select value from jsonb_array_elements(raw) loop
  aid:=(line->>'account_id')::uuid;
  if aid is null or aid=any(seen) or coalesce(line->>'debit_fcfa','') !~ '^[0-9]{1,16}$' or coalesce(line->>'credit_fcfa','') !~ '^[0-9]{1,16}$' then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
  dr:=(line->>'debit_fcfa')::numeric;cr:=(line->>'credit_fcfa')::numeric;
  if (dr>0)=(cr>0) or dr>9007199254740991 or cr>9007199254740991 then raise exception 'BOOTIK_JOURNAL_INVALID';end if;
  if not exists(select 1 from bootik.bk_finance_accounts where id=aid and organization_id=p_org and app_id=p_app and activity_id=p_activity) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  seen:=array_append(seen,aid);td:=td+dr;tc:=tc+cr;
  norm:=norm||jsonb_build_array(jsonb_build_object('account_id',aid,'debit_fcfa',dr::text,'credit_fcfa',cr::text));
 end loop;
 if td<>tc or td<=0 or td>9007199254740991 then raise exception 'BOOTIK_UNBALANCED_ENTRY';end if;
 if k<>'manual' then if td<>src.amount then raise exception 'BOOTIK_SOURCE_AMOUNT_MISMATCH';end if;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':finance-entry:'||p_id::text,0));
 select * into old from bootik.bk_finance_entries where id=p_id and organization_id=p_org and app_id=p_app;
 if found then
  if (old.activity_id,old.location_id,old.actor,old.journal,old.entry_date,old.label,old.source_kind,old.source_id,old.lines) is distinct from (p_activity,p_site,p_actor,j,day,lbl,k,sid,norm) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return old.id;
 end if;
 insert into bootik.bk_finance_entries(id,organization_id,app_id,activity_id,location_id,actor,journal,entry_date,label,source_kind,source_id,lines,amount_fcfa)
 values(p_id,p_org,p_app,p_activity,p_site,p_actor,j,day,lbl,k,sid,norm,td);
 return p_id;
end $$;
create function bootik.bk_finance_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_sites uuid[],p_days integer)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare u text; s uuid; today date; start_day date; answer jsonb;
begin
 u:=bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity);
 if p_days is null or p_days not in (30,90,365) or p_sites is null or cardinality(p_sites) not between 1 and 50 or not(p_site=any(p_sites)) or array_position(p_sites,null) is not null or cardinality(p_sites)<>(select count(distinct x) from unnest(p_sites) x) then raise exception 'BOOTIK_FINANCE_INVALID_SCOPE';end if;
 if cardinality(p_sites)>1 and not bootik.bk_has_capability(p_org,p_app,u,'consolidation') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 foreach s in array p_sites loop perform bootik.bk_finance_scope(p_org,p_app,p_actor,s,p_activity);end loop;
 today:=(now() at time zone 'Africa/Douala')::date;start_day:=today-(p_days-1);
 with entries as (
 select e.*,l.display_name as site_name from bootik.bk_finance_entries e join bootik.bk_locations l on (l.id,l.organization_id,l.app_id)=(e.location_id,e.organization_id,e.app_id)
 where (e.organization_id,e.app_id,e.activity_id)=(p_org,p_app,p_activity) and e.location_id=any(p_sites) and e.entry_date between start_day and today
 ), expanded as (
 select e.location_id,e.site_name,(line->>'account_id')::uuid as aid,(line->>'debit_fcfa')::numeric as dr,(line->>'credit_fcfa')::numeric as cr from entries e cross join lateral jsonb_array_elements(e.lines) line
 ), bal as (
 select a.id,a.code,a.label,a.category,coalesce(sum(x.dr),0)::text as debit_fcfa,coalesce(sum(x.cr),0)::text as credit_fcfa,(coalesce(sum(x.dr),0)-coalesce(sum(x.cr),0))::text as net_fcfa
 from bootik.bk_finance_accounts a left join expanded x on x.aid=a.id where (a.organization_id,a.app_id,a.activity_id)=(p_org,p_app,p_activity) group by a.id
 ), per_site as (
 select l.id,l.display_name,coalesce(sum(e.amount_fcfa),0)::text as debit_fcfa,coalesce(sum(e.amount_fcfa),0)::text as credit_fcfa,count(e.id) as entry_count
 from bootik.bk_locations l left join entries e on e.location_id=l.id where l.organization_id=p_org and l.app_id=p_app and l.id=any(p_sites) group by l.id,l.display_name
 ), visible as (select id,location_id,site_name,journal,entry_date,label,source_kind,source_id,lines,amount_fcfa::text as amount_fcfa from entries order by entry_date desc,created_at desc,id limit 200),
 pending as (
 select q.kind,q.source_id,q.event_date,q.amount::text as amount_fcfa,q.label from bootik.bk_finance_sources(p_org,p_app,p_actor,p_site,p_activity,start_day,today) q
 where not exists(select 1 from bootik.bk_finance_entries e where (e.organization_id,e.app_id,e.activity_id,e.location_id,e.source_kind,e.source_id)=(p_org,p_app,p_activity,p_site,q.kind,q.source_id))
 order by q.event_date desc,q.kind,q.source_id limit 101
 ), pending_shown as (select * from pending limit 100)
 select jsonb_build_object('activity_id',p_activity,'universe',u,'start_date',start_day,'end_date',today,'sites',p_sites,
 'accounts',coalesce((select jsonb_agg(to_jsonb(bal) order by code) from bal),'[]'::jsonb),
 'site_totals',coalesce((select jsonb_agg(to_jsonb(per_site) order by display_name,id) from per_site),'[]'::jsonb),
 'entries',coalesce((select jsonb_agg(to_jsonb(visible) order by entry_date desc,id) from visible),'[]'::jsonb),
 'entry_count',(select count(*) from entries),'total_debit_fcfa',coalesce((select sum(dr) from expanded),0)::text,'total_credit_fcfa',coalesce((select sum(cr) from expanded),0)::text,
 'pending',coalesce((select jsonb_agg(to_jsonb(pending_shown) order by event_date desc,kind,source_id) from pending_shown),'[]'::jsonb),
 'pending_truncated',(select count(*)>100 from pending),'consolidation_allowed',bootik.bk_has_capability(p_org,p_app,u,'consolidation')) into answer;
 return answer;
end $$;
revoke all on function bootik.bk_finance_scope(uuid,uuid,uuid,uuid,uuid,boolean),bootik.bk_finance_account_create(uuid,uuid,uuid,uuid,uuid,uuid,text,text,text),bootik.bk_finance_sources(uuid,uuid,uuid,uuid,uuid,date,date),bootik.bk_finance_post(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_finance_state(uuid,uuid,uuid,uuid,uuid,uuid[],integer) from public,anon,authenticated;
grant execute on function bootik.bk_finance_scope(uuid,uuid,uuid,uuid,uuid,boolean),bootik.bk_finance_account_create(uuid,uuid,uuid,uuid,uuid,uuid,text,text,text),bootik.bk_finance_sources(uuid,uuid,uuid,uuid,uuid,date,date),bootik.bk_finance_post(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_finance_state(uuid,uuid,uuid,uuid,uuid,uuid[],integer) to bootik_runtime;
commit;
