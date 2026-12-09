-- Local KIOSKO service ledger. Internal declarations only, no provider integration or external payment verification.
begin;
create table kiosko_private.service_catalog(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,provider text not null check(provider~'^[A-Z][A-Z0-9_-]{1,39}$'),name text not null check(length(name) between 1 and 80),recurring boolean not null,lead_days integer not null check(lead_days between 0 and 30),commission_bps integer not null check(commission_bps between 0 and 10000),actor uuid not null references auth.users(id),
 primary key(org_id,app_id,site_id,event_id),unique(org_id,app_id,site_id,provider,name),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
create table kiosko_private.service_accounts(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,service_id uuid not null,customer_id uuid not null,account_ref text not null check(account_ref~'^[A-Z0-9][A-Z0-9_-]{6,63}$'),due_on date,initial_due_on date,reminders boolean not null,initial_reminders boolean not null,actor uuid not null references auth.users(id),version bigint not null default 0,
 primary key(org_id,app_id,site_id,event_id),unique(org_id,app_id,site_id,service_id,account_ref),foreign key(org_id,app_id,site_id,service_id) references kiosko_private.service_catalog(org_id,app_id,site_id,event_id),foreign key(org_id,app_id,site_id,customer_id) references kiosko_private.customers(org_id,app_id,site_id,customer_id));
create table kiosko_private.service_payments(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,account_id uuid not null,actor uuid not null references auth.users(id),provider text not null,amount bigint not null check(amount between 1 and 9007199254740991),reference text check(reference~'^[A-Z0-9][A-Z0-9_-]{9,63}$' and reference!~'^[0-9]+$'),channel text not null check(channel in ('cash','OM','MTN','other')),occurred_on date not null,next_due date,expected_version bigint not null,commission_estimate bigint not null,commission_actual bigint check(commission_actual between 0 and 9007199254740991),commission_actor uuid references auth.users(id),commission_at timestamptz,status text not null check(status in ('needs_review','recorded_internal','rejected')),reason text not null,reviewer uuid references auth.users(id),reviewed_at timestamptz,created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,provider,reference),foreign key(org_id,app_id,site_id,account_id) references kiosko_private.service_accounts(org_id,app_id,site_id,event_id));
create table kiosko_private.service_reminders(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,actor uuid not null references auth.users(id),event_id uuid not null default gen_random_uuid(),account_id uuid not null,due_on date not null,created_at timestamptz not null default clock_timestamp(),contacted_at timestamptz,
 primary key(org_id,app_id,site_id,actor,event_id),unique(org_id,app_id,site_id,actor,account_id,due_on),foreign key(org_id,app_id,site_id,account_id) references kiosko_private.service_accounts(org_id,app_id,site_id,event_id));
alter table kiosko_private.service_catalog enable row level security;
alter table kiosko_private.service_accounts enable row level security;
alter table kiosko_private.service_payments enable row level security;
alter table kiosko_private.service_reminders enable row level security;
revoke all on kiosko_private.service_catalog,kiosko_private.service_accounts,kiosko_private.service_payments,kiosko_private.service_reminders from public,anon,authenticated;
create function kiosko_private.create_service(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_provider text,p_name text,p_recurring boolean,p_lead integer,p_bps integer) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.service_catalog%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_provider is null or p_name is null or p_recurring is null or p_lead is null or p_bps is null then raise exception 'invalid_service' using errcode='22023';end if;
 insert into kiosko_private.service_catalog values(p_org,p_app,p_site,p_id,upper(trim(p_provider)),trim(p_name),p_recurring,p_lead,p_bps,auth.uid()) on conflict(org_id,app_id,site_id,event_id) do nothing;
 select * into r from kiosko_private.service_catalog where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id;
 if r.actor<>auth.uid() or r.provider<>upper(trim(p_provider)) or r.name<>trim(p_name) or r.recurring<>p_recurring or r.lead_days<>p_lead or r.commission_bps<>p_bps then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r);
end $body$;
create function kiosko_private.link_service_customer(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_service uuid,p_customer uuid,p_account text,p_due text,p_reminders boolean) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.service_accounts%rowtype;s kiosko_private.service_catalog%rowtype;due date;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_account is null or p_due is null or p_reminders is null or (p_due<>'' and p_due!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then raise exception 'invalid_account' using errcode='22023';end if;
 due:=nullif(p_due,'')::date;
 select * into s from kiosko_private.service_catalog where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_service;
 if not found or s.recurring<>(due is not null) or (p_reminders and not s.recurring) then raise exception 'invalid_service_due' using errcode='22023';end if;
 insert into kiosko_private.service_accounts(org_id,app_id,site_id,event_id,service_id,customer_id,account_ref,due_on,initial_due_on,reminders,initial_reminders,actor) values(p_org,p_app,p_site,p_id,p_service,p_customer,upper(trim(p_account)),due,due,p_reminders,p_reminders,auth.uid()) on conflict(org_id,app_id,site_id,event_id) do nothing;
 select * into r from kiosko_private.service_accounts where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id;
 if r.actor<>auth.uid() or r.service_id<>p_service or r.customer_id<>p_customer or r.account_ref<>upper(trim(p_account)) or r.initial_due_on is distinct from due or r.initial_reminders<>p_reminders then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r);
end $body$;
create function kiosko_private.declare_service_payment(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_account uuid,p_amount bigint,p_reference text,p_channel text,p_occurred date,p_next_due text,p_version bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.service_payments%rowtype;a kiosko_private.service_accounts%rowtype;s kiosko_private.service_catalog%rowtype;c kiosko_private.declaration_policies%rowtype;ref text;n date;why text;today date:=(clock_timestamp() at time zone 'Africa/Douala')::date;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_amount is null or p_amount not between 1 and 9007199254740991 or p_reference is null or p_channel is null or p_channel not in ('cash','OM','MTN','other') or p_occurred is null or not isfinite(p_occurred) or p_occurred>today or p_next_due is null or p_version is null or (p_next_due<>'' and p_next_due!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then raise exception 'invalid_payment' using errcode='22023';end if;
 ref:=nullif(upper(trim(p_reference)),'');n:=nullif(p_next_due,'')::date;
 select * into a from kiosko_private.service_accounts where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_account for update;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.service_payments where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
 if r.actor<>auth.uid() or r.site_id<>p_site or r.account_id<>p_account or r.amount<>p_amount or r.reference is distinct from ref or r.channel<>p_channel or r.occurred_on<>p_occurred or r.next_due is distinct from n or r.expected_version<>p_version then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r)||jsonb_build_object('provider_verified',false,'treasury_changed',false);
 end if;
 select * into s from kiosko_private.service_catalog where org_id=p_org and app_id=p_app and site_id=p_site and event_id=a.service_id;
 if ref is not null then
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_app::text||':'||s.provider||':'||ref,0));
  if exists(select 1 from kiosko_private.service_draft_evidence e where e.org_id=p_org and e.app_id=p_app and e.provider=s.provider and e.reference=ref) then raise exception 'reference_reserved_for_draft' using errcode='23505';end if;
 end if;
 select * into c from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id desc limit 1;
 why:=case when ref is null then 'missing_reference' when a.version<>p_version then 'version_conflict' when s.recurring and (n is null or n<=a.due_on or n<=p_occurred) then 'due_review' when not s.recurring and n is not null then 'due_review' when c.mode='solo' and kiosko_private.owner_scope(p_org,p_app,p_site) and (select count(*) from famille_core.memberships where organization_id=p_org and app_id=p_app and status in ('active','invited'))=1 and (select count(*) from kiosko_private.treasury where org_id=p_org and app_id=p_app)=1 then 'coherent' when c.mode in ('team','multisite') and p_amount<=c.review_above then 'coherent' else 'threshold_or_policy_review' end;
 insert into kiosko_private.service_payments(org_id,app_id,site_id,event_id,account_id,actor,provider,amount,reference,channel,occurred_on,next_due,expected_version,commission_estimate,status,reason,reviewer,reviewed_at) values(p_org,p_app,p_site,p_id,p_account,auth.uid(),s.provider,p_amount,ref,p_channel,p_occurred,n,p_version,floor(p_amount::numeric*s.commission_bps/10000)::bigint,case when why='coherent' then 'recorded_internal' else 'needs_review' end,why,case when why='coherent' then auth.uid() end,case when why='coherent' then clock_timestamp() end) returning * into r;
 if why='coherent' then update kiosko_private.service_accounts set due_on=n,version=version+1 where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_account;end if;
 return to_jsonb(r)||jsonb_build_object('provider_verified',false,'treasury_changed',false);
end $body$;
create function kiosko_private.review_service_payment(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_decision text) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.service_payments%rowtype;a kiosko_private.service_accounts%rowtype;s kiosko_private.service_catalog%rowtype;proof text;solo boolean;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('record','reject') then raise exception 'invalid_decision' using errcode='22023';end if;
 select * into r from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id;
 if not found then raise exception 'scope_denied' using errcode='42501';end if;
 select * into a from kiosko_private.service_accounts where org_id=p_org and app_id=p_app and site_id=p_site and event_id=r.account_id for update;
 select * into r from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id for update;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 -- A genuine independent operator may explicitly resolve only a documented missing-reference exception.
 -- Teams/multisite retain independent review; any stale version still fails.
 select coalesce((select mode='solo' from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id desc limit 1),false)
 and (select count(*) from famille_core.memberships where organization_id=p_org and app_id=p_app and status in ('active','invited'))=1
 and (select count(*) from kiosko_private.treasury where org_id=p_org and app_id=p_app)=1 into solo;
 if r.actor=auth.uid() and not (solo and (p_decision='reject' or r.reason='missing_reference')) then raise exception 'scope_denied' using errcode='42501';end if;
 if r.status<>'needs_review' then
 if r.reviewer<>auth.uid() or (p_decision='record')<>(r.status='recorded_internal') then raise exception 'event_conflict' using errcode='23505';end if;
 else
 if p_decision='record' then
 select * into s from kiosko_private.service_catalog where org_id=p_org and app_id=p_app and site_id=p_site and event_id=a.service_id;
 if r.reason='missing_reference' then
  select e.reference into proof from kiosko_private.service_draft_evidence e where e.org_id=p_org and e.app_id=p_app and e.site_id=p_site and e.draft_id=r.event_id;
 elsif r.reason='threshold_or_policy_review' then proof:=r.reference;
 end if;
 if proof is null or a.version<>r.expected_version or (s.recurring and (r.next_due is null or r.next_due<=a.due_on or r.next_due<=r.occurred_on)) or (not s.recurring and r.next_due is not null) then raise exception 'reconciliation_required' using errcode='40001';end if;
 update kiosko_private.service_accounts set due_on=r.next_due,version=version+1 where org_id=p_org and app_id=p_app and site_id=p_site and event_id=r.account_id;
 end if;
 update kiosko_private.service_payments set status=case when p_decision='record' then 'recorded_internal' else 'rejected' end,reviewer=auth.uid(),reviewed_at=clock_timestamp() where org_id=p_org and app_id=p_app and event_id=p_id returning * into r;
 if r.actor=auth.uid() then insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id,metadata) values(p_app,p_org,p_site,auth.uid(),'kiosko_solo_service_review','service_payment',p_id::text,jsonb_build_object('decision',p_decision,'reason',r.reason));end if;
 end if;
 return to_jsonb(r)||jsonb_build_object('provider_verified',false,'treasury_changed',false);
end $body$;
create function kiosko_private.service_commission(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_amount bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.service_payments%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_amount is null or p_amount not between 0 and 9007199254740991 then raise exception 'invalid_commission' using errcode='22023';end if;
 select * into r from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id for update;
 if not found or r.status<>'recorded_internal' then raise exception 'invalid_payment' using errcode='22023';end if;
 if r.commission_actual is not null and (r.commission_actual<>p_amount or r.commission_actor<>auth.uid()) then raise exception 'event_conflict' using errcode='23505';end if;
 update kiosko_private.service_payments set commission_actual=p_amount,commission_actor=coalesce(commission_actor,auth.uid()),commission_at=coalesce(commission_at,clock_timestamp()) where org_id=p_org and app_id=p_app and event_id=p_id returning * into r;
 return to_jsonb(r)||jsonb_build_object('commission_actor',auth.uid(),'provider_verified',false,'treasury_changed',false);
end $body$;
create function kiosko_private.service_reminder_center(p_org uuid,p_app uuid,p_site uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare today date:=(clock_timestamp() at time zone 'Africa/Douala')::date;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 insert into kiosko_private.service_reminders(org_id,app_id,site_id,actor,account_id,due_on)
 select p_org,p_app,p_site,auth.uid(),a.event_id,a.due_on from kiosko_private.service_accounts a join kiosko_private.service_catalog s on (s.org_id,s.app_id,s.site_id,s.event_id)=(a.org_id,a.app_id,a.site_id,a.service_id) where a.org_id=p_org and a.app_id=p_app and a.site_id=p_site and a.reminders and s.recurring and a.due_on<=today+s.lead_days on conflict do nothing;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'delivery','in_app_on_refresh','rows',coalesce((select jsonb_agg(to_jsonb(q)) from (select r.event_id,r.due_on,r.contacted_at,a.event_id account_id,c.name customer_name,s.name service_name,s.provider,r.due_on-today days_remaining from kiosko_private.service_reminders r join kiosko_private.service_accounts a on (a.org_id,a.app_id,a.site_id,a.event_id)=(r.org_id,r.app_id,r.site_id,r.account_id) join kiosko_private.service_catalog s on (s.org_id,s.app_id,s.site_id,s.event_id)=(a.org_id,a.app_id,a.site_id,a.service_id) join kiosko_private.customers c on (c.org_id,c.app_id,c.site_id,c.customer_id)=(a.org_id,a.app_id,a.site_id,a.customer_id) where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and r.actor=auth.uid() and a.reminders and r.due_on=a.due_on order by r.due_on,r.event_id limit 100)q),'[]'::jsonb));
end $body$;
create function kiosko_private.mark_service_contacted(p_org uuid,p_app uuid,p_site uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.service_reminders%rowtype;acct kiosko_private.service_accounts%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 -- Lock the account before marking contact, serializing against consent changes and renewals.
 select a.* into acct from kiosko_private.service_accounts a
 join kiosko_private.service_reminders rm on (rm.org_id,rm.app_id,rm.site_id,rm.account_id)=(a.org_id,a.app_id,a.site_id,a.event_id)
 where rm.org_id=p_org and rm.app_id=p_app and rm.site_id=p_site and rm.actor=auth.uid() and rm.event_id=p_id for update of a;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if not acct.reminders or acct.due_on is null then raise exception 'reminder_inactive' using errcode='40001';end if;
 update kiosko_private.service_reminders set contacted_at=coalesce(contacted_at,clock_timestamp()) where org_id=p_org and app_id=p_app and site_id=p_site and actor=auth.uid() and event_id=p_id and account_id=acct.event_id and due_on=acct.due_on returning * into r;
 if not found then raise exception 'reminder_inactive' using errcode='40001';end if;
 return to_jsonb(r);
end $body$;
revoke all on function kiosko_private.create_service(uuid,uuid,uuid,uuid,text,text,boolean,integer,integer),kiosko_private.link_service_customer(uuid,uuid,uuid,uuid,uuid,uuid,text,text,boolean),kiosko_private.declare_service_payment(uuid,uuid,uuid,uuid,uuid,bigint,text,text,date,text,bigint),kiosko_private.review_service_payment(uuid,uuid,uuid,uuid,text),kiosko_private.service_commission(uuid,uuid,uuid,uuid,bigint),kiosko_private.service_reminder_center(uuid,uuid,uuid),kiosko_private.mark_service_contacted(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.create_service(uuid,uuid,uuid,uuid,text,text,boolean,integer,integer),kiosko_private.link_service_customer(uuid,uuid,uuid,uuid,uuid,uuid,text,text,boolean),kiosko_private.declare_service_payment(uuid,uuid,uuid,uuid,uuid,bigint,text,text,date,text,bigint),kiosko_private.review_service_payment(uuid,uuid,uuid,uuid,text),kiosko_private.service_commission(uuid,uuid,uuid,uuid,bigint),kiosko_private.service_reminder_center(uuid,uuid,uuid),kiosko_private.mark_service_contacted(uuid,uuid,uuid,uuid) to authenticated;
create table kiosko_private.service_reminder_preferences(org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,account_id uuid not null,enabled boolean not null,actor uuid not null references auth.users(id),recorded_at timestamptz not null default clock_timestamp(),primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id,account_id) references kiosko_private.service_accounts(org_id,app_id,site_id,event_id));
alter table kiosko_private.service_reminder_preferences enable row level security;
revoke all on kiosko_private.service_reminder_preferences from public,anon,authenticated;
create function kiosko_private.set_service_reminders(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_account uuid,p_enabled boolean) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare a kiosko_private.service_accounts%rowtype;r kiosko_private.service_reminder_preferences%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_enabled is null then raise exception 'invalid_preference' using errcode='22023';end if;
 select * into a from kiosko_private.service_accounts where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_account for update;
 if not found or a.due_on is null or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.service_reminder_preferences where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
 if r.site_id<>p_site or r.actor<>auth.uid() or r.account_id<>p_account or r.enabled<>p_enabled then raise exception 'event_conflict' using errcode='23505';end if;
 else
 insert into kiosko_private.service_reminder_preferences(org_id,app_id,site_id,event_id,account_id,enabled,actor) values(p_org,p_app,p_site,p_id,p_account,p_enabled,auth.uid()) returning * into r;
 update kiosko_private.service_accounts set reminders=p_enabled where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_account;
 end if;
 return to_jsonb(r);
end $body$;
revoke all on function kiosko_private.set_service_reminders(uuid,uuid,uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function kiosko_private.set_service_reminders(uuid,uuid,uuid,uuid,uuid,boolean) to authenticated;


-- A: append-only reference evidence for a draft. It is not a payment or an approval.
create table kiosko_private.service_draft_evidence(
 org_id uuid not null, app_id uuid not null, site_id uuid not null, event_id uuid not null,
 draft_id uuid not null, provider text not null, reference text not null check(reference~'^[A-Z0-9][A-Z0-9_-]{9,63}$' and reference!~'^[0-9]+$'),
 actor uuid not null references auth.users(id), created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,draft_id),unique(org_id,app_id,provider,reference),
 foreign key(org_id,app_id,draft_id) references kiosko_private.service_payments(org_id,app_id,event_id));
alter table kiosko_private.service_draft_evidence enable row level security;
revoke all on kiosko_private.service_draft_evidence from public,anon,authenticated;
create function kiosko_private.attach_service_draft_evidence(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_draft uuid,p_reference text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare d kiosko_private.service_payments%rowtype;r kiosko_private.service_draft_evidence%rowtype;ref text:=upper(trim(p_reference));
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_draft is null or ref is null or ref!~'^[A-Z0-9][A-Z0-9_-]{9,63}$' or ref~'^[0-9]+$' then raise exception 'invalid_reference' using errcode='22023';end if;
 select * into d from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_draft for update;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,true) or (d.actor<>auth.uid() and not kiosko_private.owner_scope(p_org,p_app,p_site)) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.service_draft_evidence where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
  if r.site_id<>p_site or r.draft_id<>p_draft or r.reference<>ref or r.actor<>auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;
 else
  if d.status<>'needs_review' or d.reason<>'missing_reference' or d.reference is not null then raise exception 'not_missing_reference_draft' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_app::text||':'||d.provider||':'||ref,0));
  if exists(select 1 from kiosko_private.service_payments where org_id=p_org and app_id=p_app and provider=d.provider and reference=ref) then raise exception 'reference_used' using errcode='23505';end if;
  insert into kiosko_private.service_draft_evidence(org_id,app_id,site_id,event_id,draft_id,provider,reference,actor) values(p_org,p_app,p_site,p_id,p_draft,d.provider,ref,auth.uid()) returning * into r;
 end if;
 return to_jsonb(r)||jsonb_build_object('status','evidence_pending_review','provider_verified',false,'treasury_changed',false);
end $body$;
-- B: separate actual declared service commissions from estimates; no profit certification.
create function kiosko_private.service_financial_summary(p_org uuid,p_app uuid,p_site uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,
 'estimated_xaf',(select coalesce(sum(commission_estimate),0)::text from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and status='recorded_internal'),
 'declared_actual_xaf',(select coalesce(sum(commission_actual),0)::text from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and status='recorded_internal'),
 'missing_actual_count',(select count(*) from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and status='recorded_internal' and commission_actual is null),
 'pending_review_count',(select count(*) from kiosko_private.service_payments where org_id=p_org and app_id=p_app and site_id=p_site and status='needs_review'),
 'profit_xaf',null,'provider_settlement_verified',false);
end $body$;
revoke all on function kiosko_private.attach_service_draft_evidence(uuid,uuid,uuid,uuid,uuid,text),kiosko_private.service_financial_summary(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.attach_service_draft_evidence(uuid,uuid,uuid,uuid,uuid,text),kiosko_private.service_financial_summary(uuid,uuid,uuid) to authenticated;

commit;
