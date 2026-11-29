-- Candidate: server-only rate gate, independent transaction before visitor RPC.
begin;
create table naxa_control_private.chat_rate(
 bucket timestamptz not null, scope text not null, count integer not null check(count>0),
 primary key(bucket,scope)
);
alter table naxa_control_private.chat_rate enable row level security;
revoke all on naxa_control_private.chat_rate from public,anon,authenticated,service_role;
create function naxa_control_private.chat_rate_take(p_key text,p_action text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare b timestamptz:=date_trunc('minute',now()); n integer; cap integer;
begin
 if p_key is null or p_key !~ '^[a-f0-9]{64}$' or p_action is null or p_action not in ('start','send','read') then return false; end if;
 cap:=case p_action when 'start' then 3 when 'send' then 15 else 30 end;
 -- Global limit first, limiting number of per-source rows even in distributed abuse.
 insert into naxa_control_private.chat_rate as q(bucket,scope,count) values(b,'global:'||p_action,1)
 on conflict(bucket,scope) do update set count=q.count+1 where q.count<case p_action when 'start' then 60 when 'send' then 300 else 600 end returning count into n;
 if n is null then return false;end if;
 n:=null;
 insert into naxa_control_private.chat_rate as q(bucket,scope,count) values(b,p_action||':'||p_key,1)
 on conflict(bucket,scope) do update set count=q.count+1 where q.count<cap returning count into n;
 if n is null then return false;end if;
 delete from naxa_control_private.chat_rate where bucket<b-interval '10 minutes';
 return true;
end $$;
revoke all on function naxa_control_private.chat_rate_take(text,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.chat_rate_take(text,text) to service_role;
create function public.naxa_control_chat_rate_take(p_key text,p_action text) returns boolean language sql security invoker set search_path=pg_catalog as $$ select naxa_control_private.chat_rate_take(p_key,p_action) $$;
revoke all on function public.naxa_control_chat_rate_take(text,text) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_chat_rate_take(text,text) to service_role;
commit;
