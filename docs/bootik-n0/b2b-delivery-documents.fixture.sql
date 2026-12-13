create schema bootik; create schema auth;
create role anon; create role authenticated; create role service_role; create role bootik_runtime;
create table auth.users(id uuid primary key);
create table bootik.bk_members(organization_id uuid, app_id uuid,user_id uuid,role text,active boolean);
create table bootik.bk_member_functions(organization_id uuid,app_id uuid,user_id uuid,function_code text);
create table bootik.bk_activities(id uuid,organization_id uuid,app_id uuid,status text,universe_code text);
create table bootik.bk_activity_locations(activity_id uuid,organization_id uuid,app_id uuid,location_id uuid);
create function bootik.bk_assert_scope(uuid,uuid,uuid,uuid,boolean) returns void language plpgsql as 'begin null; end';
create function bootik.bk_can_access_activity(uuid,uuid,uuid,uuid,uuid) returns boolean language sql as 'select true';
create function bootik.bk_resource_activity_access(uuid,uuid,uuid,uuid,uuid) returns boolean language sql as 'select true';
create function bootik.bk_permits_operation(uuid,uuid,uuid,text,jsonb) returns boolean language sql as $f$select $4='activities'$f$;
create table bootik.bk_trade_orders(id uuid primary key,app_id uuid,buyer_organization_id uuid,buyer_activity_id uuid,seller_organization_id uuid,seller_activity_id uuid,status text);
create table bootik.bk_trade_fulfillment(order_id uuid primary key,buyer_site uuid,seller_site uuid,item_name text,quantity numeric(20,6),unit_price_fcfa bigint,shipped numeric(20,6),received numeric(20,6),cancelled_quantity numeric(20,6));
create table bootik.bk_trade_returns(order_id uuid,quantity numeric,status text);
create function bootik.bk_has_capability(uuid,uuid,text,text) returns boolean language sql as 'select true';
create function bootik.bk_assert_business_scope(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_operation text) returns text language plpgsql as $$
declare m text;
begin
 select role into m from bootik.bk_members where (organization_id,app_id,user_id)=(p_org,p_app,p_actor) and active;
 if not found or (m<>'promoteur' and (m<>'livreur' or p_operation<>'delivery')) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501'; end if;
 if p_org='00000000-0000-0000-0000-000000000002' then return 'retailer';end if;
 return 'distributor';
end$$;
grant usage on schema bootik to bootik_runtime,anon;
create schema bootik_rpc_private;
grant usage on schema bootik_rpc_private to service_role,bootik_runtime;
