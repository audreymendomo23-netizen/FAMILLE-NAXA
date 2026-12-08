-- Candidate policy after activation, settlement and historical migrations.
-- Existing RPCs already serialize order/receipt/group mutations on site mode.
-- Do not acquire table locks from receipt triggers: existing cash paths lock site first.
begin;
create function public.zp_collaboration_group_policy() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare c public.zp_table_collaboration;ids uuid[];total bigint;
begin
 if not exists(select 1 from public.zp_collaboration_activation where table_session_id=new.table_session_id and org_id=new.org_id and site_id=new.site_id) then return new;end if;
 select * into c from public.zp_table_collaboration where table_session_id=new.table_session_id and org_id=new.org_id and site_id=new.site_id;
 if c.mode is null or c.mode='M2' then raise exception 'COLLABORATION_GROUP_DENIED';end if;
 if exists(select 1 from public.zp_orders o where o.org_id=new.org_id and o.site_id=new.site_id and o.status<>'cancelled'
 and (o.table_session_id=new.table_session_id or o.billing_session_id=new.table_session_id)
 and (o.table_session_id is distinct from new.table_session_id or coalesce(o.billing_session_id,o.table_session_id) is distinct from new.table_session_id
 or (c.mode='M3' and o.guest_id is distinct from c.organizer_guest_id)
 or public.zp_credit_status(o.id) in ('partial_due','credit_due')
 or (public.zp_credit_status(o.id)='unpaid' and o.status<>'served'))) then raise exception 'SALE_NOT_SETTLEABLE';end if;
 select array_agg(o.id order by o.id),sum(o.total_xaf) into ids,total from public.zp_orders o
 where o.org_id=new.org_id and o.site_id=new.site_id and o.table_session_id=new.table_session_id and o.status='served' and public.zp_credit_status(o.id)='unpaid';
 if ids is null or new.order_ids is distinct from ids or new.amount_xaf is distinct from total then raise exception 'COLLABORATION_QUOTE_CHANGED';end if;
 return new;
end $f$;
create trigger zp_collaboration_group_policy before insert on public.zp_payment_groups for each row execute function public.zp_collaboration_group_policy();
create function public.zp_collaboration_receipt_policy() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare o public.zp_orders;c public.zp_table_collaboration;g public.zp_payment_groups;
begin
 select * into o from public.zp_orders where id=new.order_id and org_id=new.org_id and site_id=new.site_id;
 if o.id is null then return new;end if;
 if not exists(select 1 from public.zp_collaboration_activation a where a.org_id=o.org_id and a.site_id=o.site_id and a.table_session_id in (o.table_session_id,o.billing_session_id)) then return new;end if;
 select * into c from public.zp_table_collaboration where table_session_id=o.table_session_id and org_id=o.org_id and site_id=o.site_id;
 if c.mode is null or coalesce(o.billing_session_id,o.table_session_id) is distinct from o.table_session_id then raise exception 'COLLABORATION_PAYMENT_REVIEW';end if;
 if c.mode='M2' then
  if new.payment_group_id is not null then raise exception 'COLLABORATION_GROUP_DENIED';end if;
  return new;
 end if;
 if new.payment_group_id is null then raise exception 'COLLABORATION_COMMON_REQUIRED';end if;
 select * into g from public.zp_payment_groups where id=new.payment_group_id and org_id=new.org_id and site_id=new.site_id;
 if g.id is null or g.table_session_id is distinct from o.table_session_id or not (o.id=any(g.order_ids))
 or (new.cash_id,new.method,new.reference,new.amount_xaf) is distinct from (g.cash_id,g.method,g.reference,o.total_xaf) then raise exception 'COLLABORATION_PAYMENT_REVIEW';end if;
 return new;
end $f$;
create trigger zp_collaboration_receipt_policy before insert on public.zp_cash_receipts for each row execute function public.zp_collaboration_receipt_policy();
create function public.zp_collaboration_transfer_policy() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if new.billing_session_id is not distinct from old.billing_session_id then return new;end if;
 if exists(select 1 from public.zp_collaboration_activation a where a.org_id=old.org_id and a.site_id=old.site_id and a.table_session_id in (old.table_session_id,old.billing_session_id,new.billing_session_id)) then raise exception 'COLLABORATION_TRANSFER_REVIEW';end if;
 return new;
end $f$;
create trigger zp_collaboration_transfer_policy before update of billing_session_id on public.zp_orders for each row execute function public.zp_collaboration_transfer_policy();
revoke all on function public.zp_collaboration_group_policy(),public.zp_collaboration_receipt_policy(),public.zp_collaboration_transfer_policy() from public,anon,authenticated;
grant execute on function public.zp_collaboration_group_policy(),public.zp_collaboration_receipt_policy(),public.zp_collaboration_transfer_policy() to service_role;
commit;
