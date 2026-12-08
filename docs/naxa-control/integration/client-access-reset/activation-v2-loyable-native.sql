-- Isolated native completion candidate. Apply only after the existing private store.
-- No migration, no RPC exposure, no production activation.
begin;
create function naxa_control_private.ly_v2_rotation_context(p_operation uuid,p_account uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
 select jsonb_build_object('operation',r.operation,'account_id',a.id,'auth_user_id',a.auth_user_id,'auth_alias',a.auth_alias,'identifier',r.next_identifier) into result
 from naxa_control_private.ly_v2_enrollment r
 join public.ly_auth_accounts a on a.id=r.account_id
 join public.ly_auth_orgs o on o.id=a.org_id
 join auth.users u on u.id=a.auth_user_id
 where r.operation=p_operation and r.account_id=p_account and r.state='rotating' and a.active and o.active and a.role_code='owner' and a.password_change_required and not a.reset_pending and lower(u.email)=lower(a.auth_alias);
 return result;
end $$;
create function naxa_control_private.ly_v2_review(p_operation uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 update naxa_control_private.ly_v2_enrollment set state='review' where operation=p_operation and state='rotating';
 return found;
end $$;
-- Prevent legacy password-flag release while a V2 enrollment is unfinished.
create function naxa_control_private.ly_v2_native_account_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if exists(select 1 from naxa_control_private.ly_v2_enrollment r where r.account_id=old.id and r.state<>'complete') and
 (not new.password_change_required or new.auth_user_id is distinct from old.auth_user_id or new.auth_alias is distinct from old.auth_alias or new.org_id is distinct from old.org_id or new.role_code is distinct from old.role_code) then
  raise exception 'LOYABLE_V2_NATIVE_GATE' using errcode='42501';
 end if;
 return new;
end $$;
create trigger ly_v2_native_account_guard before update on public.ly_auth_accounts for each row execute function naxa_control_private.ly_v2_native_account_guard();
-- The existing device ledger is the native gateway's session binding.
create function naxa_control_private.ly_v2_native_device_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not new.revoked and exists(select 1 from naxa_control_private.ly_v2_enrollment r where r.account_id=new.account_id and r.state<>'complete') then
  raise exception 'LOYABLE_V2_DEVICE_GATE' using errcode='42501';
 end if;
 return new;
end $$;
create trigger ly_v2_native_device_guard before insert or update on public.ly_auth_devices for each row execute function naxa_control_private.ly_v2_native_device_guard();
-- Verify authoritative Auth marker and session removal, not a client-provided boolean.
-- An ambiguous operation remains closed; review is not automatically retried.
create function naxa_control_private.ly_v2_finish(p_operation uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.ly_v2_enrollment%rowtype;a public.ly_auth_accounts%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended('loyable-public-login-v2',0));
 select * into r from naxa_control_private.ly_v2_enrollment where operation=p_operation for update;
 if not found or r.state<>'rotating' or r.next_identifier is null then return false;end if;
 select * into a from public.ly_auth_accounts where id=r.account_id for update;
 if not found or not a.active or a.role_code<>'owner' or not a.password_change_required or a.reset_pending or not exists(select 1 from public.ly_auth_orgs o where o.id=a.org_id and o.active) then return false;end if;
 if not exists(select 1 from auth.users u where u.id=a.auth_user_id and lower(u.email)=lower(a.auth_alias) and u.raw_app_meta_data->>'loyable_v2_operation'=p_operation::text) or exists(select 1 from auth.sessions s where s.user_id=a.auth_user_id) then return false;end if;
 if r.next_identifier<>r.identifier then
  update naxa_control_private.ly_v2_alias set state='retired' where identifier=r.identifier and account_id=r.account_id and state='current';
  if not found then raise exception 'LOYABLE_V2_ALIAS_DRIFT';end if;
  update naxa_control_private.ly_v2_alias set state='current' where identifier=r.next_identifier and account_id=r.account_id and state='reserved';
  if not found then raise exception 'LOYABLE_V2_RESERVATION_DRIFT';end if;
 end if;
 update public.ly_auth_devices set revoked=true,remember_device=false where account_id=a.id;
 update naxa_control_private.ly_v2_enrollment set state='complete',identifier=r.next_identifier where account_id=r.account_id;
 update public.ly_auth_accounts set password_change_required=false where id=a.id;
 return true;
end $$;
-- Resolve only a completed alias, with active native identity. Historical identifiers of
-- enrolled accounts must be denied by the gateway even after completion.
create function naxa_control_private.ly_v2_resolve(p_identifier text) returns uuid
language sql stable security definer set search_path=pg_catalog as $$
 select a.id from naxa_control_private.ly_v2_alias x join naxa_control_private.ly_v2_enrollment r on r.account_id=x.account_id
 join public.ly_auth_accounts a on a.id=r.account_id join public.ly_auth_orgs o on o.id=a.org_id
 where x.identifier=p_identifier and x.state='current' and r.state='complete' and r.identifier=x.identifier
 and a.active and o.active and not a.password_change_required and not a.reset_pending
$$;
revoke all on function naxa_control_private.ly_v2_rotation_context(uuid,uuid),naxa_control_private.ly_v2_review(uuid),naxa_control_private.ly_v2_native_account_guard(),naxa_control_private.ly_v2_native_device_guard(),naxa_control_private.ly_v2_finish(uuid),naxa_control_private.ly_v2_resolve(text) from public,anon,authenticated,service_role;
commit;
