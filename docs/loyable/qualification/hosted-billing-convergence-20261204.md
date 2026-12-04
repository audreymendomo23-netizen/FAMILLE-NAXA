# LOYABLE — Convergence transactionnelle N2

Candidat qualifié 97d431c3. Ne publie ni API ni droits clients : neuf fonctions service-only, contrainte de prix versionnée, règles de renouvellement et rapprochement exclusif. Préconditions de schéma, de population et d'empreinte. Aucune migration de données. En cas de retour arrière, vérifier au préalable qu'aucun nouvel abonnement/intent Marketplace/Access/Premium n'a été créé ; restauration compensatoire approuvée, jamais automatique.

## Définitions antérieures

```sql
CREATE OR REPLACE FUNCTION public.ly_bill_confirm(p_intent uuid, p_event text, p_channel text, p_ref text, p_amount bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare i public.ly_bill_intent%rowtype;s public.ly_bill_subscription%rowtype;prior public.ly_bill_payment%rowtype;start_at timestamptz;finish_at timestamptz;parent uuid;children uuid[];w integer;review text;child_name text;payer_phone text;
begin
 if p_intent is null or p_channel is null or p_channel not in ('mtn_momo','orange_money') or p_event is null or length(p_event) not between 6 and 160 or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_amount is null or p_amount<=0 then return false;end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into prior from public.ly_bill_payment where event_id=p_event;
 if found then return prior.intent_id=p_intent and prior.channel=p_channel and prior.provider_ref=p_ref and prior.amount=p_amount and exists(select 1 from public.ly_bill_intent x where x.id=prior.intent_id and x.status='confirmed');end if;
 select * into i from public.ly_bill_intent where id=p_intent for update;
 if not found or i.status<>'pending' or i.amount<>p_amount or i.channel<>p_channel or exists(select 1 from public.ly_bill_payment where channel=p_channel and provider_ref=p_ref) then return false;end if;
 select * into s from public.ly_bill_subscription where org_id=i.org_id for update;
 if not found or s.quantity_revision<>i.quantity_revision or s.administratively_suspended or not public.ly_bill_owner(i.actor,i.org_id) then return false;end if;
 start_at=greatest(now(),coalesce(s.valid_until,now()));finish_at=((start_at at time zone 'Africa/Douala')+case when i.cadence='annual' then interval '1 year' else interval '1 month' end) at time zone 'Africa/Douala';
 insert into public.ly_bill_payment(event_id,intent_id,channel,provider_ref,amount) values(p_event,i.id,p_channel,p_ref,p_amount);
 update public.ly_bill_intent set status='confirmed' where id=i.id;
 insert into public.ly_bill_period values(i.id,i.org_id,start_at,finish_at,i.rooms,i.amount);
 update public.ly_bill_subscription set valid_until=finish_at,paid_rooms=i.rooms,cadence=i.cadence where org_id=i.org_id;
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
end$function$;

CREATE OR REPLACE FUNCTION public.ly_bill_declare(p_actor uuid, p_org uuid, p_intent uuid, p_ref text, p_payer text, p_occurred timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare i public.ly_bill_intent%rowtype;d public.ly_bill_declaration%rowtype;
begin
 if not public.ly_bill_owner(p_actor,p_org) or p_intent is null or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_payer is null or p_payer !~ '^6[0-9]{8}$' or p_occurred is null or p_occurred>now()+interval '5 minutes' or p_occurred<now()-interval '24 hours' then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into i from public.ly_bill_intent where id=p_intent and org_id=p_org for update;
 if not found or i.status not in ('pending','confirmed') or p_occurred<i.created_at-interval '5 minutes' then return 'denied';end if;
 select * into d from public.ly_bill_declaration where intent_id=i.id;
 if found then if d.reference<>p_ref or d.payer<>p_payer or d.occurred_at<>p_occurred then return 'denied';end if;else
 if i.status<>'pending' or exists(select 1 from public.ly_bill_declaration where channel=i.channel and reference=p_ref) then return 'denied';end if;
 insert into public.ly_bill_declaration(intent_id,channel,reference,payer,occurred_at) values(i.id,i.channel,p_ref,p_payer,p_occurred);end if;
 return case when public.ly_bill_try_match(i.channel,p_ref) then 'confirmed' else 'pending' end;
end$function$;

CREATE OR REPLACE FUNCTION public.ly_bill_prepare_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare n integer;
begin
 update public.ly_bill_reminder r set state='cancelled' where r.state in ('prepared','sent') and not exists(select 1 from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id where s.org_id=r.org_id and o.active and not s.administratively_suspended and s.valid_until=r.deadline and s.valid_until>now());
 insert into public.ly_bill_reminder(org_id,deadline,rooms,amount) select s.org_id,s.valid_until,s.room_count,s.room_count::bigint*1000*case when s.cadence='annual' and s.annual_eligible then 10 else 1 end from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id where o.active and s.valid_until>now() and s.valid_until<=now()+interval '72 hours' and not s.administratively_suspended on conflict(org_id,deadline) do update set state='prepared',rooms=excluded.rooms,amount=excluded.amount where ly_bill_reminder.state='cancelled';
 get diagnostics n=row_count;return n;
end$function$;

CREATE OR REPLACE FUNCTION public.ly_bill_quote(p_actor uuid, p_org uuid, p_cadence text, p_channel text, p_request uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare s public.ly_bill_subscription%rowtype; existing public.ly_bill_intent%rowtype; out_id uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or p_cadence not in ('monthly','annual') or p_channel not in ('mtn_momo','orange_money') or p_request is null then return null;end if;
 select * into s from public.ly_bill_subscription where org_id=p_org for update;
 if not found or s.room_count<1 or s.administratively_suspended or p_cadence='annual' and not s.annual_eligible then return null;end if;
 select * into existing from public.ly_bill_intent where org_id=p_org and request_id=p_request;
 if found then if existing.cadence=p_cadence and existing.channel=p_channel then return existing.id;else return null;end if;end if;
 -- An unresolved mid-period change cannot silently become an automatic charge.
 if s.valid_until>now() and s.paid_rooms<>s.room_count then return null;end if;
 insert into public.ly_bill_intent(org_id,actor,request_id,rooms,unit_price,cadence,amount,quantity_revision,channel) values(p_org,p_actor,p_request,s.room_count,1000,p_cadence,s.room_count::bigint*1000*case when p_cadence='annual' then 10 else 1 end,s.quantity_revision,p_channel) returning id into out_id;
 return out_id;
end$function$;

CREATE OR REPLACE FUNCTION public.ly_bill_try_match(p_channel text, p_ref text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c public.ly_bill_credit%rowtype; d public.ly_bill_declaration%rowtype; i public.ly_bill_intent%rowtype;
begin
 perform pg_advisory_xact_lock(237,2202);
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref for update;
 if not found then return false;end if;
 select * into d from public.ly_bill_declaration where channel=p_channel and reference=p_ref;
 if not found then return false;end if;
 if c.matched_intent is not null then return c.matched_intent=d.intent_id and exists(select 1 from public.ly_bill_intent x where x.id=d.intent_id and x.status='confirmed');end if;
 select * into i from public.ly_bill_intent where id=d.intent_id;
 if not found or i.status<>'pending' or i.amount<>c.amount or i.channel<>c.channel or d.payer<>c.payer or c.occurred_at not between d.occurred_at-interval '15 minutes' and d.occurred_at+interval '30 minutes' or c.captured_at not between i.created_at-interval '5 minutes' and d.declared_at+interval '24 hours' then return false;end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=c.device_id and bd.channel=c.channel and bd.destination=c.destination and bd.session_id=c.session_id and bd.active and ad.session_id=c.session_id and not ad.revoked and a.active and a.role_code='support' and op.active and a.id<>i.actor) then return false;end if;
 if not public.ly_bill_confirm(i.id,'sms:'||c.channel||':'||c.reference,c.channel,c.reference,c.amount) then return false;end if;
 update public.ly_bill_credit set matched_intent=i.id where channel=p_channel and reference=p_ref;
 perform public.ly_bill_apply_rewards(i.org_id);
 perform public.ly_bill_apply_rewards(r.parent_org) from public.ly_bill_referral r where r.child_org=i.org_id and r.qualified_at is not null and r.invalidated_at is null;
 return true;
end$function$;
```

## SQL de migration

```sql
set local lock_timeout='3s';
set local statement_timeout='30s';
do $guard$ begin
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_confirm' and md5(p.prosrc)='b169e38018c42398609a58ff7644748b' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_bill_confirm';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_declare' and md5(p.prosrc)='276641f7fc39c7992b4995e2983e6e1d' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_bill_declare';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_prepare_reminders' and md5(p.prosrc)='1b0a5bd9dad9629abcca83c1570859ae' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_bill_prepare_reminders';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_quote' and md5(p.prosrc)='800a994ab632cfb533e36bde263f9917' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_bill_quote';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_try_match' and md5(p.prosrc)='51ca91b8ab7a58aaa9ae44287663dbd3' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_bill_try_match';end if;
if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_quote_plan','ly_bill_market_quote','ly_bill_market_try_match','ly_bill_market_declare')) then raise exception 'LOYABLE new function already exists';end if;
if not exists(select 1 from pg_constraint where conrelid='public.ly_bill_intent'::regclass and conname='ly_bill_intent_unit_price_check' and pg_get_constraintdef(oid)='CHECK ((unit_price = 1000))') then raise exception 'LOYABLE old constraint changed';end if;
if not exists(select 1 from pg_constraint where conrelid='public.ly_bill_intent'::regclass and conname='ly_bill_intent_plan_tariff_check' and convalidated) then raise exception 'LOYABLE versioned constraint missing';end if;
if exists(select 1 from public.ly_bill_intent where plan<>'legacy' or tariff_version<>'legacy-v1' or unit_price<>1000) or exists(select 1 from public.ly_bill_subscription where paid_plan<>'legacy') or exists(select 1 from public.ly_bill_market_intent) or exists(select 1 from public.ly_bill_free_enrollment) then raise exception 'LOYABLE commercial transition state changed';end if;
end $guard$;
-- Replace the legacy-only check, preserving the stronger existing plan/tariff constraint.
alter table public.ly_bill_intent drop constraint ly_bill_intent_unit_price_check;
alter table public.ly_bill_intent add constraint ly_bill_intent_unit_price_check check(unit_price in (500,1000));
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

create or replace function public.ly_bill_quote(p_actor uuid,p_org uuid,p_cadence text,p_channel text,p_request uuid) returns uuid language sql security invoker set search_path=pg_catalog,public as $legacy$
select public.ly_bill_quote_plan(p_actor,p_org,p_cadence,p_channel,p_request,null)
$legacy$;

create or replace function public.ly_bill_confirm(p_intent uuid,p_event text,p_channel text,p_ref text,p_amount bigint) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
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

create or replace function public.ly_bill_prepare_reminders() returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare n integer;
begin
 update public.ly_bill_reminder r set state='cancelled' where r.state in ('prepared','sent') and not exists(select 1 from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id where s.org_id=r.org_id and o.active and not s.administratively_suspended and s.valid_until=r.deadline and s.valid_until>now());
 insert into public.ly_bill_reminder(org_id,deadline,rooms,amount) select s.org_id,s.valid_until,s.room_count,public.ly_bill_plan_amount(s.paid_plan,greatest(s.room_count,1),case when s.cadence='annual' and s.annual_eligible then 'annual' else 'monthly' end,s.annual_eligible)*case when s.room_count=0 then 0 else 1 end from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id where o.active and s.valid_until>now() and s.valid_until<=now()+interval '72 hours' and not s.administratively_suspended on conflict(org_id,deadline) do update set state='prepared',rooms=excluded.rooms,amount=excluded.amount where ly_bill_reminder.state='cancelled';
 get diagnostics n=row_count;return n;
end$$;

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

create or replace function public.ly_bill_try_match(p_channel text,p_ref text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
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

create or replace function public.ly_bill_declare(p_actor uuid,p_org uuid,p_intent uuid,p_ref text,p_payer text,p_occurred timestamptz) returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare i public.ly_bill_intent%rowtype;d public.ly_bill_declaration%rowtype;
begin
 if not public.ly_bill_owner(p_actor,p_org) or p_intent is null or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_payer is null or p_payer !~ '^6[0-9]{8}$' or p_occurred is null or p_occurred>now()+interval '5 minutes' or p_occurred<now()-interval '24 hours' then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into i from public.ly_bill_intent where id=p_intent and org_id=p_org for update;
 if not found or i.status not in ('pending','confirmed') or p_occurred<i.created_at-interval '5 minutes' then return 'denied';end if;
 select * into d from public.ly_bill_declaration where intent_id=i.id;
 if found then if d.reference<>p_ref or d.payer<>p_payer or d.occurred_at<>p_occurred then return 'denied';end if;else
 if i.status<>'pending' or exists(select 1 from public.ly_bill_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_declaration where channel=i.channel and reference=p_ref) or exists(select 1 from public.ly_bill_market_payment where channel=i.channel and reference=p_ref) then return 'denied';end if;
 insert into public.ly_bill_declaration(intent_id,channel,reference,payer,occurred_at) values(i.id,i.channel,p_ref,p_payer,p_occurred);end if;
 return case when public.ly_bill_try_match(i.channel,p_ref) then 'confirmed' else 'pending' end;
end$$;
revoke all on function public.ly_bill_quote_plan(uuid,uuid,text,text,uuid,text),public.ly_bill_market_quote(uuid,uuid,text,text,uuid),public.ly_bill_market_try_match(text,text),public.ly_bill_market_declare(uuid,uuid,uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.ly_bill_quote_plan(uuid,uuid,text,text,uuid,text),public.ly_bill_market_quote(uuid,uuid,text,text,uuid),public.ly_bill_market_try_match(text,text),public.ly_bill_market_declare(uuid,uuid,uuid,text,text,timestamptz) to service_role;
do $verify$ begin
if public.ly_bill_quote(null,null,'monthly','mtn_momo',null) is not null or public.ly_bill_quote_plan(null,null,'monthly','mtn_momo',null,'access') is not null or public.ly_bill_confirm(null,'invalid-check',null,'TESTNULL01',1) is distinct from false or public.ly_bill_market_quote(null,null,'pack6','mtn_momo',null) is not null or public.ly_bill_market_declare(null,null,null,null,null,now()) is distinct from 'denied' or public.ly_bill_declare(null,null,null,null,null,now()) is distinct from 'denied' then raise exception 'LOYABLE billing denial regression';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_quote','ly_bill_confirm','ly_bill_prepare_reminders','ly_bill_try_match','ly_bill_declare','ly_bill_quote_plan','ly_bill_market_quote','ly_bill_market_try_match','ly_bill_market_declare') and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>9 then raise exception 'LOYABLE billing ACL regression';end if;
if not exists(select 1 from pg_constraint where conrelid='public.ly_bill_intent'::regclass and conname='ly_bill_intent_plan_tariff_check' and convalidated) then raise exception 'LOYABLE plan tariff guard lost';end if;
end $verify$;

```
