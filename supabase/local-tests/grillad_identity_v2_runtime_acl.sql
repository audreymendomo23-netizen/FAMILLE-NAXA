do $$
declare f text; r text;
begin
 foreach f in array array['grillad_activation_v2_ready()','grillad_activation_v2_issue(uuid,uuid,uuid,text)','grillad_activation_v2_exchange(text,text,text)','grillad_activation_v2_reserve(text,text)','grillad_activation_v2_finish(uuid)','grillad_activation_v2_review(uuid)'] loop
  foreach r in array array['anon','authenticated'] loop
   if has_function_privilege(r,'public.'||f,'execute') then raise exception 'unexpected client grant % %',r,f;end if;
  end loop;
  if not has_function_privilege('service_role','public.'||f,'execute') then raise exception 'missing service grant %',f;end if;
 end loop;
 if has_table_privilege('service_role','naxa_control_private.activation_v2','select') or has_table_privilege('authenticated','naxa_control_private.activation_v2','select') or has_table_privilege('anon','naxa_control_private.activation_v2','select') then raise exception 'unexpected direct store grant';end if;
end $$;
select 'PASS: V2 service-only invoker ACLs' as evidence;
