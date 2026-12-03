-- B2 isolated private image staging candidate. No Storage bucket or production migration.
begin;
create table naxa_control_private.kyc_image_staging(
 evidence_id uuid primary key references naxa_control_private.kyc_evidence(id) on delete restrict,
 mime text not null check(mime in ('image/jpeg','image/png')),
 content bytea not null check(octet_length(content) between 16 and 2097152),
 uploaded_by uuid not null references naxa_control_private.operators(user_id),
 created_at timestamptz not null default now()
);
alter table naxa_control_private.kyc_image_staging enable row level security;
revoke all on naxa_control_private.kyc_image_staging from public,anon,authenticated,service_role;
create function naxa_control_private.kyc_image_upload(p_case uuid,p_revision integer,p_doc text,p_mime text,p_base64 text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); c naxa_control_private.kyc_cases%rowtype; pol naxa_control_private.kyc_policies%rowtype; b bytea; h text; e naxa_control_private.kyc_evidence%rowtype; v uuid;
begin
 if r is null or r not in ('administrator','commercial','support') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_revision is null or p_doc is null or p_mime is null or p_mime not in ('image/jpeg','image/png') or p_base64 is null or length(p_base64)>2796204 or p_base64 !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'CONTROL_INVALID_IMAGE' using errcode='22023';end if;
 select * into c from naxa_control_private.kyc_cases where id=p_case for update;
 if not found or c.owner_id<>auth.uid() or not naxa_control_private.kyc_scope(c.app_id,c.region_code,c.territory) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if c.revision<>p_revision or c.status not in ('draft','complement') then raise exception 'CONTROL_STALE_CASE' using errcode='40001';end if;
 select * into pol from naxa_control_private.kyc_policies where id=c.policy_id;
 if pol.approved_at is null or pol.approved_at>now() or pol.retired_at is not null or not (p_doc=any(pol.required_docs)) then raise exception 'CONTROL_POLICY_DENIED' using errcode='42501';end if;
 b:=decode(p_base64,'base64');
 if octet_length(b) not between 16 and 2097152 or (p_mime='image/png' and substring(b from 1 for 8)<>decode('89504e470d0a1a0a','hex')) or (p_mime='image/jpeg' and (substring(b from 1 for 3)<>decode('ffd8ff','hex') or substring(b from octet_length(b)-1 for 2)<>decode('ffd9','hex'))) then raise exception 'CONTROL_INVALID_IMAGE' using errcode='22023';end if;
 h:=encode(sha256(b),'hex');
 select * into e from naxa_control_private.kyc_evidence where case_id=c.id and doc_code=p_doc and revision=c.revision;
 if found then
  if e.sha256=h and exists(select 1 from naxa_control_private.kyc_image_staging i where i.evidence_id=e.id and i.mime=p_mime) then return e.id;end if;
  raise exception 'CONTROL_EVIDENCE_IMMUTABLE' using errcode='40001';
 end if;
 v:=gen_random_uuid();
 insert into naxa_control_private.kyc_evidence(id,case_id,doc_code,revision,object_key,sha256) values(v,c.id,p_doc,c.revision,'staging/'||v::text,h);
 insert into naxa_control_private.kyc_image_staging(evidence_id,mime,content,uploaded_by) values(v,p_mime,b,auth.uid());
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'kyc.image.upload',v,'Private image registered');
 return v;
end $$;
-- Only administration reviewing the current revision can read image bytes.
create function naxa_control_private.kyc_image_read(p_case uuid,p_revision integer,p_doc text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare c naxa_control_private.kyc_cases%rowtype; e naxa_control_private.kyc_evidence%rowtype; i naxa_control_private.kyc_image_staging%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select * into c from naxa_control_private.kyc_cases where id=p_case;
 if not found or c.status<>'review' or c.revision is distinct from p_revision or not naxa_control_private.kyc_scope(c.app_id,c.region_code,c.territory) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select * into e from naxa_control_private.kyc_evidence where case_id=c.id and revision=c.revision and doc_code=p_doc;
 if not found then raise exception 'CONTROL_EVIDENCE_MISSING' using errcode='42501';end if;
 select * into i from naxa_control_private.kyc_image_staging where evidence_id=e.id;
 if not found or encode(sha256(i.content),'hex')<>e.sha256 then raise exception 'CONTROL_EVIDENCE_UNAVAILABLE' using errcode='42501';end if;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'kyc.image.read',e.id,'Review image opened');
 return jsonb_build_object('id',e.id,'mime',i.mime,'base64',replace(encode(i.content,'base64'),chr(10),''),'sha256',e.sha256);
end $$;
create function naxa_control_private.kyc_image_check(p_case uuid,p_revision integer,p_evidence uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare c naxa_control_private.kyc_cases%rowtype; e naxa_control_private.kyc_evidence%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_REASON' using errcode='22023';end if;
 select * into c from naxa_control_private.kyc_cases where id=p_case for update;
 if not found or c.status<>'review' or c.revision is distinct from p_revision or not naxa_control_private.kyc_scope(c.app_id,c.region_code,c.territory) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select * into e from naxa_control_private.kyc_evidence where id=p_evidence and case_id=c.id and revision=c.revision;
 if not found or not exists(select 1 from naxa_control_private.kyc_image_staging i where i.evidence_id=e.id and encode(sha256(i.content),'hex')=e.sha256) or not exists(select 1 from naxa_control_private.action_log l where l.actor=auth.uid() and l.target=e.id and l.action_code='kyc.image.read') then raise exception 'CONTROL_REVIEW_REQUIRED' using errcode='42501';end if;
 if e.checked_at is not null then return true;end if;
 update naxa_control_private.kyc_evidence set checked_at=now(),checked_by=auth.uid() where id=e.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'kyc.image.check',e.id,btrim(p_reason));
 return true;
end $$;
create function public.naxa_control_kyc_image_upload(p_case uuid,p_revision integer,p_doc text,p_mime text,p_base64 text) returns uuid language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.kyc_image_upload(p_case,p_revision,p_doc,p_mime,p_base64)$$;
create function public.naxa_control_kyc_image_read(p_case uuid,p_revision integer,p_doc text) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.kyc_image_read(p_case,p_revision,p_doc)$$;
create function public.naxa_control_kyc_image_check(p_case uuid,p_revision integer,p_evidence uuid,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.kyc_image_check(p_case,p_revision,p_evidence,p_reason)$$;
revoke all on function naxa_control_private.kyc_image_upload(uuid,integer,text,text,text),naxa_control_private.kyc_image_read(uuid,integer,text),naxa_control_private.kyc_image_check(uuid,integer,uuid,text),public.naxa_control_kyc_image_upload(uuid,integer,text,text,text),public.naxa_control_kyc_image_read(uuid,integer,text),public.naxa_control_kyc_image_check(uuid,integer,uuid,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.kyc_image_upload(uuid,integer,text,text,text),naxa_control_private.kyc_image_read(uuid,integer,text),naxa_control_private.kyc_image_check(uuid,integer,uuid,text),public.naxa_control_kyc_image_upload(uuid,integer,text,text,text),public.naxa_control_kyc_image_read(uuid,integer,text),public.naxa_control_kyc_image_check(uuid,integer,uuid,text) to authenticated;
commit;
