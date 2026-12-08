begin;
insert into auth.users(id,email,raw_app_meta_data) values ('10000000-0000-4000-8000-000000000011','ly-30000000-0000-4000-8000-000000000011@example.invalid','{}');
insert into public.ly_auth_orgs(id,name) values ('20000000-0000-4000-8000-000000000011','Fixture');
insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code) values
 ('30000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000011','LY-ABCDEF123499','ly-30000000-0000-4000-8000-000000000011@example.invalid','20000000-0000-4000-8000-000000000011','Fixture','owner');
do $test$
declare a uuid:='30000000-0000-4000-8000-000000000011';u uuid:='10000000-0000-4000-8000-000000000011';s uuid:='40000000-0000-4000-8000-000000000011';op uuid;r jsonb;
begin
 if naxa_control_private.ly_v2_allocate(a,'LY-FIXTURE') is distinct from 'LY-FIXTURE' or not naxa_control_private.ly_v2_issue(a,'LY-FIXTURE',repeat('a',64)) or not naxa_control_private.ly_v2_exchange('LY-FIXTURE',repeat('a',64),repeat('b',64)) then raise exception 'setup';end if;
 r:=naxa_control_private.ly_v2_reserve(repeat('b',64),'LY-PERSONAL');op:=(r->>'operation')::uuid;
 if op is null then raise exception 'reserve';end if;
 if naxa_control_private.ly_v2_rotation_context(op,a)->>'auth_user_id' is distinct from u::text then raise exception 'context';end if;
 if naxa_control_private.ly_v2_rotation_context(op,u) is not null then raise exception 'wrong account';end if;
 if naxa_control_private.ly_v2_resolve('LY-FIXTURE') is not null then raise exception 'pending resolution';end if;
 begin
  update public.ly_auth_accounts set password_change_required=false where id=a;
  raise exception 'legacy release accepted';
 exception when insufficient_privilege then null;end;
 begin
  insert into public.ly_auth_devices(id,account_id,revoked,remember_device) values(s,a,false,true);
  raise exception 'native device accepted prematurely';
 exception when insufficient_privilege then null;end;
 if naxa_control_private.ly_v2_finish(op) then raise exception 'missing native proof';end if;
 update auth.users set raw_app_meta_data=jsonb_build_object('loyable_v2_operation',op::text) where id=u;
 insert into auth.sessions(id,user_id) values(s,u);
 if naxa_control_private.ly_v2_finish(op) then raise exception 'session still active';end if;
 delete from auth.sessions where id=s;
 if not naxa_control_private.ly_v2_finish(op) then raise exception 'verified finish';end if;
 if naxa_control_private.ly_v2_resolve('LY-PERSONAL') is distinct from a or naxa_control_private.ly_v2_resolve('LY-FIXTURE') is not null or (select password_change_required from public.ly_auth_accounts where id=a) then raise exception 'native resolution';end if;
 if (select login_id from public.ly_auth_accounts where id=a) is distinct from 'LY-ABCDEF123499' then raise exception 'legacy identifier changed';end if;
 if naxa_control_private.ly_v2_finish(op) then raise exception 'finish replay';end if;
 if has_function_privilege('anon','naxa_control_private.ly_v2_finish(uuid)','EXECUTE') or has_function_privilege('service_role','naxa_control_private.ly_v2_rotation_context(uuid,uuid)','EXECUTE') then raise exception 'ACL';end if;
end $test$;
rollback;
select 'LOYABLE_V2_NATIVE_COMPLETION_SQL_CANDIDATE_PASS' as result;
