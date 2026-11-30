-- Issuer candidate: authoritative identity database ONLY. Never apply to collector.
-- Requires governance.sql. No ballot content or anonymous serial is stored here.
begin;
create table cotiz_b3_private.secret_cohorts(
 election_id uuid not null references cotiz_b3_private.elections(id),round int not null check(round in (1,2)),
 cohort text not null,key_id text not null,weight int not null check(weight>0),eligible_count int not null,
 privacy_minimum int not null check(privacy_minimum>=2),issue_from timestamptz not null,issue_until timestamptz not null,
 vote_from timestamptz not null,vote_until timestamptz not null,manifest_hash text not null check(manifest_hash ~ '^[0-9a-f]{64}$'),
 primary key(election_id,round,cohort), unique(election_id,round,weight),unique(key_id),
 check(eligible_count>=privacy_minimum),check(issue_from<issue_until and issue_until<=vote_from and vote_from<vote_until)
);
create table cotiz_b3_private.secret_issuances(
 election_id uuid not null, round int not null, member_id uuid not null references public.cz_b1_profiles(id),
 cohort text not null, blind bytea not null check(octet_length(blind)=384), signature bytea check(octet_length(signature)=384),
 primary key(election_id,round,member_id),
 foreign key(election_id,round,cohort) references cotiz_b3_private.secret_cohorts(election_id,round,cohort)
);
alter table cotiz_b3_private.secret_cohorts enable row level security;
alter table cotiz_b3_private.secret_issuances enable row level security;
revoke all on cotiz_b3_private.secret_cohorts,cotiz_b3_private.secret_issuances from public,anon,authenticated;
grant select,insert on cotiz_b3_private.secret_cohorts to service_role;
grant select,insert,update(signature) on cotiz_b3_private.secret_issuances to service_role;
create function public.cz_b3_secret_reserve(p_actor uuid,p_session uuid,p_election uuid,p_round int,p_blind bytea) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare el elections%rowtype;co secret_cohorts%rowtype;issued secret_issuances%rowtype;w int;
begin
 select * into el from elections where id=p_election for share;
 if not found or el.mode<>'secret' or el.state<>'open' or el.round<>p_round then raise exception 'secret_not_open';end if;
 perform require_member(el.group_id,p_actor,p_session);
 if octet_length(p_blind) is distinct from 384 then raise exception 'invalid_blind';end if;
 select weight into w from electors where election_id=p_election and member_id=p_actor;
 if not found then raise exception 'ineligible';end if;
 select * into co from secret_cohorts where election_id=p_election and round=p_round and weight=w;
 if not found or now()<co.issue_from or now()>=co.issue_until then raise exception 'issuance_closed';end if;
 if co.eligible_count<>(select count(*) from electors e where e.election_id=p_election and e.weight=w) then raise exception 'cohort_changed';end if;
 insert into secret_issuances(election_id,round,member_id,cohort,blind) values(p_election,p_round,p_actor,co.cohort,p_blind) on conflict do nothing;
 select * into issued from secret_issuances where election_id=p_election and round=p_round and member_id=p_actor for update;
 if issued.blind is distinct from p_blind or issued.cohort<>co.cohort then raise exception 'credential_already_reserved';end if;
 return jsonb_build_object('cohort',co.cohort,'weight',w,'key_id',co.key_id,'signature',case when issued.signature is null then null else encode(issued.signature,'hex') end);
end $$;
create function public.cz_b3_secret_finish(p_actor uuid,p_session uuid,p_election uuid,p_round int,p_blind bytea,p_signature bytea) returns text
language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare el elections%rowtype;issued secret_issuances%rowtype;co secret_cohorts%rowtype;
begin
 select * into el from elections where id=p_election for share;
 if not found or el.mode<>'secret' or el.state<>'open' or el.round<>p_round then raise exception 'secret_not_open';end if;
 perform require_member(el.group_id,p_actor,p_session);
 if octet_length(p_signature) is distinct from 384 then raise exception 'invalid_signature';end if;
 select * into issued from secret_issuances where election_id=p_election and round=p_round and member_id=p_actor for update;
 if not found or issued.blind is distinct from p_blind then raise exception 'forbidden';end if;
 select * into co from secret_cohorts where election_id=p_election and round=p_round and cohort=issued.cohort;
 if not found or now()>=co.issue_until then raise exception 'issuance_closed';end if;
 if issued.signature is null then update secret_issuances set signature=p_signature where election_id=p_election and round=p_round and member_id=p_actor;else
 if issued.signature is distinct from p_signature then raise exception 'signature_conflict';end if;end if;
 return encode(p_signature,'hex');
end $$;
revoke all on function public.cz_b3_secret_reserve(uuid,uuid,uuid,int,bytea),public.cz_b3_secret_finish(uuid,uuid,uuid,int,bytea,bytea) from public,anon,authenticated;
grant execute on function public.cz_b3_secret_reserve(uuid,uuid,uuid,int,bytea),public.cz_b3_secret_finish(uuid,uuid,uuid,int,bytea,bytea) to service_role;
commit;
