-- Local candidate after 0006: ZIPPLE financial reporting invariants, no production.
begin;
create table kiosko_private.budgets(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,
 month_start date not null check(isfinite(month_start) and extract(day from month_start)=1),
 category text not null check(category in ('rent','utilities','staff','transport','other')),
 amount bigint not null check(amount between 0 and 9007199254740991),actor uuid not null references auth.users(id),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,site_id,month_start,category),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
alter table kiosko_private.budgets enable row level security;
revoke all on kiosko_private.budgets from public,anon,authenticated;
create function kiosko_private.create_budget(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_month date,p_category text,p_amount bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.budgets%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_month is null or not isfinite(p_month) or extract(day from p_month)<>1 or p_category is null or p_category not in ('rent','utilities','staff','transport','other') or p_amount is null or p_amount not between 0 and 9007199254740991 then raise exception 'invalid_budget' using errcode='22023';end if;
 insert into kiosko_private.budgets(org_id,app_id,site_id,event_id,month_start,category,amount,actor) values(p_org,p_app,p_site,p_id,p_month,p_category,p_amount,auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.budgets where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.site_id<>p_site or r.actor<>auth.uid() or r.month_start<>p_month or r.category<>p_category or r.amount<>p_amount then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(r);
end;
$body$;
create function kiosko_private.budget_report(p_org uuid,p_app uuid,p_site uuid,p_month date)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
declare lo timestamptz;hi timestamptz;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_month is null or not isfinite(p_month) or extract(day from p_month)<>1 then raise exception 'invalid_month' using errcode='22023';end if;
 lo:=p_month::timestamp at time zone 'Africa/Douala';hi:=(p_month+interval '1 month') at time zone 'Africa/Douala';
 return (with cats as (select unnest(array['rent','utilities','staff','transport','other']) category), actual as (
 select category,sum(amount) amount from kiosko_private.expenses where org_id=p_org and app_id=p_app and site_id=p_site and created_at>=lo and created_at<hi group by category)
 select jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'month',p_month,'basis','declared_unverified','lines',jsonb_agg(jsonb_build_object('category',c.category,'budget_xaf',b.amount::text,'declared_expense_xaf',coalesce(a.amount,0)::text,'remaining_xaf',(b.amount-coalesce(a.amount,0))::text) order by c.category))
 from cats c left join kiosko_private.budgets b on b.org_id=p_org and b.app_id=p_app and b.site_id=p_site and b.month_start=p_month and b.category=c.category left join actual a on a.category=c.category);
end;
$body$;
create function kiosko_private.group_summary(p_org uuid,p_app uuid,p_from date,p_to date)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
declare l record;r jsonb;sites integer:=0;covered integer:=0;unknown integer:=0;rev numeric:=0;cogs numeric:=0;fees numeric:=0;expenses numeric:=0;lo timestamptz;hi timestamptz;
begin
 if not exists(select 1 from famille_core.locations where organization_id=p_org and status='active' and kiosko_private.owner_scope(p_org,p_app,id)) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_to<p_from or p_to-p_from>366 or p_to>(now() at time zone 'Africa/Douala')::date then raise exception 'invalid_period' using errcode='22023';end if;
 lo:=p_from::timestamp at time zone 'Africa/Douala';hi:=(p_to+1)::timestamp at time zone 'Africa/Douala';
 for l in select id from famille_core.locations where organization_id=p_org and status='active' loop
  sites:=sites+1;
  if not kiosko_private.owner_scope(p_org,p_app,l.id) or not exists(select 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=l.id) then continue;end if;
  covered:=covered+1;r:=kiosko_private.commercial_margin(p_org,p_app,l.id,p_from,p_to);
  rev:=rev+(r->>'declared_sales_xaf')::numeric;
  if r->>'declared_cogs_xaf' is null then unknown:=unknown+1;else cogs:=cogs+(r->>'declared_cogs_xaf')::numeric;end if;
  fees:=fees+(select coalesce(sum(amount),0) from kiosko_private.commissions where org_id=p_org and app_id=p_app and site_id=l.id and created_at>=lo and created_at<hi);
  expenses:=expenses+(select coalesce(sum(amount),0) from kiosko_private.expenses where org_id=p_org and app_id=p_app and site_id=l.id and created_at>=lo and created_at<hi);
 end loop;
 return jsonb_build_object('sites_expected',sites,'sites_covered',covered,'complete_scope',sites=covered,'unknown_cost_sites',unknown,
 'declared_sales_xaf',case when sites=covered then rev::text else null end,'declared_cogs_xaf',case when sites=covered and unknown=0 then cogs::text else null end,
 'declared_margin_xaf',case when sites=covered and unknown=0 then (rev-cogs)::text else null end,'declared_commissions_xaf',case when sites=covered then fees::text else null end,
 'declared_expenses_xaf',case when sites=covered then expenses::text else null end,'profit_xaf',null,'basis','declared_unverified','internal_transfers_excluded',true);
end;
$body$;
revoke all on function kiosko_private.create_budget(uuid,uuid,uuid,uuid,date,text,bigint),kiosko_private.budget_report(uuid,uuid,uuid,date),kiosko_private.group_summary(uuid,uuid,date,date) from public,anon,authenticated;
grant execute on function kiosko_private.create_budget(uuid,uuid,uuid,uuid,date,text,bigint),kiosko_private.budget_report(uuid,uuid,uuid,date),kiosko_private.group_summary(uuid,uuid,date,date) to authenticated;
commit;
