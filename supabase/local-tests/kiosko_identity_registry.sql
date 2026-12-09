\set ON_ERROR_STOP on
begin;
-- Local synthetic fixture: never run against a live Auth database.
update auth.users set raw_app_meta_data='{"naxa_platform_admin":true}' where id='91000000-0000-0000-0000-000000000001';
insert into auth.users(id,email,raw_app_meta_data) values
('91000000-0000-0000-0000-000000000091','synthetic1@invalid.example','{"kiosko_internal":true,"must_change_password":true,"control_client_request":"99000000-0000-0000-0000-000000000091"}'),
('91000000-0000-0000-0000-000000000092','synthetic2@invalid.example','{"kiosko_internal":true,"must_change_password":true,"control_client_request":"99000000-0000-0000-0000-000000000092"}');
insert into kiosko_private.identity_activation(request_id,user_id,org_id,stem) values
('99000000-0000-0000-0000-000000000091','91000000-0000-0000-0000-000000000091','92000000-0000-0000-0000-000000000001','DEMO'),
('99000000-0000-0000-0000-000000000092','91000000-0000-0000-0000-000000000092','92000000-0000-0000-0000-000000000001','DEMO');
do $test$
declare a uuid:='91000000-0000-0000-0000-000000000001';s uuid:='97000000-0000-0000-0000-000000000001';o uuid:='92000000-0000-0000-0000-000000000001';u uuid:='91000000-0000-0000-0000-000000000091';v uuid:='91000000-0000-0000-0000-000000000092';p uuid:='99000000-0000-0000-0000-000000000091';q uuid:='99000000-0000-0000-0000-000000000092';r jsonb;op uuid;
begin
 if kiosko_private.identity_prepare(a,gen_random_uuid(),p,'DEMO') is not null then raise exception 'foreign session';end if;
 r:=kiosko_private.identity_prepare(a,s,p,'DEMO');if r->>'identifier'<>'KS-DEMO' then raise exception 'alias allocation';end if;
 r:=kiosko_private.identity_prepare(a,s,q,'DEMO');if r->>'identifier'<>'KS-DEMO2' then raise exception 'alias collision';end if;
 if kiosko_private.identity_issue(a,s,p,v,o,'KS-DEMO',repeat('a',64)) then raise exception 'subject substitution';end if;
 if not kiosko_private.identity_issue(a,s,p,u,o,'KS-DEMO',repeat('a',64)) then raise exception 'issue denied';end if;
 if not kiosko_private.identity_issue(a,s,q,v,o,'KS-DEMO2',repeat('b',64)) then raise exception 'issue denied';end if;
 for i in 1..5 loop if kiosko_private.identity_exchange('KS-DEMO2',repeat('c',64),repeat('d',64)) then raise exception 'bad code accepted';end if;end loop;
 if kiosko_private.identity_issue(a,s,q,v,o,'KS-DEMO2',repeat('e',64)) or kiosko_private.identity_exchange('KS-DEMO2',repeat('b',64),repeat('d',64)) then raise exception 'attempt counter reset';end if;
 if not kiosko_private.identity_exchange('KS-DEMO',repeat('a',64),repeat('f',64)) then raise exception 'exchange failed';end if;
 if kiosko_private.identity_exchange('KS-DEMO',repeat('a',64),repeat('e',64)) then raise exception 'code replay';end if;
 r:=kiosko_private.identity_reserve(repeat('f',64),'KS-DEMO2');if r->>'error'<>'IDENTIFIER_UNAVAILABLE' then raise exception 'collision not denied';end if;
 r:=kiosko_private.identity_reserve(repeat('f',64),'KS-NEW');op:=(r->>'operation')::uuid;
 if r->>'userId'<>u::text or op is null or kiosko_private.identity_reserve(repeat('f',64),'KS-OTHER') is not null then raise exception 'ticket replay';end if;
 if kiosko_private.identity_finish(op) then raise exception 'unproved rotation accepted';end if;
 perform kiosko_private.identity_review(op);
 update auth.users set raw_app_meta_data=raw_app_meta_data||jsonb_build_object('must_change_password',false,'kiosko_first_use_attempt',op::text,'kiosko_identifier','KS-NEW') where id=u;
 if not kiosko_private.identity_finish(op) then raise exception 'verified completion failed';end if;
 if not exists(select 1 from kiosko_private.identity_aliases where identifier='KS-DEMO' and retired) then raise exception 'old alias not retired';end if;
end;
$test$;
-- Simulate stale and fresh sessions only after the verified registry commit.
insert into auth.sessions(id,user_id,created_at) values
('97000000-0000-0000-0000-000000000091','91000000-0000-0000-0000-000000000091',clock_timestamp()-interval '1 hour'),
('97000000-0000-0000-0000-000000000092','91000000-0000-0000-0000-000000000091',clock_timestamp()+interval '1 second'),
('97000000-0000-0000-0000-000000000093','91000000-0000-0000-0000-000000000092',clock_timestamp());
do $guard$
begin
 perform set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000091',true);
 perform set_config('request.jwt.claims','{"session_id":"97000000-0000-0000-0000-000000000091"}',true);
 if kiosko_private.identity_ready() then raise exception 'stale session accepted';end if;
 perform set_config('request.jwt.claims','{"session_id":"97000000-0000-0000-0000-000000000092"}',true);
 if not kiosko_private.identity_ready() then raise exception 'fresh verified session denied';end if;
 perform set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000092',true);
 perform set_config('request.jwt.claims','{"session_id":"97000000-0000-0000-0000-000000000093"}',true);
 if kiosko_private.identity_ready() then raise exception 'unactivated user accepted';end if;
end;
$guard$;
set role authenticated;
do $test$ begin
 begin perform kiosko_private.identity_exchange('KS-DEMO',repeat('a',64),repeat('b',64));raise exception 'public activation access';exception when insufficient_privilege then null;end;
end; $test$;
reset role;
rollback;
