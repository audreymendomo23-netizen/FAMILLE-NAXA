-- Real order/stock and cash RPCs on disposable database; no external payment or customer data.
begin;
insert into auth.users(id) values('12000000-0000-0000-0000-000000000001'),('12000000-0000-0000-0000-000000000002');
insert into public.zp_organizations(id,name) values('22000000-0000-0000-0000-000000000001','Settlement fixture');
insert into public.zp_sites(id,org_id,name) values('42000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','Fixture');
insert into public.zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values
('32000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','12000000-0000-0000-0000-000000000001','ZP-COLLAB-OWNER','collab-owner@example.test','promoteur'),
('32000000-0000-0000-0000-000000000002','22000000-0000-0000-0000-000000000001','12000000-0000-0000-0000-000000000002','ZP-COLLAB-STAFF','collab-staff@example.test','staff');
insert into public.zp_site_scopes(member_id,org_id,site_id) select id,org_id,'42000000-0000-0000-0000-000000000001' from public.zp_members where id::text like '32000000-%';
insert into public.zp_sessions(member_id,access_hash,access_until) values
('32000000-0000-0000-0000-000000000001',repeat('a',64),now()+interval '1 hour'),
('32000000-0000-0000-0000-000000000002',repeat('b',64),now()+interval '1 hour');
insert into public.zp_site_modes(site_id,org_id,space) values('42000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','restaurant');
insert into public.zp_subscription_periods(org_id,plan,cadence,starts_at,ends_at,source_ref) values('22000000-0000-0000-0000-000000000001','PREMIUM','monthly',now()-interval '1 day',now()+interval '1 day','settlement-fixture');
insert into public.zp_tables(id,org_id,site_id,label,qr_hash)
select ('52000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'22000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','T'||n,repeat(n::text,64) from generate_series(1,5)n;
insert into public.zp_table_sessions(id,table_id,org_id,site_id) select ('62000000-0000-0000-0000-'||right(id::text,12))::uuid,id,org_id,site_id from public.zp_tables where id::text like '52000000-%';
insert into public.zp_guest_sessions(table_session_id,org_id,site_id,token_hash,expires_at)
select t.id,t.org_id,t.site_id,repeat(md5(n||':'||k),2),now()+interval '1 hour'
from public.zp_table_sessions t cross join generate_series(1,3)k cross join lateral (select right(t.id::text,1)::int n)x where t.id::text like '62000000-%';
insert into public.zp_menu_items(id,org_id,site_id,name,post,price_xaf,available_qty)
select ('82000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'22000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','Item '||n,'kitchen',price,100
from (values(1,5000),(2,3000),(3,7000))v(n,price);
set local role service_role;
do $$
declare owner text:=repeat('a',64);staff text:=repeat('b',64);s uuid:='42000000-0000-0000-0000-000000000001';t1 uuid:='62000000-0000-0000-0000-000000000001';t2 uuid:='62000000-0000-0000-0000-000000000002';t3 uuid:='62000000-0000-0000-0000-000000000003';h1 text:=repeat(md5('1:1'),2);h2 text:=repeat(md5('1:2'),2);h3 text:=repeat(md5('1:3'),2);item uuid:='82000000-0000-0000-0000-000000000001';lines jsonb;v jsonb;c1 uuid;c2 uuid;old uuid;fresh uuid;
begin
 lines:=jsonb_build_array(jsonb_build_object('item_id',item,'qty',1));
 if public.zp_collaboration_guest_admission(h1) is distinct from '{"enabled":false}'::jsonb then raise exception 'LEGACY_NOT_DISABLED';end if;
 begin perform public.zp_collaboration_activate(staff,s,t1);raise exception 'STAFF_UNGRANTED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 perform public.zp_collaboration_activate(owner,s,t1);
 perform public.zp_collaboration_activate(owner,s,t1);
 v:=public.zp_collaboration_guest_admission(h1);c1:=(v->>'challenge')::uuid;
 if v->>'approved'<>'false' or c1 is null then raise exception 'CHALLENGE_MISSING';end if;
 if (public.zp_collaboration_guest_admission(h1)->>'challenge')::uuid is distinct from c1 then raise exception 'CHALLENGE_UNSTABLE';end if;
 c2:=(public.zp_collaboration_guest_admission(h2)->>'challenge')::uuid;
 if c2=c1 then raise exception 'CHALLENGE_REUSED';end if;
 begin perform public.zp_collaboration_select_admitted(h1,'M3');raise exception 'UNAPPROVED_MODE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_create_order(null,h1,s,'table',t1,gen_random_uuid(),lines);raise exception 'UNAPPROVED_ORDER';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_collaboration_approve(owner,s,t2,c1);raise exception 'WRONG_TABLE_APPROVAL';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_collaboration_approve(staff,s,t1,c1);raise exception 'UNGRANTED_APPROVAL';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 perform public.zp_collaboration_approve(owner,s,t1,c1);
 perform public.zp_collaboration_approve(owner,s,t1,c1);
 if public.zp_collaboration_guest_admission(h1)->>'challenge' is not null then raise exception 'CHALLENGE_LEAK';end if;
 begin perform public.zp_create_order(null,h1,s,'table',t1,gen_random_uuid(),lines);raise exception 'MODE_NOT_SELECTED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 v:=public.zp_collaboration_select_admitted(h1,'M3');if v->>'organizer'<>'true' then raise exception 'ORGANIZER_MISSING';end if;
 perform public.zp_create_order(null,h1,s,'table',t1,gen_random_uuid(),lines);
 perform public.zp_collaboration_approve(owner,s,t1,c2);
 v:=public.zp_collaboration_select_admitted(h2,'M1');if v->>'mode'<>'M3' or v->>'can_order'<>'false' then raise exception 'M3_OVERRIDE';end if;
 begin perform public.zp_create_order(null,h2,s,'table',t1,gen_random_uuid(),lines);raise exception 'NON_ORGANIZER_ORDER';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 old:=(public.zp_collaboration_guest_admission(h3)->>'challenge')::uuid;
 update public.zp_collaboration_admission set expires_at=now()-interval '1 second' where challenge=old;
 begin perform public.zp_collaboration_approve(owner,s,t1,old);raise exception 'EXPIRED_APPROVAL';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 fresh:=(public.zp_collaboration_guest_admission(h3)->>'challenge')::uuid;
 if fresh=old then raise exception 'EXPIRED_NOT_ROTATED';end if;
 perform public.zp_create_order(null,repeat(md5('2:1'),2),s,'table',t2,gen_random_uuid(),lines);
 begin perform public.zp_collaboration_activate(owner,s,t2);raise exception 'LATE_ACTIVATION';exception when others then if sqlerrm<>'COLLABORATION_ALREADY_STARTED' then raise;end if;end;
 perform public.zp_collaboration_activate(owner,s,t3);
 update public.zp_table_sessions set closed_at=now() where id=t3;
 begin perform public.zp_collaboration_guest_admission(repeat(md5('3:1'),2));raise exception 'CLOSED_ADMISSION';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 if (select available_qty from public.zp_menu_items where id=item)<>98 then raise exception 'STOCK_REGRESSION';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.zp_collaboration_guest_admission(text)','EXECUTE') or has_table_privilege('authenticated','public.zp_collaboration_admission','SELECT') then raise exception 'DIRECT_ACCESS';end if;
end$$;
rollback;
