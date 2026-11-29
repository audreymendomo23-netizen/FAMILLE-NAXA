\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000002');
insert into auth.sessions(id,user_id) values('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003'),('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
insert into naxa_control_private.operators(user_id,role_code) values('10000000-0000-4000-8000-000000000003','support'),('10000000-0000-4000-8000-000000000002','finance');
set local role service_role;
do $$ declare t uuid:='30000000-0000-4000-8000-000000000001'; m uuid:='40000000-0000-4000-8000-000000000001'; d jsonb; begin
 d:=public.naxa_control_chat_visitor('start',t,repeat('a',64),'zipple',m,'Bonjour');if jsonb_array_length(d)<>1 then raise exception 'start failed';end if;
 d:=public.naxa_control_chat_visitor('start',t,repeat('a',64),'zipple',m,'Bonjour');if jsonb_array_length(d)<>1 then raise exception 'duplicate';end if;
 begin perform public.naxa_control_chat_visitor('read',t,repeat('b',64),null,null,null);raise exception 'wrong token allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
do $$begin
 begin perform public.naxa_control_chat_visitor('read',gen_random_uuid(),repeat('a',64),null,null,null);raise exception 'anonymous gateway allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_chat_agent('list',null,null,null);raise exception 'anonymous agent allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role authenticated;
do $$ declare t uuid:='30000000-0000-4000-8000-000000000001';d jsonb; begin
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"20000000-0000-4000-8000-000000000002"}',true);
 begin perform public.naxa_control_chat_agent('list',null,null,null);raise exception 'finance allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
 perform set_config('request.jwt.claims','{"aal":"aal1","session_id":"20000000-0000-4000-8000-000000000003"}',true);
 begin perform public.naxa_control_chat_agent('list',null,null,null);raise exception 'aal1 allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"20000000-0000-4000-8000-000000000003"}',true);
 d:=public.naxa_control_chat_agent('list',null,null,null);if jsonb_array_length(d)<>1 then raise exception 'inbox missing';end if;
 d:=public.naxa_control_chat_agent('reply',t,'40000000-0000-4000-8000-000000000002','Bonjour, assistance NAXA');if jsonb_array_length(d)<>2 then raise exception 'reply missing';end if;
end $$;
reset role;
set local role service_role;
do $$declare d jsonb;begin d:=public.naxa_control_chat_visitor('read','30000000-0000-4000-8000-000000000001',repeat('a',64),null,null,null);if jsonb_array_length(d)<>2 or d->1->>'sender'<>'support' then raise exception 'roundtrip failed';end if;end $$;
rollback;
