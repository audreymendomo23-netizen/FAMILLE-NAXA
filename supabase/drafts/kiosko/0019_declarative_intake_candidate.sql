-- KIOSKO structured declarations, no SMS, no provider execution. Local candidate only.
begin;
create table kiosko_private.declarations(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,actor uuid not null references auth.users(id),
 network text not null check(network in ('OM','MTN')),kind text not null check(kind in ('deposit','withdrawal','supply','destock','c2c','airtime','bundle','bill','other')),
 amount bigint not null check(amount between 1 and 9007199254740991),reference text check(reference~'^[A-Z0-9][A-Z0-9_-]{9,63}$'),observed_after bigint not null check(observed_after between 0 and 9007199254740991),
 occurred_at timestamptz not null,created_at timestamptz not null default clock_timestamp(),expected_version bigint not null,expected_after bigint,
 status text not null check(status in ('ready_for_review','needs_review','recorded_internal','rejected')),reason text not null,
 commission_estimate bigint check(commission_estimate>=0),review_mode text check(review_mode in ('legacy_review','solo','team','multisite')),policy_id uuid,reviewer uuid references auth.users(id),reviewed_at timestamptz,journal_id uuid,
 primary key(org_id,app_id,event_id),unique(org_id,app_id,network,reference),unique(org_id,app_id,journal_id),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id),
 foreign key(org_id,app_id,journal_id) references kiosko_private.journal(org_id,app_id,event_id),
 check((status in ('ready_for_review','needs_review') and reviewer is null and reviewed_at is null and journal_id is null) or (status='recorded_internal' and reviewer is not null and reviewed_at is not null and journal_id=event_id) or (status='rejected' and reviewer is not null and reviewer<>actor and reviewed_at is not null and journal_id is null))
);
alter table kiosko_private.declarations enable row level security;
revoke all on kiosko_private.declarations from public,anon,authenticated;
create function kiosko_private.declare_operation(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_network text,p_kind text,p_amount bigint,p_reference text,p_observed bigint,p_occurred timestamptz) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare d kiosko_private.declarations%rowtype;t kiosko_private.treasury%rowtype;cfg kiosko_private.declaration_policies%rowtype;expected bigint;reason text;r jsonb;ref text;direct boolean:=false;estimate bigint;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_network is null or p_network not in ('OM','MTN') or p_kind is null or p_kind not in ('deposit','withdrawal','supply','destock','c2c','airtime','bundle','bill','other') or p_amount is null or p_amount not between 1 and 9007199254740991 or p_observed is null or p_observed not between 0 and 9007199254740991 or (nullif(trim(p_reference),'') is not null and (upper(trim(p_reference))!~'^[A-Z0-9][A-Z0-9_-]{9,63}$' or trim(p_reference)~'^[0-9]+$')) or p_occurred is null or not isfinite(p_occurred) or p_occurred>clock_timestamp()+interval '5 minutes' then raise exception 'invalid_declaration' using errcode='22023';end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 ref:=nullif(upper(trim(p_reference)),'');
 select * into d from kiosko_private.declarations where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
  if d.actor<>auth.uid() or d.site_id<>p_site or d.network<>p_network or d.kind<>p_kind or d.amount<>p_amount or d.reference is distinct from ref or d.observed_after<>p_observed or d.occurred_at<>p_occurred then raise exception 'event_conflict' using errcode='23505';end if;
  return to_jsonb(d)||jsonb_build_object('source','manual_declaration','operator_verified',false);
 end if;
 if exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_id) then raise exception 'event_conflict' using errcode='23505';end if;
 if p_kind in ('deposit','withdrawal','supply') then
  expected:=(case when p_network='OM' then t.om else t.mtn end)+(case when p_kind='deposit' then -p_amount else p_amount end);
 end if;
 select * into cfg from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id desc limit 1;
 if cfg.event_id is not null then estimate:=floor(p_amount::numeric*(case when p_network='OM' then cfg.om_bps else cfg.mtn_bps end)/10000)::bigint;end if;
 reason:=case when ref is null then 'missing_reference' when expected is null then 'mapping_pending' when not t.shift_open then 'shift_closed' when p_occurred<coalesce((select max(created_at) from kiosko_private.journal where org_id=p_org and app_id=p_app and site_id=p_site and kind in ('deposit','withdrawal','supply')), '-infinity'::timestamptz) then 'historical_review' when expected<>p_observed or expected not between 0 and 9007199254740991 then 'balance_mismatch' when (p_kind='deposit' and t.cash+p_amount>9007199254740991) or (p_kind<>'deposit' and t.cash<p_amount) then 'cash_mismatch' else 'coherent' end;
 if reason='coherent' and cfg.event_id is not null then
  if cfg.mode='solo' and kiosko_private.owner_scope(p_org,p_app,p_site) and (select count(*) from famille_core.memberships where organization_id=p_org and app_id=p_app and status in ('active','invited'))=1 and (select count(*) from kiosko_private.treasury where org_id=p_org and app_id=p_app)=1 then direct:=true;
  elsif cfg.mode in ('team','multisite') and p_amount<=cfg.review_above then direct:=true;
  else reason:='threshold_or_role_review';end if;
 end if;
 insert into kiosko_private.declarations(org_id,app_id,site_id,event_id,actor,network,kind,amount,reference,observed_after,occurred_at,expected_version,expected_after,status,reason,commission_estimate,review_mode,policy_id)
 values(p_org,p_app,p_site,p_id,auth.uid(),p_network,p_kind,p_amount,ref,p_observed,p_occurred,t.version,expected,case when reason in ('coherent','threshold_or_role_review') then 'ready_for_review' else 'needs_review' end,reason,estimate,coalesce(cfg.mode,'legacy_review'),cfg.event_id) returning * into d;
 if direct then
  r:=kiosko_private.post_manual_internal(p_org,p_app,p_site,p_id,p_kind,p_network,p_amount,t.version);
  if (case when p_network='OM' then (r->>'om_after')::bigint else (r->>'mtn_after')::bigint end)<>p_observed then raise exception 'balance_mismatch' using errcode='22023';end if;
  update kiosko_private.declarations set status='recorded_internal',reviewer=auth.uid(),reviewed_at=clock_timestamp(),journal_id=p_id where org_id=p_org and app_id=p_app and event_id=p_id returning * into d;
 end if;
 return to_jsonb(d)||jsonb_build_object('source','manual_declaration','operator_verified',false);
end $body$;
create function kiosko_private.review_declaration(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_decision text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare d kiosko_private.declarations%rowtype;t kiosko_private.treasury%rowtype;r jsonb;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('record','reject_duplicate','reject_mismatch','reject_other') then raise exception 'invalid_decision' using errcode='22023';end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 select * into d from kiosko_private.declarations where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id for update;
 if not found or d.actor=auth.uid() or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if d.reviewer is not null then
  if d.reviewer<>auth.uid() or (d.status='recorded_internal' and p_decision<>'record') or (d.status='rejected' and d.reason<>p_decision) then raise exception 'event_conflict' using errcode='23505';end if;
 else
  if p_decision='record' then
   if d.status<>'ready_for_review' or t.version<>d.expected_version then raise exception 'reconciliation_required' using errcode='40001';end if;
   if exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_id) then raise exception 'event_conflict' using errcode='23505';end if;
   r:=kiosko_private.post_manual_internal(p_org,p_app,p_site,p_id,d.kind,d.network,d.amount,d.expected_version);
   if (case when d.network='OM' then (r->>'om_after')::bigint else (r->>'mtn_after')::bigint end)<>d.observed_after then raise exception 'balance_mismatch' using errcode='22023';end if;
   update kiosko_private.declarations set reviewer=auth.uid(),reviewed_at=clock_timestamp(),status='recorded_internal',journal_id=p_id where org_id=p_org and app_id=p_app and event_id=p_id returning * into d;
  else
   update kiosko_private.declarations set reviewer=auth.uid(),reviewed_at=clock_timestamp(),status='rejected',reason=p_decision where org_id=p_org and app_id=p_app and event_id=p_id returning * into d;
  end if;
 end if;
 return to_jsonb(d)||jsonb_build_object('source','manual_declaration','operator_verified',false);
end $body$;
revoke all on function kiosko_private.declare_operation(uuid,uuid,uuid,uuid,text,text,bigint,text,bigint,timestamptz),kiosko_private.review_declaration(uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function kiosko_private.declare_operation(uuid,uuid,uuid,uuid,text,text,bigint,text,bigint,timestamptz),kiosko_private.review_declaration(uuid,uuid,uuid,uuid,text) to authenticated;
create function kiosko_private.configure_declarations(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_mode text,p_above bigint,p_om_bps integer,p_mtn_bps integer) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.declaration_policies%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_mode is null or p_mode not in ('solo','team','multisite') or p_above is null or p_above not between 0 and 9007199254740991 or p_om_bps is null or p_om_bps not between 0 and 10000 or p_mtn_bps is null or p_mtn_bps not between 0 and 10000 then raise exception 'invalid_policy' using errcode='22023';end if;
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_mode='solo' and ((select count(*) from famille_core.memberships where organization_id=p_org and app_id=p_app and status in ('active','invited'))<>1 or (select count(*) from kiosko_private.treasury where org_id=p_org and app_id=p_app)<>1) then raise exception 'solo_not_eligible' using errcode='22023';end if;
 insert into kiosko_private.declaration_policies(org_id,app_id,site_id,event_id,mode,review_above,om_bps,mtn_bps,actor) values(p_org,p_app,p_site,p_id,p_mode,p_above,p_om_bps,p_mtn_bps,auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.site_id<>p_site or r.actor<>auth.uid() or r.mode<>p_mode or r.review_above<>p_above or r.om_bps<>p_om_bps or r.mtn_bps<>p_mtn_bps then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(r);
end $body$;
revoke all on function kiosko_private.configure_declarations(uuid,uuid,uuid,uuid,text,bigint,integer,integer) from public,anon,authenticated;
grant execute on function kiosko_private.configure_declarations(uuid,uuid,uuid,uuid,text,bigint,integer,integer) to authenticated;
commit;
) or p_occurred is null or not isfinite(p_occurred) or p_occurred>clock_timestamp()+interval '5 minutes' then raise exception 'invalid_declaration' using errcode='22023';end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not found or not kiosko_private.authorized(p_org,p_app,p_site,true) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into d from kiosko_private.declarations where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
  if d.actor<>auth.uid() or d.site_id<>p_site or d.network<>p_network or d.kind<>p_kind or d.amount<>p_amount or d.reference<>upper(trim(p_reference)) or d.observed_after<>p_observed or d.occurred_at<>p_occurred then raise exception 'event_conflict' using errcode='23505';end if;
  return to_jsonb(d)||jsonb_build_object('source','manual_declaration','operator_verified',false);
 end if;
 if exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_id) then raise exception 'event_conflict' using errcode='23505';end if;
 if p_kind in ('deposit','withdrawal','supply') then
  expected:=(case when p_network='OM' then t.om else t.mtn end)+(case when p_kind='deposit' then -p_amount else p_amount end);
 end if;
 reason:=case when expected is null then 'mapping_pending' when not t.shift_open then 'shift_closed' when p_occurred<coalesce((select max(created_at) from kiosko_private.journal where org_id=p_org and app_id=p_app and site_id=p_site and kind in ('deposit','withdrawal','supply')), '-infinity'::timestamptz) then 'historical_review' when expected<>p_observed or expected not between 0 and 9007199254740991 then 'balance_mismatch' when (p_kind='deposit' and t.cash+p_amount>9007199254740991) or (p_kind<>'deposit' and t.cash<p_amount) then 'cash_mismatch' else 'coherent' end;
 insert into kiosko_private.declarations(org_id,app_id,site_id,event_id,actor,network,kind,amount,reference,observed_after,occurred_at,expected_version,expected_after,status,reason)
 values(p_org,p_app,p_site,p_id,auth.uid(),p_network,p_kind,p_amount,upper(trim(p_reference)),p_observed,p_occurred,t.version,expected,case when reason='coherent' then 'ready_for_review' else 'needs_review' end,reason) returning * into d;
 return to_jsonb(d)||jsonb_build_object('source','manual_declaration','operator_verified',false);
end $body$;
create function kiosko_private.review_declaration(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_decision text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare d kiosko_private.declarations%rowtype;t kiosko_private.treasury%rowtype;r jsonb;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_decision is null or p_decision not in ('record','reject_duplicate','reject_mismatch','reject_other') then raise exception 'invalid_decision' using errcode='22023';end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 select * into d from kiosko_private.declarations where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id for update;
 if not found or d.actor=auth.uid() or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if d.reviewer is not null then
  if d.reviewer<>auth.uid() or (d.status='recorded_internal' and p_decision<>'record') or (d.status='rejected' and d.reason<>p_decision) then raise exception 'event_conflict' using errcode='23505';end if;
 else
  if p_decision='record' then
   if d.status<>'ready_for_review' or t.version<>d.expected_version then raise exception 'reconciliation_required' using errcode='40001';end if;
   if exists(select 1 from kiosko_private.journal where org_id=p_org and app_id=p_app and event_id=p_id) then raise exception 'event_conflict' using errcode='23505';end if;
   r:=kiosko_private.post_manual(p_org,p_app,p_site,p_id,d.kind,d.network,d.amount,d.expected_version);
   if (case when d.network='OM' then (r->>'om_after')::bigint else (r->>'mtn_after')::bigint end)<>d.observed_after then raise exception 'balance_mismatch' using errcode='22023';end if;
   update kiosko_private.declarations set reviewer=auth.uid(),reviewed_at=clock_timestamp(),status='recorded_internal',journal_id=p_id where org_id=p_org and app_id=p_app and event_id=p_id returning * into d;
  else
   update kiosko_private.declarations set reviewer=auth.uid(),reviewed_at=clock_timestamp(),status='rejected',reason=p_decision where org_id=p_org and app_id=p_app and event_id=p_id returning * into d;
  end if;
 end if;
 return to_jsonb(d)||jsonb_build_object('source','manual_declaration','operator_verified',false);
end $body$;
revoke all on function kiosko_private.declare_operation(uuid,uuid,uuid,uuid,text,text,bigint,text,bigint,timestamptz),kiosko_private.review_declaration(uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function kiosko_private.declare_operation(uuid,uuid,uuid,uuid,text,text,bigint,text,bigint,timestamptz),kiosko_private.review_declaration(uuid,uuid,uuid,uuid,text) to authenticated;
commit;
