-- Qualification/staging only. Deliberately excluded from the hosted migration bundle.
begin;
do $$ begin
 if not exists(select 1 from pg_roles where rolname='bootik_payment_runtime' and not rolcanlogin and not (rolsuper or rolbypassrls or rolcreatedb or rolcreaterole or rolreplication))
 then raise exception 'BOOTIK_PAYMENT_OWNER_UNSAFE'; end if;
 if exists(select 1 from pg_roles where rolname='bootik_merchant_gateway')
 then raise exception 'BOOTIK_MERCHANT_BRIDGE_ALREADY_PRESENT'; end if;
end $$;
create role bootik_merchant_gateway nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
create schema bootik_merchant_private;
revoke all on schema bootik_merchant_private from public,anon,authenticated,service_role;
grant usage on schema bootik_merchant_private to bootik_merchant_gateway;
grant usage,create on schema bootik_merchant_private to bootik_payment_runtime;
create function bootik_merchant_private.capture_credit(token_hash text,channel_code text,reference_code text,amount bigint,destination_ref text,provider_time timestamptz,evidence_hash text)
returns uuid language sql security definer set search_path=pg_catalog,pg_temp as $$
 select bootik.bk_capture_credit(token_hash,channel_code,reference_code,amount,destination_ref,provider_time,evidence_hash)
$$;
create function bootik_merchant_private.reconcile_pending()
returns integer language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare matched record; processed int:=0;
begin
 for matched in select i.id from bootik.bk_payment_intents i
  join bootik.bk_payer_proofs d on d.intent_id=i.id
  join bootik.bk_merchant_proofs c on c.channel=d.channel and c.reference=d.reference
  where i.state='awaiting_verification' and i.expires_at+interval '24 hours'>now()
  and c.amount_fcfa=d.amount_fcfa and c.destination=d.destination and c.evidence_sha<>d.evidence_sha
  and abs(extract(epoch from(c.provider_at-d.provider_at)))<=1800 order by i.created_at,i.id limit 100
 loop
  if bootik.bk_reconcile_subscription(matched.id) is not null then processed:=processed+1; end if;
 end loop;
 return processed;
end $$;
revoke all on all functions in schema bootik_merchant_private from public,anon,authenticated,service_role;
grant execute on function bootik_merchant_private.capture_credit(text,text,text,bigint,text,timestamptz,text),bootik_merchant_private.reconcile_pending() to bootik_merchant_gateway;
alter function bootik_merchant_private.capture_credit(text,text,text,bigint,text,timestamptz,text) owner to bootik_payment_runtime;
alter function bootik_merchant_private.reconcile_pending() owner to bootik_payment_runtime;
revoke create on schema bootik_merchant_private from bootik_payment_runtime;
commit;
