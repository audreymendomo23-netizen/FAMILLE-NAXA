-- First CONTROL administrator, dedicated identity only. Authorized DB operator.
-- Run only after official Auth Admin provisioning and verification of ownership.
-- psql -v operator_uuid=... -v operator_email=... -f this-file
\set ON_ERROR_STOP on
begin;
select set_config('naxa.bootstrap.uuid',:'operator_uuid',true);
select set_config('naxa.bootstrap.email',:'operator_email',true);
do $bootstrap$
declare u uuid:=current_setting('naxa.bootstrap.uuid')::uuid;
e text:=lower(trim(current_setting('naxa.bootstrap.email')));
begin
 if u='00000000-0000-0000-0000-000000000000' or e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'INVALID_BOOTSTRAP_INPUT';end if;
 lock table naxa_control_private.operators in share row exclusive mode;
 if exists(select 1 from naxa_control_private.operators where role_code='administrator') then raise exception 'FIRST_ADMIN_ONLY';end if;
 if not exists(select 1 from auth.users where id=u and lower(email)=e and email_confirmed_at is not null and raw_app_meta_data->>'app_code'='naxa-control') then raise exception 'DEDICATED_CONFIRMED_AUTH_USER_REQUIRED';end if;
 if exists(select 1 from famille_core.client_app_access where user_id=u) or exists(select 1 from famille_core.memberships where user_id=u) or exists(select 1 from naxa_control_private.operators where user_id=u) then raise exception 'EXISTING_IDENTITY_NOT_ALLOWED';end if;
 insert into naxa_control_private.operators(user_id,role_code) values(u,'administrator');
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(u,'administrator.bootstrap',u,'First dedicated administrator provisioned by authorized database operator');
end $bootstrap$;
commit;
