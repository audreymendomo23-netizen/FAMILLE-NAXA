-- MANUAL, privileged, one-time bootstrap. NOT a migration and never invoked by CI.
-- Create a dedicated confirmed Auth user for LOYABLE via Supabase Auth Admin first;
-- use a fresh internal ly-<unique>@example.invalid alias and a private temporary password.
-- Verify that the designated operator controls the credential. Never paste a password here.
-- In the same transaction replace the three commented placeholders with operator-specific values.
begin;
-- select set_config('loyable.bootstrap_auth_uid','<UUID of freshly created Auth user>',true);
-- select set_config('loyable.bootstrap_login','<LY- followed by 4 to 12 uppercase alphanumerics>',true);
-- select set_config('loyable.bootstrap_display_name','<verified operator display name>',true);
do $bootstrap$
declare auth_id uuid; login text; label text; alias text; org_id uuid:=gen_random_uuid(); account_id uuid:=gen_random_uuid();
begin
 if coalesce(current_setting('loyable.bootstrap_auth_uid',true),'')='' then raise exception 'Explicit Auth user UUID required'; end if;
 auth_id:=current_setting('loyable.bootstrap_auth_uid',true)::uuid;
 login:=coalesce(current_setting('loyable.bootstrap_login',true),'');
 label:=trim(coalesce(current_setting('loyable.bootstrap_display_name',true),''));
 if login !~ '^LY-[A-Z0-9]{4,12}$' or length(label) not between 1 and 120 then raise exception 'Explicit validated operator identity required';end if;
 -- Prevent concurrent bootstrap or silently granting another existing account the support role.
 perform pg_advisory_xact_lock(hashtextextended('loyable:first-operator',0));
 if exists(select 1 from public.ly_auth_operators) or exists(select 1 from public.ly_auth_accounts where auth_user_id=auth_id or login_id=login) then raise exception 'Operator already initialized or identity already linked';end if;
 select email into alias from auth.users where id=auth_id and email_confirmed_at is not null and created_at>now()-interval '1 day' and last_sign_in_at is null;
 if alias is null or alias !~ '^ly-[a-z0-9-]+@example[.]invalid$' then raise exception 'Use a newly created dedicated confirmed LOYABLE Auth identity';end if;
 if (select count(*) from public.ly_auth_legal_documents where approved and version='2026-11-v1' and locale in ('fr','en','ff-CM','ar'))<>8 then raise exception 'Approved legal documents missing; do not bypass consent';end if;
 insert into public.ly_auth_orgs(id,name) values(org_id,'NAXA — Opérations LOYABLE');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents)
 values(account_id,auth_id,login,alias,org_id,label,'support',true,false,false,'{}');
 insert into public.ly_auth_operators(account_id,active) values(account_id,true);
 -- Actual operator must change password, accept each document, complete onboarding and enroll TOTP.
 insert into public.ly_auth_audit(actor_id,target_id,action) values(account_id,account_id,'operator.bootstrap');
end $bootstrap$;
commit;
