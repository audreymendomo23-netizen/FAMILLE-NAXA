-- B2 candidate: local qualification only. No custody, transfer, credit or provider activation.
begin;
create table public.cz_b2_cycles(id uuid primary key default gen_random_uuid(),group_id uuid not null references public.cz_b1_groups(id),label text not null check(length(label) between 1 and 120),mode text not null check(mode in ('fixed','random','vote','negotiated','conditional')),state text not null default 'draft' check(state in ('draft','open','closed')),rules_version int not null,unit_xaf bigint not null check(unit_xaf between 1 and 1000000000),due date not null,created_at timestamptz not null default now(),closed_at timestamptz);
create table public.cz_b2_parts(cycle_id uuid references public.cz_b2_cycles(id),member_id uuid references public.cz_b1_profiles(id),parts int not null check(parts between 1 and 100),primary key(cycle_id,member_id));
create table public.cz_b2_obligations(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),member_id uuid not null references public.cz_b1_profiles(id),part_no int not null check(part_no>0),amount_xaf bigint not null check(amount_xaf>0),due date not null,unique(cycle_id,member_id,part_no));
create table public.cz_b2_declarations(id uuid primary key default gen_random_uuid(),obligation_id uuid not null references public.cz_b2_obligations(id),actor uuid not null references public.cz_b1_profiles(id),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),method text not null check(method in ('cash','mtn_momo','orange_money','bank')),reference_hash text not null check(reference_hash ~ '^[0-9a-f]{64}$'),reference_mask text not null check(length(reference_mask)<=12),state text not null default 'declared' check(state in ('declared','justified','confirmed','rejected','contested','reversed')),proof_note text,verifier uuid references public.cz_b1_profiles(id),created_at timestamptz not null default now(),verified_at timestamptz,unique(method,reference_hash));
create table public.cz_b2_ledger(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),source_id uuid not null references public.cz_b2_declarations(id),kind text not null check(kind in ('confirmation','reversal')),debit text not null,credit text not null,amount_xaf bigint not null check(amount_xaf>0),actor uuid not null references public.cz_b1_profiles(id),reason text not null,created_at timestamptz not null default now(),check(debit<>credit),unique(source_id,kind));
create table public.cz_b2_reconciliation(id uuid primary key default gen_random_uuid(),declaration_id uuid not null unique references public.cz_b2_declarations(id),observed_xaf bigint not null check(observed_xaf>=0),state text not null check(state in ('matched','difference')),actor uuid not null references public.cz_b1_profiles(id),proof_note text not null,created_at timestamptz not null default now());
create table public.cz_b2_turns(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),position int not null check(position>0),member_id uuid not null references public.cz_b1_profiles(id),part_no int not null check(part_no>0),state text not null default 'designated' check(state in ('designated','remitted')),remittance_note text,remittance_by uuid references public.cz_b1_profiles(id),remitted_at timestamptz,unique(cycle_id,position),unique(cycle_id,member_id,part_no));
create table public.cz_b2_cases(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references public.cz_b2_cycles(id),owner uuid not null references public.cz_b1_profiles(id),reviewer uuid references public.cz_b1_profiles(id),kind text not null check(kind in ('goal','loan','solidarity')),label text not null check(length(label) between 1 and 120),amount_xaf bigint not null check(amount_xaf between 1 and 1000000000),due date not null,state text not null default 'draft' check(state in ('draft','submitted','recorded','refused','closed')),review_note text,created_at timestamptz not null default now(),check(owner<>reviewer));
do $acl$ declare t text; begin
 foreach t in array array['cycles','parts','obligations','declarations','ledger','reconciliation','turns','cases'] loop
 execute format('alter table public.%I enable row level security','cz_b2_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b2_'||t);
 execute format('grant select,insert,update on public.%I to service_role','cz_b2_'||t);
 end loop;
 revoke update,delete,truncate on public.cz_b2_ledger from service_role;
end $acl$;
create index cz_b2_obligation_member on public.cz_b2_obligations(cycle_id,member_id);
create index cz_b2_declaration_obligation on public.cz_b2_declarations(obligation_id);
create index cz_b2_cases_owner on public.cz_b2_cases(cycle_id,owner);
create function public.cz_b2_action(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare g public.cz_b1_groups%rowtype;c public.cz_b2_cycles%rowtype;o public.cz_b2_obligations%rowtype;d public.cz_b2_declarations%rowtype;k public.cz_b2_cases%rowtype;old public.cz_b1_receipts%rowtype;gid uuid;cid uuid;tid uuid;target uuid;amount bigint;obs bigint;why text;manager boolean;reviewer boolean;outj jsonb;mode text;kind text;pos int;part int;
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
 'cases',coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b2_cases x join public.cz_b2_cycles z on z.id=x.cycle_id where z.group_id=gid and (x.owner=p_actor or x.reviewer=p_actor)),'[]'),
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
 if not manager or c.state<>'draft' then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 insert into public.cz_b2_parts values(cid,target,(p_payload->>'parts')::int) on conflict(cycle_id,member_id) do update set parts=excluded.parts;tid=cid;
 elsif p_action='b2_cycle_open' then
 if not manager or c.state<>'draft' or c.rules_version<>g.version or not exists(select 1 from public.cz_b2_parts where cycle_id=cid) then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_parts x where x.cycle_id=cid and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=x.member_id and m.active and p.verified and p.phone_verified)) then raise exception 'forbidden';end if;
 -- The complete governance approval is not yet available: only the fixed documentary mode in the candidate.
 if c.mode<>'fixed' then raise exception 'mode not enabled';end if;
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
 if not manager or c.state<>'open' or c.mode<>'fixed' then raise exception 'forbidden';end if;
 target=(p_payload->>'member_id')::uuid;pos=(p_payload->>'position')::int;part=(p_payload->>'part_no')::int;
 if not exists(select 1 from public.cz_b2_obligations where cycle_id=cid and member_id=target and part_no=part) or pos>(select count(*) from public.cz_b2_obligations where cycle_id=cid) then raise exception 'forbidden';end if;
 insert into public.cz_b2_turns(cycle_id,position,member_id,part_no) values(cid,pos,target,part) returning id into tid;
 elsif p_action='b2_turn_remit' then
 if not reviewer or c.state<>'open' then raise exception 'forbidden';end if;why=trim(coalesce(p_payload->>'reason',''));if length(why) not between 3 and 250 then raise exception 'reason required';end if;
 update public.cz_b2_turns set state='remitted',remittance_note=why,remittance_by=p_actor,remitted_at=now() where id=(p_payload->>'id')::uuid and cycle_id=cid and state='designated' and member_id<>p_actor returning id into tid;
 elsif p_action='b2_case_create' then
 if c.state<>'open' then raise exception 'forbidden';end if;kind=p_payload->>'kind';target=nullif(p_payload->>'reviewer','')::uuid;
 if target is not null and not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=gid and m.member_id=target and m.active and p.verified and p.phone_verified) then raise exception 'forbidden';end if;
 -- No sensitive narrative or financial contract activation, only a minimal dossier.
 insert into public.cz_b2_cases(cycle_id,owner,reviewer,kind,label,amount_xaf,due) values(cid,p_actor,target,kind,case when kind='solidarity' then 'Demande confidentielle' else trim(p_payload->>'label') end,(p_payload->>'amount_xaf')::bigint,(p_payload->>'due')::date) returning id into tid;
 elsif p_action in ('b2_case_submit','b2_case_review','b2_case_close') then
 select * into k from public.cz_b2_cases where id=(p_payload->>'id')::uuid and cycle_id=cid for update;
 if not found then raise exception 'forbidden';end if;tid=k.id;
 if p_action='b2_case_submit' and k.owner=p_actor and k.state='draft' and k.reviewer is not null then update public.cz_b2_cases set state='submitted' where id=tid;
 elsif p_action='b2_case_review' and k.reviewer=p_actor and k.state='submitted' and p_payload->>'state' in ('recorded','refused') then update public.cz_b2_cases set state=p_payload->>'state',review_note='Documentary review only' where id=tid;
 elsif p_action='b2_case_close' and k.owner=p_actor and k.state in ('recorded','refused') then update public.cz_b2_cases set state='closed' where id=tid;
 else raise exception 'forbidden';end if;
 elsif p_action='b2_cycle_close' then
 if not reviewer or manager or c.state<>'open' then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b2_obligations b where b.cycle_id=cid and b.amount_xaf<>coalesce((select sum(x.amount_xaf) from public.cz_b2_declarations x where x.obligation_id=b.id and x.state='confirmed'),0))
 or exists(select 1 from public.cz_b2_declarations x join public.cz_b2_obligations b on b.id=x.obligation_id where b.cycle_id=cid and (x.state in ('declared','justified','contested') or (x.state='confirmed' and not exists(select 1 from public.cz_b2_reconciliation r where r.declaration_id=x.id and r.state='matched'))))
 or (select count(*) from public.cz_b2_turns where cycle_id=cid and state='remitted')<>(select count(*) from public.cz_b2_obligations where cycle_id=cid)
 or exists(select 1 from public.cz_b2_cases where cycle_id=cid and state<>'closed') then raise exception 'closure incomplete';end if;
 update public.cz_b2_cycles set state='closed',closed_at=now() where id=cid;tid=cid;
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
