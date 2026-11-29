-- COTIZ B1 candidate. NOT a migration. Do not apply to production.
-- Adapted from the ZIPPLE N1 private gateway pattern. No direct client grants.
begin;
create table public.cz_b1_profiles(
 id uuid primary key references auth.users(id), phone text not null unique, name text not null,
 locale text not null default 'fr' check(locale in ('fr','en')), theme text not null default 'system' check(theme in ('system','light','dark')),
 reduce_motion boolean not null default false, verified boolean not null default false, organizer boolean not null default false,
 phone_verified boolean not null default false, consent_version text not null, created_at timestamptz not null default now());
create table public.cz_b1_agents(id uuid primary key references auth.users(id), role text not null check(role in ('kyc','groups','partners','support','audit')), active boolean not null default true);
create table public.cz_b1_groups(id uuid primary key default gen_random_uuid(), creator uuid not null references public.cz_b1_profiles(id),
 dossier jsonb not null, state text not null default 'draft' check(state in ('draft','submitted','completeness','analysis','complement','refused','approved','active','suspended')), version int not null default 1, decision_reason text, created_at timestamptz not null default now());
create table public.cz_b1_partners(id uuid primary key default gen_random_uuid(), name text not null, state text not null check(state in ('approved','suspended')), created_at timestamptz not null default now());
create table public.cz_b1_affiliations(group_id uuid primary key references public.cz_b1_groups(id), partner_id uuid not null references public.cz_b1_partners(id));
create table public.cz_b1_memberships(group_id uuid not null references public.cz_b1_groups(id), member_id uuid not null references public.cz_b1_profiles(id), active boolean not null default true, primary key(group_id,member_id));
create table public.cz_b1_invites(id uuid primary key default gen_random_uuid(), group_id uuid not null references public.cz_b1_groups(id), target uuid not null references public.cz_b1_profiles(id), state text not null default 'pending' check(state in ('pending','accepted','declined','revoked')), unique(group_id,target));
create table public.cz_b1_mandates(id uuid primary key default gen_random_uuid(), group_id uuid not null, member_id uuid not null, role text not null check(role in ('president','vice_president','secretary','treasurer','controller','contributions','discipline','communication','mediator','meetings','member','auditor')), state text not null default 'pending' check(state in ('pending','accepted','declined','revoked')), expires_at timestamptz, foreign key(group_id,member_id) references public.cz_b1_memberships(group_id,member_id));
create table public.cz_b1_kyc(id uuid primary key default gen_random_uuid(), member_id uuid not null references public.cz_b1_profiles(id), state text not null default 'draft' check(state in ('draft','submitted','review','complement','approved','refused','appeal')), created_at timestamptz not null default now());
create table public.cz_b1_support(id uuid primary key default gen_random_uuid(), member_id uuid not null references public.cz_b1_profiles(id), subject text not null, message text not null, state text not null default 'open', assigned_to uuid references public.cz_b1_agents(id), created_at timestamptz not null default now());
create table public.cz_b1_audit(id uuid primary key default gen_random_uuid(), actor uuid not null, action text not null, target uuid, reason text, correlation uuid not null, created_at timestamptz not null default now());
create table public.cz_b1_receipts(actor uuid not null, request_id uuid not null, action text not null, payload jsonb not null, result jsonb not null, primary key(actor,request_id));
create table public.cz_b1_rate(bucket text primary key, window_start timestamptz not null, attempts int not null);
do $$ declare t text; begin
 foreach t in array array['profiles','agents','groups','partners','affiliations','memberships','invites','mandates','kyc','support','audit','receipts','rate'] loop
 execute format('alter table public.%I enable row level security','cz_b1_'||t);
 execute format('revoke all on public.%I from public,anon,authenticated','cz_b1_'||t);
 execute format('grant select,insert,update,delete on public.%I to service_role','cz_b1_'||t);
 end loop;
 revoke update,delete,truncate on public.cz_b1_audit from service_role;
end $$;
create function public.cz_b1_rate_limit(p_bucket text) returns boolean language sql security invoker set search_path=pg_catalog,public as $$
 insert into public.cz_b1_rate as r values(p_bucket,now(),1) on conflict(bucket) do update set
 window_start=case when r.window_start < now()-interval '15 minutes' then now() else r.window_start end,
 attempts=case when r.window_start < now()-interval '15 minutes' then 1 else least(r.attempts+1,1000000) end returning attempts<=8
$$;
create function public.cz_b1_action(p_actor uuid,p_aal text,p_action text,p_payload jsonb,p_request uuid) returns jsonb
 language plpgsql security invoker set search_path=pg_catalog,public as $$
declare u public.cz_b1_profiles%rowtype; g public.cz_b1_groups%rowtype; inv public.cz_b1_invites%rowtype; m public.cz_b1_mandates%rowtype; a text; outj jsonb; old public.cz_b1_receipts%rowtype; gid uuid; tid uuid; why text; nextstate text;
begin
 if p_actor is null or p_request is null then raise exception 'unauthorized'; end if;
 -- serialize same actor's requests, including replay; row locks protect shared target changes.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 select * into u from public.cz_b1_profiles where id=p_actor;
 select role into a from public.cz_b1_agents where id=p_actor and active and p_aal='aal2';
 if u.id is null and a is null then raise exception 'unauthorized'; end if;
 if p_action='me' then
 return jsonb_build_object('profile',to_jsonb(u),'admin_role',a,
 'groups',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'dossier',x.dossier,'state',x.state,'creator',x.creator,'version',x.version)) from public.cz_b1_groups x where (u.verified and x.creator=p_actor) or (u.verified and exists(select 1 from public.cz_b1_memberships mm where mm.group_id=x.id and mm.member_id=p_actor and mm.active))), '[]'::jsonb),
 'invites',coalesce((select jsonb_agg(case when u.verified then to_jsonb(i)||jsonb_build_object('group_name',x.dossier->>'name','rules',x.dossier->>'rules','version',x.version) else jsonb_build_object('id',i.id,'state',i.state) end) from public.cz_b1_invites i join public.cz_b1_groups x on x.id=i.group_id where i.target=p_actor and i.state='pending'),'[]'::jsonb),
 'mandates',coalesce((select jsonb_agg(to_jsonb(mm)) from public.cz_b1_mandates mm where mm.member_id=p_actor and u.verified),'[]'::jsonb),
 'kyc',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'state',k.state,'created_at',k.created_at)) from public.cz_b1_kyc k where k.member_id=p_actor),'[]'::jsonb),
 'support',coalesce((select jsonb_agg(to_jsonb(s)) from public.cz_b1_support s where s.member_id=p_actor),'[]'::jsonb));
 elsif p_action='public_groups' then
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',dossier->>'name','city',dossier->>'city','description',dossier->>'description')) from public.cz_b1_groups where state='active' and dossier->>'visibility'='public'),'[]'::jsonb);
 elsif p_action='admin_queue' then
 if a='groups' then return coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b1_groups x where state in ('submitted','completeness','analysis','complement')),'[]'::jsonb);
 elsif a='kyc' then return coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'state',x.state,'created_at',x.created_at)) from public.cz_b1_kyc x),'[]'::jsonb);
 elsif a='support' then return coalesce((select jsonb_agg(to_jsonb(x)) from public.cz_b1_support x where assigned_to=p_actor),'[]'::jsonb);
 else raise exception 'forbidden'; end if;
 end if;
 select * into old from public.cz_b1_receipts where actor=p_actor and request_id=p_request;
 if found then if old.action<>p_action or old.payload<>p_payload then raise exception 'conflict'; end if; return old.result; end if;
 if p_action='profile' and u.id is not null then
 update public.cz_b1_profiles set name=case when verified then name else coalesce(nullif(trim(p_payload->>'name'),''),name) end, locale=coalesce(p_payload->>'locale',locale),theme=coalesce(p_payload->>'theme',theme),reduce_motion=coalesce((p_payload->>'reduce_motion')::boolean,reduce_motion) where id=p_actor returning id into tid;
 elsif p_action='kyc_draft' and u.id is not null then
 select id into tid from public.cz_b1_kyc where member_id=p_actor and state='draft' limit 1;
 if tid is null then insert into public.cz_b1_kyc(member_id) values(p_actor) returning id into tid; end if;
 -- No collection or approval of actual KYC until legal and secure-storage gates are closed.
 elsif p_action='support' and u.id is not null then
 if length(trim(coalesce(p_payload->>'subject',''))) not between 1 and 200 or length(trim(coalesce(p_payload->>'message',''))) not between 1 and 4000 then raise exception 'invalid'; end if;
 insert into public.cz_b1_support(member_id,subject,message) values(p_actor,p_payload->>'subject',p_payload->>'message') returning id into tid;
 elsif p_action='group_draft' and u.verified then
 if length(trim(coalesce(p_payload->>'name',''))) not between 1 and 120 then raise exception 'invalid'; end if;
 insert into public.cz_b1_groups(creator,dossier) values(p_actor,p_payload) returning id into tid;
 elsif p_action in ('group_submit','group_edit','group_activate','group_review','invite','mandate_offer','mandate_revoke') then
 gid=(p_payload->>'group_id')::uuid; select * into g from public.cz_b1_groups where id=gid for update; if not found then raise exception 'forbidden'; end if;
 if p_action='group_review' then
 if a is distinct from 'groups' or p_actor=g.creator then raise exception 'forbidden'; end if;
 nextstate=p_payload->>'state'; why=nullif(trim(p_payload->>'reason'),'');
 if why is null or not coalesce((g.state='submitted' and nextstate='completeness') or (g.state='completeness' and nextstate in ('analysis','complement','refused')) or (g.state='analysis' and nextstate in ('approved','refused','complement')),false) then raise exception 'invalid transition'; end if;
 if nextstate='approved' and not exists(select 1 from public.cz_b1_profiles where id=g.creator and verified and organizer) then raise exception 'organizer not authorized'; end if;
 update public.cz_b1_groups set state=nextstate,decision_reason=why where id=gid; tid=gid;
 else
 if u.verified is distinct from true or g.creator<>p_actor then raise exception 'forbidden'; end if;
 if p_action='group_edit' then
 if g.state not in ('draft','complement') or (p_payload->>'version')::int is distinct from g.version then raise exception 'conflict'; end if;
 update public.cz_b1_groups set dossier=p_payload->'dossier',version=version+1 where id=gid; tid=gid;
 elsif p_action='group_submit' then
 if not u.organizer or g.state not in ('draft','complement') or not (g.dossier ?& array['name','description','purpose','category','city','region','meeting_zone','location_approx','capacity_min','capacity_max','capacity_target','rules','commitments','contribution_type','periodicity','parts','beneficiary_method','late_rules','calendar','start_date','admission_rules','visibility','roles','meeting_vote_rules','no_custody','terms']) or exists(select 1 from jsonb_each_text(g.dossier) kv where kv.value is null or trim(kv.value)='') or g.dossier->>'no_custody' is distinct from 'true' or g.dossier->>'terms' is distinct from 'true' then raise exception 'incomplete'; end if;
 if g.dossier->>'visibility' not in ('private','invitation','public') or (g.dossier->>'capacity_min')::int<1 or (g.dossier->>'capacity_target')::int<(g.dossier->>'capacity_min')::int or (g.dossier->>'capacity_max')::int<(g.dossier->>'capacity_target')::int or (g.dossier->>'parts')::int<1 then raise exception 'invalid dossier'; end if; update public.cz_b1_groups set state='submitted' where id=gid; tid=gid;
 elsif p_action='group_activate' then
 if not u.organizer or g.state<>'approved' then raise exception 'forbidden'; end if;
 update public.cz_b1_groups set state='active' where id=gid;
 insert into public.cz_b1_memberships values(gid,p_actor,true) on conflict do nothing; tid=gid;
 elsif p_action='invite' then
 if g.state<>'active' or not u.organizer then raise exception 'forbidden'; end if;
 insert into public.cz_b1_invites(group_id,target) values(gid,(p_payload->>'target')::uuid) returning id into tid;
 elsif p_action='mandate_offer' then
 if g.state<>'active' or not u.organizer then raise exception 'forbidden'; end if;
 insert into public.cz_b1_mandates(group_id,member_id,role,expires_at) values(gid,(p_payload->>'target')::uuid,p_payload->>'role',nullif(p_payload->>'expires_at','')::timestamptz) returning id into tid;
 elsif p_action='mandate_revoke' then
 update public.cz_b1_mandates set state='revoked' where id=(p_payload->>'target')::uuid and group_id=gid and state in ('pending','accepted') returning id into tid; if tid is null then raise exception 'forbidden'; end if;
 end if; end if;
 elsif p_action in ('invite_accept','invite_decline') then
 select * into inv from public.cz_b1_invites where id=(p_payload->>'id')::uuid and target=p_actor and state='pending' for update; if not found then raise exception 'forbidden'; end if;
 select * into g from public.cz_b1_groups where id=inv.group_id for update;
 if p_action='invite_accept' then
 if u.verified is distinct from true or g.state<>'active' or p_payload->>'accept_rules' is distinct from 'true' or (p_payload->>'version')::int is distinct from g.version then raise exception 'forbidden'; end if;
 insert into public.cz_b1_memberships values(inv.group_id,p_actor,true) on conflict(group_id,member_id) do update set active=true;
 end if;
 update public.cz_b1_invites set state=case when p_action='invite_accept' then 'accepted' else 'declined' end where id=inv.id; tid=inv.id;
 elsif p_action in ('mandate_accept','mandate_decline') then
 select * into m from public.cz_b1_mandates where id=(p_payload->>'id')::uuid and member_id=p_actor and state='pending' for update; if not found then raise exception 'forbidden'; end if;
 if p_action='mandate_accept' and (u.verified is distinct from true or p_payload->>'accept' is distinct from 'true' or coalesce(m.expires_at<=now(),false) or not exists(select 1 from public.cz_b1_memberships mm join public.cz_b1_groups gg on gg.id=mm.group_id where mm.group_id=m.group_id and mm.member_id=p_actor and mm.active and gg.state='active')) then raise exception 'forbidden'; end if;
 update public.cz_b1_mandates set state=case when p_action='mandate_accept' then 'accepted' else 'declined' end where id=m.id; tid=m.id;
 else raise exception 'forbidden'; end if;
 outj=jsonb_build_object('id',tid,'state','acknowledged');
 insert into public.cz_b1_audit(actor,action,target,reason,correlation) values(p_actor,p_action,tid,why,p_request);
 insert into public.cz_b1_receipts values(p_actor,p_request,p_action,p_payload,outj);
 return outj;
end $$;
revoke all on function public.cz_b1_action(uuid,text,text,jsonb,uuid) from public,anon,authenticated;
revoke all on function public.cz_b1_rate_limit(text) from public,anon,authenticated;
grant execute on function public.cz_b1_action(uuid,text,text,jsonb,uuid) to service_role;
grant execute on function public.cz_b1_rate_limit(text) to service_role;
commit;
