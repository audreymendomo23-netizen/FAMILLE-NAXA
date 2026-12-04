begin;
set local role bootik_runtime;
do $$begin
 for i in 1..10 loop if not bootik.bk_edge_auth_attempt(123) then raise exception 'EARLY_THROTTLE';end if;end loop;
 if bootik.bk_edge_auth_attempt(123) or bootik.bk_edge_auth_attempt(123) or not bootik.bk_edge_auth_attempt(124) or bootik.bk_edge_auth_attempt(-1) then raise exception 'THROTTLE_BOUNDARY';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','bootik.bk_edge_auth_attempt(integer)','EXECUTE') or has_function_privilege('authenticated','bootik.bk_edge_auth_attempt(integer)','EXECUTE') or has_function_privilege('service_role','bootik.bk_edge_auth_attempt(integer)','EXECUTE') or has_function_privilege('bootik_provision_runtime','bootik.bk_edge_auth_attempt(integer)','EXECUTE') then raise exception 'THROTTLE_ACL';end if;
end$$;
rollback;
select 'BOOTIK_EDGE_THROTTLE_PASS' as proof;
