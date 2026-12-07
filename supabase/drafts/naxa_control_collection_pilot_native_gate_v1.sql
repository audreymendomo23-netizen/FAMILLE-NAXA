-- Gate the common ledger on real native payment intents and explicit internal payer enrollment.
-- Does not change existing native checkout routes, quotes or status. Rent remains separate.
begin;
set local lock_timeout='2s';
set local statement_timeout='30s';
create function naxa_control_private.collection_pilot_intent_guard() returns trigger
language plpgsql set search_path=pg_catalog as $$
declare v_actor uuid; v_org uuid; v_provider text; v_amount bigint; v_created timestamptz; v_expires timestamptz; v_state text; v_dest text; v_code text; v_receiver uuid; d naxa_control_private.collection_receiver_versions%rowtype;
begin
 if new.purpose<>'subscription' then raise exception 'PILOT_RENT_GATE_NOT_READY' using errcode='55000';end if;
 select * into strict d from naxa_control_private.collection_receiver_versions where id=new.destination_version;
 select receiver_id into v_receiver from naxa_control_private.collection_naxa_binding where singleton;
 if v_receiver is null or d.receiver_id<>v_receiver or new.receiver_id<>v_receiver or d.purpose<>'subscription' or not exists(select 1 from naxa_control_private.collection_receiver_active a where a.version_id=d.id) then raise exception 'PILOT_RECEIVER_NOT_READY' using errcode='55000';end if;
 case new.product
 when 'loyable' then
 select a.auth_user_id,i.org_id,i.channel,i.amount,i.created_at,i.status into strict v_actor,v_org,v_provider,v_amount,v_created,v_state from public.ly_bill_intent i join public.ly_auth_accounts a on a.id=i.actor and a.org_id=i.org_id where i.id=new.native_id and i.status='pending';
 when 'bootik' then
 select i.user_id,i.organization_id,i.channel,i.amount_fcfa,i.created_at,i.expires_at,i.state,i.destination into strict v_actor,v_org,v_provider,v_amount,v_created,v_expires,v_state,v_dest from bootik.bk_payment_intents i join famille_core.applications a on a.id=i.app_id and a.code='bootik' where i.id=new.native_id and i.state in ('awaiting_payment','awaiting_verification');
 when 'zipple' then
 select m.auth_user_id,i.org_id,i.provider,i.amount_xaf,i.created_at,i.status into strict v_actor,v_org,v_provider,v_amount,v_created,v_state from public.zp_subscription_intents i join public.zp_members m on m.id=i.member_id and m.org_id=i.org_id where i.id=new.native_id and i.status='pending';
 when 'naxa-services' then
 select i.payer_auth_user,i.org_id,i.channel,i.amount_xaf,i.created_at,i.expires_at,i.status,i.destination_reference,i.merchant_code into strict v_actor,v_org,v_provider,v_amount,v_created,v_expires,v_state,v_dest,v_code from public.ns_subscription_intents i where i.id=new.native_id and i.status in ('pending','submitted');
 when 'grillad' then
 select q.actor,q.org,i.channel,i.expected_amount_fcfa,i.created_at,i.expires_at,i.status,sd.reference into strict v_actor,v_org,v_provider,v_amount,v_created,v_expires,v_state,v_dest
 from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id join famille_core.applications a on a.id=s.app_id and a.code='grillad'
 join grillad_private.renewal_payment_links l on l.intent_id=i.id join grillad_private.central_requests q on q.id=l.request_id and q.org=s.organization_id and q.kind='renewal'
 join grillad_private.subscription_intent_destinations sd on sd.intent=i.id and sd.channel=i.channel
 where i.id=new.native_id and i.status in ('pending','submitted') and q.status='pending' and i.currency='FCFA';
 else raise exception 'PILOT_PRODUCT_INVALID' using errcode='22023';
 end case;
 if v_actor is null or v_org is null or not naxa_control_private.collection_pilot_allowed(new.product,v_actor,v_org) then raise exception 'PILOT_ACCOUNT_NOT_AUTHORIZED' using errcode='42501';end if;
 if v_provider is distinct from d.provider or v_amount is distinct from new.amount_fcfa or v_created is distinct from new.created_at or new.expires_at<=clock_timestamp() or new.expires_at>coalesce(v_expires,v_created+interval '24 hours') or (v_dest is not null and v_dest<>d.phone) or (v_code is not null and v_code is distinct from d.merchant_code) then raise exception 'PILOT_NATIVE_QUOTE_MISMATCH' using errcode='22023';end if;
 return new;
exception when no_data_found then raise exception 'PILOT_NATIVE_INTENT_NOT_FOUND' using errcode='22023';
end $$;
revoke all on function naxa_control_private.collection_pilot_intent_guard() from public,anon,authenticated,service_role;
create trigger collection_pilot_intent_guard before insert on naxa_control_private.collection_native_intent for each row execute function naxa_control_private.collection_pilot_intent_guard();
commit;
