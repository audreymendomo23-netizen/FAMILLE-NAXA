-- Integration candidate, to be invoked only by the authenticated native LOYABLE gateway.
-- No public RPC, no new accounting entries, no payment or personal wallet launch.
begin;
create function naxa_control_private.collection_loyable_rent_options(p_actor uuid,p_org uuid,p_device uuid,p_due uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare native jsonb; d jsonb; landlord uuid; methods jsonb;
begin
 if p_actor is null or p_org is null or p_device is null or p_due is null then raise exception 'RENT_ACCESS_DENIED' using errcode='42501';end if;
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_personal_tenants pt on pt.account_id=a.id and pt.personal_org_id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required) then raise exception 'RENT_ACCESS_DENIED' using errcode='42501';end if;
 -- Delegate device, session-related business eligibility and due visibility to the native read.
 native:=public.ly_property_bulk(p_actor,p_org,p_device,'bulk_list','{}'::jsonb);
 if native is null or native->>'ok' is distinct from 'true' then raise exception 'RENT_ACCESS_DENIED' using errcode='42501';end if;
 select x into d from jsonb_array_elements(coalesce(native->'data'->'dues','[]'::jsonb)) x where x->>'id'=p_due::text;
 if d is null then raise exception 'RENT_ACCESS_DENIED' using errcode='42501';end if;
 select z.org_id into landlord from public.ly_property_due z join public.ly_property_lease l on l.id=z.lease_id and l.org_id=z.org_id join public.ly_auth_tenant_memberships m on m.id=l.membership_id and m.landlord_org_id=z.org_id where z.id=p_due and m.tenant_id=p_actor and m.state='active';
 if landlord is null then raise exception 'RENT_ACCESS_DENIED' using errcode='42501';end if;
 if (d->>'balance')::bigint<=0 then return jsonb_build_object('due_id',p_due,'balance',0,'methods','[]'::jsonb);end if;
 select coalesce(jsonb_agg(jsonb_build_object('provider',v.provider,'mode',v.mode,'beneficiary',v.beneficiary) order by v.provider),'[]'::jsonb) into methods from naxa_control_private.collection_receiver_active a join naxa_control_private.collection_receiver_versions v on v.id=a.version_id where a.purpose='rent' and a.receiver_id=landlord;
 return jsonb_build_object('due_id',p_due,'balance',(d->>'balance')::bigint,'methods',methods);
end $$;
-- Deliberately closed until native gateway authentication and integration tests are wired.
revoke all on function naxa_control_private.collection_loyable_rent_options(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
commit;
