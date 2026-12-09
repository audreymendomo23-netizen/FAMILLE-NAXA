-- Isolated operational observations journal; no inventory/delivery mutation.
begin;
create table agricolte_candidate.site_activity(
 id uuid primary key,site_id uuid not null,organization_id uuid not null,
 domain text not null check(domain in ('field','logistics')),
 date date not null,reference text not null check(length(reference) between 1 and 120),
 note text not null check(length(note) between 1 and 500),
 status text not null default 'declared' check(status in ('declared','reviewed')),
 version integer not null default 1,
 unique(id,site_id,organization_id),foreign key(site_id,organization_id) references agricolte_candidate.sites(id,organization_id)
);
create unique index site_activity_reference on agricolte_candidate.site_activity(site_id,domain,lower(reference));
create table agricolte_candidate.site_activity_events(
 id uuid primary key,site_id uuid not null,organization_id uuid not null,actor uuid not null,activity_id uuid not null,
 sequence bigint generated always as identity,domain text not null check(domain in ('field','logistics')),
 command jsonb not null,result jsonb not null,unique(site_id,sequence),
 foreign key(activity_id,site_id,organization_id) references agricolte_candidate.site_activity(id,site_id,organization_id)
);
alter table agricolte_candidate.site_activity enable row level security;
alter table agricolte_candidate.site_activity_events enable row level security;
revoke all on agricolte_candidate.site_activity,agricolte_candidate.site_activity_events from public,anon,authenticated;
grant select on agricolte_candidate.site_activity,agricolte_candidate.site_activity_events to authenticated;
create policy activity_read on agricolte_candidate.site_activity for select to authenticated using(agricolte_candidate.has_site_role(site_id,array['administrator','viewer',domain]));
create policy activity_event_read on agricolte_candidate.site_activity_events for select to authenticated using(agricolte_candidate.has_site_role(site_id,array['administrator','viewer',domain]));
create function agricolte_candidate.apply_site_activity(p_site uuid,p_event uuid,p_activity uuid,p_domain text,p_expected integer,p_command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $a$
declare st agricolte_candidate.sites%rowtype; a agricolte_candidate.site_activity%rowtype; prior agricolte_candidate.site_activity_events%rowtype; cmd jsonb; seq bigint; receipt jsonb;
begin
 select * into st from agricolte_candidate.sites where id=p_site for update;
 if not found or p_domain is null or p_domain not in ('field','logistics') or not agricolte_candidate.has_site_role(p_site,array['administrator',p_domain]) then raise exception 'denied' using errcode='42501';end if;
 if p_event is null or p_activity is null or p_expected is null or p_expected<0 or jsonb_typeof(p_command) is distinct from 'object' or length(p_command::text)>2048 then raise exception 'invalid command' using errcode='22023';end if;
 cmd=jsonb_build_object('expectedVersion',p_expected,'payload',p_command);
 select * into prior from agricolte_candidate.site_activity_events where id=p_event;
 if found then
  if prior.site_id<>p_site or prior.domain<>p_domain or prior.activity_id<>p_activity or prior.actor is distinct from auth.uid() or prior.command<>cmd then raise exception 'collision' using errcode='40001';end if;
  return prior.result;
 end if;
 if coalesce(p_command->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_typeof(p_command->'reference') is distinct from 'string' or length(btrim(p_command->>'reference')) not between 1 and 120 then raise exception 'invalid reference or date' using errcode='22023';end if;
 if p_command->>'kind'='record' then
  if p_expected<>0 or (select count(*) from jsonb_object_keys(p_command))<>4 or jsonb_typeof(p_command->'note') is distinct from 'string' or length(btrim(p_command->>'note')) not between 1 and 500 then raise exception 'invalid record' using errcode='22023';end if;
  insert into agricolte_candidate.site_activity(id,site_id,organization_id,domain,date,reference,note) values(p_activity,p_site,st.organization_id,p_domain,(p_command->>'date')::date,btrim(p_command->>'reference'),btrim(p_command->>'note')) returning * into a;
 elsif p_command->>'kind'='review' then
  if not agricolte_candidate.has_site_role(p_site,array['administrator']) then raise exception 'review denied' using errcode='42501';end if;
  if (select count(*) from jsonb_object_keys(p_command))<>3 then raise exception 'invalid review' using errcode='22023';end if;
  select * into a from agricolte_candidate.site_activity where id=p_activity and site_id=p_site and domain=p_domain for update;
  if not found or a.version<>p_expected or a.status<>'declared' or (p_command->>'date')::date<a.date then raise exception 'activity conflict' using errcode='40001';end if;
  update agricolte_candidate.site_activity set status='reviewed',version=version+1 where id=p_activity returning * into a;
 else raise exception 'unknown command' using errcode='22023';end if;
 insert into agricolte_candidate.site_activity_events(id,site_id,organization_id,actor,activity_id,domain,command,result) values(p_event,p_site,st.organization_id,auth.uid(),p_activity,p_domain,cmd,'{}') returning sequence into seq;
 receipt=jsonb_build_object('eventId',p_event,'siteId',p_site,'organizationId',st.organization_id,'activityId',p_activity,'domain',p_domain,'version',a.version,'sequence',seq::text,'state','acknowledged','businessMutation',false);
 update agricolte_candidate.site_activity_events set result=receipt where id=p_event;
 return receipt;
end $a$;
revoke all on function agricolte_candidate.apply_site_activity(uuid,uuid,uuid,text,integer,jsonb) from public,anon,authenticated;
grant execute on function agricolte_candidate.apply_site_activity(uuid,uuid,uuid,text,integer,jsonb) to authenticated;
create function agricolte_candidate.activity_site_scope(p_site uuid,p_org uuid,p_domain text,p_write boolean)
returns boolean language sql stable security definer set search_path=pg_catalog as $a$
 select p_domain in ('field','logistics') and p_write is not null and exists(select 1 from agricolte_candidate.sites s where s.id=p_site and s.organization_id=p_org)
 and agricolte_candidate.has_site_role(p_site,case when p_write then array['administrator',p_domain] else array['administrator','viewer',p_domain] end)
$a$;
revoke all on function agricolte_candidate.activity_site_scope(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function agricolte_candidate.activity_site_scope(uuid,uuid,text,boolean) to authenticated;
commit;
