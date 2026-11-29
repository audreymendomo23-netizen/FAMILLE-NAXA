-- Candidate N2, isolated test stack only. Never applied to hosted project.
begin;
create table public.ly_bill_subscription(org_id uuid primary key references public.ly_auth_orgs(id),valid_until timestamptz,administratively_suspended boolean not null default false,annual_eligible boolean not null default false,quantity_revision bigint not null default 0,room_count integer not null default 0 check(room_count>=0),cadence text not null default 'monthly' check(cadence in ('monthly','annual')),paid_rooms integer not null default 0 check(paid_rooms>=0));
create table public.ly_bill_quantity_history(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_bill_subscription(org_id),old_count integer not null,new_count integer not null,actor uuid not null references public.ly_auth_accounts(id),observed_at timestamptz not null default now(),effective_at timestamptz,revision bigint not null,unique(org_id,revision));
create table public.ly_bill_intent(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_bill_subscription(org_id),actor uuid not null references public.ly_auth_accounts(id),request_id uuid not null,rooms integer not null check(rooms>0),unit_price integer not null check(unit_price=1000),cadence text not null check(cadence in ('monthly','annual')),amount bigint not null check(amount>0),quantity_revision bigint not null,channel text not null check(channel in ('mtn_momo','orange_money')),created_at timestamptz not null default now(),status text not null default 'pending' check(status in ('pending','confirmed','cancelled','refunded')),unique(org_id,request_id));
create table public.ly_bill_payment(event_id text primary key,intent_id uuid not null unique references public.ly_bill_intent(id),channel text not null,provider_ref text not null,amount bigint not null,confirmed_at timestamptz not null default now(),unique(channel,provider_ref));
create table public.ly_bill_period(intent_id uuid primary key references public.ly_bill_intent(id),org_id uuid not null references public.ly_bill_subscription(org_id),starts_at timestamptz not null,ends_at timestamptz not null,rooms integer not null,amount bigint not null,check(ends_at>starts_at));
create table public.ly_bill_reminder(org_id uuid not null references public.ly_bill_subscription(org_id),deadline timestamptz not null,rooms integer not null,amount bigint not null,created_at timestamptz not null default now(),state text not null default 'prepared' check(state in ('prepared','sent','read','cancelled')),primary key(org_id,deadline));
create table public.ly_bill_referral_code(org_id uuid primary key references public.ly_bill_subscription(org_id),code text not null unique check(code ~ '^LYR-[A-F0-9]{24}$'),revoked boolean not null default false);
create table public.ly_bill_referral(child_org uuid primary key references public.ly_bill_subscription(org_id),parent_org uuid not null references public.ly_bill_referral_code(org_id),attached_at timestamptz not null default now(),qualified_at timestamptz,first_intent uuid unique references public.ly_bill_intent(id),check(child_org<>parent_org));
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
select exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='owner' and a.active and o.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'])
$$;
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
create function public.ly_bill_quote(p_actor uuid,p_org uuid,p_cadence text,p_channel text,p_request uuid) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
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
end$$;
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
declare i public.ly_bill_intent%rowtype;s public.ly_bill_subscription%rowtype;prior public.ly_bill_payment%rowtype;start_at timestamptz;finish_at timestamptz;parent uuid;children uuid[];n integer;w integer;
begin
 if p_event is null or length(p_event) not between 6 and 160 or p_ref is null or p_ref !~ '^[A-Z0-9]{6,100}$' or p_amount is null or p_amount<=0 then return false;end if;
 perform pg_advisory_xact_lock(237,2202);
 select * into prior from public.ly_bill_payment where event_id=p_event;
 if found then return prior.intent_id=p_intent and prior.channel=p_channel and prior.provider_ref=p_ref and prior.amount=p_amount;end if;
 select * into i from public.ly_bill_intent where id=p_intent for update;
 if not found or i.status<>'pending' or i.amount<>p_amount or i.channel<>p_channel or exists(select 1 from public.ly_bill_payment where channel=p_channel and provider_ref=p_ref) then return false;end if;
 select * into s from public.ly_bill_subscription where org_id=i.org_id for update;
 if not found or s.quantity_revision<>i.quantity_revision or s.administratively_suspended then return false;end if;
 start_at=greatest(now(),coalesce(s.valid_until,now()));finish_at=((start_at at time zone 'Africa/Douala')+case when i.cadence='annual' then interval '1 year' else interval '1 month' end) at time zone 'Africa/Douala';
 insert into public.ly_bill_payment(event_id,intent_id,channel,provider_ref,amount) values(p_event,i.id,p_channel,p_ref,p_amount);
 update public.ly_bill_intent set status='confirmed' where id=i.id;
 insert into public.ly_bill_period values(i.id,i.org_id,start_at,finish_at,i.rooms,i.amount);
 update public.ly_bill_subscription set valid_until=finish_at,paid_rooms=i.rooms,cadence=i.cadence where org_id=i.org_id;
 update public.ly_bill_reminder set state='cancelled' where org_id=i.org_id and deadline<>finish_at and state='prepared';
 update public.ly_bill_quantity_history set effective_at=start_at where org_id=i.org_id and revision=i.quantity_revision and effective_at is null;
 if (select count(*) from public.ly_bill_period where org_id=i.org_id)=1 then
  update public.ly_bill_referral set qualified_at=now(),first_intent=i.id where child_org=i.org_id and qualified_at is null returning parent_org into parent;
  if parent is not null then
   select array_agg(child_org order by qualified_at,child_org) into children from public.ly_bill_referral where parent_org=parent and qualified_at is not null;
   n=coalesce(cardinality(children),0);
   if n>=3 then for w in 1..(n/3) loop
    insert into public.ly_bill_reward(parent_org,wave,child_orgs) values(parent,w,children[(w-1)*3+1:w*3]) on conflict do nothing;
   end loop;end if;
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
 if n>0 then update public.ly_bill_subscription set valid_until=until_at where org_id=p_org;update public.ly_bill_reminder set state='cancelled' where org_id=p_org and deadline<>until_at and state='prepared';end if;return n;
end$$;
create function public.ly_bill_prepare_reminders() returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare n integer;
begin
 insert into public.ly_bill_reminder(org_id,deadline,rooms,amount) select org_id,valid_until,room_count,room_count::bigint*1000*case when cadence='annual' and annual_eligible then 10 else 1 end from public.ly_bill_subscription where valid_until>now() and valid_until<=now()+interval '72 hours' and not administratively_suspended on conflict do nothing;
 get diagnostics n=row_count;return n;
end$$;
create function public.ly_bill_listing_visible(p_id uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
select exists(select 1 from public.ly_bill_listing l where l.id=p_id and l.publication_state='published' and (l.expires_at is null or l.expires_at>now()) and (not l.partner or public.ly_bill_active(l.org_id)))
$$;
create function public.ly_bill_access(p_actor uuid,p_org uuid,p_action text,p_own_dossier boolean default false) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
select exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=p_actor and a.org_id=p_org and a.active and o.active and not a.reset_pending and not a.password_change_required and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and a.discovery_completed and a.tour_completed and ((a.role_code='owner' and p_action='renew') or (a.role_code in ('owner','manager','concierge') and p_action='manage' and public.ly_bill_active(p_org)) or (a.role_code='tenant' and p_own_dossier and p_action in ('read-own','report-incident'))))
$$;
do $$declare f record;begin for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'ly_bill_%' loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature);
end loop;end$$;

-- Donor NS pattern: separate declaration and independently enrolled beneficiary receiver.
create table public.ly_bill_beneficiary_device(device_id uuid not null references public.ly_auth_devices(id),channel text not null check(channel in ('mtn_momo','orange_money')),session_id uuid not null,destination text not null check(destination ~ '^6[0-9]{8}$'),active boolean not null default true,primary key(device_id,channel));
create table public.ly_bill_declaration(intent_id uuid primary key references public.ly_bill_intent(id),channel text not null,reference text not null check(reference ~ '^[A-Z0-9]{6,100}$'),payer text not null check(payer ~ '^6[0-9]{8}$'),occurred_at timestamptz not null,declared_at timestamptz not null default now(),unique(channel,reference));
create table public.ly_bill_credit(channel text not null,reference text not null,device_id uuid not null,session_id uuid not null,destination text not null,payer text not null check(payer ~ '^6[0-9]{8}$'),amount bigint not null check(amount>0),occurred_at timestamptz not null,captured_at timestamptz not null,sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),matched_intent uuid unique references public.ly_bill_intent(id),primary key(channel,reference),foreign key(device_id,channel) references public.ly_bill_beneficiary_device(device_id,channel));
do $$declare t text;begin foreach t in array array['ly_bill_beneficiary_device','ly_bill_declaration','ly_bill_credit'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);
end loop;end$$;
create function public.ly_bill_try_match(p_channel text,p_ref text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare c public.ly_bill_credit%rowtype; d public.ly_bill_declaration%rowtype; i public.ly_bill_intent%rowtype;
begin
 perform pg_advisory_xact_lock(237,2202);
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref for update;
 if not found then return false;end if;
 select * into d from public.ly_bill_declaration where channel=p_channel and reference=p_ref;
 if not found then return false;end if;
 if c.matched_intent is not null then return c.matched_intent=d.intent_id;end if;
 select * into i from public.ly_bill_intent where id=d.intent_id;
 if not found or i.status<>'pending' or i.amount<>c.amount or i.channel<>c.channel or d.payer<>c.payer or c.occurred_at not between d.occurred_at-interval '15 minutes' and d.occurred_at+interval '30 minutes' or c.captured_at not between i.created_at-interval '5 minutes' and d.declared_at+interval '24 hours' then return false;end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=c.device_id and bd.channel=c.channel and bd.destination=c.destination and bd.session_id=c.session_id and bd.active and ad.session_id=c.session_id and not ad.revoked and a.active and a.role_code='support' and op.active and a.id<>i.actor) then return false;end if;
 if not public.ly_bill_confirm(i.id,'sms:'||c.channel||':'||c.reference,c.channel,c.reference,c.amount) then return false;end if;
 update public.ly_bill_credit set matched_intent=i.id where channel=p_channel and reference=p_ref;
 perform public.ly_bill_apply_rewards(i.org_id);
 return true;
end$$;
create function public.ly_bill_declare(p_actor uuid,p_org uuid,p_intent uuid,p_ref text,p_payer text,p_occurred timestamptz) returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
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
end$$;
create function public.ly_bill_ingest_credit(p_device uuid,p_actor uuid,p_session uuid,p_channel text,p_ref text,p_destination text,p_amount bigint,p_payer text,p_occurred timestamptz,p_captured timestamptz,p_sha text) returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare c public.ly_bill_credit%rowtype;
begin
 if p_ref !~ '^[A-Z0-9]{6,100}$' or p_payer !~ '^6[0-9]{8}$' or p_sha !~ '^[a-f0-9]{64}$' or p_amount is null or p_amount<=0 or p_occurred is null or p_captured is null or p_captured>now()+interval '5 minutes' or p_captured<now()-interval '24 hours' or p_occurred>p_captured+interval '5 minutes' or p_occurred<p_captured-interval '24 hours' then return 'denied';end if;
 if not exists(select 1 from public.ly_bill_beneficiary_device bd join public.ly_auth_devices ad on ad.id=bd.device_id join public.ly_auth_accounts a on a.id=ad.account_id join public.ly_auth_operators op on op.account_id=a.id where bd.device_id=p_device and bd.channel=p_channel and bd.destination=p_destination and bd.session_id=p_session and bd.active and ad.account_id=p_actor and ad.session_id=p_session and not ad.revoked and a.active and a.role_code='support' and op.active) then return 'denied';end if;
 perform pg_advisory_xact_lock(237,2202);
 insert into public.ly_bill_credit(channel,reference,device_id,session_id,destination,payer,amount,occurred_at,captured_at,sha256) values(p_channel,p_ref,p_device,p_session,p_destination,p_payer,p_amount,p_occurred,p_captured,p_sha) on conflict do nothing;
 select * into c from public.ly_bill_credit where channel=p_channel and reference=p_ref;
 if c.device_id<>p_device or c.session_id<>p_session or c.destination<>p_destination or c.payer<>p_payer or c.amount<>p_amount or c.occurred_at<>p_occurred or c.sha256<>p_sha then return 'denied';end if;
 return case when public.ly_bill_try_match(p_channel,p_ref) then 'confirmed' else 'pending' end;
end$$;
revoke all on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.ly_bill_try_match(text,text),public.ly_bill_declare(uuid,uuid,uuid,text,text,timestamptz),public.ly_bill_ingest_credit(uuid,uuid,uuid,text,text,text,bigint,text,timestamptz,timestamptz,text) to service_role;
commit;
