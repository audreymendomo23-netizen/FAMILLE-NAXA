-- B2 candidate: local qualification only. No custody, transfer, credit or provider activation.
begin;
create table public.cz_b2_cycles(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.cz_b1_groups(id),label text not null check(length(label) between 1 and 120),mode text not null check(mode in ('fixed','random','vote','negotiated','conditional')),state text not null default 'draft' check(state in ('draft','open','closed')),rules_version int not null,unit_xaf bigint not null check(unit_xaf between 1 and 1000000000),due date not null,created_at timestamptz not null default now(),closed_at timestamptz);
alter table public.cz_b2_cycles add column plan_approved_by uuid references public.cz_b1_profiles(id), add column plan_approved_at timestamptz, add column closure_requested_by uuid references public.cz_b1_profiles(id), add column closure_requested_at timestamptz;
create table public.cz_b2_parts(cycle_id uuid references public.cz_b2_cycles(id),member_id uuid references public.cz_b1_profiles(id),parts int not null check(parts between 1 and 100),primary key(cycle_id,member_id));
create table public.cz_b2_obligations(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),member_id uuid not null references public.cz_b1_profiles(id),part_no int not null check(part_no>0),amount_xaf bigint not null check(amount_xaf>0),due date not null,unique(cycle_id,member_id,part_no));
create table public.cz_b2_declarations(id uuid primary key default gen_random_uuid(),obligation_id uuid not null references public.cz_b2_obligations(id),actor uuid not null references public.cz_b1_profiles(id),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),method text not null check(method in ('cash','mtn_momo','orange_money','bank')),reference_hash text not null check(reference_hash ~ '^[0-9a-f]{64}$'),reference_mask text not null check(length(reference_mask)<=12),state text not null default 'declared' check(state in ('declared','justified','confirmed','rejected','contested','reversed')),proof_note text,verifier uuid references public.cz_b1_profiles(id),created_at timestamptz not null default now(),verified_at timestamptz,unique(method,reference_hash));
create table public.cz_b2_ledger(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),source_id uuid not null references public.cz_b2_declarations(id),kind text not null check(kind in ('confirmation','reversal')),debit text not null,credit text not null,amount_xaf bigint not null check(amount_xaf>0),actor uuid not null references public.cz_b1_profiles(id),reason text not null,created_at timestamptz not null default now(),check(debit<>credit),unique(source_id,kind));
create table public.cz_b2_reconciliation(id uuid primary key default gen_random_uuid(),declaration_id uuid not null unique references public.cz_b2_declarations(id),observed_xaf bigint not null check(observed_xaf>=0),state text not null check(state in ('matched','difference')),actor uuid not null references public.cz_b1_profiles(id),proof_note text not null,created_at timestamptz not null default now());
create table public.cz_b2_turns(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),position int not null check(position>0),member_id uuid not null references public.cz_b1_profiles(id),part_no int not null check(part_no>0),state text not null default 'designated' check(state in ('designated','remitted')),remittance_note text,remittance_by uuid references public.cz_b1_profiles(id),remitted_at timestamptz,unique(cycle_id,position),unique(cycle_id,member_id,part_no));
create table public.cz_b2_turn_swaps(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),first_turn uuid not null references public.cz_b2_turns(id),second_turn uuid not null references public.cz_b2_turns(id),first_member uuid not null references public.cz_b1_profiles(id),second_member uuid not null references public.cz_b1_profiles(id),first_position int not null,second_position int not null,proposer uuid not null references public.cz_b1_profiles(id),first_consent boolean not null default false,second_consent boolean not null default false,state text not null default 'pending' check(state in ('pending','approved','refused')),approved_by uuid references public.cz_b1_profiles(id),reason text not null check(length(reason) between 3 and 250),created_at timestamptz not null default now(),decided_at timestamptz,check(first_turn<>second_turn and first_member<>second_member and first_position<>second_position));
create table public.cz_b2_cases(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),owner uuid not null references public.cz_b1_profiles(id),reviewer uuid references public.cz_b1_profiles(id),kind text not null check(kind in ('goal','loan','solidarity')),label text not null check(length(label) between 1 and 120),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),due date not null,state text not null default 'draft' check(state in ('draft','submitted','recorded','refused','closed')),review_note text,created_at timestamptz not null default now(),check(owner<>reviewer));
create table public.cz_b2_case_schedule(id uuid primary key default gen_random_uuid(),case_id uuid not null references public.cz_b2_cases(id),due date not null,amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),unique(case_id,due));
create table public.cz_b2_case_events(id uuid primary key default gen_random_uuid(),schedule_id uuid not null references public.cz_b2_case_schedule(id),actor uuid not null references public.cz_b1_profiles(id),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),state text not null default 'declared' check(state in ('declared','confirmed','rejected')),verifier uuid references public.cz_b1_profiles(id),created_at timestamptz not null default now(),verified_at timestamptz,check(actor<>verifier));
create table public.cz_b2_guarantors(id uuid primary key default gen_random_uuid(),case_id uuid not null references public.cz_b2_cases(id),member_id uuid not null references public.cz_b1_profiles(id),state text not null default 'pending' check(state in ('pending','consented','refused','withdrawn')),decided_at timestamptz,unique(case_id,member_id));
create table public.cz_b2_discrepancy_events(id uuid primary key default gen_random_uuid(),reconciliation_id uuid not null references public.cz_b2_reconciliation(id),actor uuid not null references public.cz_b1_profiles(id),kind text not null check(kind in ('plan','resolved')),note text not null check(length(note) between 3 and 250),observed_xaf bigint check(observed_xaf>=0),due date,created_at timestamptz not null default now());
create unique index cz_b2_one_discrepancy_resolution on public.cz_b2_discrepancy_events(reconciliation_id) where kind='resolved';
create table public.cz_b2_evidence(id uuid primary key default gen_random_uuid(),declaration_id uuid not null references public.cz_b2_declarations(id),owner uuid not null references public.cz_b1_profiles(id),object_key text not null unique,mime text not null check(mime in ('image/jpeg','image/png','application/pdf')),bytes int not null check(bytes between 1 and 5242880),sha256 text not null check(sha256 ~ '^[0-9a-f]{64}
 foreach t in array array['cycles','parts','obligations','declarations','ledger','reconciliation','turns','turn_swaps','cases','case_schedule','case_events','guarantors','discrepancy_events','evidence'] loop
 execute format('alter table public.%I enable row level security','cz_b2_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b2_'||t);
 execute format('grant select,insert,update on public.%I to service_role','cz_b2_'||t);
 end loop;
 revoke update,delete,truncate on public.cz_b2_ledger,public.cz_b2_discrepancy_events,public.cz_b2_evidence from service_role;
end $acl$;
create index cz_b2_obligation_member on public.cz_b2_obligations(cycle_id,member_id);
create index cz_b2_declaration_obligation on public.cz_b2_declarations(obligation_id);
create index cz_b2_cases_owner on public.cz_b2_cases(cycle_id,owner);
create function public.cz_b2_action(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare g public.cz_b1_groups%rowtype;c public.cz_b2_cycles%rowtype;o public.cz_b2_obligations%rowtype;d public.cz_b2_declarations%rowtype;k public.cz_b2_cases%rowtype;old public.cz_b1_receipts%rowtype;gid uuid;cid uuid;tid uuid;target uuid;amount bigint;obs bigint;why text;manager boolean;reviewer boolean;outj jsonb;mode text;kind text;pos int;part int;sw public.cz_b2_turn_swaps%rowtype;f public.cz_b2_turns%rowtype;v public.cz_b2_turns%rowtype;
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
 return jsonb_build_object('cycles',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_cycles x where x.group_id=gid),'[]'),
 'obligations',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0),'declared_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state in ('declared','justified','confirmed','contested')),0),'overdue',x.due<current_date and coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0)<x.amount_xaf)) from public.cz_b2_obligations x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer or x.member_id=p_actor)),'[]'),
 'declarations',coalesce((select jsonb_agg(to_jsonb(x)-'reference_hash') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor)),'[]'),
 'ledger',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_ledger x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'reconciliation',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_reconciliation x join public.cz_b2_declarations y on y.id=x.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'turns',coalesce((select jsonb_agg(to_jsonb(x)-'remittance_note' order by x.position) from public.cz_b2_turns x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'turn_swaps',coalesce((select jsonb_agg(to_jsonb(x)-'reason' order by x.created_at) from public.cz_b2_turn_swaps x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'cases',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cases x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (x.owner=p_actor or x.reviewer=p_actor)),'[]'),
 'case_schedule',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=x.id and e.state='confirmed'),0))) from public.cz_b2_case_schedule x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'case_events',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_case_events x join public.cz_b2_case_schedule q on q.id=x.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'guarantors',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or x.member_id=p_actor)),'[]'),
 'discrepancy_events',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_discrepancy_events x join public.cz_b2_reconciliation r on r.id=x.reconciliation_id join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'evidence',coalesce((select jsonb_agg(to_jsonb(e)-'object_key'-'request_id') from public.cz_b2_evidence e join public.cz_b2_declarations y on y.id=e.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor)),'[]'),
 'manager',manager,'controller',reviewer,'custody',false);
 end if;
 if p_action='b2_receipt' then
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where x.id=(p_payload->>'id')::uuid and z.group_id=gid and (manager or reviewer or b.member_id=p_actor);
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 return jsonb_build_object('id',d.id,'group_id',gid,'cycle_id',o.cycle_id,'member_id',o.member_id,'part_no',o.part_no,'amount_xaf',d.amount_xaf,'method',d.method,'state',d.state,'reference_mask',d.reference_mask,'actor',d.actor,'verifier',d.verifier,'created_at',d.created_at,'verified_at',d.verified_at,'custody',false,'corrections',coalesce((select jsonb_agg(to_jsonb(l)) from public.cz_b2_ledger l where l.source_id=d.id),'[]'));
 end if;
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 if p_action='b2_cycle_create' then
 if not manager then raise exception 'forbidden';end if;
 insert into public.cz_b2_cycles(group_id,label,mode,rules_version,unit_xaf,due) values(gid,trim(p_payload->>'label'),p_payload->>'mode',g.version,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 else
 cid=(p_payload->>'cycle_id')::uuid;
 select * into c from public.cz_b2_cycles where id=cid and group_id=gid for update;
 if not found or c.state='closed' then raise exception 'forbidden';end if;
 if p_action='b2_parts_set' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or exists(select 1 from public.cz_b2_turns x where x.cycle_id=cid) then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_parts values(cid,target,(p_payload->>'parts')::int) on conflict(cycle_id,member_id) do update set parts=excluded.parts;tid=cid;
 elsif p_action='b2_cycle_open' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or not exists(select 1 from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and p.verified and p.phone_verified)) then raise exception 'forbidden';end if;
 -- The complete governance approval is not yet available: only the fixed documentary mode in the candidate.
 if c.mode not in ('fixed','negotiated') then raise exception 'mode not enabled';end if;
 if c.plan_approved_by is null or c.plan_approved_by=p_actor or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan not approved';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due) select cid,x.member_id,i,c.unit_xaf,c.due from public.cz_b2_parts x cross join lateral generate_series(1,x.parts) i where x.cycle_id=cid;
 update public.cz_b2_cycles set state='open' where id=cid;tid=cid;
 elsif p_action in ('b2_declare','b2_proof','b2_confirm','b2_contest','b2_reject','b2_reverse','b2_reconcile') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action='b2_declare' then
 select * into o from public.cz_b2_obligations where id=(p_payload->>'obligation_id')::uuid and cycle_id=cid;
 if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask) values(o.id,p_actor,amount,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into tid;
 else
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where x.id=(p_payload->>'id')::uuid and b.cycle_id=cid for update of x;
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 tid=d.id;why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action='b2_proof' and o.member_id=p_actor and d.state='declared' then update public.cz_b2_declarations set state='justified',proof_note=why where id=tid;
 elsif p_action='b2_confirm' and (manager or reviewer) and d.actor<>p_actor and d.state='justified' then
 update public.cz_b2_declarations set state='confirmed',verifier=p_actor,verified_at=now() where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'confirmation','documented_receipts','contributions',d.amount_xaf,p_actor,why);
 elsif p_action='b2_contest' and o.member_id=p_actor and d.state in ('declared','justified') then update public.cz_b2_declarations set state='contested' where id=tid;
 elsif p_action='b2_reject' and (manager or reviewer) and d.actor<>p_actor and d.state in ('justified','contested','declared') then update public.cz_b2_declarations set state='rejected',verifier=p_actor,verified_at=now() where id=tid;
 elsif p_action='b2_reverse' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 update public.cz_b2_declarations set state='reversed' where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'reversal','contributions','documented_receipts',d.amount_xaf,p_actor,why);
 elsif p_action='b2_reconcile' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 obs=(p_payload->>'observed_xaf')::bigint;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,why);
 else raise exception 'forbidden';end if;
 end if;
 elsif p_action='b2_turn_designate' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;pos=(p_payload->>'position')::int;part=(p_payload->>'part_no')::int;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid and member_id=target and part between 1 and parts) or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values(cid,pos,target,part) returning id into tid;
 elsif p_action='b2_turn_plan_approve' then
 if not reviewer or manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') or c.rules_version<>g.version then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan incomplete';end if;
 update public.cz_b2_cycles set plan_approved_by=p_actor,plan_approved_at=now() where id=cid;tid=cid;
 elsif p_action in ('b2_swap_propose','b2_swap_decide','b2_swap_approve') then
 if c.state<>'open' or c.mode<>'negotiated' then raise exception 'forbidden';end if;
 if p_action='b2_swap_propose' then
 select * into f from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'first_turn')::uuid and state='designated';
 select * into v from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'second_turn')::uuid and state='designated';
 if f.id is null or v.id is null or f.member_id=v.member_id or p_actor not in (f.member_id,v.member_id) then raise exception 'forbidden';end if;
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
 elsif p_action='b2_turn_remit' then
 if not reviewer or c.state<>'open' then raise exception 'forbidden';end if;why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 update public.cz_b2_turns set state='remitted',remittance_note=why,remittance_by=p_actor,remitted_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' and member_id<>p_actor and not exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=cz_b2_turns.id or x.second_turn=cz_b2_turns.id)) returning id into tid;
 elsif p_action='b2_case_create' then
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a minimal dossier.
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.state='refused' or not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due')::date<current_date then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due) values(target,p_actor,'plan',why,(p_payload->>'due')::date) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='plan' and x.actor<>p_actor) then raise exception 'forbidden';end if;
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
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf) values(k.id,(p_payload->>'due')::date,amount) returning id into tid;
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
 if not found or k.owner<>p_actor or k.state<>'recorded' then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted')<>(select count(*) from public.cz_b2_obligations where cycle_id=cid)
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;else update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;end if;tid=cid;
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
-- Internal gateway contract: never callable by anon/authenticated, never returns an object key to a client.
create function public.cz_b2_evidence_access(p_actor uuid,p_session uuid,p_group uuid,p_id uuid,p_mode text,p_request uuid,p_key text default null,p_mime text default null,p_bytes int default null,p_sha text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $proof$
declare g public.cz_b1_groups%rowtype; d public.cz_b2_declarations%rowtype; e public.cz_b2_evidence%rowtype; owner_id uuid; cid uuid; cy_state text; can_review boolean; tid uuid;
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
 select dd.* into d from public.cz_b2_declarations dd join public.cz_b2_obligations b on b.id=dd.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where dd.id=p_id and z.group_id=g.id and z.state='open' and b.member_id=p_actor for update of dd;
 if not found then raise exception 'forbidden';end if;
 select * into e from public.cz_b2_evidence where owner=p_actor and request_id=p_request;
 if found then
 if e.declaration_id<>p_id or (e.mime,e.bytes,e.sha256) is distinct from (p_mime,p_bytes,p_sha) then raise exception 'conflict';end if;
 return jsonb_build_object('state','acknowledged','id',e.id,'key',e.object_key);
 end if;
 if d.state not in ('declared','justified') or p_mime not in ('image/jpeg','image/png','application/pdf') or p_bytes not between 1 and 5242880 or p_sha is null or p_sha !~ '^[0-9a-f]{64}),request_id uuid not null,created_at timestamptz not null default now(),unique(owner,request_id));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('cotiz-b2-proof-private','cotiz-b2-proof-private',false,5242880,array['image/jpeg','image/png','application/pdf']);
create policy cotiz_b2_storage_deny_direct on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'cotiz-b2-proof-private') with check(bucket_id<>'cotiz-b2-proof-private');
do $acl$ declare t text; begin
 foreach t in array array['cycles','parts','obligations','declarations','ledger','reconciliation','turns','turn_swaps','cases','case_schedule','case_events','guarantors','discrepancy_events'] loop
 execute format('alter table public.%I enable row level security','cz_b2_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b2_'||t);
 execute format('grant select,insert,update on public.%I to service_role','cz_b2_'||t);
 end loop;
 revoke update,delete,truncate on public.cz_b2_ledger,public.cz_b2_discrepancy_events from service_role;
end $acl$;
create index cz_b2_obligation_member on public.cz_b2_obligations(cycle_id,member_id);
create index cz_b2_declaration_obligation on public.cz_b2_declarations(obligation_id);
create index cz_b2_cases_owner on public.cz_b2_cases(cycle_id,owner);
create function public.cz_b2_action(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare g public.cz_b1_groups%rowtype;c public.cz_b2_cycles%rowtype;o public.cz_b2_obligations%rowtype;d public.cz_b2_declarations%rowtype;k public.cz_b2_cases%rowtype;old public.cz_b1_receipts%rowtype;gid uuid;cid uuid;tid uuid;target uuid;amount bigint;obs bigint;why text;manager boolean;reviewer boolean;outj jsonb;mode text;kind text;pos int;part int;sw public.cz_b2_turn_swaps%rowtype;f public.cz_b2_turns%rowtype;v public.cz_b2_turns%rowtype;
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
 return jsonb_build_object('cycles',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_cycles x where x.group_id=gid),'[]'),
 'obligations',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0),'declared_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state in ('declared','justified','confirmed','contested')),0),'overdue',x.due<current_date and coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0)<x.amount_xaf)) from public.cz_b2_obligations x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer or x.member_id=p_actor)),'[]'),
 'declarations',coalesce((select jsonb_agg(to_jsonb(x)-'reference_hash') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor)),'[]'),
 'ledger',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_ledger x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'reconciliation',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_reconciliation x join public.cz_b2_declarations y on y.id=x.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'turns',coalesce((select jsonb_agg(to_jsonb(x)-'remittance_note' order by x.position) from public.cz_b2_turns x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'turn_swaps',coalesce((select jsonb_agg(to_jsonb(x)-'reason' order by x.created_at) from public.cz_b2_turn_swaps x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'cases',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cases x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (x.owner=p_actor or x.reviewer=p_actor)),'[]'),
 'case_schedule',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=x.id and e.state='confirmed'),0))) from public.cz_b2_case_schedule x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'case_events',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_case_events x join public.cz_b2_case_schedule q on q.id=x.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'guarantors',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or x.member_id=p_actor)),'[]'),
 'discrepancy_events',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_discrepancy_events x join public.cz_b2_reconciliation r on r.id=x.reconciliation_id join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'manager',manager,'controller',reviewer,'custody',false);
 end if;
 if p_action='b2_receipt' then
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where x.id=(p_payload->>'id')::uuid and z.group_id=gid and (manager or reviewer or b.member_id=p_actor);
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 return jsonb_build_object('id',d.id,'group_id',gid,'cycle_id',o.cycle_id,'member_id',o.member_id,'part_no',o.part_no,'amount_xaf',d.amount_xaf,'method',d.method,'state',d.state,'reference_mask',d.reference_mask,'actor',d.actor,'verifier',d.verifier,'created_at',d.created_at,'verified_at',d.verified_at,'custody',false,'corrections',coalesce((select jsonb_agg(to_jsonb(l)) from public.cz_b2_ledger l where l.source_id=d.id),'[]'));
 end if;
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 if p_action='b2_cycle_create' then
 if not manager then raise exception 'forbidden';end if;
 insert into public.cz_b2_cycles(group_id,label,mode,rules_version,unit_xaf,due) values(gid,trim(p_payload->>'label'),p_payload->>'mode',g.version,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 else
 cid=(p_payload->>'cycle_id')::uuid;
 select * into c from public.cz_b2_cycles where id=cid and group_id=gid for update;
 if not found or c.state='closed' then raise exception 'forbidden';end if;
 if p_action='b2_parts_set' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or exists(select 1 from public.cz_b2_turns x where x.cycle_id=cid) then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_parts values(cid,target,(p_payload->>'parts')::int) on conflict(cycle_id,member_id) do update set parts=excluded.parts;tid=cid;
 elsif p_action='b2_cycle_open' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or not exists(select 1 from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and p.verified and p.phone_verified)) then raise exception 'forbidden';end if;
 -- The complete governance approval is not yet available: only the fixed documentary mode in the candidate.
 if c.mode not in ('fixed','negotiated') then raise exception 'mode not enabled';end if;
 if c.plan_approved_by is null or c.plan_approved_by=p_actor or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan not approved';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due) select cid,x.member_id,i,c.unit_xaf,c.due from public.cz_b2_parts x cross join lateral generate_series(1,x.parts) i where x.cycle_id=cid;
 update public.cz_b2_cycles set state='open' where id=cid;tid=cid;
 elsif p_action in ('b2_declare','b2_proof','b2_confirm','b2_contest','b2_reject','b2_reverse','b2_reconcile') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action='b2_declare' then
 select * into o from public.cz_b2_obligations where id=(p_payload->>'obligation_id')::uuid and cycle_id=cid;
 if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask) values(o.id,p_actor,amount,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into tid;
 else
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where x.id=(p_payload->>'id')::uuid and b.cycle_id=cid for update of x;
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 tid=d.id;why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action='b2_proof' and o.member_id=p_actor and d.state='declared' then update public.cz_b2_declarations set state='justified',proof_note=why where id=tid;
 elsif p_action='b2_confirm' and (manager or reviewer) and d.actor<>p_actor and d.state='justified' then
 update public.cz_b2_declarations set state='confirmed',verifier=p_actor,verified_at=now() where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'confirmation','documented_receipts','contributions',d.amount_xaf,p_actor,why);
 elsif p_action='b2_contest' and o.member_id=p_actor and d.state in ('declared','justified') then update public.cz_b2_declarations set state='contested' where id=tid;
 elsif p_action='b2_reject' and (manager or reviewer) and d.actor<>p_actor and d.state in ('justified','contested','declared') then update public.cz_b2_declarations set state='rejected',verifier=p_actor,verified_at=now() where id=tid;
 elsif p_action='b2_reverse' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 update public.cz_b2_declarations set state='reversed' where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'reversal','contributions','documented_receipts',d.amount_xaf,p_actor,why);
 elsif p_action='b2_reconcile' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 obs=(p_payload->>'observed_xaf')::bigint;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,why);
 else raise exception 'forbidden';end if;
 end if;
 elsif p_action='b2_turn_designate' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;pos=(p_payload->>'position')::int;part=(p_payload->>'part_no')::int;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid and member_id=target and part between 1 and parts) or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values(cid,pos,target,part) returning id into tid;
 elsif p_action='b2_turn_plan_approve' then
 if not reviewer or manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') or c.rules_version<>g.version then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan incomplete';end if;
 update public.cz_b2_cycles set plan_approved_by=p_actor,plan_approved_at=now() where id=cid;tid=cid;
 elsif p_action in ('b2_swap_propose','b2_swap_decide','b2_swap_approve') then
 if c.state<>'open' or c.mode<>'negotiated' then raise exception 'forbidden';end if;
 if p_action='b2_swap_propose' then
 select * into f from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'first_turn')::uuid and state='designated';
 select * into v from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'second_turn')::uuid and state='designated';
 if f.id is null or v.id is null or f.member_id=v.member_id or p_actor not in (f.member_id,v.member_id) then raise exception 'forbidden';end if;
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
 elsif p_action='b2_turn_remit' then
 if not reviewer or c.state<>'open' then raise exception 'forbidden';end if;why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 update public.cz_b2_turns set state='remitted',remittance_note=why,remittance_by=p_actor,remitted_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' and member_id<>p_actor and not exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=cz_b2_turns.id or x.second_turn=cz_b2_turns.id)) returning id into tid;
 elsif p_action='b2_case_create' then
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a minimal dossier.
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.state='refused' or not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due')::date<current_date then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due) values(target,p_actor,'plan',why,(p_payload->>'due')::date) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='plan' and x.actor<>p_actor) then raise exception 'forbidden';end if;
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
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf) values(k.id,(p_payload->>'due')::date,amount) returning id into tid;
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
 if not found or k.owner<>p_actor or k.state<>'recorded' then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted')<>(select count(*) from public.cz_b2_obligations where cycle_id=cid)
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;else update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;end if;tid=cid;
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
commit;
 then raise exception 'forbidden';end if;
 if (select count(*) from public.cz_b2_evidence where declaration_id=p_id)>=5 then raise exception 'limit';end if;
 if p_mode='prepare' then return jsonb_build_object('state','allowed');end if;
 if p_key is null or p_key !~ ('^'||g.id::text||'/'||p_id::text||'/[0-9a-f-]{36}),request_id uuid not null,created_at timestamptz not null default now(),unique(owner,request_id));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('cotiz-b2-proof-private','cotiz-b2-proof-private',false,5242880,array['image/jpeg','image/png','application/pdf']);
create policy cotiz_b2_storage_deny_direct on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'cotiz-b2-proof-private') with check(bucket_id<>'cotiz-b2-proof-private');
do $acl$ declare t text; begin
 foreach t in array array['cycles','parts','obligations','declarations','ledger','reconciliation','turns','turn_swaps','cases','case_schedule','case_events','guarantors','discrepancy_events'] loop
 execute format('alter table public.%I enable row level security','cz_b2_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b2_'||t);
 execute format('grant select,insert,update on public.%I to service_role','cz_b2_'||t);
 end loop;
 revoke update,delete,truncate on public.cz_b2_ledger,public.cz_b2_discrepancy_events from service_role;
end $acl$;
create index cz_b2_obligation_member on public.cz_b2_obligations(cycle_id,member_id);
create index cz_b2_declaration_obligation on public.cz_b2_declarations(obligation_id);
create index cz_b2_cases_owner on public.cz_b2_cases(cycle_id,owner);
create function public.cz_b2_action(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare g public.cz_b1_groups%rowtype;c public.cz_b2_cycles%rowtype;o public.cz_b2_obligations%rowtype;d public.cz_b2_declarations%rowtype;k public.cz_b2_cases%rowtype;old public.cz_b1_receipts%rowtype;gid uuid;cid uuid;tid uuid;target uuid;amount bigint;obs bigint;why text;manager boolean;reviewer boolean;outj jsonb;mode text;kind text;pos int;part int;sw public.cz_b2_turn_swaps%rowtype;f public.cz_b2_turns%rowtype;v public.cz_b2_turns%rowtype;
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
 return jsonb_build_object('cycles',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_cycles x where x.group_id=gid),'[]'),
 'obligations',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0),'declared_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state in ('declared','justified','confirmed','contested')),0),'overdue',x.due<current_date and coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0)<x.amount_xaf)) from public.cz_b2_obligations x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer or x.member_id=p_actor)),'[]'),
 'declarations',coalesce((select jsonb_agg(to_jsonb(x)-'reference_hash') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor)),'[]'),
 'ledger',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_ledger x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'reconciliation',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_reconciliation x join public.cz_b2_declarations y on y.id=x.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'turns',coalesce((select jsonb_agg(to_jsonb(x)-'remittance_note' order by x.position) from public.cz_b2_turns x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'turn_swaps',coalesce((select jsonb_agg(to_jsonb(x)-'reason' order by x.created_at) from public.cz_b2_turn_swaps x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'cases',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cases x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (x.owner=p_actor or x.reviewer=p_actor)),'[]'),
 'case_schedule',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=x.id and e.state='confirmed'),0))) from public.cz_b2_case_schedule x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'case_events',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_case_events x join public.cz_b2_case_schedule q on q.id=x.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'guarantors',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or x.member_id=p_actor)),'[]'),
 'discrepancy_events',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_discrepancy_events x join public.cz_b2_reconciliation r on r.id=x.reconciliation_id join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'manager',manager,'controller',reviewer,'custody',false);
 end if;
 if p_action='b2_receipt' then
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where x.id=(p_payload->>'id')::uuid and z.group_id=gid and (manager or reviewer or b.member_id=p_actor);
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 return jsonb_build_object('id',d.id,'group_id',gid,'cycle_id',o.cycle_id,'member_id',o.member_id,'part_no',o.part_no,'amount_xaf',d.amount_xaf,'method',d.method,'state',d.state,'reference_mask',d.reference_mask,'actor',d.actor,'verifier',d.verifier,'created_at',d.created_at,'verified_at',d.verified_at,'custody',false,'corrections',coalesce((select jsonb_agg(to_jsonb(l)) from public.cz_b2_ledger l where l.source_id=d.id),'[]'));
 end if;
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 if p_action='b2_cycle_create' then
 if not manager then raise exception 'forbidden';end if;
 insert into public.cz_b2_cycles(group_id,label,mode,rules_version,unit_xaf,due) values(gid,trim(p_payload->>'label'),p_payload->>'mode',g.version,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 else
 cid=(p_payload->>'cycle_id')::uuid;
 select * into c from public.cz_b2_cycles where id=cid and group_id=gid for update;
 if not found or c.state='closed' then raise exception 'forbidden';end if;
 if p_action='b2_parts_set' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or exists(select 1 from public.cz_b2_turns x where x.cycle_id=cid) then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_parts values(cid,target,(p_payload->>'parts')::int) on conflict(cycle_id,member_id) do update set parts=excluded.parts;tid=cid;
 elsif p_action='b2_cycle_open' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or not exists(select 1 from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and p.verified and p.phone_verified)) then raise exception 'forbidden';end if;
 -- The complete governance approval is not yet available: only the fixed documentary mode in the candidate.
 if c.mode not in ('fixed','negotiated') then raise exception 'mode not enabled';end if;
 if c.plan_approved_by is null or c.plan_approved_by=p_actor or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan not approved';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due) select cid,x.member_id,i,c.unit_xaf,c.due from public.cz_b2_parts x cross join lateral generate_series(1,x.parts) i where x.cycle_id=cid;
 update public.cz_b2_cycles set state='open' where id=cid;tid=cid;
 elsif p_action in ('b2_declare','b2_proof','b2_confirm','b2_contest','b2_reject','b2_reverse','b2_reconcile') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action='b2_declare' then
 select * into o from public.cz_b2_obligations where id=(p_payload->>'obligation_id')::uuid and cycle_id=cid;
 if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask) values(o.id,p_actor,amount,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into tid;
 else
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where x.id=(p_payload->>'id')::uuid and b.cycle_id=cid for update of x;
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 tid=d.id;why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action='b2_proof' and o.member_id=p_actor and d.state='declared' then update public.cz_b2_declarations set state='justified',proof_note=why where id=tid;
 elsif p_action='b2_confirm' and (manager or reviewer) and d.actor<>p_actor and d.state='justified' then
 update public.cz_b2_declarations set state='confirmed',verifier=p_actor,verified_at=now() where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'confirmation','documented_receipts','contributions',d.amount_xaf,p_actor,why);
 elsif p_action='b2_contest' and o.member_id=p_actor and d.state in ('declared','justified') then update public.cz_b2_declarations set state='contested' where id=tid;
 elsif p_action='b2_reject' and (manager or reviewer) and d.actor<>p_actor and d.state in ('justified','contested','declared') then update public.cz_b2_declarations set state='rejected',verifier=p_actor,verified_at=now() where id=tid;
 elsif p_action='b2_reverse' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 update public.cz_b2_declarations set state='reversed' where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'reversal','contributions','documented_receipts',d.amount_xaf,p_actor,why);
 elsif p_action='b2_reconcile' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 obs=(p_payload->>'observed_xaf')::bigint;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,why);
 else raise exception 'forbidden';end if;
 end if;
 elsif p_action='b2_turn_designate' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;pos=(p_payload->>'position')::int;part=(p_payload->>'part_no')::int;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid and member_id=target and part between 1 and parts) or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values(cid,pos,target,part) returning id into tid;
 elsif p_action='b2_turn_plan_approve' then
 if not reviewer or manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') or c.rules_version<>g.version then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan incomplete';end if;
 update public.cz_b2_cycles set plan_approved_by=p_actor,plan_approved_at=now() where id=cid;tid=cid;
 elsif p_action in ('b2_swap_propose','b2_swap_decide','b2_swap_approve') then
 if c.state<>'open' or c.mode<>'negotiated' then raise exception 'forbidden';end if;
 if p_action='b2_swap_propose' then
 select * into f from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'first_turn')::uuid and state='designated';
 select * into v from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'second_turn')::uuid and state='designated';
 if f.id is null or v.id is null or f.member_id=v.member_id or p_actor not in (f.member_id,v.member_id) then raise exception 'forbidden';end if;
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
 elsif p_action='b2_turn_remit' then
 if not reviewer or c.state<>'open' then raise exception 'forbidden';end if;why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 update public.cz_b2_turns set state='remitted',remittance_note=why,remittance_by=p_actor,remitted_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' and member_id<>p_actor and not exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=cz_b2_turns.id or x.second_turn=cz_b2_turns.id)) returning id into tid;
 elsif p_action='b2_case_create' then
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a minimal dossier.
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.state='refused' or not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due')::date<current_date then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due) values(target,p_actor,'plan',why,(p_payload->>'due')::date) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='plan' and x.actor<>p_actor) then raise exception 'forbidden';end if;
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
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf) values(k.id,(p_payload->>'due')::date,amount) returning id into tid;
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
 if not found or k.owner<>p_actor or k.state<>'recorded' then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted')<>(select count(*) from public.cz_b2_obligations where cycle_id=cid)
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;else update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;end if;tid=cid;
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
commit;
) then raise exception 'forbidden';end if;
 insert into public.cz_b2_evidence(declaration_id,owner,object_key,mime,bytes,sha256,request_id) values(p_id,p_actor,p_key,p_mime,p_bytes,p_sha,p_request) returning id into tid;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,'b2_evidence_attach',tid,p_request);
 return jsonb_build_object('state','acknowledged','id',tid,'key',p_key);
end $proof$;
revoke all on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) from public,anon,authenticated;
grant execute on function public.cz_b2_evidence_access(uuid,uuid,uuid,uuid,text,uuid,text,text,int,text) to service_role;
commit;
),request_id uuid not null,created_at timestamptz not null default now(),unique(owner,request_id));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('cotiz-b2-proof-private','cotiz-b2-proof-private',false,5242880,array['image/jpeg','image/png','application/pdf']);
create policy cotiz_b2_storage_deny_direct on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'cotiz-b2-proof-private') with check(bucket_id<>'cotiz-b2-proof-private');
do $acl$ declare t text; begin
 foreach t in array array['cycles','parts','obligations','declarations','ledger','reconciliation','turns','turn_swaps','cases','case_schedule','case_events','guarantors','discrepancy_events'] loop
 execute format('alter table public.%I enable row level security','cz_b2_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b2_'||t);
 execute format('grant select,insert,update on public.%I to service_role','cz_b2_'||t);
 end loop;
 revoke update,delete,truncate on public.cz_b2_ledger,public.cz_b2_discrepancy_events from service_role;
end $acl$;
create index cz_b2_obligation_member on public.cz_b2_obligations(cycle_id,member_id);
create index cz_b2_declaration_obligation on public.cz_b2_declarations(obligation_id);
create index cz_b2_cases_owner on public.cz_b2_cases(cycle_id,owner);
create function public.cz_b2_action(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare g public.cz_b1_groups%rowtype;c public.cz_b2_cycles%rowtype;o public.cz_b2_obligations%rowtype;d public.cz_b2_declarations%rowtype;k public.cz_b2_cases%rowtype;old public.cz_b1_receipts%rowtype;gid uuid;cid uuid;tid uuid;target uuid;amount bigint;obs bigint;why text;manager boolean;reviewer boolean;outj jsonb;mode text;kind text;pos int;part int;sw public.cz_b2_turn_swaps%rowtype;f public.cz_b2_turns%rowtype;v public.cz_b2_turns%rowtype;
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
 return jsonb_build_object('cycles',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_cycles x where x.group_id=gid),'[]'),
 'obligations',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0),'declared_xaf',coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state in ('declared','justified','confirmed','contested')),0),'overdue',x.due<current_date and coalesce((select sum(d1.amount_xaf) from public.cz_b2_declarations d1 where d1.obligation_id=x.id and d1.state='confirmed'),0)<x.amount_xaf)) from public.cz_b2_obligations x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer or x.member_id=p_actor)),'[]'),
 'declarations',coalesce((select jsonb_agg(to_jsonb(x)-'reference_hash') from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer or b.member_id=p_actor)),'[]'),
 'ledger',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_ledger x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'reconciliation',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_reconciliation x join public.cz_b2_declarations y on y.id=x.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'turns',coalesce((select jsonb_agg(to_jsonb(x)-'remittance_note' order by x.position) from public.cz_b2_turns x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'turn_swaps',coalesce((select jsonb_agg(to_jsonb(x)-'reason' order by x.created_at) from public.cz_b2_turn_swaps x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid),'[]'),
 'cases',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cases x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (x.owner=p_actor or x.reviewer=p_actor)),'[]'),
 'case_schedule',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('confirmed_xaf',coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=x.id and e.state='confirmed'),0))) from public.cz_b2_case_schedule x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'case_events',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_case_events x join public.cz_b2_case_schedule q on q.id=x.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor)),'[]'),
 'guarantors',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_guarantors x join public.cz_b2_cases k1 on k1.id=x.case_id join public.cz_b2_cycles z on z.id=k1.cycle_id where z.group_id=gid and (k1.owner=p_actor or k1.reviewer=p_actor or x.member_id=p_actor)),'[]'),
 'discrepancy_events',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from public.cz_b2_discrepancy_events x join public.cz_b2_reconciliation r on r.id=x.reconciliation_id join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where z.group_id=gid and (manager or reviewer)),'[]'),
 'manager',manager,'controller',reviewer,'custody',false);
 end if;
 if p_action='b2_receipt' then
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id join public.cz_b2_cycles z on z.id=b.cycle_id where x.id=(p_payload->>'id')::uuid and z.group_id=gid and (manager or reviewer or b.member_id=p_actor);
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 return jsonb_build_object('id',d.id,'group_id',gid,'cycle_id',o.cycle_id,'member_id',o.member_id,'part_no',o.part_no,'amount_xaf',d.amount_xaf,'method',d.method,'state',d.state,'reference_mask',d.reference_mask,'actor',d.actor,'verifier',d.verifier,'created_at',d.created_at,'verified_at',d.verified_at,'custody',false,'corrections',coalesce((select jsonb_agg(to_jsonb(l)) from public.cz_b2_ledger l where l.source_id=d.id),'[]'));
 end if;
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 if p_action='b2_cycle_create' then
 if not manager then raise exception 'forbidden';end if;
 insert into public.cz_b2_cycles(group_id,label,mode,rules_version,unit_xaf,due) values(gid,trim(p_payload->>'label'),p_payload->>'mode',g.version,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 else
 cid=(p_payload->>'cycle_id')::uuid;
 select * into c from public.cz_b2_cycles where id=cid and group_id=gid for update;
 if not found or c.state='closed' then raise exception 'forbidden';end if;
 if p_action='b2_parts_set' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or exists(select 1 from public.cz_b2_turns x where x.cycle_id=cid) then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_parts values(cid,target,(p_payload->>'parts')::int) on conflict(cycle_id,member_id) do update set parts=excluded.parts;tid=cid;
 elsif p_action='b2_cycle_open' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or not exists(select 1 from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and p.verified and p.phone_verified)) then raise exception 'forbidden';end if;
 -- The complete governance approval is not yet available: only the fixed documentary mode in the candidate.
 if c.mode not in ('fixed','negotiated') then raise exception 'mode not enabled';end if;
 if c.plan_approved_by is null or c.plan_approved_by=p_actor or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan not approved';end if;
 insert into public.cz_b2_obligations(cycle_id,member_id,part_no,amount_xaf,due) select cid,x.member_id,i,c.unit_xaf,c.due from public.cz_b2_parts x cross join lateral generate_series(1,x.parts) i where x.cycle_id=cid;
 update public.cz_b2_cycles set state='open' where id=cid;tid=cid;
 elsif p_action in ('b2_declare','b2_proof','b2_confirm','b2_contest','b2_reject','b2_reverse','b2_reconcile') then
 if c.state<>'open' then raise exception 'forbidden';end if;
 if p_action='b2_declare' then
 select * into o from public.cz_b2_obligations where id=(p_payload->>'obligation_id')::uuid and cycle_id=cid;
 if not found or o.member_id<>p_actor then raise exception 'forbidden';end if;
 amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>o.amount_xaf-coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=o.id and x.state in ('declared','justified','confirmed','contested')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_declarations(obligation_id,actor,amount_xaf,method,reference_hash,reference_mask) values(o.id,p_actor,amount,p_payload->>'method',p_payload->>'reference_hash',p_payload->>'reference_mask') returning id into tid;
 else
 select x.* into d from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where x.id=(p_payload->>'id')::uuid and b.cycle_id=cid for update of x;
 if not found then raise exception 'forbidden';end if;
 select * into o from public.cz_b2_obligations where id=d.obligation_id;
 tid=d.id;why=trim(coalesce(p_payload->>'reason',''));
 if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 if p_action='b2_proof' and o.member_id=p_actor and d.state='declared' then update public.cz_b2_declarations set state='justified',proof_note=why where id=tid;
 elsif p_action='b2_confirm' and (manager or reviewer) and d.actor<>p_actor and d.state='justified' then
 update public.cz_b2_declarations set state='confirmed',verifier=p_actor,verified_at=now() where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'confirmation','documented_receipts','contributions',d.amount_xaf,p_actor,why);
 elsif p_action='b2_contest' and o.member_id=p_actor and d.state in ('declared','justified') then update public.cz_b2_declarations set state='contested' where id=tid;
 elsif p_action='b2_reject' and (manager or reviewer) and d.actor<>p_actor and d.state in ('justified','contested','declared') then update public.cz_b2_declarations set state='rejected',verifier=p_actor,verified_at=now() where id=tid;
 elsif p_action='b2_reverse' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 update public.cz_b2_declarations set state='reversed' where id=tid;
 insert into public.cz_b2_ledger(cycle_id,source_id,kind,debit,credit,amount_xaf,actor,reason) values(cid,tid,'reversal','contributions','documented_receipts',d.amount_xaf,p_actor,why);
 elsif p_action='b2_reconcile' and reviewer and p_actor<>d.actor and p_actor<>d.verifier and d.state='confirmed' then
 obs=(p_payload->>'observed_xaf')::bigint;
 insert into public.cz_b2_reconciliation(declaration_id,observed_xaf,state,actor,proof_note) values(tid,obs,case when obs=d.amount_xaf then 'matched' else 'difference' end,p_actor,why);
 else raise exception 'forbidden';end if;
 end if;
 elsif p_action='b2_turn_designate' then
 if not manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;pos=(p_payload->>'position')::int;part=(p_payload->>'part_no')::int;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid and member_id=target and part between 1 and parts) or pos not between 1 and (select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values(cid,pos,target,part) returning id into tid;
 elsif p_action='b2_turn_plan_approve' then
 if not reviewer or manager or c.state<>'draft' or c.plan_approved_by is not null or c.mode not in ('fixed','negotiated') or c.rules_version<>g.version then raise exception 'forbidden';end if;
 if not exists(select 1 from public.cz_b2_parts where cycle_id=cid) or (select count(*) from public.cz_b2_turns where cycle_id=cid)<>(select coalesce(sum(parts),0) from public.cz_b2_parts where cycle_id=cid) then raise exception 'plan incomplete';end if;
 update public.cz_b2_cycles set plan_approved_by=p_actor,plan_approved_at=now() where id=cid;tid=cid;
 elsif p_action in ('b2_swap_propose','b2_swap_decide','b2_swap_approve') then
 if c.state<>'open' or c.mode<>'negotiated' then raise exception 'forbidden';end if;
 if p_action='b2_swap_propose' then
 select * into f from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'first_turn')::uuid and state='designated';
 select * into v from public.cz_b2_turns where cycle_id=cid and id=(p_payload->>'second_turn')::uuid and state='designated';
 if f.id is null or v.id is null or f.member_id=v.member_id or p_actor not in (f.member_id,v.member_id) then raise exception 'forbidden';end if;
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
 elsif p_action='b2_turn_remit' then
 if not reviewer or c.state<>'open' then raise exception 'forbidden';end if;why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 update public.cz_b2_turns set state='remitted',remittance_note=why,remittance_by=p_actor,remitted_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' and member_id<>p_actor and not exists(select 1 from public.cz_b2_turn_swaps x where x.state='pending' and (x.first_turn=cz_b2_turns.id or x.second_turn=cz_b2_turns.id)) returning id into tid;
 elsif p_action='b2_case_create' then
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a minimal dossier.
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null and not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented') then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') and (p_payload->>'state'='refused' or not exists(select 1 from public.cz_b2_guarantors q where q.case_id=k.id and q.state<>'consented')) then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') and (k.state='refused' or not exists(select 1 from public.cz_b2_case_schedule q where q.case_id=k.id and q.amount_xaf<>coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=q.id and e.state='confirmed'),0))) then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action in ('b2_discrepancy_plan','b2_discrepancy_resolve') then
 if c.state<>'open' or not (manager or reviewer) then raise exception 'forbidden';end if;
 select y.* into d from public.cz_b2_reconciliation r join public.cz_b2_declarations y on y.id=r.declaration_id join public.cz_b2_obligations b on b.id=y.obligation_id where r.id=(p_payload->>'id')::uuid and r.state='difference' and b.cycle_id=cid;
 if not found or d.state<>'confirmed' or d.actor=p_actor then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;why=trim(coalesce(p_payload->>'reason',''));
 if exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='resolved') then raise exception 'conflict';end if;
 if p_action='b2_discrepancy_plan' then
 if (p_payload->>'due')::date<current_date then raise exception 'forbidden';end if;
 insert into public.cz_b2_discrepancy_events(reconciliation_id,actor,kind,note,due) values(target,p_actor,'plan',why,(p_payload->>'due')::date) returning id into tid;
 else
 if not reviewer or d.verifier=p_actor or not exists(select 1 from public.cz_b2_discrepancy_events x where x.reconciliation_id=target and x.kind='plan' and x.actor<>p_actor) then raise exception 'forbidden';end if;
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
 insert into public.cz_b2_case_schedule(case_id,due,amount_xaf) values(k.id,(p_payload->>'due')::date,amount) returning id into tid;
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
 if not found or k.owner<>p_actor or k.state<>'recorded' then raise exception 'forbidden';end if;
 target=(p_payload->>'id')::uuid;amount=(p_payload->>'amount_xaf')::bigint;
 if amount is null or amount<=0 or amount>(select q.amount_xaf from public.cz_b2_case_schedule q where q.id=target)-coalesce((select sum(e.amount_xaf) from public.cz_b2_case_events e where e.schedule_id=target and e.state in ('declared','confirmed')),0) then raise exception 'invalid amount';end if;
 insert into public.cz_b2_case_events(schedule_id,actor,amount_xaf) values(target,p_actor,amount) returning id into tid;
 else
 select k1.* into k from public.cz_b2_case_events e join public.cz_b2_case_schedule q on q.id=e.schedule_id join public.cz_b2_cases k1 on k1.id=q.case_id where e.id=(p_payload->>'id')::uuid and k1.cycle_id=cid;
 if not found or k.reviewer is distinct from p_actor or k.state<>'recorded' or p_payload->>'state' not in ('confirmed','rejected') then raise exception 'forbidden';end if;
 update public.cz_b2_case_events set state=p_payload->>'state',verifier=p_actor,verified_at=now() where id=(p_payload->>'id')::uuid and state='declared' and actor<>p_actor returning id into tid;
 end if;
 elsif p_action in ('b2_cycle_close_request','b2_cycle_close') then
 if c.state<>'open' or (p_action='b2_cycle_close_request' and (not manager or c.closure_requested_by is not null)) or (p_action='b2_cycle_close' and (not reviewer or manager or c.closure_requested_by is null or c.closure_requested_by=p_actor)) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and (r.state='matched' or exists(select 1 from public.cz_b2_discrepancy_events e where e.reconciliation_id=r.id and e.kind='resolved'))))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted')<>(select count(*) from public.cz_b2_obligations where cycle_id=cid)
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') then raise exception 'closure incomplete';end if;
 if p_action='b2_cycle_close_request' then update public.cz_b2_cycles set closure_requested_by=p_actor,closure_requested_at=now() where id=cid;else update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;end if;tid=cid;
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
commit;
