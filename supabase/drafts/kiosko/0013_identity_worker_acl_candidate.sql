-- Isolated candidate roles. No LOGIN, no passwords, no role membership granted.
begin;
do $roles$ begin
 if not exists(select 1 from pg_roles where rolname='kiosko_identity_issuer') then create role kiosko_identity_issuer nologin noinherit;end if;
 if not exists(select 1 from pg_roles where rolname='kiosko_identity_activator') then create role kiosko_identity_activator nologin noinherit;end if;
 if exists(select 1 from pg_roles where rolname in ('kiosko_identity_issuer','kiosko_identity_activator') and (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls or rolcanlogin or rolinherit)) then raise exception 'IDENTITY_WORKER_ROLE_DRIFT';end if;
end $roles$;
grant usage on schema kiosko_private to kiosko_identity_issuer,kiosko_identity_activator;
grant execute on function kiosko_private.identity_register(uuid,uuid,uuid,uuid,uuid,text),kiosko_private.identity_issuer(uuid,uuid,uuid),kiosko_private.identity_prepare(uuid,uuid,uuid,text),kiosko_private.identity_issue(uuid,uuid,uuid,uuid,uuid,text,text) to kiosko_identity_issuer;
grant execute on function kiosko_private.identity_exchange(text,text,text),kiosko_private.identity_reserve(text,text),kiosko_private.identity_finish(uuid),kiosko_private.identity_review(uuid),kiosko_private.identity_rotation_context(uuid,uuid,uuid),kiosko_private.identity_login_context(text),kiosko_private.identity_take_source(text) to kiosko_identity_activator;
commit;
