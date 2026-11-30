-- B2 candidate: local qualification only. No custody, transfer, credit or provider activation.
begin;
create table public.cz_b2_cycles(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.cz_b1_groups(id),label text not null check(length(label) between 1 and 120),mode text not null check(mode in ('fixed','random','vote','negotiated','conditional')),state text not null default 'draft' check(state in ('draft','open','closed')),rules_version int not null,unit_xaf bigint not null check(unit_xaf between 1 and 1000000000),due date not null,created_at timestamptz not null default now(),closed_at timestamptz);
alter table public.cz_b2_cycles add column plan_approved_by uuid references public.cz_b1_profiles(id), add column plan_approved_at timestamptz, add column plan_mandate_id uuid references public.cz_b1_mandates(id), add column decision_policy text, add column decision_electorate jsonb not null default '[]'::jsonb, add column decision_ballots jsonb not null default '{}'::jsonb, add column decision_published_at timestamptz, add column decision_finalized_at timestamptz, add column decision_result jsonb, add column closure_requested_by uuid references public.cz_b1_profiles(id), add column closure_requested_at timestamptz;
alter table public.cz_b2_cycles add column reminder_days int not null default 3 check(reminder_days between 0 and 30), add column declaration_expiry_days int check(declaration_expiry_days between 1 and 365), add column recurrence text check(recurrence in ('daily','weekly','monthly','quarterly','semiannual','annual')), add column calendar_anchor date, add column nominal_due date, add column calendar_exception_reason text check(length(calendar_exception_reason) between 3 and 250), add column calendar_exception_by uuid references public.cz_b1_profiles(id), add column calendar_exception_at timestamptz, add column previous_cycle_id uuid unique references public.cz_b2_cycles(id), add constraint cz_b2_recurrence_anchor check((recurrence is null)=(calendar_anchor is null));
create table public.cz_b2_parts(cycle_id uuid references public.cz_b2_cycles(id),member_id uuid references public.cz_b1_profiles(id),parts int not null check(parts between 1 and 100),unit_override_xaf bigint check(unit_override_xaf between 1 and 1000000000),due_override date,primary key(cycle_id,member_id));
create table public.cz_b2_obligations(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),member_id uuid not null references public.cz_b1_profiles(id),part_no int not null check(part_no>0),amount_xaf bigint not null check(amount_xaf>0),due date not null,kind text not null default 'ordinary' check(kind in ('ordinary','variable','special','exceptional','solidarity')),label text check(length(label) between 2 and 120),unique(cycle_id,member_id,part_no));
create table public.cz_b2_payment_batches(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),actor uuid not null references public.cz_b1_profiles(id),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),method text not null check(method in ('cash','mtn_momo','orange_money','bank')),reference_hash text not null check(length(reference_hash)=64 and reference_hash !~ '[^0-9a-f]'),reference_mask text not null check(length(reference_mask)<=12),created_at timestamptz not null default now(),unique(method,reference_hash));
create table public.cz_b2_declarations(id uuid primary key default gen_random_uuid(),obligation_id uuid not null references public.cz_b2_obligations(id),actor uuid not null references public.cz_b1_profiles(id),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),method text not null check(method in ('cash','mtn_momo','orange_money','bank')),reference_hash text not null check(reference_hash ~ '^[0-9a-f]{64}$'),reference_mask text not null check(length(reference_mask)<=12),state text not null default 'declared' check(state in ('declared','justified','confirmed','rejected','contested','reversed','expired')),expired_at timestamptz,expired_by uuid references public.cz_b1_profiles(id),expiry_note text check(length(expiry_note) between 3 and 250),proof_note text,verifier uuid references public.cz_b1_profiles(id),created_at timestamptz not null default now(),verified_at timestamptz,batch_id uuid references public.cz_b2_payment_batches(id),contest_note text,contest_at timestamptz,contest_resolved_at timestamptz,contest_resolved_by uuid references public.cz_b1_profiles(id),contest_resolution_note text,sms_debit jsonb,sms_credit jsonb,sms_reconciled_at timestamptz,sms_reconciled_by uuid references public.cz_b1_profiles(id),receiver_notice_to uuid references public.cz_b1_profiles(id),receiver_notice_at timestamptz,receiver_notice_read_at timestamptz,receiver_notice_revision int not null default 0 check(receiver_notice_revision>=0),receiver_notice_kind text check(receiver_notice_kind in ('declaration','proof','sms_debit','attachment','reopened')));
create unique index cz_b2_single_reference on public.cz_b2_declarations(method,reference_hash) where batch_id is null;
create unique index cz_b2_batch_obligation on public.cz_b2_declarations(batch_id,obligation_id) where batch_id is not null;
create table public.cz_b2_ledger(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),source_id uuid not null references public.cz_b2_declarations(id),kind text not null check(kind in ('confirmation','reversal')),debit text not null,credit text not null,amount_xaf bigint not null check(amount_xaf>0),actor uuid not null references public.cz_b1_profiles(id),reason text not null,created_at timestamptz not null default now(),check(debit<>credit),unique(source_id,kind));
create table public.cz_b2_reconciliation(id uuid primary key default gen_random_uuid(),declaration_id uuid not null unique references public.cz_b2_declarations(id),observed_xaf bigint not null check(observed_xaf>=0),state text not null check(state in ('matched','difference')),actor uuid not null references public.cz_b1_profiles(id),proof_note text not null,created_at timestamptz not null default now());
create table public.cz_b2_turns(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),position int not null check(position>0),member_id uuid not null references public.cz_b1_profiles(id),part_no int not null check(part_no>0),state text not null default 'designated' check(state in ('designated','remitted')),remittance_note text,remittance_by uuid references public.cz_b1_profiles(id),remitted_at timestamptz,acknowledged_at timestamptz,deferral_date date,deferral_state text check(deferral_state in ('pending','approved','refused')),deferral_requested_by uuid references public.cz_b1_profiles(id),deferral_requested_at timestamptz,deferral_reviewed_by uuid references public.cz_b1_profiles(id),deferral_reviewed_at timestamptz,substitute_member uuid references public.cz_b1_profiles(id),substitution_state text check(substitution_state in ('pending','consented','approved','refused')),substitution_reason text check(length(substitution_reason) between 3 and 250),substitution_requested_at timestamptz,substitution_decided_at timestamptz,substitution_reviewed_by uuid references public.cz_b1_profiles(id),substitution_reviewed_at timestamptz,check(substitute_member<>member_id),check(deferral_requested_by<>deferral_reviewed_by),unique(cycle_id,position),unique(cycle_id,member_id,part_no));
create table public.cz_b2_turn_swaps(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),first_turn uuid not null references public.cz_b2_turns(id),second_turn uuid not null references public.cz_b2_turns(id),first_member uuid not null references public.cz_b1_profiles(id),second_member uuid not null references public.cz_b1_profiles(id),first_position int not null,second_position int not null,proposer uuid not null references public.cz_b1_profiles(id),first_consent boolean not null default false,second_consent boolean not null default false,state text not null default 'pending' check(state in ('pending','approved','refused')),approved_by uuid references public.cz_b1_profiles(id),reason text not null check(length(reason) between 3 and 250),created_at timestamptz not null default now(),decided_at timestamptz,check(first_turn<>second_turn and first_member<>second_member and first_position<>second_position));
create table public.cz_b2_cases(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),owner uuid not null references public.cz_b1_profiles(id),reviewer uuid references public.cz_b1_profiles(id),kind text not null check(kind in ('goal','loan','solidarity')),label text not null check(length(label) between 1 and 120),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),due date not null,state text not null default 'draft' check(state in ('draft','submitted','recorded','refused','disputed','closed')),review_note text,created_at timestamptz not null default now(),check(owner<>reviewer),category text check(category in ('school','housing','equipment','investment','collective','event','precaution','family','individual','seasonal')),duration_months int check(duration_months between 1 and 120),contract_version text check(length(contract_version) between 1 and 80),loan_conditions text check(length(loan_conditions) between 3 and 500),loan_cost_xaf bigint check(loan_cost_xaf between 0 and 1000000000),loan_commission_xaf bigint check(loan_commission_xaf between 0 and 1000000000),recovery_terms text check(length(recovery_terms) between 3 and 500),second_reviewer uuid references public.cz_b1_profiles(id),first_decision text check(first_decision in ('recorded','refused')),second_decision text check(second_decision in ('recorded','refused')),first_amount_xaf bigint check(first_amount_xaf>=0),second_amount_xaf bigint check(second_amount_xaf>=0),aid_amount_xaf bigint check(aid_amount_xaf>=0),remittance_by uuid references public.cz_b1_profiles(id),remittance_at timestamptz,received_at timestamptz,appeal_at timestamptz,solidarity_category text check(solidarity_category in ('bereavement','health','accident','birth','marriage','disaster','exceptional','family','other')),appeal_first_amount bigint check(appeal_first_amount>=0),appeal_second_amount bigint check(appeal_second_amount>=0),appeal_resolved_at timestamptz,goal_partner uuid references public.cz_b1_profiles(id),goal_partner_role text check(goal_partner_role in ('contributor','beneficiary','both')),goal_partner_state text check(goal_partner_state in ('pending','accepted','refused','withdrawn')),goal_access_rule text check(length(goal_access_rule) between 3 and 300),goal_withdrawal_rule text check(length(goal_withdrawal_rule) between 3 and 300),check(goal_partner<>owner and goal_partner<>reviewer),check(second_reviewer<>owner and second_reviewer<>reviewer));
alter table public.cz_b2_cases add column committee_policy text, add column committee_electorate jsonb not null default '[]', add column committee_ballots jsonb not null default '{}', add column committee_result jsonb, add column committee_published_at timestamptz, add column committee_finalized_at timestamptz;
create table public.cz_b2_turn_incidents(id uuid primary key default gen_random_uuid(),turn_id uuid not null references public.cz_b2_turns(id),reported_by uuid not null references public.cz_b1_profiles(id),category text not null check(category in ('unavailable','incapacity','death','other')),state text not null default 'pending' check(state in ('pending','hold','cleared')),reported_at timestamptz not null default now(),reviewed_by uuid references public.cz_b1_profiles(id),reviewed_at timestamptz,reason text not null check(length(reason) between 3 and 250),review_note text check(length(review_note) between 3 and 250),check(reported_by<>reviewed_by));
create unique index cz_b2_turn_incident_one_open on public.cz_b2_turn_incidents(turn_id) where state in ('pending','hold');
create table public.cz_b2_goal_partners(id uuid primary key default gen_random_uuid(),case_id uuid not null references public.cz_b2_cases(id),member_id uuid not null references public.cz_b1_profiles(id),role text not null check(role in ('contributor','beneficiary','both')),state text not null default 'pending' check(state in ('pending','accepted','refused','withdrawn')),offered_at timestamptz not null default now(),decided_at timestamptz,unique(case_id,member_id));
create table public.cz_b2_case_schedule(id uuid primary key default gen_random_uuid(),case_id uuid not null references public.cz_b2_cases(id),due date not null,amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),contributor uuid references public.cz_b1_profiles(id),unique(case_id,due,contributor));
create table public.cz_b2_case_events(id uuid primary key default gen_random_uuid(),schedule_id uuid not null references public.cz_b2_case_schedule(id),actor uuid not null references public.cz_b1_profiles(id),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),state text not null default 'declared' check(state in ('declared','confirmed','rejected')),verifier uuid references public.cz_b1_profiles(id),created_at timestamptz not null default now(),verified_at timestamptz,check(actor<>verifier));
create table public.cz_b2_guarantors(id uuid primary key default gen_random_uuid(),case_id uuid not null references public.cz_b2_cases(id),member_id uuid not null references public.cz_b1_profiles(id),state text not null default 'pending' check(state in ('pending','consented','refused','withdrawn','released')),decided_at timestamptz,unique(case_id,member_id));
create table public.cz_b2_discrepancy_events(id uuid primary key default gen_random_uuid(),reconciliation_id uuid not null references public.cz_b2_reconciliation(id),actor uuid not null references public.cz_b1_profiles(id),kind text not null check(kind in ('plan','resolved')),note text not null check(length(note) between 3 and 250),observed_xaf bigint check(observed_xaf>=0),due date,severity text check(severity in ('low','medium','high','critical')),assignee uuid references public.cz_b1_profiles(id),created_at timestamptz not null default now());
create unique index cz_b2_one_discrepancy_resolution on public.cz_b2_discrepancy_events(reconciliation_id) where kind='resolved';
create table public.cz_b2_evidence(id uuid primary key default gen_random_uuid(),declaration_id uuid not null references public.cz_b2_declarations(id),owner uuid not null references public.cz_b1_profiles(id),object_key text not null unique,mime text not null check(mime in ('image/jpeg','image/png','application/pdf')),bytes int not null check(bytes between 1 and 5242880),sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),request_id uuid not null,created_at timestamptz not null default now(),unique(owner,request_id));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('cotiz-b2-proof-private','cotiz-b2-proof-private',false,5242880,array['image/jpeg','image/png','application/pdf']);
create policy cotiz_b2_storage_deny_direct on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'cotiz-b2-proof-private') with check(bucket_id<>'cotiz-b2-proof-private');
create table public.cz_b2_conditional_reports(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),rules_version int not null,requested_by uuid not null references public.cz_b1_profiles(id),approved_by uuid references public.cz_b1_profiles(id),reason text not null check(length(reason) between 3 and 250),state text not null default 'pending' check(state in ('pending','approved','refused')),report jsonb not null,created_at timestamptz not null default now(),decided_at timestamptz,check(requested_by<>approved_by));
create table public.cz_b2_closure_reports(id uuid primary key default gen_random_uuid(),cycle_id uuid not null unique references public.cz_b2_cycles(id),requested_by uuid not null references public.cz_b1_profiles(id),approved_by uuid not null references public.cz_b1_profiles(id),rules_version int not null,report jsonb not null,created_at timestamptz not null default now(),check(requested_by<>approved_by));
create table public.cz_b2_cashboxes(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),label text not null check(length(label) between 2 and 120),kind text not null check(kind in ('ordinary','solidarity')),responsible uuid not null references public.cz_b1_profiles(id),created_at timestamptz not null default now(),unique(cycle_id,label));
create table public.cz_b2_cash_movements(id uuid primary key default gen_random_uuid(),cashbox_id uuid not null references public.cz_b2_cashboxes(id),kind text not null check(kind in ('contribution','expense','penalty','advance','regularization','restitution','reversal')),direction text not null check(direction in ('in','out')),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),declaration_id uuid references public.cz_b2_declarations(id),reverses_id uuid references public.cz_b2_cash_movements(id),actor uuid not null references public.cz_b1_profiles(id),approved_by uuid references public.cz_b1_profiles(id),state text not null default 'pending' check(state in ('pending','confirmed','refused')),note text not null check(length(note) between 3 and 250),entry_date date not null,created_at timestamptz not null default now(),decided_at timestamptz,check(actor<>approved_by),check((kind='contribution')=(declaration_id is not null)),check((kind='reversal')=(reverses_id is not null)));
create unique index cz_b2_cash_source_unique on public.cz_b2_cash_movements(declaration_id) where declaration_id is not null and state in ('pending','confirmed');
create unique index cz_b2_cash_reverse_unique on public.cz_b2_cash_movements(reverses_id) where reverses_id is not null and state in ('pending','confirmed');
create table public.cz_b2_cash_counts(id uuid primary key default gen_random_uuid(),cashbox_id uuid not null references public.cz_b2_cashboxes(id),actor uuid not null references public.cz_b1_profiles(id),verified_by uuid references public.cz_b1_profiles(id),expected_xaf bigint not null,observed_xaf bigint not null check(observed_xaf>=0),state text not null default 'pending' check(state in ('pending','matched','difference','resolved')),resolves_id uuid references public.cz_b2_cash_counts(id),note text not null check(length(note) between 3 and 250),count_date date not null,created_at timestamptz not null default now(),verified_at timestamptz,check(actor<>verified_by));
create unique index cz_b2_cash_count_resolution on public.cz_b2_cash_counts(resolves_id) where resolves_id is not null and state in ('pending','matched');
create table public.cz_b2_cash_periods(id uuid primary key default gen_random_uuid(),cashbox_id uuid not null references public.cz_b2_cashboxes(id),kind text not null check(kind in ('day','week','month')),from_date date not null,through_date date not null,requested_by uuid not null references public.cz_b1_profiles(id),approved_by uuid references public.cz_b1_profiles(id),state text not null default 'pending' check(state in ('pending','closed','cancelled')),report jsonb not null default '{}'::jsonb,created_at timestamptz not null default now(),closed_at timestamptz,check(from_date<=through_date),check(requested_by<>approved_by));
create unique index cz_b2_cash_period_unique on public.cz_b2_cash_periods(cashbox_id,kind,from_date,through_date) where state<>'cancelled';
create table public.cz_b2_reminder_reads(obligation_id uuid not null references public.cz_b2_obligations(id),member_id uuid not null references public.cz_b1_profiles(id),stage text not null check(stage in ('upcoming','due','overdue')),read_at timestamptz not null default now(),revision bigint not null default 0 check(revision>=0),primary key(obligation_id,member_id,stage,revision));
do $acl$ declare t text; begin
 foreach t in array array['cycles','parts','obligations','payment_batches','declarations','ledger','reconciliation','turns','turn_swaps','cases','case_schedule','case_events','guarantors','discrepancy_events','evidence','closure_reports','cashboxes','cash_movements','cash_counts','cash_periods','reminder_reads','goal_partners','conditional_reports','turn_incidents'] loop
 execute format('alter table public.%I enable row level security','cz_b2_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b2_'||t);
 execute format('grant select,insert,update on public.%I to service_role','cz_b2_'||t);
 end loop;
 revoke update,delete,truncate on public.cz_b2_ledger,public.cz_b2_discrepancy_events,public.cz_b2_evidence,public.cz_b2_closure_reports,public.cz_b2_payment_batches,public.cz_b2_reminder_reads from service_role;
end $acl$;
create index cz_b2_obligation_member on public.cz_b2_obligations(cycle_id,member_id);
create index cz_b2_declaration_obligation on public.cz_b2_declarations(obligation_id);
create index cz_b2_cases_owner on public.cz_b2_cases(cycle_id,owner);
create function public.cz_b2_action(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare g public.cz_b1_groups%rowtype;c public.cz_b2_cycles%rowtype;o public.cz_b2_obligations%rowtype;d public.cz_b2_declarations%rowtype;k public.cz_b2_cases%rowtype;old public.cz_b1_receipts%rowtype;gid uuid;cid uuid;tid uuid;target uuid;amount bigint;obs bigint;why text;manager boolean;reviewer boolean;outj jsonb;mode text;kind text;pos int;part int;allocation jsonb;allocation_total bigint;batch uuid;cash public.cz_b2_cashboxes%rowtype;movement public.cz_b2_cash_movements%rowtype;count_row public.cz_b2_cash_counts%rowtype;period_row public.cz_b2_cash_periods%rowtype;balance bigint;business_day date:=(now() at time zone 'Africa/Douala')::date;period_end date;period_start date;dir text;sw public.cz_b2_turn_swaps%rowtype;f public.cz_b2_turns%rowtype;v public.cz_b2_turns%rowtype;
begin
 if p_request is null or not public.cz_b1_session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 if not exists(select 1 from public.cz_b1_profiles where id=p_actor and verified and phone_verified) then raise exception 'forbidden';end if;
 gid=(p_payload->>'group_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into g from public.cz_b1_groups where id=gid and state='active' for update;
 if not found or not exists(select 1 from public.cz_b1_memberships where group_id=gid and member_id=p_actor and active) then raise exception 'forbidden';end if;
 manager=g.creator=p_actor and exists(select 1 from public.cz_b1_profiles where id=p_actor and organizer);
 reviewer=exists(select 1 from public.cz_b1_mandates where group_id=gid and member_id=p_actor and state='accepted' and role='controller' and (expires_at is null or expires_at>now()));
 if p_action='b2_snapshot' then
 return jsonb_build_object('cycles',coalesce((select jsonb_agg((to_jsonb(x)-'decision_ballots'-'decision_electorate')||jsonb_build_object('electorate_count',jsonb_array_length(x.decision_electorate),'vote_count',(select count(*) from jsonb_object_keys(x.decision_ballots)),'own_vote',x.decision_ballots->>p_actor::text) order by x.created_at) from public.cz_b2_cycles x where x.group_id=gid),'[]'),
 'obligations',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0),'declared_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state in ('declared','justified','confirmed','contested')),0),'overdue',z.state='open' and x.due<business_day and coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0)<x.amount_xaf,'remaining_xaf',greatest(0,x.amount_xaf-coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0)),'days_late',case when z.state='open' and x.due<business_day and coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0)<x.amount_xaf then business_day-x.due else 0 end)) from public.cz_b2_obligations x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer or x.member_id=p_actor)),'[]'),
 'payment_batches',coalesce((select jsonb_agg((to_jsonb(x)-'reference_hash')||jsonb_build_object('allocation_count',a.n,'declared_xaf',a.declared,'confirmed_xaf',a.confirmed,'reconciled_xaf',a.reconciled,'expired_xaf',a.expired,'rejected_xaf',a.rejected,'reversed_xaf',a.reversed,'contested_xaf',a.contested,'unreconciled_xaf',a.confirmed-a.reconciled,'fully_reconciled',a.n>0 and a.reconciled=x.amount_xaf)) from public.cz_b2_payment_batches x join public.cz_b2_cycles z on z.id=x.cycle_id cross join lateral (select count(*) n,coalesce(sum(y.amount_xaf) filter(where y.state in ('declared','justified','confirmed','contested')),0) declared,coalesce(sum(y.amount_xaf) filter(where y.state='confirmed'),0) confirmed,coalesce(sum(y.amount_xaf) filter(where y.state='expired'),0) expired,coalesce(sum(y.amount_xaf) filter(where y.state='rejected'),0) rejected,coalesce(sum(y.amount_xaf) filter(where y.state='reversed'),0) reversed,coalesce(sum(y.amount_xaf) filter(where y.state='contested'),0) contested,coalesce(sum(y.amount_xaf) filter(where y.state='confirmed' and exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=y.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved')))),0) reconciled from public.cz_b2_declarations y where y.batch_id=x.id) a where z.group_id=gid and (manager or reviewer or x.actor=p_actor)),'[]'),
 'declarations',coalesce((select jsonb_agg((to_jsonb(x)-'reference_hash'-'sms_debit'-'sms_credit'-'receiver_notice_to'-'receiver_notice_at'-'receiver_notice_read_at'-'receiver_notice_revision'-'receiver_notice_kind')||jsonb_build_object('sms_debit_received',x.sms_debit is not null,'sms_credit_received',x.sms_credit is not null)) from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor)),'[]'),
 'ledger',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_ledger x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'reconciliation',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_reconciliation x join public.cz_b2_declarations y on y.id=x.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'turn_incidents',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_turn_incidents x join public.cz_b2_turns t on t.id=x.turn_id join public.cz_b2_cycles z on z.id=t.cycle_id where z.group_id=gid and (manager or reviewer or t.member_id=p_actor)),'[]'),
 'turns',coalesce((select jsonb_agg(to_jsonb(x)-'remittance_note'-'substitution_reason' order by x.position) from public.cz_b2_turns x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'turn_swaps',coalesce((select jsonb_agg(to_jsonb(x)-'reason' order by x.created_at) from public.cz_b2_turn_swaps x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'cases',coalesce((select jsonb_agg((to_jsonb(x)-'committee_ballots'-'committee_electorate')||jsonb_build_object('committee_members',case when x.owner=p_actor or x.reviewer=p_actor then x.committee_electorate else '[]'::jsonb end,'own_committee_vote',x.committee_ballots->p_actor::text,'committee_vote_count',(select count(*) from jsonb_object_keys(x.committee_ballots)),'scheduled_xaf',coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=x.id),0),'progress_xaf',coalesce((select sum(e.amount_xaf) from public.cz_b2_case_schedule q join public.cz_b2_case_events e on e.schedule_id=q.id where q.case_id=x.id and e.state='confirmed'),0),'financial_activity_enabled',false)) from public.cz_b2_cases x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (x.owner=p_actor or x.reviewer=p_actor or x.second_reviewer=p_actor or (x.committee_electorate ? p_actor::text) or (x.kind='goal' and ((x.goal_partner=p_actor and x.goal_partner_state in ('pending','accepted')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=x.id and gp.member_id=p_actor and gp.state in ('pending','accepted')))))),'[]'),
 'goal_partners',coalesce((select jsonb_agg(to_jsonb(x) order by x.offered_at,x.id) from public.cz_b2_goal_partners x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or x.member_id=p_actor)),'[]'),
 'case_schedule',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=x.id and e.state='confirmed'),0),'overdue',k1.state='recorded' and x.due<business_day and x.amount_xaf>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=x.id and e.state='confirmed'),0),'remaining_xaf',greatest(0,x.amount_xaf-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=x.id and e.state='confirmed'),0)))) from public.cz_b2_case_schedule x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or (k1.kind='goal' and x.contributor=p_actor and ((k1.goal_partner=p_actor and k1.goal_partner_state='accepted') or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k1.id and gp.member_id=p_actor and gp.state='accepted'))))),'[]'),
 'case_events',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_case_events x join public.cz_b2_case_schedule q on q.id=x.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or (k1.kind='goal' and q.contributor=p_actor and ((k1.goal_partner=p_actor and k1.goal_partner_state='accepted') or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k1.id and gp.member_id=p_actor and gp.state='accepted'))))),'[]'),
 'guarantors',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or x.member_id=p_actor)),'[]'),
 'discrepancy_events',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_discrepancy_events x join public.cz_b2_reconciliation r on r.id=x.reconciliation_id join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'evidence',coalesce((select jsonb_agg(to_jsonb(e)-'object_key'-'request_id') from public.cz_b2_evidence e join public.cz_b2_declarations y on y.id=e.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor)),'[]'),
 'documentary_accounts',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'cycle_id',b.cycle_id,'cashbox_id',b.id,'kind',x.kind,'amount_xaf',x.amount_xaf,'entry_date',x.entry_date,'debit',case when x.kind='reversal' then case when y.direction='in' then case y.kind when 'contribution' then 'contributions' when 'penalty' then 'penalties' when 'advance' then 'advances_received' else 'regularizations_received' end else 'cash_documentary' end when x.direction='in' then 'cash_documentary' else case x.kind when 'expense' then 'expenses' else 'restitutions' end end,'credit',case when x.kind='reversal' then case when y.direction='in' then 'cash_documentary' else case y.kind when 'expense' then 'expenses' else 'restitutions' end end when x.direction='out' then 'cash_documentary' else case x.kind when 'contribution' then 'contributions' when 'penalty' then 'penalties' when 'advance' then 'advances_received' else 'regularizations_received' end end,'source_id',coalesce(x.reverses_id,x.declaration_id,x.id),'actor',x.actor,'approved_by',x.approved_by,'custody',false) order by x.entry_date,x.id) from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id join public.cz_b2_cycles z on z.id=b.cycle_id left join public.cz_b2_cash_movements y on y.id=x.reverses_id where z.group_id=gid and x.state='confirmed' and (manager or reviewer or b.responsible=p_actor)),'[]'),
 'conditional_reports',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_conditional_reports x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'closure_reports',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_closure_reports x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'summaries',coalesce((select jsonb_agg(jsonb_build_object('cycle_id',z.id,'expected_xaf',coalesce((select sum(b.amount_xaf) from public.cz_b2_obligations b where b.cycle_id=z.id),0),'declared_xaf',coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=z.id and y.state in ('declared','justified','confirmed','contested')),0),'confirmed_xaf',coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=z.id and y.state='confirmed'),0),'reconciled_xaf',coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_reconciliation r on r.declaration_id=y.id where b.cycle_id=z.id and y.state='confirmed' and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))),0),'turns_remitted',(select count(*) from public.cz_b2_turns x where x.cycle_id=z.id and x.state='remitted'),'custody',false)) from public.cz_b2_cycles z where z.group_id=gid and (manager or reviewer)),'[]'),
 'cashboxes',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('documented_balance_xaf',coalesce((select sum(case when m.direction='in' then m.amount_xaf else -m.amount_xaf end) from public.cz_b2_cash_movements m where m.cashbox_id=x.id and m.state='confirmed'),0),'custody',false)) from public.cz_b2_cashboxes x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer or x.responsible=p_actor)),'[]'),
 'cash_movements',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.responsible=p_actor)),'[]'),
 'cash_counts',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cash_counts x join public.cz_b2_cashboxes b on b.id=x.cashbox_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.responsible=p_actor)),'[]'),
 'cash_periods',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cash_periods x join public.cz_b2_cashboxes b on b.id=x.cashbox_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.responsible=p_actor)),'[]'),
 'receiver_notices',coalesce((select jsonb_agg(jsonb_build_object('id',d1.id,'cycle_id',b.cycle_id,'payer_id',d1.actor,'batch_id',d1.batch_id,'amount_xaf',d1.amount_xaf,'method',d1.method,'reference_mask',d1.reference_mask,'kind',d1.receiver_notice_kind,'received_at',d1.receiver_notice_at,'revision',d1.receiver_notice_revision,'read',d1.receiver_notice_read_at is not null,'action_required',z.state='open' and d1.state in ('declared','justified','confirmed') and d1.sms_credit is null and (d1.method in ('mtn_momo','orange_money') or d1.state in ('declared','justified')) and not exists(select 1 from public.cz_b2_reconciliation rr where rr.declaration_id=d1.id),'payment_state',d1.state,'can_submit_credit',z.state='open' and z.closure_requested_by is null and d1.method in ('mtn_momo','orange_money') and d1.state in ('declared','justified','confirmed') and d1.sms_credit is null and not exists(select 1 from public.cz_b2_reconciliation rr where rr.declaration_id=d1.id)) order by d1.receiver_notice_at desc,d1.id) from public.cz_b2_declarations d1 join public.cz_b2_obligations b on b.id=d1.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and manager and d1.receiver_notice_to=p_actor and d1.receiver_notice_at is not null),'[]'),
 'reminders',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'cycle_id',b.cycle_id,'part_no',b.part_no,'due',b.due,'kind',b.kind,'remaining_xaf',b.amount_xaf-q.confirmed,'stage',q.stage,'read',exists(select 1 from public.cz_b2_reminder_reads rr where rr.obligation_id=b.id and rr.member_id=p_actor and rr.stage=q.stage and rr.revision=(select count(*) from public.cz_b2_ledger l join public.cz_b2_declarations d2 on d2.id=l.source_id where d2.obligation_id=b.id and l.kind='reversal'))) order by b.due,b.id) from public.cz_b2_obligations b join public.cz_b2_cycles z on z.id=b.cycle_id cross join lateral (select coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0) confirmed,case when b.due<business_day then 'overdue' when b.due=business_day then 'due' else 'upcoming' end stage) q where z.group_id=gid and z.state='open' and b.member_id=p_actor and b.due<=business_day+z.reminder_days and q.confirmed<b.amount_xaf),'[]'),
 'actor_id',p_actor,'manager',manager,'controller',reviewer,'custody',false);
 end if;
 if p_action='b2_case_summary' then
 select a.* into k from public.cz_b2_cases a join public.cz_b2_cycles z on z.id=a.cycle_id where a.id=(p_payload->>'id')::uuid and z.group_id=gid and a.kind in ('goal','loan') and (a.owner=p_actor or a.reviewer=p_actor);
 if not found then raise exception 'forbidden';end if;
 return jsonb_build_object('id',k.id,'cycle_id',k.cycle_id,'state',k.state,'currency','XAF','purpose','private_documentary_case','custody',false,'report',jsonb_build_object('kind',k.kind,'label',k.label,'target_xaf',k.amount_xaf,'due',k.due,'rules_version',(select rules_version from public.cz_b2_cycles where id=k.cycle_id),'duration_months',k.duration_months,'contract_version',k.contract_version,'conditions',k.loan_conditions,'cost_xaf',k.loan_cost_xaf,'commission_xaf',k.loan_commission_xaf,'recovery_terms',k.recovery_terms,'access_rule',k.goal_access_rule,'withdrawal_rule',k.goal_withdrawal_rule,'committee_result',k.committee_result,'financial_activity_enabled',false,'schedule',(select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'due',q.due,'amount_xaf',q.amount_xaf,'confirmed_xaf',coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0)) order by q.due),'[]') from public.cz_b2_case_schedule q where q.case_id=k.id),'participants',(select coalesce(jsonb_agg(jsonb_build_object('member_id',x.member_id,'role',x.role,'state',x.state)),'[]') from public.cz_b2_goal_partners x where x.case_id=k.id)));
 end if;
 if p_action='b2_receipt_register' then
 period_start=(p_payload->>'from_date')::date;period_end=(p_payload->>'through_date')::date;
 if period_start is null or period_end is null or period_start>period_end or period_end-period_start>366 then raise exception 'invalid period';end if;
 return jsonb_build_object('currency','XAF','purpose','tontine_contribution','custody',false,'from_date',period_start,'through_date',period_end,'rows',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'cycle_id',b.cycle_id,'member_id',b.member_id,'part_no',b.part_no,'due',b.due,'amount_xaf',x.amount_xaf,'state',x.state,'method',x.method,'reference_mask',x.reference_mask,'created_at',x.created_at,'verified_at',x.verified_at,'corrections',coalesce((select jsonb_agg(jsonb_build_object('kind',l.kind,'amount_xaf',l.amount_xaf,'created_at',l.created_at)) from public.cz_b2_ledger l where l.source_id=x.id),'[]')) order by x.created_at,x.id) from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor) and (x.created_at at time zone 'Africa/Douala')::date between period_start and period_end),'[]'));
 end if;
 if p_action='b2_receipt' then
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where x.id=(p_payload->>'id')::uuid and z.group_id=gid and (manager or reviewer or b.member_id=p_actor);
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 return jsonb_build_object('id',d.id,'group_id',gid,'cycle_id',o.cycle_id,'member_id',o.member_id,'part_no',o.part_no,'due',o.due,'currency','XAF','purpose','tontine_contribution','payment_timing',case when (d.created_at at time zone 'Africa/Douala')::date<o.due then 'anticipated' when (d.created_at at time zone 'Africa/Douala')::date=o.due then 'on_due_date' else 'after_due_date' end,'amount_xaf',d.amount_xaf,'method',d.method,'state',d.state,'sms_debit_received',d.sms_debit is not null,'sms_credit_received',d.sms_credit is not null,'sms_reconciled_at',d.sms_reconciled_at,'sms_reconciled_by',d.sms_reconciled_by,'expired_at',d.expired_at,'expired_by',d.expired_by,'expiry_note',d.expiry_note,'reference_mask',d.reference_mask,'actor',d.actor,'verifier',d.verifier,'created_at',d.created_at,'verified_at',d.verified_at,'custody',false,'batch_id',d.batch_id,'corrections',coalesce((select jsonb_agg(to_jsonb(l)) from public.cz_b2_ledger l where l.source_id=d.id),'[]'));
 end if;
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 if p_action='b2_cycle_create' then
 if not manager then raise exception 'forbidden';end if;
 kind=nullif(p_payload->>'recurrence','');
 if kind is not null and (kind not in ('daily','weekly','monthly','quarterly','semiannual','annual') or kind is distinct from g.dossier->>'periodicity') then raise exception 'forbidden';end if;
 insert into public.cz_b2_cycles(group_id,label,mode,rules_version,unit_xaf,due,recurrence,calendar_anchor,nominal_due) values(gid,trim(p_payload->>'label'),p_payload->>'mode',g.version,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date,kind,case when kind is not null then (p_payload->>'due')::date end,(p_payload->>'due')::date) returning id into tid;
 elsif p_action='b2_cycle_next' then
 if not manager then raise exception 'forbidden';end if;
 select * into c from public.cz_b2_cycles where id=(p_payload->>'cycle_id')::uuid and group_id=gid and state='closed' and recurrence is not null for update;
 if not found or c.rules_version<>g.version or c.recurrence is distinct from g.dossier->>'periodicity' or exists(select 1 from public.cz_b2_cycles where previous_cycle_id=c.id) then raise exception 'forbidden';end if;
 if c.recurrence in ('daily','weekly') then period_end=coalesce(c.nominal_due,c.due)+case when c.recurrence='daily' then 1 else 7 end;
 else
 pos=case c.recurrence when 'monthly' then 1 when 'quarterly' then 3 when 'semiannual' then 6 else 12 end;
 period_start=(date_trunc('month',coalesce(c.nominal_due,c.due))+make_interval(months=>pos))::date;
 period_end=least(period_start+(extract(day from c.calendar_anchor)::int-1),(period_start+interval '1 month - 1 day')::date);
 end if;
 insert into public.cz_b2_cycles(group_id,label,mode,rules_version,unit_xaf,due,recurrence,calendar_anchor,nominal_due,previous_cycle_id,reminder_days,declaration_expiry_days) values(gid,trim(p_payload->>'label'),c.mode,g.version,c.unit_xaf,period_end,c.recurrence,c.calendar_anchor,period_end,c.id,c.reminder_days,c.declaration_expiry_days) returning id into tid;
 else
 cid=(p_payload->>'cycle_id')::uuid;
 select * into c from public.cz_b2_cycles where id=cid and group_id=gid for update;
 if not found or (c.state='closed' and p_action<>'b2_receiver_notice_read') then raise exception 'forbidden';end if;
 if c.closure_requested_by is not null and p_action not in ('b2_cycle_close','b2_cycle_close_cancel','b2_receiver_notice_read') then raise exception 'closure pending';end if;
 if c.decision_published_at is not null and p_action in ('b2_parts_set','b2_extra_obligation','b2_calendar_exception','b2_calendar_holiday','b2_reminder_policy','b2_expiry_policy','b2_turn_designate','b2_turn_plan_edit','b2_turn_plan_reopen') then raise exception 'decision frozen';end if;
 if p_action='b2_calendar_holiday' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is not null or c.nominal_due is null or c.recurrence is null or exists(select 1 from public.cz_b2_obligations where cycle_id=cid) or exists(select 1 from public.cz_b2_parts where cycle_id=cid and due_override is not null) then raise exception 'forbidden';end if;
 if not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:holiday_policy=next_open_day') then raise exception 'holiday policy missing';end if;
 period_end=c.nominal_due;
 if c.recurrence in ('daily','weekly') then period_start=c.nominal_due+case when c.recurrence='daily' then 1 else 7 end;else pos=case c.recurrence when 'monthly' then 1 when 'quarterly' then 3 when 'semiannual' then 6 else 12 end;period_start=(date_trunc('month',c.nominal_due)+make_interval(months=>pos))::date;period_start=least(period_start+(extract(day from c.calendar_anchor)::int-1),(period_start+interval '1 month - 1 day')::date);end if;
 while exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:holiday='||to_char(period_end,'YYYY-MM-DD')) loop
 period_end=period_end+1;if period_end>=period_start then raise exception 'holiday collision with next cycle';end if;
 end loop;
 if period_end=c.nominal_due or period_end=c.due then raise exception 'no holiday adjustment';end if;
 update public.cz_b2_cycles set due=period_end,calendar_exception_reason='Jour(s) non ouvré(s) inscrits au règlement',calendar_exception_by=p_actor,calendar_exception_at=now() where id=cid;tid=cid;
 elsif p_action='b2_calendar_exception' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is not null or c.nominal_due is null or c.recurrence is null or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 period_end=(p_payload->>'due')::date;
 -- Restrict one-off adjustments to the period after the nominal date, before the next nominal occurrence.
 if c.recurrence in ('daily','weekly') then period_start=c.nominal_due+case when c.recurrence='daily' then 1 else 7 end;else pos=case c.recurrence when 'monthly' then 1 when 'quarterly' then 3 when 'semiannual' then 6 else 12 end;period_start=(date_trunc('month',c.nominal_due)+make_interval(months=>pos))::date;period_start=least(period_start+(extract(day from c.calendar_anchor)::int-1),(period_start+interval '1 month - 1 day')::date);end if;
 if period_end is null or period_end<c.nominal_due or period_end>=period_start or period_end=c.due or exists(select 1 from public.cz_b2_obligations where cycle_id=cid) or exists(select 1 from public.cz_b2_parts where cycle_id=cid and due_override is not null) then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set due=period_end,calendar_exception_reason=trim(p_payload->>'reason'),calendar_exception_by=p_actor,calendar_exception_at=now() where id=cid;tid=cid;
 elsif p_action='b2_expiry_policy' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is not null then raise exception 'forbidden';end if;
 pos=nullif(p_payload->>'expiry_days','')::int;if pos is not null and pos not between 1 and 365 then raise exception 'forbidden';end if;
 select trim(split_part(x.rule,'=',2)) into why from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where split_part(trim(x.rule),'=',1)='COTIZ:B2:expiry_days';
 if why is not null then if why='disabled' then if pos is not null then raise exception 'expiry rule mismatch';end if;elsif why !~ '^[1-9][0-9]{0,2}
 update public.cz_b2_cycles set declaration_expiry_days=pos where id=cid;tid=cid;
 elsif p_action='b2_reminder_policy' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set reminder_days=(p_payload->>'reminder_days')::int where id=cid;tid=cid;
 elsif p_action='b2_extra_obligation' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.rules_version<>g.version then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'obligation_kind';why=trim(coalesce(p_payload->>'label',''));
 if kind not in ('special','exceptional','solidarity') or length(why) not between 2 and 120 or not exists(select 1 from public.cz_b2_parts p join public.cz_b1_memberships m on m.group_id=gid and m.member_id=p.member_id join public.cz_b1_profiles pp on pp.id=p.member_id where p.cycle_id=cid and p.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 select greatest(100,coalesce(max(b.part_no),100))+1 into pos from public.cz_b2_obligations b where b.cycle_id=cid and b.member_id=target;
 amount=(p_payload->>'amount_xaf')::bigint;if amount is null or amount not between 1 and 1000000000 or pos>200 then raise exception 'invalid amount';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due,kind,label) values(cid,target,pos,amount,(p_payload->>'due')::date,kind,why) returning id into tid;
 elsif p_action='b2_receiver_notice_read' then
 if not manager then raise exception 'forbidden';end if;
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and x.id=(p_payload->>'id')::uuid and x.receiver_notice_to=p_actor and x.receiver_notice_at is not null for update of x;
 if not found or d.receiver_notice_revision is distinct from (p_payload->>'revision')::int then raise exception 'conflict';end if;
 update public.cz_b2_declarations set receiver_notice_read_at=coalesce(receiver_notice_read_at,now()) where id=d.id;tid=d.id;
 elsif p_action='b2_reminder_read' then
 if c.state<>'open' then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations b where b.id=(p_payload->>'id')::uuid and b.cycle_id=cid and b.member_id=p_actor;
 if not found or o.due>business_day+c.reminder_days or o.amount_xaf<=coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state='confirmed'),0) then raise exception 'forbidden';end if;
 kind=case when o.due<business_day then 'overdue' when o.due=business_day then 'due' else 'upcoming' end;
 if p_payload->>'stage' is distinct from kind then raise exception 'conflict';end if;
 -- A new reversal creates a new immutable reminder revision; the existing group row lock serializes acknowledgement and reversal.
 insert into public.cz_b2_reminder_reads(obligation_id,member_id,stage,revision) values(o.id,p_actor,kind,(select count(*) from public.cz_b2_ledger l join public.cz_b2_declarations d2 on d2.id=l.source_id where d2.obligation_id=o.id and l.kind='reversal')) on conflict do nothing;tid=o.id;
 elsif p_action='b2_parts_set' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or exists(select 1 from public.cz_b2_turns x where x.cycle_id=cid) then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_parts(cycle_id,member_id,parts,unit_override_xaf,due_override) values(cid,target,(p_payload->>'parts')::int,nullif(p_payload->>'unit_override_xaf','')::bigint,nullif(p_payload->>'due_override','')::date) on conflict(cycle_id,member_id) do update set parts=excluded.parts,unit_override_xaf=excluded.unit_override_xaf,due_override=excluded.due_override;tid=cid;
 elsif p_action='b2_cycle_open' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or not exists(select 1 from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and p.verified and p.phone_verified)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and not exists(select 1 from public.cz_b2_parts p join public.cz_b1_memberships m on m.group_id=gid and m.member_id=p.member_id join public.cz_b1_profiles pp on pp.id=p.member_id where p.cycle_id=cid and p.member_id=b.member_id and m.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 -- Draw remains locked before specialist review. Do not bypass collective rules with a fixed draft.
 if g.dossier->>'beneficiary_method' in ('random','draw') or (g.dossier->>'beneficiary_method' in ('vote','conditional') and c.mode is distinct from g.dossier->>'beneficiary_method') then raise exception 'mode not approved';end if;
 if c.mode not in ('fixed','negotiated','vote','conditional') or (c.mode in ('vote','conditional') and (c.decision_finalized_at is null or c.decision_result->>'approved' is distinct from 'true' or c.decision_policy is distinct from g.dossier->>'meeting_vote_rules' or c.mode is distinct from g.dossier->>'beneficiary_method')) then raise exception 'mode not enabled';end if;
 if c.mode='conditional' and exists(select 1 from public.cz_b2_parts cp join public.cz_b2_obligations b on b.member_id=cp.member_id join public.cz_b2_cycles z on z.id=b.cycle_id where cp.cycle_id=cid and z.group_id=gid and z.id<>cid and z.state='open' and b.due<business_day and b.amount_xaf>coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y where y.obligation_id=b.id and y.state='confirmed'),0)) then raise exception 'eligibility changed';end if;
 if c.mode='vote' and c.decision_electorate is distinct from (select coalesce(jsonb_agg(m.member_id::text order by m.member_id),'[]'::jsonb) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.active and pp.verified and pp.phone_verified) then raise exception 'electorate changed';end if;
 if c.plan_approved_by is null or c.plan_approved_by=p_actor or not exists(select 1 from public.cz_b1_mandates m join public.cz_b1_memberships mm on mm.group_id=m.group_id and mm.member_id=m.member_id join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=c.plan_approved_by and m.id=c.plan_mandate_id and m.role='controller' and m.state='accepted' and (m.expires_at is null or m.expires_at>now()) and mm.active and pp.verified and pp.phone_verified) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan not approved';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due,kind) select cid,x.member_id,i,coalesce(x.unit_override_xaf,c.unit_xaf),coalesce(x.due_override,c.due),case when x.unit_override_xaf is null then 'ordinary' else 'variable' end from public.cz_b2_parts x cross join lateral generate_series(1,x.parts) i where x.cycle_id=cid;
 update public.cz_b2_cycles set state='open' where id=cid;tid=cid;
 elsif p_action='b2_declare_grouped' then
 if c.state<>'open' or jsonb_typeof(p_payload->'allocations') is distinct from 'array' then raise exception 'forbidden';end if;
 if jsonb_array_length(p_payload->'allocations') not between 2 and 100 then raise exception 'invalid amount';end if;
 if (select count(distinct x->>'obligation_id') from jsonb_array_elements(p_payload->'allocations') x)<>jsonb_array_length(p_payload->'allocations') then raise exception 'conflict';end if;
 perform pg_advisory_xact_lock(hashtextextended('cotiz-b2-ref:'||(p_payload->>'method')||':'||(p_payload->>'reference_hash'),1));
 if exists(select 1 from public.cz_b2_declarations x where x.method=p_payload->>'method' and x.reference_hash=p_payload->>'reference_hash') or exists(select 1 from public.cz_b2_payment_batches x where x.method=p_payload->>'method' and x.reference_hash=p_payload->>'reference_hash') then raise exception 'conflict';end if;
 allocation_total=0;
 for allocation in select value from jsonb_array_elements(p_payload->'allocations') loop
  select * into o from public.cz_b2_obligations where id=(allocation->>'obligation_id')::uuid and cycle_id=cid;
  if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
  amount=(allocation->>'amount_xaf')::bigint;
  if amount is null or amount<=0 or amount>1000000000 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
  allocation_total=allocation_total+amount;
 end loop;
 if allocation_total is distinct from (p_payload->>'amount_xaf')::bigint or allocation_total>1000000000 then raise exception 'invalid amount';end if;
 insert into public.cz_b2_payment_batches(cycle_id,actor,amount_xaf,method,reference_hash,reference_mask) values(cid,p_actor,allocation_total,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into batch;
 for allocation in select value from jsonb_array_elements(p_payload->'allocations') loop
  insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask,batch_id) values((allocation->>'obligation_id')::uuid,p_actor,(allocation->>'amount_xaf')::bigint,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask',batch);
 end loop;tid=batch;
 update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_revision=1,receiver_notice_kind='declaration' where batch_id=batch and actor<>g.creator;
 elsif p_action in ('b2_declare','b2_proof','b2_confirm','b2_contest','b2_contest_reopen','b2_reject','b2_expire','b2_reverse','b2_reconcile','b2_sms_debit','b2_sms_credit','b2_sms_reconcile') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action='b2_declare' then
 select * into o from public.cz_b2_obligations where id=(p_payload->>'obligation_id')::uuid and cycle_id=cid;
 if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
 perform pg_advisory_xact_lock(hashtextextended('cotiz-b2-ref:'||(p_payload->>'method')||':'||(p_payload->>'reference_hash'),1));
 if exists(select 1 from public.cz_b2_payment_batches x where x.method=p_payload->>'method' and x.reference_hash=p_payload->>'reference_hash') then raise exception 'conflict';end if;
 insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask) values(o.id,p_actor,amount,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into tid;
 if p_actor<>g.creator then update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_revision=1,receiver_notice_kind='declaration' where id=tid;end if;
 else
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where x.id=(p_payload->>'id')::uuid and b.cycle_id=cid for update of x;
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 tid=d.id;why=case when p_action in ('b2_sms_debit','b2_sms_credit') then 'Documentary SMS evidence' else trim(coalesce(p_payload->>'reason','')) end;
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action in ('b2_sms_debit','b2_sms_credit') then
 if d.state not in ('declared','justified','confirmed') or d.method not in ('mtn_momo','orange_money') or p_payload->>'method' is distinct from d.method or p_payload->>'reference_hash' is distinct from d.reference_hash or (p_payload->>'amount_xaf')::bigint is distinct from (case when d.batch_id is null then d.amount_xaf else (select x.amount_xaf from public.cz_b2_payment_batches x where x.id=d.batch_id and x.cycle_id=cid and x.actor=d.actor) end) or length(coalesce(p_payload->>'sms_hash',''))<>64 or p_payload->>'provenance' is distinct from 'voluntary_share' then raise exception 'forbidden';end if;
 select trim(split_part(x.rule,'=',2)) into why from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where split_part(trim(x.rule),'=',1)=case d.method when 'mtn_momo' then 'COTIZ:B2:sms_mtn' else 'COTIZ:B2:sms_orange' end;
 if why is null or why !~ '^237[0-9]{9}$' or c.rules_version<>g.version then raise exception 'recipient rule missing';end if;
 if p_payload->>'merchant_hash' is not null and p_payload->>'merchant_hash' is distinct from encode(sha256(convert_to(why,'UTF8')),'hex') then raise exception 'recipient mismatch';end if;
 if p_payload->>'occurred_at' is not null and (p_payload->>'occurred_at')::timestamptz>now()+interval '5 minutes' then raise exception 'future evidence';end if;
 if d.batch_id is not null and exists(select 1 from public.cz_b2_declarations x where x.batch_id=d.batch_id and (x.state not in ('declared','justified','confirmed') or (p_action='b2_sms_debit' and x.sms_debit is not null) or (p_action='b2_sms_credit' and x.sms_credit is not null))) then raise exception 'batch proof conflict';end if;
 outj=jsonb_build_object('batch_id',d.batch_id,'actor',p_actor,'hash',p_payload->>'sms_hash','payer_hash',p_payload->>'payer_hash','merchant_hash',p_payload->>'merchant_hash','occurred_at',p_payload->>'occurred_at','received_at',now());
 if p_action='b2_sms_debit' then
 if o.member_id<>p_actor or d.actor<>p_actor or d.sms_debit is not null then raise exception 'forbidden';end if;
 update public.cz_b2_declarations set sms_debit=outj,receiver_notice_to=case when actor<>g.creator then g.creator end,receiver_notice_at=case when actor<>g.creator then now() end,receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='sms_debit' where id=tid or (d.batch_id is not null and batch_id=d.batch_id);
 else
 if not manager or d.actor=p_actor or d.sms_credit is not null then raise exception 'forbidden';end if;
 update public.cz_b2_declarations set sms_credit=outj where id=tid or (d.batch_id is not null and batch_id=d.batch_id);
 end if;
 elsif p_action='b2_sms_reconcile' then
 if not reviewer or p_actor=d.actor or p_actor=d.verifier or d.state<>'confirmed' or d.sms_debit is null or d.sms_credit is null or d.sms_debit->>'actor'=d.sms_credit->>'actor' or d.sms_credit->>'actor'=p_actor::text or d.sms_debit->>'hash'=d.sms_credit->>'hash' or c.rules_version<>g.version then raise exception 'forbidden';end if;
 select trim(split_part(x.rule,'=',2)) into kind from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where split_part(trim(x.rule),'=',1)=case d.method when 'mtn_momo' then 'COTIZ:B2:sms_mtn' else 'COTIZ:B2:sms_orange' end;
 if kind is null or kind !~ '^237[0-9]{9}$' or coalesce(d.sms_debit->>'merchant_hash',d.sms_credit->>'merchant_hash') is distinct from encode(sha256(convert_to(kind,'UTF8')),'hex') or (d.sms_debit->>'merchant_hash' is not null and d.sms_credit->>'merchant_hash' is not null and d.sms_debit->>'merchant_hash'<>d.sms_credit->>'merchant_hash') or (d.sms_debit->>'payer_hash' is not null and d.sms_credit->>'payer_hash' is not null and d.sms_debit->>'payer_hash'<>d.sms_credit->>'payer_hash') then raise exception 'sms pair mismatch';end if;
 if d.sms_debit->>'occurred_at' is not null and d.sms_credit->>'occurred_at' is not null and abs(extract(epoch from ((d.sms_debit->>'occurred_at')::timestamptz-(d.sms_credit->>'occurred_at')::timestamptz)))>300 then raise exception 'sms date mismatch';end if;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=(d.sms_credit->>'actor')::uuid and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,d.amount_xaf,'matched',p_actor,'Double SMS documentaire : '||why);
 update public.cz_b2_declarations set sms_reconciled_at=now(),sms_reconciled_by=p_actor where id=tid;
 elsif p_action='b2_proof' and o.member_id=p_actor and d.state='declared' then update public.cz_b2_declarations set state='justified',proof_note=why,receiver_notice_to=case when actor<>g.creator then g.creator end,receiver_notice_at=case when actor<>g.creator then now() end,receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='proof' where id=tid;
 elsif p_action='b2_confirm' and (manager or reviewer) and d.actor<>p_actor and d.state='justified' then
 update public.cz_b2_declarations set state='confirmed',verifier=p_actor,verified_at=now() where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'confirmation','documented_receipts','contributions',d.amount_xaf,p_actor,why);
 elsif p_action='b2_contest' and o.member_id=p_actor and d.state in ('declared','justified') then update public.cz_b2_declarations set state='contested',contest_note=why,contest_at=now(),contest_resolved_at=null,contest_resolved_by=null,contest_resolution_note=null where id=tid;
 elsif p_action='b2_contest_reopen' and reviewer and d.actor<>p_actor and d.state='contested' then update public.cz_b2_declarations set state='declared',proof_note=null,sms_debit=null,sms_credit=null,receiver_notice_to=case when actor<>g.creator then g.creator end,receiver_notice_at=case when actor<>g.creator then now() end,receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='reopened',contest_resolved_at=now(),contest_resolved_by=p_actor,contest_resolution_note=why where id=tid;
 elsif p_action='b2_reject' and (manager or reviewer) and d.actor<>p_actor and d.state in ('justified','contested','declared') then update public.cz_b2_declarations set state='rejected',verifier=p_actor,verified_at=now(),contest_resolved_at=case when d.state='contested' then now() else d.contest_resolved_at end,contest_resolved_by=case when d.state='contested' then p_actor else d.contest_resolved_by end,contest_resolution_note=case when d.state='contested' then why else d.contest_resolution_note end where id=tid;
 elsif p_action='b2_expire' and reviewer and d.actor<>p_actor and d.state='declared' and d.sms_debit is null and d.sms_credit is null and c.declaration_expiry_days is not null and (d.created_at at time zone 'Africa/Douala')::date+c.declaration_expiry_days<=business_day and not exists(select 1 from public.cz_b2_evidence e where e.declaration_id=d.id) then
 update public.cz_b2_declarations set state='expired',expired_by=p_actor,expired_at=now(),expiry_note=why where id=tid;
 elsif p_action='b2_reverse' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' and not exists(select 1 from public.cz_b2_cash_movements x where x.declaration_id=d.id and (x.state='pending' or (x.state='confirmed' and not exists(select 1 from public.cz_b2_cash_movements y where y.reverses_id=x.id and y.state='confirmed')))) then
 update public.cz_b2_declarations set state='reversed' where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'reversal','contributions','documented_receipts',d.amount_xaf,p_actor,why);
 elsif p_action='b2_reconcile' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 obs=(p_payload->>'observed_xaf')::bigint;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,why);
 else raise exception 'forbidden';end if;
 end if;
 elsif p_action='b2_statement_import' then
 if not reviewer or c.state<>'open' or jsonb_typeof(p_payload->'entries') is distinct from 'array' or jsonb_array_length(p_payload->'entries') not between 1 and 100 then raise exception 'forbidden';end if;
 if (select count(distinct a->>'id') from jsonb_array_elements(p_payload->'entries') a)<>jsonb_array_length(p_payload->'entries') then raise exception 'duplicate declaration';end if;
 for allocation in select value from jsonb_array_elements(p_payload->'entries') loop
 select dd.* into d from public.cz_b2_declarations dd join public.cz_b2_obligations bb on bb.id=dd.obligation_id where dd.id=(allocation->>'id')::uuid and bb.cycle_id=cid and dd.state='confirmed';
 if not found or d.actor=p_actor or d.verifier=p_actor or allocation->>'reference_hash' is distinct from d.reference_hash then raise exception 'forbidden';end if;
 obs=(allocation->>'observed_xaf')::bigint;period_end=(allocation->>'statement_date')::date;
 if obs is null or obs not between 0 and 1000000000 or period_end is null or period_end>business_day or length(trim(coalesce(allocation->>'proof_note',''))) not between 3 and 250 then raise exception 'invalid statement';end if;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(d.id,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,'Relevé '||period_end::text||' : '||trim(allocation->>'proof_note'));
 end loop;tid=cid;
 elsif p_action='b2_turn_designate' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated','vote','conditional') then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;pos=(p_payload->>'position')::int;part=(p_payload->>'part_no')::int;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid and member_id=target and part between 1 and parts) or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values(cid,pos,target,part) returning id into tid;
 elsif p_action='b2_turn_plan_reopen' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is null or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set plan_approved_by=null,plan_approved_at=null,plan_mandate_id=null where id=cid;tid=cid;
 elsif p_action='b2_turn_plan_edit' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated','vote','conditional') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid;
 if not found then raise exception 'forbidden';end if;
 pos=(p_payload->>'position')::int;if pos is null or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) or pos=f.position then raise exception 'forbidden';end if;
 select * into v from public.cz_b2_turns where cycle_id=cid and position=pos;
 if v.id is not null then update public.cz_b2_turns set position=(select max(x.position)+1 from public.cz_b2_turns x where x.cycle_id=cid) where id=f.id;update public.cz_b2_turns set position=f.position where id=v.id;end if;
 update public.cz_b2_turns set position=pos where id=f.id;tid=f.id;
 elsif p_action='b2_decision_publish' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is not null or c.decision_published_at is not null or c.mode not in ('vote','conditional') or c.mode is distinct from g.dossier->>'beneficiary_method' then raise exception 'forbidden';end if;
 why=g.dossier->>'meeting_vote_rules';
 if (c.mode='vote' and coalesce(why,'') !~ '^COTIZ:B2:quorum=([1-9]|[1-9][0-9]|100);majority=([1-9]|[1-9][0-9]|100)(;scope=individual)?$') or (c.mode='conditional' and why is distinct from 'COTIZ:B2:condition=no_overdue') then raise exception 'rule not approved';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) or exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and pp.verified and pp.phone_verified)) then raise exception 'plan incomplete';end if;
 if c.mode='conditional' and exists(select 1 from public.cz_b2_parts cp join public.cz_b2_obligations b on b.member_id=cp.member_id join public.cz_b2_cycles z on z.id=b.cycle_id where cp.cycle_id=cid and z.group_id=gid and z.id<>cid and z.state='open' and b.due<business_day and b.amount_xaf>coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y where y.obligation_id=b.id and y.state='confirmed'),0)) then raise exception 'ineligible parts';end if;
 outj=(select coalesce(jsonb_agg(m.member_id::text order by m.member_id),'[]'::jsonb) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.active and pp.verified and pp.phone_verified);if c.mode='vote' and jsonb_array_length(outj)<2 then raise exception 'electorate incomplete';end if;
 update public.cz_b2_cycles set decision_policy=why,decision_electorate=case when c.mode='vote' then outj else '[]'::jsonb end,decision_published_at=now() where id=cid;tid=cid;
 elsif p_action='b2_decision_vote_individual' then
 if c.state<>'draft' or c.mode<>'vote' or c.rules_version<>g.version or c.decision_policy not like '%;scope=individual' or c.decision_published_at is null or c.decision_finalized_at is not null or not (c.decision_electorate ? p_actor::text) or c.decision_ballots ? p_actor::text or jsonb_typeof(p_payload->'votes') is distinct from 'array' then raise exception 'forbidden';end if;
 if jsonb_array_length(p_payload->'votes')<>(select count(*) from public.cz_b2_turns where cycle_id=cid) or (select count(distinct x->>'id') from jsonb_array_elements(p_payload->'votes') x)<>jsonb_array_length(p_payload->'votes') or exists(select 1 from jsonb_array_elements(p_payload->'votes') x where coalesce(x->>'state','') not in ('yes','no','abstain') or not exists(select 1 from public.cz_b2_turns t where t.id=(x->>'id')::uuid and t.cycle_id=cid)) then raise exception 'incomplete ballot';end if;
 update public.cz_b2_cycles set decision_ballots=decision_ballots||jsonb_build_object(p_actor::text,(select jsonb_object_agg(x->>'id',x->>'state') from jsonb_array_elements(p_payload->'votes') x)) where id=cid;tid=cid;
 elsif p_action='b2_decision_vote' then
 if c.state<>'draft' or c.mode<>'vote' or c.rules_version<>g.version or c.decision_policy like '%;scope=individual' or c.decision_published_at is null or c.decision_finalized_at is not null or not (c.decision_electorate ? p_actor::text) or c.decision_ballots ? p_actor::text or coalesce(p_payload->>'state','') not in ('yes','no','abstain') then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set decision_ballots=c.decision_ballots||jsonb_build_object(p_actor::text,p_payload->>'state') where id=cid;tid=cid;
 elsif p_action='b2_decision_finalize' then
 if not reviewer or manager or c.state<>'draft' or c.rules_version<>g.version or c.decision_published_at is null or c.decision_finalized_at is not null or c.decision_policy is distinct from g.dossier->>'meeting_vote_rules' then raise exception 'forbidden';end if;
 if c.mode='vote' then
 if c.decision_electorate is distinct from (select coalesce(jsonb_agg(m.member_id::text order by m.member_id),'[]'::jsonb) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.active and pp.verified and pp.phone_verified) then raise exception 'electorate changed';end if;
 pos=jsonb_array_length(c.decision_electorate);
 if c.decision_policy like '%;scope=individual' then
 select count(*) into part from jsonb_each(c.decision_ballots);
 if part*100<pos*(substring(c.decision_policy from 'quorum=([0-9]+)'))::int then raise exception 'quorum not reached';end if;
 outj='[]'::jsonb;
 for allocation in select jsonb_build_object('id',t.id,'position',t.position) from public.cz_b2_turns t where t.cycle_id=cid order by t.position loop
 select count(*) filter(where v.value->>(allocation->>'id')='yes'),count(*) filter(where v.value->>(allocation->>'id')='no') into amount,obs from jsonb_each(c.decision_ballots) v;
 outj=outj||jsonb_build_array(allocation||jsonb_build_object('yes',amount,'no',obs,'abstain',part-amount-obs,'approved',amount+obs>0 and amount>obs and amount*100>=(amount+obs)*(substring(c.decision_policy from 'majority=([0-9]+)'))::int));
 end loop;
 outj=jsonb_build_object('approved',jsonb_array_length(outj)>0 and not exists(select 1 from jsonb_array_elements(outj) x where x->>'approved' is distinct from 'true'),'scope','individual','electorate',pos,'participation',part,'by_turn',outj);
 else
 select count(*),count(*) filter(where value='yes'),count(*) filter(where value='no') into part,amount,obs from jsonb_each_text(c.decision_ballots);
 if part*100<pos*(substring(c.decision_policy from 'quorum=([0-9]+)'))::int then raise exception 'quorum not reached';end if;
 outj=jsonb_build_object('approved',amount+obs>0 and amount>obs and amount*100>=(amount+obs)*(substring(c.decision_policy from 'majority=([0-9]+)'))::int,'electorate',pos,'participation',part,'yes',amount,'no',obs,'abstain',part-amount-obs);
 end if;
 elsif c.mode='conditional' then
 if exists(select 1 from public.cz_b2_parts cp join public.cz_b2_obligations b on b.member_id=cp.member_id join public.cz_b2_cycles z on z.id=b.cycle_id where cp.cycle_id=cid and z.group_id=gid and z.id<>cid and z.state='open' and b.due<business_day and b.amount_xaf>coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y where y.obligation_id=b.id and y.state='confirmed'),0)) then raise exception 'ineligible parts';end if;
 outj=jsonb_build_object('approved',true,'criterion','no_overdue','checked_on',business_day);
 else raise exception 'forbidden';end if;
 update public.cz_b2_cycles set decision_finalized_at=now(),decision_result=outj where id=cid;tid=cid;
 elsif p_action='b2_turn_plan_approve' then
 if not reviewer or manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated','vote','conditional') or c.rules_version<>g.version or (c.mode in ('vote','conditional') and (c.decision_finalized_at is null or c.decision_result->>'approved' is distinct from 'true')) then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan incomplete';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set plan_approved_by=p_actor,plan_approved_at=now(),plan_mandate_id=(select m.id from public.cz_b1_mandates m where m.group_id=gid and m.member_id=p_actor and m.role='controller' and m.state='accepted' and (m.expires_at is null or m.expires_at>now()) order by m.id limit 1) where id=cid;tid=cid;
 elsif p_action in ('b2_swap_propose','b2_swap_decide','b2_swap_approve') then
 if c.state<>'open' or c.mode<>'negotiated' then raise exception 'forbidden';end if;
 if p_action='b2_swap_propose' then
 select * into f from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'first_turn')::uuid and state='designated';
 select * into v from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'second_turn')::uuid and state='designated';
 if f.id is null or v.id is null or f.member_id=v.member_id or p_actor not in (f.member_id,v.member_id) or f.deferral_state in ('pending','approved') or v.deferral_state in ('pending','approved') or f.substitution_state in ('pending','consented','approved') or v.substitution_state in ('pending','consented','approved') then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_turn_swaps x where x.cycle_id=cid and x.state='pending' and (x.first_turn in (f.id,v.id) or x.second_turn in (f.id,v.id))) then raise exception 'conflict';end if;
 insert into public.cz_b2_turn_swaps(cycle_id,first_turn,second_turn,first_member,second_member,first_position,second_position,proposer,first_consent,second_consent,reason) values(cid,f.id,v.id,f.member_id,v.member_id,f.position,v.position,p_actor,f.member_id=p_actor,v.member_id=p_actor,trim(p_payload->>'reason')) returning id into tid;
 else
 select * into sw from public.cz_b2_turn_swaps where id=(p_payload->>'id')::uuid and cycle_id=cid and state='pending' for update;
 if not found then raise exception 'forbidden';end if;tid=sw.id;
 select * into f from public.cz_b2_turns where id=sw.first_turn and cycle_id=cid and state='designated';
 select * into v from public.cz_b2_turns where id=sw.second_turn and cycle_id=cid and state='designated';
 if p_action='b2_swap_decide' then
 if p_actor not in (sw.first_member,sw.second_member) or p_payload->>'state' not in ('consented','refused') then raise exception 'forbidden';end if;
 if p_payload->>'state'='refused' then update public.cz_b2_turn_swaps set state='refused',decided_at=now() where id=tid;
 else
 if f.id is null or v.id is null or f.position<>sw.first_position or v.position<>sw.second_position then raise exception 'conflict';end if;
 update public.cz_b2_turn_swaps set first_consent=first_consent or p_actor=first_member,second_consent=second_consent or p_actor=second_member where id=tid;
 end if;
 else
 if not reviewer or p_actor in (sw.first_member,sw.second_member) or not sw.first_consent or not sw.second_consent or f.id is null or v.id is null or f.position<>sw.first_position or v.position<>sw.second_position then raise exception 'forbidden';end if;
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (sw.first_member,sw.second_member) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 -- Spare position is transaction-local; no observer sees intermediate state.
 update public.cz_b2_turns set position=(select max(x.position)+1 from public.cz_b2_turns x where x.cycle_id=cid) where id=f.id;
 update public.cz_b2_turns set position=sw.first_position where id=v.id;
 update public.cz_b2_turns set position=sw.second_position where id=f.id;
 update public.cz_b2_turn_swaps set state='approved',approved_by=p_actor,decided_at=now() where id=tid;
 end if;
 end if;
 elsif p_action in ('b2_substitute_request','b2_substitute_decide','b2_substitute_review') then
 if c.state<>'open' or c.rules_version<>g.version or c.mode not in ('fixed','negotiated') or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:substitution=consent') then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' for update;
 if not found or f.deferral_state in ('pending','approved') or exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=f.id or x.second_turn=f.id)) then raise exception 'forbidden';end if;
 if p_action='b2_substitute_request' then
 target=(p_payload->>'member_id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if f.member_id<>p_actor or f.substitution_state is not null or target is null or target=p_actor or length(why) not between 3 and 250 or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_turns set substitute_member=target,substitution_state='pending',substitution_reason=why,substitution_requested_at=now() where id=f.id;
 elsif p_action='b2_substitute_decide' then
 if f.substitute_member is distinct from p_actor or f.substitution_state is distinct from 'pending' or coalesce(p_payload->>'state','') not in ('consented','refused') then raise exception 'forbidden';end if;
 update public.cz_b2_turns set substitution_state=p_payload->>'state',substitution_decided_at=now() where id=f.id;
 else
 if not reviewer or p_actor in (f.member_id,f.substitute_member) or f.substitution_state is distinct from 'consented' or coalesce(p_payload->>'state','') not in ('approved','refused') or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=f.substitute_member and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_turns set substitution_state=p_payload->>'state',substitution_reviewed_by=p_actor,substitution_reviewed_at=now() where id=f.id;
 end if;tid=f.id;
 elsif p_action in ('b2_turn_defer_request','b2_turn_defer_review') then
 if c.state<>'open' or c.mode not in ('fixed','negotiated') then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' for update;
 if not found or f.substitution_state in ('pending','consented','approved') or exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=f.id or x.second_turn=f.id)) then raise exception 'forbidden';end if;
 why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action='b2_turn_defer_request' then
 if f.member_id<>p_actor or f.deferral_state in ('pending','approved') or (p_payload->>'due') is null or (p_payload->>'due')::date<=business_day then raise exception 'forbidden';end if;
 update public.cz_b2_turns set deferral_date=(p_payload->>'due')::date,deferral_state='pending',deferral_requested_by=p_actor,deferral_requested_at=now(),deferral_reviewed_by=null,deferral_reviewed_at=null where id=f.id;
 else
 if not reviewer or f.member_id=p_actor or f.deferral_state is distinct from 'pending' or coalesce(p_payload->>'state','') not in ('approved','refused') or (p_payload->>'state'='approved' and f.deferral_date<=business_day) then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=f.member_id and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_turns set deferral_state=p_payload->>'state',deferral_reviewed_by=p_actor,deferral_reviewed_at=now() where id=f.id;
 end if;tid=f.id;
 elsif p_action='b2_turn_incident_report' then
 if c.state<>'open' or c.mode='random' or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:incident_hold=yes') then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' for update;
 if not found or not (manager or f.member_id=p_actor) or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 insert into public.cz_b2_turn_incidents(turn_id,reported_by,category,reason) values(f.id,p_actor,p_payload->>'incident_kind',trim(p_payload->>'reason')) returning id into tid;
 elsif p_action='b2_turn_incident_review' then
 if not reviewer or manager or c.state<>'open' or c.mode='random' or c.rules_version<>g.version or coalesce(p_payload->>'state','') not in ('hold','cleared') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_turn_incidents x set state=p_payload->>'state',reviewed_by=p_actor,reviewed_at=now(),review_note=trim(p_payload->>'reason') from public.cz_b2_turns t where x.id=(p_payload->>'id')::uuid and x.turn_id=t.id and t.cycle_id=cid and t.member_id<>p_actor and x.reported_by<>p_actor and x.state='pending' and (p_payload->>'state'='hold' or x.category in ('unavailable','other')) returning x.id into tid;
 -- A death/incapacity hold is not a mandate to substitute the beneficiary; no automatic clearance.
 elsif p_action='b2_turn_remit' then
 if not reviewer or c.state<>'open' then raise exception 'forbidden';end if;why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 update public.cz_b2_turns set state='remitted',remittance_note=why,remittance_by=p_actor,remitted_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' and member_id<>p_actor and (substitution_state is null or substitution_state in ('approved','refused')) and (substitution_state is distinct from 'approved' or (substitute_member<>p_actor and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=cz_b2_turns.substitute_member and m.active and pp.verified and pp.phone_verified))) and not exists(select 1 from public.cz_b2_turn_incidents x where x.turn_id=cz_b2_turns.id and x.state in ('pending','hold')) and deferral_state is distinct from 'pending' and (deferral_state is distinct from 'approved' or deferral_date<=business_day) and not exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=cz_b2_turns.id or x.second_turn=cz_b2_turns.id)) returning id into tid;
 elsif p_action='b2_turn_ack' then
 if c.state<>'open' then raise exception 'forbidden';end if;
 update public.cz_b2_turns set acknowledged_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and (case when substitution_state='approved' then substitute_member else member_id end)=p_actor and state='remitted' and acknowledged_at is null returning id into tid;
 elsif p_action='b2_goal_add_participant' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and kind='goal' and owner=p_actor and state='draft' for update;
 if not found or k.goal_access_rule is null or k.goal_withdrawal_rule is null then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'partner_role';
 if target is null or target=k.owner or target=k.reviewer or target=k.goal_partner or kind is null or kind not in ('contributor','beneficiary','both') or not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=target and mm.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_goal_partners(case_id,member_id,role) values(k.id,target,kind) returning id into tid;
 elsif p_action='b2_goal_participant_decide' then
 select k1.* into k from public.cz_b2_goal_partners x join public.cz_b2_cases k1 on k1.id=x.case_id where x.id=(p_payload->>'id')::uuid and x.member_id=p_actor and k1.cycle_id=cid and k1.state='draft' for update of k1;
 if not found then raise exception 'forbidden';end if;
 update public.cz_b2_goal_partners set state=p_payload->>'state',decided_at=now() where id=(p_payload->>'id')::uuid and ((state='pending' and p_payload->>'state' in ('accepted','refused')) or (state='accepted' and p_payload->>'state'='withdrawn' and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.contributor=p_actor))) returning id into tid;
 elsif p_action='b2_case_committee_publish' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and owner=p_actor and kind in ('loan','solidarity') and state='draft' and committee_published_at is null for update;
 if not found or c.rules_version<>g.version or k.reviewer is null or jsonb_typeof(p_payload->'members') is distinct from 'array' then raise exception 'forbidden';end if;
 select trim(x.rule) into why from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where split_part(trim(x.rule),'=',1)=case k.kind when 'loan' then 'COTIZ:B2:loan_committee' else 'COTIZ:B2:solidarity_committee' end;
 if coalesce(why,'') !~ '^COTIZ:B2:(loan|solidarity)_committee=([1-9]|[1-9][0-9]|100),([1-9]|[1-9][0-9]|100)
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a documentary dossier.
 batch=nullif(p_payload->>'second_reviewer','')::uuid;
 if kind='solidarity' then
  if target is null or batch is null or batch in (target,p_actor) or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 elsif batch is not null then raise exception 'forbidden';end if;
 if kind<>'goal' and nullif(p_payload->>'category','') is not null or kind<>'loan' and (nullif(p_payload->>'duration_months','') is not null or nullif(p_payload->>'contract_version','') is not null or nullif(p_payload->>'loan_conditions','') is not null or nullif(p_payload->>'loan_cost_xaf','') is not null or nullif(p_payload->>'loan_commission_xaf','') is not null or nullif(p_payload->>'recovery_terms','') is not null) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due,category,duration_months,contract_version,loan_conditions,loan_cost_xaf,loan_commission_xaf,recovery_terms,second_reviewer,solidarity_category,goal_access_rule,goal_withdrawal_rule) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date,nullif(p_payload->>'category',''),nullif(p_payload->>'duration_months','')::int,nullif(p_payload->>'contract_version',''),nullif(trim(p_payload->>'loan_conditions'),''),nullif(p_payload->>'loan_cost_xaf','')::bigint,nullif(p_payload->>'loan_commission_xaf','')::bigint,nullif(trim(p_payload->>'recovery_terms'),''),batch,case when kind='solidarity' then coalesce(nullif(p_payload->>'solidarity_category',''),'other') end,case when kind='goal' then nullif(trim(p_payload->>'goal_access_rule'),'') end,case when kind='goal' then nullif(trim(p_payload->>'goal_withdrawal_rule'),'') end) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close','b2_solidarity_remit','b2_solidarity_ack','b2_solidarity_appeal','b2_solidarity_appeal_review','b2_goal_partner_offer','b2_goal_partner_decide','b2_guarantor_release') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_goal_partner_offer' and k.kind='goal' and k.owner=p_actor and k.state='draft' and k.goal_partner is null then
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'partner_role';
 if kind is null or kind not in ('contributor','beneficiary','both') or target is null or target in (k.owner,k.reviewer) or k.goal_access_rule is null or k.goal_withdrawal_rule is null or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_cases set goal_partner=target,goal_partner_role=p_payload->>'partner_role',goal_partner_state='pending' where id=tid;
 elsif p_action='b2_goal_partner_decide' and k.kind='goal' and k.goal_partner=p_actor and k.state='draft' and ((k.goal_partner_state='pending' and p_payload->>'state' in ('accepted','refused')) or (k.goal_partner_state='accepted' and p_payload->>'state'='withdrawn' and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.contributor=p_actor))) then update public.cz_b2_cases set goal_partner_state=p_payload->>'state' where id=tid;
 elsif p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.reviewer and m.active and pp.verified and pp.phone_verified) and (k.kind<>'solidarity' or (k.second_reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.second_reviewer and m.active and pp.verified and pp.phone_verified))) and (k.kind<>'goal' or k.goal_partner is null or (k.goal_partner_state='accepted' and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.goal_partner and m.active and pp.verified and pp.phone_verified))) and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and (gp.state='pending' or (gp.state='accepted' and not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=gp.member_id and mm.active and pp.verified and pp.phone_verified)))) and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.kind='solidarity' and k.committee_published_at is null and k.state='submitted' and p_actor in (k.reviewer,k.second_reviewer) and p_payload->>'state' in ('recorded','refused') then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<0 or amount>k.amount_xaf or (p_payload->>'state'='recorded' and amount=0) or (p_payload->>'state'='refused' and amount<>0) then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.first_decision is null then update public.cz_b2_cases set first_decision=p_payload->>'state',first_amount_xaf=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.second_decision is null then update public.cz_b2_cases set second_decision=p_payload->>'state',second_amount_xaf=amount where id=tid;
 else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.first_decision is not null and k.second_decision is not null then
  if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
  if k.first_decision=k.second_decision and k.first_amount_xaf=k.second_amount_xaf then update public.cz_b2_cases set state=k.first_decision,aid_amount_xaf=k.first_amount_xaf,review_note='Documentary dual review only' where id=tid;
  else update public.cz_b2_cases set state='disputed',review_note='Documentary disagreement' where id=tid;end if;
 end if;
 elsif p_action='b2_solidarity_remit' and k.kind='solidarity' and k.state='recorded' and p_actor in (k.reviewer,k.second_reviewer) and k.remittance_at is null and (p_payload->>'amount_xaf')::bigint=k.aid_amount_xaf then update public.cz_b2_cases set remittance_by=p_actor,remittance_at=now() where id=tid;
 elsif p_action='b2_solidarity_ack' and k.kind='solidarity' and k.state='recorded' and k.owner=p_actor and k.remittance_at is not null and k.received_at is null then update public.cz_b2_cases set received_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal' and k.kind='solidarity' and k.committee_published_at is null and k.owner=p_actor and k.state in ('refused','disputed') and k.appeal_at is null then update public.cz_b2_cases set appeal_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal_review' and k.kind='solidarity' and k.state in ('refused','disputed') and k.appeal_at is not null and k.appeal_resolved_at is null and p_actor in (k.reviewer,k.second_reviewer) then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;if amount is null or amount<0 or amount>k.amount_xaf then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.appeal_first_amount is null then update public.cz_b2_cases set appeal_first_amount=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.appeal_second_amount is null then update public.cz_b2_cases set appeal_second_amount=amount where id=tid;else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.appeal_first_amount is not null and k.appeal_second_amount is not null then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 if k.appeal_first_amount=k.appeal_second_amount then update public.cz_b2_cases set state=case when k.appeal_first_amount=0 then 'refused' else 'recorded' end,aid_amount_xaf=k.appeal_first_amount,appeal_resolved_at=now(),review_note='Documentary appeal consensus' where id=tid;else update public.cz_b2_cases set state='disputed',review_note='Documentary appeal disagreement' where id=tid;end if;end if;
 elsif p_action='b2_guarantor_release' and k.kind='loan' and k.state='closed' and p_actor=k.reviewer then
 update public.cz_b2_guarantors set state='released',decided_at=now() where case_id=k.id and member_id=(p_payload->>'member_id')::uuid and state='consented' returning id into tid;
 elsif p_action='b2_case_review' and k.kind<>'solidarity' and k.committee_published_at is null and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.appeal_at is null or k.appeal_resolved_at is not null) and (k.kind<>'solidarity' or k.state='refused' or k.received_at is not null) and (k.state='refused' or (k.kind<>'goal' or (k.goal_partner is null and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.state='accepted')) or k.amount_xaf=coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0)) and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due') is null or (p_payload->>'due')::date<business_day then raise exception 'forbidden';end if;
 kind=coalesce(nullif(p_payload->>'severity',''),'medium');batch=coalesce(nullif(p_payload->>'assignee','')::uuid,p_actor);
 if kind not in ('low','medium','high','critical') or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified and ((batch=g.creator and pp.organizer) or exists(select 1 from public.cz_b1_mandates md where md.group_id=gid and md.member_id=batch and md.state='accepted' and md.role='controller' and (md.expires_at is null or md.expires_at>now())))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due,severity,assignee) values(target,p_actor,'plan',why,(p_payload->>'due')::date,kind,batch) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.id=(select z.id from public.cz_b2_discrepancy_events z where z.reconciliation_id=target and z.kind='plan' order by z.created_at desc,z.id desc limit 1) and x.actor<>p_actor and x.assignee is distinct from p_actor) then raise exception 'forbidden';end if;
 obs=(p_payload->>'observed_xaf')::bigint;if obs is distinct from d.amount_xaf then raise exception 'difference remains';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,observed_xaf) values(target,p_actor,'resolved',why,obs) returning id into tid;
 end if;
 elsif p_action in ('b2_schedule_add','b2_guarantor_offer','b2_guarantor_decide','b2_schedule_declare','b2_schedule_review') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action in ('b2_schedule_add','b2_guarantor_offer') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid;
 if not found or k.owner<>p_actor or k.state<>'draft' or k.kind not in ('goal','loan') then raise exception 'forbidden';end if;
 if p_action='b2_schedule_add' then
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>k.amount_xaf-coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0) or (p_payload->>'due')::date>k.due then raise exception 'invalid amount';end if;
 target=coalesce(nullif(p_payload->>'member_id','')::uuid,k.owner);
 if target<>k.owner and (k.kind<>'goal' or not ((target is not distinct from k.goal_partner and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=target and gp.state='accepted' and gp.role in ('contributor','both')))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf,contributor) values(k.id,(p_payload->>'due')::date,amount,target) returning id into tid;
 else
 target=(p_payload->>'member_id')::uuid;
 if k.kind<>'loan' or target=p_actor or target=k.reviewer or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_guarantors(case_id,member_id) values(k.id,target) returning id into tid;
 end if;
 elsif p_action='b2_guarantor_decide' then
 select k1.* into k from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id where x.id=(p_payload->>'id')::uuid and x.member_id=p_actor and k1.cycle_id=cid;
 if not found or k.state not in ('draft','submitted') then raise exception 'forbidden';end if;
 update public.cz_b2_guarantors set state=p_payload->>'state',decided_at=now() where id=(p_payload->>'id')::uuid and ((state='pending' and p_payload->>'state' in ('consented','refused')) or (state='consented' and p_payload->>'state'='withdrawn')) returning id into tid;
 elsif p_action='b2_schedule_declare' then
 select k1.* into k from public.cz_b2_case_schedule q join public.cz_b2_cases k1 on k1.id=q.case_id where q.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.state<>'recorded' or not exists(select 1 from public.cz_b2_case_schedule q where q.id=(p_payload->>'id')::uuid and coalesce(q.contributor,k.owner)=p_actor) or (k.owner<>p_actor and (k.kind<>'goal' or not ((k.goal_partner is not distinct from p_actor and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=p_actor and gp.state='accepted' and gp.role in ('contributor','both'))))) then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action='b2_cash_create' then
 if not manager or c.state<>'open' then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cashboxes(cycle_id,label,kind,responsible) values(cid,trim(p_payload->>'label'),p_payload->>'cash_kind',target) returning id into tid;
 elsif p_action in ('b2_cash_propose','b2_cash_review','b2_cash_count','b2_cash_count_review','b2_cash_period_request','b2_cash_period_review','b2_cash_period_cancel') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 select * into cash from public.cz_b2_cashboxes where id=(p_payload->>'cashbox_id')::uuid and cycle_id=cid for update;
 if not found or not (manager or reviewer or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed';
 why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action in ('b2_cash_propose','b2_cash_review') and (exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='closed' and x.through_date>=business_day)) then raise exception 'period locked';end if;
 if p_action='b2_cash_propose' then
 if exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'inventory pending';end if;
 if not (manager or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 kind=p_payload->>'movement_kind';amount=(p_payload->>'amount_xaf')::bigint;target=nullif(p_payload->>'source_id','')::uuid;dir=p_payload->>'direction';
 if kind='contribution' then
 select y.* into d from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where y.id=target and b.cycle_id=cid and y.state='confirmed' and y.method='cash';
 if not found or amount is distinct from d.amount_xaf or dir is distinct from 'in' then raise exception 'forbidden';end if;
 elsif kind='reversal' then
 select m.* into movement from public.cz_b2_cash_movements m where m.id=target and m.cashbox_id=cash.id and m.state='confirmed' and m.kind<>'reversal';
 if not found or amount is distinct from movement.amount_xaf or dir is distinct from (case when movement.direction='in' then 'out' else 'in' end) then raise exception 'forbidden';end if;
 elsif kind in ('expense','restitution') then
 if target is not null or dir is distinct from 'out' then raise exception 'forbidden';end if;
 elsif kind in ('penalty','advance','regularization') then
 if target is not null or dir is distinct from 'in' then raise exception 'forbidden';end if;
 else raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_movements(cashbox_id,kind,direction,amount_xaf,declaration_id,reverses_id,actor,note,entry_date) values(cash.id,kind,dir,amount,case when kind='contribution' then target end,case when kind='reversal' then target end,p_actor,why,business_day) returning id into tid;
 elsif p_action='b2_cash_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into movement from public.cz_b2_cash_movements where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or movement.actor=p_actor or p_payload->>'state' not in ('confirmed','refused') then raise exception 'forbidden';end if;
 if p_payload->>'state'='confirmed' then
 if movement.direction='out' and movement.amount_xaf>balance then raise exception 'insufficient documented balance';end if;
 if movement.declaration_id is not null and not exists(select 1 from public.cz_b2_declarations x where x.id=movement.declaration_id and x.state='confirmed') then raise exception 'forbidden';end if;
 end if;
 update public.cz_b2_cash_movements set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=movement.id returning id into tid;
 elsif p_action='b2_cash_count' then
 if not (manager or cash.responsible=p_actor) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 target=nullif(p_payload->>'source_id','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b2_cash_counts x where x.id=target and x.cashbox_id=cash.id and x.state='difference') then raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_counts(cashbox_id,actor,expected_xaf,observed_xaf,note,count_date,resolves_id) values(cash.id,p_actor,balance,(p_payload->>'observed_xaf')::bigint,why,business_day,target) returning id into tid;
 elsif p_action='b2_cash_count_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into count_row from public.cz_b2_cash_counts where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or count_row.actor=p_actor or count_row.expected_xaf<>balance then raise exception 'conflict';end if;
 update public.cz_b2_cash_counts set state=case when observed_xaf=expected_xaf then 'matched' else 'difference' end,verified_by=p_actor,verified_at=now() where id=count_row.id returning id into tid;
 if count_row.resolves_id is not null and count_row.observed_xaf=count_row.expected_xaf then update public.cz_b2_cash_counts set state='resolved' where id=count_row.resolves_id and state='difference';end if;
 elsif p_action='b2_cash_period_request' then
 if not manager or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 period_end=(p_payload->>'due')::date;kind=p_payload->>'period_kind';
 if period_end is null or period_end>business_day or kind not in ('day','week','month') then raise exception 'forbidden';end if;
 period_start=case kind when 'day' then period_end when 'week' then date_trunc('week',period_end::timestamp)::date when 'month' then date_trunc('month',period_end::timestamp)::date end;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_end;
 if (kind='week' and period_end<>period_start+6) or (kind='month' and period_end<>(period_start+interval '1 month - 1 day')::date) then raise exception 'invalid period end';end if;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_end and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_end),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 insert into public.cz_b2_cash_periods(cashbox_id,kind,from_date,through_date,requested_by) values(cash.id,kind,period_start,period_end,p_actor) returning id into tid;
 else
 select * into period_row from public.cz_b2_cash_periods where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found then raise exception 'forbidden';end if;
 if p_action='b2_cash_period_cancel' then
 if not (manager or reviewer) then raise exception 'forbidden';end if;
 update public.cz_b2_cash_periods set state='cancelled' where id=period_row.id returning id into tid;
 else
 if not reviewer or p_actor=period_row.requested_by or p_actor=cash.responsible then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_row.through_date;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_row.through_date and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_row.through_date),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 update public.cz_b2_cash_periods set state='closed',approved_by=p_actor,closed_at=now(),report=jsonb_build_object('in_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='in' and x.entry_date between period_row.from_date and period_row.through_date),'out_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='out' and x.entry_date between period_row.from_date and period_row.through_date),'documented_balance_xaf',balance,'custody',false) where id=period_row.id returning id into tid;
 end if;
 end if;
 elsif p_action='b2_conditional_close_request' then
 if not manager or c.state<>'open' or c.rules_version<>g.version or c.closure_requested_by is not null or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 or exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') then raise exception 'forbidden';end if;
 outj=jsonb_build_object('provisional',true,'custody',false,'unpaid_obligations',(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'remaining_xaf',b.amount_xaf-coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0))), '[]') from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf>coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0)),'unresolved_declarations',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation rr where rr.declaration_id=x.id and (rr.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=rr.id and e.kind='resolved'))))))),'unacknowledged_turns',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_turns x where x.cycle_id=cid and (x.state<>'remitted' or x.acknowledged_at is null)),'open_cases_count',(select count(*) from public.cz_b2_cases x where x.cycle_id=cid and x.state<>'closed'),'pending_swaps_count',(select count(*) from public.cz_b2_turn_swaps x where x.cycle_id=cid and x.state='pending'),'unresolved_inventories',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_counts x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state in ('pending','difference')),'pending_cash_movements',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'),'pending_cash_periods',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_periods x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'));
 insert into public.cz_b2_conditional_reports(cycle_id,rules_version,requested_by,reason,report) values(cid,c.rules_version,p_actor,trim(p_payload->>'reason'),outj) returning id into tid;
 elsif p_action='b2_conditional_close_review' then
 if not reviewer or manager or c.state<>'open' or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or coalesce(p_payload->>'state','') not in ('approved','refused') then raise exception 'forbidden';end if;
 update public.cz_b2_conditional_reports set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and rules_version=c.rules_version and requested_by<>p_actor and state='pending' returning id into tid;
 -- Conditional report is an archived intermediate decision; open obligations remain actionable.
 elsif p_action='b2_cycle_close_cancel' then
 if c.state<>'open' or c.closure_requested_by is null or not (manager or reviewer) or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set closure_requested_by=null,closure_requested_at=null where id=cid;tid=cid;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') or exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted' and acknowledged_at is not null)<>(select count(*) from public.cz_b2_obligations b where b.cycle_id=cid and b.kind in ('ordinary','variable'))
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') or exists(select 1 from public.cz_b2_turn_swaps where cycle_id=cid and state='pending') or exists(select 1 from public.cz_b2_cashboxes b where b.cycle_id=cid and (exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=b.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=b.id and x.state in ('pending','difference')) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=b.id and x.state='pending'))) then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;
 else
 insert into public.cz_b2_closure_reports(cycle_id,requested_by,approved_by,rules_version,report) values(cid,c.closure_requested_by,p_actor,c.rules_version,jsonb_build_object('expected_xaf',(select coalesce(sum(b.amount_xaf),0) from public.cz_b2_obligations b where b.cycle_id=cid),'declared_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state in ('declared','justified','confirmed','contested')),'confirmed_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'reconciled_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'turns_remitted',(select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted'),'unresolved_discrepancies',0,'decision_result',c.decision_result,'closed_case_counts',(select coalesce(jsonb_object_agg(q.kind,q.n),'{}') from (select kind,count(*) n from public.cz_b2_cases where cycle_id=cid group by kind) q),'cash_by_kind',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select x.kind,x.direction,sum(x.amount_xaf) amount_xaf from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='confirmed' group by x.kind,x.direction) q),'conditional_reports',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='approved'),'custody',false,'closed_at',now()));
 update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;
 end if;tid=cid;
 else raise exception 'forbidden';end if;
 end if;
 if tid is null then raise exception 'forbidden';end if;
 outj=jsonb_build_object('id',tid,'state','acknowledged');
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,p_action,tid,p_request);
 insert into public.cz_b1_receipts values(p_actor,p_request,p_action,p_payload,outj);
 return outj;
end $body$;
revoke all on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) to service_role;
create function public.cz_b2_evidence_access(p_actor uuid,p_session uuid,p_group uuid,p_id uuid,p_mode text,p_request uuid,p_key text default null,p_mime text default null,p_bytes int default null,p_sha text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $proof$
declare g public.cz_b1_groups%rowtype; d public.cz_b2_declarations%rowtype; e public.cz_b2_evidence%rowtype; can_review boolean; tid uuid;
begin
 if p_request is null or not public.cz_b1_session_valid(p_actor,p_session) or not exists(select 1 from public.cz_b1_profiles where id=p_actor and verified and phone_verified) then raise exception 'forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into g from public.cz_b1_groups where id=p_group and state='active' for update;
 if not found or not exists(select 1 from public.cz_b1_memberships where group_id=g.id and member_id=p_actor and active) then raise exception 'forbidden';end if;
 can_review=(g.creator=p_actor and exists(select 1 from public.cz_b1_profiles where id=p_actor and organizer)) or exists(select 1 from public.cz_b1_mandates where group_id=g.id and member_id=p_actor and role='controller' and state='accepted' and (expires_at is null or expires_at>now()));
 if p_mode='read' then
 select ee.* into e from public.cz_b2_evidence ee join public.cz_b2_declarations dd on dd.id=ee.declaration_id join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where ee.id=p_id and z.group_id=g.id and (b.member_id=p_actor or can_review);
 if not found then raise exception 'forbidden';end if;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_read',e.id,p_request);
 return jsonb_build_object('key',e.object_key,'mime',e.mime,'bytes',e.bytes,'sha256',e.sha256);
 end if;
 if p_mode not in ('prepare','attach') then raise exception 'forbidden';end if;
 select dd.* into d from public.cz_b2_declarations dd join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where dd.id=p_id and z.group_id=g.id and z.state='open' and z.closure_requested_by is null and b.member_id=p_actor for update of dd;
 if not found then raise exception 'forbidden';end if;
 select * into e from public.cz_b2_evidence where owner=p_actor and request_id=p_request;
 if found then
 if e.declaration_id<>p_id or (e.mime,e.bytes,e.sha256) is distinct from (p_mime,p_bytes,p_sha) then raise exception 'conflict';end if;
 return jsonb_build_object('state','acknowledged','id',e.id,'key',e.object_key);
 end if;
 if d.state not in ('declared','justified') or p_mime is null or p_mime not in ('image/jpeg','image/png','application/pdf') or p_bytes is null or p_bytes not between 1 and 5242880 or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' then raise exception 'forbidden';end if;
 if (select count(*) from public.cz_b2_evidence where declaration_id=p_id)>=5 then raise exception 'limit';end if;
 if p_mode='prepare' then return jsonb_build_object('state','allowed');end if;
 if p_key is null or p_key !~ ('^'||g.id::text||'/'||p_id::text||'/[0-9a-f-]{36}$') then raise exception 'forbidden';end if;
 insert into public.cz_b2_evidence(declaration_id,owner,object_key,mime,bytes,sha256,request_id) values(p_id,p_actor,p_key,p_mime,p_bytes,p_sha,p_request) returning id into tid;
 update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='attachment' where id=p_id and actor<>g.creator;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_attach',tid,p_request);
 return jsonb_build_object('state','acknowledged','id',tid,'key',p_key);
end $proof$;
revoke all on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) from public,anon,authenticated;
grant execute on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) to service_role;
commit;
 then raise exception 'committee rule not approved';end if;
 pos=jsonb_array_length(p_payload->'members');
 if pos not between 2 and 50 or (select count(distinct value) from jsonb_array_elements_text(p_payload->'members'))<>pos then raise exception 'invalid electorate';end if;
 if exists(select 1 from jsonb_array_elements_text(p_payload->'members') x(member) where x.member::uuid in (k.owner,k.reviewer) or not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=x.member::uuid and mm.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 if k.kind='solidarity' and not (p_payload->'members' ? k.second_reviewer::text) then raise exception 'second examiner required';end if;
 update public.cz_b2_cases set committee_policy=why,committee_electorate=(select jsonb_agg(value order by value) from jsonb_array_elements_text(p_payload->'members')),committee_published_at=now() where id=k.id;tid=k.id;
 elsif p_action='b2_case_committee_vote' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and state='submitted' and committee_published_at is not null and committee_finalized_at is null for update;
 if not found or c.rules_version<>g.version or not (k.committee_electorate ? p_actor::text) or k.committee_ballots ? p_actor::text or coalesce(p_payload->>'state','') not in ('yes','no','abstain') then raise exception 'forbidden';end if;
 if not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)=k.committee_policy) or exists(select 1 from jsonb_array_elements_text(k.committee_electorate||jsonb_build_array(k.reviewer::text)) x(member) where not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=x.member::uuid and mm.active and pp.verified and pp.phone_verified)) then raise exception 'electorate changed';end if;
 amount=nullif(p_payload->>'amount_xaf','')::bigint;
 if k.kind='loan' then if amount is not null then raise exception 'invalid amount';end if;
 elsif p_payload->>'state'='yes' then if amount is null or amount not between 1 and k.amount_xaf then raise exception 'invalid amount';end if;
 else if amount is not null and amount<>0 then raise exception 'invalid amount';end if;amount=0;end if;
 update public.cz_b2_cases set committee_ballots=committee_ballots||jsonb_build_object(p_actor::text,jsonb_build_object('choice',p_payload->>'state','amount_xaf',amount)) where id=k.id;tid=k.id;
 elsif p_action='b2_case_committee_finalize' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and state='submitted' and reviewer=p_actor and committee_published_at is not null and committee_finalized_at is null for update;
 if not found or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)=k.committee_policy) or exists(select 1 from jsonb_array_elements_text(k.committee_electorate) x(member) where not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=x.member::uuid and mm.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 pos=jsonb_array_length(k.committee_electorate);
 select count(*),count(*) filter(where value->>'choice'<>'abstain'),count(*) filter(where value->>'choice'='no') into part,allocation_total,obs from jsonb_each(k.committee_ballots);
 if part*100<pos*split_part(split_part(k.committee_policy,'=',2),',',1)::int or allocation_total=0 then raise exception 'quorum not reached';end if;
 if k.kind='loan' then
 select count(*) into amount from jsonb_each(k.committee_ballots) where value->>'choice'='yes';
 mode=case when amount>obs and amount*100>=allocation_total*split_part(split_part(k.committee_policy,'=',2),',',2)::int then 'recorded' when obs>amount and obs*100>=allocation_total*split_part(split_part(k.committee_policy,'=',2),',',2)::int then 'refused' else 'disputed' end;
 outj=jsonb_build_object('state',mode,'participation',part,'electorate',pos,'yes',amount,'no',obs,'abstain',part-allocation_total,'financial_activity_enabled',false);
 else
 select q.a,q.n into amount,obs from (select (value->>'amount_xaf')::bigint a,count(*) n from jsonb_each(k.committee_ballots) where value->>'choice'<>'abstain' group by 1) q order by q.n desc,q.a limit 1;
 mode=case when obs*2>allocation_total and obs*100>=allocation_total*split_part(split_part(k.committee_policy,'=',2),',',2)::int then case when amount=0 then 'refused' else 'recorded' end else 'disputed' end;
 outj=jsonb_build_object('state',mode,'participation',part,'electorate',pos,'agreement',obs,'aid_amount_xaf',case when mode='recorded' then amount when mode='refused' then 0 else null end,'financial_activity_enabled',false);
 end if;
 update public.cz_b2_cases set committee_result=outj,committee_finalized_at=now(),state=mode,aid_amount_xaf=case when k.kind='solidarity' and mode='recorded' then amount when k.kind='solidarity' and mode='refused' then 0 else null end,review_note='Documentary committee decision' where id=k.id;tid=k.id;
 elsif p_action='b2_case_create' then
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a documentary dossier.
 batch=nullif(p_payload->>'second_reviewer','')::uuid;
 if kind='solidarity' then
  if target is null or batch is null or batch in (target,p_actor) or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 elsif batch is not null then raise exception 'forbidden';end if;
 if kind<>'goal' and nullif(p_payload->>'category','') is not null or kind<>'loan' and (nullif(p_payload->>'duration_months','') is not null or nullif(p_payload->>'contract_version','') is not null or nullif(p_payload->>'loan_conditions','') is not null or nullif(p_payload->>'loan_cost_xaf','') is not null or nullif(p_payload->>'loan_commission_xaf','') is not null or nullif(p_payload->>'recovery_terms','') is not null) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due,category,duration_months,contract_version,loan_conditions,loan_cost_xaf,loan_commission_xaf,recovery_terms,second_reviewer,solidarity_category,goal_access_rule,goal_withdrawal_rule) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date,nullif(p_payload->>'category',''),nullif(p_payload->>'duration_months','')::int,nullif(p_payload->>'contract_version',''),nullif(trim(p_payload->>'loan_conditions'),''),nullif(p_payload->>'loan_cost_xaf','')::bigint,nullif(p_payload->>'loan_commission_xaf','')::bigint,nullif(trim(p_payload->>'recovery_terms'),''),batch,case when kind='solidarity' then coalesce(nullif(p_payload->>'solidarity_category',''),'other') end,case when kind='goal' then nullif(trim(p_payload->>'goal_access_rule'),'') end,case when kind='goal' then nullif(trim(p_payload->>'goal_withdrawal_rule'),'') end) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close','b2_solidarity_remit','b2_solidarity_ack','b2_solidarity_appeal','b2_solidarity_appeal_review','b2_goal_partner_offer','b2_goal_partner_decide','b2_guarantor_release') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_goal_partner_offer' and k.kind='goal' and k.owner=p_actor and k.state='draft' and k.goal_partner is null then
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'partner_role';
 if kind is null or kind not in ('contributor','beneficiary','both') or target is null or target in (k.owner,k.reviewer) or k.goal_access_rule is null or k.goal_withdrawal_rule is null or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_cases set goal_partner=target,goal_partner_role=p_payload->>'partner_role',goal_partner_state='pending' where id=tid;
 elsif p_action='b2_goal_partner_decide' and k.kind='goal' and k.goal_partner=p_actor and k.state='draft' and ((k.goal_partner_state='pending' and p_payload->>'state' in ('accepted','refused')) or (k.goal_partner_state='accepted' and p_payload->>'state'='withdrawn' and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.contributor=p_actor))) then update public.cz_b2_cases set goal_partner_state=p_payload->>'state' where id=tid;
 elsif p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.reviewer and m.active and pp.verified and pp.phone_verified) and (k.kind<>'solidarity' or (k.second_reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.second_reviewer and m.active and pp.verified and pp.phone_verified))) and (k.kind<>'goal' or k.goal_partner is null or (k.goal_partner_state='accepted' and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.goal_partner and m.active and pp.verified and pp.phone_verified))) and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and (gp.state='pending' or (gp.state='accepted' and not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=gp.member_id and mm.active and pp.verified and pp.phone_verified)))) and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.kind='solidarity' and k.state='submitted' and p_actor in (k.reviewer,k.second_reviewer) and p_payload->>'state' in ('recorded','refused') then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<0 or amount>k.amount_xaf or (p_payload->>'state'='recorded' and amount=0) or (p_payload->>'state'='refused' and amount<>0) then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.first_decision is null then update public.cz_b2_cases set first_decision=p_payload->>'state',first_amount_xaf=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.second_decision is null then update public.cz_b2_cases set second_decision=p_payload->>'state',second_amount_xaf=amount where id=tid;
 else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.first_decision is not null and k.second_decision is not null then
  if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
  if k.first_decision=k.second_decision and k.first_amount_xaf=k.second_amount_xaf then update public.cz_b2_cases set state=k.first_decision,aid_amount_xaf=k.first_amount_xaf,review_note='Documentary dual review only' where id=tid;
  else update public.cz_b2_cases set state='disputed',review_note='Documentary disagreement' where id=tid;end if;
 end if;
 elsif p_action='b2_solidarity_remit' and k.kind='solidarity' and k.state='recorded' and p_actor in (k.reviewer,k.second_reviewer) and k.remittance_at is null and (p_payload->>'amount_xaf')::bigint=k.aid_amount_xaf then update public.cz_b2_cases set remittance_by=p_actor,remittance_at=now() where id=tid;
 elsif p_action='b2_solidarity_ack' and k.kind='solidarity' and k.state='recorded' and k.owner=p_actor and k.remittance_at is not null and k.received_at is null then update public.cz_b2_cases set received_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal' and k.kind='solidarity' and k.owner=p_actor and k.state in ('refused','disputed') and k.appeal_at is null then update public.cz_b2_cases set appeal_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal_review' and k.kind='solidarity' and k.state in ('refused','disputed') and k.appeal_at is not null and k.appeal_resolved_at is null and p_actor in (k.reviewer,k.second_reviewer) then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;if amount is null or amount<0 or amount>k.amount_xaf then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.appeal_first_amount is null then update public.cz_b2_cases set appeal_first_amount=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.appeal_second_amount is null then update public.cz_b2_cases set appeal_second_amount=amount where id=tid;else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.appeal_first_amount is not null and k.appeal_second_amount is not null then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 if k.appeal_first_amount=k.appeal_second_amount then update public.cz_b2_cases set state=case when k.appeal_first_amount=0 then 'refused' else 'recorded' end,aid_amount_xaf=k.appeal_first_amount,appeal_resolved_at=now(),review_note='Documentary appeal consensus' where id=tid;else update public.cz_b2_cases set state='disputed',review_note='Documentary appeal disagreement' where id=tid;end if;end if;
 elsif p_action='b2_guarantor_release' and k.kind='loan' and k.state='closed' and p_actor=k.reviewer then
 update public.cz_b2_guarantors set state='released',decided_at=now() where case_id=k.id and member_id=(p_payload->>'member_id')::uuid and state='consented' returning id into tid;
 elsif p_action='b2_case_review' and k.kind<>'solidarity' and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.appeal_at is null or k.appeal_resolved_at is not null) and (k.kind<>'solidarity' or k.state='refused' or k.received_at is not null) and (k.state='refused' or (k.kind<>'goal' or (k.goal_partner is null and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.state='accepted')) or k.amount_xaf=coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0)) and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due') is null or (p_payload->>'due')::date<business_day then raise exception 'forbidden';end if;
 kind=coalesce(nullif(p_payload->>'severity',''),'medium');batch=coalesce(nullif(p_payload->>'assignee','')::uuid,p_actor);
 if kind not in ('low','medium','high','critical') or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified and ((batch=g.creator and pp.organizer) or exists(select 1 from public.cz_b1_mandates md where md.group_id=gid and md.member_id=batch and md.state='accepted' and md.role='controller' and (md.expires_at is null or md.expires_at>now())))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due,severity,assignee) values(target,p_actor,'plan',why,(p_payload->>'due')::date,kind,batch) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.id=(select z.id from public.cz_b2_discrepancy_events z where z.reconciliation_id=target and z.kind='plan' order by z.created_at desc,z.id desc limit 1) and x.actor<>p_actor and x.assignee is distinct from p_actor) then raise exception 'forbidden';end if;
 obs=(p_payload->>'observed_xaf')::bigint;if obs is distinct from d.amount_xaf then raise exception 'difference remains';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,observed_xaf) values(target,p_actor,'resolved',why,obs) returning id into tid;
 end if;
 elsif p_action in ('b2_schedule_add','b2_guarantor_offer','b2_guarantor_decide','b2_schedule_declare','b2_schedule_review') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action in ('b2_schedule_add','b2_guarantor_offer') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid;
 if not found or k.owner<>p_actor or k.state<>'draft' or k.kind not in ('goal','loan') then raise exception 'forbidden';end if;
 if p_action='b2_schedule_add' then
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>k.amount_xaf-coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0) or (p_payload->>'due')::date>k.due then raise exception 'invalid amount';end if;
 target=coalesce(nullif(p_payload->>'member_id','')::uuid,k.owner);
 if target<>k.owner and (k.kind<>'goal' or not ((target is not distinct from k.goal_partner and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=target and gp.state='accepted' and gp.role in ('contributor','both')))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf,contributor) values(k.id,(p_payload->>'due')::date,amount,target) returning id into tid;
 else
 target=(p_payload->>'member_id')::uuid;
 if k.kind<>'loan' or target=p_actor or target=k.reviewer or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_guarantors(case_id,member_id) values(k.id,target) returning id into tid;
 end if;
 elsif p_action='b2_guarantor_decide' then
 select k1.* into k from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id where x.id=(p_payload->>'id')::uuid and x.member_id=p_actor and k1.cycle_id=cid;
 if not found or k.state not in ('draft','submitted') then raise exception 'forbidden';end if;
 update public.cz_b2_guarantors set state=p_payload->>'state',decided_at=now() where id=(p_payload->>'id')::uuid and ((state='pending' and p_payload->>'state' in ('consented','refused')) or (state='consented' and p_payload->>'state'='withdrawn')) returning id into tid;
 elsif p_action='b2_schedule_declare' then
 select k1.* into k from public.cz_b2_case_schedule q join public.cz_b2_cases k1 on k1.id=q.case_id where q.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.state<>'recorded' or not exists(select 1 from public.cz_b2_case_schedule q where q.id=(p_payload->>'id')::uuid and coalesce(q.contributor,k.owner)=p_actor) or (k.owner<>p_actor and (k.kind<>'goal' or not ((k.goal_partner is not distinct from p_actor and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=p_actor and gp.state='accepted' and gp.role in ('contributor','both'))))) then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action='b2_cash_create' then
 if not manager or c.state<>'open' then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cashboxes(cycle_id,label,kind,responsible) values(cid,trim(p_payload->>'label'),p_payload->>'cash_kind',target) returning id into tid;
 elsif p_action in ('b2_cash_propose','b2_cash_review','b2_cash_count','b2_cash_count_review','b2_cash_period_request','b2_cash_period_review','b2_cash_period_cancel') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 select * into cash from public.cz_b2_cashboxes where id=(p_payload->>'cashbox_id')::uuid and cycle_id=cid for update;
 if not found or not (manager or reviewer or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed';
 why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action in ('b2_cash_propose','b2_cash_review') and (exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='closed' and x.through_date>=business_day)) then raise exception 'period locked';end if;
 if p_action='b2_cash_propose' then
 if exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'inventory pending';end if;
 if not (manager or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 kind=p_payload->>'movement_kind';amount=(p_payload->>'amount_xaf')::bigint;target=nullif(p_payload->>'source_id','')::uuid;dir=p_payload->>'direction';
 if kind='contribution' then
 select y.* into d from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where y.id=target and b.cycle_id=cid and y.state='confirmed' and y.method='cash';
 if not found or amount is distinct from d.amount_xaf or dir is distinct from 'in' then raise exception 'forbidden';end if;
 elsif kind='reversal' then
 select m.* into movement from public.cz_b2_cash_movements m where m.id=target and m.cashbox_id=cash.id and m.state='confirmed' and m.kind<>'reversal';
 if not found or amount is distinct from movement.amount_xaf or dir is distinct from (case when movement.direction='in' then 'out' else 'in' end) then raise exception 'forbidden';end if;
 elsif kind in ('expense','restitution') then
 if target is not null or dir is distinct from 'out' then raise exception 'forbidden';end if;
 elsif kind in ('penalty','advance','regularization') then
 if target is not null or dir is distinct from 'in' then raise exception 'forbidden';end if;
 else raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_movements(cashbox_id,kind,direction,amount_xaf,declaration_id,reverses_id,actor,note,entry_date) values(cash.id,kind,dir,amount,case when kind='contribution' then target end,case when kind='reversal' then target end,p_actor,why,business_day) returning id into tid;
 elsif p_action='b2_cash_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into movement from public.cz_b2_cash_movements where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or movement.actor=p_actor or p_payload->>'state' not in ('confirmed','refused') then raise exception 'forbidden';end if;
 if p_payload->>'state'='confirmed' then
 if movement.direction='out' and movement.amount_xaf>balance then raise exception 'insufficient documented balance';end if;
 if movement.declaration_id is not null and not exists(select 1 from public.cz_b2_declarations x where x.id=movement.declaration_id and x.state='confirmed') then raise exception 'forbidden';end if;
 end if;
 update public.cz_b2_cash_movements set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=movement.id returning id into tid;
 elsif p_action='b2_cash_count' then
 if not (manager or cash.responsible=p_actor) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 target=nullif(p_payload->>'source_id','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b2_cash_counts x where x.id=target and x.cashbox_id=cash.id and x.state='difference') then raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_counts(cashbox_id,actor,expected_xaf,observed_xaf,note,count_date,resolves_id) values(cash.id,p_actor,balance,(p_payload->>'observed_xaf')::bigint,why,business_day,target) returning id into tid;
 elsif p_action='b2_cash_count_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into count_row from public.cz_b2_cash_counts where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or count_row.actor=p_actor or count_row.expected_xaf<>balance then raise exception 'conflict';end if;
 update public.cz_b2_cash_counts set state=case when observed_xaf=expected_xaf then 'matched' else 'difference' end,verified_by=p_actor,verified_at=now() where id=count_row.id returning id into tid;
 if count_row.resolves_id is not null and count_row.observed_xaf=count_row.expected_xaf then update public.cz_b2_cash_counts set state='resolved' where id=count_row.resolves_id and state='difference';end if;
 elsif p_action='b2_cash_period_request' then
 if not manager or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 period_end=(p_payload->>'due')::date;kind=p_payload->>'period_kind';
 if period_end is null or period_end>business_day or kind not in ('day','week','month') then raise exception 'forbidden';end if;
 period_start=case kind when 'day' then period_end when 'week' then date_trunc('week',period_end::timestamp)::date when 'month' then date_trunc('month',period_end::timestamp)::date end;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_end;
 if (kind='week' and period_end<>period_start+6) or (kind='month' and period_end<>(period_start+interval '1 month - 1 day')::date) then raise exception 'invalid period end';end if;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_end and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_end),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 insert into public.cz_b2_cash_periods(cashbox_id,kind,from_date,through_date,requested_by) values(cash.id,kind,period_start,period_end,p_actor) returning id into tid;
 else
 select * into period_row from public.cz_b2_cash_periods where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found then raise exception 'forbidden';end if;
 if p_action='b2_cash_period_cancel' then
 if not (manager or reviewer) then raise exception 'forbidden';end if;
 update public.cz_b2_cash_periods set state='cancelled' where id=period_row.id returning id into tid;
 else
 if not reviewer or p_actor=period_row.requested_by or p_actor=cash.responsible then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_row.through_date;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_row.through_date and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_row.through_date),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 update public.cz_b2_cash_periods set state='closed',approved_by=p_actor,closed_at=now(),report=jsonb_build_object('in_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='in' and x.entry_date between period_row.from_date and period_row.through_date),'out_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='out' and x.entry_date between period_row.from_date and period_row.through_date),'documented_balance_xaf',balance,'custody',false) where id=period_row.id returning id into tid;
 end if;
 end if;
 elsif p_action='b2_conditional_close_request' then
 if not manager or c.state<>'open' or c.rules_version<>g.version or c.closure_requested_by is not null or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 or exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') then raise exception 'forbidden';end if;
 outj=jsonb_build_object('provisional',true,'custody',false,'unpaid_obligations',(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'remaining_xaf',b.amount_xaf-coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0))), '[]') from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf>coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0)),'unresolved_declarations',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation rr where rr.declaration_id=x.id and (rr.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=rr.id and e.kind='resolved'))))))),'unacknowledged_turns',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_turns x where x.cycle_id=cid and (x.state<>'remitted' or x.acknowledged_at is null)),'open_cases_count',(select count(*) from public.cz_b2_cases x where x.cycle_id=cid and x.state<>'closed'),'pending_swaps_count',(select count(*) from public.cz_b2_turn_swaps x where x.cycle_id=cid and x.state='pending'),'unresolved_inventories',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_counts x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state in ('pending','difference')),'pending_cash_movements',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'),'pending_cash_periods',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_periods x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'));
 insert into public.cz_b2_conditional_reports(cycle_id,rules_version,requested_by,reason,report) values(cid,c.rules_version,p_actor,trim(p_payload->>'reason'),outj) returning id into tid;
 elsif p_action='b2_conditional_close_review' then
 if not reviewer or manager or c.state<>'open' or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or coalesce(p_payload->>'state','') not in ('approved','refused') then raise exception 'forbidden';end if;
 update public.cz_b2_conditional_reports set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and rules_version=c.rules_version and requested_by<>p_actor and state='pending' returning id into tid;
 -- Conditional report is an archived intermediate decision; open obligations remain actionable.
 elsif p_action='b2_cycle_close_cancel' then
 if c.state<>'open' or c.closure_requested_by is null or not (manager or reviewer) or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set closure_requested_by=null,closure_requested_at=null where id=cid;tid=cid;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') or exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted' and acknowledged_at is not null)<>(select count(*) from public.cz_b2_obligations b where b.cycle_id=cid and b.kind in ('ordinary','variable'))
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') or exists(select 1 from public.cz_b2_turn_swaps where cycle_id=cid and state='pending') or exists(select 1 from public.cz_b2_cashboxes b where b.cycle_id=cid and (exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=b.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=b.id and x.state in ('pending','difference')) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=b.id and x.state='pending'))) then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;
 else
 insert into public.cz_b2_closure_reports(cycle_id,requested_by,approved_by,rules_version,report) values(cid,c.closure_requested_by,p_actor,c.rules_version,jsonb_build_object('expected_xaf',(select coalesce(sum(b.amount_xaf),0) from public.cz_b2_obligations b where b.cycle_id=cid),'declared_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state in ('declared','justified','confirmed','contested')),'confirmed_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'reconciled_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'turns_remitted',(select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted'),'unresolved_discrepancies',0,'decision_result',c.decision_result,'closed_case_counts',(select coalesce(jsonb_object_agg(q.kind,q.n),'{}') from (select kind,count(*) n from public.cz_b2_cases where cycle_id=cid group by kind) q),'cash_by_kind',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select x.kind,x.direction,sum(x.amount_xaf) amount_xaf from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='confirmed' group by x.kind,x.direction) q),'conditional_reports',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='approved'),'custody',false,'closed_at',now()));
 update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;
 end if;tid=cid;
 else raise exception 'forbidden';end if;
 end if;
 if tid is null then raise exception 'forbidden';end if;
 outj=jsonb_build_object('id',tid,'state','acknowledged');
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,p_action,tid,p_request);
 insert into public.cz_b1_receipts values(p_actor,p_request,p_action,p_payload,outj);
 return outj;
end $body$;
revoke all on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) to service_role;
create function public.cz_b2_evidence_access(p_actor uuid,p_session uuid,p_group uuid,p_id uuid,p_mode text,p_request uuid,p_key text default null,p_mime text default null,p_bytes int default null,p_sha text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $proof$
declare g public.cz_b1_groups%rowtype; d public.cz_b2_declarations%rowtype; e public.cz_b2_evidence%rowtype; can_review boolean; tid uuid;
begin
 if p_request is null or not public.cz_b1_session_valid(p_actor,p_session) or not exists(select 1 from public.cz_b1_profiles where id=p_actor and verified and phone_verified) then raise exception 'forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into g from public.cz_b1_groups where id=p_group and state='active' for update;
 if not found or not exists(select 1 from public.cz_b1_memberships where group_id=g.id and member_id=p_actor and active) then raise exception 'forbidden';end if;
 can_review=(g.creator=p_actor and exists(select 1 from public.cz_b1_profiles where id=p_actor and organizer)) or exists(select 1 from public.cz_b1_mandates where group_id=g.id and member_id=p_actor and role='controller' and state='accepted' and (expires_at is null or expires_at>now()));
 if p_mode='read' then
 select ee.* into e from public.cz_b2_evidence ee join public.cz_b2_declarations dd on dd.id=ee.declaration_id join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where ee.id=p_id and z.group_id=g.id and (b.member_id=p_actor or can_review);
 if not found then raise exception 'forbidden';end if;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_read',e.id,p_request);
 return jsonb_build_object('key',e.object_key,'mime',e.mime,'bytes',e.bytes,'sha256',e.sha256);
 end if;
 if p_mode not in ('prepare','attach') then raise exception 'forbidden';end if;
 select dd.* into d from public.cz_b2_declarations dd join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where dd.id=p_id and z.group_id=g.id and z.state='open' and z.closure_requested_by is null and b.member_id=p_actor for update of dd;
 if not found then raise exception 'forbidden';end if;
 select * into e from public.cz_b2_evidence where owner=p_actor and request_id=p_request;
 if found then
 if e.declaration_id<>p_id or (e.mime,e.bytes,e.sha256) is distinct from (p_mime,p_bytes,p_sha) then raise exception 'conflict';end if;
 return jsonb_build_object('state','acknowledged','id',e.id,'key',e.object_key);
 end if;
 if d.state not in ('declared','justified') or p_mime is null or p_mime not in ('image/jpeg','image/png','application/pdf') or p_bytes is null or p_bytes not between 1 and 5242880 or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' then raise exception 'forbidden';end if;
 if (select count(*) from public.cz_b2_evidence where declaration_id=p_id)>=5 then raise exception 'limit';end if;
 if p_mode='prepare' then return jsonb_build_object('state','allowed');end if;
 if p_key is null or p_key !~ ('^'||g.id::text||'/'||p_id::text||'/[0-9a-f-]{36}$') then raise exception 'forbidden';end if;
 insert into public.cz_b2_evidence(declaration_id,owner,object_key,mime,bytes,sha256,request_id) values(p_id,p_actor,p_key,p_mime,p_bytes,p_sha,p_request) returning id into tid;
 update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='attachment' where id=p_id and actor<>g.creator;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_attach',tid,p_request);
 return jsonb_build_object('state','acknowledged','id',tid,'key',p_key);
end $proof$;
revoke all on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) from public,anon,authenticated;
grant execute on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) to service_role;
commit;
 then raise exception 'invalid expiry rule';elsif pos is distinct from why::int then raise exception 'expiry rule mismatch';end if;end if;
 update public.cz_b2_cycles set declaration_expiry_days=pos where id=cid;tid=cid;
 elsif p_action='b2_reminder_policy' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set reminder_days=(p_payload->>'reminder_days')::int where id=cid;tid=cid;
 elsif p_action='b2_extra_obligation' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.rules_version<>g.version then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'obligation_kind';why=trim(coalesce(p_payload->>'label',''));
 if kind not in ('special','exceptional','solidarity') or length(why) not between 2 and 120 or not exists(select 1 from public.cz_b2_parts p join public.cz_b1_memberships m on m.group_id=gid and m.member_id=p.member_id join public.cz_b1_profiles pp on pp.id=p.member_id where p.cycle_id=cid and p.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 select greatest(100,coalesce(max(b.part_no),100))+1 into pos from public.cz_b2_obligations b where b.cycle_id=cid and b.member_id=target;
 amount=(p_payload->>'amount_xaf')::bigint;if amount is null or amount not between 1 and 1000000000 or pos>200 then raise exception 'invalid amount';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due,kind,label) values(cid,target,pos,amount,(p_payload->>'due')::date,kind,why) returning id into tid;
 elsif p_action='b2_receiver_notice_read' then
 if not manager then raise exception 'forbidden';end if;
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and x.id=(p_payload->>'id')::uuid and x.receiver_notice_to=p_actor and x.receiver_notice_at is not null for update of x;
 if not found or d.receiver_notice_revision is distinct from (p_payload->>'revision')::int then raise exception 'conflict';end if;
 update public.cz_b2_declarations set receiver_notice_read_at=coalesce(receiver_notice_read_at,now()) where id=d.id;tid=d.id;
 elsif p_action='b2_reminder_read' then
 if c.state<>'open' then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations b where b.id=(p_payload->>'id')::uuid and b.cycle_id=cid and b.member_id=p_actor;
 if not found or o.due>business_day+c.reminder_days or o.amount_xaf<=coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state='confirmed'),0) then raise exception 'forbidden';end if;
 kind=case when o.due<business_day then 'overdue' when o.due=business_day then 'due' else 'upcoming' end;
 if p_payload->>'stage' is distinct from kind then raise exception 'conflict';end if;
 -- A new reversal creates a new immutable reminder revision; the existing group row lock serializes acknowledgement and reversal.
 insert into public.cz_b2_reminder_reads(obligation_id,member_id,stage,revision) values(o.id,p_actor,kind,(select count(*) from public.cz_b2_ledger l join public.cz_b2_declarations d2 on d2.id=l.source_id where d2.obligation_id=o.id and l.kind='reversal')) on conflict do nothing;tid=o.id;
 elsif p_action='b2_parts_set' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or exists(select 1 from public.cz_b2_turns x where x.cycle_id=cid) then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_parts(cycle_id,member_id,parts,unit_override_xaf,due_override) values(cid,target,(p_payload->>'parts')::int,nullif(p_payload->>'unit_override_xaf','')::bigint,nullif(p_payload->>'due_override','')::date) on conflict(cycle_id,member_id) do update set parts=excluded.parts,unit_override_xaf=excluded.unit_override_xaf,due_override=excluded.due_override;tid=cid;
 elsif p_action='b2_cycle_open' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or not exists(select 1 from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and p.verified and p.phone_verified)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and not exists(select 1 from public.cz_b2_parts p join public.cz_b1_memberships m on m.group_id=gid and m.member_id=p.member_id join public.cz_b1_profiles pp on pp.id=p.member_id where p.cycle_id=cid and p.member_id=b.member_id and m.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 -- Draw remains locked before specialist review. Do not bypass collective rules with a fixed draft.
 if g.dossier->>'beneficiary_method' in ('random','draw') or (g.dossier->>'beneficiary_method' in ('vote','conditional') and c.mode is distinct from g.dossier->>'beneficiary_method') then raise exception 'mode not approved';end if;
 if c.mode not in ('fixed','negotiated','vote','conditional') or (c.mode in ('vote','conditional') and (c.decision_finalized_at is null or c.decision_result->>'approved' is distinct from 'true' or c.decision_policy is distinct from g.dossier->>'meeting_vote_rules' or c.mode is distinct from g.dossier->>'beneficiary_method')) then raise exception 'mode not enabled';end if;
 if c.mode='conditional' and exists(select 1 from public.cz_b2_parts cp join public.cz_b2_obligations b on b.member_id=cp.member_id join public.cz_b2_cycles z on z.id=b.cycle_id where cp.cycle_id=cid and z.group_id=gid and z.id<>cid and z.state='open' and b.due<business_day and b.amount_xaf>coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y where y.obligation_id=b.id and y.state='confirmed'),0)) then raise exception 'eligibility changed';end if;
 if c.mode='vote' and c.decision_electorate is distinct from (select coalesce(jsonb_agg(m.member_id::text order by m.member_id),'[]'::jsonb) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.active and pp.verified and pp.phone_verified) then raise exception 'electorate changed';end if;
 if c.plan_approved_by is null or c.plan_approved_by=p_actor or not exists(select 1 from public.cz_b1_mandates m join public.cz_b1_memberships mm on mm.group_id=m.group_id and mm.member_id=m.member_id join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=c.plan_approved_by and m.id=c.plan_mandate_id and m.role='controller' and m.state='accepted' and (m.expires_at is null or m.expires_at>now()) and mm.active and pp.verified and pp.phone_verified) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan not approved';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due,kind) select cid,x.member_id,i,coalesce(x.unit_override_xaf,c.unit_xaf),coalesce(x.due_override,c.due),case when x.unit_override_xaf is null then 'ordinary' else 'variable' end from public.cz_b2_parts x cross join lateral generate_series(1,x.parts) i where x.cycle_id=cid;
 update public.cz_b2_cycles set state='open' where id=cid;tid=cid;
 elsif p_action='b2_declare_grouped' then
 if c.state<>'open' or jsonb_typeof(p_payload->'allocations') is distinct from 'array' then raise exception 'forbidden';end if;
 if jsonb_array_length(p_payload->'allocations') not between 2 and 100 then raise exception 'invalid amount';end if;
 if (select count(distinct x->>'obligation_id') from jsonb_array_elements(p_payload->'allocations') x)<>jsonb_array_length(p_payload->'allocations') then raise exception 'conflict';end if;
 perform pg_advisory_xact_lock(hashtextextended('cotiz-b2-ref:'||(p_payload->>'method')||':'||(p_payload->>'reference_hash'),1));
 if exists(select 1 from public.cz_b2_declarations x where x.method=p_payload->>'method' and x.reference_hash=p_payload->>'reference_hash') or exists(select 1 from public.cz_b2_payment_batches x where x.method=p_payload->>'method' and x.reference_hash=p_payload->>'reference_hash') then raise exception 'conflict';end if;
 allocation_total=0;
 for allocation in select value from jsonb_array_elements(p_payload->'allocations') loop
  select * into o from public.cz_b2_obligations where id=(allocation->>'obligation_id')::uuid and cycle_id=cid;
  if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
  amount=(allocation->>'amount_xaf')::bigint;
  if amount is null or amount<=0 or amount>1000000000 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
  allocation_total=allocation_total+amount;
 end loop;
 if allocation_total is distinct from (p_payload->>'amount_xaf')::bigint or allocation_total>1000000000 then raise exception 'invalid amount';end if;
 insert into public.cz_b2_payment_batches(cycle_id,actor,amount_xaf,method,reference_hash,reference_mask) values(cid,p_actor,allocation_total,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into batch;
 for allocation in select value from jsonb_array_elements(p_payload->'allocations') loop
  insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask,batch_id) values((allocation->>'obligation_id')::uuid,p_actor,(allocation->>'amount_xaf')::bigint,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask',batch);
 end loop;tid=batch;
 update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_revision=1,receiver_notice_kind='declaration' where batch_id=batch and actor<>g.creator;
 elsif p_action in ('b2_declare','b2_proof','b2_confirm','b2_contest','b2_contest_reopen','b2_reject','b2_expire','b2_reverse','b2_reconcile','b2_sms_debit','b2_sms_credit','b2_sms_reconcile') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action='b2_declare' then
 select * into o from public.cz_b2_obligations where id=(p_payload->>'obligation_id')::uuid and cycle_id=cid;
 if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
 perform pg_advisory_xact_lock(hashtextextended('cotiz-b2-ref:'||(p_payload->>'method')||':'||(p_payload->>'reference_hash'),1));
 if exists(select 1 from public.cz_b2_payment_batches x where x.method=p_payload->>'method' and x.reference_hash=p_payload->>'reference_hash') then raise exception 'conflict';end if;
 insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask) values(o.id,p_actor,amount,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into tid;
 if p_actor<>g.creator then update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_revision=1,receiver_notice_kind='declaration' where id=tid;end if;
 else
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where x.id=(p_payload->>'id')::uuid and b.cycle_id=cid for update of x;
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 tid=d.id;why=case when p_action in ('b2_sms_debit','b2_sms_credit') then 'Documentary SMS evidence' else trim(coalesce(p_payload->>'reason','')) end;
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action in ('b2_sms_debit','b2_sms_credit') then
 if d.state not in ('declared','justified','confirmed') or d.method not in ('mtn_momo','orange_money') or p_payload->>'method' is distinct from d.method or p_payload->>'reference_hash' is distinct from d.reference_hash or (p_payload->>'amount_xaf')::bigint is distinct from (case when d.batch_id is null then d.amount_xaf else (select x.amount_xaf from public.cz_b2_payment_batches x where x.id=d.batch_id and x.cycle_id=cid and x.actor=d.actor) end) or length(coalesce(p_payload->>'sms_hash',''))<>64 or p_payload->>'provenance' is distinct from 'voluntary_share' then raise exception 'forbidden';end if;
 select trim(split_part(x.rule,'=',2)) into why from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where split_part(trim(x.rule),'=',1)=case d.method when 'mtn_momo' then 'COTIZ:B2:sms_mtn' else 'COTIZ:B2:sms_orange' end;
 if why is null or why !~ '^237[0-9]{9}$' or c.rules_version<>g.version then raise exception 'recipient rule missing';end if;
 if p_payload->>'merchant_hash' is not null and p_payload->>'merchant_hash' is distinct from encode(sha256(convert_to(why,'UTF8')),'hex') then raise exception 'recipient mismatch';end if;
 if p_payload->>'occurred_at' is not null and (p_payload->>'occurred_at')::timestamptz>now()+interval '5 minutes' then raise exception 'future evidence';end if;
 if d.batch_id is not null and exists(select 1 from public.cz_b2_declarations x where x.batch_id=d.batch_id and (x.state not in ('declared','justified','confirmed') or (p_action='b2_sms_debit' and x.sms_debit is not null) or (p_action='b2_sms_credit' and x.sms_credit is not null))) then raise exception 'batch proof conflict';end if;
 outj=jsonb_build_object('batch_id',d.batch_id,'actor',p_actor,'hash',p_payload->>'sms_hash','payer_hash',p_payload->>'payer_hash','merchant_hash',p_payload->>'merchant_hash','occurred_at',p_payload->>'occurred_at','received_at',now());
 if p_action='b2_sms_debit' then
 if o.member_id<>p_actor or d.actor<>p_actor or d.sms_debit is not null then raise exception 'forbidden';end if;
 update public.cz_b2_declarations set sms_debit=outj,receiver_notice_to=case when actor<>g.creator then g.creator end,receiver_notice_at=case when actor<>g.creator then now() end,receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='sms_debit' where id=tid or (d.batch_id is not null and batch_id=d.batch_id);
 else
 if not manager or d.actor=p_actor or d.sms_credit is not null then raise exception 'forbidden';end if;
 update public.cz_b2_declarations set sms_credit=outj where id=tid or (d.batch_id is not null and batch_id=d.batch_id);
 end if;
 elsif p_action='b2_sms_reconcile' then
 if not reviewer or p_actor=d.actor or p_actor=d.verifier or d.state<>'confirmed' or d.sms_debit is null or d.sms_credit is null or d.sms_debit->>'actor'=d.sms_credit->>'actor' or d.sms_credit->>'actor'=p_actor::text or d.sms_debit->>'hash'=d.sms_credit->>'hash' or c.rules_version<>g.version then raise exception 'forbidden';end if;
 select trim(split_part(x.rule,'=',2)) into kind from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where split_part(trim(x.rule),'=',1)=case d.method when 'mtn_momo' then 'COTIZ:B2:sms_mtn' else 'COTIZ:B2:sms_orange' end;
 if kind is null or kind !~ '^237[0-9]{9}$' or coalesce(d.sms_debit->>'merchant_hash',d.sms_credit->>'merchant_hash') is distinct from encode(sha256(convert_to(kind,'UTF8')),'hex') or (d.sms_debit->>'merchant_hash' is not null and d.sms_credit->>'merchant_hash' is not null and d.sms_debit->>'merchant_hash'<>d.sms_credit->>'merchant_hash') or (d.sms_debit->>'payer_hash' is not null and d.sms_credit->>'payer_hash' is not null and d.sms_debit->>'payer_hash'<>d.sms_credit->>'payer_hash') then raise exception 'sms pair mismatch';end if;
 if d.sms_debit->>'occurred_at' is not null and d.sms_credit->>'occurred_at' is not null and abs(extract(epoch from ((d.sms_debit->>'occurred_at')::timestamptz-(d.sms_credit->>'occurred_at')::timestamptz)))>300 then raise exception 'sms date mismatch';end if;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=(d.sms_credit->>'actor')::uuid and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,d.amount_xaf,'matched',p_actor,'Double SMS documentaire : '||why);
 update public.cz_b2_declarations set sms_reconciled_at=now(),sms_reconciled_by=p_actor where id=tid;
 elsif p_action='b2_proof' and o.member_id=p_actor and d.state='declared' then update public.cz_b2_declarations set state='justified',proof_note=why,receiver_notice_to=case when actor<>g.creator then g.creator end,receiver_notice_at=case when actor<>g.creator then now() end,receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='proof' where id=tid;
 elsif p_action='b2_confirm' and (manager or reviewer) and d.actor<>p_actor and d.state='justified' then
 update public.cz_b2_declarations set state='confirmed',verifier=p_actor,verified_at=now() where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'confirmation','documented_receipts','contributions',d.amount_xaf,p_actor,why);
 elsif p_action='b2_contest' and o.member_id=p_actor and d.state in ('declared','justified') then update public.cz_b2_declarations set state='contested',contest_note=why,contest_at=now(),contest_resolved_at=null,contest_resolved_by=null,contest_resolution_note=null where id=tid;
 elsif p_action='b2_contest_reopen' and reviewer and d.actor<>p_actor and d.state='contested' then update public.cz_b2_declarations set state='declared',proof_note=null,sms_debit=null,sms_credit=null,receiver_notice_to=case when actor<>g.creator then g.creator end,receiver_notice_at=case when actor<>g.creator then now() end,receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='reopened',contest_resolved_at=now(),contest_resolved_by=p_actor,contest_resolution_note=why where id=tid;
 elsif p_action='b2_reject' and (manager or reviewer) and d.actor<>p_actor and d.state in ('justified','contested','declared') then update public.cz_b2_declarations set state='rejected',verifier=p_actor,verified_at=now(),contest_resolved_at=case when d.state='contested' then now() else d.contest_resolved_at end,contest_resolved_by=case when d.state='contested' then p_actor else d.contest_resolved_by end,contest_resolution_note=case when d.state='contested' then why else d.contest_resolution_note end where id=tid;
 elsif p_action='b2_expire' and reviewer and d.actor<>p_actor and d.state='declared' and d.sms_debit is null and d.sms_credit is null and c.declaration_expiry_days is not null and (d.created_at at time zone 'Africa/Douala')::date+c.declaration_expiry_days<=business_day and not exists(select 1 from public.cz_b2_evidence e where e.declaration_id=d.id) then
 update public.cz_b2_declarations set state='expired',expired_by=p_actor,expired_at=now(),expiry_note=why where id=tid;
 elsif p_action='b2_reverse' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' and not exists(select 1 from public.cz_b2_cash_movements x where x.declaration_id=d.id and (x.state='pending' or (x.state='confirmed' and not exists(select 1 from public.cz_b2_cash_movements y where y.reverses_id=x.id and y.state='confirmed')))) then
 update public.cz_b2_declarations set state='reversed' where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'reversal','contributions','documented_receipts',d.amount_xaf,p_actor,why);
 elsif p_action='b2_reconcile' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 obs=(p_payload->>'observed_xaf')::bigint;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,why);
 else raise exception 'forbidden';end if;
 end if;
 elsif p_action='b2_statement_import' then
 if not reviewer or c.state<>'open' or jsonb_typeof(p_payload->'entries') is distinct from 'array' or jsonb_array_length(p_payload->'entries') not between 1 and 100 then raise exception 'forbidden';end if;
 if (select count(distinct a->>'id') from jsonb_array_elements(p_payload->'entries') a)<>jsonb_array_length(p_payload->'entries') then raise exception 'duplicate declaration';end if;
 for allocation in select value from jsonb_array_elements(p_payload->'entries') loop
 select dd.* into d from public.cz_b2_declarations dd join public.cz_b2_obligations bb on bb.id=dd.obligation_id where dd.id=(allocation->>'id')::uuid and bb.cycle_id=cid and dd.state='confirmed';
 if not found or d.actor=p_actor or d.verifier=p_actor or allocation->>'reference_hash' is distinct from d.reference_hash then raise exception 'forbidden';end if;
 obs=(allocation->>'observed_xaf')::bigint;period_end=(allocation->>'statement_date')::date;
 if obs is null or obs not between 0 and 1000000000 or period_end is null or period_end>business_day or length(trim(coalesce(allocation->>'proof_note',''))) not between 3 and 250 then raise exception 'invalid statement';end if;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(d.id,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,'Relevé '||period_end::text||' : '||trim(allocation->>'proof_note'));
 end loop;tid=cid;
 elsif p_action='b2_turn_designate' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated','vote','conditional') then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;pos=(p_payload->>'position')::int;part=(p_payload->>'part_no')::int;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid and member_id=target and part between 1 and parts) or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values(cid,pos,target,part) returning id into tid;
 elsif p_action='b2_turn_plan_reopen' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is null or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set plan_approved_by=null,plan_approved_at=null,plan_mandate_id=null where id=cid;tid=cid;
 elsif p_action='b2_turn_plan_edit' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated','vote','conditional') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid;
 if not found then raise exception 'forbidden';end if;
 pos=(p_payload->>'position')::int;if pos is null or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) or pos=f.position then raise exception 'forbidden';end if;
 select * into v from public.cz_b2_turns where cycle_id=cid and position=pos;
 if v.id is not null then update public.cz_b2_turns set position=(select max(x.position)+1 from public.cz_b2_turns x where x.cycle_id=cid) where id=f.id;update public.cz_b2_turns set position=f.position where id=v.id;end if;
 update public.cz_b2_turns set position=pos where id=f.id;tid=f.id;
 elsif p_action='b2_decision_publish' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or c.plan_approved_by is not null or c.decision_published_at is not null or c.mode not in ('vote','conditional') or c.mode is distinct from g.dossier->>'beneficiary_method' then raise exception 'forbidden';end if;
 why=g.dossier->>'meeting_vote_rules';
 if (c.mode='vote' and coalesce(why,'') !~ '^COTIZ:B2:quorum=([1-9]|[1-9][0-9]|100);majority=([1-9]|[1-9][0-9]|100)(;scope=individual)?$') or (c.mode='conditional' and why is distinct from 'COTIZ:B2:condition=no_overdue') then raise exception 'rule not approved';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) or exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and pp.verified and pp.phone_verified)) then raise exception 'plan incomplete';end if;
 if c.mode='conditional' and exists(select 1 from public.cz_b2_parts cp join public.cz_b2_obligations b on b.member_id=cp.member_id join public.cz_b2_cycles z on z.id=b.cycle_id where cp.cycle_id=cid and z.group_id=gid and z.id<>cid and z.state='open' and b.due<business_day and b.amount_xaf>coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y where y.obligation_id=b.id and y.state='confirmed'),0)) then raise exception 'ineligible parts';end if;
 outj=(select coalesce(jsonb_agg(m.member_id::text order by m.member_id),'[]'::jsonb) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.active and pp.verified and pp.phone_verified);if c.mode='vote' and jsonb_array_length(outj)<2 then raise exception 'electorate incomplete';end if;
 update public.cz_b2_cycles set decision_policy=why,decision_electorate=case when c.mode='vote' then outj else '[]'::jsonb end,decision_published_at=now() where id=cid;tid=cid;
 elsif p_action='b2_decision_vote_individual' then
 if c.state<>'draft' or c.mode<>'vote' or c.rules_version<>g.version or c.decision_policy not like '%;scope=individual' or c.decision_published_at is null or c.decision_finalized_at is not null or not (c.decision_electorate ? p_actor::text) or c.decision_ballots ? p_actor::text or jsonb_typeof(p_payload->'votes') is distinct from 'array' then raise exception 'forbidden';end if;
 if jsonb_array_length(p_payload->'votes')<>(select count(*) from public.cz_b2_turns where cycle_id=cid) or (select count(distinct x->>'id') from jsonb_array_elements(p_payload->'votes') x)<>jsonb_array_length(p_payload->'votes') or exists(select 1 from jsonb_array_elements(p_payload->'votes') x where coalesce(x->>'state','') not in ('yes','no','abstain') or not exists(select 1 from public.cz_b2_turns t where t.id=(x->>'id')::uuid and t.cycle_id=cid)) then raise exception 'incomplete ballot';end if;
 update public.cz_b2_cycles set decision_ballots=decision_ballots||jsonb_build_object(p_actor::text,(select jsonb_object_agg(x->>'id',x->>'state') from jsonb_array_elements(p_payload->'votes') x)) where id=cid;tid=cid;
 elsif p_action='b2_decision_vote' then
 if c.state<>'draft' or c.mode<>'vote' or c.rules_version<>g.version or c.decision_policy like '%;scope=individual' or c.decision_published_at is null or c.decision_finalized_at is not null or not (c.decision_electorate ? p_actor::text) or c.decision_ballots ? p_actor::text or coalesce(p_payload->>'state','') not in ('yes','no','abstain') then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set decision_ballots=c.decision_ballots||jsonb_build_object(p_actor::text,p_payload->>'state') where id=cid;tid=cid;
 elsif p_action='b2_decision_finalize' then
 if not reviewer or manager or c.state<>'draft' or c.rules_version<>g.version or c.decision_published_at is null or c.decision_finalized_at is not null or c.decision_policy is distinct from g.dossier->>'meeting_vote_rules' then raise exception 'forbidden';end if;
 if c.mode='vote' then
 if c.decision_electorate is distinct from (select coalesce(jsonb_agg(m.member_id::text order by m.member_id),'[]'::jsonb) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.active and pp.verified and pp.phone_verified) then raise exception 'electorate changed';end if;
 pos=jsonb_array_length(c.decision_electorate);
 if c.decision_policy like '%;scope=individual' then
 select count(*) into part from jsonb_each(c.decision_ballots);
 if part*100<pos*(substring(c.decision_policy from 'quorum=([0-9]+)'))::int then raise exception 'quorum not reached';end if;
 outj='[]'::jsonb;
 for allocation in select jsonb_build_object('id',t.id,'position',t.position) from public.cz_b2_turns t where t.cycle_id=cid order by t.position loop
 select count(*) filter(where v.value->>(allocation->>'id')='yes'),count(*) filter(where v.value->>(allocation->>'id')='no') into amount,obs from jsonb_each(c.decision_ballots) v;
 outj=outj||jsonb_build_array(allocation||jsonb_build_object('yes',amount,'no',obs,'abstain',part-amount-obs,'approved',amount+obs>0 and amount>obs and amount*100>=(amount+obs)*(substring(c.decision_policy from 'majority=([0-9]+)'))::int));
 end loop;
 outj=jsonb_build_object('approved',jsonb_array_length(outj)>0 and not exists(select 1 from jsonb_array_elements(outj) x where x->>'approved' is distinct from 'true'),'scope','individual','electorate',pos,'participation',part,'by_turn',outj);
 else
 select count(*),count(*) filter(where value='yes'),count(*) filter(where value='no') into part,amount,obs from jsonb_each_text(c.decision_ballots);
 if part*100<pos*(substring(c.decision_policy from 'quorum=([0-9]+)'))::int then raise exception 'quorum not reached';end if;
 outj=jsonb_build_object('approved',amount+obs>0 and amount>obs and amount*100>=(amount+obs)*(substring(c.decision_policy from 'majority=([0-9]+)'))::int,'electorate',pos,'participation',part,'yes',amount,'no',obs,'abstain',part-amount-obs);
 end if;
 elsif c.mode='conditional' then
 if exists(select 1 from public.cz_b2_parts cp join public.cz_b2_obligations b on b.member_id=cp.member_id join public.cz_b2_cycles z on z.id=b.cycle_id where cp.cycle_id=cid and z.group_id=gid and z.id<>cid and z.state='open' and b.due<business_day and b.amount_xaf>coalesce((select sum(y.amount_xaf) from public.cz_b2_declarations y where y.obligation_id=b.id and y.state='confirmed'),0)) then raise exception 'ineligible parts';end if;
 outj=jsonb_build_object('approved',true,'criterion','no_overdue','checked_on',business_day);
 else raise exception 'forbidden';end if;
 update public.cz_b2_cycles set decision_finalized_at=now(),decision_result=outj where id=cid;tid=cid;
 elsif p_action='b2_turn_plan_approve' then
 if not reviewer or manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated','vote','conditional') or c.rules_version<>g.version or (c.mode in ('vote','conditional') and (c.decision_finalized_at is null or c.decision_result->>'approved' is distinct from 'true')) then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan incomplete';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set plan_approved_by=p_actor,plan_approved_at=now(),plan_mandate_id=(select m.id from public.cz_b1_mandates m where m.group_id=gid and m.member_id=p_actor and m.role='controller' and m.state='accepted' and (m.expires_at is null or m.expires_at>now()) order by m.id limit 1) where id=cid;tid=cid;
 elsif p_action in ('b2_swap_propose','b2_swap_decide','b2_swap_approve') then
 if c.state<>'open' or c.mode<>'negotiated' then raise exception 'forbidden';end if;
 if p_action='b2_swap_propose' then
 select * into f from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'first_turn')::uuid and state='designated';
 select * into v from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'second_turn')::uuid and state='designated';
 if f.id is null or v.id is null or f.member_id=v.member_id or p_actor not in (f.member_id,v.member_id) or f.deferral_state in ('pending','approved') or v.deferral_state in ('pending','approved') or f.substitution_state in ('pending','consented','approved') or v.substitution_state in ('pending','consented','approved') then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_turn_swaps x where x.cycle_id=cid and x.state='pending' and (x.first_turn in (f.id,v.id) or x.second_turn in (f.id,v.id))) then raise exception 'conflict';end if;
 insert into public.cz_b2_turn_swaps(cycle_id,first_turn,second_turn,first_member,second_member,first_position,second_position,proposer,first_consent,second_consent,reason) values(cid,f.id,v.id,f.member_id,v.member_id,f.position,v.position,p_actor,f.member_id=p_actor,v.member_id=p_actor,trim(p_payload->>'reason')) returning id into tid;
 else
 select * into sw from public.cz_b2_turn_swaps where id=(p_payload->>'id')::uuid and cycle_id=cid and state='pending' for update;
 if not found then raise exception 'forbidden';end if;tid=sw.id;
 select * into f from public.cz_b2_turns where id=sw.first_turn and cycle_id=cid and state='designated';
 select * into v from public.cz_b2_turns where id=sw.second_turn and cycle_id=cid and state='designated';
 if p_action='b2_swap_decide' then
 if p_actor not in (sw.first_member,sw.second_member) or p_payload->>'state' not in ('consented','refused') then raise exception 'forbidden';end if;
 if p_payload->>'state'='refused' then update public.cz_b2_turn_swaps set state='refused',decided_at=now() where id=tid;
 else
 if f.id is null or v.id is null or f.position<>sw.first_position or v.position<>sw.second_position then raise exception 'conflict';end if;
 update public.cz_b2_turn_swaps set first_consent=first_consent or p_actor=first_member,second_consent=second_consent or p_actor=second_member where id=tid;
 end if;
 else
 if not reviewer or p_actor in (sw.first_member,sw.second_member) or not sw.first_consent or not sw.second_consent or f.id is null or v.id is null or f.position<>sw.first_position or v.position<>sw.second_position then raise exception 'forbidden';end if;
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (sw.first_member,sw.second_member) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 -- Spare position is transaction-local; no observer sees intermediate state.
 update public.cz_b2_turns set position=(select max(x.position)+1 from public.cz_b2_turns x where x.cycle_id=cid) where id=f.id;
 update public.cz_b2_turns set position=sw.first_position where id=v.id;
 update public.cz_b2_turns set position=sw.second_position where id=f.id;
 update public.cz_b2_turn_swaps set state='approved',approved_by=p_actor,decided_at=now() where id=tid;
 end if;
 end if;
 elsif p_action in ('b2_substitute_request','b2_substitute_decide','b2_substitute_review') then
 if c.state<>'open' or c.rules_version<>g.version or c.mode not in ('fixed','negotiated') or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:substitution=consent') then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' for update;
 if not found or f.deferral_state in ('pending','approved') or exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=f.id or x.second_turn=f.id)) then raise exception 'forbidden';end if;
 if p_action='b2_substitute_request' then
 target=(p_payload->>'member_id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if f.member_id<>p_actor or f.substitution_state is not null or target is null or target=p_actor or length(why) not between 3 and 250 or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_turns set substitute_member=target,substitution_state='pending',substitution_reason=why,substitution_requested_at=now() where id=f.id;
 elsif p_action='b2_substitute_decide' then
 if f.substitute_member is distinct from p_actor or f.substitution_state is distinct from 'pending' or coalesce(p_payload->>'state','') not in ('consented','refused') then raise exception 'forbidden';end if;
 update public.cz_b2_turns set substitution_state=p_payload->>'state',substitution_decided_at=now() where id=f.id;
 else
 if not reviewer or p_actor in (f.member_id,f.substitute_member) or f.substitution_state is distinct from 'consented' or coalesce(p_payload->>'state','') not in ('approved','refused') or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=f.substitute_member and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_turns set substitution_state=p_payload->>'state',substitution_reviewed_by=p_actor,substitution_reviewed_at=now() where id=f.id;
 end if;tid=f.id;
 elsif p_action in ('b2_turn_defer_request','b2_turn_defer_review') then
 if c.state<>'open' or c.mode not in ('fixed','negotiated') then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' for update;
 if not found or f.substitution_state in ('pending','consented','approved') or exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=f.id or x.second_turn=f.id)) then raise exception 'forbidden';end if;
 why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action='b2_turn_defer_request' then
 if f.member_id<>p_actor or f.deferral_state in ('pending','approved') or (p_payload->>'due') is null or (p_payload->>'due')::date<=business_day then raise exception 'forbidden';end if;
 update public.cz_b2_turns set deferral_date=(p_payload->>'due')::date,deferral_state='pending',deferral_requested_by=p_actor,deferral_requested_at=now(),deferral_reviewed_by=null,deferral_reviewed_at=null where id=f.id;
 else
 if not reviewer or f.member_id=p_actor or f.deferral_state is distinct from 'pending' or coalesce(p_payload->>'state','') not in ('approved','refused') or (p_payload->>'state'='approved' and f.deferral_date<=business_day) then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=f.member_id and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_turns set deferral_state=p_payload->>'state',deferral_reviewed_by=p_actor,deferral_reviewed_at=now() where id=f.id;
 end if;tid=f.id;
 elsif p_action='b2_turn_incident_report' then
 if c.state<>'open' or c.mode='random' or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:incident_hold=yes') then raise exception 'forbidden';end if;
 select * into f from public.cz_b2_turns where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' for update;
 if not found or not (manager or f.member_id=p_actor) or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 insert into public.cz_b2_turn_incidents(turn_id,reported_by,category,reason) values(f.id,p_actor,p_payload->>'incident_kind',trim(p_payload->>'reason')) returning id into tid;
 elsif p_action='b2_turn_incident_review' then
 if not reviewer or manager or c.state<>'open' or c.mode='random' or c.rules_version<>g.version or coalesce(p_payload->>'state','') not in ('hold','cleared') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_turn_incidents x set state=p_payload->>'state',reviewed_by=p_actor,reviewed_at=now(),review_note=trim(p_payload->>'reason') from public.cz_b2_turns t where x.id=(p_payload->>'id')::uuid and x.turn_id=t.id and t.cycle_id=cid and t.member_id<>p_actor and x.reported_by<>p_actor and x.state='pending' and (p_payload->>'state'='hold' or x.category in ('unavailable','other')) returning x.id into tid;
 -- A death/incapacity hold is not a mandate to substitute the beneficiary; no automatic clearance.
 elsif p_action='b2_turn_remit' then
 if not reviewer or c.state<>'open' then raise exception 'forbidden';end if;why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 update public.cz_b2_turns set state='remitted',remittance_note=why,remittance_by=p_actor,remitted_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' and member_id<>p_actor and (substitution_state is null or substitution_state in ('approved','refused')) and (substitution_state is distinct from 'approved' or (substitute_member<>p_actor and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=cz_b2_turns.substitute_member and m.active and pp.verified and pp.phone_verified))) and not exists(select 1 from public.cz_b2_turn_incidents x where x.turn_id=cz_b2_turns.id and x.state in ('pending','hold')) and deferral_state is distinct from 'pending' and (deferral_state is distinct from 'approved' or deferral_date<=business_day) and not exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=cz_b2_turns.id or x.second_turn=cz_b2_turns.id)) returning id into tid;
 elsif p_action='b2_turn_ack' then
 if c.state<>'open' then raise exception 'forbidden';end if;
 update public.cz_b2_turns set acknowledged_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and (case when substitution_state='approved' then substitute_member else member_id end)=p_actor and state='remitted' and acknowledged_at is null returning id into tid;
 elsif p_action='b2_goal_add_participant' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and kind='goal' and owner=p_actor and state='draft' for update;
 if not found or k.goal_access_rule is null or k.goal_withdrawal_rule is null then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'partner_role';
 if target is null or target=k.owner or target=k.reviewer or target=k.goal_partner or kind is null or kind not in ('contributor','beneficiary','both') or not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=target and mm.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_goal_partners(case_id,member_id,role) values(k.id,target,kind) returning id into tid;
 elsif p_action='b2_goal_participant_decide' then
 select k1.* into k from public.cz_b2_goal_partners x join public.cz_b2_cases k1 on k1.id=x.case_id where x.id=(p_payload->>'id')::uuid and x.member_id=p_actor and k1.cycle_id=cid and k1.state='draft' for update of k1;
 if not found then raise exception 'forbidden';end if;
 update public.cz_b2_goal_partners set state=p_payload->>'state',decided_at=now() where id=(p_payload->>'id')::uuid and ((state='pending' and p_payload->>'state' in ('accepted','refused')) or (state='accepted' and p_payload->>'state'='withdrawn' and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.contributor=p_actor))) returning id into tid;
 elsif p_action='b2_case_committee_publish' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and owner=p_actor and kind in ('loan','solidarity') and state='draft' and committee_published_at is null for update;
 if not found or c.rules_version<>g.version or k.reviewer is null or jsonb_typeof(p_payload->'members') is distinct from 'array' then raise exception 'forbidden';end if;
 select trim(x.rule) into why from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where split_part(trim(x.rule),'=',1)=case k.kind when 'loan' then 'COTIZ:B2:loan_committee' else 'COTIZ:B2:solidarity_committee' end;
 if coalesce(why,'') !~ '^COTIZ:B2:(loan|solidarity)_committee=([1-9]|[1-9][0-9]|100),([1-9]|[1-9][0-9]|100)
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a documentary dossier.
 batch=nullif(p_payload->>'second_reviewer','')::uuid;
 if kind='solidarity' then
  if target is null or batch is null or batch in (target,p_actor) or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 elsif batch is not null then raise exception 'forbidden';end if;
 if kind<>'goal' and nullif(p_payload->>'category','') is not null or kind<>'loan' and (nullif(p_payload->>'duration_months','') is not null or nullif(p_payload->>'contract_version','') is not null or nullif(p_payload->>'loan_conditions','') is not null or nullif(p_payload->>'loan_cost_xaf','') is not null or nullif(p_payload->>'loan_commission_xaf','') is not null or nullif(p_payload->>'recovery_terms','') is not null) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due,category,duration_months,contract_version,loan_conditions,loan_cost_xaf,loan_commission_xaf,recovery_terms,second_reviewer,solidarity_category,goal_access_rule,goal_withdrawal_rule) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date,nullif(p_payload->>'category',''),nullif(p_payload->>'duration_months','')::int,nullif(p_payload->>'contract_version',''),nullif(trim(p_payload->>'loan_conditions'),''),nullif(p_payload->>'loan_cost_xaf','')::bigint,nullif(p_payload->>'loan_commission_xaf','')::bigint,nullif(trim(p_payload->>'recovery_terms'),''),batch,case when kind='solidarity' then coalesce(nullif(p_payload->>'solidarity_category',''),'other') end,case when kind='goal' then nullif(trim(p_payload->>'goal_access_rule'),'') end,case when kind='goal' then nullif(trim(p_payload->>'goal_withdrawal_rule'),'') end) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close','b2_solidarity_remit','b2_solidarity_ack','b2_solidarity_appeal','b2_solidarity_appeal_review','b2_goal_partner_offer','b2_goal_partner_decide','b2_guarantor_release') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_goal_partner_offer' and k.kind='goal' and k.owner=p_actor and k.state='draft' and k.goal_partner is null then
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'partner_role';
 if kind is null or kind not in ('contributor','beneficiary','both') or target is null or target in (k.owner,k.reviewer) or k.goal_access_rule is null or k.goal_withdrawal_rule is null or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_cases set goal_partner=target,goal_partner_role=p_payload->>'partner_role',goal_partner_state='pending' where id=tid;
 elsif p_action='b2_goal_partner_decide' and k.kind='goal' and k.goal_partner=p_actor and k.state='draft' and ((k.goal_partner_state='pending' and p_payload->>'state' in ('accepted','refused')) or (k.goal_partner_state='accepted' and p_payload->>'state'='withdrawn' and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.contributor=p_actor))) then update public.cz_b2_cases set goal_partner_state=p_payload->>'state' where id=tid;
 elsif p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.reviewer and m.active and pp.verified and pp.phone_verified) and (k.kind<>'solidarity' or (k.second_reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.second_reviewer and m.active and pp.verified and pp.phone_verified))) and (k.kind<>'goal' or k.goal_partner is null or (k.goal_partner_state='accepted' and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.goal_partner and m.active and pp.verified and pp.phone_verified))) and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and (gp.state='pending' or (gp.state='accepted' and not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=gp.member_id and mm.active and pp.verified and pp.phone_verified)))) and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.kind='solidarity' and k.committee_published_at is null and k.state='submitted' and p_actor in (k.reviewer,k.second_reviewer) and p_payload->>'state' in ('recorded','refused') then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<0 or amount>k.amount_xaf or (p_payload->>'state'='recorded' and amount=0) or (p_payload->>'state'='refused' and amount<>0) then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.first_decision is null then update public.cz_b2_cases set first_decision=p_payload->>'state',first_amount_xaf=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.second_decision is null then update public.cz_b2_cases set second_decision=p_payload->>'state',second_amount_xaf=amount where id=tid;
 else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.first_decision is not null and k.second_decision is not null then
  if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
  if k.first_decision=k.second_decision and k.first_amount_xaf=k.second_amount_xaf then update public.cz_b2_cases set state=k.first_decision,aid_amount_xaf=k.first_amount_xaf,review_note='Documentary dual review only' where id=tid;
  else update public.cz_b2_cases set state='disputed',review_note='Documentary disagreement' where id=tid;end if;
 end if;
 elsif p_action='b2_solidarity_remit' and k.kind='solidarity' and k.state='recorded' and p_actor in (k.reviewer,k.second_reviewer) and k.remittance_at is null and (p_payload->>'amount_xaf')::bigint=k.aid_amount_xaf then update public.cz_b2_cases set remittance_by=p_actor,remittance_at=now() where id=tid;
 elsif p_action='b2_solidarity_ack' and k.kind='solidarity' and k.state='recorded' and k.owner=p_actor and k.remittance_at is not null and k.received_at is null then update public.cz_b2_cases set received_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal' and k.kind='solidarity' and k.committee_published_at is null and k.owner=p_actor and k.state in ('refused','disputed') and k.appeal_at is null then update public.cz_b2_cases set appeal_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal_review' and k.kind='solidarity' and k.state in ('refused','disputed') and k.appeal_at is not null and k.appeal_resolved_at is null and p_actor in (k.reviewer,k.second_reviewer) then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;if amount is null or amount<0 or amount>k.amount_xaf then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.appeal_first_amount is null then update public.cz_b2_cases set appeal_first_amount=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.appeal_second_amount is null then update public.cz_b2_cases set appeal_second_amount=amount where id=tid;else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.appeal_first_amount is not null and k.appeal_second_amount is not null then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 if k.appeal_first_amount=k.appeal_second_amount then update public.cz_b2_cases set state=case when k.appeal_first_amount=0 then 'refused' else 'recorded' end,aid_amount_xaf=k.appeal_first_amount,appeal_resolved_at=now(),review_note='Documentary appeal consensus' where id=tid;else update public.cz_b2_cases set state='disputed',review_note='Documentary appeal disagreement' where id=tid;end if;end if;
 elsif p_action='b2_guarantor_release' and k.kind='loan' and k.state='closed' and p_actor=k.reviewer then
 update public.cz_b2_guarantors set state='released',decided_at=now() where case_id=k.id and member_id=(p_payload->>'member_id')::uuid and state='consented' returning id into tid;
 elsif p_action='b2_case_review' and k.kind<>'solidarity' and k.committee_published_at is null and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.appeal_at is null or k.appeal_resolved_at is not null) and (k.kind<>'solidarity' or k.state='refused' or k.received_at is not null) and (k.state='refused' or (k.kind<>'goal' or (k.goal_partner is null and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.state='accepted')) or k.amount_xaf=coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0)) and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due') is null or (p_payload->>'due')::date<business_day then raise exception 'forbidden';end if;
 kind=coalesce(nullif(p_payload->>'severity',''),'medium');batch=coalesce(nullif(p_payload->>'assignee','')::uuid,p_actor);
 if kind not in ('low','medium','high','critical') or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified and ((batch=g.creator and pp.organizer) or exists(select 1 from public.cz_b1_mandates md where md.group_id=gid and md.member_id=batch and md.state='accepted' and md.role='controller' and (md.expires_at is null or md.expires_at>now())))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due,severity,assignee) values(target,p_actor,'plan',why,(p_payload->>'due')::date,kind,batch) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.id=(select z.id from public.cz_b2_discrepancy_events z where z.reconciliation_id=target and z.kind='plan' order by z.created_at desc,z.id desc limit 1) and x.actor<>p_actor and x.assignee is distinct from p_actor) then raise exception 'forbidden';end if;
 obs=(p_payload->>'observed_xaf')::bigint;if obs is distinct from d.amount_xaf then raise exception 'difference remains';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,observed_xaf) values(target,p_actor,'resolved',why,obs) returning id into tid;
 end if;
 elsif p_action in ('b2_schedule_add','b2_guarantor_offer','b2_guarantor_decide','b2_schedule_declare','b2_schedule_review') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action in ('b2_schedule_add','b2_guarantor_offer') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid;
 if not found or k.owner<>p_actor or k.state<>'draft' or k.kind not in ('goal','loan') then raise exception 'forbidden';end if;
 if p_action='b2_schedule_add' then
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>k.amount_xaf-coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0) or (p_payload->>'due')::date>k.due then raise exception 'invalid amount';end if;
 target=coalesce(nullif(p_payload->>'member_id','')::uuid,k.owner);
 if target<>k.owner and (k.kind<>'goal' or not ((target is not distinct from k.goal_partner and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=target and gp.state='accepted' and gp.role in ('contributor','both')))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf,contributor) values(k.id,(p_payload->>'due')::date,amount,target) returning id into tid;
 else
 target=(p_payload->>'member_id')::uuid;
 if k.kind<>'loan' or target=p_actor or target=k.reviewer or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_guarantors(case_id,member_id) values(k.id,target) returning id into tid;
 end if;
 elsif p_action='b2_guarantor_decide' then
 select k1.* into k from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id where x.id=(p_payload->>'id')::uuid and x.member_id=p_actor and k1.cycle_id=cid;
 if not found or k.state not in ('draft','submitted') then raise exception 'forbidden';end if;
 update public.cz_b2_guarantors set state=p_payload->>'state',decided_at=now() where id=(p_payload->>'id')::uuid and ((state='pending' and p_payload->>'state' in ('consented','refused')) or (state='consented' and p_payload->>'state'='withdrawn')) returning id into tid;
 elsif p_action='b2_schedule_declare' then
 select k1.* into k from public.cz_b2_case_schedule q join public.cz_b2_cases k1 on k1.id=q.case_id where q.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.state<>'recorded' or not exists(select 1 from public.cz_b2_case_schedule q where q.id=(p_payload->>'id')::uuid and coalesce(q.contributor,k.owner)=p_actor) or (k.owner<>p_actor and (k.kind<>'goal' or not ((k.goal_partner is not distinct from p_actor and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=p_actor and gp.state='accepted' and gp.role in ('contributor','both'))))) then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action='b2_cash_create' then
 if not manager or c.state<>'open' then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cashboxes(cycle_id,label,kind,responsible) values(cid,trim(p_payload->>'label'),p_payload->>'cash_kind',target) returning id into tid;
 elsif p_action in ('b2_cash_propose','b2_cash_review','b2_cash_count','b2_cash_count_review','b2_cash_period_request','b2_cash_period_review','b2_cash_period_cancel') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 select * into cash from public.cz_b2_cashboxes where id=(p_payload->>'cashbox_id')::uuid and cycle_id=cid for update;
 if not found or not (manager or reviewer or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed';
 why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action in ('b2_cash_propose','b2_cash_review') and (exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='closed' and x.through_date>=business_day)) then raise exception 'period locked';end if;
 if p_action='b2_cash_propose' then
 if exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'inventory pending';end if;
 if not (manager or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 kind=p_payload->>'movement_kind';amount=(p_payload->>'amount_xaf')::bigint;target=nullif(p_payload->>'source_id','')::uuid;dir=p_payload->>'direction';
 if kind='contribution' then
 select y.* into d from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where y.id=target and b.cycle_id=cid and y.state='confirmed' and y.method='cash';
 if not found or amount is distinct from d.amount_xaf or dir is distinct from 'in' then raise exception 'forbidden';end if;
 elsif kind='reversal' then
 select m.* into movement from public.cz_b2_cash_movements m where m.id=target and m.cashbox_id=cash.id and m.state='confirmed' and m.kind<>'reversal';
 if not found or amount is distinct from movement.amount_xaf or dir is distinct from (case when movement.direction='in' then 'out' else 'in' end) then raise exception 'forbidden';end if;
 elsif kind in ('expense','restitution') then
 if target is not null or dir is distinct from 'out' then raise exception 'forbidden';end if;
 elsif kind in ('penalty','advance','regularization') then
 if target is not null or dir is distinct from 'in' then raise exception 'forbidden';end if;
 else raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_movements(cashbox_id,kind,direction,amount_xaf,declaration_id,reverses_id,actor,note,entry_date) values(cash.id,kind,dir,amount,case when kind='contribution' then target end,case when kind='reversal' then target end,p_actor,why,business_day) returning id into tid;
 elsif p_action='b2_cash_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into movement from public.cz_b2_cash_movements where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or movement.actor=p_actor or p_payload->>'state' not in ('confirmed','refused') then raise exception 'forbidden';end if;
 if p_payload->>'state'='confirmed' then
 if movement.direction='out' and movement.amount_xaf>balance then raise exception 'insufficient documented balance';end if;
 if movement.declaration_id is not null and not exists(select 1 from public.cz_b2_declarations x where x.id=movement.declaration_id and x.state='confirmed') then raise exception 'forbidden';end if;
 end if;
 update public.cz_b2_cash_movements set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=movement.id returning id into tid;
 elsif p_action='b2_cash_count' then
 if not (manager or cash.responsible=p_actor) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 target=nullif(p_payload->>'source_id','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b2_cash_counts x where x.id=target and x.cashbox_id=cash.id and x.state='difference') then raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_counts(cashbox_id,actor,expected_xaf,observed_xaf,note,count_date,resolves_id) values(cash.id,p_actor,balance,(p_payload->>'observed_xaf')::bigint,why,business_day,target) returning id into tid;
 elsif p_action='b2_cash_count_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into count_row from public.cz_b2_cash_counts where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or count_row.actor=p_actor or count_row.expected_xaf<>balance then raise exception 'conflict';end if;
 update public.cz_b2_cash_counts set state=case when observed_xaf=expected_xaf then 'matched' else 'difference' end,verified_by=p_actor,verified_at=now() where id=count_row.id returning id into tid;
 if count_row.resolves_id is not null and count_row.observed_xaf=count_row.expected_xaf then update public.cz_b2_cash_counts set state='resolved' where id=count_row.resolves_id and state='difference';end if;
 elsif p_action='b2_cash_period_request' then
 if not manager or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 period_end=(p_payload->>'due')::date;kind=p_payload->>'period_kind';
 if period_end is null or period_end>business_day or kind not in ('day','week','month') then raise exception 'forbidden';end if;
 period_start=case kind when 'day' then period_end when 'week' then date_trunc('week',period_end::timestamp)::date when 'month' then date_trunc('month',period_end::timestamp)::date end;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_end;
 if (kind='week' and period_end<>period_start+6) or (kind='month' and period_end<>(period_start+interval '1 month - 1 day')::date) then raise exception 'invalid period end';end if;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_end and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_end),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 insert into public.cz_b2_cash_periods(cashbox_id,kind,from_date,through_date,requested_by) values(cash.id,kind,period_start,period_end,p_actor) returning id into tid;
 else
 select * into period_row from public.cz_b2_cash_periods where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found then raise exception 'forbidden';end if;
 if p_action='b2_cash_period_cancel' then
 if not (manager or reviewer) then raise exception 'forbidden';end if;
 update public.cz_b2_cash_periods set state='cancelled' where id=period_row.id returning id into tid;
 else
 if not reviewer or p_actor=period_row.requested_by or p_actor=cash.responsible then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_row.through_date;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_row.through_date and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_row.through_date),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 update public.cz_b2_cash_periods set state='closed',approved_by=p_actor,closed_at=now(),report=jsonb_build_object('in_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='in' and x.entry_date between period_row.from_date and period_row.through_date),'out_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='out' and x.entry_date between period_row.from_date and period_row.through_date),'documented_balance_xaf',balance,'custody',false) where id=period_row.id returning id into tid;
 end if;
 end if;
 elsif p_action='b2_conditional_close_request' then
 if not manager or c.state<>'open' or c.rules_version<>g.version or c.closure_requested_by is not null or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 or exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') then raise exception 'forbidden';end if;
 outj=jsonb_build_object('provisional',true,'custody',false,'unpaid_obligations',(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'remaining_xaf',b.amount_xaf-coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0))), '[]') from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf>coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0)),'unresolved_declarations',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation rr where rr.declaration_id=x.id and (rr.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=rr.id and e.kind='resolved'))))))),'unacknowledged_turns',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_turns x where x.cycle_id=cid and (x.state<>'remitted' or x.acknowledged_at is null)),'open_cases_count',(select count(*) from public.cz_b2_cases x where x.cycle_id=cid and x.state<>'closed'),'pending_swaps_count',(select count(*) from public.cz_b2_turn_swaps x where x.cycle_id=cid and x.state='pending'),'unresolved_inventories',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_counts x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state in ('pending','difference')),'pending_cash_movements',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'),'pending_cash_periods',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_periods x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'));
 insert into public.cz_b2_conditional_reports(cycle_id,rules_version,requested_by,reason,report) values(cid,c.rules_version,p_actor,trim(p_payload->>'reason'),outj) returning id into tid;
 elsif p_action='b2_conditional_close_review' then
 if not reviewer or manager or c.state<>'open' or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or coalesce(p_payload->>'state','') not in ('approved','refused') then raise exception 'forbidden';end if;
 update public.cz_b2_conditional_reports set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and rules_version=c.rules_version and requested_by<>p_actor and state='pending' returning id into tid;
 -- Conditional report is an archived intermediate decision; open obligations remain actionable.
 elsif p_action='b2_cycle_close_cancel' then
 if c.state<>'open' or c.closure_requested_by is null or not (manager or reviewer) or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set closure_requested_by=null,closure_requested_at=null where id=cid;tid=cid;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') or exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted' and acknowledged_at is not null)<>(select count(*) from public.cz_b2_obligations b where b.cycle_id=cid and b.kind in ('ordinary','variable'))
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') or exists(select 1 from public.cz_b2_turn_swaps where cycle_id=cid and state='pending') or exists(select 1 from public.cz_b2_cashboxes b where b.cycle_id=cid and (exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=b.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=b.id and x.state in ('pending','difference')) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=b.id and x.state='pending'))) then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;
 else
 insert into public.cz_b2_closure_reports(cycle_id,requested_by,approved_by,rules_version,report) values(cid,c.closure_requested_by,p_actor,c.rules_version,jsonb_build_object('expected_xaf',(select coalesce(sum(b.amount_xaf),0) from public.cz_b2_obligations b where b.cycle_id=cid),'declared_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state in ('declared','justified','confirmed','contested')),'confirmed_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'reconciled_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'turns_remitted',(select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted'),'unresolved_discrepancies',0,'decision_result',c.decision_result,'closed_case_counts',(select coalesce(jsonb_object_agg(q.kind,q.n),'{}') from (select kind,count(*) n from public.cz_b2_cases where cycle_id=cid group by kind) q),'cash_by_kind',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select x.kind,x.direction,sum(x.amount_xaf) amount_xaf from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='confirmed' group by x.kind,x.direction) q),'conditional_reports',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='approved'),'custody',false,'closed_at',now()));
 update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;
 end if;tid=cid;
 else raise exception 'forbidden';end if;
 end if;
 if tid is null then raise exception 'forbidden';end if;
 outj=jsonb_build_object('id',tid,'state','acknowledged');
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,p_action,tid,p_request);
 insert into public.cz_b1_receipts values(p_actor,p_request,p_action,p_payload,outj);
 return outj;
end $body$;
revoke all on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) to service_role;
create function public.cz_b2_evidence_access(p_actor uuid,p_session uuid,p_group uuid,p_id uuid,p_mode text,p_request uuid,p_key text default null,p_mime text default null,p_bytes int default null,p_sha text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $proof$
declare g public.cz_b1_groups%rowtype; d public.cz_b2_declarations%rowtype; e public.cz_b2_evidence%rowtype; can_review boolean; tid uuid;
begin
 if p_request is null or not public.cz_b1_session_valid(p_actor,p_session) or not exists(select 1 from public.cz_b1_profiles where id=p_actor and verified and phone_verified) then raise exception 'forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into g from public.cz_b1_groups where id=p_group and state='active' for update;
 if not found or not exists(select 1 from public.cz_b1_memberships where group_id=g.id and member_id=p_actor and active) then raise exception 'forbidden';end if;
 can_review=(g.creator=p_actor and exists(select 1 from public.cz_b1_profiles where id=p_actor and organizer)) or exists(select 1 from public.cz_b1_mandates where group_id=g.id and member_id=p_actor and role='controller' and state='accepted' and (expires_at is null or expires_at>now()));
 if p_mode='read' then
 select ee.* into e from public.cz_b2_evidence ee join public.cz_b2_declarations dd on dd.id=ee.declaration_id join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where ee.id=p_id and z.group_id=g.id and (b.member_id=p_actor or can_review);
 if not found then raise exception 'forbidden';end if;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_read',e.id,p_request);
 return jsonb_build_object('key',e.object_key,'mime',e.mime,'bytes',e.bytes,'sha256',e.sha256);
 end if;
 if p_mode not in ('prepare','attach') then raise exception 'forbidden';end if;
 select dd.* into d from public.cz_b2_declarations dd join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where dd.id=p_id and z.group_id=g.id and z.state='open' and z.closure_requested_by is null and b.member_id=p_actor for update of dd;
 if not found then raise exception 'forbidden';end if;
 select * into e from public.cz_b2_evidence where owner=p_actor and request_id=p_request;
 if found then
 if e.declaration_id<>p_id or (e.mime,e.bytes,e.sha256) is distinct from (p_mime,p_bytes,p_sha) then raise exception 'conflict';end if;
 return jsonb_build_object('state','acknowledged','id',e.id,'key',e.object_key);
 end if;
 if d.state not in ('declared','justified') or p_mime is null or p_mime not in ('image/jpeg','image/png','application/pdf') or p_bytes is null or p_bytes not between 1 and 5242880 or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' then raise exception 'forbidden';end if;
 if (select count(*) from public.cz_b2_evidence where declaration_id=p_id)>=5 then raise exception 'limit';end if;
 if p_mode='prepare' then return jsonb_build_object('state','allowed');end if;
 if p_key is null or p_key !~ ('^'||g.id::text||'/'||p_id::text||'/[0-9a-f-]{36}$') then raise exception 'forbidden';end if;
 insert into public.cz_b2_evidence(declaration_id,owner,object_key,mime,bytes,sha256,request_id) values(p_id,p_actor,p_key,p_mime,p_bytes,p_sha,p_request) returning id into tid;
 update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='attachment' where id=p_id and actor<>g.creator;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_attach',tid,p_request);
 return jsonb_build_object('state','acknowledged','id',tid,'key',p_key);
end $proof$;
revoke all on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) from public,anon,authenticated;
grant execute on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) to service_role;
commit;
 then raise exception 'committee rule not approved';end if;
 pos=jsonb_array_length(p_payload->'members');
 if pos not between 2 and 50 or (select count(distinct value) from jsonb_array_elements_text(p_payload->'members'))<>pos then raise exception 'invalid electorate';end if;
 if exists(select 1 from jsonb_array_elements_text(p_payload->'members') x(member) where x.member::uuid in (k.owner,k.reviewer) or not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=x.member::uuid and mm.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 if k.kind='solidarity' and not (p_payload->'members' ? k.second_reviewer::text) then raise exception 'second examiner required';end if;
 update public.cz_b2_cases set committee_policy=why,committee_electorate=(select jsonb_agg(value order by value) from jsonb_array_elements_text(p_payload->'members')),committee_published_at=now() where id=k.id;tid=k.id;
 elsif p_action='b2_case_committee_vote' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and state='submitted' and committee_published_at is not null and committee_finalized_at is null for update;
 if not found or c.rules_version<>g.version or not (k.committee_electorate ? p_actor::text) or k.committee_ballots ? p_actor::text or coalesce(p_payload->>'state','') not in ('yes','no','abstain') then raise exception 'forbidden';end if;
 if not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)=k.committee_policy) or exists(select 1 from jsonb_array_elements_text(k.committee_electorate||jsonb_build_array(k.reviewer::text)) x(member) where not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=x.member::uuid and mm.active and pp.verified and pp.phone_verified)) then raise exception 'electorate changed';end if;
 amount=nullif(p_payload->>'amount_xaf','')::bigint;
 if k.kind='loan' then if amount is not null then raise exception 'invalid amount';end if;
 elsif p_payload->>'state'='yes' then if amount is null or amount not between 1 and k.amount_xaf then raise exception 'invalid amount';end if;
 else if amount is not null and amount<>0 then raise exception 'invalid amount';end if;amount=0;end if;
 update public.cz_b2_cases set committee_ballots=committee_ballots||jsonb_build_object(p_actor::text,jsonb_build_object('choice',p_payload->>'state','amount_xaf',amount)) where id=k.id;tid=k.id;
 elsif p_action='b2_case_committee_finalize' then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid and state='submitted' and reviewer=p_actor and committee_published_at is not null and committee_finalized_at is null for update;
 if not found or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)=k.committee_policy) or exists(select 1 from jsonb_array_elements_text(k.committee_electorate) x(member) where not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=x.member::uuid and mm.active and pp.verified and pp.phone_verified)) then raise exception 'forbidden';end if;
 pos=jsonb_array_length(k.committee_electorate);
 select count(*),count(*) filter(where value->>'choice'<>'abstain'),count(*) filter(where value->>'choice'='no') into part,allocation_total,obs from jsonb_each(k.committee_ballots);
 if part*100<pos*split_part(split_part(k.committee_policy,'=',2),',',1)::int or allocation_total=0 then raise exception 'quorum not reached';end if;
 if k.kind='loan' then
 select count(*) into amount from jsonb_each(k.committee_ballots) where value->>'choice'='yes';
 mode=case when amount>obs and amount*100>=allocation_total*split_part(split_part(k.committee_policy,'=',2),',',2)::int then 'recorded' when obs>amount and obs*100>=allocation_total*split_part(split_part(k.committee_policy,'=',2),',',2)::int then 'refused' else 'disputed' end;
 outj=jsonb_build_object('state',mode,'participation',part,'electorate',pos,'yes',amount,'no',obs,'abstain',part-allocation_total,'financial_activity_enabled',false);
 else
 select q.a,q.n into amount,obs from (select (value->>'amount_xaf')::bigint a,count(*) n from jsonb_each(k.committee_ballots) where value->>'choice'<>'abstain' group by 1) q order by q.n desc,q.a limit 1;
 mode=case when obs*2>allocation_total and obs*100>=allocation_total*split_part(split_part(k.committee_policy,'=',2),',',2)::int then case when amount=0 then 'refused' else 'recorded' end else 'disputed' end;
 outj=jsonb_build_object('state',mode,'participation',part,'electorate',pos,'agreement',obs,'aid_amount_xaf',case when mode='recorded' then amount when mode='refused' then 0 else null end,'financial_activity_enabled',false);
 end if;
 update public.cz_b2_cases set committee_result=outj,committee_finalized_at=now(),state=mode,aid_amount_xaf=case when k.kind='solidarity' and mode='recorded' then amount when k.kind='solidarity' and mode='refused' then 0 else null end,review_note='Documentary committee decision' where id=k.id;tid=k.id;
 elsif p_action='b2_case_create' then
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a documentary dossier.
 batch=nullif(p_payload->>'second_reviewer','')::uuid;
 if kind='solidarity' then
  if target is null or batch is null or batch in (target,p_actor) or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 elsif batch is not null then raise exception 'forbidden';end if;
 if kind<>'goal' and nullif(p_payload->>'category','') is not null or kind<>'loan' and (nullif(p_payload->>'duration_months','') is not null or nullif(p_payload->>'contract_version','') is not null or nullif(p_payload->>'loan_conditions','') is not null or nullif(p_payload->>'loan_cost_xaf','') is not null or nullif(p_payload->>'loan_commission_xaf','') is not null or nullif(p_payload->>'recovery_terms','') is not null) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due,category,duration_months,contract_version,loan_conditions,loan_cost_xaf,loan_commission_xaf,recovery_terms,second_reviewer,solidarity_category,goal_access_rule,goal_withdrawal_rule) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date,nullif(p_payload->>'category',''),nullif(p_payload->>'duration_months','')::int,nullif(p_payload->>'contract_version',''),nullif(trim(p_payload->>'loan_conditions'),''),nullif(p_payload->>'loan_cost_xaf','')::bigint,nullif(p_payload->>'loan_commission_xaf','')::bigint,nullif(trim(p_payload->>'recovery_terms'),''),batch,case when kind='solidarity' then coalesce(nullif(p_payload->>'solidarity_category',''),'other') end,case when kind='goal' then nullif(trim(p_payload->>'goal_access_rule'),'') end,case when kind='goal' then nullif(trim(p_payload->>'goal_withdrawal_rule'),'') end) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close','b2_solidarity_remit','b2_solidarity_ack','b2_solidarity_appeal','b2_solidarity_appeal_review','b2_goal_partner_offer','b2_goal_partner_decide','b2_guarantor_release') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_goal_partner_offer' and k.kind='goal' and k.owner=p_actor and k.state='draft' and k.goal_partner is null then
 target=(p_payload->>'member_id')::uuid;kind=p_payload->>'partner_role';
 if kind is null or kind not in ('contributor','beneficiary','both') or target is null or target in (k.owner,k.reviewer) or k.goal_access_rule is null or k.goal_withdrawal_rule is null or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 update public.cz_b2_cases set goal_partner=target,goal_partner_role=p_payload->>'partner_role',goal_partner_state='pending' where id=tid;
 elsif p_action='b2_goal_partner_decide' and k.kind='goal' and k.goal_partner=p_actor and k.state='draft' and ((k.goal_partner_state='pending' and p_payload->>'state' in ('accepted','refused')) or (k.goal_partner_state='accepted' and p_payload->>'state'='withdrawn' and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.contributor=p_actor))) then update public.cz_b2_cases set goal_partner_state=p_payload->>'state' where id=tid;
 elsif p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.reviewer and m.active and pp.verified and pp.phone_verified) and (k.kind<>'solidarity' or (k.second_reviewer is not null and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.second_reviewer and m.active and pp.verified and pp.phone_verified))) and (k.kind<>'goal' or k.goal_partner is null or (k.goal_partner_state='accepted' and exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=k.goal_partner and m.active and pp.verified and pp.phone_verified))) and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and (gp.state='pending' or (gp.state='accepted' and not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_profiles pp on pp.id=mm.member_id where mm.group_id=gid and mm.member_id=gp.member_id and mm.active and pp.verified and pp.phone_verified)))) and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.kind='solidarity' and k.state='submitted' and p_actor in (k.reviewer,k.second_reviewer) and p_payload->>'state' in ('recorded','refused') then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<0 or amount>k.amount_xaf or (p_payload->>'state'='recorded' and amount=0) or (p_payload->>'state'='refused' and amount<>0) then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.first_decision is null then update public.cz_b2_cases set first_decision=p_payload->>'state',first_amount_xaf=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.second_decision is null then update public.cz_b2_cases set second_decision=p_payload->>'state',second_amount_xaf=amount where id=tid;
 else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.first_decision is not null and k.second_decision is not null then
  if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
  if k.first_decision=k.second_decision and k.first_amount_xaf=k.second_amount_xaf then update public.cz_b2_cases set state=k.first_decision,aid_amount_xaf=k.first_amount_xaf,review_note='Documentary dual review only' where id=tid;
  else update public.cz_b2_cases set state='disputed',review_note='Documentary disagreement' where id=tid;end if;
 end if;
 elsif p_action='b2_solidarity_remit' and k.kind='solidarity' and k.state='recorded' and p_actor in (k.reviewer,k.second_reviewer) and k.remittance_at is null and (p_payload->>'amount_xaf')::bigint=k.aid_amount_xaf then update public.cz_b2_cases set remittance_by=p_actor,remittance_at=now() where id=tid;
 elsif p_action='b2_solidarity_ack' and k.kind='solidarity' and k.state='recorded' and k.owner=p_actor and k.remittance_at is not null and k.received_at is null then update public.cz_b2_cases set received_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal' and k.kind='solidarity' and k.owner=p_actor and k.state in ('refused','disputed') and k.appeal_at is null then update public.cz_b2_cases set appeal_at=now() where id=tid;
 elsif p_action='b2_solidarity_appeal_review' and k.kind='solidarity' and k.state in ('refused','disputed') and k.appeal_at is not null and k.appeal_resolved_at is null and p_actor in (k.reviewer,k.second_reviewer) then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;if amount is null or amount<0 or amount>k.amount_xaf then raise exception 'invalid amount';end if;
 if p_actor=k.reviewer and k.appeal_first_amount is null then update public.cz_b2_cases set appeal_first_amount=amount where id=tid;
 elsif p_actor=k.second_reviewer and k.appeal_second_amount is null then update public.cz_b2_cases set appeal_second_amount=amount where id=tid;else raise exception 'conflict';end if;
 select * into k from public.cz_b2_cases where id=tid;
 if k.appeal_first_amount is not null and k.appeal_second_amount is not null then
 if (select count(*) from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id in (k.reviewer,k.second_reviewer) and m.active and pp.verified and pp.phone_verified)<>2 then raise exception 'forbidden';end if;
 if k.appeal_first_amount=k.appeal_second_amount then update public.cz_b2_cases set state=case when k.appeal_first_amount=0 then 'refused' else 'recorded' end,aid_amount_xaf=k.appeal_first_amount,appeal_resolved_at=now(),review_note='Documentary appeal consensus' where id=tid;else update public.cz_b2_cases set state='disputed',review_note='Documentary appeal disagreement' where id=tid;end if;end if;
 elsif p_action='b2_guarantor_release' and k.kind='loan' and k.state='closed' and p_actor=k.reviewer then
 update public.cz_b2_guarantors set state='released',decided_at=now() where case_id=k.id and member_id=(p_payload->>'member_id')::uuid and state='consented' returning id into tid;
 elsif p_action='b2_case_review' and k.kind<>'solidarity' and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.appeal_at is null or k.appeal_resolved_at is not null) and (k.kind<>'solidarity' or k.state='refused' or k.received_at is not null) and (k.state='refused' or (k.kind<>'goal' or (k.goal_partner is null and not exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.state='accepted')) or k.amount_xaf=coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0)) and not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due') is null or (p_payload->>'due')::date<business_day then raise exception 'forbidden';end if;
 kind=coalesce(nullif(p_payload->>'severity',''),'medium');batch=coalesce(nullif(p_payload->>'assignee','')::uuid,p_actor);
 if kind not in ('low','medium','high','critical') or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=batch and m.active and pp.verified and pp.phone_verified and ((batch=g.creator and pp.organizer) or exists(select 1 from public.cz_b1_mandates md where md.group_id=gid and md.member_id=batch and md.state='accepted' and md.role='controller' and (md.expires_at is null or md.expires_at>now())))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due,severity,assignee) values(target,p_actor,'plan',why,(p_payload->>'due')::date,kind,batch) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.id=(select z.id from public.cz_b2_discrepancy_events z where z.reconciliation_id=target and z.kind='plan' order by z.created_at desc,z.id desc limit 1) and x.actor<>p_actor and x.assignee is distinct from p_actor) then raise exception 'forbidden';end if;
 obs=(p_payload->>'observed_xaf')::bigint;if obs is distinct from d.amount_xaf then raise exception 'difference remains';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,observed_xaf) values(target,p_actor,'resolved',why,obs) returning id into tid;
 end if;
 elsif p_action in ('b2_schedule_add','b2_guarantor_offer','b2_guarantor_decide','b2_schedule_declare','b2_schedule_review') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action in ('b2_schedule_add','b2_guarantor_offer') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid;
 if not found or k.owner<>p_actor or k.state<>'draft' or k.kind not in ('goal','loan') then raise exception 'forbidden';end if;
 if p_action='b2_schedule_add' then
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>k.amount_xaf-coalesce((select sum(q.amount_xaf) from public.cz_b2_case_schedule q where q.case_id=k.id),0) or (p_payload->>'due')::date>k.due then raise exception 'invalid amount';end if;
 target=coalesce(nullif(p_payload->>'member_id','')::uuid,k.owner);
 if target<>k.owner and (k.kind<>'goal' or not ((target is not distinct from k.goal_partner and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=target and gp.state='accepted' and gp.role in ('contributor','both')))) then raise exception 'forbidden';end if;
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf,contributor) values(k.id,(p_payload->>'due')::date,amount,target) returning id into tid;
 else
 target=(p_payload->>'member_id')::uuid;
 if k.kind<>'loan' or target=p_actor or target=k.reviewer or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles pp on pp.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and pp.verified and pp.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_guarantors(case_id,member_id) values(k.id,target) returning id into tid;
 end if;
 elsif p_action='b2_guarantor_decide' then
 select k1.* into k from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id where x.id=(p_payload->>'id')::uuid and x.member_id=p_actor and k1.cycle_id=cid;
 if not found or k.state not in ('draft','submitted') then raise exception 'forbidden';end if;
 update public.cz_b2_guarantors set state=p_payload->>'state',decided_at=now() where id=(p_payload->>'id')::uuid and ((state='pending' and p_payload->>'state' in ('consented','refused')) or (state='consented' and p_payload->>'state'='withdrawn')) returning id into tid;
 elsif p_action='b2_schedule_declare' then
 select k1.* into k from public.cz_b2_case_schedule q join public.cz_b2_cases k1 on k1.id=q.case_id where q.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.state<>'recorded' or not exists(select 1 from public.cz_b2_case_schedule q where q.id=(p_payload->>'id')::uuid and coalesce(q.contributor,k.owner)=p_actor) or (k.owner<>p_actor and (k.kind<>'goal' or not ((k.goal_partner is not distinct from p_actor and k.goal_partner_state='accepted' and k.goal_partner_role in ('contributor','both')) or exists(select 1 from public.cz_b2_goal_partners gp where gp.case_id=k.id and gp.member_id=p_actor and gp.state='accepted' and gp.role in ('contributor','both'))))) then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action='b2_cash_create' then
 if not manager or c.state<>'open' then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_cashboxes(cycle_id,label,kind,responsible) values(cid,trim(p_payload->>'label'),p_payload->>'cash_kind',target) returning id into tid;
 elsif p_action in ('b2_cash_propose','b2_cash_review','b2_cash_count','b2_cash_count_review','b2_cash_period_request','b2_cash_period_review','b2_cash_period_cancel') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 select * into cash from public.cz_b2_cashboxes where id=(p_payload->>'cashbox_id')::uuid and cycle_id=cid for update;
 if not found or not (manager or reviewer or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed';
 why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action in ('b2_cash_propose','b2_cash_review') and (exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='closed' and x.through_date>=business_day)) then raise exception 'period locked';end if;
 if p_action='b2_cash_propose' then
 if exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'inventory pending';end if;
 if not (manager or cash.responsible=p_actor) then raise exception 'forbidden';end if;
 kind=p_payload->>'movement_kind';amount=(p_payload->>'amount_xaf')::bigint;target=nullif(p_payload->>'source_id','')::uuid;dir=p_payload->>'direction';
 if kind='contribution' then
 select y.* into d from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where y.id=target and b.cycle_id=cid and y.state='confirmed' and y.method='cash';
 if not found or amount is distinct from d.amount_xaf or dir is distinct from 'in' then raise exception 'forbidden';end if;
 elsif kind='reversal' then
 select m.* into movement from public.cz_b2_cash_movements m where m.id=target and m.cashbox_id=cash.id and m.state='confirmed' and m.kind<>'reversal';
 if not found or amount is distinct from movement.amount_xaf or dir is distinct from (case when movement.direction='in' then 'out' else 'in' end) then raise exception 'forbidden';end if;
 elsif kind in ('expense','restitution') then
 if target is not null or dir is distinct from 'out' then raise exception 'forbidden';end if;
 elsif kind in ('penalty','advance','regularization') then
 if target is not null or dir is distinct from 'in' then raise exception 'forbidden';end if;
 else raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_movements(cashbox_id,kind,direction,amount_xaf,declaration_id,reverses_id,actor,note,entry_date) values(cash.id,kind,dir,amount,case when kind='contribution' then target end,case when kind='reversal' then target end,p_actor,why,business_day) returning id into tid;
 elsif p_action='b2_cash_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into movement from public.cz_b2_cash_movements where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or movement.actor=p_actor or p_payload->>'state' not in ('confirmed','refused') then raise exception 'forbidden';end if;
 if p_payload->>'state'='confirmed' then
 if movement.direction='out' and movement.amount_xaf>balance then raise exception 'insufficient documented balance';end if;
 if movement.declaration_id is not null and not exists(select 1 from public.cz_b2_declarations x where x.id=movement.declaration_id and x.state='confirmed') then raise exception 'forbidden';end if;
 end if;
 update public.cz_b2_cash_movements set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=movement.id returning id into tid;
 elsif p_action='b2_cash_count' then
 if not (manager or cash.responsible=p_actor) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 target=nullif(p_payload->>'source_id','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b2_cash_counts x where x.id=target and x.cashbox_id=cash.id and x.state='difference') then raise exception 'forbidden';end if;
 insert into public.cz_b2_cash_counts(cashbox_id,actor,expected_xaf,observed_xaf,note,count_date,resolves_id) values(cash.id,p_actor,balance,(p_payload->>'observed_xaf')::bigint,why,business_day,target) returning id into tid;
 elsif p_action='b2_cash_count_review' then
 if not reviewer or cash.responsible=p_actor then raise exception 'forbidden';end if;
 select * into count_row from public.cz_b2_cash_counts where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found or count_row.actor=p_actor or count_row.expected_xaf<>balance then raise exception 'conflict';end if;
 update public.cz_b2_cash_counts set state=case when observed_xaf=expected_xaf then 'matched' else 'difference' end,verified_by=p_actor,verified_at=now() where id=count_row.id returning id into tid;
 if count_row.resolves_id is not null and count_row.observed_xaf=count_row.expected_xaf then update public.cz_b2_cash_counts set state='resolved' where id=count_row.resolves_id and state='difference';end if;
 elsif p_action='b2_cash_period_request' then
 if not manager or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=cash.id and x.state='pending') then raise exception 'forbidden';end if;
 period_end=(p_payload->>'due')::date;kind=p_payload->>'period_kind';
 if period_end is null or period_end>business_day or kind not in ('day','week','month') then raise exception 'forbidden';end if;
 period_start=case kind when 'day' then period_end when 'week' then date_trunc('week',period_end::timestamp)::date when 'month' then date_trunc('month',period_end::timestamp)::date end;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_end;
 if (kind='week' and period_end<>period_start+6) or (kind='month' and period_end<>(period_start+interval '1 month - 1 day')::date) then raise exception 'invalid period end';end if;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_end and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_end),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 insert into public.cz_b2_cash_periods(cashbox_id,kind,from_date,through_date,requested_by) values(cash.id,kind,period_start,period_end,p_actor) returning id into tid;
 else
 select * into period_row from public.cz_b2_cash_periods where id=(p_payload->>'id')::uuid and cashbox_id=cash.id and state='pending';
 if not found then raise exception 'forbidden';end if;
 if p_action='b2_cash_period_cancel' then
 if not (manager or reviewer) then raise exception 'forbidden';end if;
 update public.cz_b2_cash_periods set state='cancelled' where id=period_row.id returning id into tid;
 else
 if not reviewer or p_actor=period_row.requested_by or p_actor=cash.responsible then raise exception 'forbidden';end if;
 select coalesce(sum(case when x.direction='in' then x.amount_xaf else -x.amount_xaf end),0) into balance from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.entry_date<=period_row.through_date;
 if exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state in ('pending','difference')) or not exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=cash.id and x.state='matched' and x.count_date=period_row.through_date and x.expected_xaf=balance and x.created_at>=coalesce((select max(m.decided_at) from public.cz_b2_cash_movements m where m.cashbox_id=cash.id and m.state='confirmed' and m.entry_date<=period_row.through_date),'-infinity'::timestamptz)) then raise exception 'closure incomplete';end if;
 update public.cz_b2_cash_periods set state='closed',approved_by=p_actor,closed_at=now(),report=jsonb_build_object('in_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='in' and x.entry_date between period_row.from_date and period_row.through_date),'out_xaf',(select coalesce(sum(x.amount_xaf),0) from public.cz_b2_cash_movements x where x.cashbox_id=cash.id and x.state='confirmed' and x.direction='out' and x.entry_date between period_row.from_date and period_row.through_date),'documented_balance_xaf',balance,'custody',false) where id=period_row.id returning id into tid;
 end if;
 end if;
 elsif p_action='b2_conditional_close_request' then
 if not manager or c.state<>'open' or c.rules_version<>g.version or c.closure_requested_by is not null or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 or exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') then raise exception 'forbidden';end if;
 outj=jsonb_build_object('provisional',true,'custody',false,'unpaid_obligations',(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'remaining_xaf',b.amount_xaf-coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0))), '[]') from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf>coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=b.id and d1.state='confirmed'),0)),'unresolved_declarations',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation rr where rr.declaration_id=x.id and (rr.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=rr.id and e.kind='resolved'))))))),'unacknowledged_turns',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_turns x where x.cycle_id=cid and (x.state<>'remitted' or x.acknowledged_at is null)),'open_cases_count',(select count(*) from public.cz_b2_cases x where x.cycle_id=cid and x.state<>'closed'),'pending_swaps_count',(select count(*) from public.cz_b2_turn_swaps x where x.cycle_id=cid and x.state='pending'),'unresolved_inventories',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_counts x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state in ('pending','difference')),'pending_cash_movements',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'),'pending_cash_periods',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_cash_periods x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='pending'));
 insert into public.cz_b2_conditional_reports(cycle_id,rules_version,requested_by,reason,report) values(cid,c.rules_version,p_actor,trim(p_payload->>'reason'),outj) returning id into tid;
 elsif p_action='b2_conditional_close_review' then
 if not reviewer or manager or c.state<>'open' or c.rules_version<>g.version or not exists(select 1 from unnest(string_to_array(coalesce(g.dossier->>'rules',''),';')) x(rule) where trim(x.rule)='COTIZ:B2:conditional_close=yes') or coalesce(p_payload->>'state','') not in ('approved','refused') then raise exception 'forbidden';end if;
 update public.cz_b2_conditional_reports set state=p_payload->>'state',approved_by=p_actor,decided_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and rules_version=c.rules_version and requested_by<>p_actor and state='pending' returning id into tid;
 -- Conditional report is an archived intermediate decision; open obligations remain actionable.
 elsif p_action='b2_cycle_close_cancel' then
 if c.state<>'open' or c.closure_requested_by is null or not (manager or reviewer) or length(trim(coalesce(p_payload->>'reason',''))) not between 3 and 250 then raise exception 'forbidden';end if;
 update public.cz_b2_cycles set closure_requested_by=null,closure_requested_at=null where id=cid;tid=cid;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='pending') or exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted' and acknowledged_at is not null)<>(select count(*) from public.cz_b2_obligations b where b.cycle_id=cid and b.kind in ('ordinary','variable'))
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') or exists(select 1 from public.cz_b2_turn_swaps where cycle_id=cid and state='pending') or exists(select 1 from public.cz_b2_cashboxes b where b.cycle_id=cid and (exists(select 1 from public.cz_b2_cash_movements x where x.cashbox_id=b.id and x.state='pending') or exists(select 1 from public.cz_b2_cash_counts x where x.cashbox_id=b.id and x.state in ('pending','difference')) or exists(select 1 from public.cz_b2_cash_periods x where x.cashbox_id=b.id and x.state='pending'))) then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;
 else
 insert into public.cz_b2_closure_reports(cycle_id,requested_by,approved_by,rules_version,report) values(cid,c.closure_requested_by,p_actor,c.rules_version,jsonb_build_object('expected_xaf',(select coalesce(sum(b.amount_xaf),0) from public.cz_b2_obligations b where b.cycle_id=cid),'declared_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state in ('declared','justified','confirmed','contested')),'confirmed_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'reconciled_xaf',(select coalesce(sum(y.amount_xaf),0) from public.cz_b2_declarations y join public.cz_b2_obligations b on b.id=y.obligation_id where b.cycle_id=cid and y.state='confirmed'),'turns_remitted',(select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted'),'unresolved_discrepancies',0,'decision_result',c.decision_result,'closed_case_counts',(select coalesce(jsonb_object_agg(q.kind,q.n),'{}') from (select kind,count(*) n from public.cz_b2_cases where cycle_id=cid group by kind) q),'cash_by_kind',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select x.kind,x.direction,sum(x.amount_xaf) amount_xaf from public.cz_b2_cash_movements x join public.cz_b2_cashboxes b on b.id=x.cashbox_id where b.cycle_id=cid and x.state='confirmed' group by x.kind,x.direction) q),'conditional_reports',(select coalesce(jsonb_agg(x.id),'[]') from public.cz_b2_conditional_reports x where x.cycle_id=cid and x.state='approved'),'custody',false,'closed_at',now()));
 update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;
 end if;tid=cid;
 else raise exception 'forbidden';end if;
 end if;
 if tid is null then raise exception 'forbidden';end if;
 outj=jsonb_build_object('id',tid,'state','acknowledged');
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,p_action,tid,p_request);
 insert into public.cz_b1_receipts values(p_actor,p_request,p_action,p_payload,outj);
 return outj;
end $body$;
revoke all on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b2_action(uuid,uuid,text,jsonb,uuid) to service_role;
create function public.cz_b2_evidence_access(p_actor uuid,p_session uuid,p_group uuid,p_id uuid,p_mode text,p_request uuid,p_key text default null,p_mime text default null,p_bytes int default null,p_sha text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $proof$
declare g public.cz_b1_groups%rowtype; d public.cz_b2_declarations%rowtype; e public.cz_b2_evidence%rowtype; can_review boolean; tid uuid;
begin
 if p_request is null or not public.cz_b1_session_valid(p_actor,p_session) or not exists(select 1 from public.cz_b1_profiles where id=p_actor and verified and phone_verified) then raise exception 'forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into g from public.cz_b1_groups where id=p_group and state='active' for update;
 if not found or not exists(select 1 from public.cz_b1_memberships where group_id=g.id and member_id=p_actor and active) then raise exception 'forbidden';end if;
 can_review=(g.creator=p_actor and exists(select 1 from public.cz_b1_profiles where id=p_actor and organizer)) or exists(select 1 from public.cz_b1_mandates where group_id=g.id and member_id=p_actor and role='controller' and state='accepted' and (expires_at is null or expires_at>now()));
 if p_mode='read' then
 select ee.* into e from public.cz_b2_evidence ee join public.cz_b2_declarations dd on dd.id=ee.declaration_id join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where ee.id=p_id and z.group_id=g.id and (b.member_id=p_actor or can_review);
 if not found then raise exception 'forbidden';end if;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_read',e.id,p_request);
 return jsonb_build_object('key',e.object_key,'mime',e.mime,'bytes',e.bytes,'sha256',e.sha256);
 end if;
 if p_mode not in ('prepare','attach') then raise exception 'forbidden';end if;
 select dd.* into d from public.cz_b2_declarations dd join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where dd.id=p_id and z.group_id=g.id and z.state='open' and z.closure_requested_by is null and b.member_id=p_actor for update of dd;
 if not found then raise exception 'forbidden';end if;
 select * into e from public.cz_b2_evidence where owner=p_actor and request_id=p_request;
 if found then
 if e.declaration_id<>p_id or (e.mime,e.bytes,e.sha256) is distinct from (p_mime,p_bytes,p_sha) then raise exception 'conflict';end if;
 return jsonb_build_object('state','acknowledged','id',e.id,'key',e.object_key);
 end if;
 if d.state not in ('declared','justified') or p_mime is null or p_mime not in ('image/jpeg','image/png','application/pdf') or p_bytes is null or p_bytes not between 1 and 5242880 or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' then raise exception 'forbidden';end if;
 if (select count(*) from public.cz_b2_evidence where declaration_id=p_id)>=5 then raise exception 'limit';end if;
 if p_mode='prepare' then return jsonb_build_object('state','allowed');end if;
 if p_key is null or p_key !~ ('^'||g.id::text||'/'||p_id::text||'/[0-9a-f-]{36}$') then raise exception 'forbidden';end if;
 insert into public.cz_b2_evidence(declaration_id,owner,object_key,mime,bytes,sha256,request_id) values(p_id,p_actor,p_key,p_mime,p_bytes,p_sha,p_request) returning id into tid;
 update public.cz_b2_declarations set receiver_notice_to=g.creator,receiver_notice_at=now(),receiver_notice_read_at=null,receiver_notice_revision=receiver_notice_revision+1,receiver_notice_kind='attachment' where id=p_id and actor<>g.creator;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_attach',tid,p_request);
 return jsonb_build_object('state','acknowledged','id',tid,'key',p_key);
end $proof$;
revoke all on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) from public,anon,authenticated;
grant execute on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) to service_role;
commit;
