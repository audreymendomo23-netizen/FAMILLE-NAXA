-- COTIZ B4-B6 first persistent slice. Isolated laboratory only, not production.
-- No money movement, media provider, reward, external notification or public gateway activation.
begin;
create schema cotiz_network_private;
revoke all on schema cotiz_network_private from public,anon,authenticated;
grant usage on schema cotiz_network_private to service_role;
create table cotiz_network_private.statuses(
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id),
 author uuid not null references public.cz_b1_profiles(id), body text not null check(length(body) between 1 and 1000),
 published_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '24 hours', withdrawn_at timestamptz,
 check(expires_at=published_at+interval '24 hours'));
create table cotiz_network_private.status_views(
 status_id uuid references cotiz_network_private.statuses(id), viewer uuid references public.cz_b1_profiles(id), viewed_at timestamptz not null default now(),
 primary key(status_id,viewer));
create table cotiz_network_private.messages(
 id uuid primary key default gen_random_uuid(),group_id uuid not null references public.cz_b1_groups(id),author uuid not null references public.cz_b1_profiles(id),
 body text not null check(length(body) between 1 and 4000), created_at timestamptz not null default now(),
 request_id uuid not null,unique(author,request_id));
create index cz_b4_messages_group_date on cotiz_network_private.messages(group_id,created_at desc,id);
create table cotiz_network_private.meetings(
 id uuid primary key default gen_random_uuid(),group_id uuid not null references public.cz_b1_groups(id),host uuid not null references public.cz_b1_profiles(id),
 title text not null check(length(title) between 1 and 150),starts_at timestamptz not null,request_id uuid not null,unique(host,request_id));
create table cotiz_network_private.notices(
 id uuid primary key default gen_random_uuid(),meeting_id uuid not null references cotiz_network_private.meetings(id),recipient uuid not null references public.cz_b1_profiles(id),
 created_at timestamptz not null default now(),read_at timestamptz,unique(meeting_id,recipient));
create index cz_b5_notices_recipient on cotiz_network_private.notices(recipient,created_at desc,id);
create table cotiz_network_private.referral_codes(
 code_hash text primary key check(code_hash~'^[a-f0-9]{64}$'),owner uuid not null unique references public.cz_b1_profiles(id),created_at timestamptz not null default now());
create table cotiz_network_private.referral_claims(
 beneficiary uuid primary key references public.cz_b1_profiles(id),code_hash text not null references cotiz_network_private.referral_codes(code_hash),
 claimed_at timestamptz not null default now());
create table cotiz_network_private.receipts(
 actor uuid not null references public.cz_b1_profiles(id),request_id uuid not null,action text not null,payload_hash text not null check(payload_hash~'^[a-f0-9]{64}$'),result jsonb not null,primary key(actor,request_id));
do $acl$ declare t text; begin
 foreach t in array array['statuses','status_views','messages','meetings','notices','referral_codes','referral_claims','receipts'] loop
 execute format('alter table cotiz_network_private.%I enable row level security',t);
 execute format('revoke all on cotiz_network_private.%I from public,anon,authenticated,service_role',t);
 execute format('grant select,insert on cotiz_network_private.%I to service_role',t);
 end loop;
 grant update(withdrawn_at) on cotiz_network_private.statuses to service_role;
 grant update(read_at) on cotiz_network_private.notices to service_role;
end $acl$;
create function cotiz_network_private.member_of(g uuid,u uuid) returns boolean
language sql stable security invoker set search_path=pg_catalog,public as $m$
 select exists(select 1 from public.cz_b1_memberships m join public.cz_b1_groups z on z.id=m.group_id join public.cz_b1_profiles p on p.id=m.member_id
 where m.group_id=g and m.member_id=u and m.active and z.state='active' and p.verified and p.phone_verified)
$m$;
create function cotiz_network_private.officer_of(g uuid,u uuid,roles text[]) returns boolean
language sql stable security invoker set search_path=pg_catalog,public,cotiz_network_private as $o$
 select member_of(g,u) and exists(select 1 from public.cz_b1_mandates m where m.group_id=g and m.member_id=u and m.role=any(roles) and m.state='accepted' and (m.expires_at is null or m.expires_at>now()))
$o$;
create function public.cz_network_candidate(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,cotiz_network_private as $fn$
declare gid uuid; target uuid; msg text; rec cotiz_network_private.receipts%rowtype; st cotiz_network_private.statuses%rowtype; n int; price int; plan text; digest text; answer jsonb; start_at timestamptz; recipient uuid; ref_owner uuid; fingerprint text; allowed_keys text[];
begin
 if p_actor is null or p_request is null or not coalesce(public.cz_b1_session_valid(p_actor,p_session),false) or jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text)>20000 then raise exception 'unauthorized';end if;
 -- Lock actor row to serialize receipt lookup, no cross-application writes.
 perform 1 from public.cz_b1_profiles where id=p_actor for update;
 if not found then raise exception 'unauthorized';end if;
 if p_action='directory' then
  return coalesce((select jsonb_agg(to_jsonb(q)) from (select z.id,z.dossier->>'name' as name,z.dossier->>'city' as city,z.dossier->>'region' as region,z.dossier->>'category' as category,z.dossier->>'periodicity' as periodicity from public.cz_b1_groups z where z.state='active' and z.dossier->>'visibility'='public' and (nullif(p_payload->>'city','') is null or lower(z.dossier->>'city')=lower(p_payload->>'city')) and (nullif(p_payload->>'region','') is null or lower(z.dossier->>'region')=lower(p_payload->>'region')) and (nullif(p_payload->>'category','') is null or lower(z.dossier->>'category')=lower(p_payload->>'category')) order by z.id limit 100) q),'[]');
 elsif p_action='status_feed' then
  return coalesce((select jsonb_agg(to_jsonb(q)) from (select s.id,s.group_id,s.body,s.published_at,s.expires_at,z.dossier->>'name' as group_name from statuses s join public.cz_b1_groups z on z.id=s.group_id where s.withdrawn_at is null and s.expires_at>now() and z.state='active' and z.dossier->>'visibility'='public' order by s.published_at desc,s.id limit 100) q),'[]');
 elsif p_action='status_view' then
  target:=(p_payload->>'id')::uuid;
  select s.* into st from statuses s join public.cz_b1_groups z on z.id=s.group_id where s.id=target and s.withdrawn_at is null and s.expires_at>now() and z.state='active' and z.dossier->>'visibility'='public';
  if not found then raise exception 'forbidden';end if;
  insert into status_views(status_id,viewer) values(target,p_actor) on conflict do nothing;return jsonb_build_object('state','recorded');
 elsif p_action='inbox' then
  return coalesce((select jsonb_agg(to_jsonb(q)) from (select i.id,i.meeting_id,m.title,m.starts_at,i.created_at,i.read_at from notices i join meetings m on m.id=i.meeting_id where i.recipient=p_actor and member_of(m.group_id,p_actor) order by i.created_at desc,i.id limit 100) q),'[]');
 elsif p_action='inbox_read' then
  target:=(p_payload->>'id')::uuid;
  update notices i set read_at=coalesce(i.read_at,now()) where i.id=target and i.recipient=p_actor and exists(select 1 from meetings m where m.id=i.meeting_id and member_of(m.group_id,p_actor));
  if not found then raise exception 'forbidden';end if;return jsonb_build_object('state','read');
 end if;
 if not exists(select 1 from public.cz_b1_profiles where id=p_actor and verified and phone_verified) then raise exception 'forbidden';end if;
 if p_action in ('status_publish','status_withdraw','status_metrics','chat_send','chat_list','meeting_schedule','subscription_quote') then
  gid:=(p_payload->>'group_id')::uuid;
  if not member_of(gid,p_actor) then raise exception 'forbidden';end if;
  -- Lock existing group row; B1 membership changes serialize through this boundary.
  perform 1 from public.cz_b1_groups where id=gid for update;
  if not member_of(gid,p_actor) then raise exception 'forbidden';end if;
 end if;
 if p_action='chat_list' then
  return coalesce((select jsonb_agg(to_jsonb(q)) from (select m.id,m.author,m.body,m.created_at from messages m where m.group_id=gid order by m.created_at desc,m.id limit 100) q),'[]');
 elsif p_action='status_metrics' then
  if not officer_of(gid,p_actor,array['president','communication']) then raise exception 'forbidden';end if;
  return coalesce((select jsonb_agg(to_jsonb(q)) from (select s.id,count(v.viewer) as unique_views from statuses s left join status_views v on v.status_id=s.id where s.group_id=gid group by s.id order by s.id limit 100) q),'[]');
 elsif p_action='subscription_quote' then
  if not officer_of(gid,p_actor,array['president','treasurer']) then raise exception 'forbidden';end if;
  select count(*)::int into n from public.cz_b1_memberships where group_id=gid and active;
  select x.label,x.monthly into plan,price from (values ('discovery',5,0),('essential',10,1000),('standard',25,2000),('comfort',50,3500),('premium',100,6000),('association',250,10000)) x(label,capacity,monthly) where x.capacity>=n order by x.capacity limit 1;
  if plan is null then return jsonb_build_object('active_members',n,'plan','federation','quote_required',true,'commercial_activation',false);end if;
  return jsonb_build_object('active_members',n,'plan',plan,'monthly_xaf',price,'annual_xaf',price*102/10,'commercial_activation',false);
 end if;
 -- Only mutations in the allowlist enter the persistent receipt path.
 if p_action not in ('status_publish','status_withdraw','chat_send','meeting_schedule','referral_register','referral_claim') then raise exception 'unknown_action';end if;
 allowed_keys:=case p_action
 when 'status_publish' then array['group_id','body','editorial_consent']
 when 'status_withdraw' then array['group_id','id']
 when 'chat_send' then array['group_id','body']
 when 'meeting_schedule' then array['group_id','title','starts_at','recipients']
 when 'referral_register' then array['code_hash']
 when 'referral_claim' then array['code_hash','consent'] end;
 if exists(select 1 from jsonb_object_keys(p_payload) as key where not(key=any(allowed_keys))) then raise exception 'invalid_fields';end if;
 fingerprint:=encode(sha256(convert_to(p_payload::text,'UTF8')),'hex');
 select * into rec from receipts where actor=p_actor and request_id=p_request;
 if found then if rec.action<>p_action or rec.payload_hash<>fingerprint then raise exception 'conflict';end if;return rec.result;end if;
 if p_action='status_publish' then
  if not officer_of(gid,p_actor,array['communication']) or not exists(select 1 from public.cz_b1_groups where id=gid and dossier->>'visibility'='public') or p_payload->'editorial_consent' is distinct from 'true'::jsonb then raise exception 'forbidden';end if;
  msg:=trim(coalesce(p_payload->>'body',''));if length(msg) not between 1 and 1000 then raise exception 'invalid_text';end if;
  insert into statuses(group_id,author,body) values(gid,p_actor,msg) returning id into target;answer:=jsonb_build_object('id',target,'state','published');
 elsif p_action='status_withdraw' then
  if not officer_of(gid,p_actor,array['communication']) then raise exception 'forbidden';end if;
  target:=(p_payload->>'id')::uuid;update statuses set withdrawn_at=coalesce(withdrawn_at,now()) where id=target and group_id=gid;if not found then raise exception 'forbidden';end if;answer:=jsonb_build_object('id',target,'state','withdrawn');
 elsif p_action='chat_send' then
  msg:=trim(coalesce(p_payload->>'body',''));if length(msg) not between 1 and 4000 then raise exception 'invalid_text';end if;
  insert into messages(group_id,author,body,request_id) values(gid,p_actor,msg,p_request) returning id into target;answer:=jsonb_build_object('id',target,'state','recorded');
 elsif p_action='meeting_schedule' then
  if not officer_of(gid,p_actor,array['meetings','secretary']) then raise exception 'forbidden';end if;
  msg:=trim(coalesce(p_payload->>'title',''));start_at:=(p_payload->>'starts_at')::timestamptz;
  if length(msg) not between 1 and 150 or start_at is null or start_at<=now() or jsonb_typeof(p_payload->'recipients') is distinct from 'array' then raise exception 'invalid_meeting';end if;
  if jsonb_array_length(p_payload->'recipients') not between 1 and 250 then raise exception 'invalid_meeting';end if;
  for recipient in select distinct value::uuid from jsonb_array_elements_text(p_payload->'recipients') loop
   if not member_of(gid,recipient) then raise exception 'forbidden_recipient';end if;
  end loop;
  insert into meetings(group_id,host,title,starts_at,request_id) values(gid,p_actor,msg,start_at,p_request) returning id into target;
  insert into notices(meeting_id,recipient) select target,value::uuid from jsonb_array_elements_text(p_payload->'recipients') group by value on conflict do nothing;
  answer:=jsonb_build_object('id',target,'state','scheduled','transport','not_configured');
 elsif p_action='referral_register' then
  digest:=p_payload->>'code_hash';if digest is null or digest!~'^[a-f0-9]{64}$' then raise exception 'invalid_referral';end if;
  insert into referral_codes(code_hash,owner) values(digest,p_actor);answer:=jsonb_build_object('state','registered','reward','not_enabled');
 elsif p_action='referral_claim' then
  if p_payload->'consent' is distinct from 'true'::jsonb then raise exception 'consent_required';end if;
  digest:=p_payload->>'code_hash';select owner into ref_owner from referral_codes where code_hash=digest;
  if not found or ref_owner=p_actor or not exists(select 1 from public.cz_b1_profiles where id=ref_owner and verified and phone_verified) then raise exception 'invalid_referral';end if;
  insert into referral_claims(beneficiary,code_hash) values(p_actor,digest);answer:=jsonb_build_object('state','attributed','reward','not_enabled');
 end if;
 insert into receipts values(p_actor,p_request,p_action,fingerprint,answer);
 return answer;
end $fn$;
revoke all on function cotiz_network_private.member_of(uuid,uuid),cotiz_network_private.officer_of(uuid,uuid,text[]),public.cz_network_candidate(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function cotiz_network_private.member_of(uuid,uuid),cotiz_network_private.officer_of(uuid,uuid,text[]),public.cz_network_candidate(uuid,uuid,text,jsonb,uuid) to service_role;
commit;
