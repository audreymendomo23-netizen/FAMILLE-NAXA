-- B3-D/B7 candidate: persistent in-app inbox, no external delivery or product writes.
begin;
create table naxa_control_private.staff_notifications(
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references naxa_control_private.operators(user_id),
 recipient_role text not null check(recipient_role in ('administrator','commercial','support','finance','technical','brand_ambassador')),
 event_key text not null check(length(event_key) between 1 and 300),
 kind text not null check(kind in ('kyc_submitted','kyc_complement','kyc_validated','kyc_rejected','crm_followup')),
 subject_id uuid not null,
 occurred_at timestamptz not null,
 read_at timestamptz,
 unique(recipient_id,event_key)
);
alter table naxa_control_private.staff_notifications enable row level security;
revoke all on naxa_control_private.staff_notifications from public,anon,authenticated,service_role;
create index staff_notifications_recipient_idx on naxa_control_private.staff_notifications(recipient_id,occurred_at desc);
-- Transactional internal producer, invoked only on a KYC history INSERT.
create function naxa_control_private.kyc_notify() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare c naxa_control_private.kyc_cases%rowtype; k text;
begin
 k:=case new.to_status when 'submitted' then 'kyc_submitted' when 'complement' then 'kyc_complement' when 'validated' then 'kyc_validated' when 'rejected' then 'kyc_rejected' end;
 if k is null then return new;end if;
 select * into c from naxa_control_private.kyc_cases where id=new.case_id;
 if not found then return new;end if;
 insert into naxa_control_private.staff_notifications(recipient_id,recipient_role,event_key,kind,subject_id,occurred_at)
 select o.user_id,o.role_code,'kyc:'||new.id::text,k,c.id,new.created_at
 from naxa_control_private.operators o
 where naxa_control_private.operator_eligible(o.user_id)
 and ((k='kyc_submitted' and o.role_code='administrator') or
 (k<>'kyc_submitted' and o.user_id=c.owner_id and o.role_code in ('administrator','commercial','support')))
 on conflict(recipient_id,event_key) do nothing;
 return new;
end $$;
revoke all on function naxa_control_private.kyc_notify() from public,anon,authenticated,service_role;
create trigger control_kyc_notifications after insert on naxa_control_private.kyc_history for each row execute function naxa_control_private.kyc_notify();
-- Current permission and relevance rechecked when opening and reading. No PII in inbox payload.
create function naxa_control_private.notification_visible(n naxa_control_private.staff_notifications) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is null or n.recipient_id is distinct from auth.uid() or n.recipient_role<>r then return false;end if;
 if n.kind='crm_followup' then
 return r='commercial' and exists(select 1 from naxa_control_private.crm_activities a join naxa_control_private.crm_reports q on q.id=a.report_id
 where a.id=n.subject_id and q.author_id=auth.uid() and q.status='submitted' and a.followup_at<=now()
 and naxa_control_private.territory_allowed(a.app_id,a.region_code,a.territory));
 end if;
 return exists(select 1 from naxa_control_private.kyc_cases c
 where c.id=n.subject_id and naxa_control_private.kyc_scope(c.app_id,c.region_code,c.territory)
 and ((n.kind='kyc_submitted' and r='administrator' and c.status='submitted')
 or (n.kind='kyc_complement' and c.owner_id=auth.uid() and c.status='complement')
 or (n.kind='kyc_validated' and c.owner_id=auth.uid() and c.status='validated')
 or (n.kind='kyc_rejected' and c.owner_id=auth.uid() and c.status='rejected'))
 and n.event_key=(select 'kyc:'||h.id::text from naxa_control_private.kyc_history h where h.case_id=c.id and h.to_status=c.status order by h.id desc limit 1));
end $$;
revoke all on function naxa_control_private.notification_visible(naxa_control_private.staff_notifications) from public,anon,authenticated,service_role;
create function naxa_control_private.notifications_refresh() returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); n integer;
begin
 if r is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if r<>'commercial' or not coalesce((select p.optional_reminders from naxa_control_private.operator_preferences p where p.user_id=auth.uid()),true) then return 0;end if;
 insert into naxa_control_private.staff_notifications(recipient_id,recipient_role,event_key,kind,subject_id,occurred_at)
 select auth.uid(),r,'crm-followup:'||a.id::text,'crm_followup',a.id,a.followup_at
 from naxa_control_private.crm_activities a join naxa_control_private.crm_reports q on q.id=a.report_id
 where q.author_id=auth.uid() and q.status='submitted' and a.followup_at<=now()
 and naxa_control_private.territory_allowed(a.app_id,a.region_code,a.territory)
 and not exists(select 1 from naxa_control_private.staff_notifications z where z.recipient_id=auth.uid() and z.event_key='crm-followup:'||a.id::text)
 order by a.followup_at,a.id limit 200
 on conflict(recipient_id,event_key) do nothing;
 get diagnostics n=row_count;return n;
end $$;
create function naxa_control_private.notifications_list() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); result jsonb; unread bigint;
begin
 if r is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select count(*) into unread from naxa_control_private.staff_notifications n where n.recipient_id=auth.uid() and n.read_at is null and naxa_control_private.notification_visible(n);
 select coalesce(jsonb_agg(to_jsonb(x) order by x.occurred_at desc,x.id),'[]'::jsonb) into result from (
 select n.id,n.kind,n.occurred_at,n.read_at from naxa_control_private.staff_notifications n
 where n.recipient_id=auth.uid() and naxa_control_private.notification_visible(n) order by n.occurred_at desc,n.id limit 200)x;
 return jsonb_build_object('unread',unread,'items',result);
end $$;
create function naxa_control_private.notification_read(p_id uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is null then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 update naxa_control_private.staff_notifications n set read_at=coalesce(n.read_at,now())
 where n.id=p_id and n.recipient_id=auth.uid() and naxa_control_private.notification_visible(n);
 if not found then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return true;
end $$;
-- Exact submitted activity counts, never client/lead uniqueness or revenue.
create function naxa_control_private.crm_summary(p_from date,p_to date) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); d date:=(now() at time zone 'Africa/Douala')::date;
begin
 if r is null or r not in ('administrator','commercial') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_from is null or p_to is null or p_from>p_to or p_to>d or p_to-p_from>92 then raise exception 'CONTROL_INVALID_PERIOD' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.kind) from (
 select a.kind,count(*) as activity_count,count(distinct q.id) as report_count
 from naxa_control_private.crm_reports q join naxa_control_private.crm_activities a on a.report_id=q.id
 where q.status='submitted' and q.business_date between p_from and p_to
 and (r='administrator' or (q.author_id=auth.uid() and naxa_control_private.territory_allowed(a.app_id,a.region_code,a.territory)))
 group by a.kind)x),'[]'::jsonb);
end $$;
create function public.naxa_control_notifications_refresh() returns integer language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.notifications_refresh()$$;
create function public.naxa_control_notifications_list() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.notifications_list()$$;
create function public.naxa_control_notification_read(p_id uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.notification_read(p_id)$$;
create function public.naxa_control_crm_summary(p_from date,p_to date) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.crm_summary(p_from,p_to)$$;
revoke all on function naxa_control_private.notifications_refresh(),naxa_control_private.notifications_list(),naxa_control_private.notification_read(uuid),naxa_control_private.crm_summary(date,date),public.naxa_control_notifications_refresh(),public.naxa_control_notifications_list(),public.naxa_control_notification_read(uuid),public.naxa_control_crm_summary(date,date) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.notifications_refresh(),naxa_control_private.notifications_list(),naxa_control_private.notification_read(uuid),naxa_control_private.crm_summary(date,date),public.naxa_control_notifications_refresh(),public.naxa_control_notifications_list(),public.naxa_control_notification_read(uuid),public.naxa_control_crm_summary(date,date) to authenticated;
commit;
