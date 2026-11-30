-- Standalone anonymous collector database. NEVER apply to authoritative identity database.
-- No auth.users, member_id, session, IP, device, precise ballot timestamp or request log.
-- Bind to an isolated anonymous transport. Service must verify blind signature and well-formed ballot before insert.
begin;
create schema cotiz_b3_anonymous;
revoke all on schema cotiz_b3_anonymous from public,anon,authenticated;
grant usage on schema cotiz_b3_anonymous to service_role;
create table cotiz_b3_anonymous.manifests(
 election_id uuid not null,round int not null check(round in (1,2)),cohort text not null,key_id text not null,
 weight int not null check(weight>0),eligible_count int not null,privacy_minimum int not null check(privacy_minimum>=2),
 vote_from timestamptz not null,vote_until timestamptz not null,manifest_hash text not null check(manifest_hash ~ '^[0-9a-f]{64}$'),
 primary key(election_id,round,cohort),unique(key_id),check(eligible_count>=privacy_minimum),check(vote_from<vote_until)
);
create table cotiz_b3_anonymous.ballots(
 election_id uuid not null,round int not null,cohort text not null,
 spent text not null check(spent ~ '^[0-9a-f]{64}$'),ciphertext bytea not null check(octet_length(ciphertext)=384),
 receipt uuid not null default gen_random_uuid(),primary key(election_id,round,cohort,spent),
 foreign key(election_id,round,cohort) references cotiz_b3_anonymous.manifests(election_id,round,cohort)
);
create table cotiz_b3_anonymous.aggregate_release(
 election_id uuid not null,round int not null,manifest_hash text not null,aggregate jsonb not null,
 signature text not null,primary key(election_id,round)
);
alter table cotiz_b3_anonymous.manifests enable row level security;
alter table cotiz_b3_anonymous.ballots enable row level security;
alter table cotiz_b3_anonymous.aggregate_release enable row level security;
revoke all on all tables in schema cotiz_b3_anonymous from public,anon,authenticated;
grant select,insert on all tables in schema cotiz_b3_anonymous to service_role;
create function public.cz_b3_anonymous_insert(p_election uuid,p_round int,p_cohort text,p_spent text,p_ciphertext bytea) returns uuid
language plpgsql security invoker set search_path=pg_catalog,cotiz_b3_anonymous as $$
declare m manifests%rowtype;b ballots%rowtype;r uuid;
begin
 select * into m from manifests where election_id=p_election and round=p_round and cohort=p_cohort;
 if not found or now()<m.vote_from or now()>=m.vote_until then raise exception 'vote_closed';end if;
 -- Serialize by public cohort, not identity. Transaction-level lock; no timestamps in ballot rows.
 perform pg_advisory_xact_lock(hashtextextended(p_election::text||':'||p_round||':'||p_cohort,0));
 select * into b from ballots where election_id=p_election and round=p_round and cohort=p_cohort and spent=p_spent;
 if found then if b.ciphertext is distinct from p_ciphertext then raise exception 'already_voted';end if;return b.receipt;end if;
 if (select count(*) from ballots where election_id=p_election and round=p_round and cohort=p_cohort)>=m.eligible_count then raise exception 'capacity_reached';end if;
 insert into ballots(election_id,round,cohort,spent,ciphertext) values(p_election,p_round,p_cohort,p_spent,p_ciphertext) returning receipt into r;return r;
end $$;
-- No per-cohort tally endpoint. Trusted tally worker can read ciphertext only after closing all cohorts.
create function public.cz_b3_anonymous_tally_input(p_election uuid,p_round int) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,cotiz_b3_anonymous as $$
begin
 if not exists(select 1 from manifests where election_id=p_election and round=p_round) or exists(select 1 from manifests where election_id=p_election and round=p_round and now()<vote_until) then raise exception 'not_closed';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('cohort',cohort,'ciphertext',encode(ciphertext,'hex')) order by gen_random_uuid()) from ballots where election_id=p_election and round=p_round),'[]');
end $$;
revoke all on function public.cz_b3_anonymous_insert(uuid,int,text,text,bytea),public.cz_b3_anonymous_tally_input(uuid,int) from public,anon,authenticated;
grant execute on function public.cz_b3_anonymous_insert(uuid,int,text,text,bytea),public.cz_b3_anonymous_tally_input(uuid,int) to service_role;
commit;
