-- Disposable test fixture; exact additional hosted function definitions captured read-only.
CREATE OR REPLACE FUNCTION naxa_control_private.staff_password_session(p_actor uuid, p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select exists(
  select 1 from naxa_control_private.operators o
  join auth.users u on u.id=o.user_id
  join auth.sessions s on s.user_id=u.id
  left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
  where o.user_id=p_actor and naxa_control_private.operator_eligible(o.user_id)
   and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
   and (p.state='ready' or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
   and s.id=p_session and s.aal::text='aal1'
   and s.created_at>=now()-interval '10 minutes'
   and (s.not_after is null or s.not_after>now())
   and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
   and exists(select 1 from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='password' and m.created_at>=now()-interval '10 minutes')
 )
$function$;
revoke all on function naxa_control_private.staff_password_session(uuid,uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION naxa_control_private.staff_dashboard(p_app uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
end $function$;
CREATE OR REPLACE FUNCTION naxa_control_private.ticket_transition(p_ticket uuid, p_expected text, p_next text, p_reason text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
end $function$;