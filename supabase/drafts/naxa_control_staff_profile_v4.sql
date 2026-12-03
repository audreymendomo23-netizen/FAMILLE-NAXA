-- B1 candidate, additive, disposable qualification only.
begin;
alter table naxa_control_private.operators add column sessions_valid_after timestamptz;
create table naxa_control_private.operator_preferences(
 user_id uuid primary key references naxa_control_private.operators(user_id) on delete restrict,
 phone text check(phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
 whatsapp text check(whatsapp is null or whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
 language_code text not null default 'fr' check(language_code in ('fr','en','ff')),
 optional_reminders boolean not null default true,
 updated_at timestamptz not null default now()
);
alter table naxa_control_private.operator_preferences enable row level security;
revoke all on naxa_control_private.operator_preferences from public,anon,authenticated,service_role;
-- Auth session watermark prevents reuse of an old session even after a later reactivation.
-- This does not delete provider sessions or revoke external JWTs.
create function naxa_control_private.session_allowed() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from naxa_control_private.operators o
 join auth.sessions s on s.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.operator_eligible(o.user_id)
 and auth.jwt()->>'aal' in ('aal1','aal2') and s.id::text=auth.jwt()->>'session_id'
 and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after))
$$;
create or replace function naxa_control_private.operator_role() returns text
language sql stable security definer set search_path=pg_catalog as $$
 select o.role_code from naxa_control_private.operators o where o.user_id=auth.uid()
 and auth.jwt()->>'aal'='aal2' and naxa_control_private.session_allowed()
$$;
create or replace function naxa_control_private.mfa_enrollment_allowed() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select auth.jwt()->>'aal'='aal1' and naxa_control_private.session_allowed()
$$;
create function naxa_control_private.operator_list(p_query text default '') returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare q text:=lower(btrim(coalesce(p_query,'')));
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if length(q)>160 then raise exception 'CONTROL_INVALID_QUERY' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.email nulls last,x.user_id) from (
 select o.user_id,u.email,r.display_name,o.role_code,o.active,
 case when not o.active then 'disabled' when not naxa_control_private.operator_eligible(o.user_id) then 'inactivity_locked' else 'active' end as status,
 t.region_code,t.territory,(o.user_id=auth.uid()) as is_self
 from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.staff_requests r on r.provisioned_user=o.user_id
 left join naxa_control_private.operator_territories t on t.user_id=o.user_id
 where q='' or position(q in lower(coalesce(u.email,'')))>0 or position(q in lower(coalesce(r.display_name,'')))>0 or position(q in o.user_id::text)>0
 order by u.email nulls last,o.user_id limit 200)x),'[]'::jsonb);
end $$;
create function naxa_control_private.operator_set_active(p_user uuid,p_expected boolean,p_active boolean,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare previous boolean;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or p_expected is null or p_active is null or p_expected=p_active or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_ACCESS_CHANGE' using errcode='22023';end if;
 -- Serialize administrative changes, then recheck actor after lock.
 perform pg_advisory_xact_lock(21439,4201);
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select o.active into previous from naxa_control_private.operators o where o.user_id=p_user for update;
 if not found or previous is distinct from p_expected then raise exception 'CONTROL_STALE_OPERATOR' using errcode='40001';end if;
 update naxa_control_private.operators set active=p_active,sessions_valid_after=clock_timestamp() where user_id=p_user;
 insert into naxa_control_private.action_log(actor,action_code,target,reason)
 values(auth.uid(),case when p_active then 'staff.enable' else 'staff.disable' end,p_user,btrim(p_reason));
 return true;
end $$;
create function naxa_control_private.profile_get() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); result jsonb;
begin
 if r is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select jsonb_build_object('user_id',o.user_id,'display_name',s.display_name,'email',u.email,'role',o.role_code,'region_code',t.region_code,'territory',t.territory,
 'phone',p.phone,'whatsapp',p.whatsapp,'language',coalesce(p.language_code,'fr'),'optional_reminders',coalesce(p.optional_reminders,true),
 'access_free',true,'created_at',o.created_at,'applications',coalesce((select jsonb_agg(a.display_name order by a.display_name) from naxa_control_private.operator_app_scopes g join famille_core.applications a on a.id=g.app_id and a.status='active' where g.user_id=o.user_id and g.revoked_at is null),'[]'::jsonb))
 into result from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.staff_requests s on s.provisioned_user=o.user_id
 left join naxa_control_private.operator_territories t on t.user_id=o.user_id
 left join naxa_control_private.operator_preferences p on p.user_id=o.user_id where o.user_id=auth.uid();
 return result;
end $$;
create function naxa_control_private.profile_update(p_phone text,p_whatsapp text,p_language text,p_optional_reminders boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare phone_value text:=nullif(btrim(p_phone),''); wa_value text:=nullif(btrim(p_whatsapp),'');
begin
 if naxa_control_private.operator_role() is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if (phone_value is not null and phone_value !~ '^\+[1-9][0-9]{7,14}$') or (wa_value is not null and wa_value !~ '^\+[1-9][0-9]{7,14}$')
 or p_language is null or p_language not in ('fr','en','ff') or p_optional_reminders is null then raise exception 'CONTROL_INVALID_PROFILE' using errcode='22023';end if;
 insert into naxa_control_private.operator_preferences(user_id,phone,whatsapp,language_code,optional_reminders)
 values(auth.uid(),phone_value,wa_value,p_language,p_optional_reminders)
 on conflict(user_id) do update set phone=excluded.phone,whatsapp=excluded.whatsapp,language_code=excluded.language_code,optional_reminders=excluded.optional_reminders,updated_at=now();
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'staff.profile.update',auth.uid(),'Own contact and preferences update');
 return naxa_control_private.profile_get();
end $$;
create function public.naxa_control_session_allowed() returns boolean language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.session_allowed()$$;
create function public.naxa_control_operator_list(p_query text default '') returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.operator_list(p_query)$$;
create function public.naxa_control_operator_set_active(p_user uuid,p_expected boolean,p_active boolean,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.operator_set_active(p_user,p_expected,p_active,p_reason)$$;
create function public.naxa_control_profile_get() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.profile_get()$$;
create function public.naxa_control_profile_update(p_phone text,p_whatsapp text,p_language text,p_optional_reminders boolean) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.profile_update(p_phone,p_whatsapp,p_language,p_optional_reminders)$$;
revoke all on function naxa_control_private.session_allowed(),naxa_control_private.operator_list(text),naxa_control_private.operator_set_active(uuid,boolean,boolean,text),naxa_control_private.profile_get(),naxa_control_private.profile_update(text,text,text,boolean),public.naxa_control_session_allowed(),public.naxa_control_operator_list(text),public.naxa_control_operator_set_active(uuid,boolean,boolean,text),public.naxa_control_profile_get(),public.naxa_control_profile_update(text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.session_allowed(),naxa_control_private.operator_list(text),naxa_control_private.operator_set_active(uuid,boolean,boolean,text),naxa_control_private.profile_get(),naxa_control_private.profile_update(text,text,text,boolean),public.naxa_control_session_allowed(),public.naxa_control_operator_list(text),public.naxa_control_operator_set_active(uuid,boolean,boolean,text),public.naxa_control_profile_get(),public.naxa_control_profile_update(text,text,text,boolean) to authenticated;
commit;
