-- Local candidate: auditable administrator-only explicit password access grants.
begin;
create function naxa_control_private.scoped_staff_grant_snapshot(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $gate$
declare result jsonb;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select jsonb_build_object('active',coalesce(g.active,false),'revision',g.granted_at,'eligible',
 o.active and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and coalesce(p.state='ready',false)
 and coalesce(t.region_code='ALL' and t.territory is null,false)
 and exists(select 1 from naxa_control_private.operator_app_scopes a join famille_core.applications b on b.id=a.app_id and b.status='active' where a.user_id=o.user_id and a.revoked_at is null)
 and not exists(select 1 from auth.mfa_factors f where f.user_id=o.user_id and f.status='verified')
 and not exists(select 1 from famille_core.memberships m where m.user_id=o.user_id)
 and not exists(select 1 from famille_core.client_app_access c where c.user_id=o.user_id))
 into result from naxa_control_private.operators o join auth.users u on u.id=o.user_id
 left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
 left join naxa_control_private.operator_territories t on t.user_id=o.user_id
 left join naxa_control_private.scoped_staff_password_grants g on g.user_id=o.user_id
 where o.user_id=p_user and o.role_code in ('finance','support');
 if result is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return result;
end $gate$;
create function naxa_control_private.scoped_staff_grant_change(p_user uuid,p_expected jsonb,p_active boolean,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $gate$
declare old jsonb; changed timestamptz;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or p_active is null or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_GRANT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(21439,4201);
 perform 1 from naxa_control_private.operators where user_id=p_user for update;
 old:=naxa_control_private.scoped_staff_grant_snapshot(p_user);
 if old is distinct from p_expected or (old->>'active')::boolean=p_active then raise exception 'CONTROL_STALE_GRANT' using errcode='40001';end if;
 if p_active and not coalesce((old->>'eligible')::boolean,false) then raise exception 'CONTROL_GRANT_INELIGIBLE' using errcode='42501';end if;
 changed:=clock_timestamp();
 insert into naxa_control_private.scoped_staff_password_grants(user_id,granted_at,active)
 values(p_user,changed,p_active) on conflict(user_id) do update set granted_at=excluded.granted_at,active=excluded.active;
 update naxa_control_private.operators set sessions_valid_after=changed where user_id=p_user;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),case when p_active then 'staff.password_grant' else 'staff.password_revoke' end,p_user,btrim(p_reason));
 return true;
end $gate$;
create function public.naxa_control_scoped_staff_grant_snapshot(p_user uuid) returns jsonb
language sql stable security invoker set search_path=pg_catalog as $gate$select naxa_control_private.scoped_staff_grant_snapshot(p_user)$gate$;
create function public.naxa_control_scoped_staff_grant_change(p_user uuid,p_expected jsonb,p_active boolean,p_reason text) returns boolean
language sql security invoker set search_path=pg_catalog as $gate$select naxa_control_private.scoped_staff_grant_change(p_user,p_expected,p_active,p_reason)$gate$;
revoke all on function naxa_control_private.scoped_staff_grant_snapshot(uuid),naxa_control_private.scoped_staff_grant_change(uuid,jsonb,boolean,text),public.naxa_control_scoped_staff_grant_snapshot(uuid),public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.scoped_staff_grant_snapshot(uuid),naxa_control_private.scoped_staff_grant_change(uuid,jsonb,boolean,text),public.naxa_control_scoped_staff_grant_snapshot(uuid),public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text) to authenticated;
commit;
