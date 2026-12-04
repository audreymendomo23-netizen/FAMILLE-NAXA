-- Edge-specific durable throttle; no personal identifiers, bounded 4096 buckets.
create table bootik.bk_edge_auth_buckets(
 bucket integer primary key check(bucket between 0 and 4095),
 window_start timestamptz not null,
 attempts integer not null check(attempts between 1 and 11)
);
alter table bootik.bk_edge_auth_buckets enable row level security;
alter table bootik.bk_edge_auth_buckets force row level security;
revoke all on bootik.bk_edge_auth_buckets from public,anon,authenticated,service_role;
create policy bk_edge_auth_runtime on bootik.bk_edge_auth_buckets to bootik_runtime using(true) with check(true);
grant select,insert,update on bootik.bk_edge_auth_buckets to bootik_runtime;
create function bootik.bk_edge_auth_attempt(p_bucket integer) returns boolean
language plpgsql security invoker set search_path=pg_catalog as $$
declare n integer; w timestamptz:=date_trunc('minute',clock_timestamp());
begin
 if p_bucket is null or p_bucket<0 or p_bucket>4095 then return false;end if;
 insert into bootik.bk_edge_auth_buckets(bucket,window_start,attempts) values(p_bucket,w,1)
 on conflict(bucket) do update set window_start=greatest(bootik.bk_edge_auth_buckets.window_start,excluded.window_start),attempts=case when bootik.bk_edge_auth_buckets.window_start<excluded.window_start then 1 else least(11,bootik.bk_edge_auth_buckets.attempts+1) end returning attempts into n;
 return n<=10;
end $$;
revoke all on function bootik.bk_edge_auth_attempt(integer) from public,anon,authenticated,service_role;
grant execute on function bootik.bk_edge_auth_attempt(integer) to bootik_runtime;
