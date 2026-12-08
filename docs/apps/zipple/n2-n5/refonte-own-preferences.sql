-- ZIPPLE personal profile candidate: apply only after isolated qualification.
-- Reuses zp_actor (not paid-plan gate). No caller-selected member or organization.
begin;
create table public.zp_personal_preferences(
 member_id uuid primary key, org_id uuid not null,
 photo_jpeg bytea, large_text boolean not null default false,
 updated_at timestamptz not null default now(),
 foreign key(member_id,org_id) references public.zp_members(id,org_id) on delete cascade,
 check(photo_jpeg is null or (octet_length(photo_jpeg) between 16 and 262144 and substring(photo_jpeg from 1 for 3)=decode('ffd8ff','hex') and substring(photo_jpeg from octet_length(photo_jpeg)-1 for 2)=decode('ffd9','hex')))
);
alter table public.zp_personal_preferences enable row level security;
revoke all on public.zp_personal_preferences from public,anon,authenticated;
grant select,insert,update,delete on public.zp_personal_preferences to service_role;
-- Minimal audit: no photo bytes, passwords, messages or personal payload in history.
create table public.zp_personal_events(
 id uuid primary key default gen_random_uuid(), member_id uuid not null,org_id uuid not null,site_id uuid not null,
 event text not null check(event in ('photo_updated','photo_deleted','accessibility_updated')),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(member_id,org_id) references public.zp_members(id,org_id) on delete cascade,
 foreign key(site_id,org_id) references public.zp_sites(id,org_id) on delete cascade
);
create index zp_personal_events_owner on public.zp_personal_events(member_id,org_id,site_id,created_at desc,id);
alter table public.zp_personal_events enable row level security;
revoke all on public.zp_personal_events from public,anon,authenticated;
grant select,insert,delete on public.zp_personal_events to service_role;
create function public.zp_own_history(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $h$
declare m public.zp_members;events jsonb;
begin
 m:=public.zp_actor(p_access,p_site);
 select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc,e.id),'[]'::jsonb) into events
 from (select id,event,created_at from public.zp_personal_events
 where member_id=m.id and org_id=m.org_id and site_id=p_site order by created_at desc,id limit 100)e;
 return jsonb_build_object('events',events);
end $h$;
revoke all on function public.zp_own_history(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_own_history(text,uuid) to service_role;
create function public.zp_own_preferences(p_access text,p_site uuid,p_op text,p_photo text default null,p_large_text boolean default null)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members; p public.zp_personal_preferences; image bytea;
begin
 m:=public.zp_actor(p_access,p_site);
 if p_op is null or p_op not in ('get','put_photo','delete_photo','set_accessibility') then raise exception 'INVALID_INPUT';end if;
 if (p_op='put_photo') is distinct from (p_photo is not null) or (p_op='set_accessibility') is distinct from (p_large_text is not null) then raise exception 'INVALID_INPUT';end if;
 if p_op='put_photo' then
  if length(p_photo)>349528 or p_photo!~'^[A-Za-z0-9+/]+={0,2}$' then raise exception 'INVALID_INPUT';end if;
  begin image:=decode(p_photo,'base64');exception when others then raise exception 'INVALID_INPUT';end;
  if octet_length(image) not between 16 and 262144 or substring(image from 1 for 3)<>decode('ffd8ff','hex') or substring(image from octet_length(image)-1 for 2)<>decode('ffd9','hex') then raise exception 'INVALID_INPUT';end if;
 end if;
 if p_op<>'get' then
  perform 1 from public.zp_members where id=m.id and org_id=m.org_id for update;
  -- Re-check after taking the lock.
  m:=public.zp_actor(p_access,p_site);
  insert into public.zp_personal_preferences(member_id,org_id) values(m.id,m.org_id) on conflict(member_id) do nothing;
  select * into p from public.zp_personal_preferences where member_id=m.id and org_id=m.org_id;
  if (p_op='put_photo' and p.photo_jpeg is distinct from image) or (p_op='delete_photo' and p.photo_jpeg is not null) or (p_op='set_accessibility' and p.large_text is distinct from p_large_text) then
   insert into public.zp_personal_events(member_id,org_id,site_id,event) values(m.id,m.org_id,p_site,case p_op when 'put_photo' then 'photo_updated' when 'delete_photo' then 'photo_deleted' else 'accessibility_updated' end);
  end if;
  if p_op='put_photo' then update public.zp_personal_preferences set photo_jpeg=image,updated_at=now() where member_id=m.id and org_id=m.org_id;
  elsif p_op='delete_photo' then update public.zp_personal_preferences set photo_jpeg=null,updated_at=now() where member_id=m.id and org_id=m.org_id;
  elsif p_op='set_accessibility' then update public.zp_personal_preferences set large_text=p_large_text,updated_at=now() where member_id=m.id and org_id=m.org_id;
  end if;
 end if;
 select * into p from public.zp_personal_preferences where member_id=m.id and org_id=m.org_id;
 return jsonb_build_object('photo',case when p.photo_jpeg is null then null else replace(encode(p.photo_jpeg,'base64'),chr(10),'') end,'large_text',coalesce(p.large_text,false));
end $f$;
revoke all on function public.zp_own_preferences(text,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.zp_own_preferences(text,uuid,text,text,boolean) to service_role;
commit;
