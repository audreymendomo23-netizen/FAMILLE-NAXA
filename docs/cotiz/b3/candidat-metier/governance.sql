-- B3 candidate only. Apply in a future authorised qualification environment, after B2.
-- No client direct grants. No official route or activation in this construction pass.
begin;
create schema cotiz_b3_private;
revoke all on schema cotiz_b3_private from public,anon,authenticated;
grant usage on schema cotiz_b3_private to service_role;
create table cotiz_b3_private.records(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id),
 kind text not null check(kind in ('meeting','candidacy','appeal','mandate','handover','minutes','rules','discipline_case','trust_correction','trust_appeal','case_report')),
 owner uuid not null references public.cz_b1_profiles(id), subject uuid references public.cz_b1_profiles(id),
 reviewer uuid references public.cz_b1_profiles(id), parent_id uuid references cotiz_b3_private.records(id),
 state text not null default 'draft', payload jsonb not null check(jsonb_typeof(payload)='object'),
 version int not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table cotiz_b3_private.events(
 id uuid primary key default gen_random_uuid(), record_id uuid not null references cotiz_b3_private.records(id),
 actor uuid not null, action text not null, version int not null, detail jsonb not null, at timestamptz not null default now(),
 unique(record_id,version)
);
create table cotiz_b3_private.receipts(
 actor uuid not null, request_id uuid not null, action text not null, payload jsonb not null, result jsonb not null,
 primary key(actor,request_id)
);
create table cotiz_b3_private.attendance(
 meeting_id uuid not null references cotiz_b3_private.records(id), member_id uuid not null references public.cz_b1_profiles(id),
 state text not null check(state in ('present','absent','represented')), proxy uuid references public.cz_b1_profiles(id), reason text,
 primary key(meeting_id,member_id), check((state='represented')=(proxy is not null)),check(proxy is distinct from member_id)
);
create table cotiz_b3_private.elections(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id), meeting_id uuid not null references cotiz_b3_private.records(id),
 proposer uuid not null, post text not null, rule_version int not null, mode text not null check(mode in ('named','secret')),
 weighting text not null check(weighting in ('person','shares')), cycle_id uuid references public.cz_b2_cycles(id),
 rounds int not null check(rounds in (1,2)), quorum_basis text not null check(quorum_basis in ('persons','weight')),
 majority_basis text not null check(majority_basis in ('persons','weight')), quorum_percent numeric not null check(quorum_percent between 0 and 100),
 majority_percent numeric not null check(majority_percent between 0 and 100), qualifies int,
 allow_blank boolean not null, allow_abstain boolean not null, count_blank boolean not null, count_abstain boolean not null,
 first_round_conclusive boolean not null, rules jsonb not null, state text not null default 'draft' check(state in ('draft','open','round_closed','final','suspended')),
 round int not null default 1, opens_at timestamptz not null, closes_at timestamptz not null,
 frozen_at timestamptz, unique(meeting_id,post),check(closes_at>opens_at),
 check((weighting='shares')=(cycle_id is not null)),check(rounds=1 or qualifies>=2)
);
create table cotiz_b3_private.electors(
 election_id uuid references cotiz_b3_private.elections(id), member_id uuid references public.cz_b1_profiles(id), weight int not null check(weight>0),
 primary key(election_id,member_id)
);
create table cotiz_b3_private.candidates(
 election_id uuid references cotiz_b3_private.elections(id), candidate_id uuid not null default gen_random_uuid(), member_id uuid references public.cz_b1_profiles(id),
 label text not null, eligible boolean not null default false, qualified boolean not null default false, primary key(election_id,candidate_id)
);
create table cotiz_b3_private.named_ballots(
 election_id uuid not null, round int not null check(round in (1,2)), member_id uuid not null, choice text not null,
 weight int not null check(weight>0), receipt uuid not null default gen_random_uuid(), primary key(election_id,round,member_id),
 foreign key(election_id,member_id) references cotiz_b3_private.electors(election_id,member_id)
);
create table cotiz_b3_private.round_results(
 election_id uuid references cotiz_b3_private.elections(id), round int not null, result jsonb not null, reviewer uuid not null, created_at timestamptz not null default now(),
 primary key(election_id,round)
);
create table cotiz_b3_private.notices(
 id uuid primary key default gen_random_uuid(), group_id uuid not null, member_id uuid not null, source_id uuid not null, kind text not null, created_at timestamptz default now(), read_at timestamptz,
 unique(member_id,source_id,kind)
);
create table cotiz_b3_private.trust_shares(
 id uuid primary key default gen_random_uuid(), group_id uuid not null, owner uuid not null, recipient uuid not null,
 attributes text[] not null check(cardinality(attributes)>0 and attributes <@ array['history','cycles','turns','score','formula_version','components']::text[]),
 expires_at timestamptz not null, revoked_at timestamptz, check(owner<>recipient)
);
create table cotiz_b3_private.certificates(
 id uuid primary key default gen_random_uuid(), group_id uuid not null, cycle_id uuid not null references public.cz_b2_cycles(id), member_id uuid not null, issuer uuid not null,
 facts jsonb not null, issued_at timestamptz not null default now(), fingerprint text not null, unique(cycle_id,member_id)
);
do $$ declare t text; begin
 foreach t in array array['records','events','receipts','attendance','elections','electors','candidates','named_ballots','round_results','notices','trust_shares','certificates'] loop
 execute format('alter table cotiz_b3_private.%I enable row level security',t);
 execute format('revoke all on cotiz_b3_private.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on cotiz_b3_private.%I to service_role',t);
 end loop;
end $$;
revoke update on cotiz_b3_private.events,cotiz_b3_private.receipts,cotiz_b3_private.named_ballots,cotiz_b3_private.round_results,cotiz_b3_private.certificates from service_role;

create function cotiz_b3_private.member_ok(g uuid,u uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 select exists(select 1 from public.cz_b1_memberships m join public.cz_b1_groups x on x.id=m.group_id join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=g and m.member_id=u and m.active and x.state='active' and p.verified)
$$;
create function cotiz_b3_private.has_role(g uuid,u uuid,roles text[]) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 select cotiz_b3_private.member_ok(g,u) and exists(select 1 from public.cz_b1_mandates m where m.group_id=g and m.member_id=u and m.state='accepted' and m.role=any(roles) and (m.expires_at is null or m.expires_at>now()))
$$;
create function cotiz_b3_private.require_member(g uuid,u uuid,s uuid) returns void language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if not coalesce(public.cz_b1_session_valid(u,s),false) or not cotiz_b3_private.member_ok(g,u) then raise exception 'forbidden';end if;
end $$;
create function cotiz_b3_private.facts(g uuid,u uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 select jsonb_build_object('history',case when count(*)=0 then 'insufficient' else 'verified_facts' end,'cycles',count(*),
 'turns',(select count(*) from public.cz_b2_turns t join public.cz_b2_cycles c on c.id=t.cycle_id where c.group_id=g and c.state='closed' and t.member_id=u and t.state='remitted' and t.acknowledged_at is not null),
 'score',null,'formula_version',null)
 from public.cz_b2_cycles c join public.cz_b2_parts p on p.cycle_id=c.id where c.group_id=g and c.state='closed' and p.member_id=u
$$;
-- Durable workflow entry point. The payload of a named ballot is never stored in generic receipts.
create function public.cz_b3_action(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare
 g uuid:=(p_payload->>'group_id')::uuid; r records%rowtype; el elections%rowtype; old receipts%rowtype;
 target uuid; eid uuid; mid uuid; c_id uuid; outj jsonb; d jsonb; kind text; nextstate text; privileged boolean; specialist boolean; 
 n int; total numeric; casted numeric; tally jsonb; best text; best_count numeric; second_count numeric; denominator numeric; quorum_ok boolean; majority_ok boolean; chosen text; w int; ballot named_ballots%rowtype; factsj jsonb; h text;
begin
 perform require_member(g,p_actor,p_session);
 if p_request is null or jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text)>24000 then raise exception 'invalid';end if;
 -- Group lock serialises changes, duplicate receipts and ballot freezes within this group.
 perform 1 from public.cz_b1_groups where id=g for update;
 privileged:=has_role(g,p_actor,array['president','secretary','meetings']);
 specialist:=has_role(g,p_actor,array['discipline','mediator']);
 if p_action in ('case_response','case_appeal','case_close','case_decision','mediation_record','mediator','triage','discipline_response','discipline_decision','discipline_appeal','appeal_review','appeal_response','review','handover_review','acceptance','delegation','certificate','verification','trust_read','trust_resolve') then raise exception 'use_b3_finalization_domain';end if;
 if p_action='trust_read' then return jsonb_build_object('internal',facts(g,p_actor),'personal',(select jsonb_build_object('history',case when count(*)=0 then 'insufficient' else 'verified_facts' end,'cycles',count(*),'score',null,'formula_version',null) from public.cz_b2_cycles c join public.cz_b2_parts pp on pp.cycle_id=c.id where pp.member_id=p_actor and c.state='closed'));end if;
 if p_action='record_list' then
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select rr.* from records rr where rr.group_id=g and (rr.owner=p_actor or rr.subject=p_actor or rr.reviewer=p_actor or (privileged and rr.kind in ('meeting','candidacy','mandate','handover','minutes','rules'))) order by rr.created_at desc limit 100)x),'[]');end if;
 if p_action='notices' then return coalesce((select jsonb_agg(to_jsonb(x)) from notices x where group_id=g and member_id=p_actor),'[]');end if;
 if p_action='results' then return coalesce((select jsonb_agg(jsonb_build_object('election_id',x.election_id,'round',x.round,'result',x.result)) from round_results x join elections e on e.id=x.election_id where e.group_id=g),'[]');end if;
 if p_action='certificate_list' then return coalesce((select jsonb_agg(to_jsonb(x)) from certificates x where group_id=g and (member_id=p_actor or issuer=p_actor)),'[]');end if;
 if p_action='trust_resolve' then
 select facts(g,x.owner) into outj from trust_shares x where x.id=(p_payload->>'id')::uuid and x.group_id=g and x.recipient=p_actor and x.revoked_at is null and x.expires_at>now();
 if not found then raise exception 'forbidden';end if;
 return (select jsonb_object_agg(k,v) from jsonb_each(outj) as z(k,v) where k=any((select attributes from trust_shares where id=(p_payload->>'id')::uuid)));
 end if;
 if p_action='ballot' then
 eid:=(p_payload->>'election_id')::uuid;
 select * into el from elections where id=eid and group_id=g for update;
 if not found or el.mode<>'named' then raise exception 'secret_not_qualified_or_unknown';end if;
 if (p_payload->>'round')::int is distinct from el.round or p_payload->>'confirmed' is distinct from 'true' then raise exception 'invalid';end if;
 select weight into w from electors where election_id=eid and member_id=p_actor;if not found then raise exception 'forbidden';end if;
 chosen:=p_payload->>'choice';
 select * into ballot from named_ballots where election_id=eid and round=el.round and member_id=p_actor;
 if found then if ballot.choice is distinct from chosen then raise exception 'already_voted';end if;return jsonb_build_object('receipt',ballot.receipt,'state','accepted');end if;
 if el.state<>'open' or now()<el.opens_at or now()>=el.closes_at then raise exception 'closed';end if;
 if not (coalesce(chosen='blank' and el.allow_blank,false) or coalesce(chosen='abstain' and el.allow_abstain,false) or exists(select 1 from candidates where election_id=eid and candidate_id::text=chosen and eligible and (el.round=1 or qualified))) then raise exception 'invalid_choice';end if;
 insert into named_ballots(election_id,round,member_id,choice,weight) values(eid,el.round,p_actor,chosen,w) returning * into ballot;
 return jsonb_build_object('receipt',ballot.receipt,'state','accepted');
 end if;
 select * into old from receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 if p_action='notice_read' then
 update notices set read_at=coalesce(read_at,now()) where group_id=g and member_id=p_actor and id=(p_payload->>'id')::uuid returning id into target;
 if target is null then raise exception 'forbidden';end if;
 elsif p_action='meeting' or p_action in ('candidacy','appeal','mandate','handover','minutes','rules','discipline_case','trust_correction','trust_appeal','case_report') then
 kind:=p_action; d:=p_payload-'group_id';
 if kind in ('meeting','mandate','handover','minutes','rules') and not privileged then raise exception 'forbidden';end if;
 if kind='meeting' then
 if coalesce(length(trim(d->>'title')),0)<2 or d->>'kind' not in ('ordinary','extraordinary','general') or d->>'starts_at' is null or coalesce(length(trim(d->>'agenda')),0)<1 or coalesce(length(trim(d->>'rule_version')),0)<1 then raise exception 'invalid_meeting';end if;
 perform (d->>'starts_at')::timestamptz;
 end if;
 if kind in ('candidacy','appeal','mandate','handover','minutes','rules') then
 mid:=(d->>'event_id')::uuid;
 if not exists(select 1 from records where id=mid and group_id=g and records.kind='meeting') then raise exception 'invalid_meeting';end if;
 end if;
 if kind='candidacy' and (d->>'member_id')::uuid is distinct from p_actor then raise exception 'forbidden';end if;
 if kind='discipline_case' then
 c_id:=(d->>'member_id')::uuid;if not member_ok(g,c_id) or coalesce(length(trim(d->>'facts')),0)<3 then raise exception 'invalid_case';end if;
 elsif kind='mandate' then c_id:=(d->>'member_id')::uuid;
 elsif kind='handover' then c_id:=(d->>'next_holder')::uuid;
 else c_id:=null;
 end if;
 if c_id is not null and not member_ok(g,c_id) then raise exception 'forbidden';end if;
 if kind in ('trust_correction','trust_appeal','case_report') and coalesce(length(trim(coalesce(d->>'reason',d->>'statement'))),0)<3 then raise exception 'invalid_case';end if;
 insert into records(group_id,kind,owner,subject,parent_id,state,payload) values(g,kind,p_actor,c_id,mid,case when kind in ('case_report','discipline_case','appeal','trust_correction','trust_appeal') then 'submitted' else 'draft' end,d) returning id into target;
 insert into events(record_id,actor,action,version,detail) values(target,p_actor,p_action,1,jsonb_build_object('state','created'));
 if c_id is not null and c_id<>p_actor then insert into notices(group_id,member_id,source_id,kind) values(g,c_id,target,'case_available') on conflict do nothing;end if;
 elsif p_action='notice' or p_action='attendance' or p_action='quorum' then
 if not privileged then raise exception 'forbidden';end if;
 mid:=(p_payload->>'event_id')::uuid;select * into r from records where id=mid and group_id=g and records.kind='meeting' for update;
 if not found or r.state not in ('draft','scheduled','held') or exists(select 1 from records z where z.parent_id=mid and z.kind='minutes' and z.state='published') then raise exception 'invalid_or_finalized_meeting';end if;
 if p_action='notice' then
 if jsonb_typeof(p_payload->'recipients') is distinct from 'array' or jsonb_array_length(p_payload->'recipients')=0 then raise exception 'invalid_recipients';end if;
 for c_id in select value::uuid from jsonb_array_elements_text(p_payload->'recipients') loop
 if not member_ok(g,c_id) then raise exception 'forbidden';end if;
 insert into notices(group_id,member_id,source_id,kind) values(g,c_id,mid,'meeting_notice') on conflict do nothing;end loop;
 update records set state='scheduled',version=version+1,updated_at=now() where id=mid returning * into r;
 elsif p_action='attendance' then
 c_id:=(p_payload->>'member_id')::uuid;if not member_ok(g,c_id) then raise exception 'forbidden';end if;
 if p_payload->>'state'='represented' and not member_ok(g,nullif(p_payload->>'proxy','')::uuid) then raise exception 'invalid_proxy';end if;
 insert into attendance(meeting_id,member_id,state,proxy,reason) values(mid,c_id,p_payload->>'state',nullif(p_payload->>'proxy','')::uuid,p_payload->>'reason') on conflict(meeting_id,member_id) do update set state=excluded.state,proxy=excluded.proxy,reason=excluded.reason;
 update records set state='held',version=version+1,updated_at=now() where id=mid returning * into r;
 else
 update records set payload=payload||jsonb_build_object('quorum_record',p_payload-'group_id'),version=version+1,updated_at=now() where id=mid returning * into r;
 end if;
 insert into events(record_id,actor,action,version,detail) values(mid,p_actor,p_action,r.version,p_payload-'group_id');target:=mid;
 elsif p_action='election' then
 if not privileged then raise exception 'forbidden';end if;
 mid:=(p_payload->>'event_id')::uuid;
 if not exists(select 1 from records where id=mid and group_id=g and records.kind='meeting') then raise exception 'invalid_meeting';end if;
 if not (p_payload ?& array['allow_blank','allow_abstain','count_blank','count_abstain','first_round_conclusive','ties','appeal_rules','electorate','conflicts','runoff']) then raise exception 'rules_missing';end if;
 if jsonb_typeof(p_payload->'electorate') is distinct from 'array' or jsonb_array_length(p_payload->'electorate')<1 then raise exception 'electorate_missing';end if;
 insert into elections(group_id,meeting_id,proposer,post,rule_version,mode,weighting,cycle_id,rounds,quorum_basis,majority_basis,quorum_percent,majority_percent,qualifies,allow_blank,allow_abstain,count_blank,count_abstain,first_round_conclusive,rules,opens_at,closes_at)
 values(g,mid,p_actor,p_payload->>'post',(p_payload->>'rule_version')::int,p_payload->>'mode',p_payload->>'weighting',nullif(p_payload->>'cycle_id','')::uuid,(p_payload->>'rounds')::int,p_payload->>'quorum_basis',p_payload->>'majority_basis',(p_payload->>'quorum_percent')::numeric,(p_payload->>'majority_percent')::numeric,(p_payload->>'qualifies')::int,(p_payload->>'allow_blank')::boolean,(p_payload->>'allow_abstain')::boolean,(p_payload->>'count_blank')::boolean,(p_payload->>'count_abstain')::boolean,(p_payload->>'first_round_conclusive')::boolean,p_payload-'group_id',(p_payload->>'opens_at')::timestamptz,(p_payload->>'closes_at')::timestamptz) returning id into target;
 for c_id in select value::uuid from jsonb_array_elements_text(p_payload->'electorate') loop
 if not member_ok(g,c_id) then raise exception 'ineligible';end if;
 w:=1;
 if p_payload->>'weighting'='shares' then
 select pp.parts into w from public.cz_b2_parts pp join public.cz_b2_cycles cy on cy.id=pp.cycle_id where pp.member_id=c_id and cy.id=(p_payload->>'cycle_id')::uuid and cy.group_id=g;
 if not found or w<=0 then raise exception 'ineligible';end if;
 end if;
 insert into electors values(target,c_id,w);
 end loop;
 elsif p_action in ('candidate_add','candidate_qualify','election_open','election_close','election_round2') then
 eid:=(p_payload->>'election_id')::uuid;select * into el from elections where id=eid and group_id=g for update;
 if not found or not privileged then raise exception 'forbidden';end if;
 if p_action='candidate_add' then
 if el.state<>'draft' or coalesce(length(trim(p_payload->>'label')),0)<1 then raise exception 'invalid';end if;
 c_id:=nullif(p_payload->>'member_id','')::uuid;
 if c_id is not null and not member_ok(g,c_id) then raise exception 'ineligible';end if;
 insert into candidates(election_id,member_id,label) values(eid,c_id,p_payload->>'label') returning candidate_id into target;
 elsif p_action='candidate_qualify' then
 if el.state<>'draft' or p_actor=el.proposer then raise exception 'forbidden';end if;
 update candidates set eligible=true where election_id=eid and candidate_id=(p_payload->>'candidate_id')::uuid returning candidate_id into target;
 if target is null then raise exception 'invalid_candidate';end if;
 elsif p_action='election_open' then
 if el.mode='secret' then raise exception 'secret_not_qualified';end if;
 if el.state<>'draft' or p_actor=el.proposer or now()>=el.closes_at or not exists(select 1 from candidates where election_id=eid and eligible) then raise exception 'invalid';end if;
 if exists(select 1 from electors e where e.election_id=eid and not member_ok(g,e.member_id)) then raise exception 'electorate_changed';end if;
 if el.weighting='shares' and exists(select 1 from electors e left join public.cz_b2_parts pp on pp.cycle_id=el.cycle_id and pp.member_id=e.member_id where e.election_id=eid and pp.parts is distinct from e.weight) then raise exception 'weights_changed';end if;
 if not exists(select 1 from public.cz_b1_groups where id=g and version=el.rule_version) then raise exception 'rules_changed';end if;
 update elections set state='open',frozen_at=now() where id=eid;target:=eid;
 elsif p_action='election_close' then
 if el.state<>'open' or now()<el.closes_at or p_actor=el.proposer then raise exception 'invalid_close';end if;
 if exists(select 1 from electors e where e.election_id=eid and not member_ok(g,e.member_id)) or not exists(select 1 from public.cz_b1_groups where id=g and version=el.rule_version) or (el.weighting='shares' and exists(select 1 from electors e left join public.cz_b2_parts pp on pp.cycle_id=el.cycle_id and pp.member_id=e.member_id where e.election_id=eid and pp.parts is distinct from e.weight)) then
 update elections set state='suspended' where id=eid;target:=eid;outj:=jsonb_build_object('id',eid,'state','suspended');
 else
 select coalesce(sum(case when el.quorum_basis='persons' then 1 else weight end),0) into total from electors where election_id=eid;
 select coalesce(sum(case when el.quorum_basis='persons' then 1 else weight end),0) into casted from named_ballots where election_id=eid and round=el.round;
 quorum_ok:=total>0 and casted*100>=total*el.quorum_percent;
 select coalesce(sum(case when el.majority_basis='persons' then 1 else weight end),0) into denominator from named_ballots where election_id=eid and round=el.round and (choice not in ('blank','abstain') or (choice='blank' and el.count_blank) or (choice='abstain' and el.count_abstain));
 select coalesce(jsonb_object_agg(choice,v),'{}') into tally from (select choice,sum(case when el.majority_basis='persons' then 1 else weight end) v from named_ballots where election_id=eid and round=el.round group by choice)x;
 select choice,v into best,best_count from (select choice,sum(case when el.majority_basis='persons' then 1 else weight end) v from named_ballots where election_id=eid and round=el.round and choice not in ('blank','abstain') group by choice order by v desc,choice limit 1)x;
 select coalesce(max(v),0) into second_count from (select choice,sum(case when el.majority_basis='persons' then 1 else weight end) v from named_ballots where election_id=eid and round=el.round and choice not in ('blank','abstain') and choice<>best group by choice)x;
 majority_ok:=coalesce(quorum_ok and denominator>0 and best_count>second_count and best_count*100>=denominator*el.majority_percent,false);
 if el.round=1 and el.rounds=2 and not el.first_round_conclusive then majority_ok:=false;end if;
 d:=jsonb_build_object('quorum_met',quorum_ok,'eligible_basis',total,'participation_basis',casted,'majority_denominator',denominator,'counts',tally,'winner',case when majority_ok then best else null end,'decision',case when majority_ok then 'winner' else 'no_decision' end);
 insert into round_results(election_id,round,result,reviewer) values(eid,el.round,d,p_actor);
 update elections set state=case when majority_ok or el.round=el.rounds then 'final' else 'round_closed' end where id=eid;target:=eid;outj:=d;
 end if;
 else
 -- Do not invent tie-breaking or permit an arbitrary set of finalists.
 if el.state<>'round_closed' or el.round<>1 or el.rounds<>2 or el.qualifies is null or p_actor=el.proposer then raise exception 'invalid_round';end if;
 if not coalesce((select (result->>'quorum_met')::boolean from round_results where election_id=eid and round=1),false) then raise exception 'no_quorum';end if;
 with ranked as (select c.candidate_id,rank() over(order by coalesce((rr.result->'counts'->>c.candidate_id::text)::numeric,0) desc) rk from candidates c join round_results rr on rr.election_id=c.election_id and rr.round=1 where c.election_id=eid and c.eligible)
 update candidates c set qualified=(ranked.rk<=el.qualifies) from ranked where c.election_id=eid and c.candidate_id=ranked.candidate_id;
 select count(*) into n from candidates where election_id=eid and qualified;
 if n<>el.qualifies then raise exception 'tie_requires_adopted_procedure';end if;
 update elections set round=2,state='open',opens_at=(p_payload->>'opens_at')::timestamptz,closes_at=(p_payload->>'closes_at')::timestamptz where id=eid;target:=eid;
 end if;
 elsif p_action='share' then
 c_id:=(p_payload->>'recipient')::uuid;if not member_ok(g,c_id) or (p_payload->>'expires_at')::timestamptz<=now() or p_payload->>'consent' is distinct from 'true' then raise exception 'invalid_share';end if;
 insert into trust_shares(group_id,owner,recipient,attributes,expires_at) values(g,p_actor,c_id,array(select jsonb_array_elements_text(p_payload->'attributes')),(p_payload->>'expires_at')::timestamptz) returning id into target;
 elsif p_action='revoke' then
 update trust_shares set revoked_at=now() where id=(p_payload->>'record_id')::uuid and group_id=g and owner=p_actor and revoked_at is null returning id into target;if target is null then raise exception 'forbidden';end if;
 elsif p_action='certificate' then
 if not has_role(g,p_actor,array['president','secretary','controller']) then raise exception 'forbidden';end if;
 c_id:=(p_payload->>'member_id')::uuid;eid:=(p_payload->>'cycle_id')::uuid;
 if not exists(select 1 from public.cz_b2_cycles cy join public.cz_b2_parts pp on pp.cycle_id=cy.id where cy.id=eid and cy.group_id=g and cy.state='closed' and pp.member_id=c_id) then raise exception 'not_verified_closed_cycle';end if;
 select jsonb_build_object('cycle_id',cy.id,'rules_version',cy.rules_version,'member_id',c_id,'issuer',p_actor,'closed_at',cy.closed_at,'honoured_turns',(select count(*) from public.cz_b2_turns where cycle_id=cy.id and member_id=c_id and state='remitted' and acknowledged_at is not null),'notice','Attestation documentaire, aucune garantie financière') into factsj from public.cz_b2_cycles cy where cy.id=eid;
 h:=encode(sha256(convert_to(factsj::text,'UTF8')),'hex');
 insert into certificates(group_id,cycle_id,member_id,issuer,facts,fingerprint) values(g,eid,c_id,p_actor,factsj,h) on conflict(cycle_id,member_id) do nothing returning id into target;
 if target is null then select id into target from certificates where cycle_id=eid and member_id=c_id;end if;
 elsif p_action='verification' then
 select jsonb_build_object('valid',fingerprint=p_payload->>'fingerprint','id',id) into outj from certificates where id=(p_payload->>'record_id')::uuid and group_id=g and (member_id=p_actor or issuer=p_actor);
 if not found then raise exception 'forbidden';end if;
 else
 -- Versioned case transitions; private evidence remains private and is never included in notices.
 target:=(p_payload->>'record_id')::uuid;select * into r from records where id=target and group_id=g for update;
 if not found then raise exception 'forbidden';end if;
 if p_action in ('case_response','discipline_response','appeal_response','case_appeal','discipline_appeal','withdraw','acceptance') then
 if p_actor<>r.owner and p_actor is distinct from r.subject then raise exception 'forbidden';end if;
 else
 if r.kind in ('case_report','discipline_case','trust_correction','trust_appeal') then
 if not specialist or p_actor=r.owner or p_actor is not distinct from r.subject or (r.reviewer is not null and r.reviewer<>p_actor) then raise exception 'forbidden';end if;
 elsif not privileged or p_actor=r.owner then raise exception 'forbidden';end if;
 end if;
 nextstate:=case
 when p_action='triage' and r.kind='case_report' and r.state='submitted' then 'triaged'
 when p_action='mediator' and r.kind='case_report' and r.state='triaged' and p_payload->>'conflicts' is not null then 'assigned'
 when p_action='case_response' and r.kind='case_report' and r.state in ('triaged','assigned','responded') then 'responded'
 when p_action='mediation_record' and r.kind='case_report' and r.state='responded' and r.reviewer=p_actor then 'mediated'
 when p_action='case_decision' and r.kind='case_report' and r.state='mediated' then 'decided'
 when p_action='case_appeal' and r.kind='case_report' and r.state='decided' then 'appealed'
 when p_action='case_close' and r.kind='case_report' and r.state='decided' then 'closed'
 when p_action='discipline_response' and r.kind='discipline_case' and r.state in ('submitted','responded') then 'responded'
 when p_action='discipline_decision' and r.kind='discipline_case' and r.state='responded' then 'decided'
 when p_action='discipline_appeal' and r.kind='discipline_case' and r.state='decided' then 'appealed'
 when p_action='eligibility' and r.kind='candidacy' and r.state='draft' then 'reviewed'
 when p_action='withdraw' and r.kind='candidacy' and r.state in ('draft','reviewed') then 'withdrawn'
 when p_action='appeal_response' and r.kind='appeal' and r.state='submitted' then 'responded'
 when p_action='appeal_review' and r.kind='appeal' and r.state='responded' then 'decided'
 when p_action='acceptance' and r.kind='mandate' and r.state='draft' and p_actor=r.subject and p_payload->>'answer' in ('accept','refuse') then case when p_payload->>'answer'='accept' then 'accepted' else 'refused' end
 when p_action='handover_review' and r.kind='handover' and r.state='draft' then 'reviewed'
 when p_action='review' and r.kind='minutes' and r.state='draft' then 'reviewed'
 when p_action='delegation' and r.kind='mandate' and r.state='accepted' then 'review_pending'
 else null end;
 if nextstate is null then raise exception 'invalid_transition';end if;
 if nextstate in ('decided','reviewed') and coalesce(length(trim(p_payload->>'decision')),0)<3 then raise exception 'reason_required';end if;
 update records set state=nextstate,version=version+1,updated_at=now(),reviewer=case when p_action='mediator' then p_actor else reviewer end where id=target returning * into r;
 insert into events(record_id,actor,action,version,detail) values(target,p_actor,p_action,r.version,p_payload-'group_id');
 insert into notices(group_id,member_id,source_id,kind) values(g,r.owner,target,p_action||':'||r.version) on conflict do nothing;
 end if;
 outj:=coalesce(outj,jsonb_build_object('id',target,'state','recorded'));
 insert into receipts values(p_actor,p_request,p_action,p_payload,outj);
 return outj;
end $$;
revoke all on all functions in schema cotiz_b3_private from public,anon,authenticated;
grant execute on all functions in schema cotiz_b3_private to service_role;
revoke all on function public.cz_b3_action(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b3_action(uuid,uuid,text,jsonb,uuid) to service_role;
commit;
