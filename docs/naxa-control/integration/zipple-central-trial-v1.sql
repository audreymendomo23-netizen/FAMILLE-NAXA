-- ZIPPLE central owner trial: once per verified organization, no payment intent.
create function naxa_control_private.grant_zipple_central_trial(p_request uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $trial$
declare r record;
begin
 select q.id,q.org_id,q.site_id,q.completed_at,m.auth_user_id into r
 from public.zp_owner_staging_requests q
 join public.zp_members m on m.id=q.member_id and m.org_id=q.org_id and m.active and not m.reset_pending and m.role_code='promoteur'
 join auth.users u on u.id=m.auth_user_id and u.deleted_at is null and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='zipple' and u.raw_app_meta_data->>'zipple_provision_request'=q.id::text and u.raw_app_meta_data->>'zipple_owner_rotation'=q.rotation_attempt::text
 join naxa_control_private.native_client_requests c on c.id=q.id and c.app_code='zipple' and c.state='complete' and c.native_user=m.auth_user_id and c.native_organization=q.org_id
 join public.zp_sites s on s.id=q.site_id and s.org_id=q.org_id and s.active
 where q.id=p_request and q.completed_at is not null and q.completed_at<=clock_timestamp()
 and (select count(*) from public.zp_owner_legal_acceptances l where l.request_id=q.id)=2;
 if not found then return false;end if;
 perform 1 from public.zp_organizations where id=r.org_id and active for update;
 if not found then return false;end if;
 if exists(select 1 from public.zp_subscription_periods where org_id=r.org_id or source_ref='central-trial:'||p_request::text) or exists(select 1 from public.zp_subscription_intents where org_id=r.org_id) then return false;end if;
 if (select count(*) from public.zp_members where org_id=r.org_id and active and role_code='promoteur')<>1 then return false;end if;
 insert into public.zp_subscription_periods(org_id,plan,cadence,starts_at,ends_at,source_ref) values(r.org_id,'ACCESS','monthly',r.completed_at,r.completed_at+interval '72 hours','central-trial:'||r.id::text);
 return true;
end $trial$;
revoke all on function naxa_control_private.grant_zipple_central_trial(uuid) from public,anon,authenticated,service_role;
create function naxa_control_private.zipple_central_trial_after_activation() returns trigger
language plpgsql security definer set search_path=pg_catalog as $trigger$
begin
 if old.completed_at is null and new.completed_at is not null then
  perform naxa_control_private.grant_zipple_central_trial(new.id);
 end if;
 return new;
end $trigger$;
revoke all on function naxa_control_private.zipple_central_trial_after_activation() from public,anon,authenticated,service_role;
create trigger zipple_central_trial_after_activation after update of completed_at on public.zp_owner_staging_requests for each row execute function naxa_control_private.zipple_central_trial_after_activation();
select naxa_control_private.grant_zipple_central_trial(id) from public.zp_owner_staging_requests where completed_at is not null order by completed_at;
