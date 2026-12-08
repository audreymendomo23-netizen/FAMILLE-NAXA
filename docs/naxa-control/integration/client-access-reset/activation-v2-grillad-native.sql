-- Isolated GRILLAD native rotation bridge; no public RPC or grants.
-- Reuse canonical first-use ledger and existing private alias registry.
begin;
create function naxa_control_private.gr_v2_rotation_context(p_operation uuid,p_user uuid,p_request uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('operation',v.operation,'user_id',v.user_id,'provision_id',v.provision_id,'identifier',v.next_identifier,'native_login',a.native_login,'auth_alias',u.email)
 from naxa_control_private.activation_v2 v
 join naxa_control_private.client_login_aliases a on a.app_code=v.app_code and a.user_id=v.user_id and a.provision_id=v.provision_id
 join auth.users u on u.id=v.user_id
 join lateral naxa_control_private.alias_native_identity('grillad',a.native_login) n on n.user_id=v.user_id and n.provision_id=v.provision_id
 where v.app_code='grillad' and v.state='rotating' and v.operation=p_operation and v.user_id=p_user and v.provision_id=p_request
 and grillad_private.first_use_context(v.user_id,v.provision_id)->>'state'='rotating'
 and grillad_private.first_use_context(v.user_id,v.provision_id)->>'attempt'=p_operation::text
 and u.raw_app_meta_data->'must_change_password'='true'::jsonb
 and not exists(select 1 from auth.sessions s where s.user_id=u.id)
$$;
create function naxa_control_private.gr_v2_finish_verified(p_operation uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare v naxa_control_private.activation_v2%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 select * into v from naxa_control_private.activation_v2 where app_code='grillad' and operation=p_operation for update;
 if not found or v.state<>'rotating' or exists(select 1 from auth.sessions s where s.user_id=v.user_id) then return false;end if;
 if not exists(select 1 from auth.users u where u.id=v.user_id and u.raw_app_meta_data->'must_change_password'='false'::jsonb and u.raw_app_meta_data->>'grillad_first_use_attempt'=p_operation::text) then return false;end if;
 if not grillad_private.first_use_finish(v.user_id,v.provision_id,p_operation) then return false;end if;
 if not naxa_control_private.activation_v2_finish(p_operation) then raise exception 'GR_V2_ALIAS_COMMIT_FAILED';end if;
 return true;
end $$;
revoke all on function naxa_control_private.gr_v2_rotation_context(uuid,uuid,uuid),naxa_control_private.gr_v2_finish_verified(uuid) from public,anon,authenticated,service_role;
commit;
