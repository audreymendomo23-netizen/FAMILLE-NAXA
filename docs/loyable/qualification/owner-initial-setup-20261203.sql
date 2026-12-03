create or replace function public.ly_bill_setup_open(p_org uuid) returns boolean language sql stable set search_path to 'pg_catalog','public' as $$
select exists(select 1 from public.ly_auth_orgs o where o.id=p_org and o.active)
and not exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and (s.valid_until is not null or s.administratively_suspended or s.paid_rooms<>0))
and not exists(select 1 from public.ly_bill_period p where p.org_id=p_org)
$$;
revoke all on function public.ly_bill_setup_open(uuid) from public, anon, authenticated;
grant execute on function public.ly_bill_setup_open(uuid) to service_role;

CREATE OR REPLACE FUNCTION public.ly_arch_workspace(p_actor uuid, p_org uuid, p_device uuid, p_operation text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.ly_auth_accounts%rowtype; cfg public.ly_architecture%rowtype; owner boolean; eid uuid; target uuid; st uuid; uid uuid; effective date; bp integer; cap text; kind text; lim bigint; rowdata jsonb; old public.ly_arch_event%rowtype; result jsonb; selected uuid[]; m date; total bigint; revenue bigint; expenses bigint; share_value bigint; sent bigint; snapshot jsonb; proof_meta jsonb; task public.ly_manager_task%rowtype; task_state text; task_actor boolean;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and org_id=p_org and active and not reset_pending and not password_change_required and (role_code='owner' or (discovery_completed and tour_completed));
 if not found or (not public.ly_bill_active(p_org) and not (a.role_code='owner' and public.ly_bill_setup_open(p_org) and p_operation in ('architecture_status','architecture_members','architecture_site_create'))) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 owner:=a.role_code='owner';
 select * into cfg from public.ly_architecture where org_id=p_org;
 if p_operation='architecture_status' and owner then
  return jsonb_build_object('ok',true,'data',jsonb_build_object('premium_entitled',coalesce(cfg.premium_entitled,false),'multisite',coalesce(cfg.multisite,(select count(*)>1 from public.ly_auth_sites where org_id=p_org and active)),'multi_owner',coalesce(cfg.multi_owner,exists(select 1 from public.ly_property_principal where org_id=p_org)),'multi_associate',coalesce(cfg.multi_associate,false),'revision',coalesce(cfg.revision,0)));
 elsif p_operation='architecture_members' and owner then
  return jsonb_build_object('ok',true,'data',jsonb_build_object('members',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'name',x.display_name,'role',x.role_code,'active',x.active,'sites',(select coalesce(jsonb_agg(site_id),'[]') from public.ly_auth_scopes where account_id=x.id)) order by x.display_name) from public.ly_auth_accounts x where x.org_id=p_org and x.role_code in ('manager','concierge','associate')),'[]'),'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name)) from public.ly_auth_sites where org_id=p_org and active),'[]'),'units',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'label',u.label,'site_id',u.site_id,'building_id',(select pr.building_id from public.ly_property_unit_profile pr where pr.unit_id=u.id order by pr.created_at desc,pr.id desc limit 1))) from public.ly_property_unit u where u.org_id=p_org),'[]'),'buildings',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'site_id',site_id)) from public.ly_property_building where org_id=p_org),'[]'),'grants',coalesce((select jsonb_agg(to_jsonb(g)) from public.ly_manager_grant g where g.org_id=p_org),'[]'),'associate_scopes',coalesce((select jsonb_agg(to_jsonb(sc)) from public.ly_associate_scope sc where sc.org_id=p_org),'[]'),'proofs',coalesce((select jsonb_agg(jsonb_build_object('id',pf.id,'unit_id',ch.unit_id,'description',ch.description,'date',ch.occurred_on,'mime',pf.mime)) from public.ly_property_expense_proof pf join public.ly_property_charge ch on ch.id=pf.expense_id where pf.org_id=p_org),'[]'),'proof_access',coalesce((select jsonb_agg(to_jsonb(pa)) from public.ly_associate_proof_access pa where pa.org_id=p_org),'[]'),'hierarchy',coalesce((select jsonb_agg(to_jsonb(h)) from public.ly_manager_caretaker h where h.org_id=p_org),'[]'),'shares',coalesce((select jsonb_agg(to_jsonb(sh)) from public.ly_associate_share sh where sh.org_id=p_org),'[]'),'payments',coalesce((select jsonb_agg(to_jsonb(vp)||jsonb_build_object('reversed',r.payment_id is not null)) from public.ly_associate_payment vp left join public.ly_associate_payment_reversal r on r.payment_id=vp.id where vp.org_id=p_org),'[]')));
 elsif p_operation='associate_notification_read' and a.role_code='associate' then
  if not public.ly_arch_associate_enabled(p_org) then return null;end if;
  update public.ly_associate_notice set read_at=coalesce(read_at,now()) where id=(p->>'id')::uuid and org_id=p_org and account_id=p_actor;
  if not found then return null;end if;return jsonb_build_object('ok',true,'data',jsonb_build_object('read',true));
 elsif p_operation='associate_proof_get' and a.role_code='associate' then
  if not public.ly_arch_associate_enabled(p_org) then return null;end if;
  select jsonb_build_object('id',pf.id,'expense_id',pf.expense_id,'org_id',pf.org_id,'uploaded_by',pf.uploaded_by,'mime',pf.mime,'byte_count',pf.byte_count,'sha256',pf.sha256) into proof_meta
  from public.ly_property_expense_proof pf join public.ly_associate_proof_access pa on pa.proof_id=pf.id and pa.org_id=pf.org_id and pa.account_id=p_actor and pa.active join public.ly_property_charge ch on ch.id=pf.expense_id and ch.org_id=pf.org_id join public.ly_property_unit u on u.id=ch.unit_id and u.org_id=pf.org_id join public.ly_associate_scope sc on sc.account_id=p_actor and sc.unit_id=u.id and sc.active join public.ly_auth_scopes ats on ats.account_id=p_actor and ats.site_id=u.site_id and ats.org_id=p_org join public.ly_auth_sites st on st.id=u.site_id and st.active
  where pf.id=(p->>'proof_id')::uuid and pf.org_id=p_org and exists(select 1 from public.ly_associate_share sh where sh.account_id=p_actor and sh.unit_id=u.id and sh.effective_month<=date_trunc('month',ch.occurred_on)::date);
  if proof_meta is null then return null;end if;return jsonb_build_object('ok',true,'data',proof_meta);
 elsif p_operation='manager_view' and a.role_code='manager' then
  return jsonb_build_object('ok',true,'data',jsonb_build_object(
   'units',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'label',u.label,'site_id',u.site_id,'site',st.name)) from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id where u.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'property',false)),'[]'),
   'buildings',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'site_id',b.site_id)) from public.ly_property_building b where b.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,b.site_id,'property',false)),'[]'),
   'payment_leases',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'unit',u.label,'site_id',u.site_id)) from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id where l.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'payment',false)),'[]'),
   'advances',coalesce((select jsonb_agg(jsonb_build_object('id',ad.id,'lease_id',ad.lease_id,'unit',u.label,'site_id',u.site_id,'reference',ad.reference,'balance',ad.amount-coalesce((select sum(aa.amount) from public.ly_property_advance_allocation aa where aa.advance_id=ad.id),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=ad.id),0))) from public.ly_property_advance ad join public.ly_property_lease l on l.id=ad.lease_id join public.ly_property_unit u on u.id=l.unit_id where ad.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'payment',false)),'[]'),
   'rebills',coalesce((select jsonb_agg(jsonb_build_object('id',rb.id,'lease_id',rb.lease_id,'unit',u.label,'site_id',u.site_id,'amount',rb.amount,'balance',rb.amount-coalesce((select sum(pmt.amount) from public.ly_property_rebill_payment pmt where pmt.rebill_id=rb.id),0))) from public.ly_property_rebill rb join public.ly_property_lease l on l.id=rb.lease_id join public.ly_property_unit u on u.id=l.unit_id where rb.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'payment',false)),'[]'),
   'declarations',coalesce((select jsonb_agg(jsonb_build_object('id',de.id,'due_id',de.due_id,'unit',u.label,'site_id',u.site_id,'amount',de.amount,'reference',de.reference,'state',coalesce(dd.decision,'pending'),'proof_id',pf.id)) from public.ly_property_declaration de join public.ly_property_due du on du.id=de.due_id join public.ly_property_lease l on l.id=du.lease_id join public.ly_property_unit u on u.id=l.unit_id left join public.ly_property_declaration_decision dd on dd.declaration_id=de.id left join public.ly_property_declaration_proof pf on pf.declaration_id=de.id where de.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'payment',false)),'[]'),
   'lease_requests',coalesce((select jsonb_agg(jsonb_build_object('id',lr.id,'unit',u.label,'site_id',u.site_id,'kind',lr.kind,'proposed_on',lr.proposed_on,'note',lr.note,'state',coalesce(ld.decision,'pending'))) from public.ly_property_lease_request lr join public.ly_property_lease l on l.id=lr.lease_id join public.ly_property_unit u on u.id=l.unit_id left join public.ly_property_lease_request_decision ld on ld.request_id=lr.id where lr.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'lease',false)),'[]'),
   'contracts',coalesce((select jsonb_agg(jsonb_build_object('id',ct.id,'lease_id',ct.lease_id,'unit',u.label,'site_id',u.site_id,'mime',ct.mime,'revoked',v.contract_id is not null)) from public.ly_property_contract ct join public.ly_property_lease l on l.id=ct.lease_id join public.ly_property_unit u on u.id=l.unit_id left join public.ly_property_contract_revocation v on v.contract_id=ct.id where ct.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'lease',false)),'[]'),
   'expense_proofs',coalesce((select jsonb_agg(jsonb_build_object('id',pf.id,'expense_id',pf.expense_id,'description',ch.description,'site_id',u.site_id,'mime',pf.mime)) from public.ly_property_expense_proof pf join public.ly_property_charge ch on ch.id=pf.expense_id join public.ly_property_unit u on u.id=ch.unit_id where pf.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'expense',false)),'[]'),
   'expense_units',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'label',u.label,'site_id',u.site_id)) from public.ly_property_unit u where u.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'expense',false)),'[]'),
   'lease_units',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'label',u.label,'site_id',u.site_id)) from public.ly_property_unit u where u.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'lease',false)),'[]'),
   'sites',coalesce((select jsonb_agg(jsonb_build_object('id',st.id,'name',st.name)) from public.ly_auth_sites st join public.ly_auth_scopes sc on sc.site_id=st.id and sc.org_id=st.org_id where st.org_id=p_org and st.active and sc.account_id=p_actor),'[]'),
   'lease_memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'name',ta.display_name,'site_id',tm.site_id)) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts ta on ta.id=tm.tenant_id and ta.active where tm.landlord_org_id=p_org and tm.state='active' and public.ly_arch_manager_access(p_actor,p_org,tm.site_id,'lease',false)),'[]'),
   'deposit_leases',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'unit',u.label,'site_id',u.site_id,'held',coalesce((select sum(case when dp.kind='received' then dp.amount else -dp.amount end) from public.ly_property_deposit dp where dp.lease_id=l.id),0))) from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id where l.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'deposit',false)),'[]'),
   'reminder_dues',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'unit',u.label,'site_id',u.site_id,'due_on',d.due_on,'balance',d.amount-coalesce((select sum(amount) from public.ly_property_payment where due_id=d.id),0))) from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id join public.ly_property_unit u on u.id=l.unit_id where d.org_id=p_org and d.due_on<(now() at time zone 'Africa/Douala')::date and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'reminder',false)),'[]'),
   'reminders',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'unit',u.label,'site_id',u.site_id,'due_id',d.id,'level',r.level,'balance',r.balance,'state',coalesce(v.decision,'draft'),'published',pub.reminder_id is not null)) from public.ly_property_reminder r join public.ly_property_due d on d.id=r.due_id join public.ly_property_lease l on l.id=d.lease_id join public.ly_property_unit u on u.id=l.unit_id left join public.ly_property_reminder_decision v on v.reminder_id=r.id left join public.ly_property_reminder_delivery pub on pub.reminder_id=r.id where r.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'reminder',false)),'[]'),
   'reports',coalesce((select jsonb_agg(jsonb_build_object('site_id',st.id,'site',st.name,'units',(select count(*) from public.ly_property_unit u where u.org_id=p_org and u.site_id=st.id),'expected',(select coalesce(sum(d.amount),0) from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id join public.ly_property_unit u on u.id=l.unit_id where u.org_id=p_org and u.site_id=st.id and d.due_on>=date_trunc('month',now() at time zone 'Africa/Douala')::date and d.due_on<(date_trunc('month',now() at time zone 'Africa/Douala')+interval '1 month')::date),'collected',(select coalesce(sum(pp.amount),0) from public.ly_property_payment pp join public.ly_property_due d on d.id=pp.due_id join public.ly_property_lease l on l.id=d.lease_id join public.ly_property_unit u on u.id=l.unit_id where u.org_id=p_org and u.site_id=st.id and (pp.confirmed_at at time zone 'Africa/Douala')::date>=date_trunc('month',now() at time zone 'Africa/Douala')::date and (pp.confirmed_at at time zone 'Africa/Douala')::date<(date_trunc('month',now() at time zone 'Africa/Douala')+interval '1 month')::date),'expense',(select coalesce(sum(ch.amount),0) from public.ly_property_charge ch join public.ly_property_unit u on u.id=ch.unit_id where u.org_id=p_org and u.site_id=st.id and ch.kind='expense' and ch.occurred_on>=date_trunc('month',now() at time zone 'Africa/Douala')::date and ch.occurred_on<(date_trunc('month',now() at time zone 'Africa/Douala')+interval '1 month')::date))) from public.ly_auth_sites st where st.org_id=p_org and st.active and public.ly_arch_manager_access(p_actor,p_org,st.id,'report',false)),'[]'),
   'leases',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'unit_id',l.unit_id,'site_id',u.site_id,'unit',u.label,'starts_on',l.starts_on,'ends_on',l.ends_on,'monthly_rent',l.monthly_rent)) from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id where l.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'lease',false)),'[]'),
   'dues',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'unit',u.label,'site_id',u.site_id,'lease_id',l.id,'due_on',d.due_on,'amount',d.amount,'balance',d.amount-coalesce((select sum(amount) from public.ly_property_payment where due_id=d.id),0))) from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id join public.ly_property_unit u on u.id=l.unit_id where d.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'payment',false)),'[]'),
   'charges',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'unit_id',u.id,'kind',c.kind,'unit',u.label,'site_id',u.site_id,'description',c.description,'amount',c.amount,'occurred_on',c.occurred_on)) from public.ly_property_charge c join public.ly_property_unit u on u.id=c.unit_id where c.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'expense',false)),'[]'),
   'tenants',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'name',ta.display_name,'site_id',tm.site_id,'phone',coalesce(tc.phone,''),'email',coalesce(tc.email,''),'civilite',coalesce(tc.civilite,''),'contact_name',coalesce(tc.contact_name,''),'contact_phone',coalesce(tc.contact_phone,''))) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts ta on ta.id=tm.tenant_id and ta.active left join public.ly_property_tenant_contact tc on tc.membership_id=tm.id and tc.org_id=tm.landlord_org_id where tm.landlord_org_id=p_org and tm.state='active' and public.ly_arch_manager_access(p_actor,p_org,tm.site_id,'tenant',false)),'[]'),
   'caretakers',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.display_name,'site_id',h.site_id)) from public.ly_manager_caretaker h join public.ly_auth_accounts c on c.id=h.caretaker_id and c.active where h.org_id=p_org and h.manager_id=p_actor and public.ly_arch_manager_access(p_actor,p_org,h.site_id,'supervision',false)),'[]'),
   'grants',coalesce((select jsonb_agg(to_jsonb(g)) from public.ly_manager_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.site_id=g.site_id and sc.org_id=g.org_id where g.account_id=p_actor and g.org_id=p_org),'[]')));
 elsif p_operation='associate_view' and (a.role_code='associate' or owner) then
  if not public.ly_arch_associate_enabled(p_org) then return null;end if;
  target:=case when owner then (p->>'account_id')::uuid else p_actor end;
  if not exists(select 1 from public.ly_auth_accounts where id=target and org_id=p_org and role_code='associate' and active) then return null;end if;
  m:=(p->>'month')::date;if m is null or extract(day from m)<>1 then return null;end if;
  -- Only own positive versioned shares and currently authorized sites; no tenant identity or raw journal.
  with scoped as (select distinct on (sh.unit_id) sh.unit_id,sh.bps,sh.basis,sh.convention from public.ly_associate_share sh join public.ly_property_unit u on u.id=sh.unit_id and u.org_id=sh.org_id join public.ly_associate_scope aps on aps.account_id=target and aps.unit_id=u.id and aps.active join public.ly_auth_scopes sc on sc.account_id=target and sc.org_id=p_org and sc.site_id=u.site_id join public.ly_auth_sites si on si.id=u.site_id and si.active where sh.org_id=p_org and sh.account_id=target and sh.effective_month<=m order by sh.unit_id,sh.effective_month desc),
  calc as (select u.id,u.label,sh.bps,sh.basis,sh.convention,
   coalesce((select sum(d.amount) from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id where l.unit_id=u.id and d.due_on>=m and d.due_on<m+interval '1 month'),0) expected,
   coalesce((select sum(d.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=d.id),0)) from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id where l.unit_id=u.id and d.due_on<=least((now() at time zone 'Africa/Douala')::date,(m+interval '1 month - 1 day')::date)),0) arrears,
   coalesce((select sum(pp.amount) from public.ly_property_payment pp join public.ly_property_due d on d.id=pp.due_id join public.ly_property_lease l on l.id=d.lease_id where l.unit_id=u.id and (pp.confirmed_at at time zone 'Africa/Douala')::date>=m and (pp.confirmed_at at time zone 'Africa/Douala')::date<m+interval '1 month'),0) collected,
   coalesce((select sum(c.amount) from public.ly_property_charge c where c.unit_id=u.id and c.kind='expense' and c.occurred_on>=m and c.occurred_on<m+interval '1 month'),0) expense,
   exists(select 1 from public.ly_property_principal_assignment pa where pa.unit_id=u.id and pa.effective_month<=m) third_party
   from scoped sh join public.ly_property_unit u on u.id=sh.unit_id)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'label',label,'bps',bps,'expected',expected,'arrears',arrears,'collected',collected,'expense',expense,'net',collected-expense,'share',case when third_party or basis<>'net_collected_rent' then null else round(greatest(0,collected-expense)*bps/10000.0) end,'third_party',third_party,'basis',basis) order by label),'[]'),case when bool_and(not third_party and basis='net_collected_rent') then sum(round(greatest(0,collected-expense)*bps/10000.0)) else null end into rowdata,share_value from calc;
  select units into snapshot from public.ly_associate_closed_month where org_id=p_org and account_id=target and month=m;
  if found then
   select coalesce(jsonb_agg(j),'[]'),case when bool_and(j->>'share' is not null) then sum((j->>'share')::bigint) else null end into rowdata,share_value from jsonb_array_elements(snapshot) j join public.ly_associate_scope sc on sc.account_id=target and sc.unit_id=(j->>'id')::uuid and sc.active join public.ly_property_unit u on u.id=sc.unit_id and u.org_id=p_org join public.ly_auth_scopes ats on ats.account_id=target and ats.site_id=u.site_id and ats.org_id=p_org join public.ly_auth_sites st on st.id=u.site_id and st.active;
  end if;
  select coalesce(sum(vp.amount),0) into sent from public.ly_associate_payment vp where vp.org_id=p_org and vp.account_id=target and vp.month=m and not exists(select 1 from public.ly_associate_payment_reversal r where r.payment_id=vp.id);
  return jsonb_build_object('ok',true,'data',jsonb_build_object('month',m,'units',rowdata,'closed',snapshot is not null,'notices',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'created_at',n.created_at,'read_at',n.read_at) order by n.created_at desc) from (select * from public.ly_associate_notice where org_id=p_org and account_id=target order by created_at desc limit 50)n),'[]'),'proofs',coalesce((select jsonb_agg(jsonb_build_object('id',pf.id,'unit',u.label,'description',ch.description,'mime',pf.mime)) from public.ly_associate_proof_access pa join public.ly_property_expense_proof pf on pf.id=pa.proof_id join public.ly_property_charge ch on ch.id=pf.expense_id join public.ly_property_unit u on u.id=ch.unit_id where pa.org_id=p_org and pa.account_id=target and pa.active and ch.occurred_on>=m and ch.occurred_on<m+interval '1 month' and exists(select 1 from jsonb_array_elements(rowdata) j where j->>'id'=u.id::text)),'[]'),'indicative_share',share_value,'paid',sent,'balance',case when share_value is null then null else share_value-sent end,'payments',coalesce((select jsonb_agg(jsonb_build_object('id',vp.id,'amount',vp.amount,'occurred_on',vp.occurred_on,'reference',vp.reference,'channel',vp.channel,'reversed',r.payment_id is not null)) from public.ly_associate_payment vp left join public.ly_associate_payment_reversal r on r.payment_id=vp.id where vp.org_id=p_org and vp.account_id=target and vp.month=m),'[]')));
 end if;

 if p_operation='supervision_tasks' and (owner or a.role_code in ('manager','concierge')) then
  return jsonb_build_object('ok',true,'data',jsonb_build_object('tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'site_id',t.site_id,'caretaker_id',t.caretaker_id,'caretaker',ca.display_name,'title',t.title,'note',t.note,'due_on',t.due_on,'state',coalesce((select e.state from public.ly_manager_task_event e where e.task_id=t.id order by e.created_at desc,e.id desc limit 1),'assigned')) order by t.created_at desc) from public.ly_manager_task t join public.ly_auth_accounts ca on ca.id=t.caretaker_id where t.org_id=p_org and (owner or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,t.site_id,'supervision',false) and exists(select 1 from public.ly_manager_caretaker h where h.manager_id=p_actor and h.caretaker_id=t.caretaker_id and h.site_id=t.site_id and h.org_id=p_org) or a.role_code='concierge' and t.caretaker_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.site_id=t.site_id and sc.org_id=p_org))),'[]')));
 end if;
 if p_operation in ('supervision_task_create','supervision_task_state') then
  eid:=(p->>'event_id')::uuid;if eid is null then return null;end if;
  perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
  select * into old from public.ly_arch_event where org_id=p_org and actor=p_actor and event_id=eid;
  if p_operation='supervision_task_create' then
   st:=(p->>'site_id')::uuid;target:=(p->>'caretaker_id')::uuid;
   if not (owner or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,st,'supervision',true) and exists(select 1 from public.ly_manager_caretaker h where h.manager_id=p_actor and h.caretaker_id=target and h.site_id=st and h.org_id=p_org)) or not exists(select 1 from public.ly_auth_accounts ca join public.ly_auth_scopes sc on sc.account_id=ca.id and sc.org_id=ca.org_id where ca.id=target and ca.org_id=p_org and ca.role_code='concierge' and ca.active and sc.site_id=st) then return null;end if;
   if old.event_id is not null then if old.operation=p_operation and old.input=p then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
   insert into public.ly_manager_task(id,org_id,site_id,caretaker_id,title,note,due_on,actor) values(eid,p_org,st,target,trim(p->>'title'),trim(coalesce(p->>'note','')),nullif(p->>'due_on','')::date,p_actor);
  else
   select * into task from public.ly_manager_task where id=(p->>'task_id')::uuid and org_id=p_org;
   if not found then return null;end if;
   task_actor:=a.role_code='concierge' and task.caretaker_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=task.site_id);
   if not (owner or task_actor or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,task.site_id,'supervision',true) and exists(select 1 from public.ly_manager_caretaker h where h.manager_id=p_actor and h.caretaker_id=task.caretaker_id and h.site_id=task.site_id and h.org_id=p_org)) then return null;end if;
   if old.event_id is not null then if old.operation=p_operation and old.input=p then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
   kind:=p->>'state';select coalesce((select e.state from public.ly_manager_task_event e where e.task_id=task.id order by e.created_at desc,e.id desc limit 1),'assigned') into task_state;
   if task_state in ('completed','cancelled') or kind not in ('in_progress','completed','cancelled') or kind='cancelled' and task_actor or kind=task_state then return null;end if;
   insert into public.ly_manager_task_event(id,task_id,actor,state,note) values(eid,task.id,p_actor,kind,trim(coalesce(p->>'note','')));
  end if;
  result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid));
  insert into public.ly_arch_event(org_id,actor,event_id,operation,input,result) values(p_org,p_actor,eid,p_operation,p,result);return result;
 end if;
 if not owner then return null;end if;
 eid:=(p->>'event_id')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into cfg from public.ly_architecture where org_id=p_org;
 select * into old from public.ly_arch_event where org_id=p_org and actor=p_actor and event_id=eid;
 if found then if old.operation=p_operation and old.input=p then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 target:=nullif(p->>'account_id','')::uuid;
 if p_operation='architecture_save' then
  if jsonb_typeof(p->'multisite') is distinct from 'boolean' or jsonb_typeof(p->'multi_owner') is distinct from 'boolean' or jsonb_typeof(p->'multi_associate') is distinct from 'boolean' then return null;end if;
  if ((p->>'multisite')::boolean or (p->>'multi_owner')::boolean or (p->>'multi_associate')::boolean) and not coalesce(cfg.premium_entitled,false) then return null;end if;
  if not (p->>'multisite')::boolean and (select count(*) from public.ly_auth_sites where org_id=p_org and active)>1 then return null;end if;
  insert into public.ly_architecture(org_id,premium_entitled,multisite,multi_owner,multi_associate,revision) values(p_org,coalesce(cfg.premium_entitled,false),(p->>'multisite')::boolean,(p->>'multi_owner')::boolean,(p->>'multi_associate')::boolean,1) on conflict(org_id) do update set multisite=excluded.multisite,multi_owner=excluded.multi_owner,multi_associate=excluded.multi_associate,revision=ly_architecture.revision+1;
 elsif p_operation='architecture_site_create' then
  if length(trim(coalesce(p->>'name',''))) not between 1 and 120 or exists(select 1 from public.ly_auth_sites where org_id=p_org and active and lower(trim(name))=lower(trim(p->>'name'))) then return null;end if;
  if exists(select 1 from public.ly_auth_sites where org_id=p_org and active) and not(coalesce(cfg.premium_entitled,false) and coalesce(cfg.multisite,false)) then return null;end if;
  insert into public.ly_auth_sites(id,org_id,name) values(eid,p_org,trim(p->>'name'));
  if public.ly_bill_setup_open(p_org) then
   insert into public.ly_bill_subscription(org_id,room_count) select p_org,count(*)::integer from public.ly_property_unit where org_id=p_org on conflict(org_id) do nothing;
  end if;
 elsif p_operation='member_active' then
  if jsonb_typeof(p->'active') is distinct from 'boolean' or not exists(select 1 from public.ly_auth_accounts where id=target and org_id=p_org and role_code in ('manager','concierge','associate')) then return null;end if;
  if (p->>'active')::boolean and exists(select 1 from public.ly_auth_accounts where id=target and role_code='associate') and not public.ly_arch_associate_enabled(p_org) then return null;end if;
  update public.ly_auth_accounts set active=(p->>'active')::boolean where id=target and org_id=p_org;
  update public.ly_auth_devices set revoked=true where account_id=target;
 elsif p_operation='member_sites' then
  if not exists(select 1 from public.ly_auth_accounts where id=target and org_id=p_org and role_code in ('manager','concierge','associate')) or jsonb_typeof(p->'site_ids') is distinct from 'array' or jsonb_array_length(p->'site_ids') not between 1 and 50 then return null;end if;
  select array_agg(distinct val::uuid) into selected from jsonb_array_elements_text(p->'site_ids') as e(val);
  if cardinality(selected)<>jsonb_array_length(p->'site_ids') or exists(select 1 from unnest(selected) as un(id) where not exists(select 1 from public.ly_auth_sites where id=un.id and org_id=p_org and active)) then return null;end if;
  delete from public.ly_manager_grant where account_id=target and org_id=p_org and not(site_id=any(selected));
  delete from public.ly_manager_caretaker where org_id=p_org and (manager_id=target or caretaker_id=target) and not(site_id=any(selected));
  delete from public.ly_auth_scopes where account_id=target and org_id=p_org and not(site_id=any(selected));
  insert into public.ly_auth_scopes(account_id,org_id,site_id) select target,p_org,un.id from unnest(selected) as un(id) on conflict do nothing;
  update public.ly_auth_devices set revoked=true where account_id=target;
 elsif p_operation='manager_grant' then
  st:=(p->>'site_id')::uuid;cap:=p->>'capability';lim:=nullif(p->>'amount_limit','')::bigint;
  if jsonb_typeof(p->'read') is distinct from 'boolean' or jsonb_typeof(p->'write') is distinct from 'boolean' or not exists(select 1 from public.ly_auth_accounts x join public.ly_auth_scopes sc on sc.account_id=x.id and sc.org_id=x.org_id where x.id=target and x.org_id=p_org and x.role_code='manager' and sc.site_id=st) then return null;end if;
  insert into public.ly_manager_grant values(p_org,target,st,cap,(p->>'read')::boolean,(p->>'write')::boolean,lim) on conflict(account_id,site_id,capability) do update set can_read=excluded.can_read,can_write=excluded.can_write,amount_limit=excluded.amount_limit;
 elsif p_operation='manager_assign_caretaker' then
  if jsonb_typeof(p->'assigned') is distinct from 'boolean' then return null;end if;
  st:=(p->>'site_id')::uuid;
  if not exists(select 1 from public.ly_auth_accounts x join public.ly_auth_scopes sc on sc.account_id=x.id and sc.org_id=x.org_id where x.id=target and x.org_id=p_org and x.role_code='manager' and sc.site_id=st) or not exists(select 1 from public.ly_auth_accounts x join public.ly_auth_scopes sc on sc.account_id=x.id and sc.org_id=x.org_id where x.id=(p->>'caretaker_id')::uuid and x.org_id=p_org and x.role_code='concierge' and sc.site_id=st) then return null;end if;
  if p->>'assigned'='false' then delete from public.ly_manager_caretaker where org_id=p_org and caretaker_id=(p->>'caretaker_id')::uuid and site_id=st and manager_id=target;
  else insert into public.ly_manager_caretaker values(p_org,target,(p->>'caretaker_id')::uuid,st) on conflict(caretaker_id,site_id) do update set manager_id=excluded.manager_id;end if;
 elsif p_operation='associate_share' then
  if not public.ly_arch_associate_enabled(p_org) or not exists(select 1 from public.ly_auth_accounts where id=target and org_id=p_org and role_code='associate' and active) or p->>'confirmed' is distinct from 'true' then return null;end if;
  effective:=(p->>'month')::date;bp:=(p->>'bps')::integer;kind:=p->>'scope_kind';
  if coalesce(p->>'basis','unconfirmed') not in ('unconfirmed','net_collected_rent') or effective is null or effective<date_trunc('month',now() at time zone 'Africa/Douala')::date or extract(day from effective)<>1 or bp is null or bp not between 0 and 10000 or length(trim(coalesce(p->>'convention',''))) not between 5 and 160 then return null;end if;
  select array_agg(u.id) into selected from public.ly_property_unit u where u.org_id=p_org and (kind='organization' or kind='site' and u.site_id=(p->>'scope_id')::uuid or kind='building' and (select pr.building_id from public.ly_property_unit_profile pr where pr.unit_id=u.id order by pr.created_at desc,pr.id desc limit 1)=(p->>'scope_id')::uuid or kind='unit' and u.id=(p->>'scope_id')::uuid or kind='units' and p->'unit_ids' ? u.id::text);
  if kind='units' and (jsonb_typeof(p->'unit_ids') is distinct from 'array' or cardinality(selected) is distinct from jsonb_array_length(p->'unit_ids')) then return null;end if;
  if coalesce(cardinality(selected),0)=0 or exists(select 1 from public.ly_property_unit u where u.id=any(selected) and not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=target and sc.org_id=p_org and sc.site_id=u.site_id)) then return null;end if;
  if exists(select 1 from public.ly_associate_share sh where sh.account_id=target and sh.unit_id=any(selected) and sh.effective_month>=effective) then return null;end if;
  -- Test all future boundaries, including already scheduled changes by other associates.
  if exists(select 1 from unnest(selected) as un(id) cross join lateral (select effective as boundary union select sh.effective_month from public.ly_associate_share sh where sh.unit_id=un.id and sh.effective_month>=effective) b where bp+coalesce((select sum(x.bps) from (select distinct on (sh.account_id) sh.bps from public.ly_associate_share sh where sh.unit_id=un.id and sh.account_id<>target and sh.effective_month<=b.boundary order by sh.account_id,sh.effective_month desc)x),0)>10000) then return jsonb_build_object('ok',false,'error','share_over_100');end if;
  insert into public.ly_associate_share(org_id,account_id,unit_id,effective_month,bps,basis,convention,actor) select p_org,target,un.id,effective,bp,coalesce(p->>'basis','unconfirmed'),trim(p->>'convention'),p_actor from unnest(selected) as un(id);
  insert into public.ly_associate_scope(org_id,account_id,unit_id,active) select p_org,target,un.id,true from unnest(selected) as un(id) on conflict(account_id,unit_id) do update set active=true;
  insert into public.ly_associate_notice(org_id,account_id,kind) values(p_org,target,'share_changed');
 elsif p_operation='associate_scope_revoke' then
  if not public.ly_arch_associate_enabled(p_org) then return null;end if;
  update public.ly_associate_scope set active=false where org_id=p_org and account_id=target and unit_id=(p->>'unit_id')::uuid;
  if not found then return null;end if;
  insert into public.ly_associate_notice(org_id,account_id,kind) values(p_org,target,'scope_changed');
 elsif p_operation='associate_proof_access' then
  if not public.ly_arch_associate_enabled(p_org) or jsonb_typeof(p->'active') is distinct from 'boolean' or ((p->>'active')::boolean and (not exists(select 1 from public.ly_property_expense_proof pf join public.ly_property_charge ch on ch.id=pf.expense_id join public.ly_associate_scope sc on sc.unit_id=ch.unit_id and sc.account_id=target and sc.org_id=p_org and sc.active where pf.id=(p->>'proof_id')::uuid and pf.org_id=p_org) or p->>'privacy_confirmed' is distinct from 'true')) or (not (p->>'active')::boolean and not exists(select 1 from public.ly_associate_proof_access where org_id=p_org and account_id=target and proof_id=(p->>'proof_id')::uuid)) then return null;end if;
  insert into public.ly_associate_proof_access values(p_org,target,(p->>'proof_id')::uuid,(p->>'active')::boolean,p_actor) on conflict(account_id,proof_id) do update set active=excluded.active,actor=excluded.actor;
 elsif p_operation='associate_close_month' then
  m:=(p->>'month')::date;
  if not public.ly_arch_associate_enabled(p_org) or p->>'confirmed' is distinct from 'true' or m>=date_trunc('month',now() at time zone 'Africa/Douala')::date then return null;end if;
  result:=public.ly_arch_workspace(p_actor,p_org,p_device,'associate_view',jsonb_build_object('account_id',target,'month',m));
  if result->>'ok' is distinct from 'true' or result#>>'{data,indicative_share}' is null or result#>>'{data,closed}'='true' then return null;end if;
  insert into public.ly_associate_closed_month(org_id,account_id,month,units,actor) values(p_org,target,m,result#>'{data,units}',p_actor);
  insert into public.ly_associate_notice(org_id,account_id,kind) values(p_org,target,'month_closed');
 elsif p_operation='associate_payment' then
  if not public.ly_arch_associate_enabled(p_org) or p->>'confirmed' is distinct from 'true' or not exists(select 1 from public.ly_auth_accounts where id=target and org_id=p_org and role_code='associate' and active) then return null;end if;
  m:=(p->>'month')::date;
  if not exists(select 1 from public.ly_associate_share where org_id=p_org and account_id=target and effective_month<=m and bps>0) or (p->>'occurred_on')::date>(now() at time zone 'Africa/Douala')::date then return null;end if;
  insert into public.ly_associate_payment(id,org_id,account_id,month,amount,channel,reference,occurred_on,actor) values(eid,p_org,target,m,(p->>'amount')::bigint,p->>'channel',trim(p->>'reference'),(p->>'occurred_on')::date,p_actor);
  insert into public.ly_associate_notice(org_id,account_id,kind) values(p_org,target,'payment_recorded');
 elsif p_operation='associate_payment_reverse' then
  if not public.ly_arch_associate_enabled(p_org) or not exists(select 1 from public.ly_associate_payment where id=(p->>'payment_id')::uuid and org_id=p_org) then return null;end if;
  insert into public.ly_associate_payment_reversal values((p->>'payment_id')::uuid,p_actor,trim(p->>'reason'),now());
  insert into public.ly_associate_notice(org_id,account_id,kind) select p_org,account_id,'payment_reversed' from public.ly_associate_payment where id=(p->>'payment_id')::uuid and org_id=p_org;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid));
 insert into public.ly_arch_event(org_id,actor,event_id,operation,input,result) values(p_org,p_actor,eid,p_operation,p,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end $function$;

CREATE OR REPLACE FUNCTION public.ly_auth_tenant_invite(p_actor uuid, p_site uuid, p_login text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare o uuid;t uuid;mid uuid;
begin
 select org_id into o from public.ly_auth_accounts where id=p_actor and role_code='owner' and active and not password_change_required and not reset_pending and (role_code='owner' or (discovery_completed and tour_completed));
 if o is null or not public.ly_bill_owner(p_actor,o) or not (public.ly_bill_active(o) or public.ly_bill_setup_open(o)) or not exists(select 1 from public.ly_auth_sites where id=p_site and org_id=o and active) then return null;end if;
 select a.id into t from public.ly_auth_accounts a join public.ly_auth_personal_tenants p on p.account_id=a.id and p.personal_org_id=a.org_id join public.ly_auth_orgs z on z.id=a.org_id where a.login_id=p_login and a.role_code='tenant' and a.active and z.active;
 if t is null then return null;end if;
 insert into public.ly_auth_tenant_memberships(tenant_id,landlord_org_id,site_id,created_by) values(t,o,p_site,p_actor) on conflict(tenant_id,landlord_org_id,site_id) where state in ('pending','active') do nothing returning id into mid;
 if mid is null then select id into mid from public.ly_auth_tenant_memberships where tenant_id=t and landlord_org_id=o and site_id=p_site and state in ('pending','active');else insert into public.ly_auth_audit(actor_id,target_id,action) values(p_actor,t,'tenant.membership.invited');end if;
 return mid;
end$function$;

CREATE OR REPLACE FUNCTION public.ly_auth_tenant_transition(p_actor uuid, p_membership uuid, p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.ly_auth_accounts%rowtype;m public.ly_auth_tenant_memberships%rowtype;next_state text;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and active and not password_change_required and not reset_pending and (role_code='owner' or (discovery_completed and tour_completed));
 if not found then return false;end if;
 select * into m from public.ly_auth_tenant_memberships where id=p_membership for update;
 if not found then return false;end if;
 if a.role_code='tenant' and m.tenant_id=a.id and exists(select 1 from public.ly_auth_personal_tenants where account_id=a.id and personal_org_id=a.org_id) then
  if p_action='accept' and m.state='pending' and (public.ly_bill_active(m.landlord_org_id) or public.ly_bill_setup_open(m.landlord_org_id)) and exists(select 1 from public.ly_auth_sites where id=m.site_id and org_id=m.landlord_org_id and active) then next_state='active';
  elsif p_action='decline' and m.state='pending' then next_state='declined';
  elsif p_action='end' and m.state='active' then next_state='ended';else return false;end if;
 elsif a.role_code='owner' and m.landlord_org_id=a.org_id and (public.ly_bill_active(a.org_id) or public.ly_bill_setup_open(a.org_id)) and p_action='end' and m.state in ('pending','active') then next_state='ended';else return false;end if;
 update public.ly_auth_tenant_memberships set state=next_state,changed_at=now() where id=m.id;
 insert into public.ly_auth_audit(actor_id,target_id,action) values(a.id,m.tenant_id,'tenant.membership.'||next_state);
 return true;
end$function$;

CREATE OR REPLACE FUNCTION public.ly_property_workspace(p_actor uuid, p_org uuid, p_device uuid, p_operation text, p_input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid; event_input jsonb; phone_value text; contact_value text; contact_phone_value text;
begin
 if not (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input)) or (not public.ly_bill_active(p_org) and not (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_setup_open(p_org) and p_operation in ('list','create_unit','rename_unit','create_building','save_unit_profile','save_tenant_contact','create_lease','create_due','generate_schedule'))) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'architecture',(select jsonb_build_object('multi_owner',ac.multi_owner,'multi_associate',ac.multi_associate,'multisite',ac.multisite) from public.ly_architecture ac where ac.org_id=p_org),
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'buildings',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'site_id',b.site_id,'name',b.name,'address',b.address) order by b.name,b.id) from public.ly_property_building b where b.org_id=p_org),'[]'::jsonb),
 'unit_photos',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'unit_id',p.unit_id,'mime',p.mime,'byte_count',p.byte_count,'created_at',p.created_at) order by p.created_at,p.id) from public.ly_property_unit_photo p where p.org_id=p_org),'[]'::jsonb),
 'unit_profile_history',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'unit_id',p.unit_id,'building_id',p.building_id,'address',p.address,'property_type',p.property_type,'room_count',p.room_count,'equipment',p.equipment,'neighborhood',p.neighborhood,'created_at',p.created_at) order by p.created_at desc,p.id desc) from public.ly_property_unit_profile p where p.org_id=p_org),'[]'::jsonb),
 'month_targets',coalesce((select jsonb_agg(to_jsonb(p) order by p.month) from (select distinct on (x.month) x.month,x.rent_target from public.ly_property_month_target x where x.org_id=p_org order by x.month,x.created_at desc,x.id desc)p),'[]'::jsonb),
 'unit_profiles',coalesce((select jsonb_agg(to_jsonb(p) order by p.unit_id) from (select distinct on (x.unit_id) x.unit_id,x.building_id,x.address,x.property_type,x.room_count,x.equipment,x.neighborhood from public.ly_property_unit_profile x where x.org_id=p_org order by x.unit_id,x.created_at desc,x.id desc)p),'[]'::jsonb),
 'principals',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name) order by p.name,p.id) from public.ly_property_principal p where p.org_id=p_org),'[]'::jsonb),
 'commission_agreements',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'principal_id',c.principal_id,'month',c.month,'basis',c.basis,'value',c.value,'contract_reference',c.contract_reference) order by c.month,c.id) from public.ly_property_commission_agreement c where c.org_id=p_org),'[]'::jsonb),
 'principal_assignments',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'unit_id',p.unit_id,'principal_id',p.principal_id,'effective_month',p.effective_month) order by p.effective_month,p.id) from public.ly_property_principal_assignment p where p.org_id=p_org),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'tenant_directory',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name,'state',tm.state,
 'phone',case when tm.state='active' and a.active then coalesce(tc.phone,'') else '' end,
 'email',case when tm.state='active' and a.active then coalesce(tc.email,'') else '' end,
 'civilite',case when tm.state='active' and a.active then coalesce(tc.civilite,'') else '' end,
 'contact_name',case when tm.state='active' and a.active then coalesce(tc.contact_name,'') else '' end,
 'contact_phone',case when tm.state='active' and a.active then coalesce(tc.contact_phone,'') else '' end,
 'editable',tm.state='active' and a.active) order by a.display_name,tm.id)
 from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id
 left join public.ly_property_tenant_contact tc on tc.membership_id=tm.id and tc.org_id=tm.landlord_org_id
 where tm.landlord_org_id=p_org and ((tm.state='active' and a.active) or exists(select 1 from public.ly_property_lease pl where pl.org_id=p_org and pl.membership_id=tm.id))),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id,exists(select 1 from public.ly_property_advance_allocation aa where aa.payment_id=pp.id) as from_advance from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'advances',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'confirmed_at',x.confirmed_at) order by x.confirmed_at,x.id) from public.ly_property_advance x where x.org_id=p_org),'[]'::jsonb),
 'advance_refunds',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'lease_id',a.lease_id,'amount',r.amount,'confirmed_at',r.confirmed_at) order by r.confirmed_at,r.id) from public.ly_property_advance_refund r join public.ly_property_advance a on a.id=r.advance_id where r.org_id=p_org),'[]'::jsonb),
 'rebill_collections',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'lease_id',b.lease_id,'amount',r.amount,'confirmed_at',r.confirmed_at) order by r.confirmed_at,r.id) from public.ly_property_rebill_payment r join public.ly_property_rebill b on b.id=r.rebill_id where r.org_id=p_org),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id,c.category,c.provider_name from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 event_input:=case when p_operation='save_tenant_contact' then jsonb_build_object('digest',encode(sha256(convert_to(p_input::text,'UTF8')),'hex')) else p_input end;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 if not (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input)) then return null;end if;
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=event_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='save_month_target' then
  vdate:=(p_input->>'month')::date;amt:=(p_input->>'rent_target')::bigint;
  if vdate is null or extract(day from vdate)<>1 or amt is null or amt not between 0 and 1000000000000 then return null;end if;
  insert into public.ly_property_month_target(id,org_id,month,rent_target,actor) values(eid,p_org,vdate,amt,p_actor);
 elsif p_operation='create_building' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'name');vnote:=trim(coalesce(p_input->>'address',''));
  if label is null or length(label) not between 2 and 120 or length(vnote)>250 or not exists(select 1 from public.ly_auth_sites s where s.id=site and s.org_id=p_org and s.active) then return null;end if;
  insert into public.ly_property_building(id,org_id,site_id,name,address,actor) values(eid,p_org,site,label,vnote,p_actor);
 elsif p_operation='save_unit_profile' then
  select * into u from public.ly_property_unit where id=(p_input->>'unit_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  vquote:=nullif(p_input->>'building_id','')::uuid;
  if vquote is not null and not exists(select 1 from public.ly_property_building b where b.id=vquote and b.org_id=p_org and b.site_id=u.site_id) then return null;end if;
  if length(coalesce(p_input->>'address',''))>250 or length(coalesce(p_input->>'property_type',''))>80 or length(coalesce(p_input->>'equipment',''))>1000 or length(coalesce(p_input->>'neighborhood',''))>120 then return null;end if;
  daynum:=nullif(p_input->>'room_count','')::integer;
  if daynum is not null and daynum not between 0 and 1000 then return null;end if;
  insert into public.ly_property_unit_profile(id,org_id,unit_id,building_id,address,property_type,room_count,equipment,neighborhood,actor) values(eid,p_org,u.id,vquote,trim(coalesce(p_input->>'address','')),trim(coalesce(p_input->>'property_type','')),daynum,trim(coalesce(p_input->>'equipment','')),coalesce(trim(p_input->>'neighborhood'),(select p.neighborhood from public.ly_property_unit_profile p where p.unit_id=u.id and p.org_id=p_org order by p.created_at desc,p.id desc limit 1),''),p_actor);
 elsif p_operation='create_principal' then
  if exists(select 1 from public.ly_architecture ac where ac.org_id=p_org and not ac.multi_owner) then return null;end if;
  label:=trim(p_input->>'name');
  if label is null or length(label) not between 2 and 120 then return null;end if;
  insert into public.ly_property_principal(id,org_id,name,actor) values(eid,p_org,label,p_actor);
 elsif p_operation='record_commission_agreement' then
  if exists(select 1 from public.ly_architecture ac where ac.org_id=p_org and not ac.multi_owner) then return null;end if;
  vquote:=(p_input->>'principal_id')::uuid;vdate:=(p_input->>'month')::date;vkind:=p_input->>'basis';amt:=(p_input->>'value')::bigint;vnote:=trim(p_input->>'contract_reference');
  if p_input->>'confirmed' is distinct from 'true' or not exists(select 1 from public.ly_property_principal p where p.id=vquote and p.org_id=p_org) or vdate is null or extract(day from vdate)<>1 or vkind is null or vkind not in ('fixed','cash_rent') or amt is null or (vkind='fixed' and amt not between 0 and 1000000000) or (vkind='cash_rent' and amt not between 0 and 10000) or vnote is null or length(vnote) not between 5 and 160 then return null;end if;
  insert into public.ly_property_commission_agreement(id,org_id,principal_id,month,basis,value,contract_reference,actor) values(eid,p_org,vquote,vdate,vkind,amt,vnote,p_actor);
 elsif p_operation='assign_principal' then
  if exists(select 1 from public.ly_architecture ac where ac.org_id=p_org and not ac.multi_owner) then return null;end if;
  select * into u from public.ly_property_unit where id=(p_input->>'unit_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  vdate:=(p_input->>'effective_month')::date;
  if vdate is null or extract(day from vdate)<>1 or not exists(select 1 from public.ly_property_principal p where p.id=(p_input->>'principal_id')::uuid and p.org_id=p_org) then return null;end if;
  -- Do not rewrite previously attributed reporting periods. Initial attribution can cover historical periods.
  if exists(select 1 from public.ly_property_principal_assignment p where p.unit_id=u.id and (p.effective_month>=vdate or vdate<date_trunc('month',now() at time zone 'Africa/Douala')::date)) then return null;end if;
  insert into public.ly_property_principal_assignment(id,org_id,unit_id,principal_id,effective_month,actor) values(eid,p_org,u.id,(p_input->>'principal_id')::uuid,vdate,p_actor);
 elsif p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  if public.ly_bill_owner(p_actor,p_org) and public.ly_bill_setup_open(p_org) then
   insert into public.ly_bill_subscription(org_id,room_count) select p_org,count(*)::integer from public.ly_property_unit where org_id=p_org on conflict(org_id) do nothing;
  end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if public.ly_bill_owner(p_actor,p_org) then
   if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
  else
   -- A delegated inventory write changes the observed quantity, never subscription terms or payments.
   if not public.ly_arch_manager_access(p_actor,p_org,site,'property',true,null) then raise check_violation using message='inventory delegation refused';end if;
   update public.ly_bill_subscription set room_count=total::integer,quantity_revision=revision+1 where org_id=p_org and quantity_revision=revision and room_count=prior_count;
   if not found then raise check_violation using message='quantity projection failed';end if;
   insert into public.ly_bill_quantity_history(org_id,old_count,new_count,actor,revision) values(p_org,prior_count,total::integer,p_actor,revision+1);
  end if;
 elsif p_operation='save_tenant_contact' then
  select * into m from public.ly_auth_tenant_memberships where id=(p_input->>'membership_id')::uuid and landlord_org_id=p_org and state='active' and exists(select 1 from public.ly_auth_accounts where id=tenant_id and active);
  if not found then return null;end if;
  if jsonb_typeof(p_input->'phone') is distinct from 'string' or jsonb_typeof(p_input->'contact_name') is distinct from 'string' or jsonb_typeof(p_input->'contact_phone') is distinct from 'string' then return null;end if;
  phone_value:=trim(p_input->>'phone');contact_value:=trim(p_input->>'contact_name');contact_phone_value:=trim(p_input->>'contact_phone');
  if (phone_value<>'' and phone_value !~ '^[+]?[0-9]{7,15}$') or length(contact_value)>120 or (contact_phone_value<>'' and contact_phone_value !~ '^[+]?[0-9]{7,15}$') or (contact_value='')<>(contact_phone_value='') then return null;end if;
  if (p_input ? 'email' and (jsonb_typeof(p_input->'email') is distinct from 'string' or length(trim(p_input->>'email'))>254 or (trim(p_input->>'email')<>'' and trim(p_input->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'))) or (p_input ? 'civilite' and (jsonb_typeof(p_input->'civilite') is distinct from 'string' or p_input->>'civilite' not in ('','m','mme','mlle'))) then return null;end if;
  insert into public.ly_property_tenant_contact(membership_id,org_id,phone,email,civilite,contact_name,contact_phone,updated_by)
   values(m.id,p_org,phone_value,trim(coalesce(p_input->>'email','')),coalesce(p_input->>'civilite',''),contact_value,contact_phone_value,p_actor)
   on conflict(membership_id) do update set phone=excluded.phone,email=case when p_input ? 'email' then excluded.email else ly_property_tenant_contact.email end,civilite=case when p_input ? 'civilite' then excluded.civilite else ly_property_tenant_contact.civilite end,contact_name=excluded.contact_name,contact_phone=excluded.contact_phone,updated_by=excluded.updated_by,updated_at=now()
   where ly_property_tenant_contact.org_id=p_org;
  if not found then return null;end if;
 elsif p_operation='rename_unit' then
  select * into u from public.ly_property_unit where id=(p_input->>'unit_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 then return null;end if;
  if exists(select 1 from public.ly_property_unit pu where pu.org_id=p_org and pu.site_id=u.site_id and pu.label=trim(p_input->>'label') and pu.id<>u.id) then return jsonb_build_object('ok',false,'error','duplicate_unit_label');end if;
  update public.ly_property_unit set label=trim(p_input->>'label') where id=u.id and org_id=p_org;
 elsif p_operation='create_lease' then
  select * into u from public.ly_property_unit where id=(p_input->>'unit_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  select * into m from public.ly_auth_tenant_memberships where id=(p_input->>'membership_id')::uuid and landlord_org_id=p_org and site_id=u.site_id and state='active' and exists(select 1 from public.ly_auth_accounts where id=tenant_id and active);
  if not found then return null;end if;
  vdate:=(p_input->>'starts_on')::date;enddate:=(p_input->>'ends_on')::date;rent:=(p_input->>'monthly_rent')::bigint;
  if vdate is null or enddate is null or enddate<vdate or rent is null or rent not between 1 and 1000000000 then return null;end if;
  if exists(select 1 from public.ly_property_lease where org_id=p_org and (unit_id=u.id or membership_id=m.id) and starts_on<=enddate and ends_on>=vdate) then return jsonb_build_object('ok',false,'error','lease_overlap');end if;
  insert into public.ly_property_lease values(eid,p_org,u.id,m.id,vdate,enddate,rent);
 elsif p_operation='create_due' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or exists(select 1 from public.ly_property_lease_close where lease_id=l.id) then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or exists(select 1 from public.ly_property_lease_close where lease_id=l.id) then return null;end if;
  vdate:=(p_input->>'from')::date;enddate:=(p_input->>'through')::date;daynum:=(p_input->>'day')::integer;
  if vdate is null or enddate is null or vdate>enddate or vdate<l.starts_on or enddate>l.ends_on or enddate>vdate+interval '5 years' or daynum is null or daynum not between 1 and 31 then return null;end if;
  month_start:=date_trunc('month',vdate::timestamp)::date;
  while month_start<=enddate loop
   month_end:=(month_start+interval '1 month - 1 day')::date;
   candidate:=least(month_start+(daynum-1),month_end);
   if candidate between vdate and enddate and not exists(select 1 from public.ly_property_due z where z.lease_id=l.id and z.due_on between month_start and month_end) then
    insert into public.ly_property_due(id,org_id,lease_id,due_on,amount) values(gen_random_uuid(),p_org,l.id,candidate,l.monthly_rent);generated:=generated+1;
   end if;
   month_start:=(month_start+interval '1 month')::date;
  end loop;
 elsif p_operation='record_charge' then
  select * into u from public.ly_property_unit where id=(p_input->>'unit_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  vkind:=p_input->>'kind';vnote:=trim(p_input->>'description');vdate:=(p_input->>'occurred_on')::date;amt:=(p_input->>'amount')::bigint;ref:=trim(p_input->>'reference');vquote:=nullif(p_input->>'quote_id','')::uuid;
  if vkind is null or vkind not in ('quote','expense') or vnote is null or length(vnote) not between 3 and 160 or vdate is null or amt is null or amt not between 1 and 1000000000 or ref is null or length(ref) not between 3 and 120 or (vkind='expense' and vdate>(now() at time zone 'Africa/Douala')::date) then return null;end if;
  if vquote is not null and (vkind<>'expense' or not exists(select 1 from public.ly_property_charge c where c.id=vquote and c.org_id=p_org and c.unit_id=u.id and c.kind='quote' and c.occurred_on<=vdate)) then return null;end if;
  label:=trim(coalesce(p_input->>'category',''));if length(label)>80 or length(coalesce(p_input->>'provider_name',''))>120 then return null;end if;
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor,category,provider_name) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor,label,trim(coalesce(p_input->>'provider_name','')));
 elsif p_operation='record_deposit' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  vkind:=p_input->>'kind';vnote:=trim(p_input->>'justification');vdate:=(p_input->>'occurred_on')::date;amt:=(p_input->>'amount')::bigint;ref:=trim(p_input->>'reference');
  if vkind is null or vkind not in ('received','returned','retained') or vnote is null or length(vnote) not between 10 and 500 or vdate is null or vdate>(now() at time zone 'Africa/Douala')::date or amt is null or amt not between 1 and 1000000000 or ref is null or length(ref) not between 3 and 120 then return null;end if;
  select coalesce(sum(case when t.kind='received' then t.amount else -t.amount end),0) into total from public.ly_property_deposit t where t.org_id=p_org and t.lease_id=l.id;
  if exists(select 1 from public.ly_property_deposit t where t.org_id=p_org and t.lease_id=l.id and t.occurred_on>vdate) or (vkind<>'received' and amt>total) then return jsonb_build_object('ok',false,'error','deposit_balance_or_date');end if;
  insert into public.ly_property_deposit(id,org_id,lease_id,kind,amount,occurred_on,reference,justification,actor) values(eid,p_org,l.id,vkind,amt,vdate,ref,vnote,p_actor);
  if vkind='received' then
   insert into public.ly_property_deposit_receipt(id,org_id,tenant_id,snapshot)
   select eid,p_org,tm.tenant_id,jsonb_build_object('document_kind','deposit','number','LY-CAU-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',ta.display_name,'site',ss.name,'unit',uu.label,'due_on',vdate,'period',to_char(vdate,'YYYY-MM'),'arrears',0,'rent',0,'due_balance_before',0,'total_before',amt,'paid',amt,'remaining',0,'deposit_before',total,'deposit_after',total+amt,'channel','unspecified','reference',ref,'justification',vnote,'confirmed_by',actor.display_name,'confirmed_at',dp.created_at,'template_version',1)
   from public.ly_property_deposit dp join public.ly_auth_orgs o on o.id=dp.org_id join public.ly_property_unit uu on uu.id=l.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=l.membership_id join public.ly_auth_accounts ta on ta.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=p_actor where dp.id=eid;
  end if;
 elsif p_operation='import_arrears' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;amt:=(p_input->>'amount')::bigint;ref:=trim(p_input->>'evidence_note');
  if vdate is null or vdate>=l.starts_on or vdate>=(now() at time zone 'Africa/Douala')::date or amt is null or amt not between 1 and 1000000000 or ref is null or length(ref) not between 10 and 500 then return null;end if;
  if exists(select 1 from public.ly_property_due z where z.lease_id=l.id and date_trunc('month',z.due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due(id,org_id,lease_id,due_on,amount,kind,evidence_note) values(eid,p_org,l.id,vdate,amt,'opening_arrears',ref);
 elsif p_operation='confirm_payment' then
  -- The organization lock above serializes payment writes. The due remains read-only here.
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  if exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=p_input->>'channel' and b.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=p_org and p.channel=p_input->>'channel' and p.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=p_org and a2.channel=p_input->>'channel' and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=p_input->>'channel' and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  if ref like 'ADV-ALLOC-%' and not exists(select 1 from public.ly_property_advance_allocation aa join public.ly_property_advance a2 on a2.id=aa.advance_id where aa.payment_id=eid and aa.due_id=d.id and aa.amount=amt and a2.org_id=p_org and a2.lease_id=d.lease_id and a2.channel=p_input->>'channel') then return null;end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  if exists(select 1 from public.ly_property_advance_allocation aa where aa.payment_id=eid) then
   receipt:=receipt||jsonb_build_object('payment_source','advance_allocation','advance_reference',(select a2.reference from public.ly_property_advance_allocation aa join public.ly_property_advance a2 on a2.id=aa.advance_id where aa.payment_id=eid));
  end if;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,event_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$function$;
