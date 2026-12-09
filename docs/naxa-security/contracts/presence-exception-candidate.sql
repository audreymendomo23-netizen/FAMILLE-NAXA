-- Explicit manual exception: no fabricated GPS, no automatic approval, no payroll effect.
begin;
create function sec_private.presence_exception(p_org uuid,p_site uuid,p_op text,p_id uuid default null,p_shift uuid default null,p_detail jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare r text;sh public.sec_shifts%rowtype;v public.sec_presence_exceptions%rowtype;k text;why text;obs timestamptz;decision text;result jsonb;
begin
 r:=sec_private.field_role(p_org,p_site);
 if coalesce(r,'') not in ('owner','manager','operator') or p_op is null or jsonb_typeof(p_detail) is distinct from 'object' or octet_length(p_detail::text)>2048 then raise exception 'denied' using errcode='42501';end if;
 if p_op='list' and p_id is null and p_shift is not null and p_detail='{}'::jsonb then
  select * into sh from public.sec_shifts where id=p_shift and organization_id=p_org and site_id=p_site and (r in ('owner','manager') or agent_id=auth.uid());
  if not found then raise exception 'shift denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into result from (select * from public.sec_presence_exceptions where organization_id=p_org and site_id=p_site and shift_id=p_shift order by created_at desc,id limit 100)x;
 elsif p_op='submit' and p_id is not null and p_shift is not null then
  if p_detail-'kind'-'observed_at'-'reason'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  k:=p_detail->>'kind';why:=trim(coalesce(p_detail->>'reason',''));obs:=(p_detail->>'observed_at')::timestamptz;
  if k is null or k not in ('arrival','departure','pause_start','pause_end','absence') or length(why) not between 1 and 500 or why ~ '[[:cntrl:]]' or (k='absence')<>(obs is null) then raise exception 'invalid exception' using errcode='22023';end if;
  select * into sh from public.sec_shifts where id=p_shift and organization_id=p_org and site_id=p_site and agent_id=auth.uid() for update;
  if not found then raise exception 'shift denied' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,421));
  select * into v from public.sec_presence_exceptions where id=p_id;
  if found then
   if v.organization_id<>p_org or v.site_id<>p_site or v.shift_id<>p_shift or v.worker_id<>auth.uid() or v.kind<>k or v.reason<>why or v.observed_at is distinct from obs then raise exception 'event conflict' using errcode='23505';end if;
  else
   if sh.state not in ('accepted','completed') or (k='absence' and now()<sh.ends_at) or (obs is not null and (obs not between sh.starts_at and sh.ends_at or obs>now())) then raise exception 'invalid shift window' using errcode='22023';end if;
   if exists(select 1 from public.sec_presence_exceptions where shift_id=p_shift and kind=k and observed_at is not distinct from obs and state in ('pending_review','approved')) then raise exception 'duplicate exception' using errcode='23505';end if;
   insert into public.sec_presence_exceptions(id,organization_id,site_id,shift_id,worker_id,kind,observed_at,reason) values(p_id,p_org,p_site,p_shift,auth.uid(),k,obs,why) returning * into v;
   insert into public.sec_access_audit(organization_id,site_id,actor_id,operation,object_id) values(p_org,p_site,auth.uid(),'presence_exception_submit',v.id);
  end if;
  result:=to_jsonb(v);
 elsif p_op='review' and p_id is not null and p_shift is not null then
  if r not in ('owner','manager') then raise exception 'manager required' using errcode='42501';end if;
  if p_detail-'decision'-'reason'<>'{}'::jsonb then raise exception 'invalid fields' using errcode='22023';end if;
  decision:=p_detail->>'decision';why:=trim(coalesce(p_detail->>'reason',''));
  if decision is null or decision not in ('approved','rejected') or length(why) not between 1 and 500 or why ~ '[[:cntrl:]]' then raise exception 'invalid review' using errcode='22023';end if;
  select * into sh from public.sec_shifts where id=p_shift and organization_id=p_org and site_id=p_site for update;
  if not found then raise exception 'shift denied' using errcode='42501';end if;
  select * into v from public.sec_presence_exceptions where id=p_id and organization_id=p_org and site_id=p_site and shift_id=p_shift for update;
  if not found or v.worker_id=auth.uid() then raise exception 'independent review required' using errcode='42501';end if;
  if v.state<>'pending_review' then
   if v.state<>decision or v.reviewer_id<>auth.uid() or v.review_reason<>why then raise exception 'already reviewed' using errcode='23505';end if;
  else
   if decision='approved' and sh.state not in ('accepted','completed') then raise exception 'invalid shift state' using errcode='22023';end if;
   if decision='approved' and v.kind='absence' and (exists(select 1 from public.sec_attendance_drafts d where d.organization_id=p_org and d.site_id=p_site and d.reporter_id=sh.agent_id and d.observed_at between sh.starts_at and sh.ends_at and d.state<>'rejected') or exists(select 1 from public.sec_presence_exceptions e where e.shift_id=p_shift and e.kind<>'absence' and e.state<>'rejected')) then raise exception 'conflicting evidence' using errcode='22023';end if;
   if decision='approved' and v.kind<>'absence' and exists(select 1 from public.sec_presence_exceptions e where e.shift_id=p_shift and e.kind='absence' and e.state='approved') then raise exception 'conflicting absence' using errcode='22023';end if;
   update public.sec_presence_exceptions set state=decision,reviewer_id=auth.uid(),review_reason=why,reviewed_at=clock_timestamp() where id=v.id returning * into v;
   insert into public.sec_access_audit(organization_id,site_id,actor_id,operation,object_id) values(p_org,p_site,auth.uid(),'presence_exception_review',v.id);
  end if;
  result:=to_jsonb(v);
 else raise exception 'invalid operation' using errcode='22023';end if;
 return jsonb_build_object('organization_id',p_org,'site_id',p_site,'actor_id',auth.uid(),'operation',p_op,'shift_id',p_shift,'result',result,'physical_presence_certified',false);
end $f$;
revoke all on function sec_private.presence_exception(uuid,uuid,text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function sec_private.presence_exception(uuid,uuid,text,uuid,uuid,jsonb) to authenticated;
create function public.sec_presence_exception(p_org uuid,p_site uuid,p_op text,p_id uuid default null,p_shift uuid default null,p_detail jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $r$select sec_private.presence_exception(p_org,p_site,p_op,p_id,p_shift,p_detail)$r$;
revoke all on function public.sec_presence_exception(uuid,uuid,text,uuid,uuid,jsonb) from public,anon;
grant execute on function public.sec_presence_exception(uuid,uuid,text,uuid,uuid,jsonb) to authenticated;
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
commit;
