# LOYABLE — Socle tarifaire hébergé

Source exacte N2 97d431c3. Fonctions pures, sans table ni activation, prix historiques conservés. Le rollback est une migration distincte, après inventaire des dépendances ; ne pas supprimer automatiquement.

## SQL de migration

```sql
set local lock_timeout='3s';
set local statement_timeout='20s';
do $guard$ begin if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_catalog_price','ly_bill_plan_amount')) then raise exception 'LOYABLE catalogue already exists';end if;end $guard$;
create function public.ly_bill_catalog_price(p_tier text,p_units integer,p_cadence text,p_annual_eligible boolean) returns bigint language sql immutable security invoker set search_path=pg_catalog,public as $$
select case when p_units>0 and p_tier in ('access','premium') and (p_cadence='monthly' or (p_cadence='annual' and p_annual_eligible is true)) then (least(p_units::bigint,5)*500 + least(greatest(p_units::bigint-5,0),15)*400 + least(greatest(p_units::bigint-20,0),30)*300 + greatest(p_units::bigint-50,0)*250) * case p_tier when 'access' then 1 else 2 end * case p_cadence when 'annual' then 10 else 1 end else null end
$$;
revoke all on function public.ly_bill_catalog_price(text,integer,text,boolean) from public,anon,authenticated;
grant execute on function public.ly_bill_catalog_price(text,integer,text,boolean) to service_role;

create function public.ly_bill_plan_amount(p_plan text,p_units integer,p_cadence text,p_annual_eligible boolean) returns bigint language sql immutable security invoker set search_path=pg_catalog,public as $amount$
select case when p_plan='legacy' and p_units>0 and (p_cadence='monthly' or (p_cadence='annual' and p_annual_eligible is true)) then p_units::bigint*1000*case when p_cadence='annual' then 10 else 1 end else public.ly_bill_catalog_price(p_plan,p_units,p_cadence,p_annual_eligible) end
$amount$;
revoke all on function public.ly_bill_plan_amount(text,integer,text,boolean) from public,anon,authenticated;
grant execute on function public.ly_bill_plan_amount(text,integer,text,boolean) to service_role;
do $verify$ declare n integer;expected bigint;begin
 foreach n in array array[1,5,6,20,21,50,51,100,101,200] loop
 expected:=case n when 1 then 500 when 5 then 2500 when 6 then 2900 when 20 then 8500 when 21 then 8800 when 50 then 17500 when 51 then 17750 when 100 then 30000 when 101 then 30250 when 200 then 55000 end;
 if public.ly_bill_catalog_price('access',n,'monthly',false) is distinct from expected or public.ly_bill_catalog_price('premium',n,'monthly',false) is distinct from expected*2 or public.ly_bill_catalog_price('access',n,'annual',true) is distinct from expected*10 or public.ly_bill_catalog_price('premium',n,'annual',true) is distinct from expected*20 or public.ly_bill_plan_amount('legacy',n,'monthly',false) is distinct from n::bigint*1000 then raise exception 'LOYABLE tariff mismatch %',n;end if;
 end loop;
 if public.ly_bill_catalog_price('access',0,'monthly',true) is not null or public.ly_bill_catalog_price('premium',1,'annual',false) is not null or public.ly_bill_catalog_price('other',1,'monthly',true) is not null or public.ly_bill_catalog_price('access',1,'annual',null) is not null then raise exception 'LOYABLE invalid quote';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_catalog_price','ly_bill_plan_amount') and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>2 then raise exception 'LOYABLE catalogue ACL';end if;
end $verify$;

```
