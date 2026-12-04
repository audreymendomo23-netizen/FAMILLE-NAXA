# LOYABLE — Migration ciblée des gardes de paiement hébergées

Projet FAMILLE-NAXA, lot P0-A. Définitions hébergées sauvegardées avant mutation, SQL compatible legacy, aucune écriture métier, aucune modification de table. Exécuter via migration versionnée Supabase ; garde d'empreinte obligatoire. Le retour arrière ne doit être envisagé qu'après analyse et contrôle de la version courante, pas automatiquement.

## SQL avant migration (restauration des trois définitions uniquement)

```sql
CREATE OR REPLACE FUNCTION public.ly_bill_confirm(p_intent uuid, p_event text, p_channel text, p_ref text, p_amount bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare i public.ly_bill_intent%rowtype;s public.ly_bill_subscription%rowtype;prior public.ly_bill_payment%rowtype;start_at timestamptz;finish_at timestamptz;parent uuid;children uuid[];w integer;review text;child_name text;payer_phone text;
begin
 if p_event is null or length(p_event) not between 6 and 160 or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_amount is null or p_amount<=0 then return false;end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into prior from public.ly_bill_payment where event_id=p_event;
 if found then return prior.intent_id=p_intent and prior.channel=p_channel and prior.provider_ref=p_ref and prior.amount=p_amount and exists(select 1 from public.ly_bill_intent x where x.id=prior.intent_id and x.status='confirmed');end if;
 select * into i from public.ly_bill_intent where id=p_intent for update;
 if not found or i.status<>'pending' or i.amount<>p_amount or i.channel<>p_channel or exists(select 1 from public.ly_bill_payment where channel=p_channel and provider_ref=p_ref) then return false;end if;
 select * into s from public.ly_bill_subscription where org_id=i.org_id for update;
 if not found or s.quantity_revision<>i.quantity_revision or s.administratively_suspended then return false;end if;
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
 if not public.ly_bill_owner(p_actor,p_org) or p_ref !~ '^[A-Z0-9]{6,100}$' or p_payer !~ '^6[0-9]{8}$' or p_occurred is null or p_occurred>now()+interval '5 minutes' or p_occurred<now()-interval '24 hours' then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into i from public.ly_bill_intent where id=p_intent and org_id=p_org for update;
 if not found or i.status not in ('pending','confirmed') or p_occurred<i.created_at-interval '5 minutes' then return 'denied';end if;
 select * into d from public.ly_bill_declaration where intent_id=i.id;
 if found then if d.reference<>p_ref or d.payer<>p_payer or d.occurred_at<>p_occurred then return 'denied';end if;else
 if i.status<>'pending' or exists(select 1 from public.ly_bill_declaration where channel=i.channel and reference=p_ref) then return 'denied';end if;
 insert into public.ly_bill_declaration(intent_id,channel,reference,payer,occurred_at) values(i.id,i.channel,p_ref,p_payer,p_occurred);end if;
 return case when public.ly_bill_try_match(i.channel,p_ref) then 'confirmed' else 'pending' end;
end$function$;

CREATE OR REPLACE FUNCTION public.ly_bill_ingest_credit(p_device uuid, p_actor uuid, p_session uuid, p_channel text, p_ref text, p_destination text, p_amount bigint, p_payer text, p_occurred timestamp with time zone, p_captured timestamp with time zone, p_sha text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c public.ly_bill_credit%rowtype;
begin
 if p_ref !~ '^[A-Z0-9]{6,100}$' or p_payer !~ '^6[0-9]{8}$' or p_sha !~ '^[a-f0-9]{64}$' or p_amount is null or p_amount<=0 or p_occurred is null or p_captured is null or p_captured>now()+interval '5 minutes' or p_captured<now()-interval '24 hours' or p_occurred>p_captured+interval '5 minutes' or p_occurred<p_captured-interval '24 hours' then return 'denied';end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=p_device and bd.channel=p_channel and bd.destination=p_destination and bd.session_id=p_session and bd.active and ad.account_id=p_actor and ad.session_id=p_session and not ad.revoked and a.active and a.role_code='support' and op.active) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 insert into public.ly_bill_credit(channel,reference,device_id,session_id,destination,payer,amount,occurred_at,captured_at,sha256) values(p_channel,p_ref,p_device,p_session,p_destination,p_payer,p_amount,p_occurred,p_captured,p_sha) on conflict do nothing;
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref;
 if c.device_id<>p_device or c.session_id<>p_session or c.destination<>p_destination or c.payer<>p_payer or c.amount<>p_amount or c.occurred_at<>p_occurred or c.sha256<>p_sha then return 'denied';end if;
 return case when public.ly_bill_try_match(p_channel,p_ref) then 'confirmed' else 'pending' end;
end$function$;
```

## SQL de migration

```sql
set local lock_timeout = '3s';
set local statement_timeout = '20s';
do $guard$ begin
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_confirm' and md5(p.prosrc)='1993e6b5d21702ea3225eed8ca0f50e2' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition changed: ly_bill_confirm';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_declare' and md5(p.prosrc)='eac7dd56240b1a76e7caa422dd4b454f' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition changed: ly_bill_declare';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_ingest_credit' and md5(p.prosrc)='37a3c3b6c86db013f8ab1d1a5869fbb5' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition changed: ly_bill_ingest_credit';end if;
end $guard$;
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

CREATE OR REPLACE FUNCTION public.ly_bill_ingest_credit(p_device uuid, p_actor uuid, p_session uuid, p_channel text, p_ref text, p_destination text, p_amount bigint, p_payer text, p_occurred timestamp with time zone, p_captured timestamp with time zone, p_sha text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare c public.ly_bill_credit%rowtype;
begin
 if p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_payer is null or p_payer !~ '^6[0-9]{8}$' or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_amount is null or p_amount<=0 or p_occurred is null or p_captured is null or p_captured>now()+interval '5 minutes' or p_captured<now()-interval '24 hours' or p_occurred>p_captured+interval '5 minutes' or p_occurred<p_captured-interval '24 hours' then return 'denied';end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=p_device and bd.channel=p_channel and bd.destination=p_destination and bd.session_id=p_session and bd.active and ad.account_id=p_actor and ad.session_id=p_session and not ad.revoked and a.active and a.role_code='support' and op.active) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 insert into public.ly_bill_credit(channel,reference,device_id,session_id,destination,payer,amount,occurred_at,captured_at,sha256) values(p_channel,p_ref,p_device,p_session,p_destination,p_payer,p_amount,p_occurred,p_captured,p_sha) on conflict do nothing;
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref;
 if c.device_id<>p_device or c.session_id<>p_session or c.destination<>p_destination or c.payer<>p_payer or c.amount<>p_amount or c.occurred_at<>p_occurred or c.sha256<>p_sha then return 'denied';end if;
 return case when public.ly_bill_try_match(p_channel,p_ref) then 'confirmed' else 'pending' end;
end$function$;
do $verify$ begin
 if public.ly_bill_confirm(null,'invalid-check',null,'TESTNULL01',1) is distinct from false then raise exception 'invalid confirmation not denied';end if;
 if public.ly_bill_declare(null,null,null,null,null,now()) is distinct from 'denied' then raise exception 'invalid declaration not denied';end if;
 if public.ly_bill_ingest_credit(null,null,null,null,null,null,1,null,now(),now(),null) is distinct from 'denied' then raise exception 'invalid credit not denied';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_confirm','ly_bill_declare','ly_bill_ingest_credit') and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>3 then raise exception 'LOYABLE ACL regression';end if;
end $verify$;

```
