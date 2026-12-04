\set ON_ERROR_STOP on
begin;

insert into auth.users(id) values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002');
insert into public.zp_owner_legal_documents(kind,locale,version,title,content,current_version) values
  ('privacy','fr','p0','Ancienne confidentialité','Texte de recette',false),
  ('privacy','fr','p1','Confidentialité de recette','Texte de recette',true),
  ('terms','fr','t1','Conditions de recette','Texte de recette',true),
  ('privacy','en','p1','Fixture privacy','Fixture text',true);

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.zp_owner_documents(text)',
    'public.zp_owner_onboarding_identity(text)',
    'public.zp_begin_owner_rotation(uuid,uuid,uuid)',
    'public.zp_complete_owner_onboarding(uuid,uuid,uuid,text,jsonb)'
  ] loop
    if has_function_privilege('anon', f, 'EXECUTE')
      or has_function_privilege('authenticated', f, 'EXECUTE')
      or not has_function_privilege('service_role', f, 'EXECUTE') then
      raise exception 'OWNER_ONBOARDING_RPC_ACL';
    end if;
  end loop;
  if has_table_privilege('service_role','public.zp_owner_legal_documents','UPDATE,INSERT,DELETE')
    or has_table_privilege('authenticated','public.zp_owner_legal_acceptances','SELECT') then
    raise exception 'OWNER_ONBOARDING_TABLE_ACL';
  end if;
end;
$$;

set local role service_role;

do $$
declare
  v_request uuid := '20000000-0000-4000-8000-000000000001';
  v_operator uuid := '10000000-0000-4000-8000-000000000001';
  v_auth_user uuid := '10000000-0000-4000-8000-000000000002';
  v_attempt uuid := '30000000-0000-4000-8000-000000000001';
  v_wrong_attempt uuid := '30000000-0000-4000-8000-000000000002';
  v_result jsonb;
  v_member uuid;
  v_login text;
  v_session jsonb;
  v_completed boolean;
  v_replayed boolean;
begin
  v_result := public.zp_stage_owner(v_request,v_operator,v_auth_user,'Organisation de recette','Site de recette');
  v_member := (v_result->>'member_id')::uuid;
  v_login := v_result->>'login_id';

  if public.zp_owner_documents('en') is not null or jsonb_array_length(public.zp_owner_documents('fr')) <> 2 then
    raise exception 'MISSING_OR_WRONG_LOCALE_DOCUMENT';
  end if;
  if public.zp_owner_onboarding_identity(v_login)->>'state' is distinct from 'staged' then
    raise exception 'STAGED_IDENTITY_INVALID';
  end if;

  if public.zp_begin_owner_rotation(v_request,v_operator,v_attempt)
    or not public.zp_begin_owner_rotation(v_request,v_auth_user,v_attempt)
    or public.zp_begin_owner_rotation(v_request,v_auth_user,v_wrong_attempt) then
    raise exception 'ROTATION_LEASE_NOT_EXCLUSIVE';
  end if;
  if public.zp_identity(v_member) is not null then
    raise exception 'BUSINESS_ACCESS_BEFORE_COMPLETION';
  end if;

  begin
    perform public.zp_complete_owner_onboarding(v_request,v_auth_user,v_wrong_attempt,'fr','{"privacy":"p1","terms":"t1"}');
    raise exception 'WRONG_ROTATION_PROOF_ACCEPTED';
  exception when insufficient_privilege then
    null;
  end;
  begin
    perform public.zp_complete_owner_onboarding(v_request,v_auth_user,v_attempt,'fr','{"privacy":"p0","terms":"t1"}');
    raise exception 'STALE_DOCUMENT_ACCEPTED';
  exception when invalid_parameter_value then
    if sqlerrm <> 'ZIPPLE_OWNER_DOCUMENTS_NOT_CONFIRMED' then raise; end if;
  end;
  if (select count(*) from public.zp_owner_legal_acceptances) <> 0 or public.zp_identity(v_member) is not null then
    raise exception 'PARTIAL_ACCEPTANCE_OR_ACTIVATION_AFTER_REFUSAL';
  end if;

  v_completed := public.zp_complete_owner_onboarding(v_request,v_auth_user,v_attempt,'fr','{"privacy":"p1","terms":"t1"}');
  v_replayed := public.zp_complete_owner_onboarding(v_request,v_auth_user,v_attempt,'fr','{"privacy":"p1","terms":"t1"}');
  if not v_completed or not v_replayed
    or (select count(*) from public.zp_owner_legal_acceptances where request_id=v_request) <> 2
    or (select credential_epoch from public.zp_members where id=v_member) <> 1 then
    raise exception 'ATOMIC_ACTIVATION_OR_IDEMPOTENCE_FAILED';
  end if;

  begin
    perform public.zp_issue(v_member,v_auth_user,0,'stale-access-hash',null);
    raise exception 'STALE_CREDENTIAL_EPOCH_ACCEPTED';
  exception when raise_exception then
    if sqlerrm <> 'DENIED' then raise; end if;
  end;
  v_session := public.zp_issue(v_member,v_auth_user,1,'fixture-access-hash',null);
  if v_session->>'role' is distinct from 'promoteur'
    or jsonb_array_length(v_session->'active_sites') is distinct from 1
    or v_session->'active_sites'->0->>'id' is distinct from v_result->>'site_id' then
    raise exception 'NATIVE_LOGIN_SITE_SCOPE_FAILED';
  end if;
end;
$$;

select 'ZIPPLE_OWNER_ONBOARDING_SQL_PASS: service ACL, approved versions, atomic consent, rotation, native login' as evidence;
rollback;
