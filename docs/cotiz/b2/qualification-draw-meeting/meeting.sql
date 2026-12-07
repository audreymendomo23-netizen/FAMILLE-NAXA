-- Isolated synthetic fixture: no production, no external services.
insert into public.cz_b1_profiles(id,phone,name,consent_version,verified,organizer,phone_verified) values
 ('11111111-1111-4111-8111-111111111111','fixture-owner','Fixture owner','fixture',true,true,true),
 ('22222222-2222-4222-8222-222222222222','fixture-member','Fixture member','fixture',true,false,true),
 ('77777777-7777-4777-8777-777777777777','fixture-controller','Fixture controller','fixture',true,false,true);
insert into public.cz_b1_groups(id,creator,dossier,state) values ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','{"name":"DRAW meeting fixture","capacity_max":3,"visibility":"private","beneficiary_method":"random"}','active');
insert into public.cz_b1_memberships(group_id,member_id,active) values
 ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111',true),
 ('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',true),
 ('33333333-3333-4333-8333-333333333333','77777777-7777-4777-8777-777777777777',true);
insert into public.cz_b1_mandates(group_id,member_id,role,state) values ('33333333-3333-4333-8333-333333333333','77777777-7777-4777-8777-777777777777','controller','pending');
update public.cz_b1_mandates set state='accepted';
insert into auth.sessions values
 ('44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111'),
 ('44444444-4444-4444-8444-444444444445','22222222-2222-4222-8222-222222222222'),
 ('44444444-4444-4444-8444-444444444446','77777777-7777-4777-8777-777777777777');
insert into public.cz_b1_devices(session_id,member_id,device_id,label) values
 ('44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111','55555555-5555-4555-8555-555555555555','fixture'),
 ('44444444-4444-4444-8444-444444444445','22222222-2222-4222-8222-222222222222','55555555-5555-4555-8555-555555555556','fixture'),
 ('44444444-4444-4444-8444-444444444446','77777777-7777-4777-8777-777777777777','55555555-5555-4555-8555-555555555557','fixture');
set role service_role;
do $$
declare owner_id uuid:='11111111-1111-4111-8111-111111111111'; member_id uuid:='22222222-2222-4222-8222-222222222222'; controller_id uuid:='77777777-7777-4777-8777-777777777777';
 os uuid:='44444444-4444-4444-8444-444444444444'; ms uuid:='44444444-4444-4444-8444-444444444445'; cs uuid:='44444444-4444-4444-8444-444444444446';
 g jsonb:='{"group_id":"33333333-3333-4333-8333-333333333333"}'; c jsonb; cycle_uuid uuid; result jsonb; record_row jsonb; order_rows jsonb; first_order jsonb; req jsonb; method text; blocked boolean; contest_id text; nonce uuid;
begin
 foreach method in array array['physical','assisted'] loop
  result:=public.cz_b2_action(owner_id,os,'b2_cycle_create',g||jsonb_build_object('label','Fixture '||method,'mode','random','amount_xaf',100,'due','2027-04-01'),gen_random_uuid());
  cycle_uuid:=(result->>'id')::uuid;c:=g||jsonb_build_object('cycle_id',cycle_uuid);
  perform public.cz_b2_action(owner_id,os,'b2_parts_set',c||jsonb_build_object('member_id',member_id,'parts',2),gen_random_uuid());
  perform public.cz_b2_action(owner_id,os,'b2_parts_set',c||jsonb_build_object('member_id',controller_id,'parts',1),gen_random_uuid());
  blocked:=false;begin perform public.cz_b2_action(owner_id,os,'b2_cycle_open',c,gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'opening bypass';end if;
  blocked:=false;begin perform public.cz_b2_action(member_id,ms,'b2_draw_freeze',c||'{"reason":"Registre des parts valide en reunion"}',gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'member freeze bypass';end if;
  perform public.cz_b2_action(owner_id,os,'b2_draw_freeze',c||'{"reason":"Registre des parts valide en reunion"}',gen_random_uuid());
  blocked:=false;begin perform public.cz_b2_action(owner_id,os,'b2_parts_set',c||jsonb_build_object('member_id',member_id,'parts',3),gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'frozen shares changed';end if;
  order_rows:=jsonb_build_array(jsonb_build_object('member_id',controller_id,'part_no',1),jsonb_build_object('member_id',member_id,'part_no',2),jsonb_build_object('member_id',member_id,'part_no',1));
  req:=c||jsonb_build_object('draw_method',method,'meeting_date','2026-11-30','reason','Decision verbale fixture','adopted','yes','draw_order',order_rows);
  nonce:=gen_random_uuid();result:=public.cz_b2_action(owner_id,os,'b2_draw_record',req,nonce);if public.cz_b2_action(owner_id,os,'b2_draw_record',req,nonce) is distinct from result then raise exception 'replay changed';end if;
  blocked:=false;begin perform public.cz_b2_action(owner_id,os,'b2_draw_record',req,gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'reroll';end if;
  blocked:=false;begin perform public.cz_b2_action(owner_id,os,'b2_draw_approve',c,gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'self approval';end if;
  -- A member may contest but must not acquire the controller's approval power.
  select draw_record into record_row from public.cz_b2_cycles where id=cycle_uuid;
  blocked:=false;begin perform public.cz_b2_action(member_id,ms,'b2_draw_approve',c,gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'ordinary member approval';end if;
  if (select draw_record from public.cz_b2_cycles where id=cycle_uuid) is distinct from record_row then raise exception 'refused approval changed draw';end if;
  perform public.cz_b2_action(member_id,ms,'b2_draw_contest',c||'{"reason":"Fixture contest"}',gen_random_uuid());
  blocked:=false;begin perform public.cz_b2_action(controller_id,cs,'b2_draw_approve',c,gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'pending dispute bypass';end if;
  select draw_record->'contests'->0->>'id' into contest_id from public.cz_b2_cycles where id=cycle_uuid;
  perform public.cz_b2_action(controller_id,cs,'b2_draw_resolve',c||jsonb_build_object('id',contest_id,'reason','Fixture meeting decision'),gen_random_uuid());
  nonce:=gen_random_uuid();result:=public.cz_b2_action(controller_id,cs,'b2_draw_approve',c,nonce);if public.cz_b2_action(controller_id,cs,'b2_draw_approve',c,nonce) is distinct from result then raise exception 'approval replay changed';end if;
  blocked:=false;begin perform public.cz_b2_action(controller_id,cs,'b2_draw_approve',c,gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'duplicate publication';end if;
  select draw_record into record_row from public.cz_b2_cycles where id=cycle_uuid;
  if record_row->>'state' is distinct from 'official' or jsonb_array_length(record_row->'order')<>3 or record_row->>'adopted_verbally' is distinct from 'true' then raise exception 'publication invalid';end if;
  first_order:=record_row->'order';
  if method='physical' then
   perform public.cz_b2_action(owner_id,os,'b2_draw_rectify',req||jsonb_build_object('draw_order',jsonb_build_array(order_rows->2,order_rows->0,order_rows->1),'reason','Fixture rectification'),gen_random_uuid());
   perform public.cz_b2_action(controller_id,cs,'b2_draw_approve',c,gen_random_uuid());
   if not exists(select 1 from public.cz_b2_cycles z cross join lateral jsonb_array_elements(z.draw_history) hh where z.id=cycle_uuid and hh->'record'->'order'=first_order and hh->'record'->>'state'='official') then raise exception 'history lost';end if;
  end if;
  select draw_record into record_row from public.cz_b2_cycles where id=cycle_uuid;
  if (select jsonb_agg(jsonb_build_object('member_id',tt.member_id,'part_no',tt.part_no) order by tt.position) from public.cz_b2_turns tt where tt.cycle_id=cycle_uuid) is distinct from (select jsonb_agg(jsonb_build_object('member_id',x->>'member_id','part_no',(x->>'part_no')::int) order by n) from jsonb_array_elements(record_row->'order') with ordinality a(x,n)) then raise exception 'order mismatch';end if;
  perform public.cz_b2_action(owner_id,os,'b2_cycle_open',c,gen_random_uuid());
  if method='physical' then
   perform public.cz_b2_action(owner_id,os,'b2_draw_rectify',req||jsonb_build_object('reason','Correction avant remise'),gen_random_uuid());
   blocked:=false;begin perform public.cz_b2_action(controller_id,cs,'b2_turn_remit',c||jsonb_build_object('id',(select id from public.cz_b2_turns where cycle_id=cycle_uuid limit 1),'reason','Refused pending correction'),gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'remit during correction';end if;
   perform public.cz_b2_action(controller_id,cs,'b2_draw_approve',c,gen_random_uuid());
  end if;
  result:=public.cz_b2_action(member_id,ms,'b2_snapshot',g,gen_random_uuid());
  if not exists(select 1 from jsonb_array_elements(result->'cycles') x where x->>'id'=cycle_uuid::text and x->'draw_record'->>'state'='official') then raise exception 'snapshot missing';end if;
  raise notice 'COTIZ_DRAW_INTERNAL_MEETING_%_PASS',upper(method);
 end loop;
 result:=public.cz_b2_action(owner_id,os,'b2_cycle_create',g||jsonb_build_object('label','Fixture cancelled','mode','random','amount_xaf',100,'due','2027-04-01'),gen_random_uuid());cycle_uuid:=(result->>'id')::uuid;c:=g||jsonb_build_object('cycle_id',cycle_uuid);
 perform public.cz_b2_action(owner_id,os,'b2_parts_set',c||jsonb_build_object('member_id',member_id,'parts',1),gen_random_uuid());perform public.cz_b2_action(owner_id,os,'b2_parts_set',c||jsonb_build_object('member_id',controller_id,'parts',1),gen_random_uuid());
 perform public.cz_b2_action(owner_id,os,'b2_draw_freeze',c||'{"reason":"Registre valide en reunion"}',gen_random_uuid());
 perform public.cz_b2_action(owner_id,os,'b2_draw_cancel_request',c||'{"reason":"Annulation adoptee en reunion"}',gen_random_uuid());
 blocked:=false;begin perform public.cz_b2_action(owner_id,os,'b2_draw_cancel_confirm',c,gen_random_uuid());exception when others then blocked:=true;end;if not blocked then raise exception 'self cancel';end if;
 perform public.cz_b2_action(controller_id,cs,'b2_draw_cancel_confirm',c,gen_random_uuid());
 if (select draw_record->>'state' from public.cz_b2_cycles where id=cycle_uuid) is distinct from 'cancelled' then raise exception 'cancellation lost';end if;
 raise notice 'COTIZ_DRAW_INTERNAL_MEETING_CANCELLATION_PASS';
end $$;
reset role;
