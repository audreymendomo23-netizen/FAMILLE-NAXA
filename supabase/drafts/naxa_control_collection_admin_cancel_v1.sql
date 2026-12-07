-- Candidate: cancel unactivated proposals only; active native accounts require coordinated revocation.
begin;
create function naxa_control_private.collection_admin_cancel(p_version uuid,p_reason text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare r uuid:=naxa_control_private.collection_admin_receiver(); v uuid; last_action text;
begin
 if p_version is null or length(coalesce(btrim(p_reason),'')) not between 5 and 250 then raise exception 'COLLECTION_INVALID_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('naxa-collection:'||r::text,0));
 select id into v from naxa_control_private.collection_receiver_versions where id=p_version and purpose='subscription' and receiver_id=r for update;
 if v is null then raise exception 'COLLECTION_ACCESS_DENIED' using errcode='42501';end if;
 if exists(select 1 from naxa_control_private.collection_receiver_active where version_id=v) then raise exception 'COLLECTION_ACTIVE_REQUIRES_COORDINATED_REVOCATION' using errcode='55000';end if;
 select action into last_action from naxa_control_private.collection_receiver_events where version_id=v order by id desc limit 1;
 if last_action='rejected' then return v;end if;
 if last_action is not null then raise exception 'COLLECTION_ALREADY_REVIEWED' using errcode='55000';end if;
 insert into naxa_control_private.collection_receiver_events(version_id,action,actor_id,evidence_reference) values(v,'rejected',auth.uid(),btrim(p_reason));
 return v;
end $$;
create function public.naxa_control_collection_admin_cancel(p_version uuid,p_reason text) returns uuid
language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_cancel(p_version,p_reason)$$;
revoke all on function naxa_control_private.collection_admin_cancel(uuid,text),public.naxa_control_collection_admin_cancel(uuid,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.collection_admin_cancel(uuid,text),public.naxa_control_collection_admin_cancel(uuid,text) to authenticated;
commit;
