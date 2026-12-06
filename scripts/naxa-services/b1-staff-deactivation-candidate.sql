-- Candidate only. Install on disposable staging via reviewed migration before any hosted rollout.
begin;
create or replace function public.ns_suspend_staff_b1(p_actor_auth uuid,p_session text,p_target uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  a record;
  t record;
  n integer;
begin
  -- Service role only; actor and session supplied by the authenticated Edge gateway.
  select m.id,m.org_id,ac.id as account_id into a
    from public.ns_accounts ac
    join public.ns_members m on m.account_id=ac.id
    join public.ns_devices d on d.account_id=ac.id
    where ac.auth_user_id=p_actor_auth and ac.status='active'
      and ac.password_change_required=false and m.status='active'
      and m.role_code='promoter' and d.session_id=p_session and d.revoked_at is null
      and exists(select 1 from public.ns_member_scopes s where s.member_id=m.id and s.org_id=m.org_id and s.scope_type='organization' and s.can_manage=true)
    limit 1 for update of ac,m,d;
  if not found then raise exception 'STAFF_SCOPE_FORBIDDEN' using errcode='42501'; end if;
  select m.id,m.org_id,m.account_id,m.role_code,m.status as member_status,ac.status as account_status into t
    from public.ns_members m join public.ns_accounts ac on ac.id=m.account_id
    where m.id=p_target and m.org_id=a.org_id and m.role_code<>'promoter' and m.account_id<>a.account_id
    for update of m,ac;
  if not found then raise exception 'STAFF_SCOPE_FORBIDDEN' using errcode='42501'; end if;
  -- Never suspend a shared account or any other application identity.
  if exists(select 1 from public.ns_members m where m.account_id=t.account_id and m.id<>t.id) then
    raise exception 'STAFF_SHARED_ACCOUNT_FORBIDDEN' using errcode='42501';
  end if;
  if t.member_status='suspended' and t.account_status='suspended' then
    return jsonb_build_object('suspended',true,'already_suspended',true);
  end if;
  if t.member_status<>'active' or t.account_status<>'active' then
    raise exception 'STAFF_STATE_FORBIDDEN' using errcode='42501';
  end if;
  update public.ns_accounts set status='suspended' where id=t.account_id;
  update public.ns_members set status='suspended' where id=t.id and org_id=a.org_id;
  update public.ns_devices set revoked_at=now(),remember_device=false where account_id=t.account_id and revoked_at is null;
  get diagnostics n = row_count;
  insert into public.ns_audit_events(org_id,actor_auth_user_id,actor_member_id,action_code,object_type,object_id,reason,metadata_redacted)
    values(a.org_id,p_actor_auth,a.id,'member.suspended','member',t.id,'Désactivation par le promoteur',jsonb_build_object('revoked_devices',n));
  return jsonb_build_object('suspended',true,'already_suspended',false,'revoked_devices',n);
end;
$$;
revoke all on function public.ns_suspend_staff_b1(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.ns_suspend_staff_b1(uuid,text,uuid) to service_role;
commit;
