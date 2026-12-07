-- Isolated local fixture only. These are contract doubles, not real provider or product acceptance.
create schema naxa_control_private;
create schema bootik;
create table public.zp_subscription_intents(id uuid primary key,org_id uuid,plan text,cadence text,amount_xaf integer,provider text,status text,provider_reference text,period_id uuid,created_at timestamptz);
create table public.zp_subscription_periods(id uuid primary key,org_id uuid,plan text,cadence text,starts_at timestamptz,ends_at timestamptz);
create function public.zp_confirm_subscription(p_intent uuid,p_provider text,p_reference text,p_amount integer,p_currency text) returns uuid language plpgsql as $$
declare i public.zp_subscription_intents%rowtype; p uuid;
begin
 select * into strict i from public.zp_subscription_intents where id=p_intent;
 if i.provider<>p_provider or i.amount_xaf<>p_amount or p_currency<>'XAF' then return null;end if;
 if i.status='confirmed' then return i.period_id;end if;
 p:=gen_random_uuid();
 insert into public.zp_subscription_periods values(p,i.org_id,i.plan,i.cadence,now(),now()+interval '1 month');
 update public.zp_subscription_intents set status='confirmed',provider_reference=p_reference,period_id=p where id=p_intent;
 return p;
end $$;
create table public.ly_bill_intent(id uuid primary key,org_id uuid,channel text,amount bigint,created_at timestamptz,status text,plan text);
create table public.ly_bill_declaration(intent_id uuid,channel text,reference text,payer text,occurred_at timestamptz);
create table public.ly_bill_payment(event_id text primary key,intent_id uuid,channel text,provider_ref text,amount bigint);
create table public.ly_bill_period(intent_id uuid,org_id uuid,amount bigint,plan text,starts_at timestamptz,ends_at timestamptz);
create function public.ly_bill_confirm(p_intent uuid,p_event text,p_channel text,p_ref text,p_amount bigint) returns boolean language plpgsql as $$
declare i public.ly_bill_intent%rowtype;
begin
 select * into strict i from public.ly_bill_intent where id=p_intent;
 if i.status<>'pending' or i.channel<>p_channel or i.amount<>p_amount then return false;end if;
 insert into public.ly_bill_payment values(p_event,p_intent,p_channel,p_ref,p_amount);
 insert into public.ly_bill_period values(i.id,i.org_id,i.amount,i.plan,now(),now()+interval '1 month');
 update public.ly_bill_intent set status='confirmed' where id=p_intent;
 return true;
end $$;
create table bootik.bk_payment_intents(id uuid primary key,organization_id uuid,app_id uuid,plan text,channel text,amount_fcfa bigint,created_at timestamptz,state text,destination text,paid_period_id uuid);
create table bootik.bk_payer_proofs(intent_id uuid,channel text,reference text,amount_fcfa bigint,destination text,evidence_sha text,provider_at timestamptz);
create table bootik.bk_merchant_proofs(channel text,reference text,amount_fcfa bigint,destination text,evidence_sha text,provider_at timestamptz);
create table bootik.bk_paid_periods(id uuid primary key,organization_id uuid,app_id uuid,provider_reference text,amount_fcfa bigint,plan text,revoked_at timestamptz,starts_at timestamptz,ends_at timestamptz);
create function bootik.bk_reconcile_subscription(p_intent uuid) returns uuid language plpgsql as $$
declare i bootik.bk_payment_intents%rowtype; p uuid; r text;
begin
 select * into strict i from bootik.bk_payment_intents where id=p_intent;
 if i.state='confirmed' then return i.paid_period_id;end if;
 if i.state<>'awaiting_verification' then return null;end if;
 select reference into r from bootik.bk_payer_proofs where intent_id=i.id;
 p:=gen_random_uuid();
 insert into bootik.bk_paid_periods values(p,i.organization_id,i.app_id,i.channel||':'||r,i.amount_fcfa,i.plan,null,now(),now()+interval '1 month');
 update bootik.bk_payment_intents set state='confirmed',paid_period_id=p where id=p_intent;
 return p;
end $$;
