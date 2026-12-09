-- Local-only scoped read models; no direct table grants.
begin;
create function kiosko_private.workspace_records(p_org uuid,p_app uuid,p_site uuid,p_section text,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
declare rows jsonb;
begin
 if not kiosko_private.authorized(p_org,p_app,p_site,false) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'invalid_limit' using errcode='22023';end if;
 case p_section
 when 'products' then
  
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select product_id,sku,name,price,stock,version from kiosko_private.products where org_id=p_org and app_id=p_app and site_id=p_site order by product_id limit p_limit+1) q;
 when 'suppliers' then
  
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select supplier_id,name from kiosko_private.suppliers where org_id=p_org and app_id=p_app and site_id=p_site order by supplier_id limit p_limit+1) q;
 when 'customers' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select customer_id,name,credit_limit,outstanding,version from kiosko_private.customers where org_id=p_org and app_id=p_app and site_id=p_site order by customer_id limit p_limit+1) q;
 when 'staff' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select s.staff_id,s.name,s.present,s.version,l.event_id link_id,case when l.event_id is null then 'unlinked' when r.event_id is not null then 'revoked' else 'linked' end link_status from kiosko_private.staff_profiles s left join lateral (select x.* from kiosko_private.staff_member_links x where (x.org_id,x.app_id,x.site_id,x.staff_id)=(s.org_id,s.app_id,s.site_id,s.staff_id) order by x.active desc,x.created_at desc,x.event_id desc limit 1) l on true left join kiosko_private.staff_link_revocations r on (r.org_id,r.app_id,r.site_id,r.link_id)=(l.org_id,l.app_id,l.site_id,l.event_id) where s.org_id=p_org and s.app_id=p_app and s.site_id=p_site order by s.staff_id limit p_limit+1) q;
 when 'planning' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select shift_id,staff_id,starts_at,ends_at,break_minutes,status,revision from kiosko_private.planned_shifts where org_id=p_org and app_id=p_app and site_id=p_site order by starts_at desc,shift_id limit p_limit+1) q;
 when 'pay' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,staff_id,kind,amount,reference,status,actor,created_at from kiosko_private.pay_preparations where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id limit p_limit+1) q;
 when 'loyalty' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select rule_id,threshold_xaf,points_per_threshold,expiry_days,terms_version from kiosko_private.loyalty_rules where org_id=p_org and app_id=p_app and site_id=p_site order by rule_id limit p_limit+1) q;
 when 'journal' then
  
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,kind,network,amount,result_version,cash_after,om_after,mtn_after,counted,variance,variance_reason,status,created_at from kiosko_private.journal where org_id=p_org and app_id=p_app and site_id=p_site order by result_version desc limit p_limit+1) q;
 when 'expenses' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,amount,reference,category,status,created_at from kiosko_private.expenses where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id limit p_limit+1) q;
 when 'commissions' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,network,amount,reference,status,created_at from kiosko_private.commissions where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id limit p_limit+1) q;
 when 'transfers' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select transfer_id,source_site,target_site,network,amount,status,requested_by,executed_by,requested_at,source_version,target_version from kiosko_private.float_transfers where org_id=p_org and app_id=p_app and (source_site=p_site or target_site=p_site) and kiosko_private.authorized(p_org,p_app,source_site,false) and kiosko_private.authorized(p_org,p_app,target_site,false) order by requested_at desc,transfer_id limit p_limit+1) q;
 when 'sales' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,product_id,total,created_at from kiosko_private.stock_movements where org_id=p_org and app_id=p_app and site_id=p_site and kind='sale' order by created_at desc,event_id limit p_limit+1) q;
 when 'settlements' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,sale_id,customer_id,amount,reference,actor,reviewer,status from kiosko_private.sale_settlements where org_id=p_org and app_id=p_app and site_id=p_site order by event_id limit p_limit+1) q;
 when 'declarations' then
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,actor,network,kind,amount,reference,observed_after,expected_after,commission_estimate,review_mode,occurred_at,status,reason from kiosko_private.declarations where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id limit p_limit+1) q;
 when 'declaration_policy' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,mode,review_above,om_bps,mtn_bps,created_at from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id desc limit 1)q;
 when 'services' then
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select event_id,provider,name,recurring,lead_days,commission_bps from kiosko_private.service_catalog where org_id=p_org and app_id=p_app and site_id=p_site order by name,event_id limit p_limit+1)q;
 when 'service_accounts' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select a.event_id,a.service_id,a.customer_id,a.account_ref,a.due_on,a.reminders,a.version,c.name customer_name,s.name service_name from kiosko_private.service_accounts a join kiosko_private.customers c on (c.org_id,c.app_id,c.site_id,c.customer_id)=(a.org_id,a.app_id,a.site_id,a.customer_id) join kiosko_private.service_catalog s on (s.org_id,s.app_id,s.site_id,s.event_id)=(a.org_id,a.app_id,a.site_id,a.service_id) where a.org_id=p_org and a.app_id=p_app and a.site_id=p_site order by a.event_id limit p_limit+1)q;
 when 'service_payments' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select d.event_id,d.actor,d.provider,d.amount,d.reference,d.channel,d.occurred_on,d.next_due,d.status,d.reason,d.commission_estimate,d.commission_actual,e.reference attached_reference,e.created_at evidence_at,(d.actor=auth.uid() and d.status='needs_review' and coalesce((select mode='solo' from kiosko_private.declaration_policies where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id desc limit 1),false) and (select count(*) from famille_core.memberships where organization_id=p_org and app_id=p_app and status in ('active','invited'))=1 and (select count(*) from kiosko_private.treasury where org_id=p_org and app_id=p_app)=1) solo_review_available from kiosko_private.service_payments d left join kiosko_private.service_draft_evidence e on (e.org_id,e.app_id,e.site_id,e.draft_id)=(d.org_id,d.app_id,d.site_id,d.event_id) where d.org_id=p_org and d.app_id=p_app and d.site_id=p_site order by d.created_at desc,d.event_id limit p_limit+1)q;
 when 'attendance' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select e.event_id,s.name staff_name,e.kind,e.recorded_at,e.actor from kiosko_private.attendance_events e join kiosko_private.staff_profiles s on (s.org_id,s.app_id,s.site_id,s.staff_id)=(e.org_id,e.app_id,e.site_id,e.staff_id) where e.org_id=p_org and e.app_id=p_app and e.site_id=p_site order by e.recorded_at desc,e.event_id limit p_limit+1)q;
 when 'staff_members' then
  if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select m.id member_id,i.display_name name from famille_core.memberships m join famille_core.identities i on i.user_id=m.user_id where m.organization_id=p_org and m.app_id=p_app and m.status='active' order by i.display_name,m.id limit p_limit+1)q;
 when 'remote_consents' then
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select c.event_id,c.ticket_id,c.created_at,c.expires_at,c.revoked_at,case when c.revoked_at is not null then 'revoked' when c.expires_at<=now() then 'expired' when t.deleted_at is not null or t.status not in ('open','in_progress','waiting_user') then 'closed' else 'pending_support' end status from kiosko_private.remote_consents c join famille_core.support_tickets t on t.id=c.ticket_id and t.user_id=c.actor and t.organization_id=c.org_id and t.app_id=c.app_id where c.org_id=p_org and c.app_id=p_app and c.site_id=p_site and c.actor=auth.uid() order by c.created_at desc,c.event_id limit p_limit+1)q;
 when 'staff_self' then
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into rows from (select s.staff_id,s.name,s.present,s.version from kiosko_private.staff_profiles s where s.org_id=p_org and s.app_id=p_app and s.site_id=p_site and kiosko_private.self_attendance_scope(p_org,p_app,p_site,s.staff_id) order by s.staff_id limit p_limit+1)q;
 else raise exception 'unknown_section' using errcode='22023';
 end case;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'section',p_section,'truncated',jsonb_array_length(rows)>p_limit,'rows',case when jsonb_array_length(rows)>p_limit then rows-p_limit else rows end);
end;
$body$;
revoke all on function kiosko_private.workspace_records(uuid,uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function kiosko_private.workspace_records(uuid,uuid,uuid,text,integer) to authenticated;
commit;
