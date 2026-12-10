-- Local candidate; public SECURITY INVOKER wrapper only. Private tables remain unexposed.
begin;
create function kiosko_private.workspace_context() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare a uuid:=famille_core.current_app_id(); u uuid:=auth.uid();
begin
 if u is null or a is null or not exists(select 1 from auth.sessions s where s.user_id=u and s.id::text=auth.jwt()->>'session_id')
 or not exists(select 1 from famille_core.applications x where x.id=a and x.code='kiosko' and x.status='active')
 or not exists(select 1 from famille_core.identities i where i.user_id=u and i.status='active')
 or not exists(select 1 from famille_core.client_app_access c where c.user_id=u and c.app_id=a and c.status='granted') then raise exception 'scope_denied' using errcode='42501';end if;
 if auth.jwt()->'app_metadata'->>'must_change_password'='true' then raise exception 'setup_required' using errcode='42501';end if;
 return jsonb_build_object('app_code','kiosko','app_id',a,'actor',u,'billing_orgs',coalesce((select jsonb_agg(jsonb_build_object('org_id',oa.organization_id,'name',o.legal_name) order by o.legal_name) from famille_core.organization_apps oa join famille_core.organizations o on o.id=oa.organization_id where oa.app_id=a and oa.status in ('active','pending','suspended') and o.status in ('active','pending','suspended') and famille_core.can_manage_billing(oa.organization_id,a)),'[]'::jsonb),'sites',coalesce((
 select jsonb_agg(jsonb_build_object('org_id',t.org_id,'site_id',t.site_id,'name',l.name,'read',kiosko_private.authorized(t.org_id,a,t.site_id,false),'write',kiosko_private.authorized(t.org_id,a,t.site_id,true)) order by l.name,t.site_id)
 from kiosko_private.treasury t join famille_core.locations l on l.id=t.site_id and l.organization_id=t.org_id
 where t.app_id=a and (kiosko_private.authorized(t.org_id,a,t.site_id,false) or kiosko_private.authorized(t.org_id,a,t.site_id,true))), '[]'::jsonb));
end;
$body$;
revoke all on function kiosko_private.workspace_context() from public,anon,authenticated;
grant execute on function kiosko_private.workspace_context() to authenticated;
create function public.kiosko_gateway(p_operation text,p_args jsonb,p_actor uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog as $body$
begin
 if auth.uid() is null or auth.jwt()->'app_metadata'->>'must_change_password'='true' then raise exception 'scope_denied' using errcode='42501';end if;
 if p_operation is distinct from 'workspace_context' and auth.uid() is distinct from p_actor then raise exception 'scope_denied' using errcode='42501';end if;
 if p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>16384 then raise exception 'invalid_args' using errcode='22023';end if;
 case p_operation
 when 'advisor_model_request' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] or jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_args' using errcode='22023';end if;
  return kiosko_private.advisor_model_request((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'support_send_message' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_ticket','p_id','p_body','p_filename','p_attachment'] or jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_ticket')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_body')<>'string' or jsonb_typeof(p_args->'p_filename')<>'string' or jsonb_typeof(p_args->'p_attachment')<>'string' then raise exception 'invalid_args' using errcode='22023';end if;
  return kiosko_private.support_send_message((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_ticket')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_body')::text,(p_args->>'p_filename')::text,(p_args->>'p_attachment')::text);
 when 'support_messages_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_ticket'] or jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_ticket')<>'string' then raise exception 'invalid_args' using errcode='22023';end if;
  return kiosko_private.support_messages_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_ticket')::uuid);
 when 'support_attachment' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_ticket','p_id'] or jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_ticket')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' then raise exception 'invalid_args' using errcode='22023';end if;
  return kiosko_private.support_attachment((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_ticket')::uuid,(p_args->>'p_id')::uuid);
 when 'security_camera_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] or jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_args' using errcode='22023';end if;
  return kiosko_private.security_camera_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'advisor_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] or jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_args' using errcode='22023';end if;
  return kiosko_private.advisor_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'support_agent_context' then
  if (select count(*) from jsonb_object_keys(p_args))<>0 then raise exception 'invalid_args' using errcode='22023';end if;
  return kiosko_private.support_agent_context();
 when 'support_agent_queue' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.support_agent_queue((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'support_transition' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_id','p_ticket','p_from','p_to','p_reason'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_ticket')<>'string' or jsonb_typeof(p_args->'p_from')<>'string' or jsonb_typeof(p_args->'p_to')<>'string' or jsonb_typeof(p_args->'p_reason')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.support_transition((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_ticket')::uuid,(p_args->>'p_from')::text,(p_args->>'p_to')::text,(p_args->>'p_reason')::text);
 when 'support_timeline' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_ticket'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_ticket')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.support_timeline((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_ticket')::uuid);
 when 'attach_service_draft_evidence' then
  if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_draft','p_reference'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org') <> 'string' or jsonb_typeof(p_args->'p_app') <> 'string' or jsonb_typeof(p_args->'p_site') <> 'string' or jsonb_typeof(p_args->'p_id') <> 'string' or jsonb_typeof(p_args->'p_draft') <> 'string' or jsonb_typeof(p_args->'p_reference') <> 'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.attach_service_draft_evidence((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_draft')::uuid,(p_args->>'p_reference')::text);
 when 'service_financial_summary' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org') <> 'string' or jsonb_typeof(p_args->'p_app') <> 'string' or jsonb_typeof(p_args->'p_site') <> 'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.service_financial_summary((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'revoke_staff_link' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_id','p_link'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org') <> 'string' or jsonb_typeof(p_args->'p_app') <> 'string' or jsonb_typeof(p_args->'p_site') <> 'string' or jsonb_typeof(p_args->'p_id') <> 'string' or jsonb_typeof(p_args->'p_link') <> 'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.revoke_staff_link((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_link')::uuid);
 when 'revoke_remote_consent' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_id'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org') <> 'string' or jsonb_typeof(p_args->'p_app') <> 'string' or jsonb_typeof(p_args->'p_site') <> 'string' or jsonb_typeof(p_args->'p_id') <> 'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.revoke_remote_consent((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid);
 when 'workspace_context' then
  if p_args<>'{}'::jsonb then raise exception 'invalid_args' using errcode='22023';end if;return kiosko_private.workspace_context();
 when 'close_with_reason' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_event','p_amount','p_version','p_reason'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_event')<>'string' or jsonb_typeof(p_args->'p_amount')<>'number' or jsonb_typeof(p_args->'p_version')<>'number' or jsonb_typeof(p_args->'p_reason')<>'string' or (p_args->>'p_amount')!~'^[0-9]+$' or (p_args->>'p_version')!~'^[0-9]+$' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.close_with_reason((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_event')::uuid,(p_args->>'p_amount')::bigint,(p_args->>'p_version')::bigint,p_args->>'p_reason');
 when 'post_manual' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_event','p_kind','p_network','p_amount','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_event') <> 'string') or (jsonb_typeof(p_args->'p_kind') <> 'string') or (jsonb_typeof(p_args->'p_network') <> 'string' and jsonb_typeof(p_args->'p_network') <> 'null') or (jsonb_typeof(p_args->'p_amount') <> 'number') or (jsonb_typeof(p_args->'p_version') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.post_manual((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_event')::uuid,(p_args->>'p_kind')::text,(p_args->>'p_network')::text,(p_args->>'p_amount')::bigint,(p_args->>'p_version')::bigint);
 when 'read_treasury' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.read_treasury((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'request_float' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_source','p_target','p_id','p_network','p_amount'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_source') <> 'string') or (jsonb_typeof(p_args->'p_target') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_network') <> 'string') or (jsonb_typeof(p_args->'p_amount') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.request_float((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_source')::uuid,(p_args->>'p_target')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_network')::text,(p_args->>'p_amount')::bigint);
 when 'execute_float' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_id','p_source_version','p_target_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_source_version') <> 'number') or (jsonb_typeof(p_args->'p_target_version') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.execute_float((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_source_version')::bigint,(p_args->>'p_target_version')::bigint);
 when 'declare_commission' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_network','p_amount','p_reference'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_network') <> 'string') or (jsonb_typeof(p_args->'p_amount') <> 'number') or (jsonb_typeof(p_args->'p_reference') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.declare_commission((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_network')::text,(p_args->>'p_amount')::bigint,(p_args->>'p_reference')::text);
 when 'create_product' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_sku','p_name','p_price'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_sku') <> 'string') or (jsonb_typeof(p_args->'p_name') <> 'string') or (jsonb_typeof(p_args->'p_price') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.create_product((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_sku')::text,(p_args->>'p_name')::text,(p_args->>'p_price')::bigint);
 when 'create_supplier' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_id','p_name'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_name') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.create_supplier((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_name')::text);
 when 'post_stock' then
  if (select count(*) from jsonb_object_keys(p_args))<>10 or not p_args ?& array['p_org','p_app','p_site','p_event','p_product','p_kind','p_supplier','p_qty','p_unit','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_event') <> 'string') or (jsonb_typeof(p_args->'p_product') <> 'string') or (jsonb_typeof(p_args->'p_kind') <> 'string') or (jsonb_typeof(p_args->'p_supplier') <> 'string' and jsonb_typeof(p_args->'p_supplier') <> 'null') or (jsonb_typeof(p_args->'p_qty') <> 'number') or (jsonb_typeof(p_args->'p_unit') <> 'number') or (jsonb_typeof(p_args->'p_version') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.post_stock((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_event')::uuid,(p_args->>'p_product')::uuid,(p_args->>'p_kind')::text,(p_args->>'p_supplier')::uuid,(p_args->>'p_qty')::bigint,(p_args->>'p_unit')::bigint,(p_args->>'p_version')::bigint);
 when 'commercial_summary' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.commercial_summary((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'create_customer' then
  if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_name','p_limit'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_name') <> 'string') or (jsonb_typeof(p_args->'p_limit') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.create_customer((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_name')::text,(p_args->>'p_limit')::bigint);
 when 'post_credit' then
  if (select count(*) from jsonb_object_keys(p_args))<>9 or not p_args ?& array['p_org','p_app','p_site','p_id','p_customer','p_kind','p_amount','p_reference','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_customer') <> 'string') or (jsonb_typeof(p_args->'p_kind') <> 'string') or (jsonb_typeof(p_args->'p_amount') <> 'number') or (jsonb_typeof(p_args->'p_reference') <> 'string') or (jsonb_typeof(p_args->'p_version') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.post_credit((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_customer')::uuid,(p_args->>'p_kind')::text,(p_args->>'p_amount')::bigint,(p_args->>'p_reference')::text,(p_args->>'p_version')::bigint);
 when 'create_staff_profile' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_id','p_name'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_name') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.create_staff_profile((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_name')::text);
 when 'post_attendance' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_staff','p_kind','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_staff') <> 'string') or (jsonb_typeof(p_args->'p_kind') <> 'string') or (jsonb_typeof(p_args->'p_version') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.post_attendance((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_staff')::uuid,(p_args->>'p_kind')::text,(p_args->>'p_version')::bigint);
 when 'declare_expense' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_amount','p_reference','p_category'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_amount') <> 'number') or (jsonb_typeof(p_args->'p_reference') <> 'string') or (jsonb_typeof(p_args->'p_category') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.declare_expense((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_amount')::bigint,(p_args->>'p_reference')::text,(p_args->>'p_category')::text);
 when 'management_summary' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.management_summary((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'publish_shift' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_id','p_staff','p_start','p_end','p_break'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_staff') <> 'string') or (jsonb_typeof(p_args->'p_start') <> 'string') or (jsonb_typeof(p_args->'p_end') <> 'string') or (jsonb_typeof(p_args->'p_break') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.publish_shift((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_staff')::uuid,(p_args->>'p_start')::timestamptz,(p_args->>'p_end')::timestamptz,(p_args->>'p_break')::integer);
 when 'cancel_shift' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_id','p_reason'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_reason') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.cancel_shift((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_reason')::text);
 when 'prepare_pay' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_id','p_staff','p_kind','p_amount','p_ref'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_staff') <> 'string') or (jsonb_typeof(p_args->'p_kind') <> 'string') or (jsonb_typeof(p_args->'p_amount') <> 'number') or (jsonb_typeof(p_args->'p_ref') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.prepare_pay((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_staff')::uuid,(p_args->>'p_kind')::text,(p_args->>'p_amount')::bigint,(p_args->>'p_ref')::text);
 when 'approve_pay' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_id'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.approve_pay((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid);
 when 'define_loyalty' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_id','p_threshold','p_points','p_expiry','p_terms'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_threshold') <> 'number') or (jsonb_typeof(p_args->'p_points') <> 'number') or (jsonb_typeof(p_args->'p_expiry') <> 'number') or (jsonb_typeof(p_args->'p_terms') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.define_loyalty((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_threshold')::bigint,(p_args->>'p_points')::integer,(p_args->>'p_expiry')::integer,(p_args->>'p_terms')::text);
 when 'record_loyalty_consent' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_customer','p_rule','p_consent'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_customer') <> 'string') or (jsonb_typeof(p_args->'p_rule') <> 'string') or (jsonb_typeof(p_args->'p_consent') <> 'boolean') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.record_loyalty_consent((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_customer')::uuid,(p_args->>'p_rule')::uuid,(p_args->>'p_consent')::boolean);
 when 'commercial_margin' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_from','p_to'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_from') <> 'string') or (jsonb_typeof(p_args->'p_to') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.commercial_margin((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_from')::date,(p_args->>'p_to')::date);
 when 'create_budget' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_month','p_category','p_amount'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_id') <> 'string') or (jsonb_typeof(p_args->'p_month') <> 'string') or (jsonb_typeof(p_args->'p_category') <> 'string') or (jsonb_typeof(p_args->'p_amount') <> 'number') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.create_budget((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_month')::date,(p_args->>'p_category')::text,(p_args->>'p_amount')::bigint);
 when 'budget_report' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_month'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_site') <> 'string') or (jsonb_typeof(p_args->'p_month') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.budget_report((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_month')::date);
 when 'group_summary' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_from','p_to'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') or (jsonb_typeof(p_args->'p_from') <> 'string') or (jsonb_typeof(p_args->'p_to') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.group_summary((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_from')::date,(p_args->>'p_to')::date);
 when 'billing_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>2 or not p_args ?& array['p_org','p_app'] then raise exception 'invalid_args' using errcode='22023';end if;
  if (jsonb_typeof(p_args->'p_org') <> 'string') or (jsonb_typeof(p_args->'p_app') <> 'string') then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.billing_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid);
 when 'workspace_records' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_section','p_limit'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_section')<>'string' or jsonb_typeof(p_args->'p_limit')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.workspace_records((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,p_args->>'p_section',(p_args->>'p_limit')::integer);
 when 'configure_alerts' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_cash','p_om','p_mtn'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_cash')<>'number' or jsonb_typeof(p_args->'p_om')<>'number' or jsonb_typeof(p_args->'p_mtn')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.configure_alerts((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_cash')::bigint,(p_args->>'p_om')::bigint,(p_args->>'p_mtn')::bigint);
 when 'alert_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.alert_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'submit_support' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_subject','p_description','p_consent'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_subject')<>'string' or jsonb_typeof(p_args->'p_description')<>'string' or jsonb_typeof(p_args->'p_consent')<>'boolean' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.submit_support((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_subject')::text,(p_args->>'p_description')::text,(p_args->>'p_consent')::boolean);
 when 'support_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.support_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'billing_catalog' then
  if (select count(*) from jsonb_object_keys(p_args))<>2 or not p_args ?& array['p_org','p_app'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.billing_catalog((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid);
 when 'declare_sale_settlement' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_id','p_sale','p_customer','p_amount','p_reference'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_sale')<>'string' or jsonb_typeof(p_args->'p_customer')<>'string' or jsonb_typeof(p_args->'p_amount')<>'number' or jsonb_typeof(p_args->'p_reference')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.declare_sale_settlement((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_sale')::uuid,(p_args->>'p_customer')::uuid,(p_args->>'p_amount')::bigint,(p_args->>'p_reference')::text);
 when 'review_sale_settlement' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_id'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.review_sale_settlement((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid);
 when 'reward_candidate' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_settlement','p_rule'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_settlement')<>'string' or jsonb_typeof(p_args->'p_rule')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.reward_candidate((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_settlement')::uuid,(p_args->>'p_rule')::uuid);
 when 'referral_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>2 or not p_args ?& array['p_org','p_app'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.referral_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid);
 when 'notice_preference' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_enabled'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_enabled')<>'boolean' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.notice_preference((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_enabled')::boolean);
 when 'notice_center' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.notice_center((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'notice_read' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_id'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.notice_read((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid);
 when 'principal_ledger' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_from','p_to'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_from')<>'string' or jsonb_typeof(p_args->'p_to')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.principal_ledger((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_from')::date,(p_args->>'p_to')::date);
 when 'award_loyalty' then
  if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_settlement','p_rule'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_settlement')<>'string' or jsonb_typeof(p_args->'p_rule')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.award_loyalty((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_settlement')::uuid,(p_args->>'p_rule')::uuid);
 when 'loyalty_award_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.loyalty_award_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'connector_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.connector_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'billing_history' then
  if (select count(*) from jsonb_object_keys(p_args))<>2 or not p_args ?& array['p_org','p_app'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.billing_history((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid);
 when 'compensate_manual' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_original','p_reason','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_original')<>'string' or jsonb_typeof(p_args->'p_reason')<>'string' or jsonb_typeof(p_args->'p_version')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.compensate_manual((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_original')::uuid,(p_args->>'p_reason')::text,(p_args->>'p_version')::bigint);
 when 'order_purchase_line' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_id','p_product','p_supplier','p_qty','p_unit'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_product')<>'string' or jsonb_typeof(p_args->'p_supplier')<>'string' or jsonb_typeof(p_args->'p_qty')<>'number' or jsonb_typeof(p_args->'p_unit')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.order_purchase_line((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_product')::uuid,(p_args->>'p_supplier')::uuid,(p_args->>'p_qty')::bigint,(p_args->>'p_unit')::bigint);
 when 'receive_purchase_line' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_line','p_qty','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_line')<>'string' or jsonb_typeof(p_args->'p_qty')<>'number' or jsonb_typeof(p_args->'p_version')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.receive_purchase_line((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_line')::uuid,(p_args->>'p_qty')::bigint,(p_args->>'p_version')::bigint);
 when 'declare_operation' then
  if (select count(*) from jsonb_object_keys(p_args))<>10 or not p_args ?& array['p_org','p_app','p_site','p_id','p_network','p_kind','p_amount','p_reference','p_observed','p_occurred'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_network')<>'string' or jsonb_typeof(p_args->'p_kind')<>'string' or jsonb_typeof(p_args->'p_amount')<>'number' or jsonb_typeof(p_args->'p_reference')<>'string' or jsonb_typeof(p_args->'p_observed')<>'number' or jsonb_typeof(p_args->'p_occurred')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.declare_operation((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_network')::text,(p_args->>'p_kind')::text,(p_args->>'p_amount')::bigint,(p_args->>'p_reference')::text,(p_args->>'p_observed')::bigint,(p_args->>'p_occurred')::timestamptz);
 when 'review_declaration' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_id','p_decision'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_decision')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.review_declaration((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_decision')::text);
 when 'configure_declarations' then
  if (select count(*) from jsonb_object_keys(p_args))<>8 or not p_args ?& array['p_org','p_app','p_site','p_id','p_mode','p_above','p_om_bps','p_mtn_bps'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_mode')<>'string' or jsonb_typeof(p_args->'p_above')<>'number' or jsonb_typeof(p_args->'p_om_bps')<>'number' or jsonb_typeof(p_args->'p_mtn_bps')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.configure_declarations((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_mode')::text,(p_args->>'p_above')::bigint,(p_args->>'p_om_bps')::integer,(p_args->>'p_mtn_bps')::integer);
 when 'grant_site_delegation' then
  if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_member','p_expires'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_member')<>'string' or jsonb_typeof(p_args->'p_expires')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.grant_site_delegation((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_member')::uuid,(p_args->>'p_expires')::timestamptz);
 when 'revoke_site_delegation' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_id'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.revoke_site_delegation((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid);
 when 'issue_capture_lease' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.issue_capture_lease((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'check_capture_lease' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_lease'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_lease')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.check_capture_lease((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_lease')::uuid);
 when 'use_points' then
  if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_award','p_points'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_award')<>'string' or jsonb_typeof(p_args->'p_points')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.use_points((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_award')::uuid,(p_args->>'p_points')::bigint);
 when 'close_support_ticket' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_id'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.close_support_ticket((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid);
 when 'request_remote_consent' then
  if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_ticket','p_consent'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_ticket')<>'string' or jsonb_typeof(p_args->'p_consent')<>'boolean' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.request_remote_consent((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_ticket')::uuid,(p_args->>'p_consent')::boolean);
 when 'declare_billing_claim' then
  if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_id','p_intent','p_provider','p_reference','p_amount'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_intent')<>'string' or jsonb_typeof(p_args->'p_provider')<>'string' or jsonb_typeof(p_args->'p_reference')<>'string' or jsonb_typeof(p_args->'p_amount')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.declare_billing_claim((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_intent')::uuid,(p_args->>'p_provider')::text,(p_args->>'p_reference')::text,(p_args->>'p_amount')::bigint);
 when 'acknowledge_billing_match' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_id','p_claim'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_claim')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.acknowledge_billing_match((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_claim')::uuid);
 when 'billing_claim_snapshot' then
  if (select count(*) from jsonb_object_keys(p_args))<>2 or not p_args ?& array['p_org','p_app'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.billing_claim_snapshot((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid);
 when 'submit_capture_declaration' then
  if (select count(*) from jsonb_object_keys(p_args))<>11 or not p_args ?& array['p_org','p_app','p_site','p_lease','p_id','p_network','p_kind','p_amount','p_reference','p_observed','p_occurred'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_lease')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_network')<>'string' or jsonb_typeof(p_args->'p_kind')<>'string' or jsonb_typeof(p_args->'p_amount')<>'number' or jsonb_typeof(p_args->'p_reference')<>'string' or jsonb_typeof(p_args->'p_observed')<>'number' or jsonb_typeof(p_args->'p_occurred')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.submit_capture_declaration((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_lease')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_network')::text,(p_args->>'p_kind')::text,(p_args->>'p_amount')::bigint,(p_args->>'p_reference')::text,(p_args->>'p_observed')::bigint,(p_args->>'p_occurred')::timestamptz);
 when 'create_service' then
  if (select count(*) from jsonb_object_keys(p_args))<>9 or not p_args ?& array['p_org','p_app','p_site','p_id','p_provider','p_name','p_recurring','p_lead','p_bps'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_provider')<>'string' or jsonb_typeof(p_args->'p_name')<>'string' or jsonb_typeof(p_args->'p_recurring')<>'boolean' or jsonb_typeof(p_args->'p_lead')<>'number' or jsonb_typeof(p_args->'p_bps')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.create_service((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_provider')::text,(p_args->>'p_name')::text,(p_args->>'p_recurring')::boolean,(p_args->>'p_lead')::integer,(p_args->>'p_bps')::integer);
 when 'link_service_customer' then
  if (select count(*) from jsonb_object_keys(p_args))<>9 or not p_args ?& array['p_org','p_app','p_site','p_id','p_service','p_customer','p_account','p_due','p_reminders'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_service')<>'string' or jsonb_typeof(p_args->'p_customer')<>'string' or jsonb_typeof(p_args->'p_account')<>'string' or jsonb_typeof(p_args->'p_due')<>'string' or jsonb_typeof(p_args->'p_reminders')<>'boolean' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.link_service_customer((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_service')::uuid,(p_args->>'p_customer')::uuid,(p_args->>'p_account')::text,(p_args->>'p_due')::text,(p_args->>'p_reminders')::boolean);
 when 'declare_service_payment' then
  if (select count(*) from jsonb_object_keys(p_args))<>11 or not p_args ?& array['p_org','p_app','p_site','p_id','p_account','p_amount','p_reference','p_channel','p_occurred','p_next_due','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_account')<>'string' or jsonb_typeof(p_args->'p_amount')<>'number' or jsonb_typeof(p_args->'p_reference')<>'string' or jsonb_typeof(p_args->'p_channel')<>'string' or jsonb_typeof(p_args->'p_occurred')<>'string' or jsonb_typeof(p_args->'p_next_due')<>'string' or jsonb_typeof(p_args->'p_version')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.declare_service_payment((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_account')::uuid,(p_args->>'p_amount')::bigint,(p_args->>'p_reference')::text,(p_args->>'p_channel')::text,(p_args->>'p_occurred')::date,(p_args->>'p_next_due')::text,(p_args->>'p_version')::bigint);
 when 'review_service_payment' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_id','p_decision'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_decision')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.review_service_payment((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_decision')::text);
 when 'service_commission' then
  if (select count(*) from jsonb_object_keys(p_args))<>5 or not p_args ?& array['p_org','p_app','p_site','p_id','p_amount'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_amount')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.service_commission((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_amount')::bigint);
 when 'service_reminder_center' then
  if (select count(*) from jsonb_object_keys(p_args))<>3 or not p_args ?& array['p_org','p_app','p_site'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.service_reminder_center((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid);
 when 'mark_service_contacted' then
  if (select count(*) from jsonb_object_keys(p_args))<>4 or not p_args ?& array['p_org','p_app','p_site','p_id'] then raise exception 'invalid_args' using errcode='22023';end if;
  if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
  return kiosko_private.mark_service_contacted((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid);
 when 'set_service_reminders' then
 if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_account','p_enabled'] then raise exception 'invalid_args' using errcode='22023';end if;
 if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_account')<>'string' or jsonb_typeof(p_args->'p_enabled')<>'boolean' then raise exception 'invalid_arg_type' using errcode='22023';end if;
 return kiosko_private.set_service_reminders((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_account')::uuid,(p_args->>'p_enabled')::boolean);
 when 'link_staff_member' then
 if (select count(*) from jsonb_object_keys(p_args))<>6 or not p_args ?& array['p_org','p_app','p_site','p_id','p_staff','p_member'] then raise exception 'invalid_args' using errcode='22023';end if;
 if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_staff')<>'string' or jsonb_typeof(p_args->'p_member')<>'string' then raise exception 'invalid_arg_type' using errcode='22023';end if;
 return kiosko_private.link_staff_member((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_staff')::uuid,(p_args->>'p_member')::uuid);
 when 'post_self_attendance' then
 if (select count(*) from jsonb_object_keys(p_args))<>7 or not p_args ?& array['p_org','p_app','p_site','p_id','p_staff','p_kind','p_version'] then raise exception 'invalid_args' using errcode='22023';end if;
 if jsonb_typeof(p_args->'p_org')<>'string' or jsonb_typeof(p_args->'p_app')<>'string' or jsonb_typeof(p_args->'p_site')<>'string' or jsonb_typeof(p_args->'p_id')<>'string' or jsonb_typeof(p_args->'p_staff')<>'string' or jsonb_typeof(p_args->'p_kind')<>'string' or jsonb_typeof(p_args->'p_version')<>'number' then raise exception 'invalid_arg_type' using errcode='22023';end if;
 return kiosko_private.post_self_attendance((p_args->>'p_org')::uuid,(p_args->>'p_app')::uuid,(p_args->>'p_site')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_staff')::uuid,(p_args->>'p_kind')::text,(p_args->>'p_version')::bigint);
 else raise exception 'unknown_operation' using errcode='22023';
 end case;
end;
$body$;
revoke all on function public.kiosko_gateway(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.kiosko_gateway(text,jsonb,uuid) to authenticated;
commit;
