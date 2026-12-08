begin;
do $test$
begin
 if not has_function_privilege('naxa_grillad_v2_activator','naxa_control_private.gr_v2_take_source(text)','execute')
 or not has_function_privilege('naxa_grillad_v2_activator','naxa_control_private.activation_v2_exchange(text,text,text)','execute')
 or has_function_privilege('naxa_grillad_v2_activator','naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute')
 or has_function_privilege('naxa_grillad_v2_activator','naxa_control_private.gr_v2_prepare_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute')
 or has_function_privilege('naxa_grillad_v2_activator','naxa_control_private.activation_v2_take_source(text,text)','execute')
 or has_function_privilege('naxa_grillad_v2_activator','naxa_control_private.activation_v2_prune_source()','execute')
 or has_table_privilege('naxa_grillad_v2_activator','auth.users','select')
 or has_table_privilege('naxa_grillad_v2_activator','naxa_control_private.activation_v2','select')
 or has_function_privilege('naxa_grillad_v2_issuer','naxa_control_private.gr_v2_take_source(text)','execute') then raise exception 'ACTIVATOR_ACL';end if;
end $test$;
set local role naxa_grillad_v2_activator;
do $test$
begin
 if naxa_control_private.activation_v2_exchange('GR-UNKNOWN',repeat('a',64),repeat('b',64)) then raise exception 'unknown account';end if;
 if not naxa_control_private.gr_v2_take_source(repeat('e',64)) then raise exception 'budget';end if;
 begin
 perform naxa_control_private.gr_v2_issue_scoped(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'GR-UNKNOWN',repeat('a',64));
 raise exception 'unexpected issuer access';
 exception when insufficient_privilege then null;end;
end $test$;
rollback;
