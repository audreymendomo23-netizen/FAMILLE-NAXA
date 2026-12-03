-- COTIZ deployment candidate, NOT applied to the hosted database.
-- Baseline: cotiz_b1_extension 20261129140036, after capacity/history 20261129143320.
-- Replay in the isolated restore lab before any hosted operation. Never run the full baseline again on production.
begin;
do $preflight$
declare cols text[]; begin
 select array_agg(column_name::text order by ordinal_position) into cols
 from information_schema.columns where table_schema='public' and table_name='cz_b1_kyc_documents';
 if cols is distinct from array['id','dossier_id','kind','object_key','created_at']::text[]
 or to_regprocedure('public.cz_b1_document_attach(uuid,uuid,uuid,text,text,uuid)') is null
 or to_regprocedure('public.cz_b1_document_attach(uuid,uuid,uuid,text,text,uuid,text,integer,text,uuid)') is not null
 or to_regprocedure('public.cz_b1_document_read(uuid,uuid,text,uuid,text,uuid)') is not null
 or to_regclass('public.cz_b1_invitation_links') is not null
 or not exists(select 1 from pg_constraint where conrelid='public.cz_b1_kyc_documents'::regclass and conname='cz_b1_kyc_documents_dossier_id_kind_key' and contype='u')
 or not exists(select 1 from pg_trigger where tgrelid='public.cz_b1_memberships'::regclass and tgname='cz_b1_capacity_guard' and tgenabled='O')
 then raise exception 'unexpected COTIZ hosted baseline; stop and inspect'; end if;
end $preflight$;
-- Legacy evidence is retained; null integrity metadata deliberately prevents its use until reviewed.
alter table public.cz_b1_kyc_documents
 add column retired_at timestamptz,
 add column replaces_id uuid references public.cz_b1_kyc_documents(id),
 add column upload_request uuid unique;
create unique index cz_b1_kyc_current_kind on public.cz_b1_kyc_documents(dossier_id,kind) where retired_at is null;
alter table public.cz_b1_kyc_documents drop constraint cz_b1_kyc_documents_dossier_id_kind_key;
alter table public.cz_b1_kyc_documents add column mime text check(mime in ('image/jpeg','image/png','application/pdf')), add column bytes int check(bytes between 1 and 5242880), add column sha256 text check(sha256 ~ '^[0-9a-f]{64}$'), add constraint cz_b1_kyc_integrity_metadata check((mime is null and bytes is null and sha256 is null) or (mime is not null and bytes is not null and sha256 is not null));
-- Preserve the existing capacity and suspended-history patch. Require the old body fragments exactly once.
do $patch$
declare f text; old text; replacement text; begin
 f:=pg_get_functiondef('public.cz_b1_extended(uuid,text,uuid,text,jsonb,uuid)'::regprocedure);
 old:=$old$ return jsonb_build_object('id',k.id,'state',k.state,'details',k.details,'reason',k.decision_reason,'documents',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind)) from public.cz_b1_kyc_documents d where d.dossier_id=k.id),'[]'));$old$;
 replacement:=$new$ return jsonb_build_object('id',k.id,'state',k.state,'details',k.details,'reason',k.decision_reason,'documents',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind)) from public.cz_b1_kyc_documents d where d.dossier_id=k.id and d.retired_at is null),'[]'));$new$;
 if (length(f)-length(replace(f,old,'')))/length(old)<>1 then raise exception 'unexpected KYC list body'; end if;
 f:=replace(f,old,replacement);
 old:=$old$ elsif p_action='kyc_submit' then if k.state not in ('draft','complement') or k.details->>'consent' is distinct from 'true' or (select count(*) from public.cz_b1_kyc_documents where dossier_id=k.id)<>4 or not u.phone_verified then raise exception 'incomplete'; end if;update public.cz_b1_kyc set state='submitted' where id=k.id;$old$;
 replacement:=$new$ elsif p_action='kyc_submit' then if k.state not in ('draft','complement') or k.details->>'consent' is distinct from 'true' or (select count(*) from public.cz_b1_kyc_documents where dossier_id=k.id and retired_at is null and sha256 is not null)<>4 or not u.phone_verified then raise exception 'incomplete'; end if;update public.cz_b1_kyc set state='submitted' where id=k.id;$new$;
 if (length(f)-length(replace(f,old,'')))/length(old)<>1 then raise exception 'unexpected KYC submit body'; end if;
 f:=replace(f,old,replacement);
 execute f;
end $patch$;
-- Retire the obsolete overload (RESTRICT; never CASCADE), avoiding an unverified old upload path.
drop function public.cz_b1_document_attach(uuid,uuid,uuid,text,text,uuid) restrict;
create function public.cz_b1_document_attach(p_actor uuid,p_session uuid,p_dossier uuid,p_kind text,p_key text,p_request uuid,p_mime text,p_bytes int,p_sha text,p_replaces uuid default null) returns void language plpgsql security invoker set search_path=pg_catalog,public as $$
declare k public.cz_b1_kyc%rowtype; previous public.cz_b1_kyc_documents%rowtype; new_id uuid;
begin
 if not public.cz_b1_session_valid(p_actor,p_session) then raise exception 'unauthorized'; end if;
 select * into k from public.cz_b1_kyc where id=p_dossier for update;
 if not found or k.member_id<>p_actor or k.state not in ('draft','complement') or p_key not like p_actor::text||'/'||p_dossier::text||'/%' then raise exception 'forbidden'; end if;
 if p_mime is null or p_bytes is null or p_sha is null then raise exception 'invalid metadata';end if;
 if p_replaces is not null then
  select * into previous from public.cz_b1_kyc_documents where id=p_replaces and dossier_id=k.id and kind=p_kind and retired_at is null for update;
  if not found then raise exception 'conflict';end if;
  update public.cz_b1_kyc_documents set retired_at=now() where id=previous.id;
 elsif exists(select 1 from public.cz_b1_kyc_documents where dossier_id=k.id and kind=p_kind and retired_at is null) then raise exception 'conflict';end if;
 insert into public.cz_b1_kyc_documents(dossier_id,kind,object_key,mime,bytes,sha256,replaces_id,upload_request) values(p_dossier,p_kind,p_key,p_mime,p_bytes,p_sha,p_replaces,p_request) returning id into new_id;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,case when p_replaces is null then 'kyc_document_attach' else 'kyc_document_replace' end,new_id,p_request);
end $$;
revoke all on function public.cz_b1_document_attach(uuid,uuid,uuid,text,text,uuid,text,int,text,uuid) from public,anon,authenticated;
grant execute on function public.cz_b1_document_attach(uuid,uuid,uuid,text,text,uuid,text,int,text,uuid) to service_role;
create function public.cz_b1_document_read(p_actor uuid,p_session uuid,p_aal text,p_document uuid,p_reason text,p_request uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $kyc_read$
declare k public.cz_b1_kyc%rowtype; d public.cz_b1_kyc_documents%rowtype; is_agent boolean;
begin
 if p_request is null or public.cz_b1_session_valid(p_actor,p_session) is not true then raise exception 'unauthorized';end if;
 select * into d from public.cz_b1_kyc_documents where id=p_document;
 if not found or d.retired_at is not null or d.sha256 is null or d.mime is null or d.bytes is null then raise exception 'forbidden';end if;
 select * into k from public.cz_b1_kyc where id=d.dossier_id;
 if not found then raise exception 'forbidden';end if;
 is_agent=p_aal='aal2' and exists(select 1 from public.cz_b1_agents where id=p_actor and role='kyc' and active);
 if k.member_id is distinct from p_actor and (is_agent is not true or k.state='draft' or length(trim(coalesce(p_reason,''))) not between 3 and 250) then raise exception 'forbidden';end if;
 insert into public.cz_b1_audit(actor,action,target,reason,correlation) values(p_actor,'kyc_document_read',d.id,case when k.member_id<>p_actor then trim(p_reason) else null end,p_request);
 return jsonb_build_object('key',d.object_key,'mime',d.mime,'bytes',d.bytes,'sha256',d.sha256);
end $kyc_read$;
revoke all on function public.cz_b1_document_read(uuid,uuid,text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.cz_b1_document_read(uuid,uuid,text,uuid,text,uuid) to service_role;
commit;
