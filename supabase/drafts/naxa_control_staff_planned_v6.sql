-- Candidate only. Planned assignment is a reservation, not an access grant.
-- Existing dashboard and all business scope checks still require active product status.
begin;
create or replace function naxa_control_private.staff_request(p_name text,p_email text,p_role text,p_apps uuid[],p_region text,p_territory text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare v uuid; mail text:=lower(btrim(p_email));
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_name is null or length(btrim(p_name)) not between 2 and 160 or mail is null or length(mail)>254 or mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
 or p_role is null or p_role not in ('commercial','technical','brand_ambassador','finance','support')
 or p_apps is null or cardinality(p_apps) not between 1 and 20 or array_position(p_apps,null) is not null
 or (select count(distinct x) from unnest(p_apps)x)<>cardinality(p_apps)
 or (select count(*) from famille_core.applications a where a.id=any(p_apps) and a.status in ('active','planned'))<>cardinality(p_apps)
 or p_region is null or p_region not in ('ALL','AD','CE','ES','EN','LT','NO','NW','OU','SU','SW')
 or (p_territory is not null and (length(btrim(p_territory)) not between 1 and 100 or p_region='ALL'))
 then raise exception 'CONTROL_INVALID_STAFF_REQUEST' using errcode='22023';end if;
 insert into naxa_control_private.staff_requests(requested_by,display_name,email,role_code,app_ids,region_code,territory)
 values(auth.uid(),btrim(p_name),mail,p_role,p_apps,p_region,nullif(btrim(p_territory),'')) returning id into v;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'staff.request',v,'Administrative staff request');
 return v;
end $$;
-- Bind only a dedicated confirmed Auth identity prepared through authorized Auth Admin.
-- No user can self-assign app_metadata. Existing client identities are excluded.
-- Finance/support requests can be recorded but activation is held until scoped writes/reads are qualified.
create or replace function naxa_control_private.staff_bind(p_request uuid,p_user uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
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
end $$;

commit;
