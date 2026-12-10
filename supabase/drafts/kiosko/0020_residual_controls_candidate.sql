-- Local candidate, additive KIOSKO-only controls. No external payment, media or deployment.
begin;
-- B: canonical role catalogue and expiry, audit at assignment and revocation.
create function kiosko_private.grant_site_delegation(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_member uuid,p_expires timestamptz) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r famille_core.role_assignments%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_expires is null or not isfinite(p_expires) or p_expires<=clock_timestamp() or p_expires>clock_timestamp()+interval '7 days' then raise exception 'invalid_delegation' using errcode='22023';end if;
 perform 1 from famille_core.memberships where id=p_member and organization_id=p_org and app_id=p_app and status='active' and user_id<>auth.uid() for update;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from famille_core.role_assignments where id=p_id;
 if found then
  if r.membership_id<>p_member or r.organization_id<>p_org or r.app_id<>p_app or r.location_id is distinct from p_site or r.role_code<>'manager' or r.expires_at is distinct from p_expires or r.granted_by is distinct from auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;
 else
  insert into famille_core.role_assignments(id,membership_id,app_id,organization_id,role_code,location_id,expires_at,granted_by) values(p_id,p_member,p_app,p_org,'manager',p_site,p_expires,auth.uid()) returning * into r;
  insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id,correlation_id,metadata) values(p_app,p_org,p_site,auth.uid(),'kiosko_delegation_granted','role_assignment',p_id::text,p_id,jsonb_build_object('role','manager','expires_at',p_expires));
 end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'event_id',p_id,'member_id',p_member,'actor',auth.uid(),'role','manager','status',r.status,'expires_at',r.expires_at);
end $body$;
create function kiosko_private.revoke_site_delegation(p_org uuid,p_app uuid,p_site uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r famille_core.role_assignments%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from famille_core.role_assignments where id=p_id and organization_id=p_org and app_id=p_app and location_id=p_site and role_code='manager' and expires_at is not null for update;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if r.status='active' then
 update famille_core.role_assignments set status='revoked',revoked_by=auth.uid(),revoked_at=clock_timestamp() where id=p_id returning * into r;
 insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id,correlation_id,metadata) values(p_app,p_org,p_site,auth.uid(),'kiosko_delegation_revoked','role_assignment',p_id::text,p_id,jsonb_build_object('role','manager'));
 elsif r.status<>'revoked' or r.revoked_by is distinct from auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'event_id',p_id,'actor',auth.uid(),'status',r.status,'revoked_at',r.revoked_at);
end $body$;
-- C: online-issued, revocable-by-session lease for capture only; no offline financial authority.
create table kiosko_private.capture_leases(org_id uuid not null,app_id uuid not null,site_id uuid not null,lease_id uuid not null default gen_random_uuid(),actor uuid not null references auth.users(id),session_id uuid not null,issued_at timestamptz not null,expires_at timestamptz not null,primary key(lease_id),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id),check(expires_at>issued_at and expires_at<=issued_at+interval '8 hours'));
alter table kiosko_private.capture_leases enable row level security;
revoke all on kiosko_private.capture_leases from public,anon,authenticated;
create function kiosko_private.issue_capture_lease(p_org uuid,p_app uuid,p_site uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.capture_leases%rowtype;ts timestamptz:=clock_timestamp();
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 insert into kiosko_private.capture_leases(org_id,app_id,site_id,actor,session_id,issued_at,expires_at) values(p_org,p_app,p_site,auth.uid(),(auth.jwt()->>'session_id')::uuid,ts,ts+interval '8 hours') returning * into r;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'lease_id',r.lease_id,'issued_at',r.issued_at,'expires_at',r.expires_at,'permission','capture_only');
end $body$;
create function kiosko_private.check_capture_lease(p_org uuid,p_app uuid,p_site uuid,p_lease uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare r kiosko_private.capture_leases%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.capture_leases where lease_id=p_lease and org_id=p_org and app_id=p_app and site_id=p_site and actor=auth.uid() and session_id::text=auth.jwt()->>'session_id' and expires_at>clock_timestamp();
 if not found then raise exception 'lease_expired_or_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'lease_id',r.lease_id,'issued_at',r.issued_at,'expires_at',r.expires_at,'permission','capture_only');
end $body$;
-- D: internal non-monetary redemption, one award lock, consent and expiry, no wallet or discount.
create table kiosko_private.point_uses(org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,award_id uuid not null,points bigint not null check(points>0),actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),primary key(org_id,app_id,event_id),foreign key(org_id,app_id,award_id) references kiosko_private.loyalty_awards(org_id,app_id,event_id));
alter table kiosko_private.point_uses enable row level security;
revoke all on kiosko_private.point_uses from public,anon,authenticated;
create function kiosko_private.use_points(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_award uuid,p_points bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare a kiosko_private.loyalty_awards%rowtype;r kiosko_private.point_uses%rowtype;used numeric;allowed boolean;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_points is null or p_points<=0 then raise exception 'invalid_points' using errcode='22023';end if;
 select * into a from kiosko_private.loyalty_awards where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_award for update;
 if not found then raise exception 'award_missing' using errcode='P0002';end if;
 perform 1 from kiosko_private.customers where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=a.customer_id for update;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.point_uses where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
  if r.site_id<>p_site or r.actor<>auth.uid() or r.award_id<>p_award or r.points<>p_points then raise exception 'event_conflict' using errcode='23505';end if;
 else
  select consent into allowed from kiosko_private.loyalty_consents where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=a.customer_id and rule_id=a.rule_id order by recorded_at desc,event_id desc limit 1;
  select coalesce(sum(points),0) into used from kiosko_private.point_uses where org_id=p_org and app_id=p_app and award_id=p_award;
  if not coalesce(allowed,false) or a.expires_at<=clock_timestamp() or used+p_points>a.points then raise exception 'points_unavailable' using errcode='22023';end if;
  insert into kiosko_private.point_uses(org_id,app_id,site_id,event_id,award_id,points,actor) values(p_org,p_app,p_site,p_id,p_award,p_points,auth.uid()) returning * into r;
 end if;
 return to_jsonb(r)||jsonb_build_object('status','consumed_internal','cash_value_xaf','0','external_reward_issued',false);
end $body$;
-- E: customer closes own resolved ticket. Consent for remote support is a separate, short-lived request, not access.
create function kiosko_private.close_support_ticket(p_org uuid,p_app uuid,p_site uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare t famille_core.support_tickets%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 select x.* into t from famille_core.support_tickets x join kiosko_private.support_receipts r on r.event_id=x.id where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and r.actor=auth.uid() and x.user_id=auth.uid() and x.organization_id=p_org and x.app_id=p_app and x.id=p_id and x.deleted_at is null for update of x;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 if t.status='resolved' then
 update famille_core.support_tickets set status='closed',updated_at=clock_timestamp() where id=p_id returning * into t;
 insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id) values(p_app,p_org,p_site,auth.uid(),'kiosko_ticket_closed','support_ticket',p_id::text);
 elsif t.status<>'closed' then raise exception 'ticket_not_resolved' using errcode='22023';end if;
 -- Ticket closure and consent withdrawal commit together. Replays do not duplicate audit records.
 with revoked as (update kiosko_private.remote_consents set revoked_at=clock_timestamp() where org_id=p_org and app_id=p_app and site_id=p_site and ticket_id=p_id and actor=auth.uid() and revoked_at is null returning event_id)
 insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id)
 select p_app,p_org,p_site,auth.uid(),'kiosko_remote_consent_revoked','remote_consent',event_id::text from revoked;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'event_id',p_id,'actor',auth.uid(),'status',t.status,'updated_at',t.updated_at);
end $body$;
create table kiosko_private.remote_consents(org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,ticket_id uuid not null references famille_core.support_tickets(id),actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,revoked_at timestamptz,primary key(org_id,app_id,event_id),check(expires_at>created_at),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
alter table kiosko_private.remote_consents enable row level security;
revoke all on kiosko_private.remote_consents from public,anon,authenticated;
create function kiosko_private.request_remote_consent(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_ticket uuid,p_consent boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.remote_consents%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_consent is distinct from true then raise exception 'consent_required' using errcode='22023';end if;
 perform 1 from kiosko_private.support_receipts s join famille_core.support_tickets t on t.id=s.event_id where s.org_id=p_org and s.app_id=p_app and s.site_id=p_site and s.actor=auth.uid() and t.id=p_ticket and t.user_id=auth.uid() and t.organization_id=p_org and t.app_id=p_app and t.status in ('open','in_progress','waiting_user') and t.deleted_at is null for update of t;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 insert into kiosko_private.remote_consents(org_id,app_id,site_id,event_id,ticket_id,actor,expires_at) values(p_org,p_app,p_site,p_id,p_ticket,auth.uid(),clock_timestamp()+interval '15 minutes') on conflict do nothing;
 select * into r from kiosko_private.remote_consents where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.site_id<>p_site or r.actor<>auth.uid() or r.ticket_id<>p_ticket then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r)||jsonb_build_object('scope','support_only','finance_access',false,'audio_enabled',false,'transport_available',false);
end $body$;

-- E: revoke a remote support request without granting transport or financial access.
create function kiosko_private.revoke_remote_consent(p_org uuid,p_app uuid,p_site uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.remote_consents%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.remote_consents where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id and actor=auth.uid() for update;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 if r.revoked_at is null then
 update kiosko_private.remote_consents set revoked_at=clock_timestamp() where org_id=p_org and app_id=p_app and event_id=p_id returning * into r;
 insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id) values(p_app,p_org,p_site,auth.uid(),'kiosko_remote_consent_revoked','remote_consent',p_id::text);
 end if;
 return to_jsonb(r)||jsonb_build_object('scope','support_only','finance_access',false,'audio_enabled',false,'transport_available',false);
end $body$;
revoke all on function kiosko_private.revoke_remote_consent(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.revoke_remote_consent(uuid,uuid,uuid,uuid) to authenticated;

-- F: payment claim isolated from operator declarations; pending review, canonical match read only.
create table kiosko_private.billing_claims(org_id uuid not null,app_id uuid not null,event_id uuid not null,intent_id uuid not null references famille_core.payment_intents(id),actor uuid not null references auth.users(id),provider text not null check(provider in ('OM','MTN')),reference text not null check(reference~'^[A-Z0-9][A-Z0-9_-]{9,63}$' and reference!~'^[0-9]+$'),amount bigint not null check(amount between 1 and 9007199254740991),created_at timestamptz not null default clock_timestamp(),primary key(org_id,app_id,event_id),unique(app_id,provider,reference),foreign key(org_id,app_id) references famille_core.organization_apps(organization_id,app_id));
alter table kiosko_private.billing_claims enable row level security;
revoke all on kiosko_private.billing_claims from public,anon,authenticated;
create function kiosko_private.declare_billing_claim(p_org uuid,p_app uuid,p_id uuid,p_intent uuid,p_provider text,p_reference text,p_amount bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.billing_claims%rowtype;expected bigint;
begin
 perform kiosko_private.billing_snapshot(p_org,p_app);
 if p_id is null or p_intent is null or p_provider is null or p_provider not in ('OM','MTN') or p_reference is null or upper(trim(p_reference))!~'^[A-Z0-9][A-Z0-9_-]{9,63}$' or trim(p_reference)~'^[0-9]+$' or p_amount is null or p_amount not between 1 and 9007199254740991 then raise exception 'invalid_claim' using errcode='22023';end if;
 select i.expected_amount_fcfa into expected from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id where i.id=p_intent and s.organization_id=p_org and s.app_id=p_app and i.status in ('pending','submitted','matched');
 if not found then raise exception 'scope_denied' using errcode='42501';end if;
 insert into kiosko_private.billing_claims values(p_org,p_app,p_id,p_intent,auth.uid(),p_provider,upper(trim(p_reference)),p_amount,clock_timestamp()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.billing_claims where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.actor<>auth.uid() or r.intent_id<>p_intent or r.provider<>p_provider or r.reference<>upper(trim(p_reference)) or r.amount<>p_amount then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r)||jsonb_build_object('status','pending_manual_review','amount_matches',p_amount=expected,'subscription_activated',false);
end $body$;
create function kiosko_private.billing_claim_snapshot(p_org uuid,p_app uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 perform kiosko_private.billing_snapshot(p_org,p_app);
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'rows',coalesce((select jsonb_agg(to_jsonb(q)) from (select c.event_id,c.intent_id,c.provider,c.reference,c.amount::text as amount_xaf,(select r.created_at from kiosko_private.billing_match_receipts r where r.org_id=c.org_id and r.app_id=c.app_id and r.claim_id=c.event_id) as acknowledged_at,case when (select count(*) from famille_core.payment_matches m where m.payment_intent_id=i.id and m.provider=c.provider and m.transaction_reference=c.reference and m.amount_fcfa=c.amount and m.amount_fcfa=i.expected_amount_fcfa and m.status='confirmed' and i.status='matched' and m.verified_at is not null and m.verified_by is not null)=1 and (select count(*) from famille_core.payment_matches m2 where m2.payment_intent_id=i.id and m2.status='confirmed')=1 then 'canonical_match' else 'pending_manual_review' end as status from kiosko_private.billing_claims c join famille_core.payment_intents i on i.id=c.intent_id where c.org_id=p_org and c.app_id=p_app order by c.created_at desc,c.event_id limit 100)q),'[]'::jsonb),'activation_available',false);
end $body$;
revoke all on function kiosko_private.grant_site_delegation(uuid,uuid,uuid,uuid,uuid,timestamptz),kiosko_private.revoke_site_delegation(uuid,uuid,uuid,uuid),kiosko_private.issue_capture_lease(uuid,uuid,uuid),kiosko_private.check_capture_lease(uuid,uuid,uuid,uuid),kiosko_private.use_points(uuid,uuid,uuid,uuid,uuid,bigint),kiosko_private.close_support_ticket(uuid,uuid,uuid,uuid),kiosko_private.request_remote_consent(uuid,uuid,uuid,uuid,uuid,boolean),kiosko_private.declare_billing_claim(uuid,uuid,uuid,uuid,text,text,bigint),kiosko_private.billing_claim_snapshot(uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.grant_site_delegation(uuid,uuid,uuid,uuid,uuid,timestamptz),kiosko_private.revoke_site_delegation(uuid,uuid,uuid,uuid),kiosko_private.issue_capture_lease(uuid,uuid,uuid),kiosko_private.check_capture_lease(uuid,uuid,uuid,uuid),kiosko_private.use_points(uuid,uuid,uuid,uuid,uuid,bigint),kiosko_private.close_support_ticket(uuid,uuid,uuid,uuid),kiosko_private.request_remote_consent(uuid,uuid,uuid,uuid,uuid,boolean),kiosko_private.declare_billing_claim(uuid,uuid,uuid,uuid,text,text,bigint),kiosko_private.billing_claim_snapshot(uuid,uuid) to authenticated;

-- Record a canonical match once for the KIOSKO claim, never activate or extend a central subscription.
create table kiosko_private.billing_match_receipts(
 org_id uuid not null,app_id uuid not null,event_id uuid not null,intent_id uuid not null,claim_id uuid not null,
 actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),unique(intent_id),unique(org_id,app_id,claim_id),
 foreign key(org_id,app_id,claim_id) references kiosko_private.billing_claims(org_id,app_id,event_id),
 foreign key(intent_id) references famille_core.payment_intents(id));
alter table kiosko_private.billing_match_receipts enable row level security;
revoke all on kiosko_private.billing_match_receipts from public,anon,authenticated;
create function kiosko_private.acknowledge_billing_match(p_org uuid,p_app uuid,p_id uuid,p_claim uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare c kiosko_private.billing_claims%rowtype;r kiosko_private.billing_match_receipts%rowtype;
begin
 perform kiosko_private.billing_snapshot(p_org,p_app);
 if p_id is null or p_claim is null then raise exception 'invalid_claim' using errcode='22023';end if;
 select * into c from kiosko_private.billing_claims where org_id=p_org and app_id=p_app and event_id=p_claim;
 if not found then raise exception 'scope_denied' using errcode='42501';end if;
 perform 1 from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id where i.id=c.intent_id and s.organization_id=p_org and s.app_id=p_app and i.status='matched' and i.expected_amount_fcfa=c.amount for update of i;
 if not found then raise exception 'canonical_match_required' using errcode='40001';end if;
 perform kiosko_private.billing_snapshot(p_org,p_app);
 if (select count(*) from famille_core.payment_matches m where m.payment_intent_id=c.intent_id and m.status='confirmed')<>1 or not exists(select 1 from famille_core.payment_matches m where m.payment_intent_id=c.intent_id and m.provider=c.provider and m.transaction_reference=c.reference and m.amount_fcfa=c.amount and m.status='confirmed' and m.verified_at is not null and m.verified_by is not null) then raise exception 'canonical_match_required' using errcode='40001';end if;
 insert into kiosko_private.billing_match_receipts(org_id,app_id,event_id,intent_id,claim_id,actor) values(p_org,p_app,p_id,c.intent_id,p_claim,auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.billing_match_receipts where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.claim_id<>p_claim or r.intent_id<>c.intent_id or r.actor<>auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r)||jsonb_build_object('status','canonical_match_acknowledged','subscription_activated',false,'central_payment_mutated',false);
end $body$;
revoke all on function kiosko_private.acknowledge_billing_match(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.acknowledge_billing_match(uuid,uuid,uuid,uuid) to authenticated;

-- Atomic reauthentication and lease check. Offline capture never mutates local balances.
create function kiosko_private.submit_capture_declaration(p_org uuid,p_app uuid,p_site uuid,p_lease uuid,p_id uuid,p_network text,p_kind text,p_amount bigint,p_reference text,p_observed bigint,p_occurred timestamptz) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare l jsonb;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 l:=kiosko_private.check_capture_lease(p_org,p_app,p_site,p_lease);
 if p_occurred is null or p_occurred<(l->>'issued_at')::timestamptz or p_occurred>(l->>'expires_at')::timestamptz then raise exception 'capture_outside_lease' using errcode='22023';end if;
 return kiosko_private.declare_operation(p_org,p_app,p_site,p_id,p_network,p_kind,p_amount,p_reference,p_observed,p_occurred);
end $body$;
revoke all on function kiosko_private.submit_capture_declaration(uuid,uuid,uuid,uuid,uuid,text,text,bigint,text,bigint,timestamptz) from public,anon,authenticated;
grant execute on function kiosko_private.submit_capture_declaration(uuid,uuid,uuid,uuid,uuid,text,text,bigint,text,bigint,timestamptz) to authenticated;

-- BULK 5: independent, explicitly provisioned support staff grants, never a financial role.
create table kiosko_private.support_agent_grants(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,agent uuid not null references auth.users(id),
 valid_until timestamptz not null,revoked_at timestamptz,primary key(org_id,app_id,site_id,agent),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
alter table kiosko_private.support_agent_grants enable row level security;
revoke all on kiosko_private.support_agent_grants from public,anon,authenticated;
create function kiosko_private.support_agent_allowed(p_org uuid,p_app uuid,p_site uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $body$
 select coalesce(auth.uid() is not null and famille_core.current_app_id()=p_app and coalesce(auth.jwt()->'app_metadata'->>'must_change_password','false')<>'true'
 and exists(select 1 from auth.sessions where user_id=auth.uid() and id::text=auth.jwt()->>'session_id')
 and exists(select 1 from famille_core.identities where user_id=auth.uid() and status='active')
 and exists(select 1 from famille_core.client_app_access where user_id=auth.uid() and app_id=p_app and status='granted')
 and exists(select 1 from famille_core.applications where id=p_app and code='kiosko' and status='active')
 and exists(select 1 from kiosko_private.support_agent_grants where org_id=p_org and app_id=p_app and site_id=p_site and agent=auth.uid() and revoked_at is null and valid_until>now())
 and not kiosko_private.authorized(p_org,p_app,p_site,false) and not kiosko_private.authorized(p_org,p_app,p_site,true),false)
$body$;
revoke all on function kiosko_private.support_agent_allowed(uuid,uuid,uuid) from public,anon,authenticated;
create table kiosko_private.support_transitions(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,ticket_id uuid not null references famille_core.support_tickets(id),
 actor uuid not null references auth.users(id),previous_status text not null,status text not null,reason text not null,created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
alter table kiosko_private.support_transitions enable row level security;
revoke all on kiosko_private.support_transitions from public,anon,authenticated;
create function kiosko_private.support_agent_context() returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 perform kiosko_private.workspace_context();
 return jsonb_build_object('actor',auth.uid(),'app_id',famille_core.current_app_id(),'finance_access',false,'sites',coalesce((select jsonb_agg(jsonb_build_object('org_id',g.org_id,'site_id',g.site_id,'name',l.name) order by l.name,g.site_id) from kiosko_private.support_agent_grants g join famille_core.locations l on l.id=g.site_id and l.organization_id=g.org_id where g.agent=auth.uid() and kiosko_private.support_agent_allowed(g.org_id,g.app_id,g.site_id)),'[]'::jsonb));
end $body$;
create function kiosko_private.support_agent_queue(p_org uuid,p_app uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.support_agent_allowed(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'finance_access',false,'rows',coalesce((select jsonb_agg(to_jsonb(q)) from(select t.id,t.subject,t.description,t.status,t.updated_at from kiosko_private.support_receipts r join famille_core.support_tickets t on t.id=r.event_id and t.user_id=r.actor and t.app_id=r.app_id and t.organization_id=r.org_id where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and r.consent and t.deleted_at is null and t.user_id<>auth.uid() and t.status<>'closed' order by t.updated_at,t.id limit 100)q),'[]'::jsonb));
end $body$;
create function kiosko_private.support_transition(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_ticket uuid,p_from text,p_to text,p_reason text) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare t famille_core.support_tickets%rowtype;r kiosko_private.support_transitions%rowtype;
begin
 if not kiosko_private.support_agent_allowed(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_ticket is null or p_from is null or p_to is null or p_reason is null or length(trim(p_reason)) not between 3 and 500 or not ((p_from='open' and p_to='in_progress') or (p_from='in_progress' and p_to in ('waiting_user','resolved')) or (p_from='waiting_user' and p_to='in_progress') or (p_from='resolved' and p_to='in_progress')) then raise exception 'invalid_transition' using errcode='22023';end if;
 select x.* into t from famille_core.support_tickets x join kiosko_private.support_receipts k on k.event_id=x.id and k.actor=x.user_id and k.app_id=x.app_id and k.org_id=x.organization_id where k.org_id=p_org and k.app_id=p_app and k.site_id=p_site and k.consent and x.id=p_ticket and x.deleted_at is null and x.user_id<>auth.uid() for update of x;
 if not found or not kiosko_private.support_agent_allowed(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.support_transitions where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
  if r.site_id<>p_site or r.actor<>auth.uid() or r.ticket_id<>p_ticket or r.previous_status<>p_from or r.status<>p_to or r.reason<>trim(p_reason) then raise exception 'event_conflict' using errcode='23505';end if;
 else
  if t.status<>p_from then raise exception 'version_conflict' using errcode='40001';end if;
  update famille_core.support_tickets set status=p_to,updated_at=clock_timestamp() where id=p_ticket;
  insert into kiosko_private.support_transitions(org_id,app_id,site_id,event_id,ticket_id,actor,previous_status,status,reason) values(p_org,p_app,p_site,p_id,p_ticket,auth.uid(),p_from,p_to,trim(p_reason)) returning * into r;
  insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id) values(p_app,p_org,p_site,auth.uid(),'kiosko_support_transition','support_ticket',p_ticket::text);
  -- Resolving a ticket terminates outstanding consent even before customer closure.
  if p_to='resolved' then
   with revoked as (update kiosko_private.remote_consents set revoked_at=clock_timestamp() where org_id=p_org and app_id=p_app and site_id=p_site and ticket_id=p_ticket and revoked_at is null returning event_id)
   insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id)
   select p_app,p_org,p_site,auth.uid(),'kiosko_remote_consent_revoked','remote_consent',event_id::text from revoked;
  end if;
 end if;
 return to_jsonb(r)||jsonb_build_object('finance_access',false);
end $body$;
create function kiosko_private.support_timeline(p_org uuid,p_app uuid,p_site uuid,p_ticket uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) or not exists(select 1 from kiosko_private.support_receipts k join famille_core.support_tickets t on t.id=k.event_id and t.user_id=k.actor and t.app_id=k.app_id and t.organization_id=k.org_id where k.org_id=p_org and k.app_id=p_app and k.site_id=p_site and k.event_id=p_ticket and k.actor=auth.uid() and t.deleted_at is null) then raise exception 'scope_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'ticket_id',p_ticket,'rows',coalesce((select jsonb_agg(to_jsonb(q)) from(select event_id,previous_status,status,reason,created_at from kiosko_private.support_transitions where org_id=p_org and app_id=p_app and site_id=p_site and ticket_id=p_ticket order by created_at desc,event_id limit 100)q),'[]'::jsonb));
end $body$;
revoke all on function kiosko_private.support_agent_context(),kiosko_private.support_agent_queue(uuid,uuid,uuid),kiosko_private.support_transition(uuid,uuid,uuid,uuid,uuid,text,text,text),kiosko_private.support_timeline(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.support_agent_context(),kiosko_private.support_agent_queue(uuid,uuid,uuid),kiosko_private.support_transition(uuid,uuid,uuid,uuid,uuid,text,text,text),kiosko_private.support_timeline(uuid,uuid,uuid,uuid) to authenticated;

-- Deterministic advice from existing scoped aggregates. No external model, free-form prompt or write capability.
create function kiosko_private.advisor_snapshot(p_org uuid,p_app uuid,p_site uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare a jsonb;f jsonb;m jsonb;d date:=(now() at time zone 'Africa/Douala')::date;signals jsonb:='[]'::jsonb;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 a:=kiosko_private.alert_snapshot(p_org,p_app,p_site);
 f:=kiosko_private.management_summary(p_org,p_app,p_site);
 m:=kiosko_private.commercial_margin(p_org,p_app,p_site,date_trunc('month',d)::date,d);
 if (a->>'configured')::boolean is not true then signals:=signals||jsonb_build_array('thresholds_missing');
 else
  if (a->>'cash_low')::boolean then signals:=signals||jsonb_build_array('cash_low');end if;
  if (a->>'om_low')::boolean then signals:=signals||jsonb_build_array('om_low');end if;
  if (a->>'mtn_low')::boolean then signals:=signals||jsonb_build_array('mtn_low');end if;
 end if;
 if (f->>'outstanding_credit_xaf')::numeric>0 then signals:=signals||jsonb_build_array('credit_outstanding');end if;
 if (m->>'sales_lines')::bigint=0 then signals:=signals||jsonb_build_array('no_sales');end if;
 if m->>'declared_gross_margin_xaf' is null then signals:=signals||jsonb_build_array('cost_missing');
 elsif (m->>'declared_gross_margin_xaf')::numeric<0 then signals:=signals||jsonb_build_array('negative_margin');end if;
 -- The source deliberately cannot certify settlement or profit.
 signals:=signals||jsonb_build_array('profit_unconfirmed');
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'basis','declared_unverified','mode','deterministic_read_only','period_from',date_trunc('month',d)::date,'period_to',d,'signals',signals,'payment_authority',false,'balance_authority',false,'rights_authority',false,'external_model',false);
end $body$;
revoke all on function kiosko_private.advisor_snapshot(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.advisor_snapshot(uuid,uuid,uuid) to authenticated;

-- Security integration proof projection. Only a trusted, separately provisioned worker may populate it.
-- No browser or APK write API, no camera commands, no audio, no inferred alert.
create table kiosko_private.security_camera_proofs(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,kind text not null default 'naxa_security' check(kind='naxa_security'),
 device_id uuid not null,source_observation_id uuid not null,compatible boolean not null,verified_at timestamptz not null,valid_until timestamptz not null,
 observed_at timestamptz not null,health text not null check(health in ('online','offline','fault','unknown')),
 primary key(org_id,app_id,site_id,device_id),
 foreign key(org_id,app_id,site_id,kind) references kiosko_private.connector_registry(org_id,app_id,site_id,kind),
 check(valid_until>verified_at and observed_at<=verified_at));
alter table kiosko_private.security_camera_proofs enable row level security;
revoke all on kiosko_private.security_camera_proofs from public,anon,authenticated;
create function kiosko_private.security_camera_snapshot(p_org uuid,p_app uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
declare linked boolean;rows jsonb;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select exists(select 1 from kiosko_private.connector_registry r join famille_core.applications a on a.id=r.remote_app join famille_core.organization_apps oa on oa.organization_id=r.org_id and oa.app_id=r.remote_app where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and r.kind='naxa_security' and r.enabled and r.verified_at<=now() and r.valid_until>now() and a.code='naxa_security' and a.status='active' and oa.status='active') into linked;
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from(select device_id,case when observed_at>=now()-interval '120 seconds' and observed_at<=now() then health else 'unknown' end as health,observed_at,compatible from kiosko_private.security_camera_proofs where linked and org_id=p_org and app_id=p_app and site_id=p_site and compatible and verified_at<=now() and valid_until>now() order by device_id limit 100)q;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'configuration_verified',linked,'rows',rows,'transport_available',false,'audio_enabled',false,'finance_access',false,'alerts_generated',false);
end $body$;
revoke all on function kiosko_private.security_camera_snapshot(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.security_camera_snapshot(uuid,uuid,uuid) to authenticated;

-- Ticket conversation: bounded plain text only. Files are inert UTF-8 text; no HTML, URL or binary execution.
create table kiosko_private.support_messages(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,
 ticket_id uuid not null references famille_core.support_tickets(id),actor uuid not null references auth.users(id),
 sender text not null check(sender in ('customer','agent')),body text not null check(octet_length(body) between 1 and 2000),
 attachment_name text not null default '',attachment_text text not null default '',
 created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id),
 check((attachment_name='' and attachment_text='') or (attachment_name ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}[.]txt$' and octet_length(attachment_text) between 1 and 4096)));
create index support_messages_ticket_time on kiosko_private.support_messages(org_id,app_id,site_id,ticket_id,created_at desc,event_id desc);
alter table kiosko_private.support_messages enable row level security;
revoke all on kiosko_private.support_messages from public,anon,authenticated;
create function kiosko_private.support_party(p_org uuid,p_app uuid,p_site uuid,p_ticket uuid) returns text
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare owner_id uuid;
begin
 select t.user_id into owner_id from kiosko_private.support_receipts r join famille_core.support_tickets t on t.id=r.event_id and t.user_id=r.actor and t.app_id=r.app_id and t.organization_id=r.org_id
 where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and t.id=p_ticket and r.consent and t.deleted_at is null;
 if not found or auth.uid() is null then raise exception 'scope_denied' using errcode='42501';end if;
 if owner_id=auth.uid() and kiosko_private.authorized(p_org,p_app,p_site,false) then return 'customer';end if;
 if owner_id<>auth.uid() and kiosko_private.support_agent_allowed(p_org,p_app,p_site) then return 'agent';end if;
 raise exception 'scope_denied' using errcode='42501';
end $body$;
revoke all on function kiosko_private.support_party(uuid,uuid,uuid,uuid) from public,anon,authenticated;
create function kiosko_private.support_send_message(p_org uuid,p_app uuid,p_site uuid,p_ticket uuid,p_id uuid,p_body text,p_filename text,p_attachment text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare party text;t famille_core.support_tickets%rowtype;m kiosko_private.support_messages%rowtype;
begin
 party:=kiosko_private.support_party(p_org,p_app,p_site,p_ticket);
 if p_id is null or p_body is null or octet_length(trim(p_body)) not between 1 and 2000 or p_filename is null or p_attachment is null or not ((p_filename='' and p_attachment='') or (p_filename ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}[.]txt$' and octet_length(p_attachment) between 1 and 4096)) then raise exception 'invalid_message' using errcode='22023';end if;
 select * into t from famille_core.support_tickets where id=p_ticket for update;
 party:=kiosko_private.support_party(p_org,p_app,p_site,p_ticket);
 select * into m from kiosko_private.support_messages where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
  if m.site_id<>p_site or m.ticket_id<>p_ticket or m.actor<>auth.uid() or m.sender<>party or m.body<>trim(p_body) or m.attachment_name<>p_filename or m.attachment_text<>p_attachment then raise exception 'event_conflict' using errcode='23505';end if;
 else
  if t.status not in ('open','in_progress','waiting_user') then raise exception 'ticket_not_open' using errcode='22023';end if;
  if (select count(*) from kiosko_private.support_messages where org_id=p_org and app_id=p_app and site_id=p_site and ticket_id=p_ticket and actor=auth.uid() and created_at>clock_timestamp()-interval '1 minute')>=10 then raise exception 'message_rate_limit' using errcode='22023';end if;
  insert into kiosko_private.support_messages(org_id,app_id,site_id,event_id,ticket_id,actor,sender,body,attachment_name,attachment_text)
  values(p_org,p_app,p_site,p_id,p_ticket,auth.uid(),party,trim(p_body),p_filename,p_attachment) returning * into m;
  update famille_core.support_tickets set updated_at=clock_timestamp() where id=p_ticket;
  insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id) values(p_app,p_org,p_site,auth.uid(),'kiosko_support_message','support_message',p_id::text);
 end if;
 return (to_jsonb(m)-'attachment_text')||jsonb_build_object('attachment_bytes',octet_length(m.attachment_text),'finance_access',false);
end $body$;
create function kiosko_private.support_messages_snapshot(p_org uuid,p_app uuid,p_site uuid,p_ticket uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare party text;
begin
 party:=kiosko_private.support_party(p_org,p_app,p_site,p_ticket);
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'ticket_id',p_ticket,'party',party,'finance_access',false,
 'truncated',(select count(*)>50 from kiosko_private.support_messages where org_id=p_org and app_id=p_app and site_id=p_site and ticket_id=p_ticket),
 'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at,q.event_id) from(select event_id,sender,body,attachment_name,octet_length(attachment_text) attachment_bytes,created_at from kiosko_private.support_messages where org_id=p_org and app_id=p_app and site_id=p_site and ticket_id=p_ticket order by created_at desc,event_id desc limit 50)q),'[]'::jsonb));
end $body$;
create function kiosko_private.support_attachment(p_org uuid,p_app uuid,p_site uuid,p_ticket uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare m kiosko_private.support_messages%rowtype;
begin
 perform kiosko_private.support_party(p_org,p_app,p_site,p_ticket);
 select * into m from kiosko_private.support_messages where org_id=p_org and app_id=p_app and site_id=p_site and ticket_id=p_ticket and event_id=p_id and attachment_name<>'';
 if not found then raise exception 'scope_denied' using errcode='42501';end if;
 insert into famille_core.audit_events(app_id,organization_id,location_id,actor_id,action_code,entity_type,entity_id) values(p_app,p_org,p_site,auth.uid(),'kiosko_support_attachment_read','support_message',p_id::text);
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'actor',auth.uid(),'ticket_id',p_ticket,'event_id',p_id,'name',m.attachment_name,'content',m.attachment_text,'mime','text/plain','finance_access',false);
end $body$;
revoke all on function kiosko_private.support_send_message(uuid,uuid,uuid,uuid,uuid,text,text,text),kiosko_private.support_messages_snapshot(uuid,uuid,uuid,uuid),kiosko_private.support_attachment(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.support_send_message(uuid,uuid,uuid,uuid,uuid,text,text,text),kiosko_private.support_messages_snapshot(uuid,uuid,uuid,uuid),kiosko_private.support_attachment(uuid,uuid,uuid,uuid,uuid) to authenticated;

-- Canonical SECURITY import: read-only donor tables; explicit binding and verified compatibility.
-- Source: docs/naxa-security/contracts/gateway-ingest-candidate.sql blob 65b696e73e032039122654bb813f213ddce19432.
-- No application client is allowed to invoke the import or to provision mappings.
do $role$ begin
 if not exists(select 1 from pg_roles where rolname='kiosko_security_reader') then create role kiosko_security_reader nologin noinherit;end if;
 if exists(select 1 from pg_roles where rolname='kiosko_security_reader' and (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls or rolcanlogin or rolinherit)) then raise exception 'SECURITY_WORKER_ROLE_DRIFT';end if;
end $role$;
create table kiosko_private.security_device_links(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,kind text not null default 'naxa_security' check(kind='naxa_security'),
 source_org uuid not null,source_site uuid not null,device_id uuid not null,verified_at timestamptz not null,valid_until timestamptz not null,enabled boolean not null default false,
 primary key(org_id,app_id,site_id,device_id),foreign key(org_id,app_id,site_id,kind) references kiosko_private.connector_registry(org_id,app_id,site_id,kind),
 check(valid_until>verified_at));
alter table kiosko_private.security_device_links enable row level security;
revoke all on kiosko_private.security_device_links from public,anon,authenticated,kiosko_security_reader;
create function kiosko_private.refresh_security_camera(p_org uuid,p_app uuid,p_site uuid,p_device uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare link kiosko_private.security_device_links%rowtype;expires timestamptz;obs record;
begin
 -- This function is executable only by a separately provisioned worker. All source identifiers derive from an admin-bound mapping.
 select * into link from kiosko_private.security_device_links where org_id=p_org and app_id=p_app and site_id=p_site and device_id=p_device and enabled and verified_at<=now() and valid_until>now() for update;
 if not found then raise exception 'binding_denied' using errcode='42501';end if;
 select least(r.valid_until,link.valid_until,now()+interval '120 seconds') into expires from kiosko_private.connector_registry r join famille_core.applications a on a.id=r.remote_app join famille_core.organization_apps oa on oa.organization_id=r.org_id and oa.app_id=r.remote_app where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and r.kind='naxa_security' and r.enabled and r.verified_at<=now() and r.valid_until>now() and a.code='naxa_security' and a.status='active' and oa.status='active';
 if not found then raise exception 'connector_denied' using errcode='42501';end if;
 if to_regclass('public.sec_devices') is null or to_regclass('public.sec_device_observations') is null or to_regclass('sec_private.gateway_receipts') is null or to_regclass('sec_private.gateway_bindings') is null or to_regclass('public.sec_sites') is null or to_regclass('public.sec_organizations') is null then raise exception 'canonical_source_unavailable' using errcode='55000';end if;
 -- Dynamic only because the KIOSKO laboratory deliberately excludes donor migrations. Identifiers are constant and parameters bound.
 execute $query$
 select o.id,o.observed_at,o.status from public.sec_device_observations o
 join public.sec_devices d on d.id=o.device_id and d.organization_id=o.organization_id and d.site_id=o.site_id and d.kind='camera'
 join public.sec_sites s on s.id=d.site_id and s.organization_id=d.organization_id and s.active
 join public.sec_organizations so on so.id=s.organization_id and so.active
 join sec_private.gateway_receipts r on r.event_id=o.source_event_id and r.organization_id=o.organization_id and r.site_id=o.site_id and r.device_id=o.device_id
 join sec_private.gateway_bindings b on b.gateway_id=r.gateway_id and b.organization_id=o.organization_id and b.site_id=o.site_id and b.device_id=o.device_id and b.enabled
 join public.sec_devices g on g.id=b.gateway_id and g.organization_id=b.organization_id and g.site_id=b.site_id and g.kind='gateway'
 where o.organization_id=$1 and o.site_id=$2 and o.device_id=$3 and o.observed_at<=now() and o.observed_at>=now()-interval '24 hours' and o.status in ('online','offline','fault')
 and r.receipt->>'observation_id'=o.id::text and r.receipt->>'event_id'=o.source_event_id::text and r.receipt->>'organization_id'=o.organization_id::text and r.receipt->>'site_id'=o.site_id::text and r.receipt->>'device_id'=o.device_id::text and r.receipt->>'gateway_id'=r.gateway_id::text and r.receipt->>'state'='recorded' and r.receipt->'physical_action'='false'::jsonb
 order by o.observed_at desc,o.id desc limit 1
 $query$ into obs using link.source_org,link.source_site,link.device_id;
 if obs.id is null then
  delete from kiosko_private.security_camera_proofs where org_id=p_org and app_id=p_app and site_id=p_site and device_id=p_device;
  return jsonb_build_object('status','no_verified_observation','device_id',p_device,'physical_action',false);
 end if;
 insert into kiosko_private.security_camera_proofs(org_id,app_id,site_id,device_id,source_observation_id,compatible,verified_at,valid_until,observed_at,health)
 values(p_org,p_app,p_site,p_device,obs.id,true,now(),expires,obs.observed_at,obs.status)
 on conflict(org_id,app_id,site_id,device_id) do update set source_observation_id=excluded.source_observation_id,compatible=true,verified_at=excluded.verified_at,valid_until=excluded.valid_until,observed_at=excluded.observed_at,health=excluded.health;
 return jsonb_build_object('status','projected','device_id',p_device,'observation_id',obs.id,'physical_action',false);
end $body$;
revoke all on function kiosko_private.refresh_security_camera(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant usage on schema kiosko_private to kiosko_security_reader;
grant execute on function kiosko_private.refresh_security_camera(uuid,uuid,uuid,uuid) to kiosko_security_reader;

-- Explicit model request quota. No raw business/customer data sent: the server selects signal codes only.
create table kiosko_private.advisor_model_requests(app_id uuid not null,actor uuid not null references auth.users(id),requested_at timestamptz not null default clock_timestamp(),id uuid primary key default gen_random_uuid());
create index advisor_model_request_actor_time on kiosko_private.advisor_model_requests(app_id,actor,requested_at desc);
alter table kiosko_private.advisor_model_requests enable row level security;
revoke all on kiosko_private.advisor_model_requests from public,anon,authenticated;
create function kiosko_private.advisor_model_request(p_org uuid,p_app uuid,p_site uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare result jsonb;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('kiosko-advisor:'||p_app::text||':'||auth.uid()::text,0));
 result:=kiosko_private.advisor_snapshot(p_org,p_app,p_site);
 if exists(select 1 from kiosko_private.advisor_model_requests where app_id=p_app and actor=auth.uid() and requested_at>clock_timestamp()-interval '15 seconds') or (select count(*) from kiosko_private.advisor_model_requests where app_id=p_app and actor=auth.uid() and requested_at>clock_timestamp()-interval '1 hour')>=10 then raise exception 'advisor_rate_limit' using errcode='22023';end if;
 insert into kiosko_private.advisor_model_requests(app_id,actor) values(p_app,auth.uid());
 return result;
end $body$;
revoke all on function kiosko_private.advisor_model_request(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.advisor_model_request(uuid,uuid,uuid) to authenticated;
commit;
