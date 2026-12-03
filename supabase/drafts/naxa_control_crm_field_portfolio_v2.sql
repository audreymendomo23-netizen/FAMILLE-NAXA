-- Candidate B3-B/C only. No product writes, no production migration.
begin;
create table naxa_control_private.crm_photo_staging(
 activity_id uuid primary key references naxa_control_private.crm_field_proofs(activity_id),
 mime text not null check(mime in ('image/jpeg','image/png')),
 content bytea not null check(octet_length(content) between 16 and 2097152),
 created_at timestamptz not null default now()
);
alter table naxa_control_private.crm_photo_staging enable row level security;
revoke all on naxa_control_private.crm_photo_staging from public,anon,authenticated,service_role;
create function naxa_control_private.crm_photo_upload(p_activity uuid,p_mime text,p_base64 text,p_lat numeric,p_lon numeric) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare a naxa_control_private.crm_activities%rowtype; r naxa_control_private.crm_reports%rowtype; b bytea; h text; prior text;
begin
 if naxa_control_private.operator_role() is distinct from 'commercial' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_mime is null or p_mime not in ('image/jpeg','image/png') or p_base64 is null or length(p_base64)>2796204 or p_base64 !~ '^[A-Za-z0-9+/]+={0,2}$' or (p_lat is null)<>(p_lon is null) or (p_lat is not null and (p_lat not between -90 and 90 or p_lon not between -180 and 180)) then raise exception 'CONTROL_INVALID_PHOTO' using errcode='22023';end if;
 select * into a from naxa_control_private.crm_activities where id=p_activity;
 if not found then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 -- Same report lock as submission: a proof may not be inserted after finalization.
 select * into r from naxa_control_private.crm_reports where id=a.report_id for update;
 if not found or r.author_id<>auth.uid() or not naxa_control_private.territory_allowed(a.app_id,a.region_code,a.territory) or a.kind not in ('activation','visite','vente') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select * into a from naxa_control_private.crm_activities where id=p_activity for update;
 if r.status<>'draft' then raise exception 'CONTROL_REPORT_SUBMITTED' using errcode='40001';end if;
 if a.latitude is null and p_lat is null then raise exception 'CONTROL_GPS_REQUIRED' using errcode='22023';end if;
 if a.latitude is not null and p_lat is not null and (a.latitude<>round(p_lat,6) or a.longitude<>round(p_lon,6)) then raise exception 'CONTROL_GPS_IMMUTABLE' using errcode='40001';end if;
 b:=decode(p_base64,'base64');
 if octet_length(b) not between 16 and 2097152 or (p_mime='image/png' and substring(b from 1 for 8)<>decode('89504e470d0a1a0a','hex')) or (p_mime='image/jpeg' and (substring(b from 1 for 3)<>decode('ffd8ff','hex') or substring(b from octet_length(b)-1 for 2)<>decode('ffd9','hex'))) then raise exception 'CONTROL_INVALID_PHOTO' using errcode='22023';end if;
 h:=encode(sha256(b),'hex');
 select sha256 into prior from naxa_control_private.crm_field_proofs where activity_id=a.id;
 if found then
  if prior=h and exists(select 1 from naxa_control_private.crm_photo_staging s where s.activity_id=a.id and s.mime=p_mime) then return true;end if;
  raise exception 'CONTROL_PROOF_IMMUTABLE' using errcode='40001';
 end if;
 if (select count(*) from naxa_control_private.crm_activities x join naxa_control_private.crm_photo_staging s on s.activity_id=x.id where x.report_id=r.id)>=30 then raise exception 'CONTROL_PHOTO_LIMIT' using errcode='22023';end if;
 if a.latitude is null then update naxa_control_private.crm_activities set latitude=p_lat,longitude=p_lon where id=a.id;end if;
 insert into naxa_control_private.crm_field_proofs(activity_id,object_key,sha256) values(a.id,'crm-staging/'||a.id::text,h);
 insert into naxa_control_private.crm_photo_staging(activity_id,mime,content) values(a.id,p_mime,b);
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'crm.photo.upload',a.id,'Field proof registered');
 return true;
end $$;
create function naxa_control_private.crm_photo_read(p_activity uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare s naxa_control_private.crm_photo_staging%rowtype; h text;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select i.* into s from naxa_control_private.crm_photo_staging i join naxa_control_private.crm_activities a on a.id=i.activity_id join naxa_control_private.crm_reports r on r.id=a.report_id where i.activity_id=p_activity and r.status='submitted';
 if not found then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select sha256 into h from naxa_control_private.crm_field_proofs where activity_id=p_activity;
 if h is distinct from encode(sha256(s.content),'hex') then raise exception 'CONTROL_PROOF_INTEGRITY' using errcode='42501';end if;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'crm.photo.read',p_activity,'Submitted field proof opened');
 return jsonb_build_object('mime',s.mime,'base64',replace(encode(s.content,'base64'),chr(10),''),'sha256',h);
end $$;
-- Projection filled only by future verified product adapters; never by staff declarations.
create table naxa_control_private.crm_portfolio_projection(
 app_id uuid not null references famille_core.applications(id),
 canonical_account_id text not null check(length(canonical_account_id) between 1 and 160),
 owner_id uuid not null references naxa_control_private.operators(user_id),
 region_code text not null check(region_code in ('AD','CE','ES','EN','LT','NO','NW','OU','SU','SW')),
 territory text not null check(length(territory) between 1 and 100),
 customer_name text not null check(length(customer_name) between 2 and 160),
 phone text check(phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
 trial_started_at timestamptz,
 first_paid_activation_at timestamptz,
 paid_until timestamptz,
 held boolean not null default false,
 source_as_of timestamptz not null,
 primary key(app_id,canonical_account_id),
 check(paid_until is null or first_paid_activation_at is not null),
 check(first_paid_activation_at is null or first_paid_activation_at<=source_as_of),
 check(trial_started_at is null or trial_started_at<=source_as_of)
);
alter table naxa_control_private.crm_portfolio_projection enable row level security;
revoke all on naxa_control_private.crm_portfolio_projection from public,anon,authenticated,service_role;
create index crm_portfolio_owner_idx on naxa_control_private.crm_portfolio_projection(owner_id,app_id);
-- Months measured in business timezone; never infer dormancy from a login.
-- 24h stale threshold is a candidate operational parameter, not a contractual tariff rule.
create function naxa_control_private.crm_lifecycle(p_trial timestamptz,p_first timestamptz,p_until timestamptz,p_held boolean,p_source timestamptz,p_now timestamptz) returns text
language sql stable set search_path=pg_catalog as $$
 select case
 when p_held then 'held'
 when p_source is null or p_source>p_now or p_source<p_now-interval '24 hours' then 'unknown'
 when p_first is null then case when p_trial is null then 'awaiting_access' when p_trial>p_now then 'unknown' when p_now<p_trial+interval '72 hours' then 'trial' else 'first_payment_due' end
 when p_first>p_now or p_until is null or p_until<p_first then 'unknown'
 when p_now<p_until then 'active'
 when p_now>=((p_until at time zone 'Africa/Douala')+interval '5 months') at time zone 'Africa/Douala' then 'inactive'
 when p_now>=((p_until at time zone 'Africa/Douala')+interval '3 months') at time zone 'Africa/Douala' then 'dormant'
 else 'expired' end
$$;
revoke all on function naxa_control_private.crm_lifecycle(timestamptz,timestamptz,timestamptz,boolean,timestamptz,timestamptz) from public,anon,authenticated,service_role;
create function naxa_control_private.crm_portfolio() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or r not in ('administrator','commercial') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.customer_name,x.canonical_account_id) from (
 select p.app_id,p.canonical_account_id,a.display_name as product,p.customer_name,p.phone,p.region_code,p.territory,p.trial_started_at,p.first_paid_activation_at,p.paid_until,p.source_as_of,
 naxa_control_private.crm_lifecycle(p.trial_started_at,p.first_paid_activation_at,p.paid_until,p.held,p.source_as_of,now()) as lifecycle
 from naxa_control_private.crm_portfolio_projection p join famille_core.applications a on a.id=p.app_id and a.status='active'
 where r='administrator' or (p.owner_id=auth.uid() and naxa_control_private.territory_allowed(p.app_id,p.region_code,p.territory))
 order by p.customer_name,p.canonical_account_id limit 200)x),'[]'::jsonb);
end $$;
create function public.naxa_control_crm_photo_upload(p_activity uuid,p_mime text,p_base64 text,p_lat numeric,p_lon numeric) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.crm_photo_upload(p_activity,p_mime,p_base64,p_lat,p_lon)$$;
create function public.naxa_control_crm_photo_read(p_activity uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.crm_photo_read(p_activity)$$;
create function public.naxa_control_crm_portfolio() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.crm_portfolio()$$;
revoke all on function naxa_control_private.crm_photo_upload(uuid,text,text,numeric,numeric),naxa_control_private.crm_photo_read(uuid),naxa_control_private.crm_portfolio(),public.naxa_control_crm_photo_upload(uuid,text,text,numeric,numeric),public.naxa_control_crm_photo_read(uuid),public.naxa_control_crm_portfolio() from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.crm_photo_upload(uuid,text,text,numeric,numeric),naxa_control_private.crm_photo_read(uuid),naxa_control_private.crm_portfolio(),public.naxa_control_crm_photo_upload(uuid,text,text,numeric,numeric),public.naxa_control_crm_photo_read(uuid),public.naxa_control_crm_portfolio() to authenticated;
commit;
