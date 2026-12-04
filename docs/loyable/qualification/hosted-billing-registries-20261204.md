# LOYABLE — Socle des registres commerciaux hébergés

Lot additif P0-C/D/G. Définitions et prédicats issus de 97d431c3, registre des offres avec defaults historiques, aucune activation et aucun changement du règlement historique. L'ancienne contrainte unit_price=1000 reste volontairement active jusqu'à la migration coordonnée du devis, du règlement et de la passerelle. Les nouveaux registres sont privés et non utilisés par l'API v16. Le retour arrière ne doit jamais supprimer un registre après utilisation : réconciliation et migration compensatoire après vérification des dépendances.

## SQL de migration

```sql
set local lock_timeout='3s';
set local statement_timeout='20s';
-- P0-C/D/G foundations only. No plan switch, no new subscription/credit operation.
do $guard$
begin
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('ly_bill_subscription','ly_bill_intent','ly_bill_period','ly_bill_credit','ly_auth_accounts','ly_auth_orgs') and c.relkind='r' and c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') and has_table_privilege('service_role',c.oid,'SELECT'))<>6 then raise exception 'LOYABLE baseline tables/ACL changed';end if;
 if exists(select 1 from information_schema.columns where table_schema='public' and ((table_name='ly_bill_subscription' and column_name='paid_plan') or (table_name in ('ly_bill_intent','ly_bill_period') and column_name in ('plan','tariff_version')) or (table_name='ly_bill_credit' and column_name='matched_market_intent'))) then raise exception 'LOYABLE column precondition changed';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('ly_bill_free_enrollment','ly_bill_market_intent','ly_bill_market_payment','ly_bill_market_declaration')) then raise exception 'LOYABLE registry precondition changed';end if;
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_free_candidate','ly_bill_services_candidate')) then raise exception 'LOYABLE predicate precondition changed';end if;
 if not exists(select 1 from pg_constraint where conrelid='public.ly_bill_intent'::regclass and conname='ly_bill_intent_unit_price_check' and pg_get_constraintdef(oid)='CHECK ((unit_price = 1000))') then raise exception 'LOYABLE legacy price constraint changed';end if;
end $guard$;
alter table public.ly_bill_subscription add column paid_plan text not null default 'legacy' check(paid_plan in ('legacy','access','premium'));
alter table public.ly_bill_intent add column plan text not null default 'legacy' check(plan in ('legacy','access','premium')), add column tariff_version text not null default 'legacy-v1', add constraint ly_bill_intent_plan_tariff_check check((plan='legacy' and tariff_version='legacy-v1' and unit_price=1000) or (plan='access' and tariff_version='marginal-v1' and unit_price=500) or (plan='premium' and tariff_version='marginal-v1' and unit_price=1000));
alter table public.ly_bill_period add column plan text not null default 'legacy' check(plan in ('legacy','access','premium')), add column tariff_version text not null default 'legacy-v1';
create table public.ly_bill_free_enrollment(org_id uuid primary key references public.ly_bill_subscription(org_id),actor uuid not null references public.ly_auth_accounts(id),activated_at timestamptz not null default now());
alter table public.ly_bill_free_enrollment enable row level security;
revoke all on public.ly_bill_free_enrollment from public,anon,authenticated;
grant select,insert on public.ly_bill_free_enrollment to service_role;
create table public.ly_bill_market_intent(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_auth_orgs(id),actor uuid not null references public.ly_auth_accounts(id),request_id uuid not null,product text not null check(product in ('pack6','extra1')),publications integer not null,amount bigint not null,channel text not null check(channel in ('mtn_momo','orange_money')),created_at timestamptz not null default now(),status text not null default 'pending' check(status in ('pending','confirmed')),unique(org_id,request_id),check((product='pack6' and publications=6 and amount=2000) or (product='extra1' and publications=1 and amount=500)));
create table public.ly_bill_market_payment(intent_id uuid primary key references public.ly_bill_market_intent(id),channel text not null,reference text not null,amount bigint not null check(amount>0),confirmed_at timestamptz not null default now(),unique(channel,reference));
do $market$declare t text;begin foreach t in array array['ly_bill_market_intent','ly_bill_market_payment'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert on public.%I to service_role',t);
end loop;end$market$;
grant update(status) on public.ly_bill_market_intent to service_role;
create table public.ly_bill_market_declaration(intent_id uuid primary key references public.ly_bill_market_intent(id),channel text not null,reference text not null check(reference ~ '^[A-Z0-9]{6,100}$'),payer text not null check(payer ~ '^6[0-9]{8}$'),occurred_at timestamptz not null,declared_at timestamptz not null default now(),unique(channel,reference));
alter table public.ly_bill_market_declaration enable row level security;
revoke all on public.ly_bill_market_declaration from public,anon,authenticated;
grant select,insert on public.ly_bill_market_declaration to service_role;
alter table public.ly_bill_credit add column matched_market_intent uuid unique references public.ly_bill_market_intent(id), add constraint ly_bill_credit_single_allocation_check check(matched_intent is null or matched_market_intent is null);
create function public.ly_bill_free_candidate(p_managed_units integer,p_active_tenants integer,p_ever_paid boolean,p_suspended boolean) returns boolean language sql immutable security invoker set search_path=pg_catalog,public as $$
select coalesce(p_managed_units between 0 and 1 and p_active_tenants between 0 and 2 and p_ever_paid is false and p_suspended is false,false)
$$;
revoke all on function public.ly_bill_free_candidate(integer,integer,boolean,boolean) from public,anon,authenticated;
grant execute on function public.ly_bill_free_candidate(integer,integer,boolean,boolean) to service_role;
-- Never treat FREE, unknown tier, inactive or suspended as a paid service entitlement.
-- Candidate primitive: existing N5 paid-only guards remain in force.
create function public.ly_bill_services_candidate(p_tier text,p_paid_active boolean,p_suspended boolean) returns boolean language sql immutable security invoker set search_path=pg_catalog,public as $$
select coalesce(p_tier in ('access','premium') and p_paid_active is true and p_suspended is false,false)
$$;
revoke all on function public.ly_bill_services_candidate(text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.ly_bill_services_candidate(text,boolean,boolean) to service_role;
-- Preserve legacy settlement and quote implementations; the old unit_price=1000 check intentionally remains.
-- Verify ACLs and compatibility without activating or creating an account/intent.
do $verify$
declare n integer; t integer;
begin
 if (select count(*) from pg_class c join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname='public' and c.relname in ('ly_bill_free_enrollment','ly_bill_market_intent','ly_bill_market_payment','ly_bill_market_declaration') and c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') and has_table_privilege('service_role',c.oid,'SELECT,INSERT'))<>4 then raise exception 'LOYABLE registry ACL';end if;
 if (select count(*) from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public' and p.proname in ('ly_bill_free_candidate','ly_bill_services_candidate') and not p.prosecdef and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE') and has_function_privilege('service_role',p.oid,'EXECUTE'))<>2 then raise exception 'LOYABLE predicate ACL';end if;
 for n in 0..2 loop for t in 0..3 loop
 if public.ly_bill_free_candidate(n,t,false,false) is distinct from (n<=1 and t<=2) then raise exception 'LOYABLE FREE boundary';end if;
 end loop;end loop;
 if public.ly_bill_free_candidate(1,2,true,false) or public.ly_bill_free_candidate(1,2,false,true) or public.ly_bill_free_candidate(null,2,false,false) or public.ly_bill_services_candidate('free',true,false) or not public.ly_bill_services_candidate('access',true,false) or not public.ly_bill_services_candidate('premium',true,false) then raise exception 'LOYABLE entitlement predicate';end if;
 if not exists(select 1 from pg_constraint where conrelid='public.ly_bill_intent'::regclass and conname='ly_bill_intent_unit_price_check') then raise exception 'LOYABLE legacy guard lost';end if;
end $verify$;

```
