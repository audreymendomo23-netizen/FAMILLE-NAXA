begin;
-- ZIPPLE supplier-return event pattern, adapted to customer returns from BOOTIK paid cash sales.
-- Mixed/credit returns are blocked pending a dedicated reversal/settlement contract.
create table bootik.bk_customer_returns(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,actor uuid not null,
 checkout_id uuid not null references bootik.bk_cash_checkouts(id),sale_id uuid not null references bootik.bk_sales(id),balance_id uuid not null references bootik.bk_inventory_balances(id),
 quantity numeric(20,6) not null check(quantity>0),amount_fcfa bigint not null check(amount_fcfa>=0),disposition text not null check(disposition in ('sellable','blocked')),
 reason text not null check(length(reason) between 3 and 500),created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id)
);
create index bk_return_sale on bootik.bk_customer_returns(sale_id);
create table bootik.bk_return_refunds(
 id uuid primary key,return_id uuid not null references bootik.bk_customer_returns(id),movement_id uuid not null unique references bootik.bk_cash_movements(id),
 actor uuid not null,amount_fcfa bigint not null check(amount_fcfa>0),created_at timestamptz not null default clock_timestamp()
);
do $$ declare t text;begin foreach t in array array['bk_customer_returns','bk_return_refunds'] loop
 execute format('alter table bootik.%I enable row level security',t);execute format('alter table bootik.%I force row level security',t);execute format('revoke all on bootik.%I from public,anon,authenticated',t);
 execute format('create policy bk_return_runtime on bootik.%I to bootik_runtime using(true) with check(true)',t);execute format('grant select,insert on bootik.%I to bootik_runtime',t);
end loop;end $$;
grant update(quantity_damaged) on bootik.bk_inventory_balances to bootik_runtime;

create function bootik.bk_return_action(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare k text;chk uuid;sl uuid;rid uuid;mid uuid;q numeric;amt numeric;why text;disp text;prior bootik.bk_customer_returns%rowtype;prior_refund bootik.bk_return_refunds%rowtype;
 sold bootik.bk_sales%rowtype;bal bootik.bk_inventory_balances%rowtype;ret bootik.bk_customer_returns%rowtype;mov bootik.bk_cash_movements%rowtype;
 returned numeric;paid numeric;unit_code text;newcost numeric;newqty numeric;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity,true);
 if not exists(select 1 from bootik.bk_members where organization_id=p_org and app_id=p_app and user_id=p_actor and role='promoteur') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 k:=p_data->>'kind';if p_id is null or k is null or k not in ('receive','refund') then raise exception 'BOOTIK_RETURN_INVALID';end if;
 if k='receive' then
  chk:=(p_data->>'checkout_id')::uuid;sl:=(p_data->>'sale_id')::uuid;q:=(p_data->>'quantity')::numeric;disp:=p_data->>'disposition';why:=btrim(coalesce(p_data->>'reason',''));
  if chk is null or sl is null or q is null or q<=0 or q>1000000000 or q<>round(q,6) or disp is null or disp not in ('sellable','blocked') or length(why) not between 3 and 500 then raise exception 'BOOTIK_RETURN_INVALID';end if;
  -- Only a line actually allocated to the exact original cash checkout can be returned.
  select x.* into sold from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id
  cross join lateral jsonb_array_elements_text(c.sale_groups) gid join bootik.bk_item_sale_groups g on g.id=gid::uuid
  cross join lateral jsonb_array_elements(g.allocations) al join bootik.bk_sales x on x.id=(al->>'sale_id')::uuid
  where c.id=chk and c.noncash_fcfa=0 and c.credit_fcfa=0 and c.cash_fcfa=c.total_fcfa and (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site) and (x.organization_id,x.app_id,x.activity_id,x.location_id)=(p_org,p_app,p_activity,p_site) and x.id=sl
  and bootik.bk_resource_allowed(p_org,p_app,p_actor,p_site,'register',r.id);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  -- Serialize returns with loyalty award/redemption calculations.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':loyalty:'||p_site::text||p_activity::text,0));
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':return-sale:'||sl::text,0));
  select * into prior from bootik.bk_customer_returns where id=p_id and organization_id=p_org and app_id=p_app;
  if found then
   if (prior.activity_id,prior.location_id,prior.actor,prior.checkout_id,prior.sale_id,prior.quantity,prior.disposition,prior.reason) is distinct from (p_activity,p_site,p_actor,chk,sl,q,disp,why) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return prior.id;
  end if;
  select coalesce(sum(quantity),0) into returned from bootik.bk_customer_returns where sale_id=sl;
  if returned+q>sold.quantity then raise exception 'BOOTIK_RETURN_QUANTITY';end if;
  amt:=q*sold.unit_price_fcfa;
  if amt<>round(amt) or amt>9007199254740991 then raise exception 'BOOTIK_FRACTIONAL_XAF';end if;
  select * into bal from bootik.bk_inventory_balances where id=sold.balance_id and (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site) for update;
  if not found or not bootik.bk_resource_catalog(p_org,p_app,p_actor,p_site,p_activity,bal.storage_location_id) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select base_unit_code into unit_code from bootik.bk_catalog_items where id=bal.item_id and organization_id=p_org and app_id=p_app and activity_id=p_activity and (status='active' or disp='blocked');
  if not found then raise exception 'BOOTIK_ITEM_UNAVAILABLE';end if;
  if lower(unit_code) in ('unit','unite','unité','piece','pièce','bouteille','carton','pack','sac','casier','palette') and q<>trunc(q) then raise exception 'BOOTIK_RETURN_INVALID';end if;
  if disp='sellable' and bal.lot_id is not null and not exists(select 1 from bootik.bk_product_lots where id=bal.lot_id and quality_state='available' and (expires_at is null or expires_at>=(now() at time zone 'Africa/Douala')::date)) then raise exception 'BOOTIK_LOT_UNAVAILABLE';end if;
  newqty:=bal.quantity_on_hand+q;
  newcost:=case when sold.unit_cost_snapshot_fcfa is null or (bal.quantity_on_hand>0 and bal.unit_cost_fcfa is null) then null else round((bal.quantity_on_hand*coalesce(bal.unit_cost_fcfa,0)+q*sold.unit_cost_snapshot_fcfa)/newqty,6) end;
  insert into bootik.bk_customer_returns(id,organization_id,app_id,activity_id,location_id,actor,checkout_id,sale_id,balance_id,quantity,amount_fcfa,disposition,reason)
  values(p_id,p_org,p_app,p_activity,p_site,p_actor,chk,sl,bal.id,q,amt::bigint,disp,why);
  update bootik.bk_inventory_balances set quantity_on_hand=newqty,quantity_damaged=quantity_damaged+case when disp='blocked' then q else 0 end,unit_cost_fcfa=newcost,updated_at=clock_timestamp() where id=bal.id;
  insert into bootik.bk_inventory_movements(app_id,organization_id,activity_id,location_id,item_id,lot_id,movement_code,quantity_delta,unit_code,source_reference,idempotency_key,actor_user_id,reason)
  values(p_app,p_org,p_activity,p_site,bal.item_id,bal.lot_id,'sale_return',q,unit_code,p_id::text,'return:'||p_id::text,p_actor,why);
  return p_id;
 else
  rid:=(p_data->>'return_id')::uuid;mid:=(p_data->>'movement_id')::uuid;
  select * into ret from bootik.bk_customer_returns where id=rid and (organization_id,app_id,activity_id,location_id)=(p_org,p_app,p_activity,p_site);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select m.* into mov from bootik.bk_cash_movements m join bootik.bk_cash_sessions cs on cs.id=m.session_id join bootik.bk_registers r on r.id=cs.register_id
  where m.id=mid and (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site)
  and m.kind='out' and m.created_at>=ret.created_at and m.reason='Remboursement BK-AV-'||upper(ret.id::text) and bootik.bk_resource_allowed(p_org,p_app,p_actor,p_site,'register',r.id);
  if not found then raise exception 'BOOTIK_REFUND_MOVEMENT_INVALID';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||':return-refund:'||rid::text,0));
  select * into prior_refund from bootik.bk_return_refunds where id=p_id and return_id=rid;
  if found then
   if (prior_refund.actor,prior_refund.movement_id) is distinct from (p_actor,mid) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return prior_refund.id;
  end if;
  select coalesce(sum(amount_fcfa),0) into paid from bootik.bk_return_refunds where return_id=rid;
  if paid+mov.amount_fcfa>ret.amount_fcfa then raise exception 'BOOTIK_REFUND_OVERPAYMENT';end if;
  insert into bootik.bk_return_refunds(id,return_id,movement_id,actor,amount_fcfa) values(p_id,rid,mid,p_actor,mov.amount_fcfa);return p_id;
 end if;
end $$;
create function bootik.bk_return_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare answer jsonb;
begin
 perform bootik.bk_finance_scope(p_org,p_app,p_actor,p_site,p_activity);
 with source as (
 select c.id as checkout_id,c.receipt_snapshot->>'number' as receipt_number,x.id as sale_id,i.display_name,x.quantity as sold_quantity,x.unit_price_fcfa,
 coalesce(rt.qty,0) as returned_quantity,x.quantity-coalesce(rt.qty,0) as remaining_quantity
 from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id
 cross join lateral jsonb_array_elements_text(c.sale_groups) gid join bootik.bk_item_sale_groups g on g.id=gid::uuid
 cross join lateral jsonb_array_elements(g.allocations) al join bootik.bk_sales x on x.id=(al->>'sale_id')::uuid join bootik.bk_catalog_items i on i.id=g.item_id
 left join lateral(select sum(quantity) as qty from bootik.bk_customer_returns where sale_id=x.id) rt on true
 where (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site) and (x.organization_id,x.app_id,x.activity_id,x.location_id)=(p_org,p_app,p_activity,p_site)
 and c.noncash_fcfa=0 and c.credit_fcfa=0 and c.cash_fcfa=c.total_fcfa and x.quantity>coalesce(rt.qty,0) and bootik.bk_resource_allowed(p_org,p_app,p_actor,p_site,'register',r.id)
 order by c.created_at desc,x.id limit 200
 ), returns as (
 select t.id,'BK-AV-'||upper(t.id::text) as number,t.quantity::text as quantity,t.amount_fcfa::text as amount_fcfa,t.disposition,t.reason,t.created_at,
 coalesce(paid.amount,0)::text as refunded_fcfa,(t.amount_fcfa-coalesce(paid.amount,0))::text as due_fcfa
 from bootik.bk_customer_returns t left join lateral(select sum(amount_fcfa) as amount from bootik.bk_return_refunds where return_id=t.id) paid on true
 where (t.organization_id,t.app_id,t.activity_id,t.location_id)=(p_org,p_app,p_activity,p_site) order by t.created_at desc,t.id limit 200
 ), movements as (
 select m.id,m.amount_fcfa::text as amount_fcfa,m.reason,m.created_at from bootik.bk_cash_movements m join bootik.bk_cash_sessions cs on cs.id=m.session_id join bootik.bk_registers r on r.id=cs.register_id
 where (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site) and m.kind='out' and m.reason like 'Remboursement BK-AV-%' and not exists(select 1 from bootik.bk_return_refunds where movement_id=m.id) and bootik.bk_resource_allowed(p_org,p_app,p_actor,p_site,'register',r.id)
 order by m.created_at desc,m.id limit 100
 )
 select jsonb_build_object('lines',coalesce((select jsonb_agg(to_jsonb(source) order by receipt_number,sale_id) from source),'[]'::jsonb),'items',coalesce((select jsonb_agg(to_jsonb(returns) order by created_at desc,id) from returns),'[]'::jsonb),'movements',coalesce((select jsonb_agg(to_jsonb(movements) order by created_at desc,id) from movements),'[]'::jsonb)) into answer;
 return answer;
end $$;
revoke all on function bootik.bk_return_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_return_state(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function bootik.bk_return_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_return_state(uuid,uuid,uuid,uuid,uuid) to bootik_runtime;
commit;
