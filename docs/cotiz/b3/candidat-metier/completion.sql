-- B3 candidate, apply AFTER governance.sql only in an authorised environment.
begin;
create table cotiz_b3_private.case_parties(
 record_id uuid not null references cotiz_b3_private.records(id), member_id uuid not null references public.cz_b1_profiles(id),
 role text not null check(role in ('reporter','respondent')), primary key(record_id,member_id)
);
create table cotiz_b3_private.case_responses(
 record_id uuid not null references cotiz_b3_private.records(id), member_id uuid not null,
 phase int not null check(phase in (1,2)), statement text not null check(length(trim(statement))>=3),
 evidence jsonb not null default '[]', at timestamptz not null default now(), primary key(record_id,member_id,phase),
 foreign key(record_id,member_id) references cotiz_b3_private.case_parties(record_id,member_id)
);
create table cotiz_b3_private.case_decisions(
 record_id uuid not null references cotiz_b3_private.records(id), phase int not null check(phase in (1,2)),
 reviewer uuid not null, outcome text not null check(outcome in ('upheld','dismissed','amended')),
 reason text not null check(length(trim(reason))>=3), rule_version int not null, appeal_until timestamptz not null,
 at timestamptz not null default now(), primary key(record_id,phase)
);
create table cotiz_b3_private.verified_facts(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id),
 member_id uuid not null references public.cz_b1_profiles(id), dimension text not null check(dimension in ('contribution','deadline','turn','attendance','discipline','commitment')),
 source_id uuid not null, positive boolean not null, occurred_at timestamptz not null, created_at timestamptz not null default now(),
 unique(group_id,member_id,dimension,source_id)
);
create table cotiz_b3_private.trust_formula(
 id uuid primary key default gen_random_uuid(), group_id uuid references public.cz_b1_groups(id),
 version int not null check(version>0), weights jsonb not null, minimum_facts int not null check(minimum_facts>0),
 window_days int not null check(window_days>0), approval_reference text not null check(length(trim(approval_reference))>=3),
 proposed_by uuid not null, approved_by uuid, approved_at timestamptz, check(approved_by<>proposed_by)
);
create unique index cz_b3_formula_group_version on cotiz_b3_private.trust_formula(group_id,version) where group_id is not null;
create unique index cz_b3_formula_personal_version on cotiz_b3_private.trust_formula(version) where group_id is null;
create table cotiz_b3_private.trust_corrections(
 fact_id uuid primary key references cotiz_b3_private.verified_facts(id), case_id uuid not null references cotiz_b3_private.records(id),
 approved_by uuid not null, reason text not null, at timestamptz not null default now()
);
create table cotiz_b3_private.documents(
 id uuid primary key default gen_random_uuid(), group_id uuid not null, record_id uuid not null references cotiz_b3_private.records(id),
 kind text not null check(kind in ('minutes','handover')), version int not null, issuer uuid not null, approved_by uuid not null,
 facts jsonb not null, fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'), issued_at timestamptz not null,
 unique(record_id,version), check(issuer<>approved_by)
);
create table cotiz_b3_private.handover_plans(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id),
 record_id uuid not null unique references cotiz_b3_private.records(id), proposer uuid not null,
 reviewer uuid, effective_at timestamptz not null, rule_version int not null, state text not null default 'pending' check(state in ('pending','approved','applied','refused')),
 approved_at timestamptz, applied_at timestamptz, check(proposer<>reviewer)
);
create table cotiz_b3_private.handover_items(
 plan_id uuid not null references cotiz_b3_private.handover_plans(id), old_mandate uuid not null references public.cz_b1_mandates(id),
 new_member uuid not null references public.cz_b1_profiles(id), election_id uuid not null references cotiz_b3_private.elections(id),
 old_consent boolean not null default false, new_consent boolean not null default false, new_mandate uuid references public.cz_b1_mandates(id),
 primary key(plan_id,old_mandate)
);
create table cotiz_b3_private.handover_cash(
 plan_id uuid not null references cotiz_b3_private.handover_plans(id), cashbox_id uuid not null references public.cz_b2_cashboxes(id),
 expected_xaf bigint not null, observed_xaf bigint not null check(observed_xaf>=0), note text not null,
 primary key(plan_id,cashbox_id)
);
create table cotiz_b3_private.election_observations(
 id uuid primary key default gen_random_uuid(), election_id uuid not null references cotiz_b3_private.elections(id), round int not null check(round in (1,2)),
 actor uuid not null, kind text not null check(kind in ('result','runoff')), reason text not null, created_at timestamptz not null default now()
);
do $$ declare t text; begin
 foreach t in array array['case_parties','case_responses','case_decisions','verified_facts','trust_formula','trust_corrections','documents','handover_plans','handover_items','handover_cash','election_observations'] loop
 execute format('alter table cotiz_b3_private.%I enable row level security',t);
 execute format('revoke all on cotiz_b3_private.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on cotiz_b3_private.%I to service_role',t);
 end loop;
end $$;
revoke update on cotiz_b3_private.case_parties,cotiz_b3_private.case_responses,cotiz_b3_private.case_decisions,cotiz_b3_private.verified_facts,cotiz_b3_private.trust_corrections,cotiz_b3_private.documents,cotiz_b3_private.handover_cash,cotiz_b3_private.election_observations from service_role;

-- Verified inputs are derived from authoritative B2 rows, not from a submitted score.
create function cotiz_b3_private.collect_financial_facts(g uuid,u uuid) returns void language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
begin
 insert into verified_facts(group_id,member_id,dimension,source_id,positive,occurred_at)
 select g,u,'contribution',o.id,true,c.closed_at from public.cz_b2_obligations o join public.cz_b2_cycles c on c.id=o.cycle_id
 where c.group_id=g and c.state='closed' and c.closed_at is not null and o.member_id=u
 and (select coalesce(sum(public.cz_b2_net_amount(d.id,d.amount_xaf)),0) from public.cz_b2_declarations d where d.obligation_id=o.id and d.state='confirmed' and d.verified_at is not null)>=o.amount_xaf
 on conflict do nothing;
 insert into verified_facts(group_id,member_id,dimension,source_id,positive,occurred_at)
 select g,u,'deadline',o.id,true,c.closed_at from public.cz_b2_obligations o join public.cz_b2_cycles c on c.id=o.cycle_id
 where c.group_id=g and c.state='closed' and c.closed_at is not null and o.member_id=u
 and (select coalesce(sum(public.cz_b2_net_amount(d.id,d.amount_xaf)),0) from public.cz_b2_declarations d where d.obligation_id=o.id and d.state='confirmed' and (d.verified_at at time zone 'Africa/Douala')::date<=o.due)>=o.amount_xaf
 on conflict do nothing;
 insert into verified_facts(group_id,member_id,dimension,source_id,positive,occurred_at)
 select g,u,'turn',t.id,true,t.acknowledged_at from public.cz_b2_turns t join public.cz_b2_cycles c on c.id=t.cycle_id
 where c.group_id=g and c.state='closed' and t.member_id=u and t.state='remitted' and t.acknowledged_at is not null
 on conflict do nothing;
end $$;
-- No default score or default formula. Only approved, versioned parameters and final facts.
create function cotiz_b3_private.score(g uuid,u uuid,personal boolean) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare f trust_formula%rowtype;n int;v numeric;components jsonb;
begin
 select * into f from trust_formula x where (case when personal then x.group_id is null else x.group_id=g end) and x.approved_at is not null order by version desc limit 1;
 if not found then return jsonb_build_object('state','formula_not_approved','score',null);end if;
 with eligible as (
 select x.dimension,x.positive,(f.weights->>x.dimension)::numeric w from verified_facts x
 where x.member_id=u and (personal or x.group_id=g) and x.occurred_at>=now()-make_interval(days=>f.window_days)
 and f.weights ? x.dimension and not exists(select 1 from trust_corrections c where c.fact_id=x.id)
 and (x.dimension not in ('contribution','deadline') or exists(select 1 from public.cz_b2_obligations o where o.id=x.source_id and (select coalesce(sum(public.cz_b2_net_amount(d.id,d.amount_xaf)),0) from public.cz_b2_declarations d where d.obligation_id=o.id and d.state='confirmed' and d.verified_at is not null and (x.dimension='contribution' or (d.verified_at at time zone 'Africa/Douala')::date<=o.due))>=o.amount_xaf))
 and (x.dimension<>'commitment' or exists(select 1 from public.cz_b2_obligations o where o.id=x.source_id and (select coalesce(sum(public.cz_b2_net_amount(d.id,d.amount_xaf)),0) from public.cz_b2_declarations d where d.obligation_id=o.id and d.state='confirmed' and d.verified_at is not null)>=o.amount_xaf))
 and (x.dimension<>'discipline' or exists(select 1 from records rr where rr.id=x.source_id and rr.state='closed'))
 ), by_dim as (select dimension,count(*) n,sum(case when positive then 1 else 0 end) good,max(w) w from eligible group by dimension)
 select coalesce(sum(bd.n),0),case when coalesce(sum(bd.w),0)>0 then round(1000*sum(bd.w*bd.good/bd.n)/sum(bd.w),2) else null end,coalesce(jsonb_object_agg(bd.dimension,jsonb_build_object('facts',bd.n,'positive',bd.good,'weight',bd.w)),'{}') into n,v,components from by_dim bd;
 return jsonb_build_object('state',case when n<f.minimum_facts or v is null then 'insufficient' else 'calculated' end,'score',case when n>=f.minimum_facts then v else null end,'formula_version',f.version,'components',components,'window_days',f.window_days,'notice','Documentary indicator, no financial guarantee');
end $$;
create function public.cz_b3_complete(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare g uuid:=(p_payload->>'group_id')::uuid; rid uuid; mid uuid; u uuid; target uuid; eid uuid; pid uuid; r records%rowtype; el elections%rowtype; hp handover_plans%rowtype; hi record; old receipts%rowtype; d case_decisions%rowtype; outj jsonb; j jsonb; k text; v jsonb; newstate text; phase_no int; ts timestamptz; evidence jsonb; f trust_formula%rowtype; amount bigint; actual bigint; privileged boolean; specialist boolean; expected_version int;
begin
 perform require_member(g,p_actor,p_session);
 if p_request is null or jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text)>32000 then raise exception 'invalid';end if;
 perform 1 from public.cz_b1_groups where id=g for update;
 privileged:=has_role(g,p_actor,array['president','secretary','meetings']);
 specialist:=has_role(g,p_actor,array['discipline','mediator']);
 if p_action='trust_read' then
 for u in select distinct c.group_id from public.cz_b2_cycles c join public.cz_b2_parts pp on pp.cycle_id=c.id where pp.member_id=p_actor and c.state='closed' loop perform collect_financial_facts(u,p_actor);end loop;
 return jsonb_build_object('personal',score(g,p_actor,true),'internal',score(g,p_actor,false));end if;
 if p_action='trust_resolve' then
 select s.owner into u from trust_shares s where s.group_id=g and s.id=(p_payload->>'id')::uuid and s.recipient=p_actor and s.expires_at>now() and s.revoked_at is null;
 if not found then raise exception 'forbidden';end if;
 return (select coalesce(jsonb_object_agg(q.key,q.value),'{}') from jsonb_each(facts(g,u)||score(g,u,false)) q where q.key in (select unnest(s.attributes) from trust_shares s where s.id=(p_payload->>'id')::uuid and s.group_id=g and s.recipient=p_actor and s.revoked_at is null and s.expires_at>now()));
 end if;
 if p_action='case_read' then
 rid:=(p_payload->>'record_id')::uuid;select * into r from records where id=rid and group_id=g;
 if not found or not (r.owner=p_actor or r.reviewer is not distinct from p_actor or exists(select 1 from case_parties cp where cp.record_id=rid and cp.member_id=p_actor)) then raise exception 'forbidden';end if;
 return jsonb_build_object('record',to_jsonb(r),'responses',(select coalesce(jsonb_agg(to_jsonb(z)),'[]') from case_responses z where z.record_id=rid),'decisions',(select coalesce(jsonb_agg(to_jsonb(z)),'[]') from case_decisions z where z.record_id=rid));end if;
 if p_action='document_read' then
 select to_jsonb(x) into outj from documents x where x.id=(p_payload->>'id')::uuid and x.group_id=g and (x.kind='minutes' or privileged or exists(select 1 from handover_plans plan_row join handover_items item_row on item_row.plan_id=plan_row.id join public.cz_b1_mandates m on m.id=item_row.old_mandate where plan_row.record_id=x.record_id and (item_row.new_member=p_actor or m.member_id=p_actor)));
 if not found then raise exception 'forbidden';end if;return outj;
 end if;
 if p_action='certificate_read' then
 select to_jsonb(x) into outj from certificates x where x.id=(p_payload->>'id')::uuid and x.group_id=g and (x.member_id=p_actor or x.issuer=p_actor);
 if not found then raise exception 'forbidden';end if;return outj;
 end if;
 select * into old from receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 if p_action in ('formula_propose','formula_approve') then
 -- Personal formula: approval by distinct NAXA audit and groups agents, each with a live session; group formula: distinct governance roles.
 if p_action='formula_propose' then
 if not privileged or coalesce(p_payload->>'scope','')<>'group' then raise exception 'forbidden';end if;
 j:=p_payload->'weights';
 if jsonb_typeof(j) is distinct from 'object' or j='{}' then raise exception 'invalid_formula';end if;
 for k,v in select key,value from jsonb_each(j) loop
 if k not in ('contribution','deadline','turn','attendance','discipline','commitment') or jsonb_typeof(v)<>'number' or (v::text)::numeric<=0 then raise exception 'invalid_formula';end if;end loop;
 insert into trust_formula(group_id,version,weights,minimum_facts,window_days,approval_reference,proposed_by)
 values(g,(p_payload->>'version')::int,j,(p_payload->>'minimum_facts')::int,(p_payload->>'window_days')::int,p_payload->>'approval_reference',p_actor) returning id into target;
 else
 if not privileged then raise exception 'forbidden';end if;
 update trust_formula set approved_by=p_actor,approved_at=now() where id=(p_payload->>'id')::uuid and group_id=g and proposed_by<>p_actor and approved_at is null returning id into target;
 if target is null then raise exception 'forbidden';end if;
 end if;
 elsif p_action='election_appeal' then
 eid:=(p_payload->>'election_id')::uuid;phase_no:=(p_payload->>'round')::int;
 select * into el from elections where id=eid and group_id=g for update;
 if not found or not exists(select 1 from electors where election_id=eid and member_id=p_actor) or not exists(select 1 from round_results where election_id=eid and round=phase_no) or coalesce(length(trim(p_payload->>'statement')),0)<3 or not exists(select 1 from records mm where mm.id=el.meeting_id and mm.group_id=g) then raise exception 'invalid_appeal';end if;
 insert into records(group_id,kind,owner,parent_id,state,payload) values(g,'appeal',p_actor,el.meeting_id,'submitted',p_payload-'group_id') returning id into target;
 insert into events(record_id,actor,action,version,detail) values(target,p_actor,p_action,1,jsonb_build_object('election_id',eid,'round',phase_no));
 elsif p_action in ('result_observation','runoff_observation') then
 eid:=(p_payload->>'election_id')::uuid;phase_no:=(p_payload->>'round')::int;
 if not exists(select 1 from elections x join round_results y on y.election_id=x.id where x.group_id=g and x.id=eid and y.round=phase_no) or coalesce(length(trim(p_payload->>'reason')),0)<3 then raise exception 'invalid_observation';end if;
 insert into election_observations(election_id,round,actor,kind,reason) values(eid,phase_no,p_actor,case when p_action='result_observation' then 'result' else 'runoff' end,p_payload->>'reason') returning id into target;
 elsif p_action in ('case_assign','case_response','case_mediation','case_decision','case_appeal','case_appeal_decision','case_finalize','trust_correct') then
 rid:=(p_payload->>'record_id')::uuid;select * into r from records where id=rid and group_id=g and kind in ('case_report','discipline_case','appeal','trust_correction','trust_appeal') for update;
 if not found then raise exception 'forbidden';end if;
 expected_version:=(p_payload->>'version')::int;if expected_version is distinct from r.version then raise exception 'conflict';end if;
 if p_action='case_assign' then
 if r.state<>'submitted' or not specialist or p_actor=r.owner or p_actor is not distinct from r.subject or p_payload->>'no_conflict' is distinct from 'true' or coalesce(length(trim(p_payload->>'reason')),0)<3 then raise exception 'forbidden';end if;
 j:=p_payload->'respondents';if jsonb_typeof(j) is distinct from 'array' then raise exception 'invalid_parties';end if;
 insert into case_parties values(rid,r.owner,'reporter');
 if r.subject is not null and r.subject<>r.owner then insert into case_parties values(rid,r.subject,'respondent');end if;
 for u in select value::uuid from jsonb_array_elements_text(j) loop
 if u=p_actor or not member_ok(g,u) then raise exception 'invalid_party';end if;
 insert into case_parties values(rid,u,'respondent') on conflict do nothing;
 end loop;
 if r.kind in ('case_report','discipline_case') and not exists(select 1 from case_parties x where x.record_id=rid and x.role='respondent') then raise exception 'respondent_required';end if;
 update records set reviewer=p_actor where id=rid;newstate:='assigned';
 elsif p_action='case_response' then
 if r.state not in ('assigned','responded','appealed','appeal_responded') or not exists(select 1 from case_parties x where x.record_id=rid and x.member_id=p_actor) then raise exception 'forbidden';end if;
 phase_no:=case when r.state in ('appealed','appeal_responded') then 2 else 1 end;
 evidence:=coalesce(p_payload->'evidence','[]');if jsonb_typeof(evidence)<>'array' then raise exception 'invalid_evidence';end if;
 if exists(select 1 from jsonb_array_elements_text(evidence) v(value) where not exists(select 1 from cotiz_b3_private.evidence_items ei where ei.id::text=v.value and ei.record_id=rid and ei.group_id=g and ei.state='available' and ei.owner=p_actor)) then raise exception 'unverified_case_evidence';end if;
 insert into case_responses(record_id,member_id,phase,statement,evidence) values(rid,p_actor,phase_no,p_payload->>'statement',evidence);
 newstate:=case when phase_no=1 then 'responded' else 'appeal_responded' end;
 elsif p_action='case_mediation' then
 if r.state<>'responded' or r.reviewer is distinct from p_actor or not specialist or exists(select 1 from case_parties cp where cp.record_id=rid and not exists(select 1 from case_responses cr where cr.record_id=rid and cr.member_id=cp.member_id and cr.phase=1)) or coalesce(length(trim(p_payload->>'statement')),0)<3 then raise exception 'not_heard';end if;
 newstate:='mediated';
 elsif p_action in ('case_decision','case_appeal_decision') then
 phase_no:=case when p_action='case_decision' then 1 else 2 end;
 if not specialist or exists(select 1 from case_parties x where x.record_id=rid and x.member_id=p_actor) or p_payload->>'no_conflict' is distinct from 'true' then raise exception 'forbidden';end if;
 if phase_no=1 and (r.state<>'mediated' or r.reviewer is distinct from p_actor) or phase_no=2 and (r.state<>'appeal_responded' or r.reviewer is not distinct from p_actor) then raise exception 'invalid_transition';end if;
 if exists(select 1 from case_parties cp where cp.record_id=rid and not exists(select 1 from case_responses cr where cr.record_id=rid and cr.member_id=cp.member_id and cr.phase=phase_no)) then raise exception 'not_heard';end if;
 ts:=(p_payload->>'appeal_until')::timestamptz;if ts is null or ts<now() then raise exception 'appeal_rule_required';end if;
 if not exists(select 1 from public.cz_b1_groups where id=g and version=(p_payload->>'rule_version')::int) then raise exception 'rules_changed';end if;
 insert into case_decisions(record_id,phase,reviewer,outcome,reason,rule_version,appeal_until) values(rid,phase_no,p_actor,p_payload->>'outcome',p_payload->>'decision',(p_payload->>'rule_version')::int,ts);
 newstate:=case when phase_no=1 then 'decided' else 'appeal_decided' end;
 elsif p_action='case_appeal' then
 if r.state<>'decided' or not exists(select 1 from case_parties x where x.record_id=rid and x.member_id=p_actor) or not exists(select 1 from case_decisions x where x.record_id=rid and x.phase=1 and x.appeal_until>=now()) or coalesce(length(trim(p_payload->>'reason')),0)<3 then raise exception 'invalid_appeal';end if;
 newstate:='appealed';
 elsif p_action='case_finalize' then
 if not specialist or exists(select 1 from case_parties x where x.record_id=rid and x.member_id=p_actor) or r.state not in ('decided','appeal_decided') then raise exception 'forbidden';end if;
 select * into d from case_decisions x where x.record_id=rid order by phase desc limit 1;
 if not found or d.appeal_until>=now() then raise exception 'appeal_window_open';end if;
 newstate:='closed';
 if r.kind='appeal' and d.outcome in ('upheld','amended') then
 update elections set state='suspended' where group_id=g and id=(r.payload->>'election_id')::uuid and state in ('final','round_closed');
 end if;
 if r.kind='discipline_case' and r.subject is not null and d.outcome='upheld' then
 insert into verified_facts(group_id,member_id,dimension,source_id,positive,occurred_at) values(g,r.subject,'discipline',rid,false,now()) on conflict do nothing;end if;
 else
 if r.kind not in ('trust_correction','trust_appeal') or r.state<>'closed' or not specialist then raise exception 'forbidden';end if;
 select * into d from case_decisions x where x.record_id=rid order by phase desc limit 1;
 if not found or d.outcome not in ('upheld','amended') then raise exception 'correction_not_approved';end if;
 target:=(p_payload->>'fact_id')::uuid;
 if not exists(select 1 from verified_facts x where x.id=target and x.group_id=g and x.member_id=r.owner and x.id::text=r.payload->>'record_id') then raise exception 'forbidden';end if;
 insert into trust_corrections values(target,rid,p_actor,d.reason,now());newstate:='closed';
 end if;
 update records set state=newstate,version=version+1,updated_at=now() where id=rid returning * into r;
 insert into events(record_id,actor,action,version,detail) values(rid,p_actor,p_action,r.version,p_payload-'group_id');
 insert into notices(group_id,member_id,source_id,kind) select g,x.member_id,rid,p_action||':'||r.version from case_parties x where x.record_id=rid on conflict do nothing;
 target:=rid;outj:=jsonb_build_object('id',rid,'state',r.state,'version',r.version);
 elsif p_action in ('minutes_publish','handover_minutes') then
 if not privileged then raise exception 'forbidden';end if;
 rid:=(p_payload->>'record_id')::uuid;select * into r from records where id=rid and group_id=g and kind=case when p_action='minutes_publish' then 'minutes' else 'handover' end for update;
 if not found or r.owner=p_actor or r.state<>'draft' or (p_payload->>'version')::int is distinct from r.version or coalesce(length(trim(p_payload->>'decision')),0)<3 then raise exception 'invalid_review';end if;
 if p_action='minutes_publish' and not exists(select 1 from records mm where mm.id=r.parent_id and mm.group_id=g and mm.kind='meeting' and mm.state='held') then raise exception 'meeting_not_held';end if;
 if p_action='handover_minutes' and not exists(select 1 from handover_plans x where x.record_id=rid and x.state='applied') then raise exception 'handover_not_applied';end if;
 ts:=now();j:=jsonb_build_object('record_id',rid,'group_id',g,'version',r.version,'issuer',r.owner,'reviewer',p_actor,'issued_at',ts,'content',r.payload,'review',p_payload->>'decision');
 insert into documents(group_id,record_id,kind,version,issuer,approved_by,facts,fingerprint,issued_at) values(g,rid,r.kind,r.version,r.owner,p_actor,j,encode(sha256(convert_to(j::text,'UTF8')),'hex'),ts) returning id into target;
 update records set state='published',version=version+1,updated_at=now() where id=rid returning * into r;
 insert into events(record_id,actor,action,version,detail) values(rid,p_actor,p_action,r.version,jsonb_build_object('document_id',target));
 elsif p_action='certificate' then
 if not has_role(g,p_actor,array['president','secretary','controller']) then raise exception 'forbidden';end if;
 u:=(p_payload->>'member_id')::uuid;eid:=(p_payload->>'cycle_id')::uuid;
 if not exists(select 1 from public.cz_b2_cycles cy join public.cz_b2_parts pp on pp.cycle_id=cy.id where cy.id=eid and cy.group_id=g and cy.state='closed' and cy.closed_at is not null and pp.member_id=u) then raise exception 'not_verified_closed_cycle';end if;
 select jsonb_build_object('cycle_id',cy.id,'rules_version',cy.rules_version,'member_id',u,'issuer',p_actor,'closed_at',cy.closed_at,
 'obligations',(select count(*) from public.cz_b2_obligations o where o.cycle_id=eid and o.member_id=u),
 'paid_on_time',(select count(*) from public.cz_b2_obligations o where o.cycle_id=eid and o.member_id=u and (select coalesce(sum(public.cz_b2_net_amount(x.id,x.amount_xaf)),0) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state='confirmed' and (x.verified_at at time zone 'Africa/Douala')::date<=o.due)>=o.amount_xaf),
 'honoured_turns',(select count(*) from public.cz_b2_turns x where x.cycle_id=eid and x.member_id=u and x.state='remitted' and x.acknowledged_at is not null),'meetings_attended',(select count(*) from attendance aa join records mm on mm.id=aa.meeting_id join documents dd on dd.record_id in (select id from records where parent_id=mm.id and kind='minutes') where mm.group_id=g and aa.member_id=u and aa.state='present' and mm.payload->>'cycle_id'=eid::text),'notice','Attestation documentaire, aucune garantie financière') into j from public.cz_b2_cycles cy where cy.id=eid;
 j:=j||jsonb_build_object('on_time_percent',case when (j->>'obligations')::int>0 then round(100.0*(j->>'paid_on_time')::int/(j->>'obligations')::int,2) else null end,'issued_at',now());
 insert into certificates(group_id,cycle_id,member_id,issuer,facts,fingerprint) values(g,eid,u,p_actor,j,encode(sha256(convert_to(j::text,'UTF8')),'hex')) on conflict(cycle_id,member_id) do nothing returning id into target;
 if target is null then select id into target from certificates where cycle_id=eid and member_id=u;end if;
 elsif p_action='verification' then
 select jsonb_build_object('valid',x.fingerprint=p_payload->>'fingerprint','id',x.id) into outj from certificates x where x.id=(p_payload->>'record_id')::uuid and x.group_id=g and (x.member_id=p_actor or x.issuer=p_actor);
 if not found then raise exception 'forbidden';end if;
 elsif p_action in ('handover_propose','handover_consent','handover_approve','handover_apply') then
 if p_action='handover_propose' then
 if not privileged then raise exception 'forbidden';end if;
 rid:=(p_payload->>'record_id')::uuid;
 if not exists(select 1 from records x where x.id=rid and x.group_id=g and x.kind='handover' and x.owner=p_actor and x.state='draft') then raise exception 'invalid_handover';end if;
 j:=p_payload->'items';if jsonb_typeof(j) is distinct from 'array' or jsonb_array_length(j)<1 then raise exception 'invalid_items';end if;
 insert into handover_plans(group_id,record_id,proposer,effective_at,rule_version) values(g,rid,p_actor,(p_payload->>'effective_at')::timestamptz,(p_payload->>'rule_version')::int) returning id into pid;
 for v in select value from jsonb_array_elements(j) loop
 mid:=(v->>'old_mandate')::uuid;u:=(v->>'new_member')::uuid;eid:=(v->>'election_id')::uuid;
 if not member_ok(g,u) or not exists(select 1 from public.cz_b1_mandates m join elections ee on ee.id=eid and ee.group_id=g and ee.post=m.role and ee.state='final' and not exists(select 1 from records ap where ap.group_id=g and ap.kind='appeal' and ap.payload->>'election_id'=ee.id::text and ap.state<>'closed') join round_results rr on rr.election_id=ee.id and rr.round=ee.round join candidates cc on cc.election_id=ee.id and cc.candidate_id::text=rr.result->>'winner' and cc.member_id=u where m.id=mid and m.group_id=g and m.state='accepted' and m.member_id<>u and (m.expires_at is null or m.expires_at>now())) then raise exception 'invalid_final_result';end if;
 insert into handover_items(plan_id,old_mandate,new_member,election_id) values(pid,mid,u,eid);
 end loop;
 target:=pid;
 else
 pid:=(p_payload->>'plan_id')::uuid;select * into hp from handover_plans where id=pid and group_id=g for update;if not found then raise exception 'forbidden';end if;
 if p_action='handover_consent' then
 if hp.state<>'pending' or p_payload->>'accept' is distinct from 'true' then raise exception 'invalid_consent';end if;
 mid:=(p_payload->>'old_mandate')::uuid;
 update handover_items x set old_consent=old_consent or exists(select 1 from public.cz_b1_mandates m where m.id=x.old_mandate and m.member_id=p_actor),new_consent=new_consent or x.new_member=p_actor
 where x.plan_id=pid and x.old_mandate=mid and (x.new_member=p_actor or exists(select 1 from public.cz_b1_mandates m where m.id=x.old_mandate and m.member_id=p_actor));
 if not found then raise exception 'forbidden';end if;
 elsif p_action='handover_approve' then
 if hp.state<>'pending' or not (privileged or has_role(g,p_actor,array['controller','auditor'])) or hp.proposer=p_actor or exists(select 1 from handover_items x join public.cz_b1_mandates m on m.id=x.old_mandate where x.plan_id=pid and (not x.old_consent or not x.new_consent or x.new_member=p_actor or m.member_id=p_actor)) or p_payload->>'conflicts_checked' is distinct from 'true' then raise exception 'forbidden';end if;
 j:=coalesce(p_payload->'cash_inventory','[]');if jsonb_typeof(j)<>'array' then raise exception 'invalid_inventory';end if;
 for v in select value from jsonb_array_elements(j) loop
 mid:=(v->>'cashbox_id')::uuid;
 if not exists(select 1 from public.cz_b2_cashboxes b join public.cz_b2_cycles cy on cy.id=b.cycle_id join public.cz_b1_mandates m on m.member_id=b.responsible join handover_items h on h.old_mandate=m.id where b.id=mid and cy.group_id=g and h.plan_id=pid) then raise exception 'forbidden';end if;
 select coalesce(sum(case when direction='in' then amount_xaf else -amount_xaf end),0) into amount from public.cz_b2_cash_movements where cashbox_id=mid and state='confirmed';
 actual:=(v->>'observed_xaf')::bigint;if actual is null or coalesce(length(trim(v->>'note')),0)<3 then raise exception 'invalid_inventory';end if;
 insert into handover_cash values(pid,mid,amount,actual,v->>'note');
 end loop;
 if exists(select 1 from public.cz_b2_cashboxes b join public.cz_b2_cycles cy on cy.id=b.cycle_id join public.cz_b1_mandates m on m.member_id=b.responsible join handover_items h on h.old_mandate=m.id where cy.group_id=g and cy.state='open' and h.plan_id=pid and m.role in ('treasurer','contributions') and not exists(select 1 from handover_cash x where x.plan_id=pid and x.cashbox_id=b.id)) then raise exception 'missing_cash_inventory';end if;
 update handover_plans set state='approved',reviewer=p_actor,approved_at=now() where id=pid;
 else
 if hp.state<>'approved' or hp.effective_at>now() or not (privileged or has_role(g,p_actor,array['controller','auditor'])) or hp.reviewer is distinct from p_actor or not exists(select 1 from public.cz_b1_groups where id=g and version=hp.rule_version) then raise exception 'invalid_apply';end if;
 -- B1 creator bypass cannot be revoked by a mandate mutation alone. Do not claim its transfer.
 if exists(select 1 from handover_items x join public.cz_b1_mandates m on m.id=x.old_mandate join public.cz_b1_groups gg on gg.id=g where x.plan_id=pid and m.member_id=gg.creator) then raise exception 'legacy_creator_authorization_requires_b1_arbitration';end if;
 if exists(select 1 from handover_items x join public.cz_b1_mandates m on m.id=x.old_mandate join elections ee on ee.id=x.election_id where x.plan_id=pid and (m.state<>'accepted' or coalesce(m.expires_at<=now(),false) or not member_ok(g,x.new_member) or ee.state<>'final' or exists(select 1 from records ap where ap.group_id=g and ap.kind='appeal' and ap.payload->>'election_id'=ee.id::text and ap.state<>'closed') or not x.new_consent or not x.old_consent)) then raise exception 'stale_plan';end if;
 if exists(select 1 from handover_items x join public.cz_b1_mandates m on m.id=x.old_mandate join public.cz_b1_mandates other on other.group_id=g and other.member_id=x.new_member and other.state='accepted' and (other.expires_at is null or other.expires_at>now()) where x.plan_id=pid and (other.role=m.role or (m.role='controller' and other.role in ('treasurer','contributions')) or (m.role in ('treasurer','contributions') and other.role='controller')) and not exists(select 1 from handover_items y where y.plan_id=pid and y.old_mandate=other.id)) then raise exception 'incompatible_roles';end if;
 if exists(select 1 from handover_items a join handover_items b on a.plan_id=b.plan_id and a.new_member=b.new_member and a.old_mandate<>b.old_mandate join public.cz_b1_mandates m on m.id=a.old_mandate join public.cz_b1_mandates n on n.id=b.old_mandate where a.plan_id=pid and (m.role=n.role or (m.role='controller' and n.role in ('treasurer','contributions')))) then raise exception 'incompatible_roles';end if;
 -- Finance rows are locked and rechecked in the same transaction as the office transfer.
 -- Reuse B2's responsibility table; never change balances or move money.
 for hi in select b.id cashbox_id,b.responsible,h.new_member,m.member_id previous_member,cy.id cycle_id,cy.rules_version,cy.state cycle_state
 from public.cz_b2_cashboxes b join public.cz_b2_cycles cy on cy.id=b.cycle_id
 join public.cz_b1_mandates m on m.member_id=b.responsible join handover_items h on h.old_mandate=m.id
 where cy.group_id=g and cy.state='open' and h.plan_id=pid and m.role in ('treasurer','contributions')
 order by b.id for update of b,cy loop
 if hi.rules_version<>hp.rule_version or not has_role(g,p_actor,array['controller','auditor']) or has_role(g,p_actor,array['president','treasurer','contributions']) or p_actor in (hp.proposer,hi.previous_member,hi.new_member) then raise exception 'financial_reviewer_required';end if;
 if (select count(distinct x.new_member) from handover_items x join public.cz_b1_mandates mm on mm.id=x.old_mandate where x.plan_id=pid and mm.member_id=hi.previous_member and mm.role in ('treasurer','contributions'))<>1 then raise exception 'ambiguous_cash_assignment';end if;
 if not exists(select 1 from public.cz_b1_profiles p where p.id=hi.new_member and p.verified and p.phone_verified) then raise exception 'financial_holder_unverified';end if;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=hi.cashbox_id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=hi.cashbox_id and x.state in ('pending','difference')) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=hi.cashbox_id and x.state='pending') or exists(select 1 from public.cz_b2_cash_responsibility x where x.cashbox_id=hi.cashbox_id and x.state in ('pending','accepted')) then raise exception 'cash_work_pending';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into amount from public.cz_b2_cash_movements x where x.cashbox_id=hi.cashbox_id and x.state='confirmed';
 if not exists(select 1 from handover_cash hc where hc.plan_id=pid and hc.cashbox_id=hi.cashbox_id and hc.expected_xaf=amount and hc.observed_xaf=amount)
 or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=hi.cashbox_id and x.state='matched' and x.expected_xaf=amount and x.observed_xaf=amount and x.verified_at>=coalesce((select max(y.decided_at) from public.cz_b2_cash_movements y where y.cashbox_id=hi.cashbox_id and y.state='confirmed'),'-infinity'::timestamptz)) then raise exception 'cash_inventory_stale';end if;
 insert into public.cz_b2_cash_responsibility(cashbox_id,previous_member,next_member,proposed_by,reason,accepted_at,reviewed_by,reviewed_at,state)
 values(hi.cashbox_id,hi.previous_member,hi.new_member,hp.proposer,'Passation B3 '||pid::text,hp.approved_at,p_actor,now(),'approved');
 update public.cz_b2_cashboxes set responsible=hi.new_member where id=hi.cashbox_id and responsible=hi.previous_member;
 if not found then raise exception 'cash_holder_changed';end if;
 end loop;
 update public.cz_b1_mandates set state='revoked' where id in (select old_mandate from handover_items where plan_id=pid);
 for hi in select x.*,m.role,m.expires_at from handover_items x join public.cz_b1_mandates m on m.id=x.old_mandate where x.plan_id=pid loop
 insert into public.cz_b1_mandates(group_id,member_id,role,state,expires_at) values(g,hi.new_member,hi.role,'accepted',hi.expires_at) returning id into mid;
 update handover_items set new_mandate=mid where plan_id=pid and old_mandate=hi.old_mandate;
 insert into public.cz_b1_audit(actor,action,target,reason,correlation) values(p_actor,'b3_handover',mid,'Validated election handover',p_request);
 end loop;
 update handover_plans set state='applied',applied_at=now() where id=pid;
 end if;target:=pid;
 end if;
 else raise exception 'unknown_action';end if;
 outj:=coalesce(outj,jsonb_build_object('id',target,'state','recorded'));
 insert into receipts values(p_actor,p_request,p_action,p_payload,outj);return outj;
end $$;
revoke all on all functions in schema cotiz_b3_private from public,anon,authenticated;
grant execute on all functions in schema cotiz_b3_private to service_role;
revoke all on function public.cz_b3_complete(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b3_complete(uuid,uuid,text,jsonb,uuid) to service_role;
commit;
