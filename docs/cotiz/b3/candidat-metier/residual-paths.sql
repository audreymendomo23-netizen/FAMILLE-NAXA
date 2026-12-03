-- Residual B3 workflows: evidence custody, attendance/commitment facts, document integrity.
begin;
create table cotiz_b3_private.evidence_items(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id),
 record_id uuid not null references cotiz_b3_private.records(id), owner uuid not null references public.cz_b1_profiles(id),
 object_key text not null unique, mime text not null check(mime in ('image/jpeg','image/png','application/pdf')),
 bytes int not null check(bytes between 1 and 5242880), sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 state text not null default 'reserved' check(state in ('reserved','available','withdrawn','expired')),
 created_at timestamptz not null default now(), attached_at timestamptz, withdrawn_at timestamptz,
 withdrawal_reason text, check(withdrawn_at is null or withdrawal_reason is not null)
);
create table cotiz_b3_private.evidence_audit(
 id uuid primary key default gen_random_uuid(), evidence_id uuid not null references cotiz_b3_private.evidence_items(id), actor uuid not null,
 action text not null, reason text not null, request_id uuid not null, at timestamptz not null default now(),unique(actor,request_id)
);
alter table cotiz_b3_private.evidence_items enable row level security;
alter table cotiz_b3_private.evidence_audit enable row level security;
revoke all on cotiz_b3_private.evidence_items,cotiz_b3_private.evidence_audit from public,anon,authenticated;
grant select,insert,update on cotiz_b3_private.evidence_items to service_role;
grant select,insert on cotiz_b3_private.evidence_audit to service_role;
-- Storage bucket is private; no client policy grants access. Backend scanner/byte hash verification precedes attachment.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('cotiz-b3-evidence-private','cotiz-b3-evidence-private',false,5242880,array['image/jpeg','image/png','application/pdf'])
 on conflict(id) do nothing;
create function cotiz_b3_private.case_access(g uuid,rid uuid,u uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
 select member_ok(g,u) and exists(select 1 from records r where r.id=rid and r.group_id=g and r.kind in ('case_report','discipline_case','appeal','trust_correction','trust_appeal') and (r.owner=u or r.subject=u or (r.reviewer=u and has_role(g,u,array['discipline','mediator'])) or exists(select 1 from case_parties cp where cp.record_id=rid and cp.member_id=u)))
$$;
create function public.cz_b3_evidence(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare g uuid:=(p_payload->>'group_id')::uuid; rid uuid; eid uuid; e evidence_items%rowtype; r records%rowtype; o receipts%rowtype; result jsonb; why text; keyname text;
begin
 perform require_member(g,p_actor,p_session);
 if p_request is null then raise exception 'invalid';end if;
 perform 1 from public.cz_b1_groups where id=g for update;
 select * into o from receipts where actor=p_actor and request_id=p_request;
 if found then if o.action<>p_action or o.payload<>p_payload then raise exception 'conflict';end if;return o.result;end if;
 if p_action='evidence_reserve' then
 rid:=(p_payload->>'record_id')::uuid;
 if not case_access(g,rid,p_actor) or not exists(select 1 from records where id=rid and state not in ('closed','published')) then raise exception 'forbidden';end if;
 eid:=gen_random_uuid();keyname:=g::text||'/'||rid::text||'/'||eid::text;
 insert into evidence_items(id,group_id,record_id,owner,object_key,mime,bytes,sha256) values(eid,g,rid,p_actor,keyname,p_payload->>'mime',(p_payload->>'bytes')::int,p_payload->>'sha256') returning * into e;
 result:=jsonb_build_object('id',eid,'state','reserved','object_key',keyname,'bucket','cotiz-b3-evidence-private');
 else
 eid:=(p_payload->>'id')::uuid;select * into e from evidence_items where id=eid and group_id=g for update;
 if not found or not case_access(g,e.record_id,p_actor) then raise exception 'forbidden';end if;
 rid:=e.record_id;select * into r from records where id=rid;
 if p_action='evidence_attach_verified' then
 -- This service-only action receives the digest calculated on actual uploaded bytes and scanner verdict from the future gateway, never a direct client flag.
 if e.owner<>p_actor or e.state<>'reserved' or r.state in ('closed','published') or e.created_at<now()-interval '1 hour' or p_payload->>'verified_sha256' is distinct from e.sha256 or p_payload->>'scanner_verdict' is distinct from 'clean' or (p_payload->>'verified_bytes')::int is distinct from e.bytes or p_payload->>'verified_mime' is distinct from e.mime then raise exception 'unverified_evidence';end if;
 if not exists(select 1 from storage.objects x where x.bucket_id='cotiz-b3-evidence-private' and x.name=e.object_key and (x.metadata->>'size')::bigint=e.bytes and x.metadata->>'mimetype'=e.mime) then raise exception 'missing_object';end if;
 update evidence_items set state='available',attached_at=now() where id=eid;
 result:=jsonb_build_object('id',eid,'state','available');
 elsif p_action='evidence_read' then
 why:=trim(coalesce(p_payload->>'reason',''));if e.state<>'available' or length(why)<3 then raise exception 'forbidden';end if;
 -- Return private descriptor to the trusted gateway only; signed URLs must be short-lived and never stored in receipts.
 insert into evidence_audit(evidence_id,actor,action,reason,request_id) values(eid,p_actor,p_action,why,p_request) on conflict do nothing;
 return jsonb_build_object('id',eid,'bucket','cotiz-b3-evidence-private','object_key',e.object_key,'mime',e.mime,'sha256',e.sha256);
 elsif p_action='evidence_withdraw' then
 why:=trim(coalesce(p_payload->>'reason',''));if e.owner<>p_actor or e.state<>'available' or r.state in ('closed','published') or length(why)<3 then raise exception 'forbidden';end if;
 update evidence_items set state='withdrawn',withdrawn_at=now(),withdrawal_reason=why where id=eid;
 result:=jsonb_build_object('id',eid,'state','withdrawn');
 else raise exception 'unknown_action';end if;
 end if;
 insert into evidence_audit(evidence_id,actor,action,reason,request_id) values(eid,p_actor,p_action,coalesce(why,'documentary operation'),p_request);
 insert into receipts values(p_actor,p_request,p_action,p_payload,result);return result;
end $$;

create function public.cz_b3_verified_participation(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare g uuid:=(p_payload->>'group_id')::uuid; rid uuid; u uuid; n int; result jsonb; prior_receipt receipts%rowtype;
begin
 perform require_member(g,p_actor,p_session);if p_request is null then raise exception 'invalid';end if;
 perform 1 from public.cz_b1_groups where id=g for update;
 select * into prior_receipt from receipts where actor=p_actor and request_id=p_request;
 if found then if prior_receipt.action<>p_action or prior_receipt.payload<>p_payload then raise exception 'conflict';end if;return prior_receipt.result;end if;
 if p_action='attendance_facts' then
 rid:=(p_payload->>'meeting_id')::uuid;
 if not has_role(g,p_actor,array['secretary','controller','meetings']) or not exists(select 1 from records mm join records pv on pv.parent_id=mm.id and pv.kind='minutes' and pv.state='published' join documents dd on dd.record_id=pv.id and dd.kind='minutes' where mm.id=rid and mm.group_id=g and mm.kind='meeting' and mm.state='held') then raise exception 'unverified_meeting';end if;
 insert into verified_facts(group_id,member_id,dimension,source_id,positive,occurred_at)
 select g,a.member_id,'attendance',a.meeting_id,true,min(d.issued_at) from attendance a join records pv on pv.parent_id=a.meeting_id and pv.kind='minutes' and pv.state='published' join documents d on d.record_id=pv.id
 where a.meeting_id=rid and a.state='present' group by a.member_id,a.meeting_id on conflict do nothing;
 get diagnostics n=row_count;
 elsif p_action='commitment_facts' then
 rid:=(p_payload->>'cycle_id')::uuid;
 if not has_role(g,p_actor,array['secretary','controller','treasurer']) or not exists(select 1 from public.cz_b2_cycles c where c.id=rid and c.group_id=g and c.state='closed') then raise exception 'unverified_cycle';end if;
 -- A positive obligation is derived from confirmed, non-contested, fully settled B2 declarations.
 insert into verified_facts(group_id,member_id,dimension,source_id,positive,occurred_at)
 select g,o.member_id,'commitment',o.id,true,c.closed_at from public.cz_b2_obligations o join public.cz_b2_cycles c on c.id=o.cycle_id
 where o.cycle_id=rid and c.closed_at is not null and (select coalesce(sum(public.cz_b2_net_amount(d.id,d.amount_xaf)),0) from public.cz_b2_declarations d where d.obligation_id=o.id and d.state='confirmed' and d.verified_at is not null)>=o.amount_xaf
 on conflict do nothing;
 get diagnostics n=row_count;
 else raise exception 'unknown_action';end if;
 result:=jsonb_build_object('added',n,'state','recorded');
 insert into receipts values(p_actor,p_request,p_action,p_payload,result);return result;
end $$;
revoke all on function cotiz_b3_private.case_access(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function cotiz_b3_private.case_access(uuid,uuid,uuid) to service_role;
revoke all on function public.cz_b3_evidence(uuid,uuid,text,jsonb,uuid),public.cz_b3_verified_participation(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b3_evidence(uuid,uuid,text,jsonb,uuid),public.cz_b3_verified_participation(uuid,uuid,text,jsonb,uuid) to service_role;
commit;
