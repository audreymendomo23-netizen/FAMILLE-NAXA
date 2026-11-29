\set ON_ERROR_STOP on
begin;
set local role service_role;
do $$begin
 for i in 1..3 loop if not public.naxa_control_chat_rate_take(repeat('c',64),'start') then raise exception 'valid quota rejected';end if;end loop;
 if public.naxa_control_chat_rate_take(repeat('c',64),'start') then raise exception 'quota exceeded';end if;
 if not public.naxa_control_chat_rate_take(repeat('d',64),'start') then raise exception 'source isolation';end if;
 if public.naxa_control_chat_rate_take('bad','start') then raise exception 'invalid key';end if;
end $$;
reset role;
set local role anon;
do $$begin begin perform public.naxa_control_chat_rate_take(repeat('c',64),'start');raise exception 'anon allowed';exception when insufficient_privilege then null;end;end $$;
rollback;
