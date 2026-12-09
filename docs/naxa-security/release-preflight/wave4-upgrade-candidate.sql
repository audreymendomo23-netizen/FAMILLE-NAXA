-- Reviewed candidate ONLY: cumulative wave4 + BULK1 SQL functions. Exact baseline 3ec62894f84801bbb7ce10608515ceece3105fb1. No live execution.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SELECT pg_advisory_xact_lock(hashtext('naxa-security-wave4-upgrade'));
DO $guard$
BEGIN
 IF to_regprocedure('sec_private.overtime_activity_notify()') IS NOT NULL OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.sec_erp_events'::regclass AND tgname='activity_overtime') THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: overtime notification already exists'; END IF;
 IF to_regprocedure('public.sec_contract_budget(uuid,uuid,uuid)') IS NOT NULL THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: budget already exists'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.sec_access_audit'::regclass AND conname='sec_access_audit_operation_check' AND contype='c' AND convalidated AND pg_get_constraintdef(oid) LIKE '%presence_qr_consume%' AND pg_get_constraintdef(oid) NOT LIKE '%attendance_pointer_record%') THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: access audit constraint'; END IF;
 IF to_regprocedure('public.sec_attendance_record(uuid,uuid,uuid,uuid,text,jsonb)') IS NOT NULL OR to_regprocedure('sec_private.attendance_record(uuid,uuid,uuid,uuid,text,jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: attendance record already exists'; END IF;
 IF to_regprocedure('public.sec_contract_assignments(uuid,uuid,uuid)') IS NOT NULL OR to_regprocedure('public.sec_attendance_pointer(uuid,uuid)') IS NOT NULL THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: assignment or pointer already exists'; END IF;
 IF to_regprocedure('public.sec_presence_overtime(uuid,uuid,text,uuid,uuid,jsonb)') IS NOT NULL OR to_regprocedure('sec_private.presence_overtime(uuid,uuid,text,uuid,uuid,jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: overtime already exists'; END IF;
 IF to_regprocedure('public.sec_presence_period(uuid,uuid,timestamptz,timestamptz)') IS NOT NULL THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: presence period already exists'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.erp_action(uuid,uuid,uuid,text,uuid,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef=true AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_sec_private_erp_action$
declare r text;old public.sec_erp_events%rowtype;h text;out jsonb;sh public.sec_shifts%rowtype;w public.sec_work_orders%rowtype;m public.sec_maintenance_details%rowtype;agent uuid;dev uuid;st timestamptz;en timestamptz;label_value text;diag text;amount bigint;next_state text;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_event is null or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'denied' using errcode='42501';end if;
 if p_op in ('shift_create','shift_cancel','maintenance_assign','maintenance_review') and r not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
 h:=encode(sha256(convert_to(p_detail::text,'UTF8')),'hex');perform pg_advisory_xact_lock(hashtextextended(p_event::text,9));
 select * into old from public.sec_erp_events where id=p_event;
 if found then
  if old.organization_id<>p_org or old.site_id<>p_site or old.actor_id<>auth.uid() or old.operation<>p_op or old.target_id is distinct from p_target or old.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;return old.receipt;
 end if;
 if p_op='shift_create' then
  if p_target is not null or p_detail-'agent_id'-'label'-'starts_at'-'ends_at'<>'{}'::jsonb then raise exception 'invalid shift' using errcode='22023';end if;
  agent:=(p_detail->>'agent_id')::uuid;st:=(p_detail->>'starts_at')::timestamptz;en:=(p_detail->>'ends_at')::timestamptz;label_value:=trim(coalesce(p_detail->>'label',''));
  if st is null or en is null or st<now()-interval '1 minute' or en<=st or en-st>interval '24 hours' or length(label_value) not between 1 and 120 then raise exception 'invalid schedule' using errcode='22023';end if;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships x using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and x.active and x.role in ('owner','manager','operator')) then raise exception 'agent denied' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||agent::text,10));
  if exists(select 1 from public.sec_shifts where organization_id=p_org and agent_id=agent and state<>'cancelled' and starts_at<en and ends_at>st) then raise exception 'shift overlap' using errcode='23505';end if;
  insert into public.sec_shifts(id,organization_id,site_id,agent_id,created_by,label,starts_at,ends_at) values(p_event,p_org,p_site,agent,auth.uid(),label_value,st,en);
  out:=jsonb_build_object('target_id',p_event,'state','planned');
 elsif p_op in ('shift_accept','shift_complete','shift_cancel') then
  if p_detail<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  select * into sh from public.sec_shifts where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'shift denied' using errcode='42501';end if;
  if p_op='shift_accept' and sh.agent_id=auth.uid() and sh.state='planned' and now()<sh.ends_at then next_state:='accepted';
  elsif p_op='shift_complete' and sh.agent_id=auth.uid() and sh.state='accepted' and now()>=sh.ends_at then next_state:='completed';
  elsif p_op='shift_cancel' and sh.state in ('planned','accepted') then next_state:='cancelled';
  else raise exception 'invalid shift transition' using errcode='22023';end if;
  update public.sec_shifts set state=next_state where id=sh.id;out:=jsonb_build_object('target_id',sh.id,'state',next_state,'attendance_certified',false);
 elsif p_op in ('maintenance_assign','maintenance_start','maintenance_complete','maintenance_review') then
  select * into w from public.sec_work_orders where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'order denied' using errcode='42501';end if;
  select * into m from public.sec_maintenance_details where order_id=w.id for update;
  if p_op='maintenance_assign' then
   if w.state<>'requested' or m.order_id is not null or p_detail-'device_id'-'technician_id'-'scheduled_at'<>'{}'::jsonb then raise exception 'invalid assignment' using errcode='22023';end if;
   dev:=(p_detail->>'device_id')::uuid;agent:=(p_detail->>'technician_id')::uuid;st:=(p_detail->>'scheduled_at')::timestamptz;
   if st is null or st<now()-interval '1 minute' or not exists(select 1 from public.sec_devices where id=dev and organization_id=p_org and site_id=p_site) or not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships x using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and x.active and x.role in ('owner','manager','operator')) then raise exception 'assignment denied' using errcode='42501';end if;
   insert into public.sec_maintenance_details(order_id,organization_id,site_id,device_id,technician_id,scheduled_at) values(w.id,p_org,p_site,dev,agent,st);
   update public.sec_work_orders set state='assigned' where id=w.id;next_state:='assigned';
  elsif p_op='maintenance_start' and w.state='assigned' and m.technician_id=auth.uid() and p_detail='{}'::jsonb then
   update public.sec_work_orders set state='in_progress' where id=w.id;next_state:='in_progress';
  elsif p_op='maintenance_complete' and w.state='in_progress' and m.technician_id=auth.uid() and m.completed_at is null and p_detail-'diagnosis'-'cost_fcfa'='{}'::jsonb then
   diag:=trim(coalesce(p_detail->>'diagnosis',''));if length(diag) not between 1 and 1000 or jsonb_typeof(p_detail->'cost_fcfa') is distinct from 'number' or (p_detail->>'cost_fcfa') !~ '^[0-9]+$' then raise exception 'invalid completion' using errcode='22023';end if;
   amount:=(p_detail->>'cost_fcfa')::bigint;
   if amount not between 0 and 100000000 then raise exception 'invalid cost' using errcode='22023';end if;
   update public.sec_maintenance_details set diagnosis=diag,cost_fcfa=amount,completed_at=now() where order_id=w.id;next_state:='pending_review';
  elsif p_op='maintenance_review' and w.state='in_progress' and m.completed_at is not null and m.reviewer_id is null and m.technician_id<>auth.uid() and p_detail='{}'::jsonb then
   update public.sec_maintenance_details set reviewer_id=auth.uid(),reviewed_at=now() where order_id=w.id;
   update public.sec_work_orders set state='completed' where id=w.id;next_state:='completed';
  else raise exception 'invalid maintenance transition' using errcode='22023';end if;
  out:=jsonb_build_object('target_id',w.id,'state',next_state,'device_certified',false);
 else raise exception 'unknown operation' using errcode='22023';end if;
 out:=out||jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op);
 insert into public.sec_erp_events(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),p_op,p_target,h,out);return out;
end $old_sec_private_erp_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: sec_private.erp_action'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.catalog_action(uuid,uuid,uuid,text,uuid,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef=true AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_sec_private_catalog_action$
declare k text;row public.sec_business_catalog%rowtype;old public.sec_business_catalog_events%rowtype;h text;v jsonb;delta bigint;parent uuid;member uuid;device uuid;d1 date;d2 date;money bigint;minimum_value bigint;
begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
 if p_event is null or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'invalid request' using errcode='22023';end if;
 h:=encode(sha256(convert_to(jsonb_build_array(p_target,p_detail)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,271));
 select * into old from public.sec_business_catalog_events where id=p_event;
 if found then
  if old.organization_id<>p_org or old.site_id<>p_site or old.actor_id<>auth.uid() or old.operation<>p_op or old.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
  return old.receipt;
 end if;
 -- Serialize catalog dependency changes and inventory movements per site.
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,272));
 if p_op='create' then
  k:=p_detail->>'kind';
  if p_target is not null or k is null or k not in ('customer','contract','team','asset','part','partner','access_profile') or p_detail-'kind'-'label'-'reference'-'parent_id'-'member_id'-'device_id'-'valid_from'-'valid_until'-'amount_fcfa'-'minimum'<>'{}'::jsonb then raise exception 'invalid catalog' using errcode='22023';end if;
  parent:=(p_detail->>'parent_id')::uuid;member:=(p_detail->>'member_id')::uuid;device:=(p_detail->>'device_id')::uuid;d1:=(p_detail->>'valid_from')::date;d2:=(p_detail->>'valid_until')::date;money:=(p_detail->>'amount_fcfa')::bigint;minimum_value:=coalesce((p_detail->>'minimum')::bigint,0);
  if k='contract' and (d1 is null or d2 is null or money is null or not exists(select 1 from public.sec_business_catalog c where c.id=parent and c.organization_id=p_org and c.site_id=p_site and c.kind='customer' and c.state='active')) then raise exception 'contract customer or dates invalid' using errcode='22023';end if;
  if k='team' and not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=member and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'member denied' using errcode='42501';end if;
  if k='partner' and (d1 is null or d2 is null) then raise exception 'partner authorization dates required' using errcode='22023';end if;
  insert into public.sec_business_catalog(id,organization_id,site_id,kind,label,reference,parent_id,member_id,device_id,valid_from,valid_until,amount_fcfa,minimum,created_by)
  values(p_event,p_org,p_site,k,trim(p_detail->>'label'),p_detail->>'reference',parent,member,device,d1,d2,money,minimum_value,auth.uid()) returning * into row;
 elsif p_op in ('archive','stock_move') then
  select * into row from public.sec_business_catalog where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'target denied' using errcode='42501';end if;
  if row.state<>'active' then raise exception 'inactive target' using errcode='22023';end if;
  if p_op='archive' then
   if p_detail<>'{}'::jsonb or (row.kind='part' and row.quantity<>0) or exists(select 1 from public.sec_business_catalog where parent_id=row.id and state='active') then raise exception 'active dependencies or stock' using errcode='22023';end if;
   update public.sec_business_catalog set state='archived' where id=row.id returning * into row;
  else
   if row.kind<>'part' or p_detail-'delta'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'delta') is distinct from 'number' or (p_detail->>'delta') !~ '^-?[0-9]+$' or length(trim(coalesce(p_detail->>'reason',''))) not between 1 and 200 then raise exception 'invalid stock movement' using errcode='22023';end if;
   delta:=(p_detail->>'delta')::bigint;
   if delta=0 or delta not between -100000000 and 100000000 or row.quantity+delta not between 0 and 100000000 then raise exception 'stock unavailable' using errcode='22023';end if;
   update public.sec_business_catalog set quantity=quantity+delta where id=row.id returning * into row;
  end if;
 else raise exception 'unknown operation' using errcode='22023';end if;
 v:=jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'target_id',row.id,'kind',row.kind,'state',row.state,'quantity',row.quantity,'below_minimum',row.kind='part' and row.quantity<=row.minimum,'physical_access',false);
 insert into public.sec_business_catalog_events(id,organization_id,site_id,actor_id,operation,target_id,delta,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),p_op,row.id,delta,h,v);return v;
end $old_sec_private_catalog_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: sec_private.catalog_action'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.service_action(uuid,uuid,uuid,text,uuid,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef=true AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_sec_private_service_action$
declare r text; prev public.sec_service_action_log%rowtype; h text; out jsonb; q public.sec_module_requests%rowtype; p public.sec_payment_receipts%rowtype; plan_name text; period_name text; price bigint; b bytea; digest_value text; snapshot public.sec_preference_snapshots%rowtype; prefs jsonb; starts timestamptz; ends timestamptz; target_role text; device uuid;
begin
 r:=sec_private.field_role(p_org,p_site);
 if r is null or r not in ('owner','manager','operator') or p_event is null or p_operation is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>360000 then raise exception 'denied' using errcode='42501';end if;
 if p_operation in ('site_member','subscription','integration_revoke') and r<>'owner' then raise exception 'owner required' using errcode='42501';end if;
 h:=encode(sha256(convert_to(p_detail::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,2));
 select * into prev from public.sec_service_action_log where id=p_event;
 if found then
  if prev.organization_id<>p_org or prev.site_id<>p_site or prev.actor_id<>auth.uid() or prev.operation<>p_operation or prev.target_id is distinct from p_target or prev.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
  return prev.receipt;
 end if;
 case p_operation
 when 'site_member' then
  if p_detail-'enabled'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'enabled') is distinct from 'boolean' or length(trim(coalesce(p_detail->>'reason',''))) not between 1 and 500 or p_target=auth.uid() then raise exception 'invalid assignment' using errcode='22023';end if;
  select role into target_role from public.sec_memberships where organization_id=p_org and user_id=p_target and active for update;
  if not found or target_role='owner' then raise exception 'target denied' using errcode='42501';end if;
  insert into public.sec_site_memberships(organization_id,site_id,user_id,active) values(p_org,p_site,p_target,(p_detail->>'enabled')::boolean)
  on conflict(organization_id,site_id,user_id) do update set active=excluded.active;
  insert into public.sec_site_admin_log(organization_id,site_id,actor_id,target_id,enabled,reason) values(p_org,p_site,auth.uid(),p_target,(p_detail->>'enabled')::boolean,trim(p_detail->>'reason'));
  out:=jsonb_build_object('target_id',p_target,'state',case when (p_detail->>'enabled')::boolean then 'assigned' else 'revoked' end);
 when 'subscription' then
  if p_detail-'plan'-'period'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  plan_name:=p_detail->>'plan';period_name:=p_detail->>'period';
  price:=case plan_name when 'Essentiel' then case period_name when 'monthly' then 5000 when 'annual' then 60000 end when 'Business' then case period_name when 'monthly' then 20000 when 'annual' then 200000 end when 'Professional' then case period_name when 'monthly' then 50000 when 'annual' then 500000 end end;
  if price is null then raise exception 'invalid plan' using errcode='22023';end if;
  select * into q from public.sec_module_requests where request_id=p_target and organization_id=p_org and site_id=p_site and reporter_id=auth.uid() and kind='payment' for update;
  if not found then raise exception 'request denied' using errcode='42501';end if;
  select * into p from public.sec_payment_receipts where organization_id=p_org and site_id=p_site and channel=q.payload->>'channel' and reference=q.payload->>'reference' and amount_fcfa=price and amount_fcfa=(q.payload->>'amount_fcfa')::bigint and provider_confirmed_at<=now() for update;
  if not found then raise exception 'unmatched receipt' using errcode='22023';end if;
  -- One paid timeline per organization; never charge each Business/Professional site separately.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text,3));
  select greatest(now(),coalesce(max(ends_at),now())) into starts from public.sec_subscriptions where organization_id=p_org;
  -- Keep previously paid periods immutable; a different plan starts only at the next boundary.
  ends:=starts+case period_name when 'monthly' then interval '1 month' else interval '1 year' end;
  insert into public.sec_subscriptions(id,organization_id,site_id,receipt_id,request_id,plan,period,starts_at,ends_at) values(p_event,p_org,p_site,p.id,q.request_id,plan_name,period_name,starts,ends);
  out:=jsonb_build_object('target_id',p_target,'state','allocated','plan',plan_name,'starts_at',starts,'ends_at',ends);
 when 'evidence_store' then
  if p_target is not null or p_detail-'reference'-'digest'-'base64'<>'{}'::jsonb or coalesce(p_detail->>'reference','') !~ '^[A-Za-z0-9._-]{1,80}$' or coalesce(p_detail->>'digest','') !~ '^[a-f0-9]{64}$' or coalesce(p_detail->>'base64','') !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid evidence' using errcode='22023';end if;
  b:=decode(p_detail->>'base64','base64');digest_value:=encode(sha256(b),'hex');
  if octet_length(b) not between 1 and 262144 or digest_value<>p_detail->>'digest' then raise exception 'digest mismatch' using errcode='22023';end if;
  insert into public.sec_evidence_files(id,organization_id,site_id,owner_id,reference,digest,size_bytes) values(p_event,p_org,p_site,auth.uid(),p_detail->>'reference',digest_value,octet_length(b));
  insert into sec_private.evidence_content values(p_event,b);
  out:=jsonb_build_object('target_id',p_event,'state','stored','digest',digest_value);
 when 'snapshot_create' then
  if p_target is not null or p_detail<>'{}'::jsonb then raise exception 'invalid snapshot' using errcode='22023';end if;
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into prefs from public.sec_preferences where organization_id=p_org and site_id=p_site and user_id=auth.uid();
  digest_value:=encode(sha256(convert_to(prefs::text,'UTF8')),'hex');
  insert into public.sec_preference_snapshots(id,organization_id,site_id,user_id,digest,preferences) values(p_event,p_org,p_site,auth.uid(),digest_value,prefs);
  out:=jsonb_build_object('target_id',p_event,'state','saved','digest',digest_value);
 when 'snapshot_restore' then
  if p_detail<>'{"confirm":true}'::jsonb then raise exception 'confirmation required' using errcode='22023';end if;
  select * into snapshot from public.sec_preference_snapshots where id=p_target and organization_id=p_org and site_id=p_site and user_id=auth.uid();
  if not found then raise exception 'snapshot denied' using errcode='42501';end if;
  if snapshot.digest<>encode(sha256(convert_to(snapshot.preferences::text,'UTF8')),'hex') then raise exception 'digest mismatch' using errcode='22023';end if;
  delete from public.sec_preferences where organization_id=p_org and site_id=p_site and user_id=auth.uid();
  insert into public.sec_preferences(organization_id,site_id,user_id,key,value) select p_org,p_site,auth.uid(),key,value from jsonb_each_text(snapshot.preferences);
  out:=jsonb_build_object('target_id',p_target,'state','preferences_restored','digest',snapshot.digest);
 when 'integration_revoke' then
  if p_detail-'device_id'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  device:=(p_detail->>'device_id')::uuid;
  update sec_private.gateway_bindings set enabled=false where gateway_id=p_target and device_id=device and organization_id=p_org and site_id=p_site;
  if not found then raise exception 'binding denied' using errcode='42501';end if;
  out:=jsonb_build_object('target_id',p_target,'state','revoked','device_id',device);
 else raise exception 'unknown action' using errcode='22023';
 end case;
 out:=out||jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_operation);
 insert into public.sec_service_action_log(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),p_operation,p_target,h,out);
 return out;
end $old_sec_private_service_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: sec_private.service_action'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.visitor_lifecycle(uuid,uuid,text,uuid,uuid,text,uuid)') AND l.lanname='plpgsql' AND p.prosecdef=true AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_sec_private_visitor_lifecycle$
declare r text;reg public.sec_service_register%rowtype;prior public.sec_service_action_log%rowtype;why text;h text;v jsonb;next_id uuid;n int;revoked int:=0;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') then raise exception 'denied' using errcode='42501';end if;
 if p_op='list' and p_register is null and p_event is null and p_reason is null then
  with batch as(select s.id,s.reference,s.recorded_at,s.recorded_at+make_interval(mins=>(s.details->>'duration_minutes')::integer) as expires_at,s.cancelled_at,
   (select l.direction from public.sec_passage_logs l where l.organization_id=p_org and l.site_id=p_site and l.register_id=s.id order by l.sequence desc limit 1) as last_direction
   from public.sec_service_register s where s.organization_id=p_org and s.site_id=p_site and s.kind='visitor' and (r in ('owner','manager') or s.reporter_id=auth.uid()) and (p_after is null or s.id>p_after) order by s.id limit 101),
  page as(select b.*,case when b.last_direction='entry' then 'inside' when b.cancelled_at is not null then 'cancelled' when b.last_direction='exit' then 'exited' when b.expires_at<=now() then 'expired' else 'expected' end as state from batch b order by b.id limit 100)
  select coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from page x),'[]'::jsonb),(select count(*) from batch),(select id from page order by id desc limit 1) into v,n,next_id;
  return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'rows',v,'next',case when n>100 then next_id end,'can_cancel',r in ('owner','manager'),'physical_access',false);
 elsif p_op='history' and p_register is not null and p_event is null and p_reason is null and p_after is null then
  if not exists(select 1 from public.sec_service_register where id=p_register and organization_id=p_org and site_id=p_site and kind='visitor' and (r in ('owner','manager') or reporter_id=auth.uid())) then raise exception 'register denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.sequence desc),'[]'::jsonb) into v from (select id,actor_id,direction,sequence,created_at from public.sec_passage_logs where register_id=p_register and organization_id=p_org and site_id=p_site order by sequence desc limit 100)x;
  return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'register_id',p_register,'rows',v,'physical_access',false);
 elsif p_op='cancel' and p_register is not null and p_event is not null and p_after is null then
  if r not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
  why:=trim(coalesce(p_reason,''));if length(why) not between 1 and 500 or why ~ '[[:cntrl:]]' then raise exception 'reason required' using errcode='22023';end if;
  h:=encode(sha256(convert_to(why,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended(p_event::text,11));
  select * into prior from public.sec_service_action_log where id=p_event;
  if found then
   if prior.organization_id<>p_org or prior.site_id<>p_site or prior.actor_id<>auth.uid() or prior.operation<>'visitor_cancel' or prior.target_id<>p_register or prior.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
   return prior.receipt;
  end if;
  select * into reg from public.sec_service_register where id=p_register and organization_id=p_org and site_id=p_site and kind='visitor' for update;
  if not found then raise exception 'register denied' using errcode='42501';end if;
  if reg.cancelled_at is not null then raise exception 'already cancelled' using errcode='23505';end if;
  update public.sec_service_register set cancelled_at=clock_timestamp(),cancelled_by=auth.uid() where id=reg.id returning * into reg;
  update public.sec_visit_passes set revoked_at=clock_timestamp() where organization_id=p_org and site_id=p_site and register_id=reg.id and used_at is null and revoked_at is null;
  get diagnostics revoked=row_count;
  v:=jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'event_id',p_event,'register_id',reg.id,'state','cancelled','revoked_passes',revoked,'cancelled_at',reg.cancelled_at,'physical_access',false);
  insert into public.sec_service_action_log(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),'visitor_cancel',reg.id,h,v);
  return v;
 else raise exception 'invalid operation' using errcode='22023';end if;
end $old_sec_private_visitor_lifecycle$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: sec_private.visitor_lifecycle'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.field_action(uuid,uuid,uuid,text,uuid,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef=true AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_sec_private_field_action$
declare role_name text; prior public.sec_field_events%rowtype; receipt jsonb; current_state text; next_state text; reason text; target uuid; agent uuid; points text[]; idx integer; p public.sec_patrols%rowtype; reg public.sec_service_register%rowtype; last_direction text; who uuid; record_id uuid; st timestamptz; en timestamptz;
begin
 role_name:=sec_private.field_role(p_org,p_site);
 if role_name is null or role_name not in ('owner','manager','operator') or auth.uid() is null or p_event is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'field denied' using errcode='42501';end if;
 -- Serialize same actor event ID even across concurrent requests.
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,0));
 select * into prior from public.sec_field_events where id=p_event;
 if found then
  if prior.actor_id<>auth.uid() or prior.organization_id<>p_org or prior.site_id<>p_site or prior.operation<>p_operation or prior.target_id is distinct from p_target or prior.detail<>p_detail then raise exception 'event conflict' using errcode='23505';end if;
  return prior.result;
 end if;
 reason:=trim(coalesce(p_detail->>'reason',''));
 if p_operation not in ('patrol_create') and (length(reason) not between 1 and 500 or reason ~ '[[:cntrl:]]') then raise exception 'reason required' using errcode='22023';end if;
 if p_operation in ('incident','work','attendance','patrol_create','patrol_review','patrol_cancel','patrol_replace','safety_ack','safety_close') and role_name not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
 if p_operation in ('incident','work','attendance') then
  if p_detail - 'reason' - 'next' <> '{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  next_state:=p_detail->>'next';
  if p_operation='incident' then
   select state into current_state from public.sec_incidents where id=p_target and organization_id=p_org and site_id=p_site and priority<>'P1' for update;
   if not found then raise exception 'incident unavailable' using errcode='42501';end if;
   if not coalesce((current_state,next_state) in (('new','review'),('review','confirmed'),('confirmed','assigned'),('assigned','in_progress'),('in_progress','resolved'),('resolved','closed'),('closed','reopened'),('reopened','review')),false) then raise exception 'invalid transition' using errcode='22023';end if;
   update public.sec_incidents set state=next_state where id=p_target;
  elsif p_operation='work' then
   select state into current_state from public.sec_work_orders where id=p_target and organization_id=p_org and site_id=p_site for update;
   if not found then raise exception 'work unavailable' using errcode='42501';end if;
   if not coalesce((current_state,next_state) in (('requested','assigned'),('requested','cancelled'),('assigned','in_progress'),('assigned','cancelled'),('in_progress','completed')),false) then raise exception 'invalid transition' using errcode='22023';end if;
   update public.sec_work_orders set state=next_state where id=p_target;
  else
   select state,reporter_id into current_state,who from public.sec_attendance_drafts where id=p_target and organization_id=p_org and site_id=p_site for update;
   if not found or who=auth.uid() then raise exception 'attendance review denied' using errcode='42501';end if;
   if current_state<>'pending_review' or next_state is null or next_state not in ('reviewed','rejected') then raise exception 'invalid review' using errcode='22023';end if;
   update public.sec_attendance_drafts set state=next_state where id=p_target;
  end if;
  receipt:=jsonb_build_object('target_id',p_target,'state',next_state);
 elsif p_operation='patrol_create' then
  if p_target is not null or p_detail-'label'-'agent_id'-'checkpoints'-'starts_at'-'ends_at'<>'{}'::jsonb or jsonb_typeof(p_detail->'checkpoints') is distinct from 'array' then raise exception 'invalid patrol' using errcode='22023';end if;
  agent:=(p_detail->>'agent_id')::uuid;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'agent unavailable' using errcode='42501';end if;
  select array_agg(trim(value)) into points from jsonb_array_elements_text(p_detail->'checkpoints');
  if coalesce(cardinality(points),0) not between 1 and 30 or exists(select 1 from unnest(points) t(v) where length(v) not between 1 and 120 or v ~ '[[:cntrl:]]') or (select count(distinct v) from unnest(points) t(v))<>cardinality(points) then raise exception 'invalid checkpoints' using errcode='22023';end if;
  st:=(p_detail->>'starts_at')::timestamptz;en:=(p_detail->>'ends_at')::timestamptz;
  if (st is null)<>(en is null) or (st is not null and (st<now()-interval '1 minute' or en<=st or en-st>interval '24 hours')) then raise exception 'invalid patrol window' using errcode='22023';end if;
  insert into public.sec_patrols(organization_id,site_id,agent_id,created_by,label,checkpoints,starts_at,ends_at) values(p_org,p_site,agent,auth.uid(),trim(p_detail->>'label'),points,st,en) returning id into target;
  receipt:=jsonb_build_object('target_id',target,'state','planned');
 elsif p_operation='patrol_replace' then
  if p_detail-'reason'-'agent_id'<>'{}'::jsonb then raise exception 'invalid replacement' using errcode='22023';end if;
  select * into p from public.sec_patrols where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'patrol denied' using errcode='42501';end if;
  agent:=(p_detail->>'agent_id')::uuid;
  if p.state<>'planned' or (p.ends_at is not null and p.ends_at<=now()) or agent=p.agent_id or not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'invalid replacement' using errcode='22023';end if;
  update public.sec_patrols set agent_id=agent where id=p.id;
  receipt:=jsonb_build_object('target_id',p.id,'state','planned','previous_agent_id',p.agent_id,'agent_id',agent);
 elsif p_operation='patrol_anomaly' then
  if p_detail-'reason'<>'{}'::jsonb then raise exception 'invalid anomaly' using errcode='22023';end if;
  select * into p from public.sec_patrols where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found or (role_name='operator' and p.agent_id<>auth.uid()) then raise exception 'patrol denied' using errcode='42501';end if;
  if p.state not in ('planned','running','submitted') then raise exception 'patrol closed' using errcode='22023';end if;
  receipt:=jsonb_build_object('target_id',p.id,'state',p.state,'anomaly_recorded',true);
 elsif p_operation in ('patrol_start','patrol_check','patrol_submit','patrol_review','patrol_cancel') then
  if p_detail-'reason'-(case when p_operation='patrol_check' then 'index' else 'reason' end)<>'{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  select * into p from public.sec_patrols where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'patrol denied' using errcode='42501';end if;
  if p_operation in ('patrol_start','patrol_check','patrol_submit') and p.agent_id<>auth.uid() then raise exception 'agent required' using errcode='42501';end if;
  if p_operation='patrol_start' and p.state='planned' and (p.starts_at is null or now()>=p.starts_at and now()<p.ends_at) then next_state:='running';
  elsif p_operation='patrol_check' and p.state='running' then
   idx:=(p_detail->>'index')::integer;
   if idx is null or idx<1 or idx>cardinality(p.checkpoints) or idx<>(select count(*)+1 from public.sec_patrol_checks where patrol_id=p.id) then raise exception 'checkpoint order' using errcode='22023';end if;
   insert into public.sec_patrol_checks(organization_id,site_id,patrol_id,checkpoint_index,agent_id,note) values(p_org,p_site,p.id,idx,auth.uid(),reason);
   next_state:='running';
  elsif p_operation='patrol_submit' and p.state='running' and (select count(*) from public.sec_patrol_checks where patrol_id=p.id)=cardinality(p.checkpoints) then next_state:='submitted';
  elsif p_operation='patrol_review' and p.state='submitted' and p.agent_id<>auth.uid() then next_state:='reviewed';
  elsif p_operation='patrol_cancel' and p.state in ('planned','running','submitted') then next_state:='cancelled';
  else raise exception 'invalid patrol transition' using errcode='22023';end if;
  update public.sec_patrols set state=next_state,started_at=case when p_operation='patrol_start' then now() else started_at end,submitted_at=case when p_operation='patrol_submit' then now() else submitted_at end,reviewed_at=case when p_operation='patrol_review' then now() else reviewed_at end,reviewed_by=case when p_operation='patrol_review' then auth.uid() else reviewed_by end where id=p.id;
  receipt:=jsonb_build_object('target_id',p.id,'state',next_state,'manual_checkpoints_only',true,'late',p.ends_at is not null and now()>p.ends_at);
 elsif p_operation='passage' then
  if p_detail-'reason'-'direction'<>'{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  select * into reg from public.sec_service_register where id=p_target and organization_id=p_org and site_id=p_site and kind in ('visitor','vehicle') for update;
  if not found then raise exception 'register unavailable' using errcode='42501';end if;
  next_state:=p_detail->>'direction';
  select direction into last_direction from public.sec_passage_logs where register_id=reg.id order by sequence desc limit 1;
  if next_state is null or next_state not in ('entry','exit') or (next_state='entry' and last_direction is not distinct from 'entry') or (next_state='exit' and last_direction is distinct from 'entry') then raise exception 'invalid passage sequence' using errcode='22023';end if;
  if next_state='entry' and (reg.cancelled_at is not null or now()>reg.recorded_at+make_interval(mins=>(reg.details->>'duration_minutes')::integer)) then raise exception 'visit period expired' using errcode='22023';end if;
  insert into public.sec_passage_logs(organization_id,site_id,register_id,actor_id,direction) values(p_org,p_site,reg.id,auth.uid(),next_state) returning id into record_id;
  receipt:=jsonb_build_object('target_id',reg.id,'state',next_state,'record_id',record_id,'physical_access',false);
 elsif p_operation='safety_report' then
  if p_target is not null or p_detail-'reason'<>'{}'::jsonb then raise exception 'invalid safety report' using errcode='22023';end if;
  insert into public.sec_internal_safety(organization_id,site_id,reporter_id,detail) values(p_org,p_site,auth.uid(),reason) returning id into target;
  receipt:=jsonb_build_object('target_id',target,'state','reported','external_dispatch',false);
 elsif p_operation in ('safety_ack','safety_close') then
  if p_detail-'reason'<>'{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  select state,reporter_id into current_state,who from public.sec_internal_safety where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found or who=auth.uid() then raise exception 'review denied' using errcode='42501';end if;
  if p_operation='safety_ack' and current_state='reported' then next_state:='acknowledged';
  elsif p_operation='safety_close' and current_state='acknowledged' then next_state:='closed';
  else raise exception 'invalid safety transition' using errcode='22023';end if;
  update public.sec_internal_safety set state=next_state where id=p_target;
  receipt:=jsonb_build_object('target_id',p_target,'state',next_state,'external_dispatch',false);
 else raise exception 'unsupported operation' using errcode='22023';end if;
 receipt:=receipt||jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_operation);
 insert into public.sec_field_events(id,organization_id,site_id,actor_id,operation,target_id,detail,result) values(p_event,p_org,p_site,auth.uid(),p_operation,p_target,p_detail,receipt);
 return receipt;
end $old_sec_private_field_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: sec_private.field_action'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.case_action(uuid,uuid,uuid,uuid,text,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef=true AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_sec_private_case_action$
declare r text;i public.sec_incidents%rowtype;n public.sec_incident_notes%rowtype;msg text;dest text;target uuid;evidence uuid;prev public.sec_service_action_log%rowtype;h text;out jsonb;actor_allowed boolean;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_event is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>2048 then raise exception 'denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,8));
 select * into i from public.sec_incidents where id=p_case and organization_id=p_org and site_id=p_site for update;
 if not found then raise exception 'case denied' using errcode='42501';end if;
 actor_allowed:=r in ('owner','manager') or coalesce(i.reporter_id=auth.uid() or i.assignee_id=auth.uid(),false);
 if not actor_allowed then raise exception 'case denied' using errcode='42501';end if;
 h:=encode(sha256(convert_to(p_detail::text,'UTF8')),'hex');
 select * into prev from public.sec_service_action_log where id=p_event;
 if found then
  if prev.organization_id<>p_org or prev.site_id<>p_site or prev.actor_id<>auth.uid() or prev.operation<>'case_'||p_op or prev.target_id<>p_case or prev.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;return prev.receipt;
 end if;
 msg:=trim(coalesce(p_detail->>'note',''));if length(msg) not between 1 and 500 or msg ~ '[[:cntrl:]]' then raise exception 'note required' using errcode='22023';end if;
 dest:=i.state;
 if p_op='assignment' then
  if r not in ('owner','manager') or i.state not in ('confirmed','assigned','in_progress','waiting_information','waiting_third_party') or p_detail-'note'-'assignee_id'<>'{}'::jsonb then raise exception 'assignment denied' using errcode='42501';end if;
  target:=(p_detail->>'assignee_id')::uuid;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=target and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'assignee denied' using errcode='42501';end if;
  if i.state='confirmed' then dest:='assigned';end if;
  update public.sec_incidents set assignee_id=target,state=dest where id=i.id;
 elsif p_op='transition' then
  if p_detail-'note'-'next'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  dest:=p_detail->>'next';
  if not coalesce((i.state,dest) in (('new','review'),('review','confirmed'),('assigned','in_progress'),('in_progress','waiting_information'),('in_progress','waiting_third_party'),('waiting_information','in_progress'),('waiting_third_party','in_progress'),('in_progress','resolved'),('resolved','closed'),('closed','reopened'),('reopened','review')),false) then raise exception 'invalid transition' using errcode='22023';end if;
  if r not in ('owner','manager') and (i.assignee_id is distinct from auth.uid() or dest not in ('in_progress','waiting_information','waiting_third_party','resolved')) then raise exception 'manager required' using errcode='42501';end if;
  -- Critical source remains read-only in this candidate: no action may suppress the alarm.
  if i.priority='P1' then raise exception 'critical case requires separate qualified procedure' using errcode='42501';end if;
  update public.sec_incidents set state=dest,resolved_at=case when dest='resolved' then now() when dest='reopened' then null else resolved_at end,closure_reason=case when dest='closed' then msg when dest='reopened' then null else closure_reason end where id=i.id;
 elsif p_op='evidence' then
  if p_detail-'note'-'evidence_id'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  evidence:=(p_detail->>'evidence_id')::uuid;
  if not exists(select 1 from public.sec_evidence_files f where f.id=evidence and f.organization_id=p_org and f.site_id=p_site and f.owner_id=auth.uid()) then raise exception 'evidence denied' using errcode='42501';end if;
 elsif p_op='comment' then
  if p_detail-'note'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
 else raise exception 'unknown operation' using errcode='22023';end if;
 insert into public.sec_incident_notes(id,organization_id,site_id,incident_id,actor_id,kind,note,evidence_id,old_state,new_state) values(p_event,p_org,p_site,p_case,auth.uid(),p_op,msg,evidence,i.state,dest);
 out:=jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'case_id',p_case,'operation',p_op,'state',dest);
 insert into public.sec_service_action_log(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),'case_'||p_op,p_case,h,out);
 return out;
end $old_sec_private_case_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: sec_private.case_action'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('public.sec_site_report(uuid,uuid,timestamptz,timestamptz)') AND l.lanname='plpgsql' AND p.prosecdef=false AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_public_sec_site_report$
declare out jsonb;
begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') then raise exception 'report denied' using errcode='42501';end if;
 if p_start is null or p_end is null or p_end<=p_start or p_end-p_start>interval '366 days' or p_end>now()+interval '1 minute' then raise exception 'invalid period' using errcode='22023';end if;
 select jsonb_build_object('organization_id',p_org,'site_id',p_site,'start',p_start,'end',p_end,'generated_at',now(),
 'incidents',(select jsonb_build_object('total',count(*),'open',count(*) filter(where state<>'closed'),'critical',count(*) filter(where priority='P1'),'closed',count(*) filter(where state='closed')) from public.sec_incidents where organization_id=p_org and site_id=p_site and occurred_at>=p_start and occurred_at<p_end),
 'attendance',(select jsonb_build_object('total',count(*),'reviewed',count(*) filter(where state='reviewed'),'rejected',count(*) filter(where state='rejected'),'pending',count(*) filter(where state='pending_review')) from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'patrols',(select jsonb_build_object('total',count(*),'reviewed',count(*) filter(where state='reviewed'),'running',count(*) filter(where state='running'),'overdue',count(*) filter(where state in ('planned','running') and ends_at<now()),'anomalies',(select count(*) from public.sec_field_events e where e.organization_id=p_org and e.site_id=p_site and e.operation='patrol_anomaly' and e.created_at>=p_start and e.created_at<p_end)) from public.sec_patrols where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'work',(select jsonb_build_object('total',count(*),'completed',count(*) filter(where state='completed'),'open',count(*) filter(where state not in ('completed','cancelled'))) from public.sec_work_orders where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'passages',(select jsonb_build_object('entries',count(*) filter(where direction='entry'),'exits',count(*) filter(where direction='exit')) from public.sec_passage_logs where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'warnings',(select count(*) from public.sec_observation_alerts where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'fire_source_events',(select count(*) from public.sec_fire_events where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'devices',(select jsonb_build_object('total',count(*),'recent_contact',count(*) filter(where observed_at between now()-interval '120 seconds' and now()),'unknown_contact',count(*) filter(where observed_at is null or observed_at<now()-interval '120 seconds' or observed_at>now())) from public.sec_devices where organization_id=p_org and site_id=p_site),
 'audit_events',(select count(*) from public.sec_audit_timeline where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'shifts',(select jsonb_build_object('total',count(*),'accepted',count(*) filter(where state='accepted'),'completed',count(*) filter(where state='completed'),'cancelled',count(*) filter(where state='cancelled')) from public.sec_shifts where organization_id=p_org and site_id=p_site and starts_at>=p_start and starts_at<p_end),
 'maintenance',(select jsonb_build_object('reviewed',count(*),'reviewed_cost_fcfa',coalesce(sum(cost_fcfa),0)) from public.sec_maintenance_details where organization_id=p_org and site_id=p_site and reviewed_at>=p_start and reviewed_at<p_end),
 'safety',(select jsonb_build_object('total',count(*),'closed',count(*) filter(where state='closed')) from public.sec_internal_safety where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'visitor_passes',(select jsonb_build_object('issued',count(*),'used',count(*) filter(where used_at is not null),'revoked',count(*) filter(where revoked_at is not null)) from public.sec_visit_passes where organization_id=p_org and site_id=p_site and issued_at>=p_start and issued_at<p_end),
 'confirmed_payments',(select jsonb_build_object('count',count(*),'amount_fcfa',coalesce(sum(amount_fcfa),0)) from public.sec_payment_receipts where organization_id=p_org and site_id=p_site and provider_confirmed_at>=p_start and provider_confirmed_at<p_end),
 'subscriptions',(select jsonb_build_object('active_at_end',count(*) filter(where starts_at<=p_end and ends_at>p_end),'started',count(*) filter(where starts_at>=p_start and starts_at<p_end)) from public.sec_subscriptions where organization_id=p_org and site_id=p_site),
 'register',(select jsonb_build_object('visitors',count(*) filter(where kind='visitor'),'vehicles',count(*) filter(where kind='vehicle'),'partners',count(*) filter(where kind='partner'),'compatibility',count(*) filter(where kind='compatibility')) from public.sec_service_register where organization_id=p_org and site_id=p_site and recorded_at>=p_start and recorded_at<p_end),
 'visible_support_cases',(select count(*) from public.sec_support_cases where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'personal_notifications',(select count(*) from public.sec_activity_notifications where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'diagnostics',(select jsonb_build_object('total',count(*),'completed',count(*) filter(where state='completed'),'expired_or_overdue',count(*) filter(where state='expired' or (state in ('requested','authorized') and expires_at<=now()))) from public.sec_diagnostic_requests where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'fire_states',(select jsonb_build_object('alarm',count(*) filter(where source_state='alarm'),'prealarm',count(*) filter(where source_state='prealarm'),'evacuation',count(*) filter(where source_state='evacuation'),'fault',count(*) filter(where source_state='fault'),'restored',count(*) filter(where source_state='restored')) from public.sec_fire_events where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'telemetry',(select jsonb_build_object('total',count(*),'online',count(*) filter(where status='online'),'offline',count(*) filter(where status='offline'),'fault',count(*) filter(where status='fault')) from public.sec_device_observations where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'geofences_created',(select count(*) from public.sec_geofences where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'personal_evidence',(select count(*) from public.sec_evidence_files where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'personal_media_grants',(select count(*) from public.sec_media_grants where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end)
 ) into out;
 return out;
end $old_public_sec_site_report$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: public.sec_site_report'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('public.sec_org_report(uuid,timestamptz,timestamptz)') AND l.lanname='plpgsql' AND p.prosecdef=false AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_public_sec_org_report$
declare reports jsonb; totals jsonb; sites_count integer;
begin
 if p_start is null or p_end is null or p_end<=p_start or p_end-p_start>interval '366 days' or p_end>now()+interval '1 minute' then raise exception 'invalid period' using errcode='22023';end if;
 select coalesce(jsonb_agg(public.sec_site_report(p_org,s.id,p_start,p_end)||jsonb_build_object('site_name',s.name) order by s.id),'[]'::jsonb) into reports
 from public.sec_sites s where s.organization_id=p_org and sec_private.field_role(p_org,s.id) in ('owner','manager');
 sites_count:=jsonb_array_length(reports);
 if sites_count=0 then raise exception 'report denied' using errcode='42501';end if;
 select jsonb_build_object('incidents_total',sum((x->'incidents'->>'total')::bigint),'incidents_open',sum((x->'incidents'->>'open')::bigint),'incidents_closed',sum((x->'incidents'->>'closed')::bigint),'attendance_total',sum((x->'attendance'->>'total')::bigint),'patrols_total',sum((x->'patrols'->>'total')::bigint),'work_open',sum((x->'work'->>'open')::bigint),'devices_total',sum((x->'devices'->>'total')::bigint),'warnings',sum((x->>'warnings')::bigint),'fire_source_events',sum((x->>'fire_source_events')::bigint),
 'shifts_total',sum((x->'shifts'->>'total')::bigint),'maintenance_reviewed',sum((x->'maintenance'->>'reviewed')::bigint),'maintenance_cost_fcfa',sum((x->'maintenance'->>'reviewed_cost_fcfa')::bigint),
 'safety_total',sum((x->'safety'->>'total')::bigint),'visitor_passes_issued',sum((x->'visitor_passes'->>'issued')::bigint),
 'confirmed_payments_count',sum((x->'confirmed_payments'->>'count')::bigint),'confirmed_payments_fcfa',sum((x->'confirmed_payments'->>'amount_fcfa')::bigint),
 'active_subscriptions',sum((x->'subscriptions'->>'active_at_end')::bigint),'audit_events_visible',sum((x->>'audit_events')::bigint),
 'incidents_critical',sum((x->'incidents'->>'critical')::bigint),
 'attendance_reviewed',sum((x->'attendance'->>'reviewed')::bigint),'attendance_rejected',sum((x->'attendance'->>'rejected')::bigint),'attendance_pending',sum((x->'attendance'->>'pending')::bigint),
 'patrols_reviewed',sum((x->'patrols'->>'reviewed')::bigint),'patrols_running',sum((x->'patrols'->>'running')::bigint),'patrols_overdue',sum((x->'patrols'->>'overdue')::bigint),'patrol_anomalies',sum((x->'patrols'->>'anomalies')::bigint),
 'work_total',sum((x->'work'->>'total')::bigint),'work_completed',sum((x->'work'->>'completed')::bigint),
 'passages_entries',sum((x->'passages'->>'entries')::bigint),'passages_exits',sum((x->'passages'->>'exits')::bigint),
 'devices_recent_contact',sum((x->'devices'->>'recent_contact')::bigint),'devices_unknown_contact',sum((x->'devices'->>'unknown_contact')::bigint),
 'shifts_accepted',sum((x->'shifts'->>'accepted')::bigint),'shifts_completed',sum((x->'shifts'->>'completed')::bigint),'shifts_cancelled',sum((x->'shifts'->>'cancelled')::bigint),
 'safety_closed',sum((x->'safety'->>'closed')::bigint),'visitor_passes_used',sum((x->'visitor_passes'->>'used')::bigint),'visitor_passes_revoked',sum((x->'visitor_passes'->>'revoked')::bigint),
 'subscriptions_started',sum((x->'subscriptions'->>'started')::bigint),
 'register_visitors',sum((x->'register'->>'visitors')::bigint),'register_vehicles',sum((x->'register'->>'vehicles')::bigint),'register_partners',sum((x->'register'->>'partners')::bigint),'register_compatibility',sum((x->'register'->>'compatibility')::bigint),
 'visible_support_cases',sum((x->>'visible_support_cases')::bigint),'personal_notifications',sum((x->>'personal_notifications')::bigint)) || jsonb_build_object(
 'diagnostics_total',sum((x->'diagnostics'->>'total')::bigint),'diagnostics_completed',sum((x->'diagnostics'->>'completed')::bigint),'diagnostics_expired_or_overdue',sum((x->'diagnostics'->>'expired_or_overdue')::bigint),
 'fire_alarm',sum((x->'fire_states'->>'alarm')::bigint),'fire_prealarm',sum((x->'fire_states'->>'prealarm')::bigint),'fire_evacuation',sum((x->'fire_states'->>'evacuation')::bigint),'fire_fault',sum((x->'fire_states'->>'fault')::bigint),'fire_restored',sum((x->'fire_states'->>'restored')::bigint),
 'telemetry_total',sum((x->'telemetry'->>'total')::bigint),'telemetry_online',sum((x->'telemetry'->>'online')::bigint),'telemetry_offline',sum((x->'telemetry'->>'offline')::bigint),'telemetry_fault',sum((x->'telemetry'->>'fault')::bigint),
 'geofences_created',sum((x->>'geofences_created')::bigint),'personal_evidence',sum((x->>'personal_evidence')::bigint),'personal_media_grants',sum((x->>'personal_media_grants')::bigint)) into totals from jsonb_array_elements(reports) q(x);
 return jsonb_build_object('organization_id',p_org,'start',p_start,'end',p_end,'generated_at',now(),'authorized_site_count',sites_count,'totals',totals,'sites',reports);
end $old_public_sec_org_report$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: public.sec_org_report'; END IF;
END $guard$;
create or replace function sec_private.erp_action(p_org uuid,p_site uuid,p_event uuid,p_op text,p_target uuid,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare r text;old public.sec_erp_events%rowtype;h text;out jsonb;sh public.sec_shifts%rowtype;w public.sec_work_orders%rowtype;m public.sec_maintenance_details%rowtype;agent uuid;dev uuid;st timestamptz;en timestamptz;label_value text;diag text;amount bigint;next_state text;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_event is null or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'denied' using errcode='42501';end if;
 if p_op in ('shift_create','shift_cancel','shift_replace','maintenance_assign','maintenance_review','maintenance_followup') and r not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
 h:=encode(sha256(convert_to(p_detail::text,'UTF8')),'hex');perform pg_advisory_xact_lock(hashtextextended(p_event::text,9));
 select * into old from public.sec_erp_events where id=p_event;
 if found then
  if old.organization_id<>p_org or old.site_id<>p_site or old.actor_id<>auth.uid() or old.operation<>p_op or old.target_id is distinct from p_target or old.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;return old.receipt;
 end if;
 if p_op='shift_create' then
  if p_target is not null or p_detail-'agent_id'-'label'-'starts_at'-'ends_at'<>'{}'::jsonb then raise exception 'invalid shift' using errcode='22023';end if;
  agent:=(p_detail->>'agent_id')::uuid;st:=(p_detail->>'starts_at')::timestamptz;en:=(p_detail->>'ends_at')::timestamptz;label_value:=trim(coalesce(p_detail->>'label',''));
  if st is null or en is null or st<now()-interval '1 minute' or en<=st or en-st>interval '24 hours' or length(label_value) not between 1 and 120 then raise exception 'invalid schedule' using errcode='22023';end if;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships x using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and x.active and x.role in ('owner','manager','operator')) then raise exception 'agent denied' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||agent::text,10));
  if exists(select 1 from public.sec_shifts where organization_id=p_org and agent_id=agent and state<>'cancelled' and starts_at<en and ends_at>st) then raise exception 'shift overlap' using errcode='23505';end if;
  insert into public.sec_shifts(id,organization_id,site_id,agent_id,created_by,label,starts_at,ends_at) values(p_event,p_org,p_site,agent,auth.uid(),label_value,st,en);
  out:=jsonb_build_object('target_id',p_event,'state','planned');
 elsif p_op='shift_replace' then
  if p_detail-'agent_id'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'agent_id') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid replacement' using errcode='22023';end if;
  agent:=(p_detail->>'agent_id')::uuid;diag:=trim(p_detail->>'reason');
  select * into sh from public.sec_shifts where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'shift denied' using errcode='42501';end if;
  if exists(select 1 from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and operation='contract_shift_link' and receipt->>'shift_id'=sh.id::text) then raise exception 'linked shift: cancel and replan under replacement assignment' using errcode='22023';end if;
  if sh.state not in ('planned','accepted') or sh.starts_at<=clock_timestamp() or agent=sh.agent_id or length(diag) not between 1 and 200 then raise exception 'invalid replacement' using errcode='22023';end if;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships x using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and x.active and x.role in ('owner','manager','operator')) then raise exception 'agent denied' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||agent::text,10));
  if exists(select 1 from public.sec_shifts where organization_id=p_org and agent_id=agent and state<>'cancelled' and starts_at<sh.ends_at and ends_at>sh.starts_at) then raise exception 'shift overlap' using errcode='23505';end if;
  update public.sec_shifts set state='cancelled' where id=sh.id;
  insert into public.sec_shifts(id,organization_id,site_id,agent_id,created_by,label,starts_at,ends_at) values(p_event,p_org,p_site,agent,auth.uid(),sh.label,sh.starts_at,sh.ends_at);
  out:=jsonb_build_object('target_id',sh.id,'replacement_id',p_event,'state','planned','previous_state','cancelled','previous_agent_id',sh.agent_id,'agent_id',agent,'reason',diag,'attendance_certified',false);
 elsif p_op in ('shift_accept','shift_complete','shift_cancel') then
  if p_detail<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  select * into sh from public.sec_shifts where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'shift denied' using errcode='42501';end if;
  if p_op='shift_accept' and sh.agent_id=auth.uid() and sh.state='planned' and now()<sh.ends_at then next_state:='accepted';
  elsif p_op='shift_complete' and sh.agent_id=auth.uid() and sh.state='accepted' and now()>=sh.ends_at then next_state:='completed';
  elsif p_op='shift_cancel' and sh.state in ('planned','accepted') then next_state:='cancelled';
  else raise exception 'invalid shift transition' using errcode='22023';end if;
  update public.sec_shifts set state=next_state where id=sh.id;out:=jsonb_build_object('target_id',sh.id,'state',next_state,'attendance_certified',false);
 elsif p_op='maintenance_followup' then
  if p_detail-'technician_id'-'scheduled_at'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'reason') is distinct from 'string' or jsonb_typeof(p_detail->'technician_id') is distinct from 'string' or jsonb_typeof(p_detail->'scheduled_at') is distinct from 'string' then raise exception 'invalid followup' using errcode='22023';end if;
  agent:=(p_detail->>'technician_id')::uuid;st:=(p_detail->>'scheduled_at')::timestamptz;diag:=trim(p_detail->>'reason');
  select * into w from public.sec_work_orders where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'order denied' using errcode='42501';end if;
  select * into m from public.sec_maintenance_details where order_id=w.id and organization_id=p_org and site_id=p_site for update;
  if not found or w.state<>'completed' or m.reviewed_at is null or m.completed_at is null or st<=clock_timestamp() or st<=m.reviewed_at or length(diag) not between 1 and 500 or diag ~ '[[:cntrl:]]' then raise exception 'invalid followup' using errcode='22023';end if;
  if exists(select 1 from public.sec_erp_events where organization_id=p_org and site_id=p_site and operation='maintenance_followup' and target_id=w.id) then raise exception 'followup already scheduled' using errcode='23505';end if;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships x using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and x.active and x.role in ('owner','manager','operator')) then raise exception 'technician denied' using errcode='42501';end if;
  insert into public.sec_work_orders(id,organization_id,site_id,subject,kind,reporter_id,request_id) values(p_event,p_org,p_site,w.subject,'preventive',auth.uid(),p_event);
  insert into public.sec_maintenance_details(order_id,organization_id,site_id,device_id,technician_id,scheduled_at) values(p_event,p_org,p_site,m.device_id,agent,st);
  update public.sec_work_orders set state='assigned' where id=p_event;
  out:=jsonb_build_object('target_id',w.id,'followup_id',p_event,'state','assigned','device_id',m.device_id,'technician_id',agent,'scheduled_at',st,'reason',diag,'device_certified',false);
 elsif p_op in ('maintenance_assign','maintenance_start','maintenance_complete','maintenance_review') then
  select * into w from public.sec_work_orders where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'order denied' using errcode='42501';end if;
  select * into m from public.sec_maintenance_details where order_id=w.id for update;
  if p_op='maintenance_assign' then
   if w.state<>'requested' or m.order_id is not null or p_detail-'device_id'-'technician_id'-'scheduled_at'<>'{}'::jsonb then raise exception 'invalid assignment' using errcode='22023';end if;
   dev:=(p_detail->>'device_id')::uuid;agent:=(p_detail->>'technician_id')::uuid;st:=(p_detail->>'scheduled_at')::timestamptz;
   if st is null or st<now()-interval '1 minute' or not exists(select 1 from public.sec_devices where id=dev and organization_id=p_org and site_id=p_site) or not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships x using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and x.active and x.role in ('owner','manager','operator')) then raise exception 'assignment denied' using errcode='42501';end if;
   insert into public.sec_maintenance_details(order_id,organization_id,site_id,device_id,technician_id,scheduled_at) values(w.id,p_org,p_site,dev,agent,st);
   update public.sec_work_orders set state='assigned' where id=w.id;next_state:='assigned';
  elsif p_op='maintenance_start' and w.state='assigned' and m.technician_id=auth.uid() and p_detail='{}'::jsonb then
   update public.sec_work_orders set state='in_progress' where id=w.id;next_state:='in_progress';
  elsif p_op='maintenance_complete' and w.state='in_progress' and m.technician_id=auth.uid() and m.completed_at is null and p_detail-'diagnosis'-'cost_fcfa'='{}'::jsonb then
   diag:=trim(coalesce(p_detail->>'diagnosis',''));if length(diag) not between 1 and 1000 or jsonb_typeof(p_detail->'cost_fcfa') is distinct from 'number' or (p_detail->>'cost_fcfa') !~ '^[0-9]+$' then raise exception 'invalid completion' using errcode='22023';end if;
   amount:=(p_detail->>'cost_fcfa')::bigint;
   if amount not between 0 and 100000000 then raise exception 'invalid cost' using errcode='22023';end if;
   update public.sec_maintenance_details set diagnosis=diag,cost_fcfa=amount,completed_at=now() where order_id=w.id;next_state:='pending_review';
  elsif p_op='maintenance_review' and w.state='in_progress' and m.completed_at is not null and m.reviewer_id is null and m.technician_id<>auth.uid() and p_detail='{}'::jsonb then
   update public.sec_maintenance_details set reviewer_id=auth.uid(),reviewed_at=now() where order_id=w.id;
   update public.sec_work_orders set state='completed' where id=w.id;next_state:='completed';
  else raise exception 'invalid maintenance transition' using errcode='22023';end if;
  out:=jsonb_build_object('target_id',w.id,'state',next_state,'device_certified',false);
 else raise exception 'unknown operation' using errcode='22023';end if;
 out:=out||jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op);
 insert into public.sec_erp_events(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),p_op,p_target,h,out);return out;
end $f$;
create or replace function sec_private.catalog_action(p_org uuid,p_site uuid,p_event uuid,p_op text,p_target uuid,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare k text;row public.sec_business_catalog%rowtype;old public.sec_business_catalog_events%rowtype;h text;v jsonb;delta bigint;parent uuid;member uuid;device uuid;d1 date;d2 date;money bigint;minimum_value bigint;before_revision jsonb;after_revision jsonb;new_label text;new_until date;revision_reason text;link_id uuid;link_row public.sec_business_catalog%rowtype;active_link uuid;link_reason text;shift_row public.sec_shifts%rowtype;assignment_event public.sec_business_catalog_events%rowtype;budget bigint;committed bigint;cost_event public.sec_business_catalog_events%rowtype;cost_ref uuid;
begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
 if p_event is null or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'invalid request' using errcode='22023';end if;
 h:=encode(sha256(convert_to(jsonb_build_array(p_target,p_detail)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,271));
 select * into old from public.sec_business_catalog_events where id=p_event;
 if found then
  if old.organization_id<>p_org or old.site_id<>p_site or old.actor_id<>auth.uid() or old.operation<>p_op or old.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
  return old.receipt;
 end if;
 -- Serialize catalog dependency changes and inventory movements per site.
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':'||p_site::text,272));
 if p_op='create' then
  k:=p_detail->>'kind';
  if p_target is not null or k is null or k not in ('customer','contract','team','asset','part','partner','access_profile') or p_detail-'kind'-'label'-'reference'-'parent_id'-'member_id'-'device_id'-'valid_from'-'valid_until'-'amount_fcfa'-'minimum'<>'{}'::jsonb then raise exception 'invalid catalog' using errcode='22023';end if;
  parent:=(p_detail->>'parent_id')::uuid;member:=(p_detail->>'member_id')::uuid;device:=(p_detail->>'device_id')::uuid;d1:=(p_detail->>'valid_from')::date;d2:=(p_detail->>'valid_until')::date;money:=(p_detail->>'amount_fcfa')::bigint;minimum_value:=coalesce((p_detail->>'minimum')::bigint,0);
  if k='contract' and (d1 is null or d2 is null or money is null or not exists(select 1 from public.sec_business_catalog c where c.id=parent and c.organization_id=p_org and c.site_id=p_site and c.kind='customer' and c.state='active')) then raise exception 'contract customer or dates invalid' using errcode='22023';end if;
  if k='team' and not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=member and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'member denied' using errcode='42501';end if;
  if k='partner' and (d1 is null or d2 is null) then raise exception 'partner authorization dates required' using errcode='22023';end if;
  insert into public.sec_business_catalog(id,organization_id,site_id,kind,label,reference,parent_id,member_id,device_id,valid_from,valid_until,amount_fcfa,minimum,created_by)
  values(p_event,p_org,p_site,k,trim(p_detail->>'label'),p_detail->>'reference',parent,member,device,d1,d2,money,minimum_value,auth.uid()) returning * into row;
 elsif p_op in ('archive','stock_move','revise','contract_assign','contract_release','contract_shift_link','contract_budget_set','contract_cost_commit','contract_cost_release') then
  select * into row from public.sec_business_catalog where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'target denied' using errcode='42501';end if;
  if row.state<>'active' then raise exception 'inactive target' using errcode='22023';end if;
  if p_op in ('contract_budget_set','contract_cost_commit','contract_cost_release') then
   if row.kind<>'contract' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid budget request' using errcode='22023';end if;
   link_reason:=trim(p_detail->>'reason');if length(link_reason) not between 1 and 200 or link_reason ~ '[[:cntrl:]]' then raise exception 'invalid budget reason' using errcode='22023';end if;
   select (receipt->>'budget_fcfa')::bigint into budget from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and target_id=row.id and operation='contract_budget_set' order by created_at desc,id desc limit 1;
   select coalesce(sum((receipt->>'cost_fcfa')::bigint),0) into committed from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text);
   if p_op in ('contract_budget_set','contract_cost_commit') then
    if p_detail-'amount_fcfa'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'amount_fcfa') is distinct from 'number' or (p_detail->>'amount_fcfa') !~ '^[0-9]+$' then raise exception 'invalid amount' using errcode='22023';end if;
    money:=(p_detail->>'amount_fcfa')::bigint;
    if money not between 1 and 1000000000 then raise exception 'amount range' using errcode='22023';end if;
    if p_op='contract_budget_set' then
     if money<committed then raise exception 'budget below committed' using errcode='22023';end if;budget:=money;
    else
     if budget is null or committed+money>budget or (now() at time zone 'Africa/Douala')::date not between row.valid_from and row.valid_until then raise exception 'budget or contract unavailable' using errcode='22023';end if;committed:=committed+money;cost_ref:=p_event;
    end if;
   else
    if p_detail-'cost_id'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'cost_id') is distinct from 'string' then raise exception 'invalid release' using errcode='22023';end if;
    cost_ref:=(p_detail->>'cost_id')::uuid;
    select * into cost_event from public.sec_business_catalog_events e where e.id=cost_ref and e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text);
    if not found then raise exception 'cost unavailable' using errcode='42501';end if;
    money:=(cost_event.receipt->>'cost_fcfa')::bigint;committed:=committed-money;
   end if;
  elsif p_op='contract_shift_link' then
   if row.kind<>'team' or p_detail-'assignment_id'-'shift_id'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'assignment_id') is distinct from 'string' or jsonb_typeof(p_detail->'shift_id') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid shift link' using errcode='22023';end if;
   link_reason:=trim(p_detail->>'reason');
   if length(link_reason) not between 1 and 200 or link_reason ~ '[[:cntrl:]]' then raise exception 'invalid link reason' using errcode='22023';end if;
   select * into assignment_event from public.sec_business_catalog_events e where e.id=(p_detail->>'assignment_id')::uuid and e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_assign' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text);
   if not found then raise exception 'active assignment denied' using errcode='42501';end if;
   link_id:=(assignment_event.receipt->>'contract_id')::uuid;
   select * into link_row from public.sec_business_catalog where id=link_id and organization_id=p_org and site_id=p_site and kind='contract' and state='active';
   if not found then raise exception 'contract denied' using errcode='42501';end if;
   select * into shift_row from public.sec_shifts where id=(p_detail->>'shift_id')::uuid and organization_id=p_org and site_id=p_site and agent_id=row.member_id for update;
   if not found then raise exception 'shift denied' using errcode='42501';end if;
   if shift_row.state not in ('planned','accepted') or shift_row.starts_at<=clock_timestamp() or (shift_row.starts_at at time zone 'Africa/Douala')::date<link_row.valid_from or ((shift_row.ends_at-interval '1 microsecond') at time zone 'Africa/Douala')::date>link_row.valid_until then raise exception 'shift outside active contract' using errcode='22023';end if;
   if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=row.member_id and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'member denied' using errcode='42501';end if;
   if exists(select 1 from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and operation='contract_shift_link' and receipt->>'shift_id'=shift_row.id::text) then raise exception 'shift already linked' using errcode='23505';end if;
  elsif p_op in ('contract_assign','contract_release') then
   if row.kind<>'team' or p_detail-'contract_id'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'contract_id') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid assignment' using errcode='22023';end if;
   link_id:=(p_detail->>'contract_id')::uuid;link_reason:=trim(p_detail->>'reason');
   if length(link_reason) not between 1 and 200 or link_reason ~ '[[:cntrl:]]' then raise exception 'invalid assignment reason' using errcode='22023';end if;
   select * into link_row from public.sec_business_catalog where id=link_id and organization_id=p_org and site_id=p_site and kind='contract' for update;
   if not found then raise exception 'contract denied' using errcode='42501';end if;
   select (e.receipt->>'contract_id')::uuid into active_link from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_assign' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text);
   if p_op='contract_assign' then
    if active_link is not null or link_row.state<>'active' or (now() at time zone 'Africa/Douala')::date not between link_row.valid_from and link_row.valid_until then raise exception 'contract unavailable or team already assigned' using errcode='22023';end if;
    if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=row.member_id and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'member denied' using errcode='42501';end if;
   elsif active_link is distinct from link_id then raise exception 'no matching active assignment' using errcode='22023';
   elsif exists(select 1 from public.sec_business_catalog_events e join public.sec_shifts s on s.id=(e.receipt->>'shift_id')::uuid and s.organization_id=p_org and s.site_id=p_site where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_shift_link' and e.receipt->>'contract_id'=link_id::text and s.state in ('planned','accepted')) then raise exception 'linked shifts still open' using errcode='22023';end if;
  elsif p_op='archive' then
   if p_detail<>'{}'::jsonb or exists(select 1 from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text)) or (row.kind='part' and row.quantity<>0) or exists(select 1 from public.sec_business_catalog where parent_id=row.id and state='active') or exists(select 1 from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.operation='contract_assign' and (e.target_id=row.id or e.receipt->>'contract_id'=row.id::text) and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=e.target_id and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text)) then raise exception 'active dependencies or stock' using errcode='22023';end if;
   update public.sec_business_catalog set state='archived' where id=row.id returning * into row;
  elsif p_op='revise' then
   if p_detail-'label'-'reason'-'expected'-'minimum'-'valid_until'<>'{}'::jsonb or jsonb_typeof(p_detail->'label') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid revision' using errcode='22023';end if;
   before_revision:=jsonb_build_object('label',row.label,'minimum',row.minimum,'valid_until',row.valid_until);
   if p_detail->'expected' is distinct from before_revision then raise exception 'stale revision' using errcode='40001';end if;
   new_label:=trim(p_detail->>'label');revision_reason:=trim(p_detail->>'reason');minimum_value:=row.minimum;new_until:=row.valid_until;
   if length(new_label) not between 1 and 120 or length(revision_reason) not between 1 and 200 then raise exception 'invalid revision text' using errcode='22023';end if;
   if p_detail?'minimum' then
    if row.kind<>'part' or jsonb_typeof(p_detail->'minimum') is distinct from 'number' or (p_detail->>'minimum') !~ '^[0-9]+$' then raise exception 'invalid minimum' using errcode='22023';end if;
    minimum_value:=(p_detail->>'minimum')::bigint;if minimum_value not between 0 and 100000000 then raise exception 'invalid minimum' using errcode='22023';end if;
   end if;
   if p_detail?'valid_until' then
    if row.kind not in ('contract','partner','asset') or row.valid_until is null or jsonb_typeof(p_detail->'valid_until') is distinct from 'string' or (p_detail->>'valid_until') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid extension' using errcode='22023';end if;
    new_until:=(p_detail->>'valid_until')::date;if new_until<row.valid_until then raise exception 'extension cannot shorten validity' using errcode='22023';end if;
   end if;
   after_revision:=jsonb_build_object('label',new_label,'minimum',minimum_value,'valid_until',new_until);
   if before_revision=after_revision then raise exception 'no revision' using errcode='22023';end if;
   update public.sec_business_catalog set label=new_label,minimum=minimum_value,valid_until=new_until where id=row.id returning * into row;
  else
   if row.kind<>'part' or p_detail-'delta'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'delta') is distinct from 'number' or (p_detail->>'delta') !~ '^-?[0-9]+$' or length(trim(coalesce(p_detail->>'reason',''))) not between 1 and 200 then raise exception 'invalid stock movement' using errcode='22023';end if;
   delta:=(p_detail->>'delta')::bigint;
   if delta=0 or delta not between -100000000 and 100000000 or row.quantity+delta not between 0 and 100000000 then raise exception 'stock unavailable' using errcode='22023';end if;
   update public.sec_business_catalog set quantity=quantity+delta where id=row.id returning * into row;
  end if;
 else raise exception 'unknown operation' using errcode='22023';end if;
 v:=jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'target_id',row.id,'kind',row.kind,'state',row.state,'quantity',row.quantity,'below_minimum',row.kind='part' and row.quantity<=row.minimum,'physical_access',false);
 if p_op in ('contract_assign','contract_release') then v:=v||jsonb_build_object('contract_id',link_id,'member_id',row.member_id,'assignment_state',case when p_op='contract_assign' then 'assigned' else 'released' end,'assignment_id',case when p_op='contract_assign' then p_event else (select e.id from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=row.id and e.operation='contract_assign' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=row.id and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text)) end,'reason',link_reason);end if;
 if p_op in ('contract_budget_set','contract_cost_commit','contract_cost_release') then v:=v||jsonb_build_object('budget_fcfa',budget,'committed_fcfa',committed,'remaining_fcfa',budget-committed,'cost_id',cost_ref,'cost_fcfa',case when p_op<>'contract_budget_set' then money end,'reason',link_reason,'payment_instruction',false);end if;
 if p_op='contract_shift_link' then v:=v||jsonb_build_object('assignment_id',assignment_event.id,'contract_id',link_id,'shift_id',shift_row.id,'member_id',row.member_id,'starts_at',shift_row.starts_at,'ends_at',shift_row.ends_at,'reason',link_reason,'attendance_certified',false);end if;
 if p_op='revise' then v:=v||jsonb_build_object('before',before_revision,'revision',after_revision,'reason',revision_reason);end if;
 insert into public.sec_business_catalog_events(id,organization_id,site_id,actor_id,operation,target_id,delta,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),p_op,row.id,delta,h,v);return v;
end $f$;
create or replace function sec_private.service_action(p_org uuid,p_site uuid,p_event uuid,p_operation text,p_target uuid,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $action$
declare r text; prev public.sec_service_action_log%rowtype; h text; out jsonb; q public.sec_module_requests%rowtype; p public.sec_payment_receipts%rowtype; plan_name text; period_name text; price bigint; b bytea; digest_value text; snapshot public.sec_preference_snapshots%rowtype; prefs jsonb; starts timestamptz; ends timestamptz; target_role text; device uuid;
begin
 r:=sec_private.field_role(p_org,p_site);
 if r is null or r not in ('owner','manager','operator') or p_event is null or p_operation is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>360000 then raise exception 'denied' using errcode='42501';end if;
 if p_operation in ('site_member','subscription','integration_revoke') and r<>'owner' then raise exception 'owner required' using errcode='42501';end if;
 h:=encode(sha256(convert_to(p_detail::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,2));
 select * into prev from public.sec_service_action_log where id=p_event;
 if found then
  if prev.organization_id<>p_org or prev.site_id<>p_site or prev.actor_id<>auth.uid() or prev.operation<>p_operation or prev.target_id is distinct from p_target or prev.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
  return prev.receipt;
 end if;
 case p_operation
 when 'site_member' then
  if p_detail-'enabled'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'enabled') is distinct from 'boolean' or length(trim(coalesce(p_detail->>'reason',''))) not between 1 and 500 or p_target=auth.uid() then raise exception 'invalid assignment' using errcode='22023';end if;
  select role into target_role from public.sec_memberships where organization_id=p_org and user_id=p_target and active for update;
  if not found or target_role='owner' then raise exception 'target denied' using errcode='42501';end if;
  insert into public.sec_site_memberships(organization_id,site_id,user_id,active) values(p_org,p_site,p_target,(p_detail->>'enabled')::boolean)
  on conflict(organization_id,site_id,user_id) do update set active=excluded.active;
  insert into public.sec_site_admin_log(organization_id,site_id,actor_id,target_id,enabled,reason) values(p_org,p_site,auth.uid(),p_target,(p_detail->>'enabled')::boolean,trim(p_detail->>'reason'));
  out:=jsonb_build_object('target_id',p_target,'state',case when (p_detail->>'enabled')::boolean then 'assigned' else 'revoked' end);
 when 'subscription' then
  if p_detail-'plan'-'period'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  plan_name:=p_detail->>'plan';period_name:=p_detail->>'period';
  price:=case plan_name when 'Essentiel' then case period_name when 'monthly' then 5000 when 'annual' then 60000 end when 'Business' then case period_name when 'monthly' then 20000 when 'annual' then 200000 end when 'Professional' then case period_name when 'monthly' then 50000 when 'annual' then 500000 end end;
  if price is null then raise exception 'invalid plan' using errcode='22023';end if;
  select * into q from public.sec_module_requests where request_id=p_target and organization_id=p_org and site_id=p_site and reporter_id=auth.uid() and kind='payment' for update;
  if not found then raise exception 'request denied' using errcode='42501';end if;
  if q.state='declined' then raise exception 'payment declaration declined' using errcode='22023';end if;
  select * into p from public.sec_payment_receipts where organization_id=p_org and site_id=p_site and channel=q.payload->>'channel' and reference=q.payload->>'reference' and amount_fcfa=price and amount_fcfa=(q.payload->>'amount_fcfa')::bigint and provider_confirmed_at<=now() for update;
  if not found then raise exception 'unmatched receipt' using errcode='22023';end if;
  -- One paid timeline per organization; never charge each Business/Professional site separately.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text,3));
  select greatest(now(),coalesce(max(ends_at),now())) into starts from public.sec_subscriptions where organization_id=p_org;
  -- Keep previously paid periods immutable; a different plan starts only at the next boundary.
  ends:=starts+case period_name when 'monthly' then interval '1 month' else interval '1 year' end;
  insert into public.sec_subscriptions(id,organization_id,site_id,receipt_id,request_id,plan,period,starts_at,ends_at) values(p_event,p_org,p_site,p.id,q.request_id,plan_name,period_name,starts,ends);
  out:=jsonb_build_object('target_id',p_target,'state','allocated','plan',plan_name,'period',period_name,'starts_at',starts,'ends_at',ends);
 when 'evidence_store' then
  if p_target is not null or p_detail-'reference'-'digest'-'base64'<>'{}'::jsonb or coalesce(p_detail->>'reference','') !~ '^[A-Za-z0-9._-]{1,80}$' or coalesce(p_detail->>'digest','') !~ '^[a-f0-9]{64}$' or coalesce(p_detail->>'base64','') !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'invalid evidence' using errcode='22023';end if;
  b:=decode(p_detail->>'base64','base64');digest_value:=encode(sha256(b),'hex');
  if octet_length(b) not between 1 and 262144 or digest_value<>p_detail->>'digest' then raise exception 'digest mismatch' using errcode='22023';end if;
  insert into public.sec_evidence_files(id,organization_id,site_id,owner_id,reference,digest,size_bytes) values(p_event,p_org,p_site,auth.uid(),p_detail->>'reference',digest_value,octet_length(b));
  insert into sec_private.evidence_content values(p_event,b);
  out:=jsonb_build_object('target_id',p_event,'state','stored','digest',digest_value);
 when 'snapshot_create' then
  if p_target is not null or p_detail<>'{}'::jsonb then raise exception 'invalid snapshot' using errcode='22023';end if;
  select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) into prefs from public.sec_preferences where organization_id=p_org and site_id=p_site and user_id=auth.uid();
  digest_value:=encode(sha256(convert_to(prefs::text,'UTF8')),'hex');
  insert into public.sec_preference_snapshots(id,organization_id,site_id,user_id,digest,preferences) values(p_event,p_org,p_site,auth.uid(),digest_value,prefs);
  out:=jsonb_build_object('target_id',p_event,'state','saved','digest',digest_value);
 when 'snapshot_restore' then
  if p_detail<>'{"confirm":true}'::jsonb then raise exception 'confirmation required' using errcode='22023';end if;
  select * into snapshot from public.sec_preference_snapshots where id=p_target and organization_id=p_org and site_id=p_site and user_id=auth.uid();
  if not found then raise exception 'snapshot denied' using errcode='42501';end if;
  if snapshot.digest<>encode(sha256(convert_to(snapshot.preferences::text,'UTF8')),'hex') then raise exception 'digest mismatch' using errcode='22023';end if;
  delete from public.sec_preferences where organization_id=p_org and site_id=p_site and user_id=auth.uid();
  insert into public.sec_preferences(organization_id,site_id,user_id,key,value) select p_org,p_site,auth.uid(),key,value from jsonb_each_text(snapshot.preferences);
  out:=jsonb_build_object('target_id',p_target,'state','preferences_restored','digest',snapshot.digest);
 when 'integration_revoke' then
  if p_detail-'device_id'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  device:=(p_detail->>'device_id')::uuid;
  update sec_private.gateway_bindings set enabled=false where gateway_id=p_target and device_id=device and organization_id=p_org and site_id=p_site;
  if not found then raise exception 'binding denied' using errcode='42501';end if;
  out:=jsonb_build_object('target_id',p_target,'state','revoked','device_id',device);
 else raise exception 'unknown action' using errcode='22023';
 end case;
 out:=out||jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_operation);
 insert into public.sec_service_action_log(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),p_operation,p_target,h,out);
 return out;
end $action$;
create or replace function sec_private.visitor_lifecycle(p_org uuid,p_site uuid,p_op text,p_register uuid default null,p_event uuid default null,p_reason text default null,p_after uuid default null) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare r text;reg public.sec_service_register%rowtype;prior public.sec_service_action_log%rowtype;why text;h text;v jsonb;next_id uuid;n int;revoked int:=0;k text;action text;log_op text;
begin
 k:=case when p_op in ('list','history','cancel') then 'visitor' when p_op in ('vehicle_list','vehicle_history','vehicle_cancel') then 'vehicle' end;
 action:=case when k='vehicle' then substring(p_op from 9) else p_op end;
 log_op:=k||'_cancel';
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') then raise exception 'denied' using errcode='42501';end if;
 if action='list' and p_register is null and p_event is null and p_reason is null then
  with batch as(select s.id,s.kind,s.reference,s.recorded_at,s.recorded_at+make_interval(mins=>(s.details->>'duration_minutes')::integer) as expires_at,s.cancelled_at,
   (select l.direction from public.sec_passage_logs l where l.organization_id=p_org and l.site_id=p_site and l.register_id=s.id order by l.sequence desc limit 1) as last_direction
   from public.sec_service_register s where s.organization_id=p_org and s.site_id=p_site and s.kind=k and (r in ('owner','manager') or s.reporter_id=auth.uid()) and (p_after is null or s.id>p_after) order by s.id limit 101),
  page as(select b.*,(b.last_direction='entry' and b.expires_at<=now()) is true as overdue_exit,case when b.last_direction='entry' then 'inside' when b.cancelled_at is not null then 'cancelled' when b.last_direction='exit' then 'exited' when b.expires_at<=now() then 'expired' else 'expected' end as state from batch b order by b.id limit 100)
  select coalesce((select jsonb_agg(to_jsonb(x) order by x.id) from page x),'[]'::jsonb),(select count(*) from batch),(select id from page order by id desc limit 1) into v,n,next_id;
  return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'kind',k,'rows',v,'next',case when n>100 then next_id end,'can_cancel',r in ('owner','manager'),'physical_access',false);
 elsif action='history' and p_register is not null and p_event is null and p_reason is null and p_after is null then
  select * into reg from public.sec_service_register where id=p_register and organization_id=p_org and site_id=p_site and kind=k and (r in ('owner','manager') or reporter_id=auth.uid());
  if not found then raise exception 'register denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.sequence desc),'[]'::jsonb) into v from (select id,actor_id,direction,sequence,created_at from public.sec_passage_logs where register_id=p_register and organization_id=p_org and site_id=p_site order by sequence desc limit 100)x;
  return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'kind',k,'register_id',p_register,'rows',v,'can_cancel',r in ('owner','manager') and reg.cancelled_at is null,'cancelled_at',reg.cancelled_at,'physical_access',false);
 elsif action='cancel' and p_register is not null and p_event is not null and p_after is null then
  if r not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
  why:=trim(coalesce(p_reason,''));if length(why) not between 1 and 500 or why ~ '[[:cntrl:]]' then raise exception 'reason required' using errcode='22023';end if;
  h:=encode(sha256(convert_to(why,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended(p_event::text,11));
  select * into prior from public.sec_service_action_log where id=p_event;
  if found then
   if prior.organization_id<>p_org or prior.site_id<>p_site or prior.actor_id<>auth.uid() or prior.operation<>log_op or prior.target_id<>p_register or prior.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
   return prior.receipt;
  end if;
  select * into reg from public.sec_service_register where id=p_register and organization_id=p_org and site_id=p_site and kind=k for update;
  if not found then raise exception 'register denied' using errcode='42501';end if;
  if reg.cancelled_at is not null then raise exception 'already cancelled' using errcode='23505';end if;
  update public.sec_service_register set cancelled_at=clock_timestamp(),cancelled_by=auth.uid() where id=reg.id returning * into reg;
  update public.sec_visit_passes set revoked_at=clock_timestamp() where organization_id=p_org and site_id=p_site and register_id=reg.id and used_at is null and revoked_at is null;
  get diagnostics revoked=row_count;
  v:=jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'kind',k,'event_id',p_event,'register_id',reg.id,'state','cancelled','revoked_passes',revoked,'cancelled_at',reg.cancelled_at,'physical_access',false);
  insert into public.sec_service_action_log(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),log_op,reg.id,h,v);
  return v;
 else raise exception 'invalid operation' using errcode='22023';end if;
end $f$;
create or replace function sec_private.field_action(p_org uuid,p_site uuid,p_event uuid,p_operation text,p_target uuid,p_detail jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $action$
declare role_name text; prior public.sec_field_events%rowtype; receipt jsonb; current_state text; next_state text; reason text; target uuid; agent uuid; points text[]; idx integer; p public.sec_patrols%rowtype; reg public.sec_service_register%rowtype; last_direction text; who uuid; record_id uuid; st timestamptz; en timestamptz;
begin
 role_name:=sec_private.field_role(p_org,p_site);
 if role_name is null or role_name not in ('owner','manager','operator') or auth.uid() is null or p_event is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'field denied' using errcode='42501';end if;
 -- Serialize same actor event ID even across concurrent requests.
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,0));
 select * into prior from public.sec_field_events where id=p_event;
 if found then
  if prior.actor_id<>auth.uid() or prior.organization_id<>p_org or prior.site_id<>p_site or prior.operation<>p_operation or prior.target_id is distinct from p_target or prior.detail<>p_detail then raise exception 'event conflict' using errcode='23505';end if;
  return prior.result;
 end if;
 reason:=trim(coalesce(p_detail->>'reason',''));
 if p_operation not in ('patrol_create') and (length(reason) not between 1 and 500 or reason ~ '[[:cntrl:]]') then raise exception 'reason required' using errcode='22023';end if;
 if p_operation in ('incident','work','attendance','patrol_create','patrol_review','patrol_cancel','patrol_replace','safety_ack','safety_close') and role_name not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
 if p_operation in ('incident','work','attendance') then
  if p_detail - 'reason' - 'next' <> '{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  next_state:=p_detail->>'next';
  if p_operation='incident' then
   select state into current_state from public.sec_incidents where id=p_target and organization_id=p_org and site_id=p_site and priority<>'P1' for update;
   if not found then raise exception 'incident unavailable' using errcode='42501';end if;
   if not coalesce((current_state,next_state) in (('new','review'),('review','confirmed'),('confirmed','assigned'),('assigned','in_progress'),('in_progress','resolved'),('resolved','closed'),('closed','reopened'),('reopened','review')),false) then raise exception 'invalid transition' using errcode='22023';end if;
   update public.sec_incidents set state=next_state where id=p_target;
  elsif p_operation='work' then
   select state into current_state from public.sec_work_orders where id=p_target and organization_id=p_org and site_id=p_site for update;
   if not found then raise exception 'work unavailable' using errcode='42501';end if;
   if not coalesce((current_state,next_state) in (('requested','assigned'),('requested','cancelled'),('assigned','in_progress'),('assigned','cancelled'),('in_progress','completed')),false) then raise exception 'invalid transition' using errcode='22023';end if;
   update public.sec_work_orders set state=next_state where id=p_target;
  else
   select state,reporter_id into current_state,who from public.sec_attendance_drafts where id=p_target and organization_id=p_org and site_id=p_site for update;
   if not found or who=auth.uid() then raise exception 'attendance review denied' using errcode='42501';end if;
   if current_state<>'pending_review' or next_state is null or next_state not in ('reviewed','rejected') then raise exception 'invalid review' using errcode='22023';end if;
   update public.sec_attendance_drafts set state=next_state where id=p_target;
  end if;
  receipt:=jsonb_build_object('target_id',p_target,'state',next_state);
 elsif p_operation='patrol_create' then
  if p_target is not null or p_detail-'label'-'agent_id'-'checkpoints'-'starts_at'-'ends_at'<>'{}'::jsonb or jsonb_typeof(p_detail->'checkpoints') is distinct from 'array' then raise exception 'invalid patrol' using errcode='22023';end if;
  agent:=(p_detail->>'agent_id')::uuid;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'agent unavailable' using errcode='42501';end if;
  select array_agg(trim(value)) into points from jsonb_array_elements_text(p_detail->'checkpoints');
  if coalesce(cardinality(points),0) not between 1 and 30 or exists(select 1 from unnest(points) t(v) where length(v) not between 1 and 120 or v ~ '[[:cntrl:]]') or (select count(distinct v) from unnest(points) t(v))<>cardinality(points) then raise exception 'invalid checkpoints' using errcode='22023';end if;
  st:=(p_detail->>'starts_at')::timestamptz;en:=(p_detail->>'ends_at')::timestamptz;
  if (st is null)<>(en is null) or (st is not null and (st<now()-interval '1 minute' or en<=st or en-st>interval '24 hours')) then raise exception 'invalid patrol window' using errcode='22023';end if;
  insert into public.sec_patrols(organization_id,site_id,agent_id,created_by,label,checkpoints,starts_at,ends_at) values(p_org,p_site,agent,auth.uid(),trim(p_detail->>'label'),points,st,en) returning id into target;
  receipt:=jsonb_build_object('target_id',target,'state','planned');
 elsif p_operation='patrol_replace' then
  if p_detail-'reason'-'agent_id'<>'{}'::jsonb then raise exception 'invalid replacement' using errcode='22023';end if;
  select * into p from public.sec_patrols where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'patrol denied' using errcode='42501';end if;
  agent:=(p_detail->>'agent_id')::uuid;
  if p.state<>'planned' or (p.ends_at is not null and p.ends_at<=now()) or agent=p.agent_id or not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=agent and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'invalid replacement' using errcode='22023';end if;
  update public.sec_patrols set agent_id=agent where id=p.id;
  receipt:=jsonb_build_object('target_id',p.id,'state','planned','previous_agent_id',p.agent_id,'agent_id',agent);
 elsif p_operation='patrol_anomaly' then
  if p_detail-'reason'<>'{}'::jsonb then raise exception 'invalid anomaly' using errcode='22023';end if;
  select * into p from public.sec_patrols where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found or (role_name='operator' and p.agent_id<>auth.uid()) then raise exception 'patrol denied' using errcode='42501';end if;
  if p.state not in ('planned','running','submitted') then raise exception 'patrol closed' using errcode='22023';end if;
  receipt:=jsonb_build_object('target_id',p.id,'state',p.state,'anomaly_recorded',true);
 elsif p_operation in ('patrol_start','patrol_check','patrol_submit','patrol_review','patrol_cancel') then
  if p_detail-'reason'-(case when p_operation='patrol_check' then 'index' else 'reason' end)<>'{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  select * into p from public.sec_patrols where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'patrol denied' using errcode='42501';end if;
  if p_operation in ('patrol_start','patrol_check','patrol_submit') and p.agent_id<>auth.uid() then raise exception 'agent required' using errcode='42501';end if;
  if p_operation='patrol_start' and p.state='planned' and (p.starts_at is null or now()>=p.starts_at and now()<p.ends_at) then next_state:='running';
  elsif p_operation='patrol_check' and p.state='running' then
   idx:=(p_detail->>'index')::integer;
   if idx is null or idx<1 or idx>cardinality(p.checkpoints) or idx<>(select count(*)+1 from public.sec_patrol_checks where patrol_id=p.id) then raise exception 'checkpoint order' using errcode='22023';end if;
   insert into public.sec_patrol_checks(organization_id,site_id,patrol_id,checkpoint_index,agent_id,note) values(p_org,p_site,p.id,idx,auth.uid(),reason);
   next_state:='running';
  elsif p_operation='patrol_submit' and p.state='running' and (select count(*) from public.sec_patrol_checks where patrol_id=p.id)=cardinality(p.checkpoints) then next_state:='submitted';
  elsif p_operation='patrol_review' and p.state='submitted' and p.agent_id<>auth.uid() then next_state:='reviewed';
  elsif p_operation='patrol_cancel' and p.state in ('planned','running','submitted') then next_state:='cancelled';
  else raise exception 'invalid patrol transition' using errcode='22023';end if;
  update public.sec_patrols set state=next_state,started_at=case when p_operation='patrol_start' then now() else started_at end,submitted_at=case when p_operation='patrol_submit' then now() else submitted_at end,reviewed_at=case when p_operation='patrol_review' then now() else reviewed_at end,reviewed_by=case when p_operation='patrol_review' then auth.uid() else reviewed_by end where id=p.id;
  receipt:=jsonb_build_object('target_id',p.id,'state',next_state,'manual_checkpoints_only',true,'late',p.ends_at is not null and coalesce(p.submitted_at,now())>p.ends_at,'checkpoints_expected',cardinality(p.checkpoints),'checkpoints_declared',(select count(*) from public.sec_patrol_checks where patrol_id=p.id),'physical_presence_certified',false)||case when p_operation='patrol_review' then jsonb_build_object('reviewer_id',auth.uid(),'reviewed_at',now(),'submitted_at',p.submitted_at,'review_kind','administrative') else '{}'::jsonb end;
 elsif p_operation='passage' then
  if p_detail-'reason'-'direction'<>'{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  select * into reg from public.sec_service_register where id=p_target and organization_id=p_org and site_id=p_site and kind in ('visitor','vehicle') for update;
  if not found then raise exception 'register unavailable' using errcode='42501';end if;
  next_state:=p_detail->>'direction';
  select direction into last_direction from public.sec_passage_logs where register_id=reg.id order by sequence desc limit 1;
  if next_state is null or next_state not in ('entry','exit') or (next_state='entry' and last_direction is not distinct from 'entry') or (next_state='exit' and last_direction is distinct from 'entry') then raise exception 'invalid passage sequence' using errcode='22023';end if;
  if next_state='entry' and (reg.cancelled_at is not null or now()>reg.recorded_at+make_interval(mins=>(reg.details->>'duration_minutes')::integer)) then raise exception 'visit period expired' using errcode='22023';end if;
  insert into public.sec_passage_logs(organization_id,site_id,register_id,actor_id,direction) values(p_org,p_site,reg.id,auth.uid(),next_state) returning id into record_id;
  receipt:=jsonb_build_object('target_id',reg.id,'state',next_state,'record_id',record_id,'physical_access',false);
 elsif p_operation='safety_report' then
  if p_target is not null or p_detail-'reason'<>'{}'::jsonb then raise exception 'invalid safety report' using errcode='22023';end if;
  insert into public.sec_internal_safety(organization_id,site_id,reporter_id,detail) values(p_org,p_site,auth.uid(),reason) returning id into target;
  receipt:=jsonb_build_object('target_id',target,'state','reported','external_dispatch',false);
 elsif p_operation in ('safety_ack','safety_close') then
  if p_detail-'reason'<>'{}'::jsonb then raise exception 'unknown field' using errcode='22023';end if;
  select state,reporter_id into current_state,who from public.sec_internal_safety where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found or who=auth.uid() then raise exception 'review denied' using errcode='42501';end if;
  if p_operation='safety_ack' and current_state='reported' then next_state:='acknowledged';
  elsif p_operation='safety_close' and current_state='acknowledged' then next_state:='closed';
  else raise exception 'invalid safety transition' using errcode='22023';end if;
  update public.sec_internal_safety set state=next_state where id=p_target;
  receipt:=jsonb_build_object('target_id',p_target,'state',next_state,'external_dispatch',false);
 else raise exception 'unsupported operation' using errcode='22023';end if;
 receipt:=receipt||jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_operation);
 insert into public.sec_field_events(id,organization_id,site_id,actor_id,operation,target_id,detail,result) values(p_event,p_org,p_site,auth.uid(),p_operation,p_target,p_detail,receipt);
 return receipt;
end $action$;
create or replace function sec_private.case_action(p_org uuid,p_site uuid,p_case uuid,p_event uuid,p_op text,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare r text;i public.sec_incidents%rowtype;n public.sec_incident_notes%rowtype;msg text;dest text;target uuid;evidence uuid;prev public.sec_service_action_log%rowtype;h text;out jsonb;actor_allowed boolean;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_event is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>2048 then raise exception 'denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,8));
 select * into i from public.sec_incidents where id=p_case and organization_id=p_org and site_id=p_site for update;
 if not found then raise exception 'case denied' using errcode='42501';end if;
 actor_allowed:=r in ('owner','manager') or coalesce(i.reporter_id=auth.uid() or i.assignee_id=auth.uid(),false);
 if not actor_allowed then raise exception 'case denied' using errcode='42501';end if;
 h:=encode(sha256(convert_to(p_detail::text,'UTF8')),'hex');
 select * into prev from public.sec_service_action_log where id=p_event;
 if found then
  if prev.organization_id<>p_org or prev.site_id<>p_site or prev.actor_id<>auth.uid() or prev.operation<>'case_'||p_op or prev.target_id<>p_case or prev.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;return prev.receipt;
 end if;
 msg:=trim(coalesce(p_detail->>'note',''));if length(msg) not between 1 and 500 or msg ~ '[[:cntrl:]]' then raise exception 'note required' using errcode='22023';end if;
 dest:=i.state;
 if p_op='assignment' then
  if r not in ('owner','manager') or i.state not in ('confirmed','assigned','in_progress','waiting_information','waiting_third_party') or p_detail-'note'-'assignee_id'<>'{}'::jsonb then raise exception 'assignment denied' using errcode='42501';end if;
  target:=(p_detail->>'assignee_id')::uuid;
  if not exists(select 1 from public.sec_site_memberships sm join public.sec_memberships m using(organization_id,user_id) where sm.organization_id=p_org and sm.site_id=p_site and sm.user_id=target and sm.active and m.active and m.role in ('owner','manager','operator')) then raise exception 'assignee denied' using errcode='42501';end if;
  if i.state='confirmed' then dest:='assigned';end if;
  update public.sec_incidents set assignee_id=target,state=dest where id=i.id;
 elsif p_op='transition' then
  if p_detail-'note'-'next'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  dest:=p_detail->>'next';
  if not coalesce((i.state,dest) in (('new','review'),('review','confirmed'),('assigned','in_progress'),('in_progress','waiting_information'),('in_progress','waiting_third_party'),('waiting_information','in_progress'),('waiting_third_party','in_progress'),('in_progress','resolved'),('resolved','closed'),('closed','reopened'),('reopened','review')),false) then raise exception 'invalid transition' using errcode='22023';end if;
  if r not in ('owner','manager') and (i.assignee_id is distinct from auth.uid() or dest not in ('in_progress','waiting_information','waiting_third_party','resolved')) then raise exception 'manager required' using errcode='42501';end if;
  -- Critical source remains read-only in this candidate: no action may suppress the alarm.
  if i.priority='P1' then raise exception 'critical case requires separate qualified procedure' using errcode='42501';end if;
  update public.sec_incidents set state=dest,resolved_at=case when dest='resolved' then now() when dest='reopened' then null else resolved_at end,closure_reason=case when dest='closed' then msg when dest='reopened' then null else closure_reason end where id=i.id;
 elsif p_op='evidence' then
  if p_detail-'note'-'evidence_id'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  evidence:=(p_detail->>'evidence_id')::uuid;
  if not exists(select 1 from public.sec_evidence_files f where f.id=evidence and f.organization_id=p_org and f.site_id=p_site and f.owner_id=auth.uid()) then raise exception 'evidence denied' using errcode='42501';end if;
 elsif p_op='critical_ack' then
  if r not in ('owner','manager') or i.priority<>'P1' or p_detail-'note'<>'{}'::jsonb or i.state in ('closed','resolved') then raise exception 'critical acknowledgement denied' using errcode='42501';end if;
 elsif p_op='comment' then
  if p_detail-'note'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
 else raise exception 'unknown operation' using errcode='22023';end if;
 insert into public.sec_incident_notes(id,organization_id,site_id,incident_id,actor_id,kind,note,evidence_id,old_state,new_state) values(p_event,p_org,p_site,p_case,auth.uid(),case when p_op='critical_ack' then 'comment' else p_op end,msg,evidence,i.state,dest);
 out:=jsonb_build_object('event_id',p_event,'organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'case_id',p_case,'operation',p_op,'state',dest);
 if p_op='critical_ack' then out:=out||jsonb_build_object('acknowledged',true,'physical_action',false,'alarm_suppressed',false);end if;
 insert into public.sec_service_action_log(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),'case_'||p_op,p_case,h,out);
 return out;
end $f$;
create or replace function public.sec_site_report(p_org uuid,p_site uuid,p_start timestamptz,p_end timestamptz) returns jsonb language plpgsql security invoker set search_path=pg_catalog as $r$
declare out jsonb;
begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') then raise exception 'report denied' using errcode='42501';end if;
 if p_start is null or p_end is null or p_end<=p_start or p_end-p_start>interval '366 days' or p_end>now()+interval '1 minute' then raise exception 'invalid period' using errcode='22023';end if;
 select jsonb_build_object('organization_id',p_org,'site_id',p_site,'start',p_start,'end',p_end,'generated_at',now(),
 'incidents',(select jsonb_build_object('total',count(*),'open',count(*) filter(where state<>'closed'),'critical',count(*) filter(where priority='P1'),'closed',count(*) filter(where state='closed')) from public.sec_incidents where organization_id=p_org and site_id=p_site and occurred_at>=p_start and occurred_at<p_end),
 'attendance',(select jsonb_build_object('total',count(*),'reviewed',count(*) filter(where state='reviewed'),'rejected',count(*) filter(where state='rejected'),'pending',count(*) filter(where state='pending_review')) from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'patrols',(select jsonb_build_object('total',count(*),'reviewed',count(*) filter(where state='reviewed'),'running',count(*) filter(where state='running'),'overdue',count(*) filter(where state in ('planned','running') and ends_at<now()),'anomalies',(select count(*) from public.sec_field_events e where e.organization_id=p_org and e.site_id=p_site and e.operation='patrol_anomaly' and e.created_at>=p_start and e.created_at<p_end)) from public.sec_patrols where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'work',(select jsonb_build_object('total',count(*),'completed',count(*) filter(where state='completed'),'open',count(*) filter(where state not in ('completed','cancelled'))) from public.sec_work_orders where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'passages',(select jsonb_build_object('entries',count(*) filter(where direction='entry'),'exits',count(*) filter(where direction='exit')) from public.sec_passage_logs where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'occupancy_at_end',(select jsonb_build_object('visitors_inside',count(*) filter(where s.kind='visitor'),'vehicles_inside',count(*) filter(where s.kind='vehicle'),'visitors_overdue',count(*) filter(where s.kind='visitor' and s.recorded_at+make_interval(mins=>(s.details->>'duration_minutes')::integer)<=p_end),'vehicles_overdue',count(*) filter(where s.kind='vehicle' and s.recorded_at+make_interval(mins=>(s.details->>'duration_minutes')::integer)<=p_end),'physical_presence_certified',false) from public.sec_service_register s join lateral(select direction from public.sec_passage_logs l where l.organization_id=p_org and l.site_id=p_site and l.register_id=s.id and l.created_at<p_end order by l.sequence desc limit 1) last on last.direction='entry' where s.organization_id=p_org and s.site_id=p_site and s.kind in ('visitor','vehicle') and s.recorded_at<p_end),
 'warnings',(select count(*) from public.sec_observation_alerts where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'fire_source_events',(select count(*) from public.sec_fire_events where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'devices',(select jsonb_build_object('total',count(*),'recent_contact',count(*) filter(where observed_at between now()-interval '120 seconds' and now()),'unknown_contact',count(*) filter(where observed_at is null or observed_at<now()-interval '120 seconds' or observed_at>now())) from public.sec_devices where organization_id=p_org and site_id=p_site),
 'audit_events',(select count(*) from public.sec_audit_timeline where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'shifts',(select jsonb_build_object('total',count(*),'accepted',count(*) filter(where state='accepted'),'completed',count(*) filter(where state='completed'),'cancelled',count(*) filter(where state='cancelled')) from public.sec_shifts where organization_id=p_org and site_id=p_site and starts_at>=p_start and starts_at<p_end),
 'maintenance',(select jsonb_build_object('reviewed',count(*),'reviewed_cost_fcfa',coalesce(sum(cost_fcfa),0)) from public.sec_maintenance_details where organization_id=p_org and site_id=p_site and reviewed_at>=p_start and reviewed_at<p_end),
 'safety',(select jsonb_build_object('total',count(*),'closed',count(*) filter(where state='closed')) from public.sec_internal_safety where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'visitor_passes',(select jsonb_build_object('issued',count(*),'used',count(*) filter(where used_at is not null),'revoked',count(*) filter(where revoked_at is not null)) from public.sec_visit_passes where organization_id=p_org and site_id=p_site and issued_at>=p_start and issued_at<p_end),
 'confirmed_payments',(select jsonb_build_object('count',count(*),'amount_fcfa',coalesce(sum(amount_fcfa),0)) from public.sec_payment_receipts where organization_id=p_org and site_id=p_site and provider_confirmed_at>=p_start and provider_confirmed_at<p_end),
 'subscriptions',(select jsonb_build_object('active_at_end',count(*) filter(where starts_at<=p_end and ends_at>p_end),'started',count(*) filter(where starts_at>=p_start and starts_at<p_end)) from public.sec_subscriptions where organization_id=p_org and site_id=p_site),
 'register',(select jsonb_build_object('visitors',count(*) filter(where kind='visitor'),'vehicles',count(*) filter(where kind='vehicle'),'partners',count(*) filter(where kind='partner'),'compatibility',count(*) filter(where kind='compatibility')) from public.sec_service_register where organization_id=p_org and site_id=p_site and recorded_at>=p_start and recorded_at<p_end),
 'visible_support_cases',(select count(*) from public.sec_support_cases where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'personal_notifications',(select count(*) from public.sec_activity_notifications where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'diagnostics',(select jsonb_build_object('total',count(*),'completed',count(*) filter(where state='completed'),'expired_or_overdue',count(*) filter(where state='expired' or (state in ('requested','authorized') and expires_at<=now()))) from public.sec_diagnostic_requests where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'fire_states',(select jsonb_build_object('alarm',count(*) filter(where source_state='alarm'),'prealarm',count(*) filter(where source_state='prealarm'),'evacuation',count(*) filter(where source_state='evacuation'),'fault',count(*) filter(where source_state='fault'),'restored',count(*) filter(where source_state='restored')) from public.sec_fire_events where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'telemetry',(select jsonb_build_object('total',count(*),'online',count(*) filter(where status='online'),'offline',count(*) filter(where status='offline'),'fault',count(*) filter(where status='fault')) from public.sec_device_observations where organization_id=p_org and site_id=p_site and observed_at>=p_start and observed_at<p_end),
 'geofences_created',(select count(*) from public.sec_geofences where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'personal_evidence',(select count(*) from public.sec_evidence_files where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end),
 'personal_media_grants',(select count(*) from public.sec_media_grants where organization_id=p_org and site_id=p_site and created_at>=p_start and created_at<p_end)
 ) into out;
 return out;
end $r$;
create or replace function public.sec_org_report(p_org uuid,p_start timestamptz,p_end timestamptz) returns jsonb language plpgsql security invoker set search_path=pg_catalog as $r$
declare reports jsonb; totals jsonb; sites_count integer;
begin
 if p_start is null or p_end is null or p_end<=p_start or p_end-p_start>interval '366 days' or p_end>now()+interval '1 minute' then raise exception 'invalid period' using errcode='22023';end if;
 select coalesce(jsonb_agg(public.sec_site_report(p_org,s.id,p_start,p_end)||jsonb_build_object('site_name',s.name) order by s.id),'[]'::jsonb) into reports
 from public.sec_sites s where s.organization_id=p_org and sec_private.field_role(p_org,s.id) in ('owner','manager');
 sites_count:=jsonb_array_length(reports);
 if sites_count=0 then raise exception 'report denied' using errcode='42501';end if;
 select jsonb_build_object('incidents_total',sum((x->'incidents'->>'total')::bigint),'incidents_open',sum((x->'incidents'->>'open')::bigint),'incidents_closed',sum((x->'incidents'->>'closed')::bigint),'attendance_total',sum((x->'attendance'->>'total')::bigint),'patrols_total',sum((x->'patrols'->>'total')::bigint),'work_open',sum((x->'work'->>'open')::bigint),'devices_total',sum((x->'devices'->>'total')::bigint),'warnings',sum((x->>'warnings')::bigint),'fire_source_events',sum((x->>'fire_source_events')::bigint),
 'shifts_total',sum((x->'shifts'->>'total')::bigint),'maintenance_reviewed',sum((x->'maintenance'->>'reviewed')::bigint),'maintenance_cost_fcfa',sum((x->'maintenance'->>'reviewed_cost_fcfa')::bigint),
 'safety_total',sum((x->'safety'->>'total')::bigint),'visitor_passes_issued',sum((x->'visitor_passes'->>'issued')::bigint),
 'confirmed_payments_count',sum((x->'confirmed_payments'->>'count')::bigint),'confirmed_payments_fcfa',sum((x->'confirmed_payments'->>'amount_fcfa')::bigint),
 'active_subscriptions',sum((x->'subscriptions'->>'active_at_end')::bigint),'audit_events_visible',sum((x->>'audit_events')::bigint),
 'incidents_critical',sum((x->'incidents'->>'critical')::bigint),
 'attendance_reviewed',sum((x->'attendance'->>'reviewed')::bigint),'attendance_rejected',sum((x->'attendance'->>'rejected')::bigint),'attendance_pending',sum((x->'attendance'->>'pending')::bigint),
 'patrols_reviewed',sum((x->'patrols'->>'reviewed')::bigint),'patrols_running',sum((x->'patrols'->>'running')::bigint),'patrols_overdue',sum((x->'patrols'->>'overdue')::bigint),'patrol_anomalies',sum((x->'patrols'->>'anomalies')::bigint),
 'visitors_inside_at_end',sum((x->'occupancy_at_end'->>'visitors_inside')::bigint),'vehicles_inside_at_end',sum((x->'occupancy_at_end'->>'vehicles_inside')::bigint),'visitors_overdue_at_end',sum((x->'occupancy_at_end'->>'visitors_overdue')::bigint),'vehicles_overdue_at_end',sum((x->'occupancy_at_end'->>'vehicles_overdue')::bigint),'work_total',sum((x->'work'->>'total')::bigint),'work_completed',sum((x->'work'->>'completed')::bigint),
 'passages_entries',sum((x->'passages'->>'entries')::bigint),'passages_exits',sum((x->'passages'->>'exits')::bigint),
 'devices_recent_contact',sum((x->'devices'->>'recent_contact')::bigint),'devices_unknown_contact',sum((x->'devices'->>'unknown_contact')::bigint),
 'shifts_accepted',sum((x->'shifts'->>'accepted')::bigint),'shifts_completed',sum((x->'shifts'->>'completed')::bigint),'shifts_cancelled',sum((x->'shifts'->>'cancelled')::bigint),
 'safety_closed',sum((x->'safety'->>'closed')::bigint),'visitor_passes_used',sum((x->'visitor_passes'->>'used')::bigint),'visitor_passes_revoked',sum((x->'visitor_passes'->>'revoked')::bigint),
 'subscriptions_started',sum((x->'subscriptions'->>'started')::bigint),
 'register_visitors',sum((x->'register'->>'visitors')::bigint),'register_vehicles',sum((x->'register'->>'vehicles')::bigint),'register_partners',sum((x->'register'->>'partners')::bigint),'register_compatibility',sum((x->'register'->>'compatibility')::bigint),
 'visible_support_cases',sum((x->>'visible_support_cases')::bigint),'personal_notifications',sum((x->>'personal_notifications')::bigint)) || jsonb_build_object(
 'diagnostics_total',sum((x->'diagnostics'->>'total')::bigint),'diagnostics_completed',sum((x->'diagnostics'->>'completed')::bigint),'diagnostics_expired_or_overdue',sum((x->'diagnostics'->>'expired_or_overdue')::bigint),
 'fire_alarm',sum((x->'fire_states'->>'alarm')::bigint),'fire_prealarm',sum((x->'fire_states'->>'prealarm')::bigint),'fire_evacuation',sum((x->'fire_states'->>'evacuation')::bigint),'fire_fault',sum((x->'fire_states'->>'fault')::bigint),'fire_restored',sum((x->'fire_states'->>'restored')::bigint),
 'telemetry_total',sum((x->'telemetry'->>'total')::bigint),'telemetry_online',sum((x->'telemetry'->>'online')::bigint),'telemetry_offline',sum((x->'telemetry'->>'offline')::bigint),'telemetry_fault',sum((x->'telemetry'->>'fault')::bigint),
 'geofences_created',sum((x->>'geofences_created')::bigint),'personal_evidence',sum((x->>'personal_evidence')::bigint),'personal_media_grants',sum((x->>'personal_media_grants')::bigint)) into totals from jsonb_array_elements(reports) q(x);
 return jsonb_build_object('organization_id',p_org,'start',p_start,'end',p_end,'generated_at',now(),'authorized_site_count',sites_count,'totals',totals,'sites',reports);
end $r$;
create function public.sec_presence_period(p_org uuid,p_site uuid,p_start timestamptz,p_end timestamptz) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $period$
declare r text; n bigint; agents jsonb;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager') then raise exception 'period report denied' using errcode='42501';end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_end<=p_start or p_end-p_start>interval '31 days' or p_end>now()+interval '5 minutes' then raise exception 'invalid period' using errcode='22023';end if;
 select count(*) into n from public.sec_shifts where organization_id=p_org and site_id=p_site and starts_at>=p_start and starts_at<p_end;
 if n>5000 then raise exception 'period too large; shorten the period' using errcode='54000';end if;
 with evaluated as materialized(
  select s.id,s.agent_id,s.state,extract(epoch from s.ends_at-s.starts_at)::bigint as planned,public.sec_presence_report(p_org,p_site,s.id) as v
  from public.sec_shifts s where s.organization_id=p_org and s.site_id=p_site and s.starts_at>=p_start and s.starts_at<p_end
 ), grouped as(
  select agent_id,count(*) as shifts_total,count(*) filter(where state='cancelled') as cancelled,
  count(*) filter(where v->>'attendance_status'='reviewed_complete') as reviewed_complete,
  count(*) filter(where v->>'attendance_status'='absence_reviewed') as absence_reviewed,
  count(*) filter(where v->>'attendance_status' in ('scheduled','in_progress_unconfirmed')) as scheduled_or_current,
  count(*) filter(where v->>'attendance_status' not in ('reviewed_complete','absence_reviewed','cancelled','scheduled','in_progress_unconfirmed')) as unresolved,
  coalesce(sum(planned) filter(where state<>'cancelled'),0) as scheduled_seconds,
  sum((v->>'worked_seconds')::bigint) filter(where v->>'attendance_status'='reviewed_complete') as reviewed_worked_seconds,
  sum((v->>'pause_seconds')::bigint) filter(where v->>'attendance_status'='reviewed_complete') as reviewed_pause_seconds,
  sum((v->>'late_seconds')::bigint) filter(where v->>'attendance_status'='reviewed_complete') as reviewed_late_seconds,
  sum((v->>'early_departure_seconds')::bigint) filter(where v->>'attendance_status'='reviewed_complete') as reviewed_early_departure_seconds
  from evaluated group by agent_id
 ), overtime as(
 select e.agent_id,count(*) filter(where y.receipt->>'state'='approved') as approved_overtime_claims,
 coalesce(sum((x.receipt->>'seconds')::bigint) filter(where y.receipt->>'state'='approved'),0) as approved_overtime_seconds,
 count(*) filter(where y.id is null) as pending_overtime_claims,
 count(*) filter(where y.receipt->>'state'='rejected') as rejected_overtime_claims
 from evaluated e join public.sec_erp_events x on x.organization_id=p_org and x.site_id=p_site and x.operation='overtime_submit' and x.target_id=e.id and x.actor_id=e.agent_id
 left join public.sec_erp_events y on y.organization_id=p_org and y.site_id=p_site and y.operation='overtime_review' and y.target_id=x.id
 group by e.agent_id
 ) select coalesce(jsonb_agg(to_jsonb(g)||jsonb_build_object('approved_overtime_claims',coalesce(o.approved_overtime_claims,0),'approved_overtime_seconds',coalesce(o.approved_overtime_seconds,0),'pending_overtime_claims',coalesce(o.pending_overtime_claims,0),'rejected_overtime_claims',coalesce(o.rejected_overtime_claims,0)) order by g.agent_id),'[]'::jsonb) into agents from grouped g left join overtime o using(agent_id);
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'start',p_start,'end',p_end,'generated_at',now(),'shift_count',n,'agents',agents,'period_basis','shift_start','physical_presence_certified',false,'payroll_instruction',false,'overtime_calculated',false,'approved_overtime_included',true);
end $period$;
revoke all on function public.sec_presence_period(uuid,uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.sec_presence_period(uuid,uuid,timestamptz,timestamptz) to authenticated;
-- Overtime declarations are administrative records; no payroll rate or physical proof is inferred.
create function sec_private.presence_overtime(p_org uuid,p_site uuid,p_op text,p_event uuid,p_shift uuid,p_detail jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $ot$
declare r text;sh public.sec_shifts%rowtype;old public.sec_erp_events%rowtype;claim public.sec_erp_events%rowtype;st timestamptz;en timestamptz;why text;decision text;h text;v jsonb;claim_id uuid;operation_name text;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_op not in ('list','submit','review') or p_shift is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'overtime denied' using errcode='42501';end if;
 select * into sh from public.sec_shifts where id=p_shift and organization_id=p_org and site_id=p_site and (r in ('owner','manager') or agent_id=auth.uid()) for update;
 if not found then raise exception 'shift denied' using errcode='42501';end if;
 if p_op='list' then
  if p_event is not null or p_detail<>'{}'::jsonb then raise exception 'invalid list' using errcode='22023';end if;
  select coalesce(jsonb_agg(x.receipt||jsonb_build_object('decision',coalesce(y.receipt->>'state','pending_review'),'review_reason',y.receipt->>'review_reason','reviewer_id',y.actor_id) order by x.created_at,x.id),'[]'::jsonb) into v
  from public.sec_erp_events x left join public.sec_erp_events y on y.organization_id=p_org and y.site_id=p_site and y.operation='overtime_review' and y.target_id=x.id
  where x.organization_id=p_org and x.site_id=p_site and x.operation='overtime_submit' and x.target_id=sh.id;
 else
  if p_event is null or (p_op='submit' and sh.agent_id<>auth.uid()) or (p_op='review' and (r not in ('owner','manager') or sh.agent_id=auth.uid())) then raise exception 'independent review required' using errcode='42501';end if;
  operation_name:='overtime_'||p_op;
  h:=encode(sha256(convert_to(jsonb_build_array(p_shift,p_detail)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended(p_event::text,9));
  select * into old from public.sec_erp_events where id=p_event;
  if found then
   if old.organization_id<>p_org or old.site_id<>p_site or old.actor_id<>auth.uid() or old.operation<>operation_name or old.detail_hash<>h then raise exception 'event conflict' using errcode='23505';end if;
   v:=old.receipt;
  elsif p_op='submit' then
   if p_detail-'starts_at'-'ends_at'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'starts_at') is distinct from 'string' or jsonb_typeof(p_detail->'ends_at') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid claim' using errcode='22023';end if;
   st:=(p_detail->>'starts_at')::timestamptz;en:=(p_detail->>'ends_at')::timestamptz;why:=trim(p_detail->>'reason');
   if not isfinite(st) or not isfinite(en) or en<=st or en-st>interval '24 hours' or en>now() or sh.state<>'completed' or not ((en=sh.starts_at) or (st=sh.ends_at)) or length(why) not between 1 and 500 or why ~ '[[:cntrl:]]' then raise exception 'invalid claim interval' using errcode='22023';end if;
   perform pg_advisory_xact_lock(hashtextextended(p_org::text||sh.agent_id::text,10));
   if exists(select 1 from public.sec_shifts where organization_id=p_org and agent_id=sh.agent_id and state<>'cancelled' and starts_at<en and ends_at>st) or exists(select 1 from public.sec_erp_events x where x.organization_id=p_org and x.actor_id=sh.agent_id and x.operation='overtime_submit' and (x.receipt->>'starts_at')::timestamptz<en and (x.receipt->>'ends_at')::timestamptz>st and not exists(select 1 from public.sec_erp_events y where y.organization_id=p_org and y.site_id=x.site_id and y.operation='overtime_review' and y.target_id=x.id and y.receipt->>'state'='rejected')) then raise exception 'overlapping work claim' using errcode='23505';end if;
   if (select count(*) from public.sec_erp_events where organization_id=p_org and site_id=p_site and operation='overtime_submit' and target_id=sh.id)>=20 then raise exception 'claim limit' using errcode='54000';end if;
   v:=jsonb_build_object('claim_id',p_event,'shift_id',sh.id,'worker_id',sh.agent_id,'starts_at',st,'ends_at',en,'seconds',floor(extract(epoch from en-st))::bigint,'reason',why,'state','pending_review');
   insert into public.sec_erp_events(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),operation_name,sh.id,h,v);
  else
   if p_detail-'claim_id'-'decision'-'reason'<>'{}'::jsonb or jsonb_typeof(p_detail->'claim_id') is distinct from 'string' or jsonb_typeof(p_detail->'decision') is distinct from 'string' or jsonb_typeof(p_detail->'reason') is distinct from 'string' then raise exception 'invalid review' using errcode='22023';end if;
   claim_id:=(p_detail->>'claim_id')::uuid;decision:=p_detail->>'decision';why:=trim(p_detail->>'reason');
   if decision not in ('approved','rejected') or length(why) not between 1 and 500 or why ~ '[[:cntrl:]]' then raise exception 'invalid review' using errcode='22023';end if;
   select * into claim from public.sec_erp_events where id=claim_id and organization_id=p_org and site_id=p_site and operation='overtime_submit' and target_id=sh.id and actor_id=sh.agent_id;
   if not found then raise exception 'claim denied' using errcode='42501';end if;
   if exists(select 1 from public.sec_erp_events where organization_id=p_org and site_id=p_site and operation='overtime_review' and target_id=claim_id) then raise exception 'already reviewed' using errcode='23505';end if;
   if decision='approved' then
    perform pg_advisory_xact_lock(hashtextextended(p_org::text||sh.agent_id::text,10));
    if sh.state<>'completed' or public.sec_presence_report(p_org,p_site,sh.id)->>'attendance_status' is distinct from 'reviewed_complete' then raise exception 'ordinary attendance review required' using errcode='22023';end if;
    if exists(select 1 from public.sec_shifts where organization_id=p_org and agent_id=sh.agent_id and state<>'cancelled' and starts_at<(claim.receipt->>'ends_at')::timestamptz and ends_at>(claim.receipt->>'starts_at')::timestamptz) then raise exception 'overlapping work claim' using errcode='23505';end if;
   end if;
   v:=claim.receipt||jsonb_build_object('state',decision,'reviewer_id',auth.uid(),'review_reason',why);
   insert into public.sec_erp_events(id,organization_id,site_id,actor_id,operation,target_id,detail_hash,receipt) values(p_event,p_org,p_site,auth.uid(),operation_name,claim_id,h,v);
  end if;
 end if;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'event_id',p_event,'shift_id',p_shift,'result',v,'payroll_instruction',false,'physical_presence_certified',false);
end $ot$;
revoke all on function sec_private.presence_overtime(uuid,uuid,text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function sec_private.presence_overtime(uuid,uuid,text,uuid,uuid,jsonb) to authenticated;
create function public.sec_presence_overtime(p_org uuid,p_site uuid,p_op text,p_event uuid,p_shift uuid,p_detail jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $ot_rpc$select sec_private.presence_overtime(p_org,p_site,p_op,p_event,p_shift,p_detail)$ot_rpc$;
revoke all on function public.sec_presence_overtime(uuid,uuid,text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.sec_presence_overtime(uuid,uuid,text,uuid,uuid,jsonb) to authenticated;
create function public.sec_contract_assignments(p_org uuid,p_site uuid,p_team uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $ca$
declare v jsonb;begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') or not exists(select 1 from public.sec_business_catalog where id=p_team and organization_id=p_org and site_id=p_site and kind='team') then raise exception 'assignment denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(e.receipt||jsonb_build_object('assignment_state',case when z.id is null then 'assigned' else 'released' end,'release_reason',z.receipt->>'reason','linked_shifts',coalesce(j.linked_shifts,0),'open_shifts',coalesce(j.open_shifts,0),'completed_shifts',coalesce(j.completed_shifts,0),'cancelled_shifts',coalesce(j.cancelled_shifts,0),'scheduled_seconds',coalesce(j.scheduled_seconds,0)) order by e.created_at desc,e.id),'[]'::jsonb) into v from (select * from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and target_id=p_team and operation='contract_assign' order by created_at desc,id limit 100)e left join public.sec_business_catalog_events z on z.organization_id=p_org and z.site_id=p_site and z.target_id=p_team and z.operation='contract_release' and z.receipt->>'assignment_id'=e.id::text left join lateral(select count(*) linked_shifts,count(*) filter(where s.state in ('planned','accepted')) open_shifts,count(*) filter(where s.state='completed') completed_shifts,count(*) filter(where s.state='cancelled') cancelled_shifts,sum(extract(epoch from s.ends_at-s.starts_at)::bigint) filter(where s.state<>'cancelled') scheduled_seconds from public.sec_business_catalog_events x join public.sec_shifts s on s.id=(x.receipt->>'shift_id')::uuid and s.organization_id=p_org and s.site_id=p_site where x.organization_id=p_org and x.site_id=p_site and x.operation='contract_shift_link' and x.receipt->>'assignment_id'=e.id::text) j on true;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'team_id',p_team,'rows',v,'physical_access',false);
end $ca$;
revoke all on function public.sec_contract_assignments(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.sec_contract_assignments(uuid,uuid,uuid) to authenticated;
create function public.sec_attendance_pointer(p_org uuid,p_site uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $ptr$
declare r text;sh public.sec_shifts%rowtype;x record;phase text:='off_duty';next_actions jsonb:='[]';recent jsonb;team jsonb:='[]';n bigint;last_at timestamptz;pending integer:=0;anomaly boolean:=false;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') then raise exception 'pointer denied' using errcode='42501';end if;
 select count(*) into n from public.sec_shifts where organization_id=p_org and site_id=p_site and agent_id=auth.uid() and state='accepted' and starts_at<=now() and ends_at>=now();
 if n=1 then
  select * into sh from public.sec_shifts where organization_id=p_org and site_id=p_site and agent_id=auth.uid() and state='accepted' and starts_at<=now() and ends_at>=now();
  for x in select * from (select id,action,observed_at,state from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site and reporter_id=auth.uid() and observed_at between sh.starts_at and sh.ends_at and state<>'rejected' union all select id,kind,observed_at,case when state='approved' then 'reviewed' else 'pending_review' end from public.sec_presence_exceptions where organization_id=p_org and site_id=p_site and shift_id=sh.id and worker_id=auth.uid() and kind<>'absence' and state<>'rejected') q order by observed_at,id loop
   if x.state='pending_review' then pending:=pending+1;end if;
   if last_at is not null and x.observed_at<=last_at then anomaly:=true;exit;end if;
   if phase='off_duty' and x.action='arrival' then phase:='on_duty';elsif phase='on_duty' and x.action='pause_start' then phase:='on_break';elsif phase='on_break' and x.action='pause_end' then phase:='on_duty';elsif phase='on_duty' and x.action='departure' then phase:='finished';else anomaly:=true;exit;end if;
   last_at:=x.observed_at;
  end loop;
  if anomaly then phase:='review_required';else next_actions:=case phase when 'off_duty' then '["arrival"]'::jsonb when 'on_duty' then '["pause_start","departure"]'::jsonb when 'on_break' then '["pause_end"]'::jsonb else '[]'::jsonb end;end if;
 elsif n>1 then phase:='review_required';end if;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.observed_at desc,d.id),'[]'::jsonb) into recent from (select id,action,state,observed_at,accuracy_m from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site and reporter_id=auth.uid() order by observed_at desc,id limit 20)d;
 if r in ('owner','manager') then select coalesce(jsonb_agg(to_jsonb(d) order by d.observed_at desc,d.id),'[]'::jsonb) into team from (select id,reporter_id,action,state,observed_at,accuracy_m from public.sec_attendance_drafts where organization_id=p_org and site_id=p_site order by observed_at desc,id limit 50)d;end if;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'shift_id',sh.id,'phase',phase,'pending',pending,'allowed_actions',next_actions,'mine',recent,'team',team,'can_manage',r in ('owner','manager'),'physical_presence_certified',false);
end $ptr$;
revoke all on function public.sec_attendance_pointer(uuid,uuid) from public,anon,authenticated;
grant execute on function public.sec_attendance_pointer(uuid,uuid) to authenticated;
-- State-guided clocking, reuses the attendance draft journal. Never physical certification.
create function sec_private.attendance_record(p_org uuid,p_site uuid,p_shift uuid,p_event uuid,p_action text,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $ar$
declare sh public.sec_shifts%rowtype; old public.sec_attendance_drafts%rowtype; snap jsonb; obs timestamptz; lat double precision; lon double precision; accuracy double precision; src text; mock boolean;
begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager','operator') or p_shift is null or p_event is null or p_action is null or p_action not in ('arrival','pause_start','pause_end','departure') then raise exception 'record denied' using errcode='42501';end if;
 if jsonb_typeof(p_detail) is distinct from 'object' or p_detail-'lat'-'lon'-'accuracy_m'-'observed_at'-'source'-'mock_reported'<>'{}'::jsonb or octet_length(p_detail::text)>2048 or jsonb_typeof(p_detail->'lat') is distinct from 'number' or jsonb_typeof(p_detail->'lon') is distinct from 'number' or jsonb_typeof(p_detail->'accuracy_m') is distinct from 'number' or jsonb_typeof(p_detail->'observed_at') is distinct from 'string' or jsonb_typeof(p_detail->'source') is distinct from 'string' then raise exception 'invalid evidence' using errcode='22023';end if;
 lat:=(p_detail->>'lat')::double precision;lon:=(p_detail->>'lon')::double precision;accuracy:=(p_detail->>'accuracy_m')::double precision;obs:=(p_detail->>'observed_at')::timestamptz;src:=p_detail->>'source';mock:=(p_detail->>'mock_reported')::boolean;
 if not isfinite(obs) or lat not between -90 and 90 or lon not between -180 and 180 or accuracy<=0 or accuracy>100 or not coalesce((src='browser' and mock is null) or (src='android' and mock is false),false) then raise exception 'invalid position' using errcode='22023';end if;
 select * into sh from public.sec_shifts where id=p_shift and organization_id=p_org and site_id=p_site and agent_id=auth.uid() for update;
 if not found then raise exception 'shift denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||auth.uid()::text,10));
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,422));
 select * into old from public.sec_attendance_drafts where request_id=p_event;
 if found then
  if old.organization_id<>p_org or old.site_id<>p_site or old.reporter_id<>auth.uid() or old.action<>p_action or old.lat<>lat or old.lon<>lon or old.accuracy_m<>accuracy or old.observed_at<>obs or old.source<>src or old.mock_reported is distinct from mock or old.qr_challenge_id is not null or obs not between sh.starts_at and sh.ends_at then raise exception 'event conflict' using errcode='23505';end if;
 else
  if sh.state<>'accepted' or now() not between sh.starts_at and sh.ends_at or obs not between greatest(sh.starts_at,now()-interval '120 seconds') and now() then raise exception 'shift or evidence unavailable' using errcode='22023';end if;
  snap:=public.sec_attendance_pointer(p_org,p_site);
  if snap->>'shift_id' is distinct from p_shift::text or not ((snap->'allowed_actions')?p_action) or exists(select 1 from public.sec_attendance_drafts d where d.organization_id=p_org and d.site_id=p_site and d.reporter_id=auth.uid() and d.observed_at between sh.starts_at and sh.ends_at and d.observed_at>=obs and d.state<>'rejected') or exists(select 1 from public.sec_presence_exceptions x where x.organization_id=p_org and x.site_id=p_site and x.shift_id=sh.id and x.state<>'rejected' and (x.kind='absence' or x.observed_at>=obs)) then raise exception 'sequence denied' using errcode='22023';end if;
  insert into public.sec_attendance_drafts(organization_id,site_id,reporter_id,request_id,action,lat,lon,accuracy_m,observed_at,source,mock_reported) values(p_org,p_site,auth.uid(),p_event,p_action,lat,lon,accuracy,obs,src,mock) returning * into old;
  insert into public.sec_access_audit(organization_id,site_id,actor_id,operation,object_id) values(p_org,p_site,auth.uid(),'attendance_pointer_record',old.id);
 end if;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'shift_id',p_shift,'event_id',p_event,'action',p_action,'draft_id',old.id,'state',old.state,'physical_presence_certified',false);
end $ar$;
revoke all on function sec_private.attendance_record(uuid,uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function sec_private.attendance_record(uuid,uuid,uuid,uuid,text,jsonb) to authenticated;
create function public.sec_attendance_record(p_org uuid,p_site uuid,p_shift uuid,p_event uuid,p_action text,p_detail jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $ar_rpc$select sec_private.attendance_record(p_org,p_site,p_shift,p_event,p_action,p_detail)$ar_rpc$;
revoke all on function public.sec_attendance_record(uuid,uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.sec_attendance_record(uuid,uuid,uuid,uuid,text,jsonb) to authenticated;
ALTER TABLE public.sec_access_audit DROP CONSTRAINT sec_access_audit_operation_check;
ALTER TABLE public.sec_access_audit ADD CONSTRAINT sec_access_audit_operation_check CHECK (operation IN ('evidence_download','site_members_read','integration_list_read','audit_export','retention_policy_change','environment_threshold_set','environment_threshold_remove','media_grant_revoke','media_open_authorized','alarm_ack','alarm_escalate','alarm_review','evidence_share_create','evidence_share_revoke','evidence_share_download','tracker_config','device_register','device_bind','device_revoke','support_attachment_add','support_attachment_revoke','support_attachment_download','support_agent_enable','support_agent_disable','evidence_inventory_read','evidence_integrity_check','presence_qr_issue','presence_qr_consume','presence_exception_submit','presence_exception_review','evidence_policy_change','attendance_pointer_record'));
create function public.sec_contract_budget(p_org uuid,p_site uuid,p_contract uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $budget$
declare cap bigint;used bigint;items jsonb;total bigint;begin
 if coalesce(sec_private.field_role(p_org,p_site),'') not in ('owner','manager') or not exists(select 1 from public.sec_business_catalog where id=p_contract and organization_id=p_org and site_id=p_site and kind='contract') then raise exception 'budget denied' using errcode='42501';end if;
 select (receipt->>'budget_fcfa')::bigint into cap from public.sec_business_catalog_events where organization_id=p_org and site_id=p_site and target_id=p_contract and operation='contract_budget_set' order by created_at desc,id desc limit 1;
 select count(*),coalesce(sum((receipt->>'cost_fcfa')::bigint),0) into total,used from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=p_contract and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=p_contract and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text);
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.cost_id),'[]'::jsonb) into items from (select e.id cost_id,e.created_at,(e.receipt->>'cost_fcfa')::bigint cost_fcfa,e.receipt->>'reason' reason from public.sec_business_catalog_events e where e.organization_id=p_org and e.site_id=p_site and e.target_id=p_contract and e.operation='contract_cost_commit' and not exists(select 1 from public.sec_business_catalog_events z where z.organization_id=p_org and z.site_id=p_site and z.target_id=p_contract and z.operation='contract_cost_release' and z.receipt->>'cost_id'=e.id::text) order by e.created_at desc,e.id limit 100)x;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'contract_id',p_contract,'budget_fcfa',cap,'committed_fcfa',used,'remaining_fcfa',cap-used,'active_count',total,'rows',items,'payment_instruction',false);
end $budget$;
revoke all on function public.sec_contract_budget(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.sec_contract_budget(uuid,uuid,uuid) to authenticated;
-- Reuse existing consent-aware inbox. No provider delivery or sensitive reasons.
create function sec_private.overtime_activity_notify() returns trigger language plpgsql security definer set search_path=pg_catalog as $notify$
declare worker uuid; shift_id uuid; event_name text;
begin
 if new.operation not in ('overtime_submit','overtime_review') then return new;end if;
 shift_id:=(new.receipt->>'shift_id')::uuid;
 select s.agent_id into worker from public.sec_shifts s where s.id=shift_id and s.organization_id=new.organization_id and s.site_id=new.site_id;
 if not found or worker is distinct from (new.receipt->>'worker_id')::uuid then raise exception 'overtime notification scope mismatch' using errcode='22023';end if;
 if new.operation='overtime_submit' then
  event_name:='overtime_pending_review';
 elsif new.receipt->>'state' in ('approved','rejected') then
  event_name:='overtime_'||(new.receipt->>'state');
 else raise exception 'overtime notification state mismatch' using errcode='22023';end if;
 insert into public.sec_activity_notifications(organization_id,site_id,user_id,source,source_id,event_type)
 select new.organization_id,new.site_id,m.user_id,'shift',new.id,event_name
 from public.sec_memberships m join public.sec_site_memberships sm using(organization_id,user_id)
 join public.sec_sites s on s.id=sm.site_id and s.organization_id=sm.organization_id
 join public.sec_organizations o on o.id=s.organization_id
 where m.organization_id=new.organization_id and sm.site_id=new.site_id and m.active and sm.active and s.active and o.active
 and ((new.operation='overtime_submit' and m.role in ('owner','manager') and m.user_id<>worker) or (new.operation='overtime_review' and m.user_id=worker and m.role in ('owner','manager','operator')))
 on conflict do nothing;
 return new;
end $notify$;
revoke all on function sec_private.overtime_activity_notify() from public,anon,authenticated;
create trigger activity_overtime after insert on public.sec_erp_events for each row execute function sec_private.overtime_activity_notify();
COMMIT;
