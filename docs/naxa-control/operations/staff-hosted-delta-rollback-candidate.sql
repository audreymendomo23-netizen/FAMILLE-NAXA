-- Exact read-only hosted capture; rollback candidate BEFORE FIRST USE ONLY.
-- Do not execute against a changed release, or after provisioning/grants.
-- Once used, prefer disable candidate / revoke grants, preserve audit history and prepare forward fix.
begin;
do $rollback$
begin
 if current_setting('naxa_control.staff_rollback_approved',true) is distinct from 'yes' then raise exception 'CONTROL_ROLLBACK_NOT_APPROVED';end if;
 perform pg_advisory_xact_lock(21439,4201);
 lock table naxa_control_private.operators,naxa_control_private.staff_requests in share row exclusive mode;
 if exists(select 1 from naxa_control_private.operators where role_code in ('finance','support')) or exists(select 1 from naxa_control_private.staff_requests where role_code in ('finance','support')) or exists(select 1 from naxa_control_private.scoped_staff_password_grants) or exists(select 1 from naxa_control_private.action_log where action_code in ('staff.password_grant','staff.password_revoke')) then raise exception 'CONTROL_ROLLBACK_REQUIRES_FORWARD_FIX';end if;
 if position('scoped_staff_password_session' in pg_get_functiondef('naxa_control_private.operator_role()'::regprocedure))=0 then raise exception 'CONTROL_ROLLBACK_WRONG_BASELINE';end if;
end $rollback$;
CREATE OR REPLACE FUNCTION naxa_control_private.operator_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select o.role_code from naxa_control_private.operators o
 join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed()
 and u.raw_app_meta_data->>'app_code'='naxa-control'
 and (
  (p.state='ready' and (auth.jwt()->>'aal'='aal2' or (auth.jwt()->>'aal'='aal1' and o.role_code in ('commercial','technical','brand_ambassador'))))
  or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true' and auth.jwt()->>'aal'='aal2')
  or (auth.jwt()->>'aal'='aal1' and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}$' then (auth.jwt()->>'session_id')::uuid else null end))
 )
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.password_status()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select jsonb_build_object('state',case when p.state='temporary' and p.expires_at<=now() then 'expired' else coalesce(p.state,case when u.raw_app_meta_data->>'control_password_managed'='true' then 'blocked' else 'legacy' end) end,
 'mfa_required',case when auth.jwt()->>'aal'='aal1' and naxa_control_private.staff_password_session(auth.uid(),case when auth.jwt()->>'session_id' ~ '^[0-9a-fA-F-]{36}$' then (auth.jwt()->>'session_id')::uuid else null end) then false else (o.role_code not in ('commercial','technical','brand_ambassador') or p.user_id is null) end,
 'generation',p.generation)
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.session_allowed() and u.raw_app_meta_data->>'app_code'='naxa-control'
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.scoped_active_app(p_app uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select p_app is not null and naxa_control_private.operator_role() in ('finance','support') and exists(
 select 1 from naxa_control_private.operator_app_scopes s join famille_core.applications a on a.id=s.app_id
 where s.user_id=auth.uid() and s.app_id=p_app and s.revoked_at is null and a.status='active')
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.chat_agent(p_action text, p_thread uuid, p_message uuid, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin
 if naxa_control_private.operator_role() is distinct from 'support' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_action='list' then return coalesce((select jsonb_agg(to_jsonb(t) order by t.updated_at desc) from
 (select id,product,updated_at from naxa_control_private.chat_threads where expires_at>now() order by updated_at desc limit 100)t),'[]'::jsonb);end if;
 if not exists(select 1 from naxa_control_private.chat_threads where id=p_thread and expires_at>now()) then raise exception 'CHAT_DENIED' using errcode='42501';end if;
 if p_action='read' then return naxa_control_private.chat_transcript(p_thread);
 elsif p_action='reply' then return naxa_control_private.chat_add(p_thread,p_message,p_body,'support',auth.uid());
 else raise exception 'CHAT_INVALID' using errcode='22023';end if;
end $function$;

CREATE OR REPLACE FUNCTION naxa_control_private.ba_commissions(p_app uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare r text:=naxa_control_private.operator_role(); u uuid:=auth.uid();
begin
 if u is null or r is null or r not in ('administrator','finance','brand_ambassador') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_app is not null and not exists(select 1 from famille_core.applications a where a.id=p_app and a.status='active' and (r='administrator' or exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=u and g.app_id=a.id and g.revoked_at is null))) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.recorded_at desc,x.intent_id) from (
 select l.intent_id,a.display_name as product,q.tier,q.base_fcfa::text as base_fcfa,q.discount_fcfa::text as discount_fcfa,l.received_fcfa::text as received_fcfa,l.commission_fcfa::text as commission_fcfa,l.recorded_at,
 case when r in ('administrator','finance') then l.ambassador_id else null end as ambassador_id,
 'recorded_not_payout_verified'::text as status
 from naxa_control_private.ba_commission_ledger l
 join naxa_control_private.ba_renewal_quotes q on q.intent_id=l.intent_id and q.app_id=l.app_id and q.ambassador_id=l.ambassador_id
 join famille_core.applications a on a.id=l.app_id and a.status='active'
 where (p_app is null or a.id=p_app)
 and (r='administrator' or exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=u and g.app_id=a.id and g.revoked_at is null))
 and (r<>'brand_ambassador' or l.ambassador_id=u)
 order by l.recorded_at desc,l.intent_id limit 200)x),'[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION naxa_control_private.billing_reconciliation(p_app uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or r not in ('administrator','finance') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_app is not null and not exists(select 1 from famille_core.applications a where a.id=p_app and a.status='active' and (r='administrator' or exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=auth.uid() and g.app_id=a.id and g.revoked_at is null))) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.intent_id) from (
 select i.id as intent_id,s.id as subscription_id,a.id as app_id,a.display_name as product,i.expected_amount_fcfa,i.status as intent_status,s.status as subscription_status,s.ends_at,i.created_at,m.confirmed_count,
 case when i.status in ('cancelled','rejected') then 'closed_intent'
 when m.confirmed_count>1 then 'ambiguous_payment'
 when m.confirmed_count=0 then 'payment_unconfirmed'
 when m.valid_count<>1 then 'payment_mismatch'
 when i.status<>'matched' then 'reconciliation_pending'
 else 'canonical_activation_unverified' end as reconciliation_status
 from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id
 join famille_core.applications a on a.id=s.app_id and a.status='active'
 join lateral (
 select count(*) filter(where p.status='confirmed') as confirmed_count,
 count(*) filter(where p.status='confirmed' and p.amount_fcfa=i.expected_amount_fcfa and p.verified_at is not null and p.verified_by is not null and p.occurred_at is not null and p.occurred_at<=p.verified_at and p.verified_at<=now()) as valid_count
 from famille_core.payment_matches p where p.payment_intent_id=i.id
 )m on true
 where (p_app is null or a.id=p_app) and (r='administrator' or exists(select 1 from naxa_control_private.operator_app_scopes g where g.user_id=auth.uid() and g.app_id=a.id and g.revoked_at is null))
 order by i.created_at desc,i.id limit 200)x),'[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION naxa_control_private.password_pending_identity(p_request uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare candidate uuid;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select u.id into strict candidate from naxa_control_private.staff_requests r join auth.users u on lower(u.email)=r.email
 where r.id=p_request and r.provisioned_user is null and r.role_code in ('commercial','technical','brand_ambassador')
 and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and u.raw_app_meta_data->>'control_request_id'=r.id::text
 and not exists(select 1 from naxa_control_private.operators o where o.user_id=u.id)
 and not exists(select 1 from famille_core.memberships m where m.user_id=u.id)
 and not exists(select 1 from famille_core.client_app_access c where c.user_id=u.id);
 return candidate;
exception when no_data_found then return null;
end $function$;

CREATE OR REPLACE FUNCTION naxa_control_private.staff_bind(p_request uuid, p_user uuid, p_reason text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare r naxa_control_private.staff_requests%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_BIND' using errcode='22023';end if;
 select * into r from naxa_control_private.staff_requests where id=p_request for update;
 if not found or r.provisioned_user is not null then raise exception 'CONTROL_STALE_REQUEST' using errcode='40001';end if;
 if r.role_code not in ('commercial','technical','brand_ambassador') then raise exception 'CONTROL_SCOPE_QUALIFICATION_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and lower(u.email)=r.email and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control' and u.raw_app_meta_data->>'control_request_id'=r.id::text)
 or exists(select 1 from famille_core.client_app_access where user_id=p_user)
 or exists(select 1 from famille_core.memberships where user_id=p_user)
 or exists(select 1 from naxa_control_private.operators where user_id=p_user)
 or (select count(*) from famille_core.applications a where a.id=any(r.app_ids) and a.status in ('active','planned'))<>cardinality(r.app_ids)
 then raise exception 'CONTROL_DEDICATED_IDENTITY_REQUIRED' using errcode='42501';end if;
 insert into naxa_control_private.operators(user_id,role_code) values(p_user,r.role_code);
 insert into naxa_control_private.operator_app_scopes(user_id,app_id) select p_user,unnest(r.app_ids);
 insert into naxa_control_private.operator_territories(user_id,region_code,territory) values(p_user,r.region_code,r.territory);
 update naxa_control_private.staff_requests set provisioned_user=p_user,provisioned_at=now() where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'staff.bind',p_user,btrim(p_reason));
 return true;
end $function$;
drop function public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text);
drop function public.naxa_control_scoped_staff_grant_snapshot(uuid);
drop function public.naxa_control_staff_scoped_provisionable(uuid);
drop function naxa_control_private.scoped_staff_grant_change(uuid,jsonb,boolean,text);
drop function naxa_control_private.scoped_staff_grant_snapshot(uuid);
drop function naxa_control_private.staff_scoped_provisionable(uuid);
drop function naxa_control_private.scoped_staff_password_session();
drop table naxa_control_private.scoped_staff_password_grants;
do $verify$
declare e record;
begin
 for e in select * from (values
 ('naxa_control_private.ba_commissions(uuid)','6e20cfb1b11b032f758330ef3b12763c'),
 ('naxa_control_private.billing_reconciliation(uuid)','e098da2d5bc6624d7ad3d979cef1d305'),
 ('naxa_control_private.chat_agent(text,uuid,uuid,text)','aab59f7e66c10126ca227cb1c674fac3'),
 ('naxa_control_private.operator_role()','2f49567b8831f9aa06565d5683652dc4'),
 ('naxa_control_private.password_pending_identity(uuid)','f4b64c59df95e299f46473027028a97d'),
 ('naxa_control_private.password_status()','9a738d573d35fa829173c38c4136b0e5'),
 ('naxa_control_private.scoped_active_app(uuid)','969e9d715b00715f77010619ef526b18'),
 ('naxa_control_private.staff_bind(uuid,uuid,text)','171684ec1ca3f31a9d576a719f71b030')) v(signature,expected_hash) loop
 if md5(pg_get_functiondef(to_regprocedure(e.signature))) is distinct from e.expected_hash then raise exception 'CONTROL_ROLLBACK_HASH_MISMATCH: %',e.signature;end if;
 end loop;
end $verify$;
notify pgrst, 'reload schema';
commit;
