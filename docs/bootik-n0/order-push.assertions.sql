begin;
set constraints all immediate;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); other_org uuid:=gen_random_uuid();
bs uuid:=gen_random_uuid(); gs uuid:=gen_random_uuid(); ba uuid:=gen_random_uuid(); ga uuid:=gen_random_uuid();
selected_order uuid:=gen_random_uuid(); other_order uuid:=gen_random_uuid();
seller uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
sd uuid:=gen_random_uuid(); od uuid:=gen_random_uuid(); tok text:='synthetic-private-device-token'; claim record;
begin
  if exists(select 1 from unnest(array['bootik_order_push_register(text,text)', 'bootik_order_push_claim()', 'bootik_order_push_finish(uuid,uuid,text,text)']) f
    where has_function_privilege('anon','public.'||f,'EXECUTE') or has_function_privilege('authenticated','public.'||f,'EXECUTE')
    or not has_function_privilege('service_role','public.'||f,'EXECUTE')) then raise exception 'RPC_ACL'; end if;
  if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='bootik'
    and c.relname in ('bk_order_push_pilot','bk_order_push_devices','bk_order_push_outbox') and c.relrowsecurity and c.relforcerowsecurity) <> 3 then raise exception 'RLS_FLAGS'; end if;
  insert into bootik.bk_members values(g,a,seller,'promoteur',true),(other_org,a,outsider,'promoteur',true);
  insert into bootik.bk_sessions values
   (repeat('a',64),sd,g,a,seller,gen_random_uuid(),'android',now()+interval '5 minutes',null,null),
   (repeat('b',64),od,other_org,a,outsider,gen_random_uuid(),'android',now()+interval '5 minutes',null,null);
  insert into bootik.bk_device_site_bindings values(sd,gs),(od,gs);
  insert into bootik.fixture_allowed values(g,a,seller,gs,ga);
  insert into bootik.bk_trade_orders values(selected_order,a,b,ba,g,ga,'draft'),(other_order,a,b,ba,g,ga,'draft');
  insert into bootik.bk_trade_fulfillment values(selected_order,bs,gs),(other_order,bs,gs);
  if public.bootik_order_push_register(repeat('a',64),tok) then raise exception 'REGISTER_BEFORE_PILOT'; end if;
  update bootik.bk_trade_orders set status='waiting_supplier_approval' where id=other_order;
  if exists(select 1 from bootik.bk_order_push_outbox) then raise exception 'QUEUE_BEFORE_PILOT'; end if;
  insert into bootik.bk_order_push_pilot(order_id,site_id,user_id,token_sha256,expires_at) values(selected_order,gs,seller,encode(sha256(convert_to(tok,'UTF8')),'hex'),now()+interval '1 hour');
  if public.bootik_order_push_register(repeat('b',64),tok) then raise exception 'FOREIGN_SESSION_ACCEPTED'; end if;
  if public.bootik_order_push_register(repeat('a',64),tok||'x') then raise exception 'FOREIGN_DEVICE_ACCEPTED'; end if;
  if not public.bootik_order_push_register(repeat('a',64),tok) then raise exception 'EXPECTED_SESSION_REFUSED'; end if;
  update bootik.bk_trade_orders set status='draft' where id=other_order;
  update bootik.bk_trade_orders set status='waiting_supplier_approval' where id in (other_order,selected_order);
  update bootik.bk_trade_orders set status='waiting_supplier_approval' where id=selected_order;
  if (select count(*) from bootik.bk_order_push_outbox)<>1 then raise exception 'QUEUE_CROSS_ORDER_OR_DUPLICATE'; end if;
  select * into claim from public.bootik_order_push_claim();
  if not found or claim.token<>tok then raise exception 'INTENDED_DEVICE_NOT_CLAIMED'; end if;
  if exists(select 1 from public.bootik_order_push_claim()) then raise exception 'LEASE_DUPLICATE'; end if;
  if public.bootik_order_push_finish(claim.id,gen_random_uuid(),'ok',tok) then raise exception 'INVALID_LEASE_ACK'; end if;
  if not public.bootik_order_push_finish(claim.id,claim.lease,'retry',tok) then raise exception 'VALID_LEASE_RETRY_REFUSED'; end if;
  update bootik.bk_order_push_outbox set next_at=now() where id=claim.id;
  update bootik.bk_sessions set revoked_at=now() where device_session_id=sd;
  if exists(select 1 from public.bootik_order_push_claim()) then raise exception 'REVOKED_RECEIVES'; end if;
  update bootik.bk_sessions set revoked_at=null where device_session_id=sd;
  delete from bootik.bk_order_push_pilot;
  if exists(select 1 from public.bootik_order_push_claim()) then raise exception 'REMOVED_PILOT_RECEIVES'; end if;
  raise notice 'BOOTIK_ORDER_PUSH_PILOT_SCOPE_AND_ACL_PASS';
end $$;
rollback;
