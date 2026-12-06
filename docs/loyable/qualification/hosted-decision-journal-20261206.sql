-- Hosted SQL qualification, synthetic identities only; all writes rolled back.
do $journal_test$
declare o uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); au uuid:=gen_random_uuid(); oo uuid:=gen_random_uuid(); aa uuid:=gen_random_uuid(); aau uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); dd uuid:=gen_random_uuid(); st uuid:=gen_random_uuid(); st2 uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); u2 uuid:=gen_random_uuid(); ev uuid:=gen_random_uuid(); ev2 uuid:=gen_random_uuid(); p jsonb; r jsonb; h jsonb; suffix text:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
begin
 if exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal and n.nspname='auth' and c.relname='users') then raise exception 'unexpected auth triggers';end if;
 begin
  insert into auth.users(id) values(au),(aau);
  insert into public.ly_auth_orgs(id,name) values(o,'LOYABLE journal fixture '||suffix),(oo,'LOYABLE journal foreign '||suffix);
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values
  (a,au,'LY-J'||suffix,lower('journal-'||suffix)||'@example.invalid',o,'Fixture owner','owner',false,true,true,'{}'),
  (aa,aau,'LY-K'||suffix,lower('foreign-'||suffix)||'@example.invalid',oo,'Fixture foreign owner','owner',false,true,true,'{}');
  insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(d,a,gen_random_uuid(),gen_random_uuid(),d::text),(dd,aa,gen_random_uuid(),gen_random_uuid(),dd::text);
  if public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_history','{}') is not null then raise exception 'unentitled history';end if;
  if not public.ly_bill_free_activate(a,o) or not public.ly_bill_free_activate(aa,oo) then raise exception 'FREE activation';end if;
  if public.ly_arch_workspace(a,o,d,'architecture_site_create',jsonb_build_object('event_id',st,'name','Fixture site'))->>'ok' is distinct from 'true' or public.ly_arch_workspace(aa,oo,dd,'architecture_site_create',jsonb_build_object('event_id',st2,'name','Foreign site'))->>'ok' is distinct from 'true' then raise exception 'FREE site';end if;
  if public.ly_property_workspace(a,o,d,'create_unit',jsonb_build_object('event_id',u,'site_id',st,'label','Fixture unit'))->>'ok' is distinct from 'true' or public.ly_property_workspace(aa,oo,dd,'create_unit',jsonb_build_object('event_id',u2,'site_id',st2,'label','Foreign unit'))->>'ok' is distinct from 'true' then raise exception 'FREE unit';end if;
  p:=jsonb_build_object('event_id',ev,'kind','unit','record_id',u,'decision','approved','site_id',st,'record_date',null,'amount',null);
  r:=public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_record',p);
  if r->>'saved' is distinct from 'true' or r->>'event_id' is distinct from ev::text or r->>'created_at' is null then raise exception 'approval';end if;
  if public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_record',p) is distinct from r then raise exception 'idempotence';end if;
  if public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_record',p||'{"decision":"dismissed"}'::jsonb) is not null then raise exception 'event collision';end if;
  if public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_record',p||jsonb_build_object('event_id',gen_random_uuid(),'amount',1000)) is not null then raise exception 'snapshot tampering';end if;
  if public.ly_n6_owner_decision_journal(aa,oo,dd,'n6_owner_decision_record',p) is not null or public.ly_n6_owner_decision_journal(a,o,dd,'n6_owner_decision_history','{}') is not null then raise exception 'cross org/device';end if;
  if public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_history',jsonb_build_object('site_id',st2)) is not null then raise exception 'foreign site';end if;
  r:=public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_record',p||jsonb_build_object('event_id',ev2,'decision','dismissed'));
  if r->>'saved' is distinct from 'true' then raise exception 'dismissal';end if;
  h:=public.ly_n6_owner_decision_journal(a,o,d,'n6_owner_decision_history',jsonb_build_object('site_id',st,'offset',0));
  if jsonb_array_length(h->'rows') is distinct from 2 or h->>'has_more' is distinct from 'false' or not exists(select 1 from jsonb_array_elements(h->'rows') x where x->>'event_id'=ev::text and x->>'decision'='approved' and x->>'actor_label'='Fixture owner' and x->>'site_label'='Fixture site') or not exists(select 1 from jsonb_array_elements(h->'rows') x where x->>'event_id'=ev2::text and x->>'decision'='dismissed') then raise exception 'history persistence';end if;
  if jsonb_array_length(public.ly_n6_owner_decision_journal(aa,oo,dd,'n6_owner_decision_history','{}')->'rows') is distinct from 0 then raise exception 'foreign history leak';end if;
  if public.ly_bill_active(o) or exists(select 1 from public.ly_property_payment where org_id=o) or exists(select 1 from public.ly_property_lease where org_id=o) then raise exception 'unwanted execution';end if;
  raise exception using errcode='P9001',message='LOYABLE journal synthetic rollback';
 exception when sqlstate 'P9001' then null;end;
 if exists(select 1 from public.ly_auth_orgs where id in(o,oo)) or exists(select 1 from auth.users where id in(au,aau)) or exists(select 1 from public.ly_n6_owner_decision_review where org_id in(o,oo)) then raise exception 'fixture rollback failed';end if;
end $journal_test$;
select 'LOYABLE_HOSTED_DECISION_JOURNAL_SQL_PASS' as proof;
