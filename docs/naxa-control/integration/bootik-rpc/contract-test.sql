-- Contract test in disposable PostgreSQL only.
begin;
do $$
begin
 if has_function_privilege('anon','public.naxa_control_bootik_owner_create(uuid,uuid,uuid,jsonb,text,text)','EXECUTE')
 or has_function_privilege('authenticated','public.naxa_control_bootik_owner_create(uuid,uuid,uuid,jsonb,text,text)','EXECUTE')
 or has_schema_privilege('service_role','bootik','USAGE')
 or has_function_privilege('service_role','bootik.bk_family_provision(uuid,uuid,jsonb,text,text)','EXECUTE')
 or has_function_privilege('service_role','bootik_control_private.require_reserved_owner(uuid,uuid,uuid,uuid)','EXECUTE')
 or (select rolcanlogin from pg_roles where rolname='bootik_provision_runtime')
 then raise exception 'BOUNDARY_REGRESSION';end if;
end $$;
set local role service_role;
do $$
declare e uuid:='00000000-0000-4000-8000-000000000001'; a uuid:='00000000-0000-4000-8000-000000000002'; s uuid:='00000000-0000-4000-8000-000000000007';
p jsonb:='{"kind":"organization","identifier":"bk-00000000000040008000000000000001","central_user_id":"00000000-0000-4000-8000-000000000003","organization_id":"00000000-0000-4000-8000-000000000004","site_id":"00000000-0000-4000-8000-000000000005"}';
r jsonb; x text:=repeat('a',32); y text:=repeat('b',128);
begin
 begin perform public.naxa_control_bootik_owner_create(e,a,gen_random_uuid(),p,x,y);raise exception 'SESSION_ACCEPTED';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_bootik_owner_create(e,gen_random_uuid(),s,p,x,y);raise exception 'ACTOR_ACCEPTED';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_bootik_owner_create(e,a,s,jsonb_set(p,'{central_user_id}',to_jsonb(gen_random_uuid()::text)),x,y);raise exception 'FOREIGN_IDENTITY_ACCEPTED';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_bootik_owner_create(e,a,s,jsonb_set(p,'{kind}','"employee"'),x,y);raise exception 'OTHER_OPERATION_ACCEPTED';exception when invalid_parameter_value then null;end;
 r:=public.naxa_control_bootik_owner_create(e,a,s,p,x,y);
 if r->>'state' is distinct from 'provisioned' or r->>'fresh' is distinct from 'true' then raise exception 'PROVISION_FAILED';end if;
 r:=public.naxa_control_bootik_owner_create(e,a,s,p,x,y);
 if r->>'fresh' is distinct from 'false' then raise exception 'REPLAY_FAILED';end if;
end $$;
reset role;
do $$begin
 if (select count(*) from bootik.fixture_events)<>1 then raise exception 'DUPLICATE_OR_UNAUTHORIZED_EVENT';end if;
end $$;
rollback;
select 'BOOTIK_RPC_CONTRACT_FIXTURE_PASS' as proof;
