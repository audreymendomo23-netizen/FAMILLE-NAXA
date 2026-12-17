create schema bootik;
create table bootik.bk_trade_orders(id uuid primary key, app_id uuid not null, buyer_organization_id uuid not null, buyer_activity_id uuid not null, seller_organization_id uuid not null, seller_activity_id uuid not null, status text not null);
create table bootik.bk_trade_fulfillment(order_id uuid primary key, buyer_site uuid not null, seller_site uuid not null);
create table bootik.bk_sessions(token_hash text primary key, device_session_id uuid unique not null, organization_id uuid not null, app_id uuid not null, user_id uuid not null, installation_id uuid not null, platform text not null, expires_at timestamptz not null, refresh_expires_at timestamptz, revoked_at timestamptz);
create table bootik.bk_members(organization_id uuid not null, app_id uuid not null, user_id uuid not null, role text not null, active boolean not null, primary key(organization_id,app_id,user_id));
create table bootik.bk_password_controls(organization_id uuid,app_id uuid,user_id uuid,requires_change boolean);
create table bootik.bk_device_site_bindings(device_session_id uuid not null,location_id uuid not null);
create table bootik.fixture_allowed(organization_id uuid,app_id uuid,user_id uuid,site_id uuid,activity_id uuid);
create function bootik.bk_can_access_activity(uuid,uuid,uuid,uuid,uuid) returns boolean language sql stable as $$
  select exists(select 1 from bootik.fixture_allowed where (organization_id,app_id,user_id,site_id,activity_id)=($1,$2,$3,$4,$5))
$$;
