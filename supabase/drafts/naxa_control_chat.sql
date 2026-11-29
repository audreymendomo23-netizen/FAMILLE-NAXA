-- Qualification candidate. No public visitor RPC grants. Gateway must authenticate,
-- verify anti-abuse and keep its service credential server-side before activation.
begin;
create table naxa_control_private.chat_threads(
 id uuid primary key, token_digest bytea not null,
 product text not null check(product ~ '^[a-z0-9-]{1,40}$'),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 updated_at timestamptz not null default now()
);
create table naxa_control_private.chat_messages(
 id uuid primary key, thread_id uuid not null references naxa_control_private.chat_threads(id) on delete cascade,
 sender text not null check(sender in ('visitor','support')),
 actor uuid references auth.users(id),
 body text not null check(length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 check((sender='support')=(actor is not null))
);
create index chat_message_thread_idx on naxa_control_private.chat_messages(thread_id,created_at,id);
alter table naxa_control_private.chat_threads enable row level security;
alter table naxa_control_private.chat_messages enable row level security;
revoke all on naxa_control_private.chat_threads,naxa_control_private.chat_messages from public,anon,authenticated;
create function naxa_control_private.chat_transcript(p_thread uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'sender',sender,'body',body,'created_at',created_at) order by created_at,id),'[]'::jsonb)
 from naxa_control_private.chat_messages where thread_id=p_thread
$$;
create function naxa_control_private.chat_add(p_thread uuid,p_message uuid,p_body text,p_sender text,p_actor uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare existing naxa_control_private.chat_messages%rowtype;
begin
 if p_message is null or length(coalesce(btrim(p_body),'')) not between 1 and 2000 then raise exception 'CHAT_INVALID' using errcode='22023'; end if;
 perform 1 from naxa_control_private.chat_threads where id=p_thread and expires_at>now() for update;
 if not found then raise exception 'CHAT_DENIED' using errcode='42501';end if;
 select * into existing from naxa_control_private.chat_messages where id=p_message;
 if found then
 if existing.thread_id<>p_thread or existing.sender<>p_sender or existing.actor is distinct from p_actor or existing.body<>btrim(p_body) then raise exception 'CHAT_CONFLICT' using errcode='22023';end if;
 else
 if (select count(*) from naxa_control_private.chat_messages where thread_id=p_thread)>=200 then raise exception 'CHAT_LIMIT' using errcode='22023';end if;
 insert into naxa_control_private.chat_messages(id,thread_id,sender,actor,body) values(p_message,p_thread,p_sender,p_actor,btrim(p_body));
 update naxa_control_private.chat_threads set updated_at=now() where id=p_thread;
 end if;
 return naxa_control_private.chat_transcript(p_thread);
end $$;
create function naxa_control_private.chat_visitor(p_action text,p_thread uuid,p_token text,p_product text,p_message uuid,p_body text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_thread is null or p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'CHAT_DENIED' using errcode='42501';end if;
 if p_action='start' then
 if p_product is null or p_product !~ '^[a-z0-9-]{1,40}$' then raise exception 'CHAT_INVALID' using errcode='22023';end if;
 insert into naxa_control_private.chat_threads(id,token_digest,product) values(p_thread,sha256(convert_to(p_token,'UTF8')),p_product) on conflict(id) do nothing;
 end if;
 if not exists(select 1 from naxa_control_private.chat_threads where id=p_thread and token_digest=sha256(convert_to(p_token,'UTF8')) and expires_at>now()) then raise exception 'CHAT_DENIED' using errcode='42501';end if;
 if p_action='start' or p_action='send' then return naxa_control_private.chat_add(p_thread,p_message,p_body,'visitor',null);
 elsif p_action='read' then return naxa_control_private.chat_transcript(p_thread);
 else raise exception 'CHAT_INVALID' using errcode='22023';end if;
end $$;
create function naxa_control_private.chat_agent(p_action text,p_thread uuid,p_message uuid,p_body text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'support' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_action='list' then return coalesce((select jsonb_agg(to_jsonb(t) order by t.updated_at desc) from
 (select id,product,updated_at from naxa_control_private.chat_threads where expires_at>now() order by updated_at desc limit 100)t),'[]'::jsonb);end if;
 if not exists(select 1 from naxa_control_private.chat_threads where id=p_thread and expires_at>now()) then raise exception 'CHAT_DENIED' using errcode='42501';end if;
 if p_action='read' then return naxa_control_private.chat_transcript(p_thread);
 elsif p_action='reply' then return naxa_control_private.chat_add(p_thread,p_message,p_body,'support',auth.uid());
 else raise exception 'CHAT_INVALID' using errcode='22023';end if;
end $$;
revoke all on function naxa_control_private.chat_transcript(uuid),naxa_control_private.chat_add(uuid,uuid,text,text,uuid),naxa_control_private.chat_visitor(text,uuid,text,text,uuid,text),naxa_control_private.chat_agent(text,uuid,uuid,text) from public,anon,authenticated,service_role;
grant usage on schema naxa_control_private to service_role;
grant execute on function naxa_control_private.chat_visitor(text,uuid,text,text,uuid,text) to service_role;
grant execute on function naxa_control_private.chat_agent(text,uuid,uuid,text) to authenticated;
create function public.naxa_control_chat_visitor(p_action text,p_thread uuid,p_token text,p_product text,p_message uuid,p_body text) returns jsonb language sql security invoker set search_path=pg_catalog as $$ select naxa_control_private.chat_visitor(p_action,p_thread,p_token,p_product,p_message,p_body) $$;
create function public.naxa_control_chat_agent(p_action text,p_thread uuid,p_message uuid,p_body text) returns jsonb language sql security invoker set search_path=pg_catalog as $$ select naxa_control_private.chat_agent(p_action,p_thread,p_message,p_body) $$;
revoke all on function public.naxa_control_chat_visitor(text,uuid,text,text,uuid,text),public.naxa_control_chat_agent(text,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_chat_visitor(text,uuid,text,text,uuid,text) to service_role;
grant execute on function public.naxa_control_chat_agent(text,uuid,uuid,text) to authenticated;
commit;
