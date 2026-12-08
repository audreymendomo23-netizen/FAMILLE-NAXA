-- Disposable DB, synthetic table sessions, no real orders/payments.
begin;
insert into public.zp_organizations(id,name) values('21000000-0000-0000-0000-000000000001','Fixture A'),('21000000-0000-0000-0000-000000000002','Fixture B');
insert into public.zp_sites(id,org_id,name) values('41000000-0000-0000-0000-000000000001','21000000-0000-0000-0000-000000000001','A'),('41000000-0000-0000-0000-000000000002','21000000-0000-0000-0000-000000000002','B');
insert into public.zp_site_modes(site_id,org_id,space) select id,org_id,case when name='A' then 'restaurant' else 'snack_bar' end from public.zp_sites where id::text like '41000000-%';
insert into public.zp_subscription_periods(org_id,plan,cadence,starts_at,ends_at,source_ref) select id,'PREMIUM','monthly',now()-interval '1 day',now()+interval '1 day','collab-'||id from public.zp_organizations where id::text like '21000000-%';
insert into public.zp_tables(id,org_id,site_id,label,qr_hash,kind)
select ('51000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,
case when n=2 then '21000000-0000-0000-0000-000000000002' else '21000000-0000-0000-0000-000000000001' end::uuid,
case when n=2 then '41000000-0000-0000-0000-000000000002' else '41000000-0000-0000-0000-000000000001' end::uuid,
'T'||n,repeat(n::text,64),case when n=4 then 'pickup' else 'table' end from generate_series(1,5)n;
insert into public.zp_table_sessions(id,table_id,org_id,site_id) select ('61000000-0000-0000-0000-'||right(id::text,12))::uuid,id,org_id,site_id from public.zp_tables where id::text like '51000000-%';
insert into public.zp_guest_sessions(id,table_session_id,org_id,site_id,token_hash,expires_at)
select ('71000000-0000-0000-0000-'||lpad((n*2+k)::text,12,'0'))::uuid,t.id,t.org_id,t.site_id,
md5((n*2+k)::text)||md5((n*2+k)::text),now()+interval '1 hour'
from public.zp_table_sessions t cross join generate_series(0,1)k cross join lateral (select right(t.id::text,1)::int n)x
where t.id::text like '61000000-%';
set local role service_role;
do $$
declare t1 uuid:='61000000-0000-0000-0000-000000000001';t2 uuid:='61000000-0000-0000-0000-000000000002';t3 uuid:='61000000-0000-0000-0000-000000000003';t5 uuid:='61000000-0000-0000-0000-000000000005';
 a uuid:='21000000-0000-0000-0000-000000000001';sa uuid:='41000000-0000-0000-0000-000000000001';v jsonb;
begin
 if public.zp_collaboration_choice(repeat(md5('2'),2))->>'mode' is not null then raise exception 'LEGACY_CHANGED';end if;
 v:=public.zp_collaboration_choice(repeat(md5('2'),2),'M3');if v->>'mode'<>'M3' or v->>'organizer'<>'true' then raise exception 'M3_FAILED';end if;
 v:=public.zp_collaboration_choice(repeat(md5('3'),2),'M1');if v->>'mode'<>'M3' or v->>'can_order'<>'false' or v->>'organizer'<>'false' then raise exception 'MODE_OVERRIDDEN';end if;
 if v ? 'organizer_guest_id' then raise exception 'IDENTITY_LEAK';end if;
 v:=public.zp_collaboration_choice(repeat(md5('4'),2),'M2');if v->>'mode'<>'M2' or v->>'can_order'<>'true' then raise exception 'M2_FAILED';end if;
 v:=public.zp_collaboration_choice(repeat(md5('6'),2),'M1');if v->>'mode'<>'M1' or v->>'can_order'<>'true' then raise exception 'M1_FAILED';end if;
 -- Direct synthetic row inserts test the guard only, not stock or payment behavior.
 insert into public.zp_orders(org_id,site_id,guest_id,table_session_id,request_id,request_body,channel) values(a,sa,'71000000-0000-0000-0000-000000000002',t1,gen_random_uuid(),'{}','table');
 begin
 insert into public.zp_orders(org_id,site_id,guest_id,table_session_id,request_id,request_body,channel) values(a,sa,'71000000-0000-0000-0000-000000000003',t1,gen_random_uuid(),'{}','table');raise exception 'NON_ORGANIZER_ALLOWED';
 exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 insert into public.zp_orders(org_id,site_id,guest_id,table_session_id,request_id,request_body,channel) values(a,sa,'71000000-0000-0000-0000-000000000010',t5,gen_random_uuid(),'{}','table');
 begin perform public.zp_collaboration_choice(repeat(md5('10'),2),'M1');raise exception 'LEGACY_MODE_CHANGED';exception when others then if sqlerrm<>'COLLABORATION_ALREADY_STARTED' then raise;end if;end;
 begin perform public.zp_collaboration_choice(repeat(md5('8'),2),'M3');raise exception 'PICKUP_ALLOWED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 update public.zp_guest_sessions set expires_at=now()-interval '1 minute' where token_hash=repeat(md5('3'),2);
 begin perform public.zp_collaboration_choice(repeat(md5('3'),2));raise exception 'EXPIRED_ALLOWED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 update public.zp_table_sessions set closed_at=now() where id=t2;
 begin perform public.zp_collaboration_choice(repeat(md5('4'),2));raise exception 'CLOSED_ALLOWED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.zp_collaboration_choice(text,text)','EXECUTE') or has_table_privilege('authenticated','public.zp_table_collaboration','SELECT') then raise exception 'DIRECT_ACCESS';end if;
end$$;
rollback;
