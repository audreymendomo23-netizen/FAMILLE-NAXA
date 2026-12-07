-- Candidate, no active destination or native projection mutations.
begin;
create table naxa_control_private.collection_naxa_binding (
 singleton boolean primary key default true check(singleton),
 receiver_id uuid not null references famille_core.organizations(id) on delete restrict
);
alter table naxa_control_private.collection_naxa_binding enable row level security;
alter table naxa_control_private.collection_naxa_binding force row level security;
revoke all on naxa_control_private.collection_naxa_binding from public,anon,authenticated,service_role;
create table naxa_control_private.collection_proposal_requests (
 actor_id uuid not null, request_id uuid not null,
 version_id uuid not null references naxa_control_private.collection_receiver_versions(id),
 primary key(actor_id,request_id)
);
alter table naxa_control_private.collection_proposal_requests enable row level security;
alter table naxa_control_private.collection_proposal_requests force row level security;
revoke all on naxa_control_private.collection_proposal_requests from public,anon,authenticated,service_role;
create function naxa_control_private.collection_admin_receiver() returns uuid
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r uuid;
begin
 if auth.uid() is null or naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'COLLECTION_ACCESS_DENIED' using errcode='42501'; end if;
 select receiver_id into r from naxa_control_private.collection_naxa_binding where singleton;
 if r is null then raise exception 'COLLECTION_NOT_CONFIGURED' using errcode='55000'; end if;
 return r;
end $$;
create function naxa_control_private.collection_admin_list() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r uuid:=naxa_control_private.collection_admin_receiver();
begin
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.provider,x.version desc) from (
 select v.id,v.provider,v.version,v.mode,v.beneficiary,v.phone,v.merchant_code,v.created_at,
 case when a.version_id=v.id then 'active' when e.action in ('disabled','rejected') then e.action when e.action in ('verified','activated') then 'verified_inactive' else 'pending_verification' end as state
 from naxa_control_private.collection_receiver_versions v
 left join naxa_control_private.collection_receiver_active a on a.version_id=v.id
 left join lateral(select action from naxa_control_private.collection_receiver_events where version_id=v.id order by id desc limit 1)e on true
 where v.purpose='subscription' and v.receiver_id=r order by v.created_at desc limit 100)x),'[]'::jsonb);
end $$;
create function naxa_control_private.collection_admin_propose(p_request uuid,p_provider text,p_mode text,p_beneficiary text,p_phone text,p_merchant_code text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare r uuid:=naxa_control_private.collection_admin_receiver(); v uuid; n integer; oldrow naxa_control_private.collection_receiver_versions%rowtype;
begin
 if p_request is null or p_provider is null or p_provider not in ('orange_money','mtn_momo') or p_mode is null or p_mode not in ('merchant','wallet') or length(coalesce(btrim(p_beneficiary),'')) not between 1 and 150 or p_phone is null or p_phone !~ '^6[0-9]{8}$' or (p_mode='merchant' and (p_merchant_code is null or p_merchant_code !~ '^[0-9]{6}$')) or (p_mode='wallet' and p_merchant_code is not null) then raise exception 'COLLECTION_INVALID_INPUT' using errcode='22023'; end if;
 -- Serialize all proposals for this protected NAXA identity, including request retries.
 perform pg_advisory_xact_lock(hashtextextended('naxa-collection:'||r::text,0));
 select version_id into v from naxa_control_private.collection_proposal_requests where actor_id=auth.uid() and request_id=p_request;
 if v is not null then
 select * into strict oldrow from naxa_control_private.collection_receiver_versions where id=v;
 if oldrow.purpose is distinct from 'subscription' or oldrow.receiver_id is distinct from r or oldrow.provider is distinct from p_provider or oldrow.mode is distinct from p_mode or oldrow.beneficiary is distinct from btrim(p_beneficiary) or oldrow.phone is distinct from p_phone or oldrow.merchant_code is distinct from p_merchant_code then raise exception 'COLLECTION_REQUEST_CONFLICT' using errcode='22023'; end if;
 return v;
 end if;
 select coalesce(max(version),0)+1 into n from naxa_control_private.collection_receiver_versions where purpose='subscription' and receiver_id=r and provider=p_provider;
 insert into naxa_control_private.collection_receiver_versions(purpose,receiver_id,provider,version,mode,beneficiary,phone,merchant_code,created_by) values('subscription',r,p_provider,n,p_mode,btrim(p_beneficiary),p_phone,p_merchant_code,auth.uid()) returning id into v;
 insert into naxa_control_private.collection_proposal_requests values(auth.uid(),p_request,v);
 return v;
end $$;
create function public.naxa_control_collection_admin_list() returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_list()$$;
create function public.naxa_control_collection_admin_propose(uuid,text,text,text,text,text) returns uuid language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_propose($1,$2,$3,$4,$5,$6)$$;
-- Named arguments for PostgREST.
alter function public.naxa_control_collection_admin_propose(uuid,text,text,text,text,text) rename to naxa_control_collection_admin_propose_internal;
create function public.naxa_control_collection_admin_propose(p_request uuid,p_provider text,p_mode text,p_beneficiary text,p_phone text,p_merchant_code text) returns uuid language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_propose(p_request,p_provider,p_mode,p_beneficiary,p_phone,p_merchant_code)$$;
drop function public.naxa_control_collection_admin_propose_internal(uuid,text,text,text,text,text);
revoke all on function naxa_control_private.collection_admin_receiver(),naxa_control_private.collection_admin_list(),naxa_control_private.collection_admin_propose(uuid,text,text,text,text,text),public.naxa_control_collection_admin_list(),public.naxa_control_collection_admin_propose(uuid,text,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.collection_admin_list(),naxa_control_private.collection_admin_propose(uuid,text,text,text,text,text),public.naxa_control_collection_admin_list(),public.naxa_control_collection_admin_propose(uuid,text,text,text,text,text) to authenticated;
commit;
