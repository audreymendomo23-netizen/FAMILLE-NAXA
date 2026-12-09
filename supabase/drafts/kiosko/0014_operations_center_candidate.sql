-- KIOSKO operations center candidate, local only. Reuse common support, billing and finance sources.
begin;
create table kiosko_private.alert_thresholds(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,
 cash_min bigint not null check(cash_min between 0 and 9007199254740991),om_min bigint not null check(om_min between 0 and 9007199254740991),mtn_min bigint not null check(mtn_min between 0 and 9007199254740991),
 actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id)
);
create table kiosko_private.support_receipts(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null references famille_core.support_tickets(id),actor uuid not null references auth.users(id),
 consent boolean not null check(consent),created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id)
);
alter table kiosko_private.alert_thresholds enable row level security;
alter table kiosko_private.support_receipts enable row level security;
revoke all on kiosko_private.alert_thresholds,kiosko_private.support_receipts from public,anon,authenticated;
create function kiosko_private.configure_alerts(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_cash bigint,p_om bigint,p_mtn bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.alert_thresholds%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_cash is null or p_om is null or p_mtn is null or least(p_cash,p_om,p_mtn)<0 or greatest(p_cash,p_om,p_mtn)>9007199254740991 then raise exception 'invalid_threshold' using errcode='22023';end if;
 perform 1 from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site for update;
 if not found then raise exception 'site_missing' using errcode='P0002';end if;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 insert into kiosko_private.alert_thresholds(org_id,app_id,site_id,event_id,cash_min,om_min,mtn_min,actor) values(p_org,p_app,p_site,p_id,p_cash,p_om,p_mtn,auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.alert_thresholds where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.site_id<>p_site or r.actor<>auth.uid() or r.cash_min<>p_cash or r.om_min<>p_om or r.mtn_min<>p_mtn then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(r);
end;
$body$;
create function kiosko_private.alert_snapshot(p_org uuid,p_app uuid,p_site uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare r kiosko_private.alert_thresholds%rowtype;t kiosko_private.treasury%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into t from kiosko_private.treasury where org_id=p_org and app_id=p_app and site_id=p_site;
 if not found then raise exception 'site_missing' using errcode='P0002';end if;
 select * into r from kiosko_private.alert_thresholds where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id desc limit 1;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'configured',r.event_id is not null,'cash_min',r.cash_min,'om_min',r.om_min,'mtn_min',r.mtn_min,'cash_low',case when r.event_id is null then null else t.cash<r.cash_min end,'om_low',case when r.event_id is null then null else t.om<r.om_min end,'mtn_low',case when r.event_id is null then null else t.mtn<r.mtn_min end,'delivery','in_app_snapshot_only');
end;
$body$;
create function kiosko_private.submit_support(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_subject text,p_description text,p_consent boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r famille_core.support_tickets%rowtype;k kiosko_private.support_receipts%rowtype;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_consent is distinct from true or p_subject is null or length(trim(p_subject)) not between 3 and 120 or p_description is null or length(trim(p_description)) not between 3 and 2000 then raise exception 'invalid_ticket' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('kiosko-support:'||p_id::text,0));
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from famille_core.support_tickets where id=p_id;
 if found then
  select * into k from kiosko_private.support_receipts where org_id=p_org and app_id=p_app and event_id=p_id;
  if not found or k.site_id<>p_site or k.actor<>auth.uid() or r.user_id<>auth.uid() or r.app_id<>p_app or r.organization_id is distinct from p_org or r.subject<>trim(p_subject) or r.description<>trim(p_description) then raise exception 'event_conflict' using errcode='23505';end if;
 else
  insert into famille_core.support_tickets(id,user_id,app_id,organization_id,subject,description) values(p_id,auth.uid(),p_app,p_org,trim(p_subject),trim(p_description)) returning * into r;
  insert into kiosko_private.support_receipts(org_id,app_id,site_id,event_id,actor,consent) values(p_org,p_app,p_site,p_id,auth.uid(),true);
 end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'event_id',r.id,'actor',auth.uid(),'subject',r.subject,'description',r.description,'consent',true,'status',r.status,'source','famille_core');
end;
$body$;
create function kiosko_private.support_snapshot(p_org uuid,p_app uuid,p_site uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'rows',coalesce((select jsonb_agg(to_jsonb(q)) from (select t.id,t.subject,t.status,t.created_at,t.updated_at from kiosko_private.support_receipts r join famille_core.support_tickets t on t.id=r.event_id where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and r.actor=auth.uid() and t.user_id=auth.uid() and t.app_id=p_app and t.organization_id=p_org and t.deleted_at is null order by t.created_at desc,t.id limit 100) q),'[]'::jsonb));
end;
$body$;
create function kiosko_private.billing_catalog(p_org uuid,p_app uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 perform kiosko_private.billing_snapshot(p_org,p_app);
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'source','famille_core','plans',coalesce((select jsonb_agg(jsonb_build_object('id',id,'code',code,'name',name,'amount_xaf',amount_fcfa::text,'billing_period',billing_period) order by amount_fcfa,code) from famille_core.plans where app_id=p_app and status='active' and billing_period in ('monthly','yearly')),'[]'::jsonb),
 'confirmed_payment_count',(select count(*) from famille_core.payment_matches m join famille_core.payment_intents i on i.id=m.payment_intent_id join famille_core.subscriptions s on s.id=i.subscription_id where s.organization_id=p_org and s.app_id=p_app and m.status='confirmed' and i.status='matched' and m.amount_fcfa=i.expected_amount_fcfa and m.verified_at is not null and m.verified_by is not null),
 'payment_submission_available',false);
end;
$body$;
revoke all on function kiosko_private.configure_alerts(uuid,uuid,uuid,uuid,bigint,bigint,bigint),kiosko_private.alert_snapshot(uuid,uuid,uuid),kiosko_private.submit_support(uuid,uuid,uuid,uuid,text,text,boolean),kiosko_private.support_snapshot(uuid,uuid,uuid),kiosko_private.billing_catalog(uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.configure_alerts(uuid,uuid,uuid,uuid,bigint,bigint,bigint),kiosko_private.alert_snapshot(uuid,uuid,uuid),kiosko_private.submit_support(uuid,uuid,uuid,uuid,text,text,boolean),kiosko_private.support_snapshot(uuid,uuid,uuid),kiosko_private.billing_catalog(uuid,uuid) to authenticated;
commit;
