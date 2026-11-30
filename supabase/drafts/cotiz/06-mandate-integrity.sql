-- Candidate only; no hosted migration without separate authorization.
begin;
-- Verification must not survive the loss of proof of phone ownership.
alter table public.cz_b1_profiles add constraint cz_b1_verified_requires_phone check (not verified or phone_verified);
alter table public.cz_b1_profiles add constraint cz_b1_organizer_requires_verified check (not organizer or verified);
create function cotiz_b1_private.guard_mandate() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
declare current_state text;
begin
 if new.state not in ('pending','accepted') then return new; end if;
 if tg_op='UPDATE' then
  if new.group_id<>old.group_id or new.member_id<>old.member_id or new.role<>old.role or new.expires_at is distinct from old.expires_at then raise exception 'forbidden'; end if;
  if old.state=new.state then return new; end if;
  if old.state<>'pending' or new.state<>'accepted' then raise exception 'forbidden';end if;
 end if;
 -- Serialize offers/acceptances, without altering dossier version. Expired mandates remain historical.
 update public.cz_b1_groups set version=version where id=new.group_id returning state into current_state;
 if not found or current_state<>'active' or not exists(select 1 from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=new.group_id and m.member_id=new.member_id and m.active and p.verified and p.phone_verified) then raise exception 'forbidden'; end if;
 if new.expires_at is not null and new.expires_at<=now() then raise exception 'forbidden';end if;
 if exists(select 1 from public.cz_b1_mandates m where m.group_id=new.group_id and m.member_id=new.member_id and m.role=new.role and m.id<>new.id and (m.expires_at is null or m.expires_at>now()) and (m.state='accepted' or (new.state='pending' and m.state='pending'))) then raise exception 'conflict';end if;
 return new;
end $$;
revoke all on function cotiz_b1_private.guard_mandate() from public,anon,authenticated;
grant execute on function cotiz_b1_private.guard_mandate() to service_role;
create trigger cz_b1_mandate_guard before insert or update on public.cz_b1_mandates for each row execute function cotiz_b1_private.guard_mandate();
-- Scope the management register to the organizer and the current group.
do $patch$ declare f text; n text; begin
 f:=pg_get_functiondef('public.cz_b1_action(uuid,text,text,jsonb,uuid)'::regprocedure);
 n:=$s$'mandates',coalesce($s$;
 if strpos(f,n)=0 then raise exception 'unexpected mandate response';end if;
 f:=replace(f,n,$s$'managed_mandates',coalesce((select jsonb_agg(jsonb_build_object('id',mm.id,'group_id',mm.group_id,'member_id',mm.member_id,'role',mm.role,'state',mm.state,'expires_at',mm.expires_at,'effective',mm.state='accepted' and (mm.expires_at is null or mm.expires_at>now()) and exists(select 1 from public.cz_b1_memberships m2 where m2.group_id=mm.group_id and m2.member_id=mm.member_id and m2.active)) order by mm.id) from public.cz_b1_mandates mm join public.cz_b1_groups gg on gg.id=mm.group_id where gg.creator=p_actor and gg.state='active' and u.verified and u.organizer),'[]'::jsonb),
 'mandates',coalesce($s$);
 execute f;
end $patch$;
commit;
