begin;
do $ly$
declare o uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); due timestamptz:=now()+interval '24 hours'; r jsonb;
begin
 insert into auth.users values(u);
 insert into public.ly_auth_orgs(id,name) values(o,'N3 synthetic');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(a,u,'LY-N3TEST','n3@example.invalid',o,'N3 fixture','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(d,a,gen_random_uuid(),gen_random_uuid(),'n3-test');
 insert into public.ly_bill_subscription(org_id,valid_until,room_count,paid_rooms) values(o,due,1,1);
 perform public.ly_bill_reminder_inbox(a,o);
 r=public.ly_sync_reminder_read(a,o,d,e,due);
 if r->>'state' is distinct from 'acknowledged' then raise exception 'ack';end if;
 if public.ly_sync_reminder_read(a,o,d,e,due) is distinct from r then raise exception 'replay';end if;
 if (public.ly_sync_reminder_read(a,o,d,e,due+interval '1 hour')->>'state') is distinct from 'conflict' then raise exception 'collision';end if;
 if public.ly_sync_reminder_read(a,gen_random_uuid(),d,e,due) is not null or public.ly_sync_reminder_read(a,o,gen_random_uuid(),e,due) is not null then raise exception 'scope';end if;
 if (public.ly_sync_reminder_read(a,o,d,gen_random_uuid(),due+interval '1 hour')->>'state') is distinct from 'rejected' then raise exception 'invalid deadline';end if;
 if (select count(*) from public.ly_sync_receipt where org_id=o)<>2 then raise exception 'duplicate receipt';end if;
 update public.ly_auth_devices set revoked=true where id=d;
 if public.ly_sync_reminder_read(a,o,d,e,due) is not null then raise exception 'revoked replay';end if;
 if has_table_privilege('authenticated','public.ly_sync_receipt','SELECT') or has_function_privilege('authenticated','public.ly_sync_reminder_read(uuid,uuid,uuid,uuid,timestamptz)','EXECUTE') or has_function_privilege('anon','public.ly_sync_reminder_read(uuid,uuid,uuid,uuid,timestamptz)','EXECUTE') then raise exception 'acl';end if;
end
$ly$;
rollback;
select 'LOYABLE_N3_RECEIPTS_PASS' as proof;
