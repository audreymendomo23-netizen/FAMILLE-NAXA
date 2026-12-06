-- B1/B5/B6 cross-domain scope correction. Additive helper; replace existing boundary contracts.
begin;
create function naxa_control_private.scoped_active_app(p_app uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select p_app is not null and naxa_control_private.operator_role() in ('finance','support') and exists(
 select 1 from naxa_control_private.operator_app_scopes s join famille_core.applications a on a.id=s.app_id
 where s.user_id=auth.uid() and s.app_id=p_app and s.revoked_at is null and a.status='active')
 -- Product-wide records cannot enforce a territorial subdivision. Fail closed for
 -- explicitly restricted Finance/Support operators; preserve legacy unpartitioned
 -- operators only when they already have an explicit active product assignment.
 and not exists(select 1 from naxa_control_private.operator_territories t
 where t.user_id=auth.uid() and (t.region_code is distinct from 'ALL' or t.territory is not null))
$$;
revoke all on function naxa_control_private.scoped_active_app(uuid) from public,anon,authenticated,service_role;
-- Never call the legacy unscoped dashboard for finance/support. Keep other paths unchanged.
create or replace function naxa_control_private.staff_dashboard(p_app uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); d jsonb; t naxa_control_private.operator_territories%rowtype;
begin
 if r is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if r in ('finance','support') then
  if p_app is not null and not naxa_control_private.scoped_active_app(p_app) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
  d:=jsonb_build_object('role',r,'applications',coalesce((select jsonb_agg(to_jsonb(x) order by x.display_name) from
  (select a.id,a.code,a.display_name,a.status from famille_core.applications a where naxa_control_private.scoped_active_app(a.id))x),'[]'::jsonb));
  if r='finance' then
   return d||jsonb_build_object(
    'plans',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,app_id,name,amount_fcfa,billing_period,status from famille_core.plans where naxa_control_private.scoped_active_app(app_id) and (p_app is null or app_id=p_app) order by name,id limit 200)x),'[]'::jsonb),
    'subscriptions',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,organization_id,app_id,plan_id,status,starts_at,ends_at from famille_core.subscriptions where naxa_control_private.scoped_active_app(app_id) and (p_app is null or app_id=p_app) order by created_at desc,id limit 200)x),'[]'::jsonb),
    'payments',coalesce((select jsonb_agg(to_jsonb(x)) from (select i.id,s.app_id,i.expected_amount_fcfa,i.channel,i.status,i.created_at from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id where naxa_control_private.scoped_active_app(s.app_id) and (p_app is null or s.app_id=p_app) order by i.created_at desc,i.id limit 200)x),'[]'::jsonb));
  end if;
  return d||jsonb_build_object(
   'tickets',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,app_id,subject,description,status,created_at,updated_at from famille_core.support_tickets where deleted_at is null and naxa_control_private.scoped_active_app(app_id) and (p_app is null or app_id=p_app) order by updated_at desc,id limit 200)x),'[]'::jsonb),
   'recoveries',coalesce((select jsonb_agg(to_jsonb(x)) from (select q.id,q.app_code,q.channel,q.status,q.created_at from famille_private.recovery_requests q join famille_core.applications a on a.code=q.app_code where naxa_control_private.scoped_active_app(a.id) and (p_app is null or a.id=p_app) order by q.created_at desc,q.id limit 200)x),'[]'::jsonb));
 end if;
 d:=naxa_control_private.dashboard(p_app);
 if r in ('commercial','technical','brand_ambassador') then
  select * into t from naxa_control_private.operator_territories where user_id=auth.uid();
  if found then d:=d||jsonb_build_object('region_code',t.region_code,'territory',t.territory);end if;
  if r='technical' and (t.region_code is distinct from 'ALL' or t.territory is not null) then
   d:=d||jsonb_build_object('access_counts','[]'::jsonb,'territorial_metrics_unavailable',true);
  end if;
  -- Reserved products are informational; never returned as active application scopes.
  d:=d||jsonb_build_object('planned_assignments',coalesce((select jsonb_agg(to_jsonb(x) order by x.display_name) from
   (select a.id,a.code,a.display_name,a.status from famille_core.applications a join naxa_control_private.operator_app_scopes s on s.app_id=a.id where s.user_id=auth.uid() and s.revoked_at is null and a.status='planned')x),'[]'::jsonb));
 end if;
 return d;
end $$;
-- Write and read share the same scope predicate. No changes to the general portal livechat.
create or replace function naxa_control_private.ticket_transition(p_ticket uuid,p_expected text,p_next text,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'support' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if length(coalesce(btrim(p_reason),'')) not between 10 and 300 or not coalesce((p_expected='open' and p_next='in_progress') or (p_expected='in_progress' and p_next in ('waiting_user','resolved')) or (p_expected='waiting_user' and p_next='in_progress') or (p_expected='resolved' and p_next='closed'),false) then raise exception 'CONTROL_INVALID_TRANSITION' using errcode='22023';end if;
 perform pg_advisory_xact_lock(21439,4201);
 if naxa_control_private.operator_role() is distinct from 'support' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if not exists(select 1 from famille_core.support_tickets t where t.id=p_ticket and t.deleted_at is null and naxa_control_private.scoped_active_app(t.app_id)) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 update famille_core.support_tickets set status=p_next,updated_at=now() where id=p_ticket and status=p_expected and deleted_at is null and naxa_control_private.scoped_active_app(app_id);
 if not found then raise exception 'CONTROL_STALE_TICKET' using errcode='40001';end if;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'ticket.'||p_next,p_ticket,btrim(p_reason));
 return true;
end $$;
-- Existing invoker wrappers retain their ACLs; private legacy dashboard remains inaccessible.
-- Stable product identifier for cross-module CRM/KYC selection, existing scope unchanged.
create or replace function naxa_control_private.kyc_list() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or r not in ('administrator','commercial','support') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (
 select c.id,c.app_id,c.customer_name,c.contact_phone,c.origin,c.region_code,c.territory,c.status,c.revision,c.updated_at,p.label,p.version,a.display_name as product,
 p.required_docs,
 array(select d from unnest(p.required_docs)d where not exists(select 1 from naxa_control_private.kyc_evidence e where e.case_id=c.id and e.doc_code=d and e.revision=c.revision)) as missing_docs,
 array(select d from unnest(p.required_docs)d where not exists(select 1 from naxa_control_private.kyc_evidence e where e.case_id=c.id and e.doc_code=d and e.revision=c.revision and e.checked_at is not null)) as unchecked_docs
 from naxa_control_private.kyc_cases c join naxa_control_private.kyc_policies p on p.id=c.policy_id join famille_core.applications a on a.id=c.app_id
 where (r='administrator' or c.owner_id=auth.uid()) and naxa_control_private.kyc_scope(c.app_id,c.region_code,c.territory)
 order by c.updated_at desc,c.id limit 200)x),'[]'::jsonb);
end $$;

-- S5: livechat product authorization; unknown, inactive and unassigned products fail closed.
-- Preserve visitor gateway and its token checks; only the staff-facing agent contract changes.
create or replace function naxa_control_private.chat_agent(p_action text,p_thread uuid,p_message uuid,p_body text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'support' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_action='list' then
  return coalesce((select jsonb_agg(to_jsonb(t) order by t.updated_at desc,t.id) from
   (select c.id,c.product,c.updated_at from naxa_control_private.chat_threads c
    join famille_core.applications a on a.code=c.product
    where c.expires_at>now() and naxa_control_private.scoped_active_app(a.id)
    order by c.updated_at desc,c.id limit 100)t),'[]'::jsonb);
 end if;
 -- Serialize against scope governance changes using the existing boundary lock.
 perform pg_advisory_xact_lock(21439,4201);
 if naxa_control_private.operator_role() is distinct from 'support' or not exists(
  select 1 from naxa_control_private.chat_threads c join famille_core.applications a on a.code=c.product
  where c.id=p_thread and c.expires_at>now() and naxa_control_private.scoped_active_app(a.id)
 ) then raise exception 'CHAT_DENIED' using errcode='42501';end if;
 if p_action='read' then return naxa_control_private.chat_transcript(p_thread);
 elsif p_action='reply' then return naxa_control_private.chat_add(p_thread,p_message,p_body,'support',auth.uid());
 else raise exception 'CHAT_INVALID' using errcode='22023';end if;
end $$;
commit;
