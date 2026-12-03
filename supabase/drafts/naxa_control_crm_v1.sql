-- B3 candidate: daily field reporting. No payment, account or entitlement mutations.
begin;
create table naxa_control_private.crm_reports(
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references naxa_control_private.operators(user_id),
 business_date date not null,
 status text not null default 'draft' check(status in ('draft','submitted')),
 submitted_at timestamptz,
 created_at timestamptz not null default now(),
 unique(author_id,business_date),
 check((status='submitted')=(submitted_at is not null))
);
create table naxa_control_private.crm_activities(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 report_id uuid not null references naxa_control_private.crm_reports(id),
 app_id uuid not null references famille_core.applications(id),
 region_code text not null check(region_code in ('AD','CE','ES','EN','LT','NO','NW','OU','SU','SW')),
 territory text not null check(length(territory) between 1 and 100),
 kind text not null check(kind in ('prospection','recrutement','activation','visite','vente')),
 customer_name text not null check(length(customer_name) between 2 and 160),
 contact_name text not null check(length(contact_name) between 2 and 160),
 contact_function text not null check(length(contact_function) between 1 and 100),
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),
 location_text text check(length(location_text) between 1 and 300),
 note text not null check(length(note) between 1 and 1000),
 followup_at timestamptz,
 lead_id uuid references naxa_control_private.crm_activities(id),
 kyc_case_id uuid references naxa_control_private.kyc_cases(id),
 latitude numeric(9,6) check(latitude between -90 and 90),
 longitude numeric(9,6) check(longitude between -180 and 180),
 created_at timestamptz not null default now(),
 check((latitude is null)=(longitude is null)),
 check(kind not in ('prospection','recrutement') or location_text is not null),
 check(kind<>'recrutement' or lead_id is null)
);
-- Dedicated reporting proof purpose; never reuse identity KYC scans.
-- No writer granted until a separate camera/storage adapter is qualified.
create table naxa_control_private.crm_field_proofs(
 activity_id uuid primary key references naxa_control_private.crm_activities(id),
 object_key text not null unique,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 registered_at timestamptz not null default now()
);
alter table naxa_control_private.crm_reports enable row level security;
alter table naxa_control_private.crm_activities enable row level security;
alter table naxa_control_private.crm_field_proofs enable row level security;
revoke all on naxa_control_private.crm_reports,naxa_control_private.crm_activities,naxa_control_private.crm_field_proofs from public,anon,authenticated,service_role;
create index crm_activity_report_idx on naxa_control_private.crm_activities(report_id);
create index crm_activity_lead_idx on naxa_control_private.crm_activities(lead_id);
create function naxa_control_private.crm_add(p_request uuid,p_app uuid,p_region text,p_territory text,p_kind text,p_name text,p_contact text,p_function text,p_phone text,p_location text,p_note text,p_followup timestamptz,p_lead uuid,p_kyc uuid,p_lat numeric,p_lon numeric) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare rid uuid; v uuid; d date:=(now() at time zone 'Africa/Douala')::date; old naxa_control_private.crm_activities%rowtype; owner uuid; state text;
begin
 if naxa_control_private.operator_role() is distinct from 'commercial' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_request is null or p_kind is null or p_kind not in ('prospection','recrutement','activation','visite','vente') or p_region is null or p_region not in ('AD','CE','ES','EN','LT','NO','NW','OU','SU','SW') or p_territory is null or length(btrim(p_territory)) not between 1 and 100 or p_name is null or length(btrim(p_name)) not between 2 and 160 or p_contact is null or length(btrim(p_contact)) not between 2 and 160 or p_function is null or length(btrim(p_function)) not between 1 and 100 or p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' or p_note is null or length(btrim(p_note)) not between 1 and 1000 or (p_location is not null and length(btrim(p_location))>300) or (p_kind in ('prospection','recrutement') and nullif(btrim(p_location),'') is null) or (p_lat is null)<>(p_lon is null) or (p_lat is not null and (p_lat not between -90 and 90 or p_lon not between -180 and 180)) or (p_kind='recrutement' and p_lead is not null) then raise exception 'CONTROL_INVALID_ACTIVITY' using errcode='22023';end if;
 if not naxa_control_private.territory_allowed(p_app,p_region,btrim(p_territory)) then raise exception 'CONTROL_SCOPE_DENIED' using errcode='42501';end if;
 -- Serialize idempotency token so concurrent retries cannot change payload.
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,31942));
 select * into old from naxa_control_private.crm_activities where request_id=p_request;
 if found then
  select author_id into owner from naxa_control_private.crm_reports where id=old.report_id;
  if owner<>auth.uid() or row(old.app_id,old.region_code,old.territory,old.kind,old.customer_name,old.contact_name,old.contact_function,old.phone,old.location_text,old.note,old.followup_at,old.lead_id,old.kyc_case_id,old.latitude,old.longitude) is distinct from row(p_app,p_region,btrim(p_territory),p_kind,btrim(p_name),btrim(p_contact),btrim(p_function),p_phone,nullif(btrim(p_location),''),btrim(p_note),p_followup,p_lead,p_kyc,round(p_lat,6),round(p_lon,6)) then raise exception 'CONTROL_REQUEST_CONFLICT' using errcode='40001';end if;
  return old.id;
 end if;
 if p_lead is not null and not exists(select 1 from naxa_control_private.crm_activities l join naxa_control_private.crm_reports r on r.id=l.report_id where l.id=p_lead and l.kind='recrutement' and r.author_id=auth.uid() and l.app_id=p_app and l.region_code=p_region and l.territory=btrim(p_territory)) then raise exception 'CONTROL_LEAD_DENIED' using errcode='42501';end if;
 if p_kyc is not null and not exists(select 1 from naxa_control_private.kyc_cases c where c.id=p_kyc and c.owner_id=auth.uid() and c.app_id=p_app and c.region_code=p_region and c.territory=btrim(p_territory) and c.origin='commercial') then raise exception 'CONTROL_KYC_LINK_DENIED' using errcode='42501';end if;
 insert into naxa_control_private.crm_reports(author_id,business_date) values(auth.uid(),d) on conflict(author_id,business_date) do nothing;
 select id,status into rid,state from naxa_control_private.crm_reports where author_id=auth.uid() and business_date=d for update;
 if state<>'draft' then raise exception 'CONTROL_REPORT_SUBMITTED' using errcode='40001';end if;
 if (select count(*) from naxa_control_private.crm_activities where report_id=rid)>=100 then raise exception 'CONTROL_REPORT_LIMIT' using errcode='22023';end if;
 insert into naxa_control_private.crm_activities(request_id,report_id,app_id,region_code,territory,kind,customer_name,contact_name,contact_function,phone,location_text,note,followup_at,lead_id,kyc_case_id,latitude,longitude)
 values(p_request,rid,p_app,p_region,btrim(p_territory),p_kind,btrim(p_name),btrim(p_contact),btrim(p_function),p_phone,nullif(btrim(p_location),''),btrim(p_note),p_followup,p_lead,p_kyc,p_lat,p_lon) returning id into v;
 return v;
end $$;
create function naxa_control_private.crm_submit(p_report uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.crm_reports%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'commercial' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select * into r from naxa_control_private.crm_reports where id=p_report and author_id=auth.uid() for update;
 if not found then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if r.status='submitted' then return true;end if;
 if not exists(select 1 from naxa_control_private.crm_activities where report_id=r.id) or exists(select 1 from naxa_control_private.crm_activities a where a.report_id=r.id and (not naxa_control_private.territory_allowed(a.app_id,a.region_code,a.territory) or (a.kind in ('activation','visite','vente') and (a.latitude is null or not exists(select 1 from naxa_control_private.crm_field_proofs f where f.activity_id=a.id))))) then raise exception 'CONTROL_REPORT_INCOMPLETE' using errcode='42501';end if;
 update naxa_control_private.crm_reports set status='submitted',submitted_at=now() where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'crm.report.submit',r.id,'Daily field report submitted');
 return true;
end $$;
create function naxa_control_private.crm_list() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare role_name text:=naxa_control_private.operator_role();
begin
 if role_name is null or role_name not in ('administrator','commercial') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.business_date desc,x.created_at desc) from (
 select a.id,a.report_id,r.business_date,r.status as report_status,r.author_id,a.app_id,p.display_name as product,a.region_code,a.territory,a.kind,a.customer_name,a.contact_name,a.contact_function,a.phone,a.location_text,a.note,a.followup_at,a.lead_id,a.kyc_case_id,k.status as kyc_status,a.created_at,
 (a.kind in ('activation','visite','vente') and (a.latitude is null or not exists(select 1 from naxa_control_private.crm_field_proofs f where f.activity_id=a.id))) as proof_missing
 from naxa_control_private.crm_activities a join naxa_control_private.crm_reports r on r.id=a.report_id join famille_core.applications p on p.id=a.app_id left join naxa_control_private.kyc_cases k on k.id=a.kyc_case_id
 where (role_name='administrator' or (r.author_id=auth.uid() and naxa_control_private.territory_allowed(a.app_id,a.region_code,a.territory)))
 order by r.business_date desc,a.created_at desc,a.id limit 200)x),'[]'::jsonb);
end $$;
create function public.naxa_control_crm_add(p_request uuid,p_app uuid,p_region text,p_territory text,p_kind text,p_name text,p_contact text,p_function text,p_phone text,p_location text,p_note text,p_followup timestamptz,p_lead uuid,p_kyc uuid,p_lat numeric,p_lon numeric) returns uuid language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.crm_add(p_request,p_app,p_region,p_territory,p_kind,p_name,p_contact,p_function,p_phone,p_location,p_note,p_followup,p_lead,p_kyc,p_lat,p_lon)$$;
create function public.naxa_control_crm_submit(p_report uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.crm_submit(p_report)$$;
create function public.naxa_control_crm_list() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.crm_list()$$;
revoke all on function naxa_control_private.crm_add(uuid,uuid,text,text,text,text,text,text,text,text,text,timestamptz,uuid,uuid,numeric,numeric),naxa_control_private.crm_submit(uuid),naxa_control_private.crm_list(),public.naxa_control_crm_add(uuid,uuid,text,text,text,text,text,text,text,text,text,timestamptz,uuid,uuid,numeric,numeric),public.naxa_control_crm_submit(uuid),public.naxa_control_crm_list() from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.crm_add(uuid,uuid,text,text,text,text,text,text,text,text,text,timestamptz,uuid,uuid,numeric,numeric),naxa_control_private.crm_submit(uuid),naxa_control_private.crm_list(),public.naxa_control_crm_add(uuid,uuid,text,text,text,text,text,text,text,text,text,timestamptz,uuid,uuid,numeric,numeric),public.naxa_control_crm_submit(uuid),public.naxa_control_crm_list() to authenticated;
commit;
