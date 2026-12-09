-- Reviewed candidate ONLY. Exact hosted baseline source 3ec62894f84801bbb7ce10608515ceece3105fb1. No table changes or live execution.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SELECT pg_advisory_xact_lock(hashtext('naxa-security-wave4-upgrade'));
DO $guard$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.erp_action(uuid,uuid,uuid,text,uuid,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_erp_action$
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
end $old_erp_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: erp_action'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.catalog_action(uuid,uuid,uuid,text,uuid,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_catalog_action$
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
end $old_catalog_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: catalog_action'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid=to_regprocedure('sec_private.service_action(uuid,uuid,uuid,text,uuid,jsonb)') AND l.lanname='plpgsql' AND p.prosecdef AND p.proconfig=ARRAY['search_path=pg_catalog'] AND p.prosrc=$old_service_action$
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
end $old_service_action$) THEN RAISE EXCEPTION 'SECURITY upgrade baseline mismatch: service_action'; END IF;
END $guard$;
create or replace function sec_private.erp_action(p_org uuid,p_site uuid,p_event uuid,p_op text,p_target uuid,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare r text;old public.sec_erp_events%rowtype;h text;out jsonb;sh public.sec_shifts%rowtype;w public.sec_work_orders%rowtype;m public.sec_maintenance_details%rowtype;agent uuid;dev uuid;st timestamptz;en timestamptz;label_value text;diag text;amount bigint;next_state text;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_event is null or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>4096 then raise exception 'denied' using errcode='42501';end if;
 if p_op in ('shift_create','shift_cancel','shift_replace','maintenance_assign','maintenance_review') and r not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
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
declare k text;row public.sec_business_catalog%rowtype;old public.sec_business_catalog_events%rowtype;h text;v jsonb;delta bigint;parent uuid;member uuid;device uuid;d1 date;d2 date;money bigint;minimum_value bigint;before_revision jsonb;after_revision jsonb;new_label text;new_until date;revision_reason text;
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
 elsif p_op in ('archive','stock_move','revise') then
  select * into row from public.sec_business_catalog where id=p_target and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'target denied' using errcode='42501';end if;
  if row.state<>'active' then raise exception 'inactive target' using errcode='22023';end if;
  if p_op='archive' then
   if p_detail<>'{}'::jsonb or (row.kind='part' and row.quantity<>0) or exists(select 1 from public.sec_business_catalog where parent_id=row.id and state='active') then raise exception 'active dependencies or stock' using errcode='22023';end if;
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
COMMIT;
