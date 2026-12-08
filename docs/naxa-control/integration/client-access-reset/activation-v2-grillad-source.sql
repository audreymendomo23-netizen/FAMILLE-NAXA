-- Candidate only: private distributed source budget, independent of account existence.
begin;
create table naxa_control_private.activation_v2_source_budget(
 app_code text not null check(app_code in ('grillad','bootik','zipple','naxa-services','loyable','naxa-control','naxa','naxa-security','naxa-hotel','cotiz','kiosko','widemeet','jobly','campus237','naxa360')),
 source_digest text not null check(source_digest ~ '^[a-f0-9]{64}$'),
 window_until timestamptz not null,
 attempts integer not null check(attempts between 1 and 20),
 primary key(app_code,source_digest)
);
alter table naxa_control_private.activation_v2_source_budget enable row level security;
alter table naxa_control_private.activation_v2_source_budget force row level security;
revoke all on naxa_control_private.activation_v2_source_budget from public,anon,authenticated,service_role;
-- One atomic upsert per source and app. No caller-controlled clock or limit.
create function naxa_control_private.activation_v2_take_source(p_app text,p_source text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $budget$
declare t timestamptz:=clock_timestamp(); n int;
begin
 if p_app is null or p_app not in ('grillad','naxa-services') or p_source is null or p_source !~ '^[a-f0-9]{64}$' then return false;end if;
 insert into naxa_control_private.activation_v2_source_budget as b(app_code,source_digest,window_until,attempts)
 values(p_app,p_source,t+interval '10 minutes',1)
 on conflict(app_code,source_digest) do update set
 attempts=case when b.window_until<=t then 1 else b.attempts+1 end,
 window_until=case when b.window_until<=t then t+interval '10 minutes' else b.window_until end
 where b.window_until<=t or b.attempts<20
 returning attempts into n;
 return n is not null;
end $budget$;
-- Restricted maintenance; call only from a trusted scheduled database job after qualification.
create function naxa_control_private.activation_v2_prune_source()
returns bigint language plpgsql security definer set search_path=pg_catalog as $budget$
declare n bigint;
begin
 delete from naxa_control_private.activation_v2_source_budget where window_until<clock_timestamp()-interval '1 day';
 get diagnostics n=row_count;
 return n;
end $budget$;
revoke all on function naxa_control_private.activation_v2_take_source(text,text),naxa_control_private.activation_v2_prune_source() from public,anon,authenticated,service_role;
commit;
