-- Synthetic data only; test the actual candidate SQL on local PostgreSQL.
begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003');
insert into public.ly_auth_orgs(id,name) values ('20000000-0000-4000-8000-000000000001','Fixture');
insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required) values
 ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','LY-ABCDEF123456','one@example.invalid','20000000-0000-4000-8000-000000000001','Fixture','owner',true),
 ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','LY-ABCDEF123457','two@example.invalid','20000000-0000-4000-8000-000000000001','Fixture','owner',true),
 ('30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003','LY-LEGACY','three@example.invalid','20000000-0000-4000-8000-000000000001','Fixture','owner',false);
do $test$
declare a uuid:='30000000-0000-4000-8000-000000000001';b uuid:='30000000-0000-4000-8000-000000000002';c uuid:='30000000-0000-4000-8000-000000000003';r jsonb;
begin
 if naxa_control_private.ly_v2_allocate(a,'LY-FIXTURE') is distinct from 'LY-FIXTURE' then raise exception 'allocation';end if;
 if naxa_control_private.ly_v2_allocate(b,'LY-FIXTURE') is distinct from 'LY-FIXTURE2' then raise exception 'collision';end if;
 if naxa_control_private.ly_v2_allocate(c,'LY-ACTIVE') is not null then raise exception 'active account altered';end if;
 if naxa_control_private.ly_v2_allocate(a,'LY-DIFFERENT') is distinct from 'LY-FIXTURE' then raise exception 'idempotence';end if;
 if not naxa_control_private.ly_v2_issue(a,'LY-FIXTURE',repeat('a',64)) then raise exception 'issue';end if;
 if naxa_control_private.ly_v2_exchange('LY-FIXTURE',repeat('b',64),repeat('c',64)) then raise exception 'wrong code';end if;
 if not naxa_control_private.ly_v2_exchange('LY-FIXTURE',repeat('a',64),repeat('c',64)) then raise exception 'exchange';end if;
 if naxa_control_private.ly_v2_exchange('LY-FIXTURE',repeat('a',64),repeat('d',64)) then raise exception 'code replay';end if;
 r:=naxa_control_private.ly_v2_reserve(repeat('c',64),'LY-FIXTURE2');
 if r->>'error' is distinct from 'IDENTIFIER_UNAVAILABLE' then raise exception 'duplicate alias';end if;
 r:=naxa_control_private.ly_v2_reserve(repeat('c',64),'LY-LEGACY');
 if r->>'error' is distinct from 'IDENTIFIER_UNAVAILABLE' then raise exception 'legacy collision';end if;
 r:=naxa_control_private.ly_v2_reserve(repeat('c',64),'LY-PERSONAL');
 if r->>'ok' is distinct from 'true' then raise exception 'reserve';end if;
 if naxa_control_private.ly_v2_reserve(repeat('c',64),'LY-OTHER') is not null then raise exception 'ticket replay';end if;
 if not (select password_change_required from public.ly_auth_accounts where id=a) then raise exception 'premature native activation';end if;
 if not naxa_control_private.ly_v2_issue(b,'LY-FIXTURE2',repeat('e',64)) then raise exception 'issue b';end if;
 for i in 1..5 loop
  if naxa_control_private.ly_v2_exchange('LY-FIXTURE2',repeat('f',64),repeat('1',64)) then raise exception 'bad code accepted';end if;
 end loop;
 if naxa_control_private.ly_v2_exchange('LY-FIXTURE2',repeat('e',64),repeat('1',64)) then raise exception 'limit bypass';end if;
 if naxa_control_private.ly_v2_issue(b,'LY-FIXTURE2',repeat('2',64)) then raise exception 'reissue bypass';end if;
 if has_table_privilege('anon','naxa_control_private.ly_v2_enrollment','SELECT') or has_function_privilege('authenticated','naxa_control_private.ly_v2_reserve(text,text)','EXECUTE') or has_function_privilege('service_role','naxa_control_private.ly_v2_issue(uuid,text,text)','EXECUTE') then raise exception 'unexpected ACL';end if;
 begin
  update public.ly_auth_accounts set login_id='LY-PERSONAL' where id=c;
  raise exception 'native writer bypass';
 exception when unique_violation then null;end;
end $test$;
rollback;
select 'LOYABLE_V2_RESERVATION_CANDIDATE_PASS' as result;
