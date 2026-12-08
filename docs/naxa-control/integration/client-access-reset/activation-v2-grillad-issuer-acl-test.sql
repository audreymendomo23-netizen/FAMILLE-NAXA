begin;
do $acl$
begin
 if not has_function_privilege('naxa_grillad_v2_issuer','naxa_control_private.gr_v2_prepare_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute')
 or not has_function_privilege('naxa_grillad_v2_issuer','naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute') then raise exception 'missing issuance rights';end if;
 if has_function_privilege('naxa_grillad_v2_issuer','naxa_control_private.activation_v2_exchange(text,text,text)','execute')
 or has_function_privilege('naxa_grillad_v2_issuer','naxa_control_private.gr_v2_finish_verified(uuid)','execute')
 or has_table_privilege('naxa_grillad_v2_issuer','naxa_control_private.activation_v2','select')
 or has_table_privilege('naxa_grillad_v2_issuer','auth.users','select')
 or has_function_privilege('service_role','naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute') then raise exception 'excessive issuance rights';end if;
end $acl$;
set local role naxa_grillad_v2_issuer;
do $acl$
begin
 if naxa_control_private.gr_v2_prepare_scoped(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'gr-00000000000000000000','FIXTURE') is not null then raise exception 'unauthorized issuance';end if;
 begin
  perform naxa_control_private.activation_v2_exchange('GR-FIXTURE',repeat('a',64),repeat('b',64));
  raise exception 'unexpected execution';
 exception when insufficient_privilege then null;end;
end $acl$;
rollback;
