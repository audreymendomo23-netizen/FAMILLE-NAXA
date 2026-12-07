-- Candidate only: private, versioned configuration ledger, not a payment ledger.
-- No RPC/API grants: native authorization and projection adapters must be qualified first.
begin;
create table naxa_control_private.collection_receiver_versions (
 id uuid primary key default gen_random_uuid(),
 purpose text not null check(purpose in ('subscription','rent')),
 receiver_id uuid not null,
 provider text not null check(provider in ('orange_money','mtn_momo')),
 version integer not null check(version>0),
 mode text not null check(mode in ('merchant','wallet')),
 beneficiary text not null check(length(btrim(beneficiary)) between 1 and 150),
 phone text not null check(phone ~ '^6[0-9]{8}$'),
 merchant_code text,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 check((mode='merchant' and merchant_code is not null and merchant_code ~ '^[0-9]{6}$') or (mode='wallet' and merchant_code is null)),
 unique(purpose,receiver_id,provider,version),
 unique(id,purpose,receiver_id,provider)
);
create table naxa_control_private.collection_receiver_events (
 id bigint generated always as identity primary key,
 version_id uuid not null references naxa_control_private.collection_receiver_versions(id) on delete restrict,
 action text not null check(action in ('verified','activated','disabled','rejected')),
 actor_id uuid not null,
 evidence_reference text not null check(length(btrim(evidence_reference)) between 1 and 250),
 occurred_at timestamptz not null default now()
);
create table naxa_control_private.collection_receiver_active (
 purpose text not null,
 receiver_id uuid not null,
 provider text not null,
 version_id uuid not null,
 primary key(purpose,receiver_id,provider),
 foreign key(version_id,purpose,receiver_id,provider) references naxa_control_private.collection_receiver_versions(id,purpose,receiver_id,provider) on delete restrict
);
alter table naxa_control_private.collection_receiver_versions enable row level security;
alter table naxa_control_private.collection_receiver_versions force row level security;
alter table naxa_control_private.collection_receiver_events enable row level security;
alter table naxa_control_private.collection_receiver_events force row level security;
alter table naxa_control_private.collection_receiver_active enable row level security;
alter table naxa_control_private.collection_receiver_active force row level security;
revoke all on naxa_control_private.collection_receiver_versions,naxa_control_private.collection_receiver_events,naxa_control_private.collection_receiver_active from public,anon,authenticated,service_role;
revoke all on sequence naxa_control_private.collection_receiver_events_id_seq from public,anon,authenticated,service_role;
create function naxa_control_private.collection_history_immutable() returns trigger language plpgsql set search_path=pg_catalog as $$
begin raise exception 'COLLECTION_HISTORY_IMMUTABLE'; end $$;
revoke all on function naxa_control_private.collection_history_immutable() from public,anon,authenticated,service_role;
create trigger collection_versions_immutable before update or delete on naxa_control_private.collection_receiver_versions for each row execute function naxa_control_private.collection_history_immutable();
create trigger collection_events_immutable before update or delete on naxa_control_private.collection_receiver_events for each row execute function naxa_control_private.collection_history_immutable();
create function naxa_control_private.collection_active_guard() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 perform 1 from naxa_control_private.collection_receiver_versions where id=new.version_id for update;
 if not exists(select 1 from naxa_control_private.collection_receiver_events e where e.version_id=new.version_id and e.action='verified')
 or exists(select 1 from naxa_control_private.collection_receiver_events e where e.version_id=new.version_id and e.action in ('disabled','rejected')) then
 raise exception 'COLLECTION_VERSION_NOT_ELIGIBLE';
 end if;
 return new;
end $$;
revoke all on function naxa_control_private.collection_active_guard() from public,anon,authenticated,service_role;
create trigger collection_active_guard before insert or update on naxa_control_private.collection_receiver_active for each row execute function naxa_control_private.collection_active_guard();
create function naxa_control_private.collection_event_guard() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 perform 1 from naxa_control_private.collection_receiver_versions where id=new.version_id for update;
 if new.action in ('disabled','rejected') and exists(select 1 from naxa_control_private.collection_receiver_active a where a.version_id=new.version_id) then
 raise exception 'COLLECTION_REMOVE_ACTIVE_POINTER_FIRST';
 end if;
 if new.action='activated' and not exists(select 1 from naxa_control_private.collection_receiver_active a where a.version_id=new.version_id) then
 raise exception 'COLLECTION_ACTIVE_POINTER_REQUIRED';
 end if;
 return new;
end $$;
revoke all on function naxa_control_private.collection_event_guard() from public,anon,authenticated,service_role;
create trigger collection_event_guard before insert on naxa_control_private.collection_receiver_events for each row execute function naxa_control_private.collection_event_guard();
commit;
