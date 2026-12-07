-- Exact five native table definitions from LOYABLE candidate N2 8fb9ae14261200dc5de465b0218c3d6299208bec.
-- Schema namespace adapted; two minimal identity stubs only. Synthetic replay, NOT a native deployment.
begin;
create schema n360_ly_sandbox;
revoke all on schema n360_ly_sandbox from public;
create table n360_ly_sandbox.ly_auth_orgs(id uuid primary key);
create table n360_ly_sandbox.ly_auth_accounts(id uuid primary key);
create table n360_ly_sandbox.ly_bill_subscription(org_id uuid primary key references n360_ly_sandbox.ly_auth_orgs(id),valid_until timestamptz,administratively_suspended boolean not null default false,annual_eligible boolean not null default false,quantity_revision bigint not null default 0,room_count integer not null default 0 check(room_count>=0),cadence text not null default 'monthly' check(cadence in ('monthly','annual')),paid_rooms integer not null default 0 check(paid_rooms>=0));
create table n360_ly_sandbox.ly_bill_intent(id uuid primary key default gen_random_uuid(),org_id uuid not null references n360_ly_sandbox.ly_bill_subscription(org_id),actor uuid not null references n360_ly_sandbox.ly_auth_accounts(id),request_id uuid not null,rooms integer not null check(rooms>0),unit_price integer not null check(unit_price=1000),cadence text not null check(cadence in ('monthly','annual')),amount bigint not null check(amount>0),quantity_revision bigint not null,channel text not null check(channel in ('mtn_momo','orange_money')),created_at timestamptz not null default now(),status text not null default 'pending' check(status in ('pending','confirmed','cancelled','refunded')),unique(org_id,request_id));
create table n360_ly_sandbox.ly_bill_payment(event_id text primary key,intent_id uuid not null unique references n360_ly_sandbox.ly_bill_intent(id),channel text not null,provider_ref text not null,amount bigint not null,confirmed_at timestamptz not null default now(),unique(channel,provider_ref));
create table n360_ly_sandbox.ly_bill_period(intent_id uuid primary key references n360_ly_sandbox.ly_bill_intent(id),org_id uuid not null references n360_ly_sandbox.ly_bill_subscription(org_id),starts_at timestamptz not null,ends_at timestamptz not null,rooms integer not null,amount bigint not null,check(ends_at>starts_at));
create table n360_ly_sandbox.ly_bill_refund_event(event_id text primary key,intent_id uuid not null unique references n360_ly_sandbox.ly_bill_intent(id),provider_ref text not null,recorded_at timestamptz not null default now());
commit;
