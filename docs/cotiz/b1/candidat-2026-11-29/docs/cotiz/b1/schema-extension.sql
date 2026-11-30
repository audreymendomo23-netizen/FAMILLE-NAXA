-- Construction candidate uniquement, après schema.sql, jamais exécutée dans cette passe.
begin;
create table public.cz_b1_devices(session_id uuid primary key, member_id uuid not null references auth.users(id), device_id uuid not null, label text not null, revoked_at timestamptz, created_at timestamptz not null default now(), seen_at timestamptz not null default now());
create table public.cz_b1_recovery(id uuid primary key default gen_random_uuid(), member_id uuid not null references public.cz_b1_profiles(id), state text not null default 'pending' check(state in ('pending','review','refused','approved','completed')), reason text, reviewer uuid references public.cz_b1_agents(id), created_at timestamptz default now());
create table public.cz_b1_shares(id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.cz_b1_profiles(id), token_hash text not null unique, attributes text[] not null, expires_at timestamptz not null, revoked_at timestamptz);
create table public.cz_b1_join_requests(id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id), member_id uuid not null references public.cz_b1_profiles(id), state text not null default 'pending' check(state in ('pending','complement','waiting','approved','refused','withdrawn','accepted')), reason text, version int not null, unique(group_id,member_id));
create table public.cz_b1_organizer_requests(id uuid primary key default gen_random_uuid(), member_id uuid not null references public.cz_b1_profiles(id), statement text not null, state text not null default 'pending' check(state in ('pending','complement','approved','refused')), reason text);
create table public.cz_b1_support_messages(id uuid primary key default gen_random_uuid(), ticket_id uuid not null references public.cz_b1_support(id), sender uuid not null references auth.users(id), body text not null check(length(body) between 1 and 4000), created_at timestamptz not null default now());
create table public.cz_b1_kyc_documents(id uuid primary key default gen_random_uuid(), dossier_id uuid not null references public.cz_b1_kyc(id), kind text not null check(kind in ('front','back','portrait','location_plan')), object_key text not null unique, created_at timestamptz not null default now(), retired_at timestamptz, replaces_id uuid references public.cz_b1_kyc_documents(id), upload_request uuid unique);
create unique index cz_b1_kyc_current_kind on public.cz_b1_kyc_documents(dossier_id,kind) where retired_at is null;
alter table public.cz_b1_kyc_documents add column mime text check(mime in ('image/jpeg','image/png','application/pdf')), add column bytes int check(bytes between 1 and 5242880), add column sha256 text check(sha256 ~ '^[0-9a-f]{64}$'), add constraint cz_b1_kyc_integrity_metadata check((mime is null and bytes is null and sha256 is null) or (mime is not null and bytes is not null and sha256 is not null));
alter table public.cz_b1_kyc add column details jsonb not null default '{}', add column decision_reason text, add column reviewer uuid references public.cz_b1_agents(id);
-- Do not expose private KYC details in the existing `me` response.
alter table public.cz_b1_profiles add column avatar_key text;
do $$ declare t text; begin foreach t in array array['devices','recovery','shares','join_requests','organizer_requests','support_messages','kyc_documents'] loop
 execute format('alter table public.%I enable row level security','cz_b1_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b1_'||t);
 execute format('grant select,insert,update,delete on public.%I to service_role','cz_b1_'||t);
 end loop; end $$;
-- Auth session must still exist, and the COTIZ device registry must not be revoked.
create schema cotiz_b1_private;
revoke all on schema cotiz_b1_private from public,anon,authenticated;
grant usage on schema cotiz_b1_private to service_role;
create function cotiz_b1_private.session_valid(p_actor uuid,p_session uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from public.cz_b1_devices d join auth.sessions s on s.id=d.session_id and s.user_id=d.member_id where d.session_id=p_session and d.member_id=p_actor and d.revoked_at is null)
$$;
revoke all on function cotiz_b1_private.session_valid(uuid,uuid) from public,anon,authenticated;
grant execute on function cotiz_b1_private.session_valid(uuid,uuid) to service_role;
create function public.cz_b1_session_valid(p_actor uuid,p_session uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 select cotiz_b1_private.session_valid(p_actor,p_session)
$$;
revoke all on function public.cz_b1_session_valid(uuid,uuid) from public,anon,authenticated;
grant execute on function public.cz_b1_session_valid(uuid,uuid) to service_role;
create function public.cz_b1_extended(p_actor uuid,p_aal text,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare u public.cz_b1_profiles%rowtype; a text; g public.cz_b1_groups%rowtype; j public.cz_b1_join_requests%rowtype; k public.cz_b1_kyc%rowtype; s public.cz_b1_support%rowtype; sh public.cz_b1_shares%rowtype; old public.cz_b1_receipts%rowtype; tid uuid; gid uuid; target uuid; why text; nextstate text; outj jsonb; attrs text[]; raw text;
begin
 if not public.cz_b1_session_valid(p_actor,p_session) then raise exception 'unauthorized'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into u from public.cz_b1_profiles where id=p_actor;
 select role into a from public.cz_b1_agents where id=p_actor and active and p_aal='aal2';
 if u.id is null and a is null then raise exception 'unauthorized'; end if;
 if p_action='kyc_detail' then
 select * into k from public.cz_b1_kyc where id=(p_payload->>'id')::uuid;
 if not found or not coalesce(k.member_id=p_actor or a='kyc',false) then raise exception 'forbidden'; end if;
 if a='kyc' then if nullif(trim(p_payload->>'reason'),'') is null then raise exception 'reason required'; end if; insert into public.cz_b1_audit(actor,action,target,reason,correlation) values(p_actor,p_action,k.id,p_payload->>'reason',p_request); end if;
 return jsonb_build_object('id',k.id,'state',k.state,'details',k.details,'reason',k.decision_reason,'documents',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind)) from public.cz_b1_kyc_documents d where d.dossier_id=k.id and d.retired_at is null),'[]'));
 end if;
 if p_action='devices' then return coalesce((select jsonb_agg(jsonb_build_object('id',session_id,'label',label,'created_at',created_at,'revoked',revoked_at is not null,'current',session_id=p_session)) from public.cz_b1_devices where member_id=p_actor),'[]'); end if;
 if p_action='shares' then return coalesce((select jsonb_agg(jsonb_build_object('id',id,'attributes',attributes,'expires_at',expires_at,'revoked',revoked_at is not null)) from public.cz_b1_shares where owner_id=p_actor),'[]'); end if;
 if p_action='share_resolve' then
 select * into sh from public.cz_b1_shares where token_hash=p_payload->>'hash' and expires_at>now() and revoked_at is null;
 if not found then raise exception 'expired'; end if;
 return (select jsonb_build_object('verified',verified)||case when 'name'=any(sh.attributes) then jsonb_build_object('name',name) else '{}'::jsonb end from public.cz_b1_profiles where id=sh.owner_id);
 end if;
 if p_action='partners' then return coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'state',state)) from public.cz_b1_partners where state='approved'),'[]'); end if;
 if p_action='organizer_queue' then
 if a='groups' then return coalesce((select jsonb_agg(to_jsonb(r)) from public.cz_b1_organizer_requests r where state in ('pending','complement')),'[]'); end if;
 return coalesce((select jsonb_agg(to_jsonb(r)) from public.cz_b1_organizer_requests r where member_id=p_actor),'[]'); end if;
 if p_action='join_list' then return coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('group_name',gg.dossier->>'name','rules',gg.dossier->>'rules','current_version',gg.version)) from public.cz_b1_join_requests r join public.cz_b1_groups gg on gg.id=r.group_id where r.member_id=p_actor or (u.verified and gg.creator=p_actor)),'[]'); end if;
 if p_action='support_thread' then
 select * into s from public.cz_b1_support where id=(p_payload->>'id')::uuid;
 if not found or not coalesce(s.member_id=p_actor or (a='support' and s.assigned_to=p_actor),false) then raise exception 'forbidden'; end if;
 return coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.cz_b1_support_messages m where ticket_id=s.id),'[]'); end if;
 if p_action='support_inbox' and a='support' then return coalesce((select jsonb_agg(jsonb_build_object('id',id,'subject',subject,'state',state,'assigned_to',assigned_to)) from public.cz_b1_support where assigned_to is null or assigned_to=p_actor),'[]'); end if;
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict'; end if; return old.result; end if;
 why=nullif(trim(p_payload->>'reason'),''); nextstate=p_payload->>'state';
 case p_action
 when 'kyc_edit','kyc_submit','kyc_review','kyc_appeal' then
 select * into k from public.cz_b1_kyc where id=(p_payload->>'id')::uuid for update; if not found then raise exception 'forbidden'; end if;
 if p_action='kyc_review' then
 if a is distinct from 'kyc' or k.member_id=p_actor or why is null or not coalesce((k.state='submitted' and nextstate='review') or (k.state='review' and nextstate in ('complement','refused','approved')) or (k.state='appeal' and nextstate='review'),false) then raise exception 'forbidden'; end if;
 if nextstate='approved' and not exists(select 1 from public.cz_b1_profiles where id=k.member_id and phone_verified) then raise exception 'phone not verified'; end if;
 update public.cz_b1_kyc set state=nextstate,decision_reason=why,reviewer=p_actor where id=k.id;
 if nextstate='approved' then update public.cz_b1_profiles set verified=true where id=k.member_id; end if;
 else
 if k.member_id<>p_actor then raise exception 'forbidden'; end if;
 if p_action='kyc_edit' then if k.state not in ('draft','complement') or length(trim(coalesce(p_payload->>'address',''))) not between 1 and 1000 or p_payload->>'consent' is distinct from 'true' then raise exception 'invalid'; end if; update public.cz_b1_kyc set details=jsonb_build_object('address',p_payload->>'address','location_note',p_payload->>'location_note','consent',true,'declared_at',now()) where id=k.id;
 elsif p_action='kyc_submit' then if k.state not in ('draft','complement') or k.details->>'consent' is distinct from 'true' or (select count(*) from public.cz_b1_kyc_documents where dossier_id=k.id and retired_at is null and sha256 is not null)<>4 or not u.phone_verified then raise exception 'incomplete'; end if;update public.cz_b1_kyc set state='submitted' where id=k.id;
 else if k.state<>'refused' or why is null then raise exception 'forbidden'; end if;update public.cz_b1_kyc set state='appeal',decision_reason=why where id=k.id;end if;end if;tid=k.id;
 when 'device_revoke' then update public.cz_b1_devices set revoked_at=now() where member_id=p_actor and session_id=(p_payload->>'id')::uuid and revoked_at is null returning session_id into tid;
 when 'share_create' then
 if not u.verified then raise exception 'forbidden'; end if;
 attrs=array(select jsonb_array_elements_text(p_payload->'attributes'));
 if not attrs <@ array['name','verified']::text[] or not ('verified'=any(attrs)) or (p_payload->>'expires_at')::timestamptz not between now() and now()+interval '24 hours' or length(p_payload->>'hash')<>64 then raise exception 'invalid'; end if;
 insert into public.cz_b1_shares(owner_id,token_hash,attributes,expires_at) values(p_actor,p_payload->>'hash',attrs,(p_payload->>'expires_at')::timestamptz) returning id into tid;
 when 'share_revoke' then update public.cz_b1_shares set revoked_at=now() where owner_id=p_actor and id=(p_payload->>'id')::uuid and revoked_at is null returning id into tid;
 when 'organizer_submit' then if not u.verified or length(trim(coalesce(p_payload->>'statement',''))) not between 1 and 4000 then raise exception 'invalid'; end if; insert into public.cz_b1_organizer_requests(member_id,statement) values(p_actor,p_payload->>'statement') returning id into tid;
 when 'organizer_review' then
 if a is distinct from 'groups' or why is null or nextstate not in ('approved','refused','complement') then raise exception 'forbidden'; end if;
 update public.cz_b1_organizer_requests set state=nextstate,reason=why where id=(p_payload->>'id')::uuid and member_id<>p_actor and state in ('pending','complement') returning id,member_id into tid,target;
 if tid is not null and nextstate='approved' then update public.cz_b1_profiles set organizer=true where id=target and verified; end if;
 when 'partner_create' then if a is distinct from 'partners' or why is null or length(trim(coalesce(p_payload->>'name',''))) not between 1 and 150 then raise exception 'forbidden'; end if; insert into public.cz_b1_partners(name,state) values(p_payload->>'name','approved') returning id into tid;
 when 'affiliate' then if a is distinct from 'partners' or why is null then raise exception 'forbidden'; end if; gid=(p_payload->>'group_id')::uuid; if not exists(select 1 from public.cz_b1_groups where id=gid and state='active') or not exists(select 1 from public.cz_b1_partners where id=(p_payload->>'partner_id')::uuid and state='approved') then raise exception 'invalid'; end if; insert into public.cz_b1_affiliations values(gid,(p_payload->>'partner_id')::uuid) returning group_id into tid;
 when 'join_apply' then
 if not u.verified then raise exception 'forbidden'; end if; select * into g from public.cz_b1_groups where id=(p_payload->>'group_id')::uuid and state='active' and dossier->>'visibility'='public' for update; if not found then raise exception 'forbidden'; end if;
 insert into public.cz_b1_join_requests(group_id,member_id,version) values(g.id,p_actor,g.version) returning id into tid;
 when 'join_review','join_accept','join_withdraw' then
 select * into j from public.cz_b1_join_requests where id=(p_payload->>'id')::uuid for update; if not found then raise exception 'forbidden'; end if;
 select * into g from public.cz_b1_groups where id=j.group_id for update;
 if not u.verified or g.state<>'active' then raise exception 'forbidden'; end if;
 if p_action='join_review' then if g.creator<>p_actor or j.state not in ('pending','waiting','complement') or nextstate not in ('approved','refused','complement','waiting') or why is null then raise exception 'forbidden'; end if;
 elsif p_action='join_accept' then if j.member_id<>p_actor or j.state<>'approved' or p_payload->>'accept_rules' is distinct from 'true' or (p_payload->>'version')::int is distinct from g.version or j.version<>g.version then raise exception 'forbidden'; end if; insert into public.cz_b1_memberships values(g.id,p_actor,true) on conflict(group_id,member_id) do update set active=true; nextstate='accepted';
 else if j.member_id<>p_actor or j.state not in ('pending','complement','waiting','approved') then raise exception 'forbidden'; end if; nextstate='withdrawn'; end if;
 update public.cz_b1_join_requests set state=nextstate,reason=why where id=j.id returning id into tid;
 when 'support_claim' then if a is distinct from 'support' then raise exception 'forbidden'; end if; update public.cz_b1_support set assigned_to=p_actor where id=(p_payload->>'id')::uuid and assigned_to is null and state='open' returning id into tid;
 when 'support_send','support_close' then
 select * into s from public.cz_b1_support where id=(p_payload->>'id')::uuid for update; if not found or not coalesce(s.member_id=p_actor or (a='support' and s.assigned_to=p_actor),false) or s.state<>'open' then raise exception 'forbidden'; end if;
 if p_action='support_close' then update public.cz_b1_support set state='closed' where id=s.id; tid=s.id; else insert into public.cz_b1_support_messages(ticket_id,sender,body) values(s.id,p_actor,p_payload->>'body') returning id into tid; end if;
 else raise exception 'unknown action'; end case;
 if tid is null then raise exception 'forbidden'; end if;
 outj=jsonb_build_object('id',tid,'state','acknowledged');
 insert into public.cz_b1_audit(actor,action,target,reason,correlation) values(p_actor,p_action,tid,why,p_request);
 insert into public.cz_b1_receipts values(p_actor,p_request,p_action,p_payload,outj); return outj;
end $$;
revoke all on function public.cz_b1_extended(uuid,text,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b1_extended(uuid,text,uuid,text,jsonb,uuid) to service_role;
create function public.cz_b1_document_attach(p_actor uuid,p_session uuid,p_dossier uuid,p_kind text,p_key text,p_request uuid,p_mime text,p_bytes int,p_sha text,p_replaces uuid default null) returns void language plpgsql security invoker set search_path=pg_catalog,public as $$
declare k public.cz_b1_kyc%rowtype; previous public.cz_b1_kyc_documents%rowtype; new_id uuid;
begin
 if not public.cz_b1_session_valid(p_actor,p_session) then raise exception 'unauthorized'; end if;
 select * into k from public.cz_b1_kyc where id=p_dossier for update;
 if not found or k.member_id<>p_actor or k.state not in ('draft','complement') or p_key not like p_actor::text||'/'||p_dossier::text||'/%' then raise exception 'forbidden'; end if;
 if p_mime is null or p_bytes is null or p_sha is null then raise exception 'invalid metadata';end if;
 if p_replaces is not null then
  select * into previous from public.cz_b1_kyc_documents where id=p_replaces and dossier_id=k.id and kind=p_kind and retired_at is null for update;
  if not found then raise exception 'conflict';end if;
  update public.cz_b1_kyc_documents set retired_at=now() where id=previous.id;
 elsif exists(select 1 from public.cz_b1_kyc_documents where dossier_id=k.id and kind=p_kind and retired_at is null) then raise exception 'conflict';end if;
 insert into public.cz_b1_kyc_documents(dossier_id,kind,object_key,mime,bytes,sha256,replaces_id,upload_request) values(p_dossier,p_kind,p_key,p_mime,p_bytes,p_sha,p_replaces,p_request) returning id into new_id;
 insert into public.cz_b1_audit(actor,action,target,correlation) values(p_actor,case when p_replaces is null then 'kyc_document_attach' else 'kyc_document_replace' end,new_id,p_request);
end $$;
revoke all on function public.cz_b1_document_attach(uuid,uuid,uuid,text,text,uuid,text,int,text,uuid) from public,anon,authenticated;
grant execute on function public.cz_b1_document_attach(uuid,uuid,uuid,text,text,uuid,text,int,text,uuid) to service_role;
create function public.cz_b1_document_read(p_actor uuid,p_session uuid,p_aal text,p_document uuid,p_reason text,p_request uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $kyc_read$
declare k public.cz_b1_kyc%rowtype; d public.cz_b1_kyc_documents%rowtype; is_agent boolean;
begin
 if p_request is null or public.cz_b1_session_valid(p_actor,p_session) is not true then raise exception 'unauthorized';end if;
 select * into d from public.cz_b1_kyc_documents where id=p_document;
 if not found or d.retired_at is not null or d.sha256 is null or d.mime is null or d.bytes is null then raise exception 'forbidden';end if;
 select * into k from public.cz_b1_kyc where id=d.dossier_id;
 if not found then raise exception 'forbidden';end if;
 is_agent=p_aal='aal2' and exists(select 1 from public.cz_b1_agents where id=p_actor and role='kyc' and active);
 if k.member_id is distinct from p_actor and (is_agent is not true or k.state='draft' or length(trim(coalesce(p_reason,''))) not between 3 and 250) then raise exception 'forbidden';end if;
 insert into public.cz_b1_audit(actor,action,target,reason,correlation) values(p_actor,'kyc_document_read',d.id,case when k.member_id<>p_actor then trim(p_reason) else null end,p_request);
 return jsonb_build_object('key',d.object_key,'mime',d.mime,'bytes',d.bytes,'sha256',d.sha256);
end $kyc_read$;
revoke all on function public.cz_b1_document_read(uuid,uuid,text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.cz_b1_document_read(uuid,uuid,text,uuid,text,uuid) to service_role;
commit;
