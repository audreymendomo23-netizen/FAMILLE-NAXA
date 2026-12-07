-- Administrative review of merchant account ownership; not a credit confirmation.
-- Do not enable native destinations globally or accept payments merely on this review.
begin;
set local lock_timeout='2s';
set local statement_timeout='30s';
create function naxa_control_private.collection_admin_review_receiver(p_version uuid,p_source text,p_evidence text,p_activate boolean) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare r uuid:=naxa_control_private.collection_admin_receiver(); d naxa_control_private.collection_receiver_versions%rowtype; last_action text; ev text;
begin
 if p_version is null or p_source is null or p_source not in ('operator_portal','operator_statement','merchant_contract') or length(coalesce(btrim(p_evidence),'')) not between 12 and 200 or p_activate is null then raise exception 'COLLECTION_INVALID_REVIEW' using errcode='22023';end if;
 ev:=p_source||':'||btrim(p_evidence);
 perform pg_advisory_xact_lock(hashtextextended('naxa-collection:'||r::text,0));
 select * into d from naxa_control_private.collection_receiver_versions where id=p_version and purpose='subscription' and receiver_id=r for update;
 if not found then raise exception 'COLLECTION_ACCESS_DENIED' using errcode='42501';end if;
 select action into last_action from naxa_control_private.collection_receiver_events where version_id=d.id order by id desc limit 1;
 if last_action in ('disabled','rejected') then raise exception 'COLLECTION_REVIEW_CLOSED' using errcode='55000';end if;
 if last_action='activated' then
 if exists(select 1 from naxa_control_private.collection_receiver_active where version_id=d.id) then return 'active';end if;
 raise exception 'COLLECTION_REVIEW_INCONSISTENT' using errcode='55000';
 end if;
 if last_action is null then
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference) values(d.id,'verified',auth.uid(),ev);
 elsif last_action<>'verified' then raise exception 'COLLECTION_REVIEW_INCONSISTENT' using errcode='55000';end if;
 if not p_activate then return 'verified_inactive';end if;
 if exists(select 1 from naxa_control_private.collection_receiver_active where purpose='subscription' and receiver_id=r and provider=d.provider) then raise exception 'COLLECTION_REPLACE_REQUIRES_COORDINATION' using errcode='55000';end if;
 insert into naxa_control_private.collection_receiver_active(purpose,receiver_id,provider,version_id) values('subscription',r,d.provider,d.id);
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference) values(d.id,'activated',auth.uid(),ev);
 return 'active';
end $$;
create function naxa_control_private.collection_admin_suspend_receiver(p_version uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r uuid:=naxa_control_private.collection_admin_receiver(); d naxa_control_private.collection_receiver_versions%rowtype;
begin
 if p_version is null or length(coalesce(btrim(p_reason),'')) not between 8 and 250 then raise exception 'COLLECTION_INVALID_REASON' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('naxa-collection:'||r::text,0));
 select * into d from naxa_control_private.collection_receiver_versions where id=p_version and purpose='subscription' and receiver_id=r for update;
 if not found then raise exception 'COLLECTION_ACCESS_DENIED' using errcode='42501';end if;
 -- Never silently leave an enabled legacy path after central suspension.
 if exists(select 1 from bootik.bk_payment_destinations where channel=d.provider and active)
 or exists(select 1 from grillad_private.subscription_destinations where channel=d.provider and enabled)
 or exists(select 1 from public.ns_subscription_destinations where channel=d.provider and active) then raise exception 'COLLECTION_NATIVE_SUSPENSION_REQUIRED' using errcode='55000';end if;
 delete from naxa_control_private.collection_receiver_active where version_id=d.id;
 if not found then return false;end if;
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference) values(d.id,'disabled',auth.uid(),btrim(p_reason));
 return true;
end $$;
create function public.naxa_control_collection_admin_review_receiver(p_version uuid,p_source text,p_evidence text,p_activate boolean) returns text
language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_review_receiver(p_version,p_source,p_evidence,p_activate)$$;
create function public.naxa_control_collection_admin_suspend_receiver(p_version uuid,p_reason text) returns boolean
language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_suspend_receiver(p_version,p_reason)$$;
revoke all on function naxa_control_private.collection_admin_review_receiver(uuid,text,text,boolean),naxa_control_private.collection_admin_suspend_receiver(uuid,text),public.naxa_control_collection_admin_review_receiver(uuid,text,text,boolean),public.naxa_control_collection_admin_suspend_receiver(uuid,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.collection_admin_review_receiver(uuid,text,text,boolean),naxa_control_private.collection_admin_suspend_receiver(uuid,text),public.naxa_control_collection_admin_review_receiver(uuid,text,text,boolean),public.naxa_control_collection_admin_suspend_receiver(uuid,text) to authenticated;
commit;
