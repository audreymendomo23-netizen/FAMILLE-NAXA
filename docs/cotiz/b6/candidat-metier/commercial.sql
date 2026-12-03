-- Candidate only. CDC §§25–26. Quote baseline, not payment or entitlement activation.
begin;
create function public.cz_b6_quote(p_actor uuid,p_session uuid,p_group uuid,p_months int) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare n bigint; offer text; monthly int; cap int;
begin
 if public.cz_b1_session_valid(p_actor,p_session) is not true or not exists(select 1 from public.cz_b1_groups g join public.cz_b1_profiles p on p.id=p_actor where g.id=p_group and g.state='active' and p.verified and (g.creator=p_actor or exists(select 1 from public.cz_b1_mandates m join public.cz_b1_memberships mm on mm.group_id=m.group_id and mm.member_id=m.member_id and mm.active where m.group_id=g.id and m.member_id=p_actor and m.role in ('president','treasurer') and m.state='accepted' and (m.expires_at is null or m.expires_at>now())))) then raise exception 'forbidden';end if;
 if p_months is null or p_months not in (1,12) then raise exception 'unsupported_package';end if;
 select count(*) into n from public.cz_b1_memberships where group_id=p_group and active;
 select v.offer,v.monthly,v.cap into offer,monthly,cap from (values ('decouverte',0,5),('essentiel',1000,10),('standard',2000,25),('confort',3500,50),('premium',6000,100),('association',10000,250)) v(offer,monthly,cap) where v.cap>=n order by v.cap limit 1;
 if not found then return jsonb_build_object('offer','federation','active_members',n,'months',p_months,'amount_xaf',null,'state','quote_required');end if;
 return jsonb_build_object('offer',offer,'active_members',n,'capacity',cap,'months',p_months,'amount_xaf',case when p_months=12 then monthly*102/10 else monthly end,'state','indicative_quote');
end $body$;
create table public.cz_b6_referral_codes(
 owner_id uuid primary key references public.cz_b1_profiles(id),
 token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),
 revoked_at timestamptz
);
create table public.cz_b6_referrals(
 referred_id uuid primary key references public.cz_b1_profiles(id),
 referrer_id uuid not null references public.cz_b1_profiles(id),
 created_at timestamptz not null default now(),
 check(referred_id<>referrer_id)
);
alter table public.cz_b6_referral_codes enable row level security;
alter table public.cz_b6_referrals enable row level security;
revoke all on public.cz_b6_referral_codes,public.cz_b6_referrals from public,anon,authenticated;
grant select,insert,update on public.cz_b6_referral_codes to service_role;
grant select,insert on public.cz_b6_referrals to service_role;
-- Internal candidate: immutable attribution only. No rewards or entitlement grants.
create function public.cz_b6_referral(p_actor uuid,p_session uuid,p_action text,p_code text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare owner uuid; prior uuid; digest text;
begin
 if public.cz_b1_session_valid(p_actor,p_session) is not true or not exists(select 1 from public.cz_b1_profiles where id=p_actor) then raise exception 'unauthorized';end if;
 if p_action='revoke' then
  update public.cz_b6_referral_codes set revoked_at=coalesce(revoked_at,now()) where owner_id=p_actor;
  return jsonb_build_object('state','revoked');
 end if;
 if p_code is null or p_code !~ '^[0-9a-f]{64}$' then raise exception 'invalid_code';end if;
 digest:=encode(sha256(convert_to(p_code,'UTF8')),'hex');
 if p_action='create' then
  insert into public.cz_b6_referral_codes(owner_id,token_hash) values(p_actor,digest)
  on conflict(owner_id) do update set token_hash=excluded.token_hash,revoked_at=null;
  return jsonb_build_object('state','registered');
 elsif p_action='attribute' then
  select owner_id into owner from public.cz_b6_referral_codes where token_hash=digest and revoked_at is null for share;
  if not found or owner=p_actor then raise exception 'forbidden';end if;
  insert into public.cz_b6_referrals(referred_id,referrer_id) values(p_actor,owner) on conflict(referred_id) do nothing;
  select referrer_id into prior from public.cz_b6_referrals where referred_id=p_actor;
  if prior is distinct from owner then raise exception 'already_attributed';end if;
  return jsonb_build_object('state','attributed','reward','not_awarded');
 else raise exception 'unknown_action';end if;
end $body$;
revoke all on function public.cz_b6_quote(uuid,uuid,uuid,int),public.cz_b6_referral(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.cz_b6_quote(uuid,uuid,uuid,int),public.cz_b6_referral(uuid,uuid,text,text) to service_role;
commit;
