-- Candidate N2, isolated test stack only. Never applied to hosted project.
begin;
create table public.ly_bill_subscription(org_id uuid primary key references public.ly_auth_orgs(id),valid_until timestamptz,administratively_suspended boolean not null default false,annual_eligible boolean not null default false,quantity_revision bigint not null default 0,room_count integer not null default 0 check(room_count>=0),cadence text not null default 'monthly' check(cadence in ('monthly','annual')),paid_rooms integer not null default 0 check(paid_rooms>=0),paid_plan text not null default 'legacy' check(paid_plan in ('legacy','access','premium')));
-- FREE is not a paid period and can never satisfy ly_bill_active.
create table public.ly_bill_free_enrollment(org_id uuid primary key references public.ly_bill_subscription(org_id),actor uuid not null references public.ly_auth_accounts(id),activated_at timestamptz not null default now());
alter table public.ly_bill_free_enrollment enable row level security;
revoke all on public.ly_bill_free_enrollment from public,anon,authenticated;
grant select,insert on public.ly_bill_free_enrollment to service_role;
create table public.ly_bill_quantity_history(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_bill_subscription(org_id),old_count integer not null,new_count integer not null,actor uuid not null references public.ly_auth_accounts(id),observed_at timestamptz not null default now(),effective_at timestamptz,revision bigint not null,unique(org_id,revision));
create table public.ly_bill_intent(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_bill_subscription(org_id),actor uuid not null references public.ly_auth_accounts(id),request_id uuid not null,rooms integer not null check(rooms>0),unit_price integer not null check(unit_price in (500,1000)),cadence text not null check(cadence in ('monthly','annual')),amount bigint not null check(amount>0),quantity_revision bigint not null,channel text not null check(channel in ('mtn_momo','orange_money')),created_at timestamptz not null default now(),status text not null default 'pending' check(status in ('pending','confirmed','cancelled','refunded')),unique(org_id,request_id),plan text not null default 'legacy' check(plan in ('legacy','access','premium')),tariff_version text not null default 'legacy-v1' check((plan='legacy' and tariff_version='legacy-v1' and unit_price=1000) or (plan='access' and tariff_version='marginal-v1' and unit_price=500) or (plan='premium' and tariff_version='marginal-v1' and unit_price=1000)));
create table public.ly_bill_payment(event_id text primary key,intent_id uuid not null unique references public.ly_bill_intent(id),channel text not null,provider_ref text not null,amount bigint not null,confirmed_at timestamptz not null default now(),unique(channel,provider_ref));
-- Independent Marketplace payment ledger, not a subscription and not a publication authorization.
create table public.ly_bill_market_intent(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_auth_orgs(id),actor uuid not null references public.ly_auth_accounts(id),request_id uuid not null,product text not null check(product in ('pack6','extra1')),publications integer not null,amount bigint not null,channel text not null check(channel in ('mtn_momo','orange_money')),created_at timestamptz not null default now(),status text not null default 'pending' check(status in ('pending','confirmed')),unique(org_id,request_id),check((product='pack6' and publications=6 and amount=2000) or (product='extra1' and publications=1 and amount=500)));
create table public.ly_bill_market_payment(intent_id uuid primary key references public.ly_bill_market_intent(id),channel text not null,reference text not null,amount bigint not null check(amount>0),confirmed_at timestamptz not null default now(),unique(channel,reference));
do $market$declare t text;begin foreach t in array array['ly_bill_market_intent','ly_bill_market_payment'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert on public.%I to service_role',t);
end loop;end$market$;
grant update(status) on public.ly_bill_market_intent to service_role;
create table public.ly_bill_period(intent_id uuid primary key references public.ly_bill_intent(id),org_id uuid not null references public.ly_bill_subscription(org_id),starts_at timestamptz not null,ends_at timestamptz not null,rooms integer not null,amount bigint not null,plan text not null default 'legacy' check(plan in ('legacy','access','premium')),tariff_version text not null default 'legacy-v1',check(ends_at>starts_at));
create table public.ly_bill_reminder(org_id uuid not null references public.ly_bill_subscription(org_id),deadline timestamptz not null,rooms integer not null,amount bigint not null,created_at timestamptz not null default now(),state text not null default 'prepared' check(state in ('prepared','sent','read','cancelled')),primary key(org_id,deadline));
create table public.ly_bill_referral_code(org_id uuid primary key references public.ly_bill_subscription(org_id),code text not null unique check(code ~ '^LYR-[A-F0-9]{24}$'),revoked boolean not null default false);
create table public.ly_bill_referral(child_org uuid primary key references public.ly_bill_subscription(org_id),parent_org uuid not null references public.ly_bill_referral_code(org_id),attached_at timestamptz not null default now(),qualified_at timestamptz,review_reason text check(review_reason in ('duplicate_name','duplicate_payer')),invalidated_at timestamptz,first_intent uuid unique references public.ly_bill_intent(id),check(child_org<>parent_org));
create table public.ly_bill_reward(parent_org uuid not null references public.ly_bill_referral_code(org_id),wave integer not null check(wave>0),child_orgs uuid[] not null,earned_at timestamptz not null default now(),applied_at timestamptz,state text not null default 'earned' check(state in ('earned','applied','review')),primary key(parent_org,wave),check(cardinality(child_orgs)=3));
create table public.ly_bill_listing(id uuid primary key,org_id uuid not null references public.ly_bill_subscription(org_id),partner boolean not null default true,publication_state text not null check(publication_state in ('draft','published','withdrawn','occupied','rejected')),expires_at timestamptz);
do $$declare t text;begin foreach t in array array['ly_bill_subscription','ly_bill_quantity_history','ly_bill_intent','ly_bill_payment','ly_bill_period','ly_bill_reminder','ly_bill_referral_code','ly_bill_referral','ly_bill_reward','ly_bill_listing'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on public.%I to service_role',t);
end loop;end$$;
create function public.ly_bill_active(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
select exists(select 1 from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id where s.org_id=p_org and o.active and not s.administratively_suspended and s.valid_until>now())
$$;
create function public.ly_bill_owner(p_actor uuid,p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
select exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='owner' and a.active and o.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)))
$$;
create function public.ly_bill_free_enrolled(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select exists(select 1 from public.ly_bill_free_enrollment e join public.ly_bill_subscription s on s.org_id=e.org_id where e.org_id=p_org and s.valid_until is null and s.paid_rooms=0 and not exists(select 1 from public.ly_bill_period p where p.org_id=e.org_id) and not exists(select 1 from public.ly_bill_payment p join public.ly_bill_intent i on i.id=p.intent_id where i.org_id=e.org_id))
$free$;
-- N4 replaces the inventory predicate with authoritative table counts before FREE can be activated.
create function public.ly_bill_free_active(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select false
$free$;
create function public.ly_bill_core_active(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select public.ly_bill_active(p_org) or public.ly_bill_free_active(p_org)
$free$;
revoke all on function public.ly_bill_free_enrolled(uuid),public.ly_bill_free_active(uuid),public.ly_bill_core_active(uuid) from public,anon,authenticated;
grant execute on function public.ly_bill_free_enrolled(uuid),public.ly_bill_free_active(uuid),public.ly_bill_core_active(uuid) to service_role;
-- Only the trusted inventory projection calls this; no client quantity setter.
create function public.ly_bill_observe_quantity(p_org uuid,p_actor uuid,p_count integer,p_expected bigint) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare s public.ly_bill_subscription%rowtype;
begin
 if p_count is null or p_count<0 or not public.ly_bill_owner(p_actor,p_org) then return false;end if;
 select * into s from public.ly_bill_subscription where org_id=p_org for update;
 if not found or s.quantity_revision<>p_expected then return false;end if;
 if s.room_count=p_count then return true;end if;
 update public.ly_bill_subscription set room_count=p_count,quantity_revision=quantity_revision+1 where org_id=p_org;
 insert into public.ly_bill_quantity_history(org_id,old_count,new_count,actor,revision) values(p_org,s.room_count,p_count,p_actor,s.quantity_revision+1);
 return true;
end$$;
-- Versioned tariff approved 04/12/2026. Marginal pricing for explicitly selected new plans.
create function public.ly_bill_catalog_price(p_tier text,p_units integer,p_cadence text,p_annual_eligible boolean) returns bigint language sql immutable security invoker set search_path=pg_catalog,public as $$
select case when p_units>0 and p_tier in ('access','premium') and (p_cadence='monthly' or (p_cadence='annual' and p_annual_eligible is true)) then (least(p_units::bigint,5)*500 + least(greatest(p_units::bigint-5,0),15)*400 + least(greatest(p_units::bigint-20,0),30)*300 + greatest(p_units::bigint-50,0)*250) * case p_tier when 'access' then 1 else 2 end * case p_cadence when 'annual' then 10 else 1 end else null end
$$;
revoke all on function public.ly_bill_catalog_price(text,integer,text,boolean) from public,anon,authenticated;
grant execute on function public.ly_bill_catalog_price(text,integer,text,boolean) to service_role;

create function public.ly_bill_plan_amount(p_plan text,p_units integer,p_cadence text,p_annual_eligible boolean) returns bigint language sql immutable security invoker set search_path=pg_catalog,public as $amount$
select case when p_plan='legacy' and p_units>0 and (p_cadence='monthly' or (p_cadence='annual' and p_annual_eligible is true)) then p_units::bigint*1000*case when p_cadence='annual' then 10 else 1 end else public.ly_bill_catalog_price(p_plan,p_units,p_cadence,p_annual_eligible) end
$amount$;
-- Explicit plan quote; no client amount, no automatic repricing of open intents.
create function public.ly_bill_quote_plan(p_actor uuid,p_org uuid,p_cadence text,p_channel text,p_request uuid,p_plan text) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $quote$
declare s public.ly_bill_subscription%rowtype; existing public.ly_bill_intent%rowtype; out_id uuid; chosen text; amount_due bigint;
begin
 if not public.ly_bill_owner(p_actor,p_org) or p_cadence is null or p_cadence not in ('monthly','annual') or p_channel is null or p_channel not in ('mtn_momo','orange_money') or p_request is null or (p_plan is not null and p_plan not in ('access','premium')) then return null;end if;
 select * into s from public.ly_bill_subscription where org_id=p_org for update;
 if not found or s.room_count<1 or s.administratively_suspended or p_cadence='annual' and not s.annual_eligible then return null;end if;
 if public.ly_bill_free_enrolled(p_org) and p_plan is null then return null;end if;
 chosen:=coalesce(p_plan,s.paid_plan);
 select * into existing from public.ly_bill_intent where org_id=p_org and request_id=p_request;
 if found then if existing.actor=p_actor and existing.cadence=p_cadence and existing.channel=p_channel and existing.plan=chosen then return existing.id;else return null;end if;end if;
 -- No implicit mid-period repricing, downgrade, proration or entitlement switch.
 if s.valid_until>now() and (s.paid_rooms<>s.room_count or chosen<>s.paid_plan) then return null;end if;
 amount_due:=public.ly_bill_plan_amount(chosen,s.room_count,p_cadence,s.annual_eligible);
 if amount_due is null then return null;end if;
 insert into public.ly_bill_intent(org_id,actor,request_id,rooms,unit_price,cadence,amount,quantity_revision,channel,plan,tariff_version)
 values(p_org,p_actor,p_request,s.room_count,case when chosen='access' then 500 else 1000 end,p_cadence,amount_due,s.quantity_revision,p_channel,chosen,case when chosen='legacy' then 'legacy-v1' else 'marginal-v1' end) returning id into out_id;
 return out_id;
end$quote$;
-- Existing callers retain their contract and renew the already settled plan.
create function public.ly_bill_quote(p_actor uuid,p_org uuid,p_cadence text,p_channel text,p_request uuid) returns uuid language sql security invoker set search_path=pg_catalog,public as $legacy$
select public.ly_bill_quote_plan(p_actor,p_org,p_cadence,p_channel,p_request,null)
$legacy$;
revoke all on function public.ly_bill_plan_amount(text,integer,text,boolean),public.ly_bill_quote_plan(uuid,uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.ly_bill_plan_amount(text,integer,text,boolean),public.ly_bill_quote_plan(uuid,uuid,text,text,uuid,text) to service_role;
create function public.ly_bill_attach(p_actor uuid,p_org uuid,p_code text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare parent uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) then return false;end if;
 perform pg_advisory_xact_lock(237,2202);
 select org_id into parent from public.ly_bill_referral_code where code=upper(trim(p_code)) and not revoked;
 if parent is null or parent=p_org or not public.ly_bill_active(parent) or exists(select 1 from public.ly_bill_payment p join public.ly_bill_intent i on i.id=p.intent_id where i.org_id=p_org) or exists(select 1 from public.ly_bill_referral where child_org=p_org) then return false;end if;
 insert into public.ly_bill_referral(child_org,parent_org) values(p_org,parent);return true;
end$$;
create function public.ly_bill_referral_get(p_actor uuid,p_org uuid) returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare c text;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) then return null;end if;
 insert into public.ly_bill_referral_code(org_id,code) values(p_org,'LYR-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24))) on conflict(org_id) do nothing;
 select code into c from public.ly_bill_referral_code where org_id=p_org and not revoked;return c;
end$$;
-- Only called after independent authenticated credit proof and reconciliation; never a browser action.
create function public.ly_bill_confirm(p_intent uuid,p_event text,p_channel text,p_ref text,p_amount bigint) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare i public.ly_bill_intent%rowtype;s public.ly_bill_subscription%rowtype;prior public.ly_bill_payment%rowtype;start_at timestamptz;finish_at timestamptz;parent uuid;children uuid[];w integer;review text;child_name text;payer_phone text;
begin
 if p_intent is null or p_channel is null or p_channel not in ('mtn_momo','orange_money') or p_event is null or length(p_event) not between 6 and 160 or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_amount is null or p_amount<=0 then return false;end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into prior from public.ly_bill_payment where event_id=p_event;
 if found then return prior.intent_id=p_intent and prior.channel=p_channel and prior.provider_ref=p_ref and prior.amount=p_amount and exists(select 1 from public.ly_bill_intent x where x.id=prior.intent_id and x.status='confirmed');end if;
 select * into i from public.ly_bill_intent where id=p_intent for update;
 if not found or i.status<>'pending' or i.amount<>p_amount or i.channel<>p_channel or exists(select 1 from public.ly_bill_payment where channel=p_channel and provider_ref=p_ref) or exists(select 1 from public.ly_bill_market_payment where channel=p_channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_declaration where channel=p_channel and reference=p_ref) then return false;end if;
 select * into s from public.ly_bill_subscription where org_id=i.org_id for update;
 if not found or s.quantity_revision<>i.quantity_revision or s.administratively_suspended or not public.ly_bill_owner(i.actor,i.org_id) or (s.valid_until>now() and (s.paid_plan<>i.plan or s.paid_rooms<>i.rooms)) then return false;end if;
 start_at=greatest(now(),coalesce(s.valid_until,now()));finish_at=((start_at at time zone 'Africa/Douala')+case when i.cadence='annual' then interval '1 year' else interval '1 month' end) at time zone 'Africa/Douala';
 insert into public.ly_bill_payment(event_id,intent_id,channel,provider_ref,amount) values(p_event,i.id,p_channel,p_ref,p_amount);
 update public.ly_bill_intent set status='confirmed' where id=i.id;
 insert into public.ly_bill_period(intent_id,org_id,starts_at,ends_at,rooms,amount,plan,tariff_version) values(i.id,i.org_id,start_at,finish_at,i.rooms,i.amount,i.plan,i.tariff_version);
 update public.ly_bill_subscription set valid_until=finish_at,paid_rooms=i.rooms,cadence=i.cadence,paid_plan=i.plan where org_id=i.org_id;
 update public.ly_bill_reminder set state='cancelled' where org_id=i.org_id and deadline<>finish_at and state in ('prepared','sent');
 update public.ly_bill_quantity_history set effective_at=start_at where org_id=i.org_id and revision=i.quantity_revision and effective_at is null;
 if (select count(*) from public.ly_bill_period where org_id=i.org_id)=1 then
  select r.parent_org into parent from public.ly_bill_referral r where r.child_org=i.org_id and r.first_intent is null;
  if parent is not null then
   select lower(regexp_replace(trim(o.name),'[^[:alnum:]]','','g')) into child_name from public.ly_auth_orgs o where o.id=i.org_id;
   if child_name<>'' and exists(select 1 from public.ly_auth_orgs o where o.id<>i.org_id and (o.id=parent or exists(select 1 from public.ly_bill_referral r where r.child_org=o.id and r.first_intent is not null)) and lower(regexp_replace(trim(o.name),'[^[:alnum:]]','','g'))=child_name) then review='duplicate_name';end if;
   select d.payer into payer_phone from public.ly_bill_declaration d where d.intent_id=i.id;
   if payer_phone is not null and exists(select 1 from public.ly_bill_declaration d join public.ly_bill_intent x on x.id=d.intent_id where d.payer=payer_phone and x.org_id<>i.org_id and x.status='confirmed' and (x.org_id=parent or exists(select 1 from public.ly_bill_referral r where r.child_org=x.org_id and r.first_intent=x.id))) then review='duplicate_payer';end if;
   update public.ly_bill_referral set qualified_at=case when review is null then now() else null end,first_intent=i.id,review_reason=review where child_org=i.org_id;
   if review is null then
    select array_agg(child_org order by qualified_at,child_org) into children from (select r.child_org,r.qualified_at from public.ly_bill_referral r where r.parent_org=parent and r.qualified_at is not null and r.invalidated_at is null and not exists(select 1 from public.ly_bill_reward rw where rw.parent_org=parent and r.child_org=any(rw.child_orgs)) order by r.qualified_at,r.child_org limit 3) eligible;
    if cardinality(children)=3 then
     select coalesce(max(wave),0)+1 into w from public.ly_bill_reward where parent_org=parent;
     insert into public.ly_bill_reward(parent_org,wave,child_orgs) values(parent,w,children);
    end if;
   end if;
  end if;
 end if;
 return true;
end$$;
create function public.ly_bill_apply_rewards(p_org uuid) returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare r record; until_at timestamptz; n integer:=0;
begin
 perform pg_advisory_xact_lock(237,2202);
 if not public.ly_bill_active(p_org) then return 0;end if;
 select valid_until into until_at from public.ly_bill_subscription where org_id=p_org for update;
 for r in select wave from public.ly_bill_reward where parent_org=p_org and state='earned' order by wave for update loop
  until_at=((until_at at time zone 'Africa/Douala')+interval '1 month') at time zone 'Africa/Douala';
  update public.ly_bill_reward set state='applied',applied_at=now() where parent_org=p_org and wave=r.wave;n=n+1;
 end loop;
 if n>0 then update public.ly_bill_subscription set valid_until=until_at where org_id=p_org;update public.ly_bill_reminder set state='cancelled' where org_id=p_org and deadline<>until_at and state in ('prepared','sent');end if;return n;
end$$;
create function public.ly_bill_prepare_reminders() returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare n integer;
begin
 update public.ly_bill_reminder r set state='cancelled' where r.state in ('prepared','sent') and not exists(select 1 from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id where s.org_id=r.org_id and o.active and not s.administratively_suspended and s.valid_until=r.deadline and s.valid_until>now());
 insert into public.ly_bill_reminder(org_id,deadline,rooms,amount) select s.org_id,s.valid_until,s.room_count,public.ly_bill_plan_amount(s.paid_plan,greatest(s.room_count,1),case when s.cadence='annual' and s.annual_eligible then 'annual' else 'monthly' end,s.annual_eligible)*case when s.room_count=0 then 0 else 1 end from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id where o.active and s.valid_until>now() and s.valid_until<=now()+interval '72 hours' and not s.administratively_suspended on conflict(org_id,deadline) do update set state='prepared',rooms=excluded.rooms,amount=excluded.amount where ly_bill_reminder.state='cancelled';
 get diagnostics n=row_count;return n;
end$$;
create function public.ly_bill_listing_visible(p_id uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
select exists(select 1 from public.ly_bill_listing l where l.id=p_id and l.publication_state='published' and (l.expires_at is null or l.expires_at>now()) and (not l.partner or public.ly_bill_active(l.org_id)))
$$;
create function public.ly_bill_access(p_actor uuid,p_org uuid,p_action text,p_own_dossier boolean default false) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
select exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=p_actor and a.org_id=p_org and a.active and o.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)) and ((a.role_code='owner' and p_action='renew') or (a.role_code in ('owner','manager','concierge') and p_action='manage' and public.ly_bill_active(p_org)) or (a.role_code='tenant' and p_own_dossier and p_action in ('read-own','report-incident'))))
$$;
do $$declare f record;begin for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'ly_bill_%' loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature);
end loop;end$$;

-- Donor NS pattern: separate declaration and independently enrolled beneficiary receiver.
create table public.ly_bill_beneficiary_device(device_id uuid not null references public.ly_auth_devices(id),channel text not null check(channel in ('mtn_momo','orange_money')),session_id uuid not null,destination text not null check(destination ~ '^6[0-9]{8}$'),active boolean not null default true,primary key(device_id,channel));
create table public.ly_bill_declaration(intent_id uuid primary key references public.ly_bill_intent(id),channel text not null,reference text not null check(reference ~ '^[A-Z0-9]{6,100}$'),payer text not null check(payer ~ '^6[0-9]{8}$'),occurred_at timestamptz not null,declared_at timestamptz not null default now(),unique(channel,reference));
create table public.ly_bill_credit(channel text not null,reference text not null,device_id uuid not null,session_id uuid not null,destination text not null,payer text not null check(payer ~ '^6[0-9]{8}$'),amount bigint not null check(amount>0),occurred_at timestamptz not null,captured_at timestamptz not null,sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),matched_intent uuid unique references public.ly_bill_intent(id),matched_market_intent uuid unique references public.ly_bill_market_intent(id),check(matched_intent is null or matched_market_intent is null),primary key(channel,reference),foreign key(device_id,channel) references public.ly_bill_beneficiary_device(device_id,channel));
do $$declare t text;begin foreach t in array array['ly_bill_beneficiary_device','ly_bill_declaration','ly_bill_credit'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);
end loop;end$$;
create table public.ly_bill_market_declaration(intent_id uuid primary key references public.ly_bill_market_intent(id),channel text not null,reference text not null check(reference ~ '^[A-Z0-9]{6,100}$'),payer text not null check(payer ~ '^6[0-9]{8}$'),occurred_at timestamptz not null,declared_at timestamptz not null default now(),unique(channel,reference));
alter table public.ly_bill_market_declaration enable row level security;
revoke all on public.ly_bill_market_declaration from public,anon,authenticated;
grant select,insert on public.ly_bill_market_declaration to service_role;
-- No management subscription is created or changed by a Marketplace quote/payment.
create function public.ly_bill_market_quote(p_actor uuid,p_org uuid,p_product text,p_channel text,p_request uuid) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $market$
declare existing public.ly_bill_market_intent%rowtype;out_id uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or p_product is null or p_product not in ('pack6','extra1') or p_channel is null or p_channel not in ('mtn_momo','orange_money') or p_request is null or exists(select 1 from public.ly_bill_subscription where org_id=p_org and administratively_suspended) then return null;end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into existing from public.ly_bill_market_intent where org_id=p_org and request_id=p_request;
 if found then if existing.actor=p_actor and existing.product=p_product and existing.channel=p_channel then return existing.id;else return null;end if;end if;
 if p_product='extra1' and not exists(select 1 from public.ly_bill_market_intent where org_id=p_org and product='pack6' and status='confirmed') then return null;end if;
 insert into public.ly_bill_market_intent(org_id,actor,request_id,product,publications,amount,channel) values(p_org,p_actor,p_request,p_product,case when p_product='pack6' then 6 else 1 end,case when p_product='pack6' then 2000 else 500 end,p_channel) returning id into out_id;
 return out_id;
end$market$;
create function public.ly_bill_market_try_match(p_channel text,p_ref text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $market$
declare c public.ly_bill_credit%rowtype;d public.ly_bill_market_declaration%rowtype;i public.ly_bill_market_intent%rowtype;
begin
 perform pg_advisory_xact_lock(237,2202);
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref for update;
 if not found or c.matched_intent is not null then return false;end if;
 select * into d from public.ly_bill_market_declaration where channel=p_channel and reference=p_ref;
 if not found then return false;end if;
 if c.matched_market_intent is not null then return c.matched_market_intent=d.intent_id and exists(select 1 from public.ly_bill_market_intent where id=d.intent_id and status='confirmed');end if;
 if exists(select 1 from public.ly_bill_declaration where channel=p_channel and reference=p_ref) or exists(select 1 from public.ly_bill_payment where channel=p_channel and provider_ref=p_ref) then return false;end if;
 select * into i from public.ly_bill_market_intent where id=d.intent_id for update;
 if not found or i.status<>'pending' or i.amount<>c.amount or i.channel<>c.channel or d.payer<>c.payer or c.occurred_at not between d.occurred_at-interval '15 minutes' and d.occurred_at+interval '30 minutes' or c.captured_at not between i.created_at-interval '5 minutes' and d.declared_at+interval '24 hours' or not public.ly_bill_owner(i.actor,i.org_id) or exists(select 1 from public.ly_bill_subscription where org_id=i.org_id and administratively_suspended) then return false;end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=c.device_id and bd.channel=c.channel and bd.destination=c.destination and bd.session_id=c.session_id and bd.active and ad.session_id=c.session_id and not ad.revoked and a.active and a.role_code='support' and op.active and a.id<>i.actor) then return false;end if;
 insert into public.ly_bill_market_payment(intent_id,channel,reference,amount) values(i.id,c.channel,c.reference,c.amount);
 update public.ly_bill_market_intent set status='confirmed' where id=i.id;
 update public.ly_bill_credit set matched_market_intent=i.id where channel=p_channel and reference=p_ref;
 return true;
end$market$;
create function public.ly_bill_market_declare(p_actor uuid,p_org uuid,p_intent uuid,p_ref text,p_payer text,p_occurred timestamptz) returns text language plpgsql security invoker set search_path=pg_catalog,public as $market$
declare i public.ly_bill_market_intent%rowtype;d public.ly_bill_market_declaration%rowtype;
begin
 if not public.ly_bill_owner(p_actor,p_org) or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_payer is null or p_payer !~ '^6[0-9]{8}$' or p_occurred is null or p_occurred>now()+interval '5 minutes' or p_occurred<now()-interval '24 hours' or exists(select 1 from public.ly_bill_subscription where org_id=p_org and administratively_suspended) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into i from public.ly_bill_market_intent where id=p_intent and org_id=p_org and actor=p_actor for update;
 if not found or p_occurred<i.created_at-interval '5 minutes' then return 'denied';end if;
 select * into d from public.ly_bill_market_declaration where intent_id=i.id;
 if found then if d.reference<>p_ref or d.payer<>p_payer or d.occurred_at<>p_occurred then return 'denied';end if;else
 if i.status<>'pending' or exists(select 1 from public.ly_bill_market_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_payment where channel=i.channel and provider_ref=p_ref) then return 'denied';end if;
 insert into public.ly_bill_market_declaration(intent_id,channel,reference,payer,occurred_at) values(i.id,i.channel,p_ref,p_payer,p_occurred);end if;
 return case when public.ly_bill_market_try_match(i.channel,p_ref) then 'confirmed' else 'pending' end;
end$market$;
revoke all on function public.ly_bill_market_quote(uuid,uuid,text,text,uuid),public.ly_bill_market_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_market_try_match(text,text) from public,anon,authenticated;
grant execute on function public.ly_bill_market_quote(uuid,uuid,text,text,uuid),public.ly_bill_market_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_market_try_match(text,text) to service_role;
create function public.ly_bill_try_match(p_channel text,p_ref text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare c public.ly_bill_credit%rowtype; d public.ly_bill_declaration%rowtype; i public.ly_bill_intent%rowtype;
begin
 perform pg_advisory_xact_lock(237,2202);
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref for update;
 if not found then return false;end if;
 select * into d from public.ly_bill_declaration where channel=p_channel and reference=p_ref;
 if not found then return public.ly_bill_market_try_match(p_channel,p_ref);end if;
 if c.matched_market_intent is not null then return false;end if;
 if c.matched_intent is not null then return c.matched_intent=d.intent_id and exists(select 1 from public.ly_bill_intent x where x.id=d.intent_id and x.status='confirmed');end if;
 select * into i from public.ly_bill_intent where id=d.intent_id;
 if not found or i.status<>'pending' or i.amount<>c.amount or i.channel<>c.channel or d.payer<>c.payer or c.occurred_at not between d.occurred_at-interval '15 minutes' and d.occurred_at+interval '30 minutes' or c.captured_at not between i.created_at-interval '5 minutes' and d.declared_at+interval '24 hours' then return false;end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=c.device_id and bd.channel=c.channel and bd.destination=c.destination and bd.session_id=c.session_id and bd.active and ad.session_id=c.session_id and not ad.revoked and a.active and a.role_code='support' and op.active and a.id<>i.actor) then return false;end if;
 if not public.ly_bill_confirm(i.id,'sms:'||c.channel||':'||c.reference,c.channel,c.reference,c.amount) then return false;end if;
 update public.ly_bill_credit set matched_intent=i.id where channel=p_channel and reference=p_ref;
 perform public.ly_bill_apply_rewards(i.org_id);
 perform public.ly_bill_apply_rewards(r.parent_org) from public.ly_bill_referral r where r.child_org=i.org_id and r.qualified_at is not null and r.invalidated_at is null;
 return true;
end$$;
create function public.ly_bill_declare(p_actor uuid,p_org uuid,p_intent uuid,p_ref text,p_payer text,p_occurred timestamptz) returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare i public.ly_bill_intent%rowtype;d public.ly_bill_declaration%rowtype;
begin
 if not public.ly_bill_owner(p_actor,p_org) or p_intent is null or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100} or p_occurred is null or p_occurred>now()+interval '5 minutes' or p_occurred<now()-interval '24 hours' then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into i from public.ly_bill_intent where id=p_intent and org_id=p_org for update;
 if not found or i.status not in ('pending','confirmed') or p_occurred<i.created_at-interval '5 minutes' then return 'denied';end if;
 select * into d from public.ly_bill_declaration where intent_id=i.id;
 if found then if d.reference<>p_ref or d.payer<>p_payer or d.occurred_at<>p_occurred then return 'denied';end if;else
 if i.status<>'pending' or exists(select 1 from public.ly_bill_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_payment where channel=i.channel and reference=p_ref) then return 'denied';end if;
 insert into public.ly_bill_declaration(intent_id,channel,reference,payer,occurred_at) values(i.id,i.channel,p_ref,p_payer,p_occurred);end if;
 return case when public.ly_bill_try_match(i.channel,p_ref) then 'confirmed' else 'pending' end;
end$$; or p_payer is null or p_payer !~ '^6[0-9]{8} or p_occurred is null or p_occurred>now()+interval '5 minutes' or p_occurred<now()-interval '24 hours' then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into i from public.ly_bill_intent where id=p_intent and org_id=p_org for update;
 if not found or i.status not in ('pending','confirmed') or p_occurred<i.created_at-interval '5 minutes' then return 'denied';end if;
 select * into d from public.ly_bill_declaration where intent_id=i.id;
 if found then if d.reference<>p_ref or d.payer<>p_payer or d.occurred_at<>p_occurred then return 'denied';end if;else
 if i.status<>'pending' or exists(select 1 from public.ly_bill_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_payment where channel=i.channel and reference=p_ref) then return 'denied';end if;
 insert into public.ly_bill_declaration(intent_id,channel,reference,payer,occurred_at) values(i.id,i.channel,p_ref,p_payer,p_occurred);end if;
 return case when public.ly_bill_try_match(i.channel,p_ref) then 'confirmed' else 'pending' end;
end$$; or p_occurred is null or p_occurred>now()+interval '5 minutes' or p_occurred<now()-interval '24 hours' then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into i from public.ly_bill_intent where id=p_intent and org_id=p_org for update;
 if not found or i.status not in ('pending','confirmed') or p_occurred<i.created_at-interval '5 minutes' then return 'denied';end if;
 select * into d from public.ly_bill_declaration where intent_id=i.id;
 if found then if d.reference<>p_ref or d.payer<>p_payer or d.occurred_at<>p_occurred then return 'denied';end if;else
 if i.status<>'pending' or exists(select 1 from public.ly_bill_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_payment where channel=i.channel and reference=p_ref) then return 'denied';end if;
 insert into public.ly_bill_declaration(intent_id,channel,reference,payer,occurred_at) values(i.id,i.channel,p_ref,p_payer,p_occurred);end if;
 return case when public.ly_bill_try_match(i.channel,p_ref) then 'confirmed' else 'pending' end;
end$$;
create function public.ly_bill_ingest_credit(p_device uuid,p_actor uuid,p_session uuid,p_channel text,p_ref text,p_destination text,p_amount bigint,p_payer text,p_occurred timestamptz,p_captured timestamptz,p_sha text) returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare c public.ly_bill_credit%rowtype;
begin
 if p_ref is null or p_ref !~ '^[A-Z0-9]{6,100} or p_amount is null or p_amount<=0 or p_occurred is null or p_captured is null or p_captured>now()+interval '5 minutes' or p_captured<now()-interval '24 hours' or p_occurred>p_captured+interval '5 minutes' or p_occurred<p_captured-interval '24 hours' then return 'denied';end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=p_device and bd.channel=p_channel and bd.destination=p_destination and bd.session_id=p_session and bd.active and ad.account_id=p_actor and ad.session_id=p_session and not ad.revoked and a.active and a.role_code='support' and op.active) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 insert into public.ly_bill_credit(channel,reference,device_id,session_id,destination,payer,amount,occurred_at,captured_at,sha256) values(p_channel,p_ref,p_device,p_session,p_destination,p_payer,p_amount,p_occurred,p_captured,p_sha) on conflict do nothing;
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref;
 if c.device_id<>p_device or c.session_id<>p_session or c.destination<>p_destination or c.payer<>p_payer or c.amount<>p_amount or c.occurred_at<>p_occurred or c.sha256<>p_sha then return 'denied';end if;
 return case when public.ly_bill_try_match(p_channel,p_ref) then 'confirmed' else 'pending' end;
end$$;
revoke all on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) to service_role;
-- Durable in-app reminder inbox: sent means exposed to the authorized owner, read is explicit. or p_payer is null or p_payer !~ '^6[0-9]{8} or p_amount is null or p_amount<=0 or p_occurred is null or p_captured is null or p_captured>now()+interval '5 minutes' or p_captured<now()-interval '24 hours' or p_occurred>p_captured+interval '5 minutes' or p_occurred<p_captured-interval '24 hours' then return 'denied';end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=p_device and bd.channel=p_channel and bd.destination=p_destination and bd.session_id=p_session and bd.active and ad.account_id=p_actor and ad.session_id=p_session and not ad.revoked and a.active and a.role_code='support' and op.active) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 insert into public.ly_bill_credit(channel,reference,device_id,session_id,destination,payer,amount,occurred_at,captured_at,sha256) values(p_channel,p_ref,p_device,p_session,p_destination,p_payer,p_amount,p_occurred,p_captured,p_sha) on conflict do nothing;
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref;
 if c.device_id<>p_device or c.session_id<>p_session or c.destination<>p_destination or c.payer<>p_payer or c.amount<>p_amount or c.occurred_at<>p_occurred or c.sha256<>p_sha then return 'denied';end if;
 return case when public.ly_bill_try_match(p_channel,p_ref) then 'confirmed' else 'pending' end;
end$$;
revoke all on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) to service_role;
-- Durable in-app reminder inbox: sent means exposed to the authorized owner, read is explicit. or p_sha is null or p_sha !~ '^[a-f0-9]{64} or p_amount is null or p_amount<=0 or p_occurred is null or p_captured is null or p_captured>now()+interval '5 minutes' or p_captured<now()-interval '24 hours' or p_occurred>p_captured+interval '5 minutes' or p_occurred<p_captured-interval '24 hours' then return 'denied';end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=p_device and bd.channel=p_channel and bd.destination=p_destination and bd.session_id=p_session and bd.active and ad.account_id=p_actor and ad.session_id=p_session and not ad.revoked and a.active and a.role_code='support' and op.active) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 insert into public.ly_bill_credit(channel,reference,device_id,session_id,destination,payer,amount,occurred_at,captured_at,sha256) values(p_channel,p_ref,p_device,p_session,p_destination,p_payer,p_amount,p_occurred,p_captured,p_sha) on conflict do nothing;
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref;
 if c.device_id<>p_device or c.session_id<>p_session or c.destination<>p_destination or c.payer<>p_payer or c.amount<>p_amount or c.occurred_at<>p_occurred or c.sha256<>p_sha then return 'denied';end if;
 return case when public.ly_bill_try_match(p_channel,p_ref) then 'confirmed' else 'pending' end;
end$$;
revoke all on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) to service_role;
-- Durable in-app reminder inbox: sent means exposed to the authorized owner, read is explicit. or p_amount is null or p_amount<=0 or p_occurred is null or p_captured is null or p_captured>now()+interval '5 minutes' or p_captured<now()-interval '24 hours' or p_occurred>p_captured+interval '5 minutes' or p_occurred<p_captured-interval '24 hours' then return 'denied';end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=p_device and bd.channel=p_channel and bd.destination=p_destination and bd.session_id=p_session and bd.active and ad.account_id=p_actor and ad.session_id=p_session and not ad.revoked and a.active and a.role_code='support' and op.active) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 insert into public.ly_bill_credit(channel,reference,device_id,session_id,destination,payer,amount,occurred_at,captured_at,sha256) values(p_channel,p_ref,p_device,p_session,p_destination,p_payer,p_amount,p_occurred,p_captured,p_sha) on conflict do nothing;
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref;
 if c.device_id<>p_device or c.session_id<>p_session or c.destination<>p_destination or c.payer<>p_payer or c.amount<>p_amount or c.occurred_at<>p_occurred or c.sha256<>p_sha then return 'denied';end if;
 return case when public.ly_bill_try_match(p_channel,p_ref) then 'confirmed' else 'pending' end;
end$$;
revoke all on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) to service_role;
-- Durable in-app reminder inbox: sent means exposed to the authorized owner, read is explicit.
create function public.ly_bill_reminder_inbox(p_actor uuid,p_org uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare result jsonb;
begin
 if not public.ly_bill_owner(p_actor,p_org) then return '[]'::jsonb;end if;
 update public.ly_bill_reminder r set state='cancelled' where r.org_id=p_org and r.state in ('prepared','sent') and not exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and not s.administratively_suspended and s.valid_until=r.deadline and s.valid_until>now());
 insert into public.ly_bill_reminder(org_id,deadline,rooms,amount) select org_id,valid_until,room_count,public.ly_bill_plan_amount(paid_plan,greatest(room_count,1),case when cadence='annual' and annual_eligible then 'annual' else 'monthly' end,annual_eligible)*case when room_count=0 then 0 else 1 end from public.ly_bill_subscription where org_id=p_org and valid_until>now() and valid_until<=now()+interval '72 hours' and not administratively_suspended on conflict(org_id,deadline) do update set state='prepared',rooms=excluded.rooms,amount=excluded.amount where ly_bill_reminder.state='cancelled';
 update public.ly_bill_reminder set state='sent' where org_id=p_org and state='prepared' and deadline>now() and exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and s.valid_until=deadline and not s.administratively_suspended);
 select coalesce(jsonb_agg(to_jsonb(x) order by x.deadline desc),'[]'::jsonb) into result from (select deadline,rooms,amount,state from public.ly_bill_reminder where org_id=p_org and state in ('sent','read') order by deadline desc limit 24)x;
 return result;
end$$;
create function public.ly_bill_reminder_read(p_actor uuid,p_org uuid,p_deadline timestamptz) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if not public.ly_bill_owner(p_actor,p_org) then return false;end if;
 update public.ly_bill_reminder r set state='read' where r.org_id=p_org and r.deadline=p_deadline and r.state in ('sent','read') and exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and not s.administratively_suspended and s.valid_until=r.deadline and s.valid_until>now());
 return found;
end$$;
-- Record a verified full refund; not a provider refund command. Preserve every prior event.
create table public.ly_bill_refund_event(event_id text primary key,intent_id uuid not null unique references public.ly_bill_intent(id),provider_ref text not null,recorded_at timestamptz not null default now());
create table public.ly_bill_reward_adjustment(refund_event text not null references public.ly_bill_refund_event(event_id),parent_org uuid not null,wave integer not null,prior_state text not null check(prior_state in ('earned','applied','review')),created_at timestamptz not null default now(),primary key(refund_event,parent_org,wave),foreign key(parent_org,wave) references public.ly_bill_reward(parent_org,wave));
alter table public.ly_bill_refund_event enable row level security;
alter table public.ly_bill_reward_adjustment enable row level security;
revoke all on public.ly_bill_refund_event,public.ly_bill_reward_adjustment from public,anon,authenticated;
grant select,insert on public.ly_bill_refund_event,public.ly_bill_reward_adjustment to service_role;
create function public.ly_bill_record_refund(p_intent uuid,p_event text,p_ref text,p_amount bigint) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare i public.ly_bill_intent%rowtype;payment public.ly_bill_payment%rowtype;prior public.ly_bill_refund_event%rowtype;r record;
begin
 if p_event is null or length(p_event) not between 6 and 160 or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_amount is null or p_amount<=0 then return false;end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into payment from public.ly_bill_payment where intent_id=p_intent;
 if not found or payment.amount<>p_amount then return false;end if;
 select * into prior from public.ly_bill_refund_event where event_id=p_event;
 if found then return prior.intent_id=p_intent and prior.provider_ref=p_ref;end if;
 select * into i from public.ly_bill_intent where id=p_intent for update;
 if not found or i.status<>'confirmed' or exists(select 1 from public.ly_bill_refund_event where intent_id=p_intent) then return false;end if;
 insert into public.ly_bill_refund_event(event_id,intent_id,provider_ref) values(p_event,p_intent,p_ref);
 update public.ly_bill_intent set status='refunded' where id=p_intent;
 update public.ly_bill_referral set invalidated_at=now() where first_intent=p_intent and invalidated_at is null;
 for r in select rw.parent_org,rw.wave,rw.state from public.ly_bill_reward rw where i.org_id=any(rw.child_orgs) and exists(select 1 from public.ly_bill_referral f where f.child_org=i.org_id and f.first_intent=p_intent) for update loop
  insert into public.ly_bill_reward_adjustment(refund_event,parent_org,wave,prior_state) values(p_event,r.parent_org,r.wave,r.state);
  update public.ly_bill_reward set state='review' where parent_org=r.parent_org and wave=r.wave;
 end loop;
 -- No automatic retrospective deduction of service already used: explicit administrative reconciliation required.
 return true;
end$$;
revoke all on function public.ly_bill_reminder_inbox(uuid,uuid),public.ly_bill_reminder_read(uuid,uuid,timestamptz),public.ly_bill_record_refund(uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function public.ly_bill_reminder_inbox(uuid,uuid),public.ly_bill_reminder_read(uuid,uuid,timestamptz),public.ly_bill_record_refund(uuid,text,text,bigint) to service_role;
-- Candidate policy primitive, NOT the production entitlement or a publication authorization.
-- Caller must resolve managed units, distinct active tenants, prior paid history and suspension from trusted state under lock.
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
commit;
