-- Additional business candidate. Apply only after governance.sql and completion.sql.
begin;
-- Personal formula is a NAXA policy, never a local group's choice.
create function public.cz_b3_personal_formula(p_actor uuid,p_session uuid,p_aal text,p_action text,p_payload jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare t uuid; role_now text; k text; v jsonb; j jsonb; f trust_formula%rowtype;
begin
 if p_aal is distinct from 'aal2' or not coalesce(public.cz_b1_session_valid(p_actor,p_session),false) then raise exception 'forbidden';end if;
 select role into role_now from public.cz_b1_agents where id=p_actor and active;
 if p_action='propose' and role_now='groups' then
 j:=p_payload->'weights';if jsonb_typeof(j) is distinct from 'object' or j='{}' then raise exception 'invalid_formula';end if;
 for k,v in select key,value from jsonb_each(j) loop
 if k not in ('contribution','deadline','turn','attendance','discipline','commitment') or jsonb_typeof(v)<>'number' or (v::text)::numeric<=0 then raise exception 'invalid_formula';end if;
 end loop;
 insert into trust_formula(group_id,version,weights,minimum_facts,window_days,approval_reference,proposed_by) values(null,(p_payload->>'version')::int,j,(p_payload->>'minimum_facts')::int,(p_payload->>'window_days')::int,p_payload->>'approval_reference',p_actor) returning id into t;
 elsif p_action='approve' and role_now='audit' then
 select * into f from trust_formula where id=(p_payload->>'id')::uuid and group_id is null for update;
 if not found or f.proposed_by=p_actor or f.approved_at is not null then raise exception 'forbidden';end if;
 update trust_formula set approved_by=p_actor,approved_at=now() where id=f.id returning id into t;
 else raise exception 'forbidden';end if;
 return jsonb_build_object('id',t,'state',case when p_action='approve' then 'approved' else 'pending' end);
end $$;

-- Mandate decisions require an adopted, final resolution and distinct confirmation.
create table cotiz_b3_private.mandate_changes(
 id uuid primary key default gen_random_uuid(),group_id uuid not null references public.cz_b1_groups(id),
 election_id uuid not null references cotiz_b3_private.elections(id), proposer uuid not null,
 target_member uuid not null, old_mandate uuid references public.cz_b1_mandates(id),
 role text not null check(role in ('president','vice_president','secretary','treasurer','controller','contributions','discipline','communication','mediator','meetings','member','auditor')),
 kind text not null check(kind in ('appoint','renew','revoke','delegate')),effective_at timestamptz not null,
 expires_at timestamptz, state text not null default 'pending' check(state in ('pending','accepted','refused','approved','applied')),
 accepted_at timestamptz, reviewer uuid, applied_at timestamptz, result_mandate uuid references public.cz_b1_mandates(id), 
 reason text not null check(length(trim(reason))>=3), unique(election_id,kind,target_member,role),check(proposer<>reviewer),check(expires_at is null or expires_at>effective_at)
);
alter table cotiz_b3_private.mandate_changes enable row level security;
revoke all on cotiz_b3_private.mandate_changes from public,anon,authenticated;
grant select,insert,update on cotiz_b3_private.mandate_changes to service_role;
create function public.cz_b3_mandate_change(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare g uuid:=(p_payload->>'group_id')::uuid; item mandate_changes%rowtype; old receipts%rowtype; el elections%rowtype; rr jsonb; u uuid; t uuid; role_name text; k text; prev uuid; candidate uuid; outj jsonb; is_officer boolean;
begin
 perform require_member(g,p_actor,p_session);if p_request is null then raise exception 'invalid';end if;
 perform 1 from public.cz_b1_groups where id=g for update;
 select * into old from receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict';end if;return old.result;end if;
 is_officer:=has_role(g,p_actor,array['president','secretary','meetings']);
 if p_action='mandate_propose' then
 if not is_officer then raise exception 'forbidden';end if;
 select * into el from elections where id=(p_payload->>'election_id')::uuid and group_id=g and state='final';
 if not found then raise exception 'not_final';end if;
 select result into rr from round_results where election_id=el.id and round=el.round;
 candidate:=nullif(rr->>'winner','')::uuid;
 u:=(p_payload->>'target_member')::uuid;role_name:=p_payload->>'role';k:=p_payload->>'kind';prev:=nullif(p_payload->>'old_mandate','')::uuid;
 -- A role change requires explicit winner binding; revocation uses a resolution whose adopted option is predeclared.
 if not member_ok(g,u) or candidate is null or exists(select 1 from records ap where ap.group_id=g and ap.kind='appeal' and ap.payload->>'election_id'=el.id::text and ap.state<>'closed') then raise exception 'invalid_resolution';end if;
 if k in ('appoint','renew','delegate') then
 if el.post<>role_name or not exists(select 1 from candidates c where c.election_id=el.id and c.candidate_id=candidate and c.member_id=u and c.eligible) then raise exception 'wrong_winner';end if;
 else
 if el.post is distinct from 'revoke:'||prev::text or not exists(select 1 from candidates c where c.election_id=el.id and c.candidate_id=candidate and c.label='yes' and c.member_id is null and c.eligible) then raise exception 'revocation_not_adopted';end if;
 end if;
 if k in ('renew','revoke') and not exists(select 1 from public.cz_b1_mandates m where m.id=prev and m.group_id=g and m.member_id=u and m.role=role_name and m.state='accepted') then raise exception 'invalid_mandate';end if;
 if k in ('appoint','delegate') and prev is not null then raise exception 'invalid_mandate';end if;
 insert into mandate_changes(group_id,election_id,proposer,target_member,old_mandate,role,kind,effective_at,expires_at,reason) values(g,el.id,p_actor,u,prev,role_name,k,(p_payload->>'effective_at')::timestamptz,nullif(p_payload->>'expires_at','')::timestamptz,p_payload->>'reason') returning id into t;
 else
 select * into item from mandate_changes where id=(p_payload->>'id')::uuid and group_id=g for update;if not found then raise exception 'forbidden';end if;t:=item.id;
 if p_action='mandate_acceptance' then
 if item.target_member<>p_actor or item.state<>'pending' or item.kind='revoke' or p_payload->>'answer' not in ('accept','refuse') then raise exception 'forbidden';end if;
 update mandate_changes set state=case when p_payload->>'answer'='accept' then 'accepted' else 'refused' end,accepted_at=case when p_payload->>'answer'='accept' then now() else null end where id=t;
 elsif p_action='mandate_approve' then
 if not is_officer or p_actor in (item.proposer,item.target_member) or not (item.state='accepted' or (item.kind='revoke' and item.state='pending')) or p_payload->>'conflicts_checked' is distinct from 'true' then raise exception 'forbidden';end if;
 update mandate_changes set state='approved',reviewer=p_actor where id=t;
 elsif p_action='mandate_apply' then
 if not is_officer or item.state<>'approved' or item.reviewer is distinct from p_actor or item.effective_at>now() or coalesce(item.expires_at<=now(),false) or not member_ok(g,item.target_member) then raise exception 'forbidden';end if;
 if not exists(select 1 from elections e join public.cz_b1_groups gg on gg.id=e.group_id where e.id=item.election_id and e.state='final' and gg.version=e.rule_version) or exists(select 1 from records ap where ap.group_id=g and ap.kind='appeal' and ap.payload->>'election_id'=item.election_id::text and ap.state<>'closed') then raise exception 'stale_resolution';end if;
 -- No false revocation of founder privileges; financial responsibilities require the specific cash handover workflow.
 if exists(select 1 from public.cz_b1_groups where id=g and creator=item.target_member) or item.role in ('treasurer','contributions') then raise exception 'requires_compatible_handover';end if;
 if exists(select 1 from public.cz_b1_mandates m where m.group_id=g and m.member_id=item.target_member and m.state='accepted' and (m.expires_at is null or m.expires_at>now()) and m.id is distinct from item.old_mandate and (m.role=item.role or (item.role='controller' and m.role in ('treasurer','contributions')) or (m.role in ('treasurer','contributions') and m.role='controller'))) then raise exception 'incompatible_roles';end if;
 if item.old_mandate is not null then update public.cz_b1_mandates set state='revoked' where id=item.old_mandate and group_id=g and member_id=item.target_member and state='accepted';if not found then raise exception 'stale_mandate';end if;end if;
 if item.kind<>'revoke' then insert into public.cz_b1_mandates(group_id,member_id,role,state,expires_at) values(g,item.target_member,item.role,'accepted',item.expires_at) returning id into prev;end if;
 update mandate_changes set state='applied',applied_at=now(),result_mandate=prev where id=t;
 insert into public.cz_b1_audit(actor,action,target,reason,correlation) values(p_actor,'b3_mandate_change',coalesce(prev,item.old_mandate),item.reason,p_request);
 else raise exception 'unknown_action';end if;
 end if;
 select jsonb_build_object('id',id,'state',state) into outj from mandate_changes where id=t;
 insert into receipts values(p_actor,p_request,p_action,p_payload,outj);return outj;
end $$;
revoke all on function public.cz_b3_personal_formula(uuid,uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.cz_b3_personal_formula(uuid,uuid,text,text,jsonb) to service_role;
revoke all on function public.cz_b3_mandate_change(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b3_mandate_change(uuid,uuid,text,jsonb,uuid) to service_role;
commit;
