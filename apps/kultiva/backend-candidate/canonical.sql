-- Trusted service only: snapshots are computed by the shared server-side reducer, never accepted from clients.
-- Do not deploy the privileged fixture bridge or expose these functions as public RPCs.
begin;
create table agricolte_candidate.canonical_sites(
 site_id uuid primary key,organization_id uuid not null,revision integer not null default 0 check(revision between 0 and 1000),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 foreign key(site_id,organization_id) references agricolte_candidate.sites(id,organization_id)
);
create table agricolte_candidate.canonical_events(
 event_id uuid primary key,site_id uuid not null references agricolte_candidate.canonical_sites(site_id),
 actor uuid not null,revision integer not null,command jsonb not null,receipt jsonb not null,
 unique(site_id,revision)
);
alter table agricolte_candidate.canonical_sites enable row level security;
alter table agricolte_candidate.canonical_events enable row level security;
revoke all on agricolte_candidate.canonical_sites,agricolte_candidate.canonical_events from public,anon,authenticated;
create function agricolte_candidate.canonical_admin(p_site uuid,p_org uuid,p_actor uuid)
returns boolean language sql stable set search_path=pg_catalog as $c$
 select exists(select 1 from agricolte_candidate.site_roles r join agricolte_candidate.memberships m on m.organization_id=r.organization_id and m.user_id=r.user_id
 where r.site_id=p_site and r.organization_id=p_org and r.user_id=p_actor and r.active and m.active and r.role='administrator')
$c$;
-- Scoped field agent may only write these six livestock/aquaculture commands.
create function agricolte_candidate.canonical_write_allowed(p_site uuid,p_org uuid,p_actor uuid,p_kind text)
returns boolean language sql stable set search_path=pg_catalog as $c$
 select exists(select 1 from agricolte_candidate.site_roles r join agricolte_candidate.memberships m on m.organization_id=r.organization_id and m.user_id=r.user_id
 where r.site_id=p_site and r.organization_id=p_org and r.user_id=p_actor and r.active and m.active
 and (r.role='administrator' or r.role='field' and p_kind in ('herd.create','herd.event','pond.create','fish.create','fish.event','fish.close')))
$c$;
create function agricolte_candidate.canonical_for_write(p_site uuid,p_org uuid,p_actor uuid,p_kind text)
returns jsonb language plpgsql set search_path=pg_catalog as $c$
declare v agricolte_candidate.canonical_sites%rowtype;
begin
 if not agricolte_candidate.canonical_write_allowed(p_site,p_org,p_actor,p_kind) then raise exception 'denied' using errcode='42501';end if;
 select * into v from agricolte_candidate.canonical_sites where site_id=p_site and organization_id=p_org;
 if not found then raise exception 'denied' using errcode='42501';end if;
 return jsonb_build_object('siteId',p_site,'organizationId',p_org,'revision',v.revision,'snapshot',v.snapshot);
end $c$;
create function agricolte_candidate.canonical_field_view(p_site uuid,p_org uuid,p_actor uuid)
returns jsonb language plpgsql set search_path=pg_catalog as $c$
declare v agricolte_candidate.canonical_sites%rowtype;
begin
 if not agricolte_candidate.canonical_write_allowed(p_site,p_org,p_actor,'herd.event') then raise exception 'denied' using errcode='42501';end if;
 select * into v from agricolte_candidate.canonical_sites where site_id=p_site and organization_id=p_org;
 if not found then raise exception 'denied' using errcode='42501';end if;
 return jsonb_build_object('siteId',p_site,'organizationId',p_org,'revision',v.revision,'herds',coalesce(v.snapshot->'herds','[]'),'animalEvents',coalesce(v.snapshot->'animalEvents','[]'),'ponds',coalesce(v.snapshot->'ponds','[]'),'fishCycles',coalesce(v.snapshot->'fishCycles','[]'),'fishEvents',coalesce(v.snapshot->'fishEvents','[]'));
end $c$;
create function agricolte_candidate.canonical_receipt(p_site uuid,p_org uuid,p_actor uuid,p_event uuid)
returns jsonb language plpgsql set search_path=pg_catalog as $c$
declare e agricolte_candidate.canonical_events%rowtype;
begin
 select * into e from agricolte_candidate.canonical_events where event_id=p_event and site_id=p_site and actor=p_actor;
 if not found or not agricolte_candidate.canonical_write_allowed(p_site,p_org,p_actor,e.command->>'kind') then raise exception 'denied' using errcode='42501';end if;
 return e.receipt;
end $c$;
create function agricolte_candidate.canonical_read(p_site uuid,p_org uuid,p_actor uuid)
returns jsonb language plpgsql set search_path=pg_catalog as $c$
declare v agricolte_candidate.canonical_sites%rowtype;
begin
 if not agricolte_candidate.canonical_admin(p_site,p_org,p_actor) then raise exception 'denied' using errcode='42501';end if;
 select * into v from agricolte_candidate.canonical_sites where site_id=p_site and organization_id=p_org;
 if not found then raise exception 'site not initialized' using errcode='42501';end if;
 return jsonb_build_object('siteId',p_site,'organizationId',p_org,'revision',v.revision,'snapshot',v.snapshot);
end $c$;
create function agricolte_candidate.canonical_commit(p_site uuid,p_org uuid,p_actor uuid,p_revision integer,p_command jsonb,p_next jsonb)
returns jsonb language plpgsql set search_path=pg_catalog as $c$
declare v agricolte_candidate.canonical_sites%rowtype; e agricolte_candidate.canonical_events%rowtype; eid uuid; r jsonb;
begin
 -- Same lock as site role changes, then snapshot lock. Recheck authorization after acquiring lock.
 perform 1 from agricolte_candidate.sites where id=p_site and organization_id=p_org for update;
 if not found or not agricolte_candidate.canonical_write_allowed(p_site,p_org,p_actor,p_command->>'kind') then raise exception 'denied' using errcode='42501';end if;
 select * into v from agricolte_candidate.canonical_sites where site_id=p_site and organization_id=p_org for update;
 if not found or jsonb_typeof(p_command) is distinct from 'object' or p_command->>'farmId' is distinct from p_site::text or p_revision is null or p_revision<0 then raise exception 'invalid command' using errcode='22023';end if;
 eid=(p_command->>'id')::uuid;
 select * into e from agricolte_candidate.canonical_events where event_id=eid;
 if found then
  if e.site_id<>p_site or e.actor<>p_actor or e.command<>p_command then raise exception 'event collision' using errcode='40001';end if;
  return e.receipt;
 end if;
 if v.revision<>p_revision then raise exception 'revision conflict' using errcode='40001';end if;
 if v.revision>=1000 or jsonb_typeof(p_next) is distinct from 'object' or length(p_next::text)>4000000 or p_next->>'schema' is distinct from '1' or jsonb_typeof(p_next->'farms') is distinct from 'array' or jsonb_array_length(p_next->'farms')<>1 or p_next->'farms'->0->>'id' is distinct from p_site::text or jsonb_typeof(p_next->'outbox') is distinct from 'array' or jsonb_array_length(p_next->'outbox')<>v.revision+1 or p_next->'outbox'->v.revision->'command' is distinct from p_command then raise exception 'invalid trusted projection' using errcode='22023';end if;
 r=jsonb_build_object('eventId',eid,'siteId',p_site,'organizationId',p_org,'revision',v.revision+1,'state','acknowledged','paymentVerified',false,'externalDeliveryVerified',false);
 update agricolte_candidate.canonical_sites set revision=v.revision+1,snapshot=p_next where site_id=p_site;
 insert into agricolte_candidate.canonical_events(event_id,site_id,actor,revision,command,receipt) values(eid,p_site,p_actor,v.revision+1,p_command,r);
 return r;
end $c$;
revoke all on function agricolte_candidate.canonical_admin(uuid,uuid,uuid),agricolte_candidate.canonical_read(uuid,uuid,uuid),agricolte_candidate.canonical_commit(uuid,uuid,uuid,integer,jsonb,jsonb) from public,anon,authenticated;
revoke all on function agricolte_candidate.canonical_write_allowed(uuid,uuid,uuid,text),agricolte_candidate.canonical_for_write(uuid,uuid,uuid,text),agricolte_candidate.canonical_field_view(uuid,uuid,uuid),agricolte_candidate.canonical_receipt(uuid,uuid,uuid,uuid) from public,anon,authenticated;
commit;
