-- Candidate B2, disposable qualification only. No policy is approved by this draft.
begin;
create table naxa_control_private.kyc_policies(
 id uuid primary key default gen_random_uuid(),
 app_id uuid not null references famille_core.applications(id),
 category text not null check(category ~ '^[a-z0-9_]{1,64}$'),
 version integer not null check(version>0),
 label text not null check(length(label) between 1 and 120),
 required_docs text[] not null check(cardinality(required_docs) between 1 and 30 and array_position(required_docs,null) is null),
 approved_at timestamptz,
 retired_at timestamptz,
 unique(app_id,category,version),unique(id,app_id)
);
create unique index kyc_one_current_policy on naxa_control_private.kyc_policies(app_id,category) where approved_at is not null and retired_at is null;
create table naxa_control_private.kyc_cases(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 app_id uuid not null references famille_core.applications(id),
 policy_id uuid not null,
 owner_id uuid not null references naxa_control_private.operators(user_id),
 origin text not null check(origin in ('commercial','support_agence','administration_directe')),
 region_code text not null check(region_code in ('AD','CE','ES','EN','LT','NO','NW','OU','SU','SW')),
 territory text not null check(length(territory) between 1 and 100),
 customer_name text not null check(length(customer_name) between 2 and 160),
 contact_phone text not null check(contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
 status text not null default 'draft' check(status in ('draft','submitted','review','complement','rejected','validated')),
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(policy_id,app_id) references naxa_control_private.kyc_policies(id,app_id)
);
-- Only a future qualified private storage adapter may register actual evidence.
-- No authenticated INSERT, no client supplied attestation or arbitrary URL.
create table naxa_control_private.kyc_evidence(
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null references naxa_control_private.kyc_cases(id),
 doc_code text not null check(doc_code ~ '^[a-z0-9_]{1,64}$'),
 revision integer not null check(revision>0),
 object_key text not null unique,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 checked_at timestamptz,
 checked_by uuid references naxa_control_private.operators(user_id),
 check((checked_at is null)=(checked_by is null)),
 unique(case_id,doc_code,revision)
);
create table naxa_control_private.kyc_history(
 id bigint generated always as identity primary key,
 case_id uuid not null references naxa_control_private.kyc_cases(id),
 actor uuid not null references naxa_control_private.operators(user_id),
 from_status text,
 to_status text not null,
 reason text not null,
 created_at timestamptz not null default now()
);
alter table naxa_control_private.kyc_policies enable row level security;
alter table naxa_control_private.kyc_cases enable row level security;
alter table naxa_control_private.kyc_evidence enable row level security;
alter table naxa_control_private.kyc_history enable row level security;
revoke all on naxa_control_private.kyc_policies,naxa_control_private.kyc_cases,naxa_control_private.kyc_evidence,naxa_control_private.kyc_history from public,anon,authenticated,service_role;
create function naxa_control_private.kyc_scope(p_app uuid,p_region text,p_territory text) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(naxa_control_private.operator_role()='administrator' or
 (naxa_control_private.operator_role() in ('commercial','support') and exists(
 select 1 from naxa_control_private.operator_app_scopes s
 join naxa_control_private.operator_territories t on t.user_id=s.user_id
 where s.user_id=auth.uid() and s.app_id=p_app and s.revoked_at is null
 and (t.region_code='ALL' or t.region_code=p_region)
 and (t.territory is null or t.territory=p_territory))),false)
 and exists(select 1 from famille_core.applications a where a.id=p_app and a.status='active')
$$;
create function naxa_control_private.kyc_catalog() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or r not in ('administrator','commercial','support') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.product,x.category) from (
 select p.id,p.app_id,a.display_name as product,p.category,p.version,p.label,p.required_docs
 from naxa_control_private.kyc_policies p join famille_core.applications a on a.id=p.app_id and a.status='active'
 where p.approved_at<=now() and p.retired_at is null and
 (r='administrator' or exists(select 1 from naxa_control_private.operator_app_scopes s join naxa_control_private.operator_territories t on t.user_id=s.user_id where s.user_id=auth.uid() and s.app_id=p.app_id and s.revoked_at is null))
 )x),'[]'::jsonb);
end $$;
create function naxa_control_private.kyc_create(p_request uuid,p_policy uuid,p_name text,p_phone text,p_region text,p_territory text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); p naxa_control_private.kyc_policies%rowtype; c naxa_control_private.kyc_cases%rowtype; v uuid;
begin
 if r is null or r not in ('administrator','commercial','support') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_request is null or p_name is null or length(btrim(p_name)) not between 2 and 160 or p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' or p_region is null or p_region not in ('AD','CE','ES','EN','LT','NO','NW','OU','SU','SW') or p_territory is null or length(btrim(p_territory)) not between 1 and 100 then raise exception 'CONTROL_INVALID_KYC' using errcode='22023';end if;
 select * into p from naxa_control_private.kyc_policies where id=p_policy and approved_at<=now() and retired_at is null;
 if not found or not naxa_control_private.kyc_scope(p.app_id,p_region,btrim(p_territory)) then raise exception 'CONTROL_POLICY_OR_SCOPE_DENIED' using errcode='42501';end if;
 insert into naxa_control_private.kyc_cases(request_id,app_id,policy_id,owner_id,origin,region_code,territory,customer_name,contact_phone)
 values(p_request,p.app_id,p.id,auth.uid(),case r when 'administrator' then 'administration_directe' when 'support' then 'support_agence' else 'commercial' end,p_region,btrim(p_territory),btrim(p_name),p_phone)
 on conflict(request_id) do nothing returning id into v;
 if v is null then
 select * into c from naxa_control_private.kyc_cases where request_id=p_request;
 if not found or c.owner_id<>auth.uid() or c.policy_id<>p_policy or c.customer_name<>btrim(p_name) or c.contact_phone<>p_phone or c.region_code<>p_region or c.territory<>btrim(p_territory) then raise exception 'CONTROL_REQUEST_CONFLICT' using errcode='40001';end if;
 return c.id;
 end if;
 insert into naxa_control_private.kyc_history(case_id,actor,to_status,reason) values(v,auth.uid(),'draft','Case created');
 return v;
end $$;
create function naxa_control_private.kyc_list() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or r not in ('administrator','commercial','support') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc) from (
 select c.id,c.customer_name,c.contact_phone,c.origin,c.region_code,c.territory,c.status,c.revision,c.updated_at,p.label,p.version,a.display_name as product,
 p.required_docs,
 array(select d from unnest(p.required_docs)d where not exists(select 1 from naxa_control_private.kyc_evidence e where e.case_id=c.id and e.doc_code=d and e.revision=c.revision)) as missing_docs,
 array(select d from unnest(p.required_docs)d where not exists(select 1 from naxa_control_private.kyc_evidence e where e.case_id=c.id and e.doc_code=d and e.revision=c.revision and e.checked_at is not null)) as unchecked_docs
 from naxa_control_private.kyc_cases c join naxa_control_private.kyc_policies p on p.id=c.policy_id join famille_core.applications a on a.id=c.app_id
 where (r='administrator' or c.owner_id=auth.uid()) and naxa_control_private.kyc_scope(c.app_id,c.region_code,c.territory)
 order by c.updated_at desc,c.id limit 200)x),'[]'::jsonb);
end $$;
create function naxa_control_private.kyc_transition(p_case uuid,p_expected text,p_revision integer,p_next text,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); c naxa_control_private.kyc_cases%rowtype; p naxa_control_private.kyc_policies%rowtype;
begin
 if r is null or r not in ('administrator','commercial','support') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_next is null or p_expected is null or p_revision is null or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_DECISION' using errcode='22023';end if;
 select * into c from naxa_control_private.kyc_cases where id=p_case for update;
 if not found or not naxa_control_private.kyc_scope(c.app_id,c.region_code,c.territory) or (r<>'administrator' and c.owner_id<>auth.uid()) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if c.status<>p_expected or c.revision<>p_revision then raise exception 'CONTROL_STALE_CASE' using errcode='40001';end if;
 if not ((c.owner_id=auth.uid() and c.status in ('draft','complement') and p_next='submitted') or
 (r='administrator' and ((c.status='submitted' and p_next='review') or (c.status='review' and p_next in ('complement','rejected','validated'))))) then raise exception 'CONTROL_TRANSITION_DENIED' using errcode='42501';end if;
 select * into p from naxa_control_private.kyc_policies where id=c.policy_id;
 if p_next in ('submitted','validated') and (p.approved_at is null or p.approved_at>now() or p.retired_at is not null or exists(select 1 from unnest(p.required_docs)d where not exists(select 1 from naxa_control_private.kyc_evidence e where e.case_id=c.id and e.doc_code=d and e.revision=c.revision and (p_next<>'validated' or e.checked_at is not null)))) then raise exception 'CONTROL_KYC_EVIDENCE_REQUIRED' using errcode='42501';end if;
 update naxa_control_private.kyc_cases set status=p_next,revision=revision+case when p_next='complement' then 1 else 0 end,updated_at=now() where id=c.id;
 insert into naxa_control_private.kyc_history(case_id,actor,from_status,to_status,reason) values(c.id,auth.uid(),c.status,p_next,btrim(p_reason));
 return true;
end $$;
create function public.naxa_control_kyc_catalog() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.kyc_catalog()$$;
create function public.naxa_control_kyc_create(p_request uuid,p_policy uuid,p_name text,p_phone text,p_region text,p_territory text) returns uuid language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.kyc_create(p_request,p_policy,p_name,p_phone,p_region,p_territory)$$;
create function public.naxa_control_kyc_list() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.kyc_list()$$;
create function public.naxa_control_kyc_transition(p_case uuid,p_expected text,p_revision integer,p_next text,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.kyc_transition(p_case,p_expected,p_revision,p_next,p_reason)$$;
revoke all on function naxa_control_private.kyc_scope(uuid,text,text),naxa_control_private.kyc_catalog(),naxa_control_private.kyc_create(uuid,uuid,text,text,text,text),naxa_control_private.kyc_list(),naxa_control_private.kyc_transition(uuid,text,integer,text,text),public.naxa_control_kyc_catalog(),public.naxa_control_kyc_create(uuid,uuid,text,text,text,text),public.naxa_control_kyc_list(),public.naxa_control_kyc_transition(uuid,text,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.kyc_catalog(),naxa_control_private.kyc_create(uuid,uuid,text,text,text,text),naxa_control_private.kyc_list(),naxa_control_private.kyc_transition(uuid,text,integer,text,text),public.naxa_control_kyc_catalog(),public.naxa_control_kyc_create(uuid,uuid,text,text,text,text),public.naxa_control_kyc_list(),public.naxa_control_kyc_transition(uuid,text,integer,text,text) to authenticated;
commit;
