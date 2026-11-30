begin;
create function cotiz_b1_private.enforce_membership_capacity() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $guard$
declare max_text text; group_state text; active_count bigint;
begin
 if not new.active then return new; end if;
 if tg_op='UPDATE' then
  if old.active and old.group_id=new.group_id and old.member_id=new.member_id then return new; end if;
 end if;
 -- A group-row write serializes competing admissions, including at stricter isolation levels.
 update public.cz_b1_groups set version=version where id=new.group_id
 returning dossier->>'capacity_max',state into max_text,group_state;
 if not found or group_state is distinct from 'active' then raise exception 'forbidden'; end if;
 if exists(select 1 from public.cz_b1_memberships m where m.group_id=new.group_id and m.member_id=new.member_id and m.active) then return new; end if;
 if max_text is null or max_text !~ '^[1-9][0-9]{0,9}$' then raise exception 'invalid capacity'; end if;
 select count(*) into active_count from public.cz_b1_memberships m where m.group_id=new.group_id and m.active;
 if active_count>=max_text::bigint then raise exception 'capacity exceeded'; end if;
 return new;
end $guard$;
revoke all on function cotiz_b1_private.enforce_membership_capacity() from public,anon,authenticated;
grant execute on function cotiz_b1_private.enforce_membership_capacity() to service_role;
create trigger cz_b1_capacity_guard before insert or update of active,group_id,member_id on public.cz_b1_memberships
for each row execute function cotiz_b1_private.enforce_membership_capacity();

do $patch$
declare f text; needle text; replacement text;
begin
 f:=pg_get_functiondef('public.cz_b1_action(uuid,text,text,jsonb,uuid)'::regprocedure);
 needle:=$s$where (u.verified and x.creator=p_actor) or (u.verified and exists(select 1 from public.cz_b1_memberships mm where mm.group_id=x.id and mm.member_id=p_actor and mm.active))$s$;
 replacement:=$s$where x.state<>'suspended' and u.verified and (x.creator=p_actor or exists(select 1 from public.cz_b1_memberships mm where mm.group_id=x.id and mm.member_id=p_actor and mm.active))$s$;
 if strpos(f,needle)=0 then raise exception 'unexpected action definition'; end if;
 f:=replace(f,needle,replacement);
 needle:=$s$'invites',coalesce($s$;
 replacement:=$s$'suspended_history',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'name',x.dossier->>'name','state',x.state,'read_only',true)) from public.cz_b1_groups x where x.state='suspended' and u.verified and (x.creator=p_actor or exists(select 1 from public.cz_b1_memberships mm where mm.group_id=x.id and mm.member_id=p_actor and mm.active))), '[]'::jsonb),
 'invites',coalesce($s$;
 if strpos(f,needle)=0 then raise exception 'unexpected invitations definition'; end if;
 f:=replace(f,needle,replacement);
 needle:=$s$case when u.verified then to_jsonb(i)$s$;
 if strpos(f,needle)=0 then raise exception 'unexpected invite visibility'; end if;
 f:=replace(f,needle,$s$case when u.verified and x.state='active' then to_jsonb(i)$s$);
 execute f;
 f:=pg_get_functiondef('public.cz_b1_extended(uuid,text,uuid,text,jsonb,uuid)'::regprocedure);
 needle:=$s$'rules',gg.dossier->>'rules'$s$;
 if strpos(f,needle)=0 then raise exception 'unexpected join visibility'; end if;
 f:=replace(f,needle,$s$'rules',case when gg.state='active' then gg.dossier->>'rules' else null end$s$);
 execute f;
end $patch$;
commit;
