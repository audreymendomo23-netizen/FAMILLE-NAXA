# LOYABLE — Convergence N4/N5/N6 des droits et quotas

Source qualifiée 97d431c3. Adaptations hébergées : préservation du premier site/logement legacy, séparation setup/FREE, premier site FREE seulement, invitations locataires avec core_active et verrou organisation avant lignes. Définitions antérieures exactes ci-dessous. Transaction garde empreintes, deux tables service-only, trois triggers et 20 fonctions. Recette FREE/N4 issue des tests existants ; identités fictives aléatoires, règlement interne simulé, aucun paiement externe ; sous-transaction obligatoirement annulée, vérification d'absence de traces de l'organisation et identité créées. Si assertion échoue, la migration entière doit échouer. Aucune activation client/API avant qualification. Retour arrière uniquement après contrôle des données et dépendances, jamais supprimer des registres utilisés.

## Définitions antérieures

```sql
CREATE OR REPLACE FUNCTION public.ly_arch_associate_enabled(p_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
 select public.ly_bill_active(p_org) and exists(select 1 from public.ly_architecture where org_id=p_org and premium_entitled and multi_associate)
$function$;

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

CREATE OR REPLACE FUNCTION public.ly_bill_setup_open(p_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
select exists(select 1 from public.ly_auth_orgs o where o.id=p_org and o.active)
and not exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and (s.valid_until is not null or s.administratively_suspended or s.paid_rooms<>0))
and not exists(select 1 from public.ly_bill_period p where p.org_id=p_org)
$function$;

CREATE OR REPLACE FUNCTION public.ly_n5_application(p_actor uuid, p_org uuid, p_device uuid, p_operation text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint; since date; until_date date;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed));
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'description',l.description,'city',l.city,'neighborhood',l.neighborhood,'property_type',l.property_type,'rent',l.rent,'unit_id',l.unit_id,'state',l.state,'revision',l.revision,'updated_at',l.updated_at,'withdrawal_reason',l.withdrawal_reason,'caution',l.caution,'advance_months',l.advance_months,'gps_lat',l.gps_lat,'gps_lon',l.gps_lon,'gps_mode',l.gps_mode,'gps_accuracy',l.gps_accuracy,'gps_confirmed_at',l.gps_confirmed_at,'public_phone',l.public_phone,'public_whatsapp',l.public_whatsapp,'available',public.ly_n5_unit_available(l.unit_id,p_org),'visibility',case when public.ly_n5_listing_visible(l.id) then 'visible' else 'hidden' end) order by l.created_at desc,l.id),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and (l.actor=p_actor or role='support' and exists(select 1 from public.ly_auth_operators o where o.account_id=p_actor and o.active));return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) then return null;end if;
 if p_operation='n5_listing_stats' and role='owner' then
  rid:=(p->>'record_id')::uuid;since:=coalesce((p->>'from')::date,(now() at time zone 'Africa/Douala')::date-29);until_date:=coalesce((p->>'to')::date,(now() at time zone 'Africa/Douala')::date);
  if since>until_date or until_date-since>366 or not exists(select 1 from public.ly_n5_listing where id=rid and org_id=p_org and partner) then return null;end if;
  with days as (select since+i as day from generate_series(0,until_date-since)i),counts as (select (v.viewed_at at time zone 'Africa/Douala')::date as day,count(*) as views from public.ly_n5_listing_view v where v.listing_id=rid and v.viewed_at>=since::timestamp at time zone 'Africa/Douala' and v.viewed_at<(until_date+1)::timestamp at time zone 'Africa/Douala' group by 1)
  select jsonb_build_object('from',since,'to',until_date,'views',coalesce(sum(c.views),0),'daily',jsonb_agg(jsonb_build_object('day',d.day,'views',coalesce(c.views,0)) order by d.day),'metric','detail_views_not_unique_visitors') into result from days d left join counts c on c.day=d.day;
  return result;
 end if;
 if p_operation='n5_assisted_listing_settlements' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'external_landlord_ref',z.external_landlord_ref,'payment_reference',z.payment_reference,'amount',z.amount,'approved_publications',z.approved_publications,'declared_on',z.declared_on,'channel',z.channel) order by z.created_at desc),'[]'::jsonb) into rows from public.ly_n5_assisted_settlement z where z.org_id=p_org;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select pr.id,pr.name,pr.category,pr.city,pr.neighborhood,pr.specialty,case when pr.available then 'declared_available' else 'unknown' end as availability,dist.km as distance_km from public.ly_n5_provider pr left join public.ly_n5_locality loc on loc.city=pr.city and loc.neighborhood=pr.neighborhood cross join lateral (select public.ly_n5_approx_distance(p,loc.latitude,loc.longitude) as km) dist where pr.active and pr.available and (nullif(p->>'category','') is null or pr.category=p->>'category') and (nullif(p->>'city','') is null or lower(pr.city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(pr.neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(pr.specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null and (nullif(p->>'radius_km','') is null or dist.km<=case when p->>'radius_km' ~ '^[0-9]{1,3}$' then (p->>'radius_km')::numeric else -1 end) order by dist.km nulls last,pr.name,pr.id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'category',m.category,'perceived_urgency',m.perceived_urgency,'observed_at',m.observed_at,'access_availability',m.access_availability,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') or p_operation in ('n5_assisted_listing_declare_payment','n5_assisted_listing_activate') and (role<>'support' or not exists(select 1 from public.ly_auth_operators where account_id=p_actor and active)) then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation='n5_listing_configure' and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if coalesce(p->>'expected_revision','') !~ '^[0-9]{1,9}$' or (p->>'expected_revision')::integer<>r.revision or p->'location_confirmed' is distinct from 'true'::jsonb or p->>'gps_mode' is null or p->>'gps_mode' not in ('exact','approx') or p->>'gps_lat' is null or p->>'gps_lon' is null or p->>'caution' is null or p->>'advance_months' is null then return null;end if;
 if nullif(p->>'phone','') is not null and p->'phone_consent' is distinct from 'true'::jsonb or nullif(p->>'whatsapp','') is not null and p->'whatsapp_consent' is distinct from 'true'::jsonb then return null;end if;
 update public.ly_n5_listing set caution=(p->>'caution')::bigint,advance_months=(p->>'advance_months')::integer,gps_lat=(p->>'gps_lat')::numeric,gps_lon=(p->>'gps_lon')::numeric,gps_mode=p->>'gps_mode',gps_accuracy=(p->>'gps_accuracy')::numeric,gps_confirmed_at=now(),public_phone=nullif(p->>'phone',''),public_whatsapp=nullif(p->>'whatsapp',''),revision=revision+1,updated_at=clock_timestamp() where id=rid;
 nxt:=r.state;
 elsif p_operation='n5_listing_edit' and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if coalesce(p->>'expected_revision','') !~ '^[0-9]{1,9}$' or (p->>'expected_revision')::integer<>r.revision or not (p ?| array['title','description','city','neighborhood','property_type','rent']) or p ?| array['unit_id','org_id','actor','partner','state','expires_at','duration_days','external_landlord_ref'] then return null;end if;
 update public.ly_n5_listing set title=case when p ? 'title' then trim(p->>'title') else title end,description=case when p ? 'description' then trim(p->>'description') else description end,city=case when p ? 'city' then trim(p->>'city') else city end,neighborhood=case when p ? 'neighborhood' then trim(p->>'neighborhood') else neighborhood end,property_type=case when p ? 'property_type' then trim(p->>'property_type') else property_type end,rent=case when p ? 'rent' then (p->>'rent')::bigint else rent end,revision=revision+1,updated_at=clock_timestamp() where id=rid;
 nxt:=r.state;
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and (not public.ly_n5_unit_available(r.unit_id,p_org) or (r.expires_at is not null and r.expires_at<=now()) or exists(select 1 from public.ly_n5_listing l where l.org_id=p_org and l.unit_id=r.unit_id and l.partner and l.state='published' and l.id<>rid)) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt,withdrawal_reason=case when nxt='withdrawn' then 'voluntary' end,revision=revision+1,updated_at=clock_timestamp() where id=rid and state<>nxt;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation='n5_assisted_listing_declare_payment' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 if (p->>'declared_on')::date>(now() at time zone 'Africa/Douala')::date then return null;end if;
 insert into public.ly_n5_assisted_settlement(id,org_id,external_landlord_ref,payment_reference,amount,approved_publications,declared_on,channel,declared_by,validation_note) values(eid,p_org,trim(p->>'external_landlord_ref'),trim(p->>'payment_reference'),(p->>'amount')::bigint,(p->>'approved_publications')::integer,(p->>'declared_on')::date,p->>'channel',p_actor,trim(p->>'note'));nxt:='external_payment_declared';
 elsif p_operation='n5_assisted_listing_activate' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and not partner for update;
 if not found or not (r.state='under_review' or r.state='published' and r.expires_at<=now()) or r.rent is null then return null;end if;
 if r.external_landlord_ref is not null and r.external_landlord_ref is distinct from trim(p->>'external_landlord_ref') then return null;end if;
 if not exists(select 1 from public.ly_n5_assisted_settlement z where z.id=(p->>'settlement_id')::uuid and z.org_id=p_org and z.external_landlord_ref=trim(p->>'external_landlord_ref') and z.approved_publications>(select count(*) from public.ly_n5_assisted_activation a where a.settlement_id=z.id)) then return null;end if;
 -- Explicit human attestation is required. This does not implement the undecided six-listing counting or renewal tariff.
 if p->'manual_tariff_review' is distinct from 'true'::jsonb then return null;end if;
 insert into public.ly_n5_assisted_activation(id,listing_id,settlement_id,actor,started_at,expires_at,note) values(eid,rid,(p->>'settlement_id')::uuid,p_actor,now(),now()+interval '2 months',trim(p->>'note'));
 update public.ly_n5_listing set state='published',external_landlord_ref=trim(p->>'external_landlord_ref'),expires_at=now()+interval '2 months' where id=rid;nxt:='published';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and not partner and (actor=p_actor or role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active)) for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused','completed')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.version is null and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 if p_operation in ('n5_listing_create','n5_listing_edit','n5_listing_configure','n5_listing_publish','n5_listing_withdraw') then result:=result||jsonb_build_object('revision',(select revision from public.ly_n5_listing where id=coalesce(rid,eid)));end if;
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $function$;

CREATE OR REPLACE FUNCTION public.ly_n5_listing_visible(p_listing uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
 select exists(select 1 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active where l.id=p_listing and l.state='published' and (l.expires_at is null or l.expires_at>now()) and ((l.partner and public.ly_bill_active(l.org_id) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now())))
$function$;

CREATE OR REPLACE FUNCTION public.ly_n5_tenant_workspace(p_actor uuid, p_org uuid, p_device uuid, p_operation text, p_input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare l record; existing public.ly_n5_maintenance_request%rowtype; eid uuid; ttl text; descr text; next_state text; cat text; urgency text; observed timestamptz; availability text; similar boolean;
begin
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants t on t.account_id=a.id and t.personal_org_id=a.org_id join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed))) then return null; end if;
 if p_operation='dossiers' then
  return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('lease_id',x.id,'membership_id',m.id,'unit',u.label,'landlord',o.name,'site',s.name,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'subscription_active',public.ly_bill_active(x.org_id),'closed',exists(select 1 from public.ly_property_lease_close c where c.lease_id=x.id)) order by x.id) from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where m.tenant_id=p_actor and m.state='active'),'[]'::jsonb));
 end if;
 if p_operation not in ('maintenance_create','maintenance_list','maintenance_similar') or jsonb_typeof(p_input) is distinct from 'object' then return null; end if;
 if coalesce(p_input->>'lease_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 select x.id,x.org_id,x.ends_on,x.starts_on into l from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where x.id=(p_input->>'lease_id')::uuid and m.tenant_id=p_actor and m.state='active';
 if not found then return null; end if;
 if p_operation='maintenance_similar' then
  return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'state',r.state) order by r.created_at desc) from public.ly_n5_maintenance_request r where r.lease_id=l.id and r.tenant_id=p_actor and r.state<>'closed' and (lower(r.title)=lower(trim(p_input->>'title')) or (nullif(trim(p_input->>'category'),'') is not null and lower(r.category)=lower(trim(p_input->>'category'))))),'[]'::jsonb));
 end if;
 if p_operation='maintenance_list' then return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'state',r.state,'created_at',r.created_at,'category',r.category,'perceived_urgency',r.perceived_urgency,'observed_at',r.observed_at,'access_availability',r.access_availability) order by r.created_at,r.id) from public.ly_n5_maintenance_request r where r.lease_id=l.id and r.org_id=l.org_id and r.tenant_id=p_actor),'[]'::jsonb)); end if;
 if l.starts_on>(now() at time zone 'Africa/Douala')::date or l.ends_on<(now() at time zone 'Africa/Douala')::date or exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id) then return null; end if;
 if coalesce(p_input->>'event_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 eid:=(p_input->>'event_id')::uuid; ttl:=trim(p_input->>'title'); descr:=trim(p_input->>'description');
 if ttl is null or descr is null or length(ttl) not between 1 and 120 or length(descr) not between 10 and 2000 then return null; end if;
 cat:=nullif(trim(p_input->>'category'),'');urgency:=nullif(p_input->>'perceived_urgency','');observed:=nullif(p_input->>'observed_at','')::timestamptz;availability:=nullif(trim(p_input->>'access_availability'),'');
 if length(cat)>120 or urgency not in ('low','normal','urgent','critical') or observed>now() or length(availability)>500 then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5:'||eid::text,0));
 select * into existing from public.ly_n5_maintenance_request where id=eid;
 if found then
  if existing.tenant_id<>p_actor or existing.lease_id<>l.id or existing.title<>ttl or existing.description<>descr or existing.category is distinct from cat or existing.perceived_urgency is distinct from urgency or existing.observed_at is distinct from observed or existing.access_availability is distinct from availability then return null; end if;
  return jsonb_build_object('ok',true,'id',existing.id,'state',existing.state);
 end if;
 next_state:=case when public.ly_bill_active(l.org_id) then 'received' else 'awaiting_landlord_reactivation' end;
 insert into public.ly_n5_maintenance_request(id,org_id,lease_id,tenant_id,title,description,state,category,perceived_urgency,observed_at,access_availability) values(eid,l.org_id,l.id,p_actor,ttl,descr,next_state,cat,urgency,observed,availability);
 return jsonb_build_object('ok',true,'id',eid,'state',next_state);
exception when data_exception or check_violation then return null;
end $function$;

CREATE OR REPLACE FUNCTION public.ly_n6_attachment_access(p_actor uuid, p_org uuid, p_kind text, p_object uuid, p_write boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.ly_auth_accounts; q record;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and org_id=p_org and active;if not found then return false;end if;
 if p_kind='listing_photo' then
 return exists(select 1 from public.ly_n5_listing l where l.id=p_object and l.org_id=p_org and ((l.partner and a.role_code='owner' and public.ly_bill_active(p_org)) or (not l.partner and (a.role_code='publisher' and l.actor=p_actor or public.ly_n6_operator(p_actor)))));
 elsif p_kind='maintenance_proof' then
 select m.tenant_id,m.assignee_id,m.org_id,m.state,l.membership_id,u.site_id into q from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=p_object;if not found then return false;end if;
 return (not p_write or q.state<>'closed') and ((a.role_code='tenant' and q.tenant_id=p_actor and exists(select 1 from public.ly_auth_tenant_memberships t where t.id=q.membership_id and t.tenant_id=p_actor and t.state='active')) or (q.org_id=p_org and public.ly_bill_active(p_org) and (a.role_code='owner' or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,q.site_id,'supervision',p_write) or a.role_code='concierge' and q.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes s where s.account_id=p_actor and s.org_id=p_org and s.site_id=q.site_id))));
 elsif p_kind='message_attachment' then
 return exists(select 1 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=p_object and c.active and mi.state='accepted' and mi.org_id=p_org and public.ly_bill_active(p_org) and (a.role_code='owner' or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',p_write)));
 elsif p_kind='support_attachment' then
 return exists(select 1 from public.ly_n6_ticket t where t.id=p_object and (not p_write or t.state<>'closed') and (t.requester=p_actor or t.assigned_to=p_actor and public.ly_n6_operator(p_actor)));
 end if;return false;
end $function$;

CREATE OR REPLACE FUNCTION public.ly_n6_maintenance_followup(p_actor uuid, p_org uuid, p_device uuid, p_op text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare q record; role text; req uuid; eid uuid; k text; note text; start_time timestamptz; end_time timestamptz; old public.ly_n6_maintenance_followup; latest public.ly_n6_maintenance_followup; rows jsonb; offst integer; today date:=(now() at time zone 'Africa/Douala')::date;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select role_code into role from public.ly_auth_accounts where id=p_actor;
 req:=(p->>'request_id')::uuid;
 select m.id,m.org_id,m.tenant_id,m.state,m.assignee_id,l.membership_id,l.starts_on,l.ends_on,u.site_id into q
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id
 join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 join public.ly_auth_orgs o on o.id=m.org_id and o.active where m.id=req for update of m;
 if not found then return null;end if;
 if role='tenant' then
  if q.tenant_id<>p_actor or not exists(select 1 from public.ly_auth_personal_tenants t where t.account_id=p_actor and t.personal_org_id=p_org)
  or not exists(select 1 from public.ly_auth_tenant_memberships m where m.id=q.membership_id and m.tenant_id=p_actor and m.landlord_org_id=q.org_id and m.site_id=q.site_id and m.state='active') then return null;end if;
 elsif role in ('owner','manager','concierge') then
  if q.org_id<>p_org or not public.ly_bill_active(p_org) or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,q.site_id,'supervision',p_op<>'n6_maintenance_history')
   or role='concierge' and (q.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=q.site_id)) then return null;end if;
 else return null;end if;
 if p_op='n6_maintenance_history' then
  offst:=coalesce((p->>'offset')::integer,0);if offst not between 0 and 10000 then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into rows from
   (select id,kind,body,starts_at,ends_at,created_at,case when role<>'tenant' then input->>'attachment_id' end as attachment_id from public.ly_n6_maintenance_followup f where f.request_id=req and (role<>'tenant' or f.kind not in ('internal_note','work_step','proof_before','proof_during','proof_after')) order by created_at desc,id limit 100 offset offst) x;
  return jsonb_build_object('rows',rows,'state',q.state);
 end if;
 if p_op<>'n6_maintenance_followup_add' or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 k:=p->>'kind';eid:=(p->>'event_id')::uuid;note:=trim(p->>'body');
 if eid is null or k is null or note is null or length(note) not between 3 and 2000 then return null;end if;
 if role='tenant' then
  if k<>'clarification_reply' or today not between q.starts_on and q.ends_on or exists(select 1 from public.ly_property_lease_close c join public.ly_n5_maintenance_request m on m.lease_id=c.lease_id where m.id=req) then return null;end if;
 elsif role='concierge' and k not in ('clarification_request','internal_note','work_step','proof_before','proof_during','proof_after') then return null;
 elsif role='manager' and k='tenant_report' then return null;end if;
 if role<>'tenant' and k not in ('clarification_request','internal_note','visit','visit_cancel','tenant_report','work_step','proof_before','proof_during','proof_after') then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-maintenance-followup:'||eid::text,0));
 select * into old from public.ly_n6_maintenance_followup where id=eid;
 if found then
  if old.actor<>p_actor or old.request_id<>req or old.input<>p then return null;end if;
  return jsonb_build_object('id',eid,'kind',old.kind);
 end if;
 if k='tenant_report' then
  if role<>'owner' or q.state<>'closed' then return null;end if;
 elsif q.state='closed' then return null;
 elsif k='clarification_request' then
  if q.state<>'clarification_requested' then return null;end if;
 elsif k='clarification_reply' then
  if q.state<>'clarification_requested' then return null;end if;
 elsif k='work_step' then
  if q.state not in ('in_progress','rework_requested') then return null;end if;
 elsif k in ('proof_before','proof_during','proof_after') then
  if (k='proof_before' and q.state not in ('qualified','assigned','rework_requested')) or (k='proof_during' and q.state<>'in_progress') or (k='proof_after' and q.state not in ('in_progress','work_completed')) then return null;end if;
  if not exists(select 1 from public.ly_n6_media m where m.id=(p->>'attachment_id')::uuid and m.object_id=req and m.org_id=q.org_id and m.kind='maintenance_proof' and not m.withdrawn) then return null;end if;
 elsif k in ('visit','visit_cancel') then
  if q.state not in ('qualified','assigned','in_progress','rework_requested') then return null;end if;
  select * into latest from public.ly_n6_maintenance_followup where request_id=req and kind in ('visit','visit_cancel') order by created_at desc,id limit 1;
  if k='visit_cancel' then
   if not found or latest.kind<>'visit' then return null;end if;
  else
   start_time:=(p->>'starts_at')::timestamptz;end_time:=(p->>'ends_at')::timestamptz;
   if start_time is null or end_time is null or start_time<now() or end_time<=start_time then return null;end if;
   if found and latest.kind='visit' and latest.ends_at>now() then return null;end if;
  end if;
 end if;
 insert into public.ly_n6_maintenance_followup(id,request_id,actor,kind,body,starts_at,ends_at,input) values(eid,req,p_actor,k,note,start_time,end_time,p);
 if k in ('clarification_request','visit','visit_cancel','tenant_report') then
  perform public.ly_n6_emit(eid,q.org_id,'maintenance.updated',req,q.site_id,q.assignee_id,q.membership_id,'supervision',array['tenant']);
 elsif k='clarification_reply' then
  perform public.ly_n6_emit(eid,q.org_id,'maintenance.updated',req,q.site_id,q.assignee_id,q.membership_id,'supervision',array['owner','manager','assigned']);
 end if;
 return jsonb_build_object('id',eid,'kind',k);
exception when data_exception or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $function$;

CREATE OR REPLACE FUNCTION public.ly_n6_market_owner(p_actor uuid, p_org uuid, p_device uuid, p_op text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare v public.ly_n6_market_proposal; l public.ly_n5_listing; r jsonb; decision text;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') then return null;end if;
 if p_op='n6_market_proposals' then
  update public.ly_n6_market_proposal x set state=case when x.expires_at<=now() then 'expired' else 'unavailable' end where x.org_id=p_org and x.state='pending' and (x.expires_at<=now() or exists(select 1 from public.ly_n5_listing listing_row where listing_row.id=x.listing_id and (listing_row.state='withdrawn' or not public.ly_n5_unit_available(listing_row.unit_id,listing_row.org_id))));
  select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb)) into r from (select id,listing_id,listing_title,city,neighborhood,initial_rent,caution,initial_advance,full_name,age,profession,occupants,rent,advance_months,whatsapp,expires_at,state from public.ly_n6_market_proposal where org_id=p_org order by created_at desc,id limit 100)z;return r;
 end if;
 if p_op<>'n6_market_decide' or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 decision:=p->>'decision';if decision is null or decision not in ('interested','declined') then return null;end if;
 select * into v from public.ly_n6_market_proposal where id=(p->>'id')::uuid and org_id=p_org;if not found then return null;end if;
 select * into l from public.ly_n5_listing where id=v.listing_id and org_id=p_org for update;if not found then return null;end if;
 select * into v from public.ly_n6_market_proposal where id=v.id and org_id=p_org for update;if not found then return null;end if;
 if v.state=decision and v.decision_actor=p_actor then return jsonb_build_object('id',v.id,'state',v.state);end if;
 if v.state<>'pending' or v.expires_at<=now() or not public.ly_n5_listing_visible(l.id) then return null;end if;
 update public.ly_n6_market_proposal set state=decision,decision_at=now(),decision_actor=p_actor where id=v.id;
 return jsonb_build_object('id',v.id,'state',decision);
exception when data_exception or check_violation then return null;
end $function$;

CREATE OR REPLACE FUNCTION public.ly_property_bulk(p_actor uuid, p_org uuid, p_device uuid, p_operation text, p_input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare is_owner boolean;is_tenant boolean;eid uuid;old public.ly_property_bulk_event%rowtype;l public.ly_property_lease%rowtype;d public.ly_property_due%rowtype;ct public.ly_property_contract%rowtype;decl public.ly_property_declaration%rowtype;rem public.ly_property_reminder%rowtype;ex public.ly_property_charge%rowtype;rb public.ly_property_rebill%rowtype;av public.ly_property_advance%rowtype;target_org uuid;amt bigint;bal bigint;total bigint:=0;ch text;ref text;note text;choice text;lev integer;part jsonb;alloc jsonb:='[]';pid uuid;ids uuid[]:='{}';res jsonb;result jsonb;month text;site uuid;notice_date date;end_date date;
begin
 if jsonb_typeof(p_input) is distinct from 'object' or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) then return null;end if;
 is_owner:=(public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input)) and public.ly_bill_active(p_org);
 is_tenant:=exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants pt on pt.account_id=a.id and pt.personal_org_id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)));
 if not is_owner and not is_tenant then return null;end if;
 if p_operation='bulk_list' then
  return jsonb_build_object('ok',true,'data',jsonb_build_object(
  'leases',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'unit',u.label,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'closed_at',(select cl.closed_at from public.ly_property_lease_close cl where cl.lease_id=x.id),'renewed_to',(select rn.next_id from public.ly_property_lease_renewal rn where rn.previous_id=x.id)) order by x.starts_on,x.id) from public.ly_property_lease x join public.ly_property_unit u on u.id=x.unit_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'lease_requests',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lease_id',q.lease_id,'kind',q.kind,'proposed_on',q.proposed_on,'note',q.note,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'created_at',q.created_at) order by q.created_at,q.id) from public.ly_property_lease_request q left join public.ly_property_lease_request_decision v on v.request_id=q.id join public.ly_property_lease x on x.id=q.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id))),'[]'::jsonb),
  'mail_notifications',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',j.id,'kind',j.kind,'stage',j.stage,'source',j.source,'due_on',md.due_on,'tenant',a.display_name,'created_at',j.created_at,'sent_at',s.accepted_at,'has_email',coalesce(c.email,'')<>'') order by j.created_at desc,j.id) from (select * from public.ly_property_mail_job where org_id=p_org order by created_at desc limit 100)j join public.ly_property_due md on md.id=j.due_id and md.org_id=j.org_id join public.ly_auth_tenant_memberships m on m.id=j.membership_id and m.landlord_org_id=j.org_id join public.ly_auth_accounts a on a.id=m.tenant_id left join public.ly_property_tenant_contact c on c.membership_id=m.id and c.org_id=j.org_id left join public.ly_property_mail_sent s on s.job_id=j.id where s.job_id is not null or (public.ly_property_mail_relation_active(j.due_id,j.membership_id,j.org_id) and not exists(select 1 from public.ly_property_mail_cancelled c2 where c2.job_id=j.id))),'[]'::jsonb) else '[]'::jsonb end,
  'journal_shares',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'month',s.month,'expires_at',s.expires_at,'revoked',exists(select 1 from public.ly_property_journal_share_revocation r where r.share_id=s.id)) order by s.created_at desc) from (select * from public.ly_property_journal_share where org_id=p_org order by created_at desc limit 50)s),'[]'::jsonb) else '[]'::jsonb end,
  'external_reminder_attestations',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'reminder_id',e.reminder_id,'status',e.status,'reference',e.reference,'created_at',e.created_at) order by e.created_at,e.id) from public.ly_property_reminder_external_attestation e where e.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'renewal_reminders',case when is_owner then coalesce((select jsonb_agg(to_jsonb(r) order by r.remind_on,r.id) from (select distinct on (p.lease_id) p.id,p.lease_id,p.remind_on from public.ly_property_renewal_reminder p join public.ly_property_lease l2 on l2.id=p.lease_id where p.org_id=p_org and not exists(select 1 from public.ly_property_lease_close c where c.lease_id=p.lease_id) and not exists(select 1 from public.ly_property_lease_renewal n where n.previous_id=p.lease_id) order by p.lease_id,p.created_at desc,p.id desc)r),'[]'::jsonb) else '[]'::jsonb end,
  'lease_notices',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'lease_id',n.lease_id,'notice_on',n.notice_on,'proposed_end',n.proposed_end,'note',n.note) order by n.notice_on,n.id) from public.ly_property_lease_notice n join public.ly_property_lease x on x.id=n.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and n.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(n.org_id))),'[]'::jsonb),
  'dues',coalesce((select jsonb_agg(jsonb_build_object('id',z.id,'lease_id',z.lease_id,'due_on',z.due_on,'balance',z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0)) order by z.due_on,z.id) from public.ly_property_due z join public.ly_property_lease x on x.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and z.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(z.org_id))),'[]'::jsonb),
  'contracts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'lease_id',c.lease_id,'mime',c.mime,'byte_count',c.byte_count,'created_at',c.created_at,'revoked',v.contract_id is not null) order by c.created_at,c.id) from public.ly_property_contract c join public.ly_property_lease x on x.id=c.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id left join public.ly_property_contract_revocation v on v.contract_id=c.id where (is_owner and c.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and v.contract_id is null)),'[]'::jsonb),
  'declarations',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'due_id',q.due_id,'amount',q.amount,'channel',q.channel,'reference',q.reference,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'proof_id',case when is_owner or exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=q.due_id and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id)) then pf.id else null end) order by q.created_at,q.id) from public.ly_property_declaration q left join public.ly_property_declaration_decision v on v.declaration_id=q.id left join public.ly_property_declaration_proof pf on pf.declaration_id=q.id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor)),'[]'::jsonb),
  'expense_proofs',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'expense_id',p.expense_id,'mime',p.mime,'byte_count',p.byte_count,'created_at',p.created_at) order by p.created_at,p.id) from public.ly_property_expense_proof p where p.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'expenses',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'reference',x.reference,'amount',x.amount,'description',x.description) order by x.occurred_on,x.id) from public.ly_property_charge x where x.org_id=p_org and x.kind='expense'),'[]'::jsonb) else '[]'::jsonb end,
  'reminders',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'due_id',x.due_id,'level',x.level,'balance',x.balance,'tone',x.tone,'message_locale',x.message_locale,'state',coalesce(v.decision,'draft'),'published_at',pub.published_at,'read_at',rd.read_at,'due_on',z.due_on,'unit',u.label) order by x.created_at,x.id) from public.ly_property_reminder x join public.ly_property_due z on z.id=x.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_property_unit u on u.id=l2.unit_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id left join public.ly_property_reminder_decision v on v.reminder_id=x.id left join public.ly_property_reminder_delivery pub on pub.reminder_id=x.id left join public.ly_property_reminder_read rd on rd.reminder_id=x.id where (is_owner and x.org_id=p_org) or (is_tenant and pub.reminder_id is not null and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'rebills',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'expense_id',x.expense_id,'lease_id',x.lease_id,'amount',x.amount,'note',x.note,'balance',x.amount-coalesce((select sum(p.amount) from public.ly_property_rebill_payment p where p.rebill_id=x.id),0)) order by x.created_at,x.id) from public.ly_property_rebill x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'rebill_payments',case when is_owner then coalesce((select jsonb_agg(to_jsonb(p) order by p.confirmed_at,p.id) from public.ly_property_rebill_payment p where p.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'advances',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'channel',x.channel,'refunded',coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0),'balance',x.amount-coalesce((select sum(aa.amount) from public.ly_property_advance_allocation aa where aa.advance_id=x.id),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0)) order by x.confirmed_at,x.id) from public.ly_property_advance x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'batches',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'allocations',x.allocations) order by x.created_at,x.id) from public.ly_property_batch x where x.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end));
 end if;
 if p_operation='prepare_reminder_share' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0),z.due_on,tc.phone,a.display_name into bal,notice_date,ref,note
  from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id and l2.org_id=z.org_id
  join public.ly_auth_tenant_memberships m on m.id=l2.membership_id and m.landlord_org_id=z.org_id
  join public.ly_auth_accounts a on a.id=m.tenant_id and a.active
  left join public.ly_property_tenant_contact tc on tc.membership_id=m.id and tc.org_id=z.org_id
  where z.id=rem.due_id and z.org_id=p_org and public.ly_property_mail_relation_active(z.id,m.id,z.org_id);
  if bal is null or bal<=0 or bal<>rem.balance then return null;end if;
  -- A bare local Cameroonian number is normalized; other countries require an explicit international prefix.
  -- Never substitute the emergency/contact-person phone for the actual tenant.
  ref:=case when ref ~ '^\+[1-9][0-9]{6,14}$' then substring(ref from 2)
            when ref ~ '^00[1-9][0-9]{6,13}$' then substring(ref from 3)
            when ref ~ '^237[26][0-9]{8}$' then ref
            when ref ~ '^[26][0-9]{8}$' then '237'||ref
            else null end;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('id',rem.id,'balance',bal,'due_on',notice_date,'tone',rem.tone,'level',rem.level,'message_locale',rem.message_locale,'recipient_name',note,'whatsapp_phone',ref));
 end if;
 if p_operation='accounting_journal' and is_owner then
  month:=p_input->>'month';site:=nullif(p_input->>'site_id','')::uuid;
  if month is null or month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or (site is not null and not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org)) then return null;end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('month',month,'rows',coalesce((select jsonb_agg(to_jsonb(j)||jsonb_build_object('mapping_version',1,'debit_account',case j.category when 'rent_collection' then 'CASH' when 'expense' then 'PROPERTY_EXPENSE' when 'deposit_received' then 'CASH' when 'deposit_returned' then 'DEPOSIT_LIABILITY' when 'deposit_retained' then 'DEPOSIT_LIABILITY' when 'rebill_collection' then 'CASH' when 'advance_received' then 'CASH' when 'advance_allocated' then 'ADVANCE_LIABILITY' when 'advance_refunded' then 'ADVANCE_LIABILITY' end,'credit_account',case j.category when 'rent_collection' then 'RENT_COLLECTION' when 'expense' then 'CASH' when 'deposit_received' then 'DEPOSIT_LIABILITY' when 'deposit_returned' then 'CASH' when 'deposit_retained' then 'DEPOSIT_RETAINED_CLEARING' when 'rebill_collection' then 'CHARGE_RECOVERY' when 'advance_received' then 'ADVANCE_LIABILITY' when 'advance_allocated' then 'RENT_COLLECTION' when 'advance_refunded' then 'CASH' end,'entry_amount',j.entry_base) order by j.journal_date,j.source_id) from (
   select p.id source_id,u.site_id,(p.confirmed_at at time zone 'Africa/Douala')::date as journal_date,case when aa.payment_id is null then 'rent_collection' else 'advance_allocated' end category,p.reference,case when aa.payment_id is null then p.amount else 0 end cash_delta,0::bigint deposit_delta,p.amount entry_base from public.ly_property_payment p left join public.ly_property_advance_allocation aa on aa.payment_id=p.id join public.ly_property_due z on z.id=p.due_id join public.ly_property_lease x on x.id=z.lease_id join public.ly_property_unit u on u.id=x.unit_id where p.org_id=p_org
   union all select x.id,u.site_id,x.occurred_on,'expense',x.reference,-x.amount,0::bigint,x.amount from public.ly_property_charge x join public.ly_property_unit u on u.id=x.unit_id where x.org_id=p_org and x.kind='expense'
   union all select x.id,u.site_id,x.occurred_on,'deposit_'||x.kind,x.reference,case x.kind when 'received' then x.amount when 'returned' then -x.amount else 0 end,case when x.kind='received' then x.amount else -x.amount end,x.amount from public.ly_property_deposit x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where x.org_id=p_org
   union all select p.id,u.site_id,(p.confirmed_at at time zone 'Africa/Douala')::date,'rebill_collection',p.reference,p.amount,0::bigint,p.amount from public.ly_property_rebill_payment p join public.ly_property_rebill x on x.id=p.rebill_id join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where p.org_id=p_org
   union all select x.id,u.site_id,(x.confirmed_at at time zone 'Africa/Douala')::date,'advance_received',x.reference,x.amount,0::bigint,x.amount from public.ly_property_advance x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where x.org_id=p_org
   union all select r.id,u.site_id,(r.confirmed_at at time zone 'Africa/Douala')::date,'advance_refunded',r.reference,-r.amount,0::bigint,r.amount from public.ly_property_advance_refund r join public.ly_property_advance x on x.id=r.advance_id join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where r.org_id=p_org
  )j where to_char(j.journal_date,'YYYY-MM')=month and (site is null or j.site_id=site)),'[]'::jsonb)));
 end if;
 if p_operation in ('unit_photo_prepare','unit_photo_get') then
  if not is_owner or not exists(select 1 from public.ly_property_unit u where u.id=(p_input->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
  pid:=(p_input->>'photo_id')::uuid;if pid is null then return null;end if;
  if p_operation='unit_photo_prepare' then
   if exists(select 1 from public.ly_property_unit_photo p where p.id=pid and (p.org_id<>p_org or p.unit_id<>(p_input->>'unit_id')::uuid or p.uploaded_by<>p_actor)) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('id',pid,'unit_id',(p_input->>'unit_id')::uuid,'org_id',p_org,'uploaded_by',p_actor));
  end if;
  select to_jsonb(p) into res from public.ly_property_unit_photo p where p.id=pid and p.unit_id=(p_input->>'unit_id')::uuid and p.org_id=p_org;
  if res is null then return null;end if;return jsonb_build_object('ok',true,'data',res);
 end if;
 if p_operation in ('expense_proof_prepare','expense_proof_get') then
  if not is_owner then return null;end if;
  select * into ex from public.ly_property_charge where id=(p_input->>'expense_id')::uuid and org_id=p_org and kind='expense';
  if not found then return null;end if;
  pid:=(p_input->>'proof_id')::uuid;
  if pid is null then return null;end if;
  if p_operation='expense_proof_prepare' then
   if exists(select 1 from public.ly_property_expense_proof p where p.id=pid and (p.org_id<>p_org or p.expense_id<>ex.id or p.uploaded_by<>p_actor)) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('id',pid,'expense_id',ex.id,'org_id',p_org,'uploaded_by',p_actor));
  end if;
  select to_jsonb(p) into res from public.ly_property_expense_proof p where p.id=pid and p.expense_id=ex.id and p.org_id=p_org;
  if res is null then return null;end if;return jsonb_build_object('ok',true,'data',res);
 end if;
 if p_operation in ('proof_prepare','proof_get') then
  select q.* into decl from public.ly_property_declaration q join public.ly_property_due z on z.id=q.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where q.id=(p_input->>'declaration_id')::uuid and ((is_owner and q.org_id=p_org and p_operation='proof_get') or (is_tenant and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id)));
  if not found then return null;end if;
  if p_operation='proof_prepare' then
   if (p_input->>'proof_id')::uuid is null or exists(select 1 from public.ly_property_declaration_decision where declaration_id=decl.id) or exists(select 1 from public.ly_property_declaration_proof pf where pf.declaration_id=decl.id and pf.id<>(p_input->>'proof_id')::uuid) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('id',(p_input->>'proof_id')::uuid,'declaration_id',decl.id,'org_id',decl.org_id,'uploaded_by',decl.tenant_id));
  end if;
  select jsonb_build_object('id',pf.id,'declaration_id',decl.id,'org_id',decl.org_id,'uploaded_by',decl.tenant_id,'mime',pf.mime,'byte_count',pf.byte_count,'sha256',pf.sha256) into res from public.ly_property_declaration_proof pf where pf.declaration_id=decl.id and pf.id=(p_input->>'proof_id')::uuid;
  if res is null then return null;end if;return jsonb_build_object('ok',true,'data',res);
 end if;
 if p_operation in ('contract_get','contract_prepare') then
  if p_operation='contract_prepare' and is_owner then
   select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
   if not found or (p_input->>'contract_id')::uuid is null then return null;end if;
   if exists(select 1 from public.ly_property_contract c where c.id=(p_input->>'contract_id')::uuid and (c.org_id<>p_org or c.lease_id<>l.id or c.uploaded_by<>p_actor or exists(select 1 from public.ly_property_contract_revocation v where v.contract_id=c.id))) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('org_id',p_org,'lease_id',l.id,'uploaded_by',p_actor,'id',(p_input->>'contract_id')::uuid));
  elsif p_operation='contract_get' then
   select c.* into ct from public.ly_property_contract c join public.ly_property_lease x on x.id=c.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where c.id=(p_input->>'contract_id')::uuid and not exists(select 1 from public.ly_property_contract_revocation v where v.contract_id=c.id) and ((is_owner and c.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active'));
   if not found then return null;end if;return jsonb_build_object('ok',true,'data',to_jsonb(ct));
  end if;return null;
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 target_org:=p_org;
 if is_tenant then
  if p_operation='proof_register' then
   select q.* into decl from public.ly_property_declaration q join public.ly_property_due z on z.id=q.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where q.id=(p_input->>'declaration_id')::uuid and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id);
   if not found then return null;end if;target_org:=decl.org_id;
  elsif p_operation='read_rent_reminder' then
   select x.* into rem from public.ly_property_reminder x join public.ly_property_reminder_delivery pub on pub.reminder_id=x.id join public.ly_property_due z on z.id=x.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where x.id=(p_input->>'reminder_id')::uuid and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id);
   if not found then return null;end if;target_org:=rem.org_id;
  elsif p_operation='submit_lease_request' then
   select x.* into l from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id where x.id=(p_input->>'lease_id')::uuid and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id);
   if not found then return null;end if;target_org:=l.org_id;
  elsif p_operation='declare_rent' then
  select z.* into d from public.ly_property_due z join public.ly_property_lease x on x.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where z.id=(p_input->>'due_id')::uuid and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(z.org_id);
  if not found then return null;end if;target_org:=d.org_id;
  else return null;end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||target_org::text,0));
 if is_owner and not (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input)) then return null;end if;
 select * into old from public.ly_property_bulk_event where actor=p_actor and org_id=p_org and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='queue_manual_reminder_email' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  res:=public.ly_property_bulk(p_actor,p_org,p_device,'prepare_reminder_share',jsonb_build_object('reminder_id',rem.id));
  if res->>'ok' is distinct from 'true' then return null;end if;
  insert into public.ly_property_mail_job(org_id,membership_id,due_id,kind,stage,source,request_id)
   select p_org,m.id,md.id,'due','manual','manual',eid from public.ly_property_due md join public.ly_property_lease l2 on l2.id=md.lease_id and l2.org_id=md.org_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id and m.landlord_org_id=md.org_id and m.state='active' join public.ly_property_tenant_contact c on c.membership_id=m.id and c.org_id=md.org_id and c.email<>'' where md.id=rem.due_id and md.org_id=p_org;
  if not found then return null;end if;
 elsif p_operation='queue_manual_receipt_email' and is_owner then
  if p_input->>'confirmed' is distinct from 'true' then return null;end if;
  insert into public.ly_property_mail_job(org_id,membership_id,due_id,receipt_lookup,kind,stage,source,request_id)
   select p_org,m.id,md.id,r.lookup_id,'receipt','receipt','manual',eid from public.ly_property_receipt r join public.ly_property_payment p on p.id=r.id and p.org_id=r.org_id join public.ly_property_due md on md.id=p.due_id and md.org_id=p.org_id join public.ly_property_lease l2 on l2.id=md.lease_id and l2.org_id=md.org_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id and m.landlord_org_id=r.org_id and m.tenant_id=r.tenant_id and m.state='active' join public.ly_property_tenant_contact c on c.membership_id=m.id and c.org_id=r.org_id and c.email<>'' where r.lookup_id=(p_input->>'lookup_id')::uuid and r.org_id=p_org;
  if not found then return null;end if;
 elsif p_operation='create_journal_share' and is_owner then
  month:=p_input->>'month';lev:=(p_input->>'hours')::integer;ref:=p_input->>'token_hash';
  if p_input->>'confirmed' is distinct from 'true' or month is null or month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or lev is null or lev not in (1,24,72) or ref is null or ref !~ '^[a-f0-9]{64}$' then return null;end if;
  res:=public.ly_property_bulk(p_actor,p_org,p_device,'accounting_journal',jsonb_build_object('month',month));
  if res->>'ok' is distinct from 'true' or jsonb_typeof(res#>'{data,rows}') is distinct from 'array' or jsonb_array_length(res#>'{data,rows}')>10000 then return null;end if;
  insert into public.ly_property_journal_share(id,org_id,actor,device_id,token_hash,month,snapshot,expires_at) values(eid,p_org,p_actor,p_device,ref,month,res->'data',now()+make_interval(hours=>lev));
 elsif p_operation='revoke_journal_share' and is_owner then
  pid:=(p_input->>'share_id')::uuid;
  if not exists(select 1 from public.ly_property_journal_share s where s.id=pid and s.org_id=p_org) then return null;end if;
  insert into public.ly_property_journal_share_revocation(share_id,actor) values(pid,p_actor) on conflict(share_id) do nothing;
 elsif p_operation='attest_external_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  choice:=p_input->>'status';ref:=trim(p_input->>'reference');
  if choice is null or choice not in ('sent_reported','received_reported') or ref is null or length(ref) not between 5 and 240 or (choice='received_reported' and not exists(select 1 from public.ly_property_reminder_external_attestation e where e.reminder_id=rem.id and e.org_id=p_org and e.status='sent_reported')) then return null;end if;
  insert into public.ly_property_reminder_external_attestation(id,org_id,reminder_id,actor,status,reference) values(eid,p_org,rem.id,p_actor,choice,ref);
 elsif p_operation='unit_photo_register' and is_owner then
  if not exists(select 1 from public.ly_property_unit u where u.id=(p_input->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
  insert into public.ly_property_unit_photo(id,org_id,unit_id,uploaded_by,mime,byte_count,sha256) values(eid,p_org,(p_input->>'unit_id')::uuid,p_actor,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='expense_proof_register' and is_owner then
  select * into ex from public.ly_property_charge where id=(p_input->>'expense_id')::uuid and org_id=p_org and kind='expense';
  if not found then return null;end if;
  insert into public.ly_property_expense_proof(id,org_id,expense_id,uploaded_by,mime,byte_count,sha256) values(eid,p_org,ex.id,p_actor,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='proof_register' and is_tenant then
  if exists(select 1 from public.ly_property_declaration_decision where declaration_id=decl.id) or not exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=decl.due_id and m.tenant_id=p_actor and m.state='active') then return null;end if;
  insert into public.ly_property_declaration_proof(id,declaration_id,mime,byte_count,sha256) values(eid,decl.id,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='declare_rent' and is_tenant then
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  select d.amount-coalesce(sum(pp.amount),0) into bal from public.ly_property_payment pp where pp.due_id=d.id;
  if amt is null or amt not between 1 and bal or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=target_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=target_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=target_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=target_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=target_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_declaration values(eid,target_org,d.id,p_actor,amt,ch,ref);
 elsif p_operation='decide_declaration' and is_owner then
  select * into decl from public.ly_property_declaration where id=(p_input->>'declaration_id')::uuid and org_id=p_org;
  choice:=p_input->>'decision';note:=trim(p_input->>'note');
  if not found or choice is null or choice not in ('confirmed','rejected') or note is null or length(note) not between 10 and 500 or exists(select 1 from public.ly_property_declaration_decision where declaration_id=decl.id) then return null;end if;
  if choice='confirmed' then
   if p_input->>'confirmed' is distinct from 'true' then return null;end if;
   pid:=gen_random_uuid();res:=public.ly_property_workspace(p_actor,p_org,p_device,'confirm_payment',jsonb_build_object('event_id',pid,'due_id',decl.due_id,'amount',decl.amount,'channel',decl.channel,'reference',decl.reference));
   if res->>'ok' is distinct from 'true' then raise check_violation using message='declaration settlement refused';end if;
  end if;
  insert into public.ly_property_declaration_decision(declaration_id,actor,decision,payment_id,note) values(decl.id,p_actor,choice,pid,note);
 elsif p_operation='submit_lease_request' and is_tenant then
  choice:=p_input->>'kind';end_date:=(p_input->>'proposed_on')::date;note:=trim(p_input->>'note');
  if choice is null or choice not in ('renewal','notice','termination') or end_date is null or note is null or length(note) not between 10 and 500 or exists(select 1 from public.ly_property_lease_close where lease_id=l.id) or not exists(select 1 from public.ly_auth_tenant_memberships where id=l.membership_id and tenant_id=p_actor and state='active') then return null;end if;
  if (choice='renewal' and (end_date<=l.ends_on or exists(select 1 from public.ly_property_lease_renewal where previous_id=l.id))) or (choice<>'renewal' and end_date not between l.starts_on and l.ends_on) then return null;end if;
  if exists(select 1 from public.ly_property_lease_request q where q.lease_id=l.id and q.kind=choice and not exists(select 1 from public.ly_property_lease_request_decision v where v.request_id=q.id)) then return null;end if;
  insert into public.ly_property_lease_request(id,org_id,lease_id,tenant_id,kind,proposed_on,note) values(eid,target_org,l.id,p_actor,choice,end_date,note);
 elsif p_operation='decide_lease_request' and is_owner then
  pid:=(p_input->>'request_id')::uuid;choice:=p_input->>'decision';note:=trim(p_input->>'note');
  if pid is null or choice is null or choice not in ('approved','rejected') or note is null or length(note) not between 10 and 500 or not exists(select 1 from public.ly_property_lease_request q where q.id=pid and q.org_id=p_org) or exists(select 1 from public.ly_property_lease_request_decision where request_id=pid) then return null;end if;
  -- Approval is a recorded answer, not execution of a contractual change.
  insert into public.ly_property_lease_request_decision(request_id,actor,decision,note) values(pid,p_actor,choice,note);
 elsif p_operation='record_lease_notice' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or exists(select 1 from public.ly_property_lease_close where lease_id=l.id) then return null;end if;
  notice_date:=(p_input->>'notice_on')::date;end_date:=(p_input->>'proposed_end')::date;note:=trim(p_input->>'note');
  if notice_date is null or end_date is null or notice_date<l.starts_on or notice_date>l.ends_on or notice_date>(now() at time zone 'Africa/Douala')::date or end_date not between notice_date and l.ends_on or note is null or length(note) not between 10 and 500 then return null;end if;
  insert into public.ly_property_lease_notice(id,org_id,lease_id,notice_on,proposed_end,note,actor) values(eid,p_org,l.id,notice_date,end_date,note,p_actor);
 elsif p_operation='close_lease' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  note:=trim(p_input->>'note');
  if not found or l.ends_on>=(now() at time zone 'Africa/Douala')::date or p_input->>'confirmed' is distinct from 'true' or note is null or length(note) not between 10 and 500 then return null;end if;
  insert into public.ly_property_lease_close(lease_id,actor,note) values(l.id,p_actor,note);
 elsif p_operation='renew_lease' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  end_date:=(p_input->>'ends_on')::date;
  if not found or p_input->>'confirmed' is distinct from 'true' or end_date is null or end_date<l.ends_on+1 or exists(select 1 from public.ly_property_lease_renewal where previous_id=l.id) then return null;end if;
  -- Renew at existing signed rent; do not invent a rent increase or auto-extension.
  res:=public.ly_property_workspace(p_actor,p_org,p_device,'create_lease',jsonb_build_object('event_id',eid,'unit_id',l.unit_id,'membership_id',l.membership_id,'starts_on',l.ends_on+1,'ends_on',end_date,'monthly_rent',l.monthly_rent));
  if res->>'ok' is distinct from 'true' then raise check_violation using message='renewal refused';end if;
  insert into public.ly_property_lease_renewal(previous_id,next_id,actor) values(l.id,eid,p_actor);
 elsif p_operation='receive_advance' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt not between 1 and 1000000000 or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 or ref like 'ADV-ALLOC-%' then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=p_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_advance(id,org_id,lease_id,amount,channel,reference,actor) values(eid,p_org,l.id,amt,ch,ref,p_actor);
 elsif p_operation='refund_advance' and is_owner then
  select * into av from public.ly_property_advance where id=(p_input->>'advance_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');note:=trim(p_input->>'note');
  select av.amount-coalesce(sum(aa.amount),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=av.id),0) into bal from public.ly_property_advance_allocation aa where aa.advance_id=av.id;
  if amt is null or amt not between 1 and bal or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 or ref like 'ADV-ALLOC-%' or note is null or length(note) not between 10 and 500 then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=p_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=p_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_advance_refund(id,org_id,advance_id,amount,channel,reference,note,actor) values(eid,p_org,av.id,amt,ch,ref,note,p_actor);
 elsif p_operation='allocate_advance' and is_owner then
  select * into av from public.ly_property_advance where id=(p_input->>'advance_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org and lease_id=av.lease_id;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;
  select av.amount-coalesce(sum(aa.amount),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=av.id),0) into bal from public.ly_property_advance_allocation aa where aa.advance_id=av.id;
  if amt is null or amt not between 1 and bal then return null;end if;
  pid:=gen_random_uuid();
  insert into public.ly_property_advance_allocation(payment_id,advance_id,due_id,amount) values(pid,av.id,d.id,amt);
  res:=public.ly_property_workspace(p_actor,p_org,p_device,'confirm_payment',jsonb_build_object('event_id',pid,'due_id',d.id,'amount',amt,'channel',av.channel,'reference','ADV-ALLOC-'||replace(eid::text,'-','')));
  if res->>'ok' is distinct from 'true' then raise check_violation using message='advance allocation refused';end if;
 elsif p_operation='confirm_batch' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' or jsonb_typeof(p_input->'allocations') is distinct from 'array' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt not between 1 and 1000000000 or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 or jsonb_array_length(p_input->'allocations') not between 2 and 24 then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=p_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=p_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  for part in select value from jsonb_array_elements(p_input->'allocations') loop
   select * into d from public.ly_property_due where id=(part->>'due_id')::uuid and org_id=p_org and lease_id=l.id;
   if not found or d.id=any(ids) or (part->>'amount')::bigint is null or (part->>'amount')::bigint not between 1 and 1000000000 then return null;end if;
   ids:=array_append(ids,d.id);total:=total+(part->>'amount')::bigint;
  end loop;
  if total<>amt then return null;end if;
  for part in select value from jsonb_array_elements(p_input->'allocations') loop
   pid:=gen_random_uuid();res:=public.ly_property_workspace(p_actor,p_org,p_device,'confirm_payment',jsonb_build_object('event_id',pid,'due_id',part->>'due_id','amount',part->>'amount','channel',ch,'reference','ALLOC-'||replace(eid::text,'-','')||'-'||replace((part->>'due_id'),'-','')));
   if res->>'ok' is distinct from 'true' then raise check_violation using message='batch allocation refused';end if;
   alloc:=alloc||jsonb_build_array(part||jsonb_build_object('payment_id',pid));
  end loop;
  insert into public.ly_property_batch(id,org_id,lease_id,amount,channel,reference,allocations,actor) values(eid,p_org,l.id,amt,ch,ref,alloc,p_actor);
 elsif p_operation='save_renewal_reminder' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id) or exists(select 1 from public.ly_property_lease_renewal n where n.previous_id=l.id) then return null;end if;
  notice_date:=(p_input->>'remind_on')::date;
  if notice_date is null or notice_date<l.starts_on or notice_date>=l.ends_on then return null;end if;
  insert into public.ly_property_renewal_reminder(id,org_id,lease_id,remind_on,actor) values(eid,p_org,l.id,notice_date,p_actor);
 elsif p_operation='draft_reminder' and is_owner then
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org;
  if not found or d.due_on>=(now() at time zone 'Africa/Douala')::date then return null;end if;
  lev:=(p_input->>'level')::integer;
  select d.amount-coalesce(sum(pp.amount),0) into bal from public.ly_property_payment pp where pp.due_id=d.id;
  if bal<=0 or lev is null or lev not between 1 and 3 or (lev>1 and not exists(select 1 from public.ly_property_reminder x join public.ly_property_reminder_decision v on v.reminder_id=x.id and v.decision='approved' where x.due_id=d.id and x.level=lev-1)) then return null;end if;
  choice:=coalesce(p_input->>'tone','courteous');note:=coalesce(p_input->>'message_locale','fr');
  if choice not in ('courteous','neutral','firm') or note not in ('fr','en','ff-CM') then return null;end if;
  insert into public.ly_property_reminder(id,org_id,due_id,level,balance,actor,tone,message_locale) values(eid,p_org,d.id,lev,bal,p_actor,choice,note);
 elsif p_operation='decide_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found then return null;end if;choice:=p_input->>'decision';
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z where z.id=rem.due_id;
  if choice is null or choice not in ('approved','dismissed') or (choice='approved' and (bal<=0 or bal<>rem.balance)) then return null;end if;
  insert into public.ly_property_reminder_decision(reminder_id,actor,decision) values(rem.id,p_actor,choice);
 elsif p_operation='publish_rent_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=rem.due_id and public.ly_property_mail_relation_active(z.id,m.id,z.org_id);
  if bal is null or bal<=0 or bal<>rem.balance then return null;end if;
  insert into public.ly_property_reminder_delivery(reminder_id,actor) values(rem.id,p_actor);
 elsif p_operation='read_rent_reminder' and is_tenant then
  if not exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=rem.due_id and m.tenant_id=p_actor and m.state='active') then return null;end if;
  insert into public.ly_property_reminder_read(reminder_id,tenant_id) values(rem.id,p_actor) on conflict(reminder_id) do nothing;
 elsif p_operation='settle_rebill' and is_owner then
  select * into rb from public.ly_property_rebill where id=(p_input->>'rebill_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  select rb.amount-coalesce(sum(p.amount),0) into bal from public.ly_property_rebill_payment p where p.rebill_id=rb.id;
  if amt is null or amt not between 1 and bal or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  if exists(select 1 from public.ly_property_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=p_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_rebill_payment(id,org_id,rebill_id,amount,channel,reference,actor) values(eid,p_org,rb.id,amt,ch,ref,p_actor);
 elsif p_operation='record_rebill' and is_owner then
  select * into ex from public.ly_property_charge where id=(p_input->>'expense_id')::uuid and org_id=p_org and kind='expense';
  if not found then return null;end if;
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org and unit_id=ex.unit_id and ex.occurred_on between starts_on and ends_on;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;note:=trim(p_input->>'note');
  if amt is null or amt not between 1 and ex.amount or note is null or length(note) not between 10 and 500 or p_input->>'authorized' is distinct from 'true' then return null;end if;
  insert into public.ly_property_rebill(id,org_id,expense_id,lease_id,amount,note,actor) values(eid,p_org,ex.id,l.id,amt,note,p_actor);
 elsif p_operation='contract_register' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  insert into public.ly_property_contract(id,org_id,lease_id,uploaded_by,mime,byte_count,sha256) values(eid,p_org,l.id,p_actor,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='contract_revoke' and is_owner then
  select * into ct from public.ly_property_contract where id=(p_input->>'contract_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  insert into public.ly_property_contract_revocation(contract_id,actor) values(ct.id,p_actor);
 else return null;end if;
 if p_operation in ('receive_advance','refund_advance','settle_rebill') then
  -- Snapshot created atomically with the confirmed movement, never with a draft.
  choice:=case p_operation when 'receive_advance' then 'advance' when 'refund_advance' then 'advance_refund' else 'rebill' end;
  if p_operation='receive_advance' then bal:=0; note:=null;
  elsif p_operation='refund_advance' then select * into l from public.ly_property_lease where id=av.lease_id and org_id=p_org;
  else select * into l from public.ly_property_lease where id=rb.lease_id and org_id=p_org;note:=rb.note;end if;
  insert into public.ly_property_finance_receipt(source_id,kind,org_id,tenant_id,snapshot)
  select eid,choice,p_org,tm.tenant_id,jsonb_build_object(
   'document_kind',choice,'number','LY-'||case choice when 'advance' then 'AVC' when 'advance_refund' then 'RAV' else 'CHG' end||'-'||replace(eid::text,'-',''),
   'landlord',o.name,'tenant',ta.display_name,'site',ss.name,'unit',uu.label,
   'due_on',(now() at time zone 'Africa/Douala')::date,'period',to_char(now() at time zone 'Africa/Douala','YYYY-MM'),
   'arrears',0,'rent',0,'due_balance_before',case when choice='advance' then amt else bal end,'total_before',case when choice='advance' then amt else bal end,
   'paid',amt,'remaining',case when choice='advance' then 0 else bal-amt end,'balance_before',bal,'balance_after',case when choice='advance' then amt else bal-amt end,
   'channel',ch,'reference',ref,'justification',note,'confirmed_by',actor.display_name,'confirmed_at',now(),'template_version',1)
  from public.ly_property_unit uu join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_orgs o on o.id=uu.org_id
  join public.ly_auth_tenant_memberships tm on tm.id=l.membership_id join public.ly_auth_accounts ta on ta.id=tm.tenant_id
  join public.ly_auth_accounts actor on actor.id=p_actor where uu.id=l.unit_id and uu.org_id=p_org;
  if not found then raise check_violation using message='finance receipt missing identity';end if;
 end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'allocations',alloc));
 insert into public.ly_property_bulk_event values(p_actor,p_org,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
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
```

## SQL de migration

```sql
set local lock_timeout='3s';
set local statement_timeout='90s';
do $guard$ begin
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_arch_associate_enabled' and md5(p.prosrc)='76d3916d3f671fa62d363c77ab8c5957' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_arch_associate_enabled';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_arch_workspace' and md5(p.prosrc)='7a7e80c74d7976da6dccf967f42a03a4' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_arch_workspace';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_auth_tenant_invite' and md5(p.prosrc)='fcfad3e8ace9a01b4a0526d0ae196c05' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_auth_tenant_invite';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_auth_tenant_transition' and md5(p.prosrc)='1696f860e1ebc427ac4f84fb73d9851b' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_auth_tenant_transition';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_bill_setup_open' and md5(p.prosrc)='00ed04f9e513c55fc1fe6ee58bd8c0ec' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_bill_setup_open';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_n5_application' and md5(p.prosrc)='a47d6bb7a92c7f671a6e1524aa1628dc' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_n5_application';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_n5_listing_visible' and md5(p.prosrc)='76af24214bf2acce37838a3f169847cf' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_n5_listing_visible';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_n5_tenant_workspace' and md5(p.prosrc)='a234a18068c7e9b2cdd18de0df6af3ce' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_n5_tenant_workspace';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_n6_attachment_access' and md5(p.prosrc)='39ba620ac6cbf4acaf9cced4d9aea1f4' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_n6_attachment_access';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_n6_maintenance_followup' and md5(p.prosrc)='eecb6557ed693376ed05853d380ca0a9' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_n6_maintenance_followup';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_n6_market_owner' and md5(p.prosrc)='cf8ca5ae18eeaa1a91eb88c8d6884867' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_n6_market_owner';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_property_bulk' and md5(p.prosrc)='111f9e276ca821e385c59d68b9dad6f8' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_property_bulk';end if;
if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='ly_property_workspace' and md5(p.prosrc)='bad06c03bfe03caa2265d1599b8f3b07' and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>1 then raise exception 'LOYABLE precondition ly_property_workspace';end if;
if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_arch_premium_allowed','ly_bill_free_activate','ly_bill_free_quota_guard','ly_property_draft_allowance','ly_property_draft_generate','ly_n5_market_allocation_active','ly_n5_market_allocate')) or to_regclass('public.ly_property_draft_grant') is not null or to_regclass('public.ly_n5_market_allocation') is not null or exists(select 1 from pg_trigger where tgname in ('ly_free_unit_quota','ly_free_tenant_quota','ly_free_site_quota')) then raise exception 'LOYABLE rights precondition changed';end if;
if exists(select 1 from public.ly_bill_free_enrollment) or exists(select 1 from public.ly_bill_subscription where paid_plan<>'legacy') then raise exception 'LOYABLE transition state changed';end if;
if exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='auth' and c.relname='users' and not t.tgisinternal) then raise exception 'LOYABLE synthetic fixture auth trigger precondition';end if;
end $guard$;
create table public.ly_property_draft_grant(
 org_id uuid not null references public.ly_auth_orgs(id),
 event_id uuid not null, actor uuid not null references public.ly_auth_accounts(id),
 lease_id uuid not null, kind text not null check(kind in ('contract','inspection')),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(), primary key(org_id,event_id),
 foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
alter table public.ly_property_draft_grant enable row level security;
alter table public.ly_property_draft_grant force row level security;
revoke all on public.ly_property_draft_grant from public,anon,authenticated;
grant select,insert on public.ly_property_draft_grant to service_role;
create table public.ly_n5_market_allocation(
 listing_id uuid primary key references public.ly_n5_listing(id),
 intent_id uuid not null references public.ly_bill_market_payment(intent_id),
 actor uuid not null references public.ly_auth_accounts(id),
 event_id uuid not null unique,
 reviewed_at timestamptz not null default now(),
 expires_at timestamptz not null,
 note text not null check(length(trim(note)) between 10 and 500),
 check(expires_at>reviewed_at));
alter table public.ly_n5_market_allocation enable row level security;
revoke all on public.ly_n5_market_allocation from public,anon,authenticated;
grant select,insert on public.ly_n5_market_allocation to service_role;
create function public.ly_arch_premium_allowed(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $arc$
 select public.ly_bill_active(p_org) and exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and (s.paid_plan='premium' or (s.paid_plan='legacy' and exists(select 1 from public.ly_architecture x where x.org_id=p_org and x.premium_entitled))))
$arc$;

create function public.ly_bill_free_activate(p_actor uuid,p_org uuid) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $free$
begin
 if not public.ly_bill_owner(p_actor,p_org) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 if not public.ly_bill_free_available(p_actor,p_org) then return false;end if;
 insert into public.ly_bill_subscription(org_id,room_count) values(p_org,(select count(*)::integer from public.ly_property_unit where org_id=p_org)) on conflict(org_id) do nothing;
 perform 1 from public.ly_bill_subscription where org_id=p_org for update;
 if not public.ly_bill_free_available(p_actor,p_org) then return false;end if;
 insert into public.ly_bill_free_enrollment(org_id,actor) values(p_org,p_actor) on conflict(org_id) do nothing;
 return public.ly_bill_free_active(p_org);
end$free$;

create function public.ly_bill_free_quota_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $free$
declare o uuid; n bigint;
begin
 if tg_table_name='ly_auth_tenant_memberships' then
  o:=new.landlord_org_id;
 elsif tg_table_name in ('ly_property_unit','ly_auth_sites') then o:=new.org_id;
 else raise check_violation using message='FREE_QUOTA_UNKNOWN_TABLE';end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||o::text,0));
 if not public.ly_bill_free_enrolled(o) then return new;end if;
 if tg_table_name='ly_property_unit' then
  select count(*) into n from public.ly_property_unit where org_id=o and id is distinct from new.id;
  if n>=1 then raise check_violation using message='FREE_UNIT_LIMIT';end if;
 elsif tg_table_name='ly_auth_tenant_memberships' then
  if new.state in ('pending','active') then
   select count(distinct tenant_id) into n from public.ly_auth_tenant_memberships where landlord_org_id=o and state in ('pending','active') and id is distinct from new.id and tenant_id is distinct from new.tenant_id;
   if n>=2 then raise check_violation using message='FREE_TENANT_LIMIT';end if;
  end if;
 elsif tg_table_name='ly_auth_sites' and new.active then
  select count(*) into n from public.ly_auth_sites where org_id=o and active and id is distinct from new.id;
  if n>=1 then raise check_violation using message='FREE_SITE_LIMIT';end if;
 end if;
 return new;
end$free$;

CREATE OR REPLACE FUNCTION public.ly_bill_setup_open(p_org uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
select exists(select 1 from public.ly_auth_orgs o where o.id=p_org and o.active)
and not exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and (s.valid_until is not null or s.administratively_suspended or s.paid_rooms<>0))
and not exists(select 1 from public.ly_bill_period p where p.org_id=p_org)
and not public.ly_bill_free_enrolled(p_org)
$function$;

CREATE OR REPLACE FUNCTION public.ly_auth_tenant_invite(p_actor uuid, p_site uuid, p_login text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare o uuid;t uuid;mid uuid;
begin
 select org_id into o from public.ly_auth_accounts where id=p_actor and role_code='owner' and active and not password_change_required and not reset_pending and (role_code='owner' or (discovery_completed and tour_completed));
 if o is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||o::text,0));
 if not public.ly_bill_owner(p_actor,o) or not (public.ly_bill_core_active(o) or public.ly_bill_setup_open(o)) or not exists(select 1 from public.ly_auth_sites where id=p_site and org_id=o and active) then return null;end if;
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
declare a public.ly_auth_accounts%rowtype;m public.ly_auth_tenant_memberships%rowtype;next_state text; locked_org uuid;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and active and not password_change_required and not reset_pending and (role_code='owner' or (discovery_completed and tour_completed));
 if not found then return false;end if;
 select landlord_org_id into locked_org from public.ly_auth_tenant_memberships where id=p_membership;
 if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||locked_org::text,0));
 select * into m from public.ly_auth_tenant_memberships where id=p_membership for update;
 if not found or m.landlord_org_id<>locked_org then return false;end if;
 if a.role_code='tenant' and m.tenant_id=a.id and exists(select 1 from public.ly_auth_personal_tenants where account_id=a.id and personal_org_id=a.org_id) then
  if p_action='accept' and m.state='pending' and (public.ly_bill_core_active(m.landlord_org_id) or public.ly_bill_setup_open(m.landlord_org_id)) and exists(select 1 from public.ly_auth_sites where id=m.site_id and org_id=m.landlord_org_id and active) then next_state='active';
  elsif p_action='decline' and m.state='pending' then next_state='declined';
  elsif p_action='end' and m.state='active' then next_state='ended';else return false;end if;
 elsif a.role_code='owner' and m.landlord_org_id=a.org_id and (public.ly_bill_core_active(a.org_id) or public.ly_bill_setup_open(a.org_id)) and p_action='end' and m.state in ('pending','active') then next_state='ended';else return false;end if;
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
 if not ((public.ly_bill_active(p_org) and (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input))) or (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_free_active(p_org) and p_operation in ('list','create_building','save_unit_profile','create_unit','save_tenant_contact','rename_unit','create_lease','create_due','generate_schedule','record_deposit','import_arrears','confirm_payment')) or (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_setup_open(p_org) and p_operation in ('list','create_unit','rename_unit','create_building','save_unit_profile','save_tenant_contact','create_lease','create_due','generate_schedule'))) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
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
 if not ((public.ly_bill_active(p_org) and (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input))) or (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_free_active(p_org) and p_operation in ('list','create_building','save_unit_profile','create_unit','save_tenant_contact','rename_unit','create_lease','create_due','generate_schedule','record_deposit','import_arrears','confirm_payment')) or (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_setup_open(p_org) and p_operation in ('list','create_unit','rename_unit','create_building','save_unit_profile','save_tenant_contact','create_lease','create_due','generate_schedule'))) then return null;end if;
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
  if exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and s.paid_plan='access') or exists(select 1 from public.ly_architecture ac where ac.org_id=p_org and not ac.multi_owner) then return null;end if;
  label:=trim(p_input->>'name');
  if label is null or length(label) not between 2 and 120 then return null;end if;
  insert into public.ly_property_principal(id,org_id,name,actor) values(eid,p_org,label,p_actor);
 elsif p_operation='record_commission_agreement' then
  if exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and s.paid_plan='access') or exists(select 1 from public.ly_architecture ac where ac.org_id=p_org and not ac.multi_owner) then return null;end if;
  vquote:=(p_input->>'principal_id')::uuid;vdate:=(p_input->>'month')::date;vkind:=p_input->>'basis';amt:=(p_input->>'value')::bigint;vnote:=trim(p_input->>'contract_reference');
  if p_input->>'confirmed' is distinct from 'true' or not exists(select 1 from public.ly_property_principal p where p.id=vquote and p.org_id=p_org) or vdate is null or extract(day from vdate)<>1 or vkind is null or vkind not in ('fixed','cash_rent') or amt is null or (vkind='fixed' and amt not between 0 and 1000000000) or (vkind='cash_rent' and amt not between 0 and 10000) or vnote is null or length(vnote) not between 5 and 160 then return null;end if;
  insert into public.ly_property_commission_agreement(id,org_id,principal_id,month,basis,value,contract_reference,actor) values(eid,p_org,vquote,vdate,vkind,amt,vnote,p_actor);
 elsif p_operation='assign_principal' then
  if exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and s.paid_plan='access') or exists(select 1 from public.ly_architecture ac where ac.org_id=p_org and not ac.multi_owner) then return null;end if;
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

create or replace function public.ly_property_bulk(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $bulk$
declare is_owner boolean;is_tenant boolean;eid uuid;old public.ly_property_bulk_event%rowtype;l public.ly_property_lease%rowtype;d public.ly_property_due%rowtype;ct public.ly_property_contract%rowtype;decl public.ly_property_declaration%rowtype;rem public.ly_property_reminder%rowtype;ex public.ly_property_charge%rowtype;rb public.ly_property_rebill%rowtype;av public.ly_property_advance%rowtype;target_org uuid;amt bigint;bal bigint;total bigint:=0;ch text;ref text;note text;choice text;lev integer;part jsonb;alloc jsonb:='[]';pid uuid;ids uuid[]:='{}';res jsonb;result jsonb;month text;site uuid;notice_date date;end_date date;
begin
 if jsonb_typeof(p_input) is distinct from 'object' or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) then return null;end if;
 is_owner:=((public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input)) and public.ly_bill_active(p_org)) or (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_free_active(p_org) and p_operation in ('bulk_list','unit_photo_prepare','unit_photo_get','unit_photo_register','decide_declaration','confirm_batch','receive_advance','refund_advance','allocate_advance','record_lease_notice','close_lease','renew_lease','decide_lease_request'));
 is_tenant:=exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants pt on pt.account_id=a.id and pt.personal_org_id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)));
 if not is_owner and not is_tenant then return null;end if;
 if p_operation='bulk_list' then
  return jsonb_build_object('ok',true,'data',jsonb_build_object(
  'leases',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'unit',u.label,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'closed_at',(select cl.closed_at from public.ly_property_lease_close cl where cl.lease_id=x.id),'renewed_to',(select rn.next_id from public.ly_property_lease_renewal rn where rn.previous_id=x.id)) order by x.starts_on,x.id) from public.ly_property_lease x join public.ly_property_unit u on u.id=x.unit_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(x.org_id))),'[]'::jsonb),
  'lease_requests',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lease_id',q.lease_id,'kind',q.kind,'proposed_on',q.proposed_on,'note',q.note,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'created_at',q.created_at) order by q.created_at,q.id) from public.ly_property_lease_request q left join public.ly_property_lease_request_decision v on v.request_id=q.id join public.ly_property_lease x on x.id=q.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(q.org_id))),'[]'::jsonb),
  'mail_notifications',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',j.id,'kind',j.kind,'stage',j.stage,'source',j.source,'due_on',md.due_on,'tenant',a.display_name,'created_at',j.created_at,'sent_at',s.accepted_at,'has_email',coalesce(c.email,'')<>'') order by j.created_at desc,j.id) from (select * from public.ly_property_mail_job where org_id=p_org order by created_at desc limit 100)j join public.ly_property_due md on md.id=j.due_id and md.org_id=j.org_id join public.ly_auth_tenant_memberships m on m.id=j.membership_id and m.landlord_org_id=j.org_id join public.ly_auth_accounts a on a.id=m.tenant_id left join public.ly_property_tenant_contact c on c.membership_id=m.id and c.org_id=j.org_id left join public.ly_property_mail_sent s on s.job_id=j.id where s.job_id is not null or (public.ly_property_mail_relation_active(j.due_id,j.membership_id,j.org_id) and not exists(select 1 from public.ly_property_mail_cancelled c2 where c2.job_id=j.id))),'[]'::jsonb) else '[]'::jsonb end,
  'journal_shares',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'month',s.month,'expires_at',s.expires_at,'revoked',exists(select 1 from public.ly_property_journal_share_revocation r where r.share_id=s.id)) order by s.created_at desc) from (select * from public.ly_property_journal_share where org_id=p_org order by created_at desc limit 50)s),'[]'::jsonb) else '[]'::jsonb end,
  'external_reminder_attestations',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'reminder_id',e.reminder_id,'status',e.status,'reference',e.reference,'created_at',e.created_at) order by e.created_at,e.id) from public.ly_property_reminder_external_attestation e where e.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'renewal_reminders',case when is_owner then coalesce((select jsonb_agg(to_jsonb(r) order by r.remind_on,r.id) from (select distinct on (p.lease_id) p.id,p.lease_id,p.remind_on from public.ly_property_renewal_reminder p join public.ly_property_lease l2 on l2.id=p.lease_id where p.org_id=p_org and not exists(select 1 from public.ly_property_lease_close c where c.lease_id=p.lease_id) and not exists(select 1 from public.ly_property_lease_renewal n where n.previous_id=p.lease_id) order by p.lease_id,p.created_at desc,p.id desc)r),'[]'::jsonb) else '[]'::jsonb end,
  'lease_notices',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'lease_id',n.lease_id,'notice_on',n.notice_on,'proposed_end',n.proposed_end,'note',n.note) order by n.notice_on,n.id) from public.ly_property_lease_notice n join public.ly_property_lease x on x.id=n.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and n.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(n.org_id))),'[]'::jsonb),
  'dues',coalesce((select jsonb_agg(jsonb_build_object('id',z.id,'lease_id',z.lease_id,'due_on',z.due_on,'balance',z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0)) order by z.due_on,z.id) from public.ly_property_due z join public.ly_property_lease x on x.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and z.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(z.org_id))),'[]'::jsonb),
  'contracts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'lease_id',c.lease_id,'mime',c.mime,'byte_count',c.byte_count,'created_at',c.created_at,'revoked',v.contract_id is not null) order by c.created_at,c.id) from public.ly_property_contract c join public.ly_property_lease x on x.id=c.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id left join public.ly_property_contract_revocation v on v.contract_id=c.id where (is_owner and c.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and v.contract_id is null)),'[]'::jsonb),
  'declarations',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'due_id',q.due_id,'amount',q.amount,'channel',q.channel,'reference',q.reference,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'proof_id',case when is_owner or exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=q.due_id and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(q.org_id)) then pf.id else null end) order by q.created_at,q.id) from public.ly_property_declaration q left join public.ly_property_declaration_decision v on v.declaration_id=q.id left join public.ly_property_declaration_proof pf on pf.declaration_id=q.id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor)),'[]'::jsonb),
  'expense_proofs',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'expense_id',p.expense_id,'mime',p.mime,'byte_count',p.byte_count,'created_at',p.created_at) order by p.created_at,p.id) from public.ly_property_expense_proof p where p.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'expenses',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'reference',x.reference,'amount',x.amount,'description',x.description) order by x.occurred_on,x.id) from public.ly_property_charge x where x.org_id=p_org and x.kind='expense'),'[]'::jsonb) else '[]'::jsonb end,
  'reminders',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'due_id',x.due_id,'level',x.level,'balance',x.balance,'tone',x.tone,'message_locale',x.message_locale,'state',coalesce(v.decision,'draft'),'published_at',pub.published_at,'read_at',rd.read_at,'due_on',z.due_on,'unit',u.label) order by x.created_at,x.id) from public.ly_property_reminder x join public.ly_property_due z on z.id=x.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_property_unit u on u.id=l2.unit_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id left join public.ly_property_reminder_decision v on v.reminder_id=x.id left join public.ly_property_reminder_delivery pub on pub.reminder_id=x.id left join public.ly_property_reminder_read rd on rd.reminder_id=x.id where (is_owner and x.org_id=p_org) or (is_tenant and pub.reminder_id is not null and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(x.org_id))),'[]'::jsonb),
  'rebills',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'expense_id',x.expense_id,'lease_id',x.lease_id,'amount',x.amount,'note',x.note,'balance',x.amount-coalesce((select sum(p.amount) from public.ly_property_rebill_payment p where p.rebill_id=x.id),0)) order by x.created_at,x.id) from public.ly_property_rebill x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(x.org_id))),'[]'::jsonb),
  'rebill_payments',case when is_owner then coalesce((select jsonb_agg(to_jsonb(p) order by p.confirmed_at,p.id) from public.ly_property_rebill_payment p where p.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'advances',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'channel',x.channel,'refunded',coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0),'balance',x.amount-coalesce((select sum(aa.amount) from public.ly_property_advance_allocation aa where aa.advance_id=x.id),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0)) order by x.confirmed_at,x.id) from public.ly_property_advance x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(x.org_id))),'[]'::jsonb),
  'batches',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'allocations',x.allocations) order by x.created_at,x.id) from public.ly_property_batch x where x.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end));
 end if;
 if p_operation='prepare_reminder_share' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0),z.due_on,tc.phone,a.display_name into bal,notice_date,ref,note
  from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id and l2.org_id=z.org_id
  join public.ly_auth_tenant_memberships m on m.id=l2.membership_id and m.landlord_org_id=z.org_id
  join public.ly_auth_accounts a on a.id=m.tenant_id and a.active
  left join public.ly_property_tenant_contact tc on tc.membership_id=m.id and tc.org_id=z.org_id
  where z.id=rem.due_id and z.org_id=p_org and public.ly_property_mail_relation_active(z.id,m.id,z.org_id);
  if bal is null or bal<=0 or bal<>rem.balance then return null;end if;
  -- A bare local Cameroonian number is normalized; other countries require an explicit international prefix.
  -- Never substitute the emergency/contact-person phone for the actual tenant.
  ref:=case when ref ~ '^\+[1-9][0-9]{6,14}$' then substring(ref from 2)
            when ref ~ '^00[1-9][0-9]{6,13}$' then substring(ref from 3)
            when ref ~ '^237[26][0-9]{8}$' then ref
            when ref ~ '^[26][0-9]{8}$' then '237'||ref
            else null end;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('id',rem.id,'balance',bal,'due_on',notice_date,'tone',rem.tone,'level',rem.level,'message_locale',rem.message_locale,'recipient_name',note,'whatsapp_phone',ref));
 end if;
 if p_operation='accounting_journal' and is_owner then
  month:=p_input->>'month';site:=nullif(p_input->>'site_id','')::uuid;
  if month is null or month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or (site is not null and not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org)) then return null;end if;
  return jsonb_build_object('ok',true,'data',jsonb_build_object('month',month,'rows',coalesce((select jsonb_agg(to_jsonb(j)||jsonb_build_object('mapping_version',1,'debit_account',case j.category when 'rent_collection' then 'CASH' when 'expense' then 'PROPERTY_EXPENSE' when 'deposit_received' then 'CASH' when 'deposit_returned' then 'DEPOSIT_LIABILITY' when 'deposit_retained' then 'DEPOSIT_LIABILITY' when 'rebill_collection' then 'CASH' when 'advance_received' then 'CASH' when 'advance_allocated' then 'ADVANCE_LIABILITY' when 'advance_refunded' then 'ADVANCE_LIABILITY' end,'credit_account',case j.category when 'rent_collection' then 'RENT_COLLECTION' when 'expense' then 'CASH' when 'deposit_received' then 'DEPOSIT_LIABILITY' when 'deposit_returned' then 'CASH' when 'deposit_retained' then 'DEPOSIT_RETAINED_CLEARING' when 'rebill_collection' then 'CHARGE_RECOVERY' when 'advance_received' then 'ADVANCE_LIABILITY' when 'advance_allocated' then 'RENT_COLLECTION' when 'advance_refunded' then 'CASH' end,'entry_amount',j.entry_base) order by j.journal_date,j.source_id) from (
   select p.id source_id,u.site_id,(p.confirmed_at at time zone 'Africa/Douala')::date as journal_date,case when aa.payment_id is null then 'rent_collection' else 'advance_allocated' end category,p.reference,case when aa.payment_id is null then p.amount else 0 end cash_delta,0::bigint deposit_delta,p.amount entry_base from public.ly_property_payment p left join public.ly_property_advance_allocation aa on aa.payment_id=p.id join public.ly_property_due z on z.id=p.due_id join public.ly_property_lease x on x.id=z.lease_id join public.ly_property_unit u on u.id=x.unit_id where p.org_id=p_org
   union all select x.id,u.site_id,x.occurred_on,'expense',x.reference,-x.amount,0::bigint,x.amount from public.ly_property_charge x join public.ly_property_unit u on u.id=x.unit_id where x.org_id=p_org and x.kind='expense'
   union all select x.id,u.site_id,x.occurred_on,'deposit_'||x.kind,x.reference,case x.kind when 'received' then x.amount when 'returned' then -x.amount else 0 end,case when x.kind='received' then x.amount else -x.amount end,x.amount from public.ly_property_deposit x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where x.org_id=p_org
   union all select p.id,u.site_id,(p.confirmed_at at time zone 'Africa/Douala')::date,'rebill_collection',p.reference,p.amount,0::bigint,p.amount from public.ly_property_rebill_payment p join public.ly_property_rebill x on x.id=p.rebill_id join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where p.org_id=p_org
   union all select x.id,u.site_id,(x.confirmed_at at time zone 'Africa/Douala')::date,'advance_received',x.reference,x.amount,0::bigint,x.amount from public.ly_property_advance x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where x.org_id=p_org
   union all select r.id,u.site_id,(r.confirmed_at at time zone 'Africa/Douala')::date,'advance_refunded',r.reference,-r.amount,0::bigint,r.amount from public.ly_property_advance_refund r join public.ly_property_advance x on x.id=r.advance_id join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_property_unit u on u.id=l2.unit_id where r.org_id=p_org
  )j where to_char(j.journal_date,'YYYY-MM')=month and (site is null or j.site_id=site)),'[]'::jsonb)));
 end if;
 if p_operation in ('unit_photo_prepare','unit_photo_get') then
  if not is_owner or not exists(select 1 from public.ly_property_unit u where u.id=(p_input->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
  pid:=(p_input->>'photo_id')::uuid;if pid is null then return null;end if;
  if p_operation='unit_photo_prepare' then
   if exists(select 1 from public.ly_property_unit_photo p where p.id=pid and (p.org_id<>p_org or p.unit_id<>(p_input->>'unit_id')::uuid or p.uploaded_by<>p_actor)) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('id',pid,'unit_id',(p_input->>'unit_id')::uuid,'org_id',p_org,'uploaded_by',p_actor));
  end if;
  select to_jsonb(p) into res from public.ly_property_unit_photo p where p.id=pid and p.unit_id=(p_input->>'unit_id')::uuid and p.org_id=p_org;
  if res is null then return null;end if;return jsonb_build_object('ok',true,'data',res);
 end if;
 if p_operation in ('expense_proof_prepare','expense_proof_get') then
  if not is_owner then return null;end if;
  select * into ex from public.ly_property_charge where id=(p_input->>'expense_id')::uuid and org_id=p_org and kind='expense';
  if not found then return null;end if;
  pid:=(p_input->>'proof_id')::uuid;
  if pid is null then return null;end if;
  if p_operation='expense_proof_prepare' then
   if exists(select 1 from public.ly_property_expense_proof p where p.id=pid and (p.org_id<>p_org or p.expense_id<>ex.id or p.uploaded_by<>p_actor)) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('id',pid,'expense_id',ex.id,'org_id',p_org,'uploaded_by',p_actor));
  end if;
  select to_jsonb(p) into res from public.ly_property_expense_proof p where p.id=pid and p.expense_id=ex.id and p.org_id=p_org;
  if res is null then return null;end if;return jsonb_build_object('ok',true,'data',res);
 end if;
 if p_operation in ('proof_prepare','proof_get') then
  select q.* into decl from public.ly_property_declaration q join public.ly_property_due z on z.id=q.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where q.id=(p_input->>'declaration_id')::uuid and ((is_owner and q.org_id=p_org and p_operation='proof_get') or (is_tenant and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(q.org_id)));
  if not found then return null;end if;
  if p_operation='proof_prepare' then
   if (p_input->>'proof_id')::uuid is null or exists(select 1 from public.ly_property_declaration_decision where declaration_id=decl.id) or exists(select 1 from public.ly_property_declaration_proof pf where pf.declaration_id=decl.id and pf.id<>(p_input->>'proof_id')::uuid) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('id',(p_input->>'proof_id')::uuid,'declaration_id',decl.id,'org_id',decl.org_id,'uploaded_by',decl.tenant_id));
  end if;
  select jsonb_build_object('id',pf.id,'declaration_id',decl.id,'org_id',decl.org_id,'uploaded_by',decl.tenant_id,'mime',pf.mime,'byte_count',pf.byte_count,'sha256',pf.sha256) into res from public.ly_property_declaration_proof pf where pf.declaration_id=decl.id and pf.id=(p_input->>'proof_id')::uuid;
  if res is null then return null;end if;return jsonb_build_object('ok',true,'data',res);
 end if;
 if p_operation in ('contract_get','contract_prepare') then
  if p_operation='contract_prepare' and is_owner then
   select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
   if not found or (p_input->>'contract_id')::uuid is null then return null;end if;
   if exists(select 1 from public.ly_property_contract c where c.id=(p_input->>'contract_id')::uuid and (c.org_id<>p_org or c.lease_id<>l.id or c.uploaded_by<>p_actor or exists(select 1 from public.ly_property_contract_revocation v where v.contract_id=c.id))) then return null;end if;
   return jsonb_build_object('ok',true,'data',jsonb_build_object('org_id',p_org,'lease_id',l.id,'uploaded_by',p_actor,'id',(p_input->>'contract_id')::uuid));
  elsif p_operation='contract_get' then
   select c.* into ct from public.ly_property_contract c join public.ly_property_lease x on x.id=c.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where c.id=(p_input->>'contract_id')::uuid and not exists(select 1 from public.ly_property_contract_revocation v where v.contract_id=c.id) and ((is_owner and c.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active'));
   if not found then return null;end if;return jsonb_build_object('ok',true,'data',to_jsonb(ct));
  end if;return null;
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 target_org:=p_org;
 if is_tenant then
  if p_operation='proof_register' then
   select q.* into decl from public.ly_property_declaration q join public.ly_property_due z on z.id=q.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where q.id=(p_input->>'declaration_id')::uuid and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(q.org_id);
   if not found then return null;end if;target_org:=decl.org_id;
  elsif p_operation='read_rent_reminder' then
   select x.* into rem from public.ly_property_reminder x join public.ly_property_reminder_delivery pub on pub.reminder_id=x.id join public.ly_property_due z on z.id=x.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where x.id=(p_input->>'reminder_id')::uuid and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(x.org_id);
   if not found then return null;end if;target_org:=rem.org_id;
  elsif p_operation='submit_lease_request' then
   select x.* into l from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id where x.id=(p_input->>'lease_id')::uuid and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(x.org_id);
   if not found then return null;end if;target_org:=l.org_id;
  elsif p_operation='declare_rent' then
  select z.* into d from public.ly_property_due z join public.ly_property_lease x on x.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where z.id=(p_input->>'due_id')::uuid and m.tenant_id=p_actor and m.state='active' and public.ly_bill_core_active(z.org_id);
  if not found then return null;end if;target_org:=d.org_id;
  else return null;end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||target_org::text,0));
 if is_owner and not (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input)) then return null;end if;
 select * into old from public.ly_property_bulk_event where actor=p_actor and org_id=p_org and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='queue_manual_reminder_email' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  res:=public.ly_property_bulk(p_actor,p_org,p_device,'prepare_reminder_share',jsonb_build_object('reminder_id',rem.id));
  if res->>'ok' is distinct from 'true' then return null;end if;
  insert into public.ly_property_mail_job(org_id,membership_id,due_id,kind,stage,source,request_id)
   select p_org,m.id,md.id,'due','manual','manual',eid from public.ly_property_due md join public.ly_property_lease l2 on l2.id=md.lease_id and l2.org_id=md.org_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id and m.landlord_org_id=md.org_id and m.state='active' join public.ly_property_tenant_contact c on c.membership_id=m.id and c.org_id=md.org_id and c.email<>'' where md.id=rem.due_id and md.org_id=p_org;
  if not found then return null;end if;
 elsif p_operation='queue_manual_receipt_email' and is_owner then
  if p_input->>'confirmed' is distinct from 'true' then return null;end if;
  insert into public.ly_property_mail_job(org_id,membership_id,due_id,receipt_lookup,kind,stage,source,request_id)
   select p_org,m.id,md.id,r.lookup_id,'receipt','receipt','manual',eid from public.ly_property_receipt r join public.ly_property_payment p on p.id=r.id and p.org_id=r.org_id join public.ly_property_due md on md.id=p.due_id and md.org_id=p.org_id join public.ly_property_lease l2 on l2.id=md.lease_id and l2.org_id=md.org_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id and m.landlord_org_id=r.org_id and m.tenant_id=r.tenant_id and m.state='active' join public.ly_property_tenant_contact c on c.membership_id=m.id and c.org_id=r.org_id and c.email<>'' where r.lookup_id=(p_input->>'lookup_id')::uuid and r.org_id=p_org;
  if not found then return null;end if;
 elsif p_operation='create_journal_share' and is_owner then
  month:=p_input->>'month';lev:=(p_input->>'hours')::integer;ref:=p_input->>'token_hash';
  if p_input->>'confirmed' is distinct from 'true' or month is null or month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or lev is null or lev not in (1,24,72) or ref is null or ref !~ '^[a-f0-9]{64}$' then return null;end if;
  res:=public.ly_property_bulk(p_actor,p_org,p_device,'accounting_journal',jsonb_build_object('month',month));
  if res->>'ok' is distinct from 'true' or jsonb_typeof(res#>'{data,rows}') is distinct from 'array' or jsonb_array_length(res#>'{data,rows}')>10000 then return null;end if;
  insert into public.ly_property_journal_share(id,org_id,actor,device_id,token_hash,month,snapshot,expires_at) values(eid,p_org,p_actor,p_device,ref,month,res->'data',now()+make_interval(hours=>lev));
 elsif p_operation='revoke_journal_share' and is_owner then
  pid:=(p_input->>'share_id')::uuid;
  if not exists(select 1 from public.ly_property_journal_share s where s.id=pid and s.org_id=p_org) then return null;end if;
  insert into public.ly_property_journal_share_revocation(share_id,actor) values(pid,p_actor) on conflict(share_id) do nothing;
 elsif p_operation='attest_external_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  choice:=p_input->>'status';ref:=trim(p_input->>'reference');
  if choice is null or choice not in ('sent_reported','received_reported') or ref is null or length(ref) not between 5 and 240 or (choice='received_reported' and not exists(select 1 from public.ly_property_reminder_external_attestation e where e.reminder_id=rem.id and e.org_id=p_org and e.status='sent_reported')) then return null;end if;
  insert into public.ly_property_reminder_external_attestation(id,org_id,reminder_id,actor,status,reference) values(eid,p_org,rem.id,p_actor,choice,ref);
 elsif p_operation='unit_photo_register' and is_owner then
  if not exists(select 1 from public.ly_property_unit u where u.id=(p_input->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
  insert into public.ly_property_unit_photo(id,org_id,unit_id,uploaded_by,mime,byte_count,sha256) values(eid,p_org,(p_input->>'unit_id')::uuid,p_actor,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='expense_proof_register' and is_owner then
  select * into ex from public.ly_property_charge where id=(p_input->>'expense_id')::uuid and org_id=p_org and kind='expense';
  if not found then return null;end if;
  insert into public.ly_property_expense_proof(id,org_id,expense_id,uploaded_by,mime,byte_count,sha256) values(eid,p_org,ex.id,p_actor,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='proof_register' and is_tenant then
  if exists(select 1 from public.ly_property_declaration_decision where declaration_id=decl.id) or not exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=decl.due_id and m.tenant_id=p_actor and m.state='active') then return null;end if;
  insert into public.ly_property_declaration_proof(id,declaration_id,mime,byte_count,sha256) values(eid,decl.id,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='declare_rent' and is_tenant then
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  select d.amount-coalesce(sum(pp.amount),0) into bal from public.ly_property_payment pp where pp.due_id=d.id;
  if amt is null or amt not between 1 and bal or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=target_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=target_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=target_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=target_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=target_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_declaration values(eid,target_org,d.id,p_actor,amt,ch,ref);
 elsif p_operation='decide_declaration' and is_owner then
  select * into decl from public.ly_property_declaration where id=(p_input->>'declaration_id')::uuid and org_id=p_org;
  choice:=p_input->>'decision';note:=trim(p_input->>'note');
  if not found or choice is null or choice not in ('confirmed','rejected') or note is null or length(note) not between 10 and 500 or exists(select 1 from public.ly_property_declaration_decision where declaration_id=decl.id) then return null;end if;
  if choice='confirmed' then
   if p_input->>'confirmed' is distinct from 'true' then return null;end if;
   pid:=gen_random_uuid();res:=public.ly_property_workspace(p_actor,p_org,p_device,'confirm_payment',jsonb_build_object('event_id',pid,'due_id',decl.due_id,'amount',decl.amount,'channel',decl.channel,'reference',decl.reference));
   if res->>'ok' is distinct from 'true' then raise check_violation using message='declaration settlement refused';end if;
  end if;
  insert into public.ly_property_declaration_decision(declaration_id,actor,decision,payment_id,note) values(decl.id,p_actor,choice,pid,note);
 elsif p_operation='submit_lease_request' and is_tenant then
  choice:=p_input->>'kind';end_date:=(p_input->>'proposed_on')::date;note:=trim(p_input->>'note');
  if choice is null or choice not in ('renewal','notice','termination') or end_date is null or note is null or length(note) not between 10 and 500 or exists(select 1 from public.ly_property_lease_close where lease_id=l.id) or not exists(select 1 from public.ly_auth_tenant_memberships where id=l.membership_id and tenant_id=p_actor and state='active') then return null;end if;
  if (choice='renewal' and (end_date<=l.ends_on or exists(select 1 from public.ly_property_lease_renewal where previous_id=l.id))) or (choice<>'renewal' and end_date not between l.starts_on and l.ends_on) then return null;end if;
  if exists(select 1 from public.ly_property_lease_request q where q.lease_id=l.id and q.kind=choice and not exists(select 1 from public.ly_property_lease_request_decision v where v.request_id=q.id)) then return null;end if;
  insert into public.ly_property_lease_request(id,org_id,lease_id,tenant_id,kind,proposed_on,note) values(eid,target_org,l.id,p_actor,choice,end_date,note);
 elsif p_operation='decide_lease_request' and is_owner then
  pid:=(p_input->>'request_id')::uuid;choice:=p_input->>'decision';note:=trim(p_input->>'note');
  if pid is null or choice is null or choice not in ('approved','rejected') or note is null or length(note) not between 10 and 500 or not exists(select 1 from public.ly_property_lease_request q where q.id=pid and q.org_id=p_org) or exists(select 1 from public.ly_property_lease_request_decision where request_id=pid) then return null;end if;
  -- Approval is a recorded answer, not execution of a contractual change.
  insert into public.ly_property_lease_request_decision(request_id,actor,decision,note) values(pid,p_actor,choice,note);
 elsif p_operation='record_lease_notice' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or exists(select 1 from public.ly_property_lease_close where lease_id=l.id) then return null;end if;
  notice_date:=(p_input->>'notice_on')::date;end_date:=(p_input->>'proposed_end')::date;note:=trim(p_input->>'note');
  if notice_date is null or end_date is null or notice_date<l.starts_on or notice_date>l.ends_on or notice_date>(now() at time zone 'Africa/Douala')::date or end_date not between notice_date and l.ends_on or note is null or length(note) not between 10 and 500 then return null;end if;
  insert into public.ly_property_lease_notice(id,org_id,lease_id,notice_on,proposed_end,note,actor) values(eid,p_org,l.id,notice_date,end_date,note,p_actor);
 elsif p_operation='close_lease' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  note:=trim(p_input->>'note');
  if not found or l.ends_on>=(now() at time zone 'Africa/Douala')::date or p_input->>'confirmed' is distinct from 'true' or note is null or length(note) not between 10 and 500 then return null;end if;
  insert into public.ly_property_lease_close(lease_id,actor,note) values(l.id,p_actor,note);
 elsif p_operation='renew_lease' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  end_date:=(p_input->>'ends_on')::date;
  if not found or p_input->>'confirmed' is distinct from 'true' or end_date is null or end_date<l.ends_on+1 or exists(select 1 from public.ly_property_lease_renewal where previous_id=l.id) then return null;end if;
  -- Renew at existing signed rent; do not invent a rent increase or auto-extension.
  res:=public.ly_property_workspace(p_actor,p_org,p_device,'create_lease',jsonb_build_object('event_id',eid,'unit_id',l.unit_id,'membership_id',l.membership_id,'starts_on',l.ends_on+1,'ends_on',end_date,'monthly_rent',l.monthly_rent));
  if res->>'ok' is distinct from 'true' then raise check_violation using message='renewal refused';end if;
  insert into public.ly_property_lease_renewal(previous_id,next_id,actor) values(l.id,eid,p_actor);
 elsif p_operation='receive_advance' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt not between 1 and 1000000000 or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 or ref like 'ADV-ALLOC-%' then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=p_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_advance(id,org_id,lease_id,amount,channel,reference,actor) values(eid,p_org,l.id,amt,ch,ref,p_actor);
 elsif p_operation='refund_advance' and is_owner then
  select * into av from public.ly_property_advance where id=(p_input->>'advance_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');note:=trim(p_input->>'note');
  select av.amount-coalesce(sum(aa.amount),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=av.id),0) into bal from public.ly_property_advance_allocation aa where aa.advance_id=av.id;
  if amt is null or amt not between 1 and bal or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 or ref like 'ADV-ALLOC-%' or note is null or length(note) not between 10 and 500 then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=p_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=p_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_advance_refund(id,org_id,advance_id,amount,channel,reference,note,actor) values(eid,p_org,av.id,amt,ch,ref,note,p_actor);
 elsif p_operation='allocate_advance' and is_owner then
  select * into av from public.ly_property_advance where id=(p_input->>'advance_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org and lease_id=av.lease_id;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;
  select av.amount-coalesce(sum(aa.amount),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=av.id),0) into bal from public.ly_property_advance_allocation aa where aa.advance_id=av.id;
  if amt is null or amt not between 1 and bal then return null;end if;
  pid:=gen_random_uuid();
  insert into public.ly_property_advance_allocation(payment_id,advance_id,due_id,amount) values(pid,av.id,d.id,amt);
  res:=public.ly_property_workspace(p_actor,p_org,p_device,'confirm_payment',jsonb_build_object('event_id',pid,'due_id',d.id,'amount',amt,'channel',av.channel,'reference','ADV-ALLOC-'||replace(eid::text,'-','')));
  if res->>'ok' is distinct from 'true' then raise check_violation using message='advance allocation refused';end if;
 elsif p_operation='confirm_batch' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' or jsonb_typeof(p_input->'allocations') is distinct from 'array' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt not between 1 and 1000000000 or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 or jsonb_array_length(p_input->'allocations') not between 2 and 24 then return null;end if;
  if exists(select 1 from public.ly_property_payment pp where pp.org_id=p_org and pp.channel=ch and pp.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_rebill_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=p_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  for part in select value from jsonb_array_elements(p_input->'allocations') loop
   select * into d from public.ly_property_due where id=(part->>'due_id')::uuid and org_id=p_org and lease_id=l.id;
   if not found or d.id=any(ids) or (part->>'amount')::bigint is null or (part->>'amount')::bigint not between 1 and 1000000000 then return null;end if;
   ids:=array_append(ids,d.id);total:=total+(part->>'amount')::bigint;
  end loop;
  if total<>amt then return null;end if;
  for part in select value from jsonb_array_elements(p_input->'allocations') loop
   pid:=gen_random_uuid();res:=public.ly_property_workspace(p_actor,p_org,p_device,'confirm_payment',jsonb_build_object('event_id',pid,'due_id',part->>'due_id','amount',part->>'amount','channel',ch,'reference','ALLOC-'||replace(eid::text,'-','')||'-'||replace((part->>'due_id'),'-','')));
   if res->>'ok' is distinct from 'true' then raise check_violation using message='batch allocation refused';end if;
   alloc:=alloc||jsonb_build_array(part||jsonb_build_object('payment_id',pid));
  end loop;
  insert into public.ly_property_batch(id,org_id,lease_id,amount,channel,reference,allocations,actor) values(eid,p_org,l.id,amt,ch,ref,alloc,p_actor);
 elsif p_operation='save_renewal_reminder' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found or exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id) or exists(select 1 from public.ly_property_lease_renewal n where n.previous_id=l.id) then return null;end if;
  notice_date:=(p_input->>'remind_on')::date;
  if notice_date is null or notice_date<l.starts_on or notice_date>=l.ends_on then return null;end if;
  insert into public.ly_property_renewal_reminder(id,org_id,lease_id,remind_on,actor) values(eid,p_org,l.id,notice_date,p_actor);
 elsif p_operation='draft_reminder' and is_owner then
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org;
  if not found or d.due_on>=(now() at time zone 'Africa/Douala')::date then return null;end if;
  lev:=(p_input->>'level')::integer;
  select d.amount-coalesce(sum(pp.amount),0) into bal from public.ly_property_payment pp where pp.due_id=d.id;
  if bal<=0 or lev is null or lev not between 1 and 3 or (lev>1 and not exists(select 1 from public.ly_property_reminder x join public.ly_property_reminder_decision v on v.reminder_id=x.id and v.decision='approved' where x.due_id=d.id and x.level=lev-1)) then return null;end if;
  choice:=coalesce(p_input->>'tone','courteous');note:=coalesce(p_input->>'message_locale','fr');
  if choice not in ('courteous','neutral','firm') or note not in ('fr','en','ff-CM') then return null;end if;
  insert into public.ly_property_reminder(id,org_id,due_id,level,balance,actor,tone,message_locale) values(eid,p_org,d.id,lev,bal,p_actor,choice,note);
 elsif p_operation='decide_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found then return null;end if;choice:=p_input->>'decision';
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z where z.id=rem.due_id;
  if choice is null or choice not in ('approved','dismissed') or (choice='approved' and (bal<=0 or bal<>rem.balance)) then return null;end if;
  insert into public.ly_property_reminder_decision(reminder_id,actor,decision) values(rem.id,p_actor,choice);
 elsif p_operation='publish_rent_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=rem.due_id and public.ly_property_mail_relation_active(z.id,m.id,z.org_id);
  if bal is null or bal<=0 or bal<>rem.balance then return null;end if;
  insert into public.ly_property_reminder_delivery(reminder_id,actor) values(rem.id,p_actor);
 elsif p_operation='read_rent_reminder' and is_tenant then
  if not exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=rem.due_id and m.tenant_id=p_actor and m.state='active') then return null;end if;
  insert into public.ly_property_reminder_read(reminder_id,tenant_id) values(rem.id,p_actor) on conflict(reminder_id) do nothing;
 elsif p_operation='settle_rebill' and is_owner then
  select * into rb from public.ly_property_rebill where id=(p_input->>'rebill_id')::uuid and org_id=p_org;
  if not found or p_input->>'confirmed' is distinct from 'true' then return null;end if;
  amt:=(p_input->>'amount')::bigint;ch:=p_input->>'channel';ref:=trim(p_input->>'reference');
  select rb.amount-coalesce(sum(p.amount),0) into bal from public.ly_property_rebill_payment p where p.rebill_id=rb.id;
  if amt is null or amt not between 1 and bal or ch is null or ch not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  if exists(select 1 from public.ly_property_payment p where p.org_id=p_org and p.channel=ch and p.reference=ref) or exists(select 1 from public.ly_property_batch b where b.org_id=p_org and b.channel=ch and b.reference=ref) or exists(select 1 from public.ly_property_declaration q where q.org_id=p_org and q.channel=ch and q.reference=ref) or exists(select 1 from public.ly_property_advance a2 where a2.org_id=p_org and a2.channel=ch and a2.reference=ref) or exists(select 1 from public.ly_property_advance_refund r where r.org_id=p_org and r.channel=ch and r.reference=ref) then return jsonb_build_object('ok',false,'error','duplicate_reference');end if;
  insert into public.ly_property_rebill_payment(id,org_id,rebill_id,amount,channel,reference,actor) values(eid,p_org,rb.id,amt,ch,ref,p_actor);
 elsif p_operation='record_rebill' and is_owner then
  select * into ex from public.ly_property_charge where id=(p_input->>'expense_id')::uuid and org_id=p_org and kind='expense';
  if not found then return null;end if;
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org and unit_id=ex.unit_id and ex.occurred_on between starts_on and ends_on;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;note:=trim(p_input->>'note');
  if amt is null or amt not between 1 and ex.amount or note is null or length(note) not between 10 and 500 or p_input->>'authorized' is distinct from 'true' then return null;end if;
  insert into public.ly_property_rebill(id,org_id,expense_id,lease_id,amount,note,actor) values(eid,p_org,ex.id,l.id,amt,note,p_actor);
 elsif p_operation='contract_register' and is_owner then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  insert into public.ly_property_contract(id,org_id,lease_id,uploaded_by,mime,byte_count,sha256) values(eid,p_org,l.id,p_actor,p_input->>'mime',(p_input->>'byte_count')::integer,p_input->>'sha256');
 elsif p_operation='contract_revoke' and is_owner then
  select * into ct from public.ly_property_contract where id=(p_input->>'contract_id')::uuid and org_id=p_org;
  if not found then return null;end if;
  insert into public.ly_property_contract_revocation(contract_id,actor) values(ct.id,p_actor);
 else return null;end if;
 if p_operation in ('receive_advance','refund_advance','settle_rebill') then
  -- Snapshot created atomically with the confirmed movement, never with a draft.
  choice:=case p_operation when 'receive_advance' then 'advance' when 'refund_advance' then 'advance_refund' else 'rebill' end;
  if p_operation='receive_advance' then bal:=0; note:=null;
  elsif p_operation='refund_advance' then select * into l from public.ly_property_lease where id=av.lease_id and org_id=p_org;
  else select * into l from public.ly_property_lease where id=rb.lease_id and org_id=p_org;note:=rb.note;end if;
  insert into public.ly_property_finance_receipt(source_id,kind,org_id,tenant_id,snapshot)
  select eid,choice,p_org,tm.tenant_id,jsonb_build_object(
   'document_kind',choice,'number','LY-'||case choice when 'advance' then 'AVC' when 'advance_refund' then 'RAV' else 'CHG' end||'-'||replace(eid::text,'-',''),
   'landlord',o.name,'tenant',ta.display_name,'site',ss.name,'unit',uu.label,
   'due_on',(now() at time zone 'Africa/Douala')::date,'period',to_char(now() at time zone 'Africa/Douala','YYYY-MM'),
   'arrears',0,'rent',0,'due_balance_before',case when choice='advance' then amt else bal end,'total_before',case when choice='advance' then amt else bal end,
   'paid',amt,'remaining',case when choice='advance' then 0 else bal-amt end,'balance_before',bal,'balance_after',case when choice='advance' then amt else bal-amt end,
   'channel',ch,'reference',ref,'justification',note,'confirmed_by',actor.display_name,'confirmed_at',now(),'template_version',1)
  from public.ly_property_unit uu join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_orgs o on o.id=uu.org_id
  join public.ly_auth_tenant_memberships tm on tm.id=l.membership_id join public.ly_auth_accounts ta on ta.id=tm.tenant_id
  join public.ly_auth_accounts actor on actor.id=p_actor where uu.id=l.unit_id and uu.org_id=p_org;
  if not found then raise check_violation using message='finance receipt missing identity';end if;
 end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'allocations',alloc));
 insert into public.ly_property_bulk_event values(p_actor,p_org,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$bulk$;

create or replace function public.ly_arch_associate_enabled(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $arc$
 select public.ly_arch_premium_allowed(p_org) and exists(select 1 from public.ly_architecture where org_id=p_org and multi_associate)
$arc$;

CREATE OR REPLACE FUNCTION public.ly_arch_workspace(p_actor uuid, p_org uuid, p_device uuid, p_operation text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare a public.ly_auth_accounts%rowtype; cfg public.ly_architecture%rowtype; owner boolean; eid uuid; target uuid; st uuid; uid uuid; effective date; bp integer; cap text; kind text; lim bigint; rowdata jsonb; old public.ly_arch_event%rowtype; result jsonb; selected uuid[]; m date; total bigint; revenue bigint; expenses bigint; share_value bigint; sent bigint; snapshot jsonb; proof_meta jsonb; task public.ly_manager_task%rowtype; task_state text; task_actor boolean;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and org_id=p_org and active and not reset_pending and not password_change_required and (role_code='owner' or (discovery_completed and tour_completed));
 if not found or (not public.ly_bill_active(p_org) and not (a.role_code='owner' and ((public.ly_bill_setup_open(p_org) and p_operation in ('architecture_status','architecture_members','architecture_site_create')) or (public.ly_bill_free_active(p_org) and p_operation='architecture_site_create' and not exists(select 1 from public.ly_auth_sites where org_id=p_org and active))))) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 owner:=a.role_code='owner';
 select * into cfg from public.ly_architecture where org_id=p_org;
 if p_operation='architecture_status' and owner then
  return jsonb_build_object('ok',true,'data',jsonb_build_object('premium_entitled',public.ly_arch_premium_allowed(p_org),'multisite',coalesce(cfg.multisite,(select count(*)>1 from public.ly_auth_sites where org_id=p_org and active)),'multi_owner',coalesce(cfg.multi_owner,exists(select 1 from public.ly_property_principal where org_id=p_org)),'multi_associate',coalesce(cfg.multi_associate,false),'revision',coalesce(cfg.revision,0)));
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
  if ((p->>'multisite')::boolean or (p->>'multi_owner')::boolean or (p->>'multi_associate')::boolean) and not public.ly_arch_premium_allowed(p_org) then return null;end if;
  if not (p->>'multisite')::boolean and (select count(*) from public.ly_auth_sites where org_id=p_org and active)>1 then return null;end if;
  insert into public.ly_architecture(org_id,premium_entitled,multisite,multi_owner,multi_associate,revision) values(p_org,public.ly_arch_premium_allowed(p_org),(p->>'multisite')::boolean,(p->>'multi_owner')::boolean,(p->>'multi_associate')::boolean,1) on conflict(org_id) do update set premium_entitled=excluded.premium_entitled,multisite=excluded.multisite,multi_owner=excluded.multi_owner,multi_associate=excluded.multi_associate,revision=ly_architecture.revision+1;
 elsif p_operation='architecture_site_create' then
  if length(trim(coalesce(p->>'name',''))) not between 1 and 120 or exists(select 1 from public.ly_auth_sites where org_id=p_org and active and lower(trim(name))=lower(trim(p->>'name'))) then return null;end if;
  if exists(select 1 from public.ly_auth_sites where org_id=p_org and active) and not(public.ly_arch_premium_allowed(p_org) and coalesce(cfg.multisite,false)) then return null;end if;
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

create function public.ly_property_draft_allowance(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $draft$
declare paid boolean; free_plan boolean; n_contract bigint; n_inspection bigint; e uuid; l uuid; k text; h text; prior public.ly_property_draft_grant%rowtype;
begin
 if jsonb_typeof(p_input) is distinct from 'object' or p_operation not in ('draft_allowance','draft_reserve') or not public.ly_bill_owner(p_actor,p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 perform 1 from public.ly_bill_subscription where org_id=p_org for update;
 paid:=public.ly_bill_active(p_org);free_plan:=public.ly_bill_free_active(p_org);
 if not (paid or free_plan) then return null;end if;
 select count(*) filter(where kind='contract'),count(*) filter(where kind='inspection') into n_contract,n_inspection from public.ly_property_draft_grant where org_id=p_org;
 if p_operation='draft_reserve' then
  if p_input->'confirmed' is distinct from 'true'::jsonb then return null;end if;
  e:=(p_input->>'event_id')::uuid;l:=(p_input->>'lease_id')::uuid;k:=p_input->>'kind';h:=p_input->>'digest';
  if e is null or l is null or k is null or k not in ('contract','inspection') or h is null or h !~ '^[a-f0-9]{64}$' or not exists(select 1 from public.ly_property_lease where id=l and org_id=p_org) then return null;end if;
  select * into prior from public.ly_property_draft_grant where org_id=p_org and event_id=e;
  if found then
   if prior.actor<>p_actor or prior.lease_id<>l or prior.kind<>k or prior.digest<>h then return null;end if;
  elsif free_plan then
   if (k='contract' and n_contract>=2) or (k='inspection' and n_inspection>=4) then return jsonb_build_object('ok',false,'error','document_quota_exhausted');end if;
   insert into public.ly_property_draft_grant(org_id,event_id,actor,lease_id,kind,digest) values(p_org,e,p_actor,l,k,h);
   if k='contract' then n_contract:=n_contract+1;else n_inspection:=n_inspection+1;end if;
  end if;
 end if;
 return jsonb_build_object('ok',true,'data',jsonb_build_object('unlimited',paid,'contract_remaining',case when paid then null else greatest(0,2-n_contract) end,'inspection_remaining',case when paid then null else greatest(0,4-n_inspection) end,'reset_policy','not_configured','reserved',p_operation='draft_reserve'));
exception when data_exception or check_violation or foreign_key_violation then return null;
end$draft$;

create function public.ly_property_draft_generate(p_actor uuid,p_org uuid,p_device uuid,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $gen$
declare k text; eid uuid; lid uuid; owner_name text; notes text; inspection_date date; direction text; item record; content text; entitlement jsonb;
begin
 if jsonb_typeof(p_input) is distinct from 'object' or p_input->'confirmed' is distinct from 'true'::jsonb or not public.ly_bill_owner(p_actor,p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 k:=p_input->>'kind';eid:=(p_input->>'event_id')::uuid;lid:=(p_input->>'lease_id')::uuid;owner_name:=trim(coalesce(p_input->>'owner_name',''));notes:=trim(coalesce(p_input->>'notes',''));
 if k is null or k not in ('contract','inspection') or eid is null or lid is null or length(owner_name)>160 or length(notes)>4000 then return null;end if;
 if k='inspection' then
  inspection_date:=(p_input->>'inspection_date')::date;direction:=p_input->>'direction';
  if inspection_date is null or direction is null or direction not in ('entry','exit') or notes='' then return null;end if;
 end if;
 select l.starts_on,l.ends_on,l.monthly_rent,u.label,a.display_name,coalesce((select pr.address from public.ly_property_unit_profile pr where pr.org_id=p_org and pr.unit_id=u.id order by pr.created_at desc,pr.id desc limit 1),'') as address
 into item from public.ly_property_lease l join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_tenant_memberships m on m.id=l.membership_id and m.landlord_org_id=l.org_id and m.site_id=u.site_id and m.state='active' join public.ly_auth_accounts a on a.id=m.tenant_id and a.active where l.id=lid and l.org_id=p_org;
 if not found then return null;end if;
 content:=concat_ws(E'\n\n',case when k='contract' then 'PROJET DE CONTRAT DE LOCATION' else 'ÉTAT DES LIEUX — '||case when direction='entry' then 'ENTRÉE' else 'SORTIE' end end,'BROUILLON NON SIGNÉ — à compléter et vérifier','Bailleur : '||coalesce(nullif(owner_name,''),'À compléter'),'Locataire : '||item.display_name,'Logement : '||item.label,'Adresse : '||coalesce(nullif(item.address,''),'À compléter'),'Début du bail : '||item.starts_on,'Fin du bail : '||item.ends_on,'Loyer mensuel : '||item.monthly_rent||' FCFA',case when k='inspection' then 'Date du constat : '||inspection_date||E'\n\nObservations : '||notes else 'Clauses à compléter et vérifier : '||notes end,'Signatures des parties : __________________');
 entitlement:=public.ly_property_draft_allowance(p_actor,p_org,p_device,'draft_reserve',jsonb_build_object('confirmed',true,'event_id',eid,'lease_id',lid,'kind',k,'digest',encode(sha256(convert_to(content,'UTF8')),'hex')));
 if entitlement is null or entitlement->>'ok' is distinct from 'true' then return entitlement;end if;
 return jsonb_set(entitlement,'{data}',(entitlement->'data')||jsonb_build_object('content',content,'filename',case when k='contract' then 'LOYABLE-contrat-brouillon.txt' else 'LOYABLE-etat-des-lieux-brouillon.txt' end));
exception when data_exception or check_violation then return null;
end$gen$;

create function public.ly_n5_market_allocation_active(p_listing uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $market$
select exists(select 1 from public.ly_n5_market_allocation a join public.ly_n5_listing l on l.id=a.listing_id and l.partner join public.ly_bill_market_intent i on i.id=a.intent_id and i.org_id=l.org_id and i.status='confirmed' join public.ly_bill_market_payment p on p.intent_id=i.id and p.amount=i.amount join public.ly_auth_orgs o on o.id=l.org_id and o.active where a.listing_id=p_listing and a.expires_at>now() and not exists(select 1 from public.ly_bill_subscription s where s.org_id=l.org_id and s.administratively_suspended))
$market$;

create function public.ly_n5_market_allocate(p_actor uuid,p_listing uuid,p_intent uuid,p_event uuid,p_note text,p_manual_review boolean) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $market$
declare l public.ly_n5_listing%rowtype;i public.ly_bill_market_intent%rowtype;a public.ly_n5_market_allocation%rowtype;
begin
 if p_manual_review is distinct from true or p_event is null or length(trim(coalesce(p_note,''))) not between 10 and 500 or not exists(select 1 from public.ly_auth_accounts acct join public.ly_auth_operators op on op.account_id=acct.id and op.active join public.ly_auth_orgs o on o.id=acct.org_id and o.active where acct.id=p_actor and acct.role_code='support' and acct.active and not acct.reset_pending and not acct.password_change_required and acct.discovery_completed and acct.tour_completed) then return false;end if;
 select * into l from public.ly_n5_listing where id=p_listing and partner;
 if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||l.org_id::text,0));
 perform pg_advisory_xact_lock(237,2202);
 select * into l from public.ly_n5_listing where id=p_listing and partner for update;
 if not found or not public.ly_bill_free_active(l.org_id) then return false;end if;
 select * into a from public.ly_n5_market_allocation where listing_id=p_listing or event_id=p_event;
 if found then return a.listing_id=p_listing and a.event_id=p_event and a.intent_id=p_intent and a.actor=p_actor and a.note=trim(p_note) and public.ly_n5_market_allocation_active(p_listing);end if;
 if l.state not in ('draft','withdrawn') or not public.ly_n5_unit_available(l.unit_id,l.org_id) then return false;end if;
 select * into i from public.ly_bill_market_intent where id=p_intent and org_id=l.org_id and status='confirmed' for update;
 if not found or not exists(select 1 from public.ly_bill_market_payment p where p.intent_id=i.id and p.amount=i.amount) or (select count(*) from public.ly_n5_market_allocation x where x.intent_id=i.id)>=i.publications then return false;end if;
 insert into public.ly_n5_market_allocation(listing_id,intent_id,actor,event_id,expires_at,note) values(l.id,i.id,p_actor,p_event,now()+interval '2 months',trim(p_note));
 return true;
end$market$;

create or replace function public.ly_n5_listing_visible(p_listing uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $fn$
 select exists(select 1 from public.ly_n5_listing l join public.ly_auth_orgs o on o.id=l.org_id and o.active where l.id=p_listing and l.state='published' and (l.expires_at is null or l.expires_at>now()) and ((l.partner and (public.ly_bill_active(l.org_id) or public.ly_n5_market_allocation_active(l.id)) and public.ly_n5_unit_available(l.unit_id,l.org_id)) or (not l.partner and l.expires_at>now())))
$fn$;

create or replace function public.ly_n5_tenant_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $n5$
declare l record; existing public.ly_n5_maintenance_request%rowtype; eid uuid; ttl text; descr text; next_state text; cat text; urgency text; observed timestamptz; availability text; similar boolean;
begin
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants t on t.account_id=a.id and t.personal_org_id=a.org_id join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed))) then return null; end if;
 if p_operation='dossiers' then
  return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('lease_id',x.id,'membership_id',m.id,'unit',u.label,'landlord',o.name,'site',s.name,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'subscription_active',public.ly_bill_core_active(x.org_id),'maintenance_available',not public.ly_bill_free_enrolled(x.org_id),'closed',exists(select 1 from public.ly_property_lease_close c where c.lease_id=x.id)) order by x.id) from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where m.tenant_id=p_actor and m.state='active'),'[]'::jsonb));
 end if;
 if p_operation not in ('maintenance_create','maintenance_list','maintenance_similar') or jsonb_typeof(p_input) is distinct from 'object' then return null; end if;
 if coalesce(p_input->>'lease_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 select x.id,x.org_id,x.ends_on,x.starts_on into l from public.ly_property_lease x join public.ly_auth_tenant_memberships m on m.id=x.membership_id and m.landlord_org_id=x.org_id join public.ly_property_unit u on u.id=x.unit_id and u.org_id=x.org_id and u.site_id=m.site_id join public.ly_auth_sites s on s.id=m.site_id and s.org_id=x.org_id and s.active join public.ly_auth_orgs o on o.id=x.org_id and o.active where x.id=(p_input->>'lease_id')::uuid and m.tenant_id=p_actor and m.state='active';
 if not found then return null; end if;
 -- FREE grants tenant dossiers, never the maintenance network, even on suspended FREE.
 if public.ly_bill_free_enrolled(l.org_id) then return null;end if;
 if p_operation='maintenance_similar' then
  return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'state',r.state) order by r.created_at desc) from public.ly_n5_maintenance_request r where r.lease_id=l.id and r.tenant_id=p_actor and r.state<>'closed' and (lower(r.title)=lower(trim(p_input->>'title')) or (nullif(trim(p_input->>'category'),'') is not null and lower(r.category)=lower(trim(p_input->>'category'))))),'[]'::jsonb));
 end if;
 if p_operation='maintenance_list' then return jsonb_build_object('ok',true,'data',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'state',r.state,'created_at',r.created_at,'category',r.category,'perceived_urgency',r.perceived_urgency,'observed_at',r.observed_at,'access_availability',r.access_availability) order by r.created_at,r.id) from public.ly_n5_maintenance_request r where r.lease_id=l.id and r.org_id=l.org_id and r.tenant_id=p_actor),'[]'::jsonb)); end if;
 if l.starts_on>(now() at time zone 'Africa/Douala')::date or l.ends_on<(now() at time zone 'Africa/Douala')::date or exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id) then return null; end if;
 if coalesce(p_input->>'event_id','') !~ '^[0-9a-fA-F-]{36}$' then return null; end if;
 eid:=(p_input->>'event_id')::uuid; ttl:=trim(p_input->>'title'); descr:=trim(p_input->>'description');
 if ttl is null or descr is null or length(ttl) not between 1 and 120 or length(descr) not between 10 and 2000 then return null; end if;
 cat:=nullif(trim(p_input->>'category'),'');urgency:=nullif(p_input->>'perceived_urgency','');observed:=nullif(p_input->>'observed_at','')::timestamptz;availability:=nullif(trim(p_input->>'access_availability'),'');
 if length(cat)>120 or urgency not in ('low','normal','urgent','critical') or observed>now() or length(availability)>500 then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5:'||eid::text,0));
 select * into existing from public.ly_n5_maintenance_request where id=eid;
 if found then
  if existing.tenant_id<>p_actor or existing.lease_id<>l.id or existing.title<>ttl or existing.description<>descr or existing.category is distinct from cat or existing.perceived_urgency is distinct from urgency or existing.observed_at is distinct from observed or existing.access_availability is distinct from availability then return null; end if;
  return jsonb_build_object('ok',true,'id',existing.id,'state',existing.state);
 end if;
 next_state:=case when public.ly_bill_active(l.org_id) then 'received' else 'awaiting_landlord_reactivation' end;
 insert into public.ly_n5_maintenance_request(id,org_id,lease_id,tenant_id,title,description,state,category,perceived_urgency,observed_at,access_availability) values(eid,l.org_id,l.id,p_actor,ttl,descr,next_state,cat,urgency,observed,availability);
 return jsonb_build_object('ok',true,'id',eid,'state',next_state);
exception when data_exception or check_violation then return null;
end $n5$;

create or replace function public.ly_n5_application(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $fn$
declare role text; eid uuid; rid uuid; site uuid; r record; old public.ly_n5_app_event%rowtype; result jsonb; rows jsonb; nxt text; amount bigint; since date; until_date date;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select a.role_code into role from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.account_id=a.id and d.id=p_device and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed));
 if not found then return null;end if;
 if p_operation='n5_marketplace_search' and role in ('owner','manager','tenant','publisher','support') then return public.ly_n5_market_search(p);end if;
 if p_operation='n5_listing_list' and role='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'description',l.description,'city',l.city,'neighborhood',l.neighborhood,'property_type',l.property_type,'rent',l.rent,'unit_id',l.unit_id,'state',l.state,'revision',l.revision,'updated_at',l.updated_at,'withdrawal_reason',l.withdrawal_reason,'caution',l.caution,'advance_months',l.advance_months,'gps_lat',l.gps_lat,'gps_lon',l.gps_lon,'gps_mode',l.gps_mode,'gps_accuracy',l.gps_accuracy,'gps_confirmed_at',l.gps_confirmed_at,'public_phone',l.public_phone,'public_whatsapp',l.public_whatsapp,'available',public.ly_n5_unit_available(l.unit_id,p_org),'visibility',case when public.ly_n5_listing_visible(l.id) then 'visible' else 'hidden' end,'publication_access',case when public.ly_bill_active(p_org) then 'management_active' when public.ly_n5_market_allocation_active(l.id) then 'paid_allocation' when public.ly_bill_free_active(p_org) then 'payment_required' else 'publication_unavailable' end) order by l.created_at desc,l.id),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and l.partner;return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_assisted_listing_list' and role in ('publisher','support') then
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'city',l.city,'state',l.state,'expires_at',l.expires_at) order by l.created_at desc),'[]'::jsonb) into rows from public.ly_n5_listing l where l.org_id=p_org and not l.partner and (l.actor=p_actor or role='support' and exists(select 1 from public.ly_auth_operators o where o.account_id=p_actor and o.active));return jsonb_build_object('rows',rows);
 end if;
 if role in ('owner','manager','concierge') and not public.ly_bill_active(p_org) and not (role='owner' and public.ly_bill_free_active(p_org) and p_operation in ('n5_listing_create','n5_listing_configure','n5_listing_edit','n5_listing_publish','n5_listing_withdraw','n5_listing_stats')) then return null;end if;
 if p_operation='n5_listing_stats' and role='owner' then
  rid:=(p->>'record_id')::uuid;since:=coalesce((p->>'from')::date,(now() at time zone 'Africa/Douala')::date-29);until_date:=coalesce((p->>'to')::date,(now() at time zone 'Africa/Douala')::date);
  if since>until_date or until_date-since>366 or not exists(select 1 from public.ly_n5_listing where id=rid and org_id=p_org and partner) then return null;end if;
  with days as (select since+i as day from generate_series(0,until_date-since)i),counts as (select (v.viewed_at at time zone 'Africa/Douala')::date as day,count(*) as views from public.ly_n5_listing_view v where v.listing_id=rid and v.viewed_at>=since::timestamp at time zone 'Africa/Douala' and v.viewed_at<(until_date+1)::timestamp at time zone 'Africa/Douala' group by 1)
  select jsonb_build_object('from',since,'to',until_date,'views',coalesce(sum(c.views),0),'daily',jsonb_agg(jsonb_build_object('day',d.day,'views',coalesce(c.views,0)) order by d.day),'metric','detail_views_not_unique_visitors') into result from days d left join counts c on c.day=d.day;
  return result;
 end if;
 if p_operation='n5_assisted_listing_settlements' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'external_landlord_ref',z.external_landlord_ref,'payment_reference',z.payment_reference,'amount',z.amount,'approved_publications',z.approved_publications,'declared_on',z.declared_on,'channel',z.channel) order by z.created_at desc),'[]'::jsonb) into rows from public.ly_n5_assisted_settlement z where z.org_id=p_org;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_provider_search' and role in ('owner','manager') then
 select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) into rows from (select pr.id,pr.name,pr.category,pr.city,pr.neighborhood,pr.specialty,case when pr.available then 'declared_available' else 'unknown' end as availability,dist.km as distance_km from public.ly_n5_provider pr left join public.ly_n5_locality loc on loc.city=pr.city and loc.neighborhood=pr.neighborhood cross join lateral (select public.ly_n5_approx_distance(p,loc.latitude,loc.longitude) as km) dist where pr.active and pr.available and (nullif(p->>'category','') is null or pr.category=p->>'category') and (nullif(p->>'city','') is null or lower(pr.city)=lower(p->>'city')) and (nullif(p->>'neighborhood','') is null or lower(pr.neighborhood)=lower(p->>'neighborhood')) and (nullif(p->>'specialty','') is null or lower(pr.specialty)=lower(p->>'specialty')) and nullif(p->>'available_on','') is null and (nullif(p->>'radius_km','') is null or dist.km<=case when p->>'radius_km' ~ '^[0-9]{1,3}$' then (p->>'radius_km')::numeric else -1 end) order by dist.km nulls last,pr.name,pr.id limit 100) v;
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_maintenance_inbox' and role in ('owner','manager','concierge') then
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'unit',u.label,'description',m.description,'state',m.state,'priority',m.priority,'category',m.category,'perceived_urgency',m.perceived_urgency,'observed_at',m.observed_at,'access_availability',m.access_availability,'quote_amount',(select q.amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1),'quote_id',(select q.id from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where mi.request_id=m.id and q.state='submitted' order by q.received_at desc limit 1)) order by m.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 where m.org_id=p_org and (role='owner' or role='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false) or role='concierge' and m.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=u.site_id));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_mission_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',mi.id,'title',m.title,'category',mi.category,'city',mi.city,'state',mi.state,'acknowledged_at',mi.acknowledged_at) order by mi.created_at desc),'[]'::jsonb) into rows
 from public.ly_n5_mission mi join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_conversation_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',m.title,'state',mi.state,'last_message',(select msg.body from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'last_message_state',(select msg.state from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc limit 1),'messages',coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (select msg.id,msg.body,msg.state,msg.created_at,case when msg.actor is null then 'provider' else 'landlord' end as author_role from public.ly_n5_message msg where msg.conversation_id=c.id order by msg.created_at desc,msg.id desc limit 100) z),'[]'::jsonb),'unread_count',(select count(*) from public.ly_n5_message msg where msg.conversation_id=c.id and msg.actor is null and msg.created_at>coalesce((select mr.read_at from public.ly_n5_message_read mr where mr.conversation_id=c.id and mr.actor=p_actor),'-infinity'::timestamptz))) order by c.authorized_at desc),'[]'::jsonb) into rows
 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where mi.org_id=p_org and c.active and mi.state='accepted' and (role='owner' or public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',false));
 return jsonb_build_object('rows',rows);
 end if;
 if p_operation='n5_camera_list' and role in ('owner','manager') then
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.camera_id,'site',st.name,'state',c.state,'last_seen_at',c.last_seen_at) order by c.created_at desc),'[]'::jsonb) into rows from public.ly_n5_camera_link c join public.ly_auth_sites st on st.id=c.site_id and st.org_id=c.org_id and st.active where c.org_id=p_org and (role='owner' or (c.state<>'revoked' and exists(select 1 from public.ly_n5_camera_grant g join public.ly_auth_scopes sc on sc.account_id=g.account_id and sc.org_id=c.org_id and sc.site_id=c.site_id where g.link_id=c.id and g.account_id=p_actor and g.active)));
 return jsonb_build_object('rows',rows);
 end if;
 if p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 eid:=(p->>'event_id')::uuid;rid:=nullif(p->>'record_id','')::uuid;if eid is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-n5-app:'||p_org::text,0));
 select * into old from public.ly_n5_app_event where id=eid;
 if found then
  if old.org_id<>p_org or old.actor<>p_actor or old.operation<>p_operation or old.input<>p then return null;end if;
  -- Replay is not an authorization grant: check current relationship and scope before returning the historical receipt.
  if p_operation in ('n5_message_send','n5_message_read') then
   select u.site_id into site from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
   if not found or role not in ('owner','manager') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,site,'supervision',true) then return null;end if;
  elsif p_operation like 'n5_maintenance_%' or p_operation='n5_mission_draft' then
   select m.assignee_id,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=case when p_operation='n5_mission_draft' then (p->>'request_id')::uuid else rid end and m.org_id=p_org;
   if not found or role not in ('owner','manager','concierge') or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
   if role='concierge' and (r.assignee_id is distinct from p_actor or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify') or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=r.site_id)) then return null;end if;
   if p_operation in ('n5_maintenance_close','n5_maintenance_rework','n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role<>'owner' then return null;end if;
  elsif p_operation like 'n5_assisted_listing_%' then
   if role not in ('publisher','support') or p_operation in ('n5_assisted_listing_declare_payment','n5_assisted_listing_activate') and (role<>'support' or not exists(select 1 from public.ly_auth_operators where account_id=p_actor and active)) then return null;end if;
  elsif role<>'owner' then return null;
  end if;
  if p_operation='n5_listing_publish' and not public.ly_n5_listing_visible(rid) then return null;end if;
  return old.result;
 end if;
 if p_operation='n5_listing_create' and role='owner' then
 if not exists(select 1 from public.ly_property_unit u join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where u.id=(p->>'unit_id')::uuid and u.org_id=p_org) then return null;end if;
 insert into public.ly_n5_listing(id,org_id,unit_id,actor,title,description,city,neighborhood,property_type,rent,partner,state) values(eid,p_org,(p->>'unit_id')::uuid,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,true,'draft');nxt:='draft';
 elsif p_operation='n5_listing_configure' and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if coalesce(p->>'expected_revision','') !~ '^[0-9]{1,9}$' or (p->>'expected_revision')::integer<>r.revision or p->'location_confirmed' is distinct from 'true'::jsonb or p->>'gps_mode' is null or p->>'gps_mode' not in ('exact','approx') or p->>'gps_lat' is null or p->>'gps_lon' is null or p->>'caution' is null or p->>'advance_months' is null then return null;end if;
 if nullif(p->>'phone','') is not null and p->'phone_consent' is distinct from 'true'::jsonb or nullif(p->>'whatsapp','') is not null and p->'whatsapp_consent' is distinct from 'true'::jsonb then return null;end if;
 update public.ly_n5_listing set caution=(p->>'caution')::bigint,advance_months=(p->>'advance_months')::integer,gps_lat=(p->>'gps_lat')::numeric,gps_lon=(p->>'gps_lon')::numeric,gps_mode=p->>'gps_mode',gps_accuracy=(p->>'gps_accuracy')::numeric,gps_confirmed_at=now(),public_phone=nullif(p->>'phone',''),public_whatsapp=nullif(p->>'whatsapp',''),revision=revision+1,updated_at=clock_timestamp() where id=rid;
 nxt:=r.state;
 elsif p_operation='n5_listing_edit' and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if coalesce(p->>'expected_revision','') !~ '^[0-9]{1,9}$' or (p->>'expected_revision')::integer<>r.revision or not (p ?| array['title','description','city','neighborhood','property_type','rent']) or p ?| array['unit_id','org_id','actor','partner','state','expires_at','duration_days','external_landlord_ref'] then return null;end if;
 update public.ly_n5_listing set title=case when p ? 'title' then trim(p->>'title') else title end,description=case when p ? 'description' then trim(p->>'description') else description end,city=case when p ? 'city' then trim(p->>'city') else city end,neighborhood=case when p ? 'neighborhood' then trim(p->>'neighborhood') else neighborhood end,property_type=case when p ? 'property_type' then trim(p->>'property_type') else property_type end,rent=case when p ? 'rent' then (p->>'rent')::bigint else rent end,revision=revision+1,updated_at=clock_timestamp() where id=rid;
 nxt:=r.state;
 elsif p_operation in ('n5_listing_publish','n5_listing_withdraw') and role='owner' then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and partner for update;if not found then return null;end if;
 if p_operation='n5_listing_publish' and ((not public.ly_bill_active(p_org) and not public.ly_n5_market_allocation_active(rid)) or not public.ly_n5_unit_available(r.unit_id,p_org) or (r.expires_at is not null and r.expires_at<=now()) or exists(select 1 from public.ly_n5_listing l where l.org_id=p_org and l.unit_id=r.unit_id and l.partner and l.state='published' and l.id<>rid)) then return null;end if;
 nxt:=case when p_operation='n5_listing_publish' then 'published' else 'withdrawn' end;update public.ly_n5_listing set state=nxt,withdrawal_reason=case when nxt='withdrawn' then 'voluntary' end,revision=revision+1,updated_at=clock_timestamp() where id=rid and state<>nxt;
 elsif p_operation='n5_assisted_listing_create' and role in ('publisher','support') then
 insert into public.ly_n5_listing(id,org_id,actor,title,description,city,neighborhood,property_type,rent,partner,state,duration_days) values(eid,p_org,p_actor,trim(p->>'title'),trim(p->>'description'),trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),coalesce(trim(p->>'property_type'),''),(p->>'rent')::bigint,false,'draft',(p->>'duration_days')::integer);nxt:='draft';
 elsif p_operation='n5_assisted_listing_declare_payment' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 if (p->>'declared_on')::date>(now() at time zone 'Africa/Douala')::date then return null;end if;
 insert into public.ly_n5_assisted_settlement(id,org_id,external_landlord_ref,payment_reference,amount,approved_publications,declared_on,channel,declared_by,validation_note) values(eid,p_org,trim(p->>'external_landlord_ref'),trim(p->>'payment_reference'),(p->>'amount')::bigint,(p->>'approved_publications')::integer,(p->>'declared_on')::date,p->>'channel',p_actor,trim(p->>'note'));nxt:='external_payment_declared';
 elsif p_operation='n5_assisted_listing_activate' and role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active) then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and not partner for update;
 if not found or not (r.state='under_review' or r.state='published' and r.expires_at<=now()) or r.rent is null then return null;end if;
 if r.external_landlord_ref is not null and r.external_landlord_ref is distinct from trim(p->>'external_landlord_ref') then return null;end if;
 if not exists(select 1 from public.ly_n5_assisted_settlement z where z.id=(p->>'settlement_id')::uuid and z.org_id=p_org and z.external_landlord_ref=trim(p->>'external_landlord_ref') and z.approved_publications>(select count(*) from public.ly_n5_assisted_activation a where a.settlement_id=z.id)) then return null;end if;
 -- Explicit human attestation is required. This does not implement the undecided six-listing counting or renewal tariff.
 if p->'manual_tariff_review' is distinct from 'true'::jsonb then return null;end if;
 insert into public.ly_n5_assisted_activation(id,listing_id,settlement_id,actor,started_at,expires_at,note) values(eid,rid,(p->>'settlement_id')::uuid,p_actor,now(),now()+interval '2 months',trim(p->>'note'));
 update public.ly_n5_listing set state='published',external_landlord_ref=trim(p->>'external_landlord_ref'),expires_at=now()+interval '2 months' where id=rid;nxt:='published';
 elsif p_operation in ('n5_assisted_listing_submit','n5_assisted_listing_withdraw') and role in ('publisher','support') then
 select * into r from public.ly_n5_listing where id=rid and org_id=p_org and not partner and (actor=p_actor or role='support' and exists(select 1 from public.ly_auth_operators where account_id=p_actor and active)) for update;if not found then return null;end if;
 if p_operation='n5_assisted_listing_submit' and r.state not in ('draft','withdrawn') then return null;end if;
 nxt:=case when p_operation='n5_assisted_listing_submit' then 'under_review' else 'withdrawn' end;update public.ly_n5_listing set state=nxt where id=rid;
 elsif p_operation in ('n5_maintenance_triage','n5_maintenance_clarify','n5_maintenance_assign','n5_maintenance_start','n5_maintenance_complete','n5_maintenance_quote_approve','n5_maintenance_quote_revise','n5_maintenance_rework','n5_maintenance_close') and role in ('owner','manager','concierge') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active where m.id=rid and m.org_id=p_org for update of m;
 if not found then return null;end if;
 if role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if role='concierge' and (r.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes where account_id=p_actor and org_id=p_org and site_id=r.site_id) or p_operation not in ('n5_maintenance_start','n5_maintenance_complete','n5_maintenance_clarify')) then return null;end if;
 if length(trim(coalesce(p->>'note',''))) not between 3 and 500 then return null;end if;
 if p_operation='n5_maintenance_triage' and r.state in ('received','awaiting_landlord_reactivation','clarification_requested') and p->>'priority' in ('low','normal','urgent','critical') then nxt:='qualified';update public.ly_n5_maintenance_request set priority=p->>'priority' where id=rid;
 elsif p_operation='n5_maintenance_clarify' and r.state in ('received','qualified','assigned') then nxt:='clarification_requested';
 elsif p_operation='n5_maintenance_assign' and r.state in ('qualified','assigned','rework_requested') and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'assignee_id')::uuid and a.org_id=p_org and a.active and a.role_code in ('manager','concierge') and sc.site_id=r.site_id) then nxt:='assigned';update public.ly_n5_maintenance_request set assignee_id=(p->>'assignee_id')::uuid where id=rid;
 elsif p_operation='n5_maintenance_start' and r.state in ('assigned','rework_requested') and r.assignee_id is not null and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused')) then nxt:='in_progress';
 elsif p_operation='n5_maintenance_complete' and r.state='in_progress' then nxt:='work_completed';
 elsif p_operation='n5_maintenance_rework' and r.state='work_completed' and role='owner' then nxt:='rework_requested';
 elsif p_operation='n5_maintenance_close' and r.state='work_completed' and role='owner' and not exists(select 1 from public.ly_n5_mission mi where mi.request_id=rid and mi.state not in ('draft','withdrawn','refused','completed')) then nxt:='closed';
 elsif p_operation in ('n5_maintenance_quote_approve','n5_maintenance_quote_revise') and role='owner' and r.state not in ('closed','received','awaiting_landlord_reactivation') then
 select q.amount into amount from public.ly_n5_quote q join public.ly_n5_mission mi on mi.id=q.mission_id where q.id=(p->>'quote_id')::uuid and mi.request_id=rid and mi.org_id=p_org and mi.state='accepted' and q.state='submitted' and q.version is null and q.valid_until>now() for update of q;if not found then return null;end if;
 update public.ly_n5_quote set state=case when p_operation='n5_maintenance_quote_approve' then 'approved' else 'revision_requested' end where id=(p->>'quote_id')::uuid;nxt:=r.state;
 else return null;end if;
 update public.ly_n5_maintenance_request set state=nxt where id=rid;
 elsif p_operation='n5_mission_draft' and role in ('owner','manager') then
 select m.*,u.site_id into r from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=(p->>'request_id')::uuid and m.org_id=p_org and m.state='qualified';if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 insert into public.ly_n5_mission(id,org_id,request_id,category,city,neighborhood,description,state) values(eid,p_org,r.id,p->>'category',trim(p->>'city'),coalesce(trim(p->>'neighborhood'),''),trim(p->>'description'),'draft');nxt:='draft';
 elsif p_operation in ('n5_mission_invite','n5_mission_publish','n5_mission_withdraw') and role='owner' then
 select * into r from public.ly_n5_mission where id=rid and org_id=p_org for update;if not found or r.state not in ('draft','pending_transmission') then return null;end if;
 if p_operation='n5_mission_invite' then if r.state<>'draft' or not exists(select 1 from public.ly_n5_provider v where v.id=(p->>'provider_id')::uuid and v.active and v.available and v.category=r.category and lower(v.city)=lower(r.city)) then return null;end if;update public.ly_n5_mission set provider_id=(p->>'provider_id')::uuid,mode='direct' where id=rid;
 elsif p_operation='n5_mission_publish' then if r.state<>'draft' then return null;end if;update public.ly_n5_mission set mode='network' where id=rid;end if;
 nxt:=case when p_operation='n5_mission_withdraw' then 'withdrawn' else 'pending_transmission' end;update public.ly_n5_mission set state=nxt where id=rid;
 elsif p_operation in ('n5_message_send','n5_message_read') and role in ('owner','manager') then
 select c.id,u.site_id into r from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=rid and c.active and mi.state='accepted' and mi.org_id=p_org;
 if not found or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,r.site_id,'supervision',true) then return null;end if;
 if p_operation='n5_message_send' then insert into public.ly_n5_message(id,conversation_id,actor,body,state) values(eid,rid,p_actor,trim(p->>'message'),'pending_transmission');nxt:='pending_transmission';else insert into public.ly_n5_message_read values(rid,p_actor,now()) on conflict(conversation_id,actor) do update set read_at=excluded.read_at;nxt:='read_locally';end if;
 elsif p_operation='n5_camera_link' and role='owner' then
 site:=(p->>'site_id')::uuid;if not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
 if exists(select 1 from public.ly_n5_camera_link where org_id=p_org and site_id=site and camera_id=(p->>'camera_id')::uuid and state<>'revoked') then return null;end if;
 insert into public.ly_n5_camera_link(id,org_id,site_id,camera_id,actor,state) values(eid,p_org,site,(p->>'camera_id')::uuid,p_actor,'pending_verification');nxt:='pending_verification';
 elsif p_operation in ('n5_camera_grant','n5_camera_revoke_grant') and role='owner' then
 select * into r from public.ly_n5_camera_link where id=rid and org_id=p_org and state<>'revoked' for update;
 if not found or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id where a.id=(p->>'account_id')::uuid and a.org_id=p_org and a.role_code='manager' and a.active and sc.site_id=r.site_id) then return null;end if;
 if p_operation='n5_camera_grant' then
  insert into public.ly_n5_camera_grant(link_id,account_id,granted_by,active) values(rid,(p->>'account_id')::uuid,p_actor,true) on conflict(link_id,account_id) do update set active=true,granted_by=excluded.granted_by,granted_at=now();nxt:='access_granted';
 else
  update public.ly_n5_camera_grant set active=false where link_id=rid and account_id=(p->>'account_id')::uuid and active;if not found then return null;end if;nxt:='access_revoked';
 end if;
 elsif p_operation='n5_camera_unlink' and role='owner' then
 update public.ly_n5_camera_link set state='revoked' where id=rid and org_id=p_org and state<>'revoked';if not found then return null;end if;update public.ly_n5_camera_grant set active=false where link_id=rid;nxt:='revoked';
 else return null;end if;
 result:=jsonb_build_object('id',coalesce(rid,eid),'state',nxt);
 if p_operation in ('n5_listing_create','n5_listing_edit','n5_listing_configure','n5_listing_publish','n5_listing_withdraw') then result:=result||jsonb_build_object('revision',(select revision from public.ly_n5_listing where id=coalesce(rid,eid)));end if;
 insert into public.ly_n5_app_event values(eid,p_org,p_actor,p_operation,p,result,now());return result;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $fn$;

create or replace function public.ly_n6_attachment_access(p_actor uuid,p_org uuid,p_kind text,p_object uuid,p_write boolean) returns boolean language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare a public.ly_auth_accounts; q record;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and org_id=p_org and active;if not found then return false;end if;
 if p_kind='listing_photo' then
 return exists(select 1 from public.ly_n5_listing l where l.id=p_object and l.org_id=p_org and ((l.partner and a.role_code='owner' and (public.ly_bill_active(p_org) or public.ly_bill_free_active(p_org))) or (not l.partner and (a.role_code='publisher' and l.actor=p_actor or public.ly_n6_operator(p_actor)))));
 elsif p_kind='maintenance_proof' then
 select m.tenant_id,m.assignee_id,m.org_id,m.state,l.membership_id,u.site_id into q from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where m.id=p_object;if not found then return false;end if;
 return not public.ly_bill_free_enrolled(q.org_id) and (not p_write or q.state<>'closed') and ((a.role_code='tenant' and q.tenant_id=p_actor and exists(select 1 from public.ly_auth_tenant_memberships t where t.id=q.membership_id and t.tenant_id=p_actor and t.state='active')) or (q.org_id=p_org and public.ly_bill_active(p_org) and (a.role_code='owner' or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,q.site_id,'supervision',p_write) or a.role_code='concierge' and q.assignee_id=p_actor and exists(select 1 from public.ly_auth_scopes s where s.account_id=p_actor and s.org_id=p_org and s.site_id=q.site_id))));
 elsif p_kind='message_attachment' then
 return exists(select 1 from public.ly_n5_conversation c join public.ly_n5_mission mi on mi.id=c.mission_id and mi.provider_id=c.provider_id join public.ly_n5_maintenance_request m on m.id=mi.request_id and m.org_id=mi.org_id join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id where c.id=p_object and c.active and mi.state='accepted' and mi.org_id=p_org and public.ly_bill_active(p_org) and (a.role_code='owner' or a.role_code='manager' and public.ly_arch_manager_access(p_actor,p_org,u.site_id,'supervision',p_write)));
 elsif p_kind='support_attachment' then
 return exists(select 1 from public.ly_n6_ticket t where t.id=p_object and (not p_write or t.state<>'closed') and (t.requester=p_actor or t.assigned_to=p_actor and public.ly_n6_operator(p_actor)));
 end if;return false;
end $f$;

create or replace function public.ly_n6_maintenance_followup(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare q record; role text; req uuid; eid uuid; k text; note text; start_time timestamptz; end_time timestamptz; old public.ly_n6_maintenance_followup; latest public.ly_n6_maintenance_followup; rows jsonb; offst integer; today date:=(now() at time zone 'Africa/Douala')::date;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
 select role_code into role from public.ly_auth_accounts where id=p_actor;
 req:=(p->>'request_id')::uuid;
 select m.id,m.org_id,m.tenant_id,m.state,m.assignee_id,l.membership_id,l.starts_on,l.ends_on,u.site_id into q
 from public.ly_n5_maintenance_request m join public.ly_property_lease l on l.id=m.lease_id and l.org_id=m.org_id
 join public.ly_property_unit u on u.id=l.unit_id and u.org_id=l.org_id join public.ly_auth_sites st on st.id=u.site_id and st.org_id=u.org_id and st.active
 join public.ly_auth_orgs o on o.id=m.org_id and o.active where m.id=req for update of m;
 if not found then return null;end if;
 if public.ly_bill_free_enrolled(q.org_id) then return null;end if;
 if role='tenant' then
  if q.tenant_id<>p_actor or not exists(select 1 from public.ly_auth_personal_tenants t where t.account_id=p_actor and t.personal_org_id=p_org)
  or not exists(select 1 from public.ly_auth_tenant_memberships m where m.id=q.membership_id and m.tenant_id=p_actor and m.landlord_org_id=q.org_id and m.site_id=q.site_id and m.state='active') then return null;end if;
 elsif role in ('owner','manager','concierge') then
  if q.org_id<>p_org or not public.ly_bill_active(p_org) or role='manager' and not public.ly_arch_manager_access(p_actor,p_org,q.site_id,'supervision',p_op<>'n6_maintenance_history')
   or role='concierge' and (q.assignee_id is distinct from p_actor or not exists(select 1 from public.ly_auth_scopes sc where sc.account_id=p_actor and sc.org_id=p_org and sc.site_id=q.site_id)) then return null;end if;
 else return null;end if;
 if p_op='n6_maintenance_history' then
  offst:=coalesce((p->>'offset')::integer,0);if offst not between 0 and 10000 then return null;end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into rows from
   (select id,kind,body,starts_at,ends_at,created_at,case when role<>'tenant' then input->>'attachment_id' end as attachment_id from public.ly_n6_maintenance_followup f where f.request_id=req and (role<>'tenant' or f.kind not in ('internal_note','work_step','proof_before','proof_during','proof_after')) order by created_at desc,id limit 100 offset offst) x;
  return jsonb_build_object('rows',rows,'state',q.state);
 end if;
 if p_op<>'n6_maintenance_followup_add' or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 k:=p->>'kind';eid:=(p->>'event_id')::uuid;note:=trim(p->>'body');
 if eid is null or k is null or note is null or length(note) not between 3 and 2000 then return null;end if;
 if role='tenant' then
  if k<>'clarification_reply' or today not between q.starts_on and q.ends_on or exists(select 1 from public.ly_property_lease_close c join public.ly_n5_maintenance_request m on m.lease_id=c.lease_id where m.id=req) then return null;end if;
 elsif role='concierge' and k not in ('clarification_request','internal_note','work_step','proof_before','proof_during','proof_after') then return null;
 elsif role='manager' and k='tenant_report' then return null;end if;
 if role<>'tenant' and k not in ('clarification_request','internal_note','visit','visit_cancel','tenant_report','work_step','proof_before','proof_during','proof_after') then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-maintenance-followup:'||eid::text,0));
 select * into old from public.ly_n6_maintenance_followup where id=eid;
 if found then
  if old.actor<>p_actor or old.request_id<>req or old.input<>p then return null;end if;
  return jsonb_build_object('id',eid,'kind',old.kind);
 end if;
 if k='tenant_report' then
  if role<>'owner' or q.state<>'closed' then return null;end if;
 elsif q.state='closed' then return null;
 elsif k='clarification_request' then
  if q.state<>'clarification_requested' then return null;end if;
 elsif k='clarification_reply' then
  if q.state<>'clarification_requested' then return null;end if;
 elsif k='work_step' then
  if q.state not in ('in_progress','rework_requested') then return null;end if;
 elsif k in ('proof_before','proof_during','proof_after') then
  if (k='proof_before' and q.state not in ('qualified','assigned','rework_requested')) or (k='proof_during' and q.state<>'in_progress') or (k='proof_after' and q.state not in ('in_progress','work_completed')) then return null;end if;
  if not exists(select 1 from public.ly_n6_media m where m.id=(p->>'attachment_id')::uuid and m.object_id=req and m.org_id=q.org_id and m.kind='maintenance_proof' and not m.withdrawn) then return null;end if;
 elsif k in ('visit','visit_cancel') then
  if q.state not in ('qualified','assigned','in_progress','rework_requested') then return null;end if;
  select * into latest from public.ly_n6_maintenance_followup where request_id=req and kind in ('visit','visit_cancel') order by created_at desc,id limit 1;
  if k='visit_cancel' then
   if not found or latest.kind<>'visit' then return null;end if;
  else
   start_time:=(p->>'starts_at')::timestamptz;end_time:=(p->>'ends_at')::timestamptz;
   if start_time is null or end_time is null or start_time<now() or end_time<=start_time then return null;end if;
   if found and latest.kind='visit' and latest.ends_at>now() then return null;end if;
  end if;
 end if;
 insert into public.ly_n6_maintenance_followup(id,request_id,actor,kind,body,starts_at,ends_at,input) values(eid,req,p_actor,k,note,start_time,end_time,p);
 if k in ('clarification_request','visit','visit_cancel','tenant_report') then
  perform public.ly_n6_emit(eid,q.org_id,'maintenance.updated',req,q.site_id,q.assignee_id,q.membership_id,'supervision',array['tenant']);
 elsif k='clarification_reply' then
  perform public.ly_n6_emit(eid,q.org_id,'maintenance.updated',req,q.site_id,q.assignee_id,q.membership_id,'supervision',array['owner','manager','assigned']);
 end if;
 return jsonb_build_object('id',eid,'kind',k);
exception when data_exception or check_violation or not_null_violation or foreign_key_violation or unique_violation then return null;
end $f$;

create or replace function public.ly_n6_market_owner(p_actor uuid,p_org uuid,p_device uuid,p_op text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare v public.ly_n6_market_proposal; l public.ly_n5_listing; r jsonb; decision text;
begin
 if not public.ly_n6_account(p_actor,p_org,p_device) or not public.ly_bill_core_active(p_org) or not exists(select 1 from public.ly_auth_accounts where id=p_actor and org_id=p_org and role_code='owner') then return null;end if;
 if p_op='n6_market_proposals' then
  update public.ly_n6_market_proposal x set state=case when x.expires_at<=now() then 'expired' else 'unavailable' end where x.org_id=p_org and x.state='pending' and (x.expires_at<=now() or exists(select 1 from public.ly_n5_listing listing_row where listing_row.id=x.listing_id and not public.ly_n5_listing_visible(listing_row.id)));
  select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb)) into r from (select id,listing_id,listing_title,city,neighborhood,initial_rent,caution,initial_advance,full_name,age,profession,occupants,rent,advance_months,whatsapp,expires_at,state from public.ly_n6_market_proposal where org_id=p_org order by created_at desc,id limit 100)z;return r;
 end if;
 if p_op<>'n6_market_decide' or p->'confirmed' is distinct from 'true'::jsonb then return null;end if;
 decision:=p->>'decision';if decision is null or decision not in ('interested','declined') then return null;end if;
 select * into v from public.ly_n6_market_proposal where id=(p->>'id')::uuid and org_id=p_org;if not found then return null;end if;
 select * into l from public.ly_n5_listing where id=v.listing_id and org_id=p_org for update;if not found then return null;end if;
 select * into v from public.ly_n6_market_proposal where id=v.id and org_id=p_org for update;if not found then return null;end if;
 if v.state=decision and v.decision_actor=p_actor then return jsonb_build_object('id',v.id,'state',v.state);end if;
 if v.state<>'pending' or v.expires_at<=now() or not public.ly_n5_listing_visible(l.id) then return null;end if;
 update public.ly_n6_market_proposal set state=decision,decision_at=now(),decision_actor=p_actor where id=v.id;
 return jsonb_build_object('id',v.id,'state',decision);
exception when data_exception or check_violation then return null;
end $f$;
create trigger ly_free_unit_quota before insert or update on public.ly_property_unit for each row execute function public.ly_bill_free_quota_guard();
create trigger ly_free_tenant_quota before insert or update on public.ly_auth_tenant_memberships for each row execute function public.ly_bill_free_quota_guard();
create trigger ly_free_site_quota before insert or update on public.ly_auth_sites for each row execute function public.ly_bill_free_quota_guard();
revoke all on function public.ly_arch_premium_allowed(uuid),public.ly_bill_free_activate(uuid,uuid),public.ly_bill_free_quota_guard(),public.ly_property_draft_allowance(uuid,uuid,uuid,text,jsonb),public.ly_property_draft_generate(uuid,uuid,uuid,jsonb),public.ly_n5_market_allocation_active(uuid),public.ly_n5_market_allocate(uuid,uuid,uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.ly_arch_premium_allowed(uuid),public.ly_bill_free_activate(uuid,uuid),public.ly_bill_free_quota_guard(),public.ly_property_draft_allowance(uuid,uuid,uuid,text,jsonb),public.ly_property_draft_generate(uuid,uuid,uuid,jsonb),public.ly_n5_market_allocation_active(uuid),public.ly_n5_market_allocate(uuid,uuid,uuid,uuid,text,boolean) to service_role;
do $verify$ begin
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_setup_open','ly_auth_tenant_invite','ly_auth_tenant_transition','ly_property_workspace','ly_property_bulk','ly_arch_workspace','ly_arch_associate_enabled','ly_n5_tenant_workspace','ly_n5_listing_visible','ly_n5_application','ly_n6_attachment_access','ly_n6_maintenance_followup','ly_n6_market_owner','ly_arch_premium_allowed','ly_bill_free_activate','ly_bill_free_quota_guard','ly_property_draft_allowance','ly_property_draft_generate','ly_n5_market_allocation_active','ly_n5_market_allocate') and not p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>20 then raise exception 'LOYABLE rights ACL';end if;
 if (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('ly_property_draft_grant','ly_n5_market_allocation') and c.relrowsecurity and not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') and has_table_privilege('service_role',c.oid,'SELECT') and has_table_privilege('service_role',c.oid,'INSERT'))<>2 then raise exception 'LOYABLE rights registry ACL';end if;
 if (select count(*) from pg_trigger where tgname in ('ly_free_unit_quota','ly_free_tenant_quota','ly_free_site_quota') and tgenabled='O')<>3 then raise exception 'LOYABLE quota trigger missing';end if;
 if public.ly_bill_free_activate(null,null) is distinct from false or public.ly_arch_premium_allowed(null) is distinct from false or public.ly_n5_market_allocation_active(null) is distinct from false or public.ly_n5_market_allocate(null,null,null,null,null,false) is distinct from false or public.ly_property_draft_allowance(null,null,null,'draft_allowance','{}') is not null or public.ly_property_draft_generate(null,null,null,'{}') is not null then raise exception 'LOYABLE rights denial regression';end if;
end $verify$;
do $hosted_fixture$declare o uuid:=gen_random_uuid();a uuid:=gen_random_uuid();au uuid:=gen_random_uuid();st uuid:=gen_random_uuid();dev uuid:=gen_random_uuid();unit uuid:=gen_random_uuid();t uuid;tu uuid;po uuid;members uuid[]:='{}';people uuid[]:='{}';m uuid;i int;rejected boolean;inp jsonb;lease uuid:=gen_random_uuid();due uuid:=gen_random_uuid();q uuid; suffix text:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
begin
 begin
 insert into auth.users(id) values(au);
 insert into public.ly_auth_orgs(id,name) values(o,'Free fixture');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(a,au,'LY-F'||suffix,lower('free-'||suffix)||'@example.invalid',o,'Free fixture','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(dev,a,gen_random_uuid(),gen_random_uuid(),'free-fixture');
 if not public.ly_bill_setup_open(o) or public.ly_arch_workspace(a,o,dev,'architecture_status','{}')->>'ok' is distinct from 'true' then raise exception 'legacy setup unavailable';end if;
 if public.ly_bill_free_activate(gen_random_uuid(),o) then raise exception 'FREE foreign activation';end if;
 if not public.ly_bill_free_activate(a,o) then raise exception 'FREE activation failed';end if;
 if not public.ly_bill_free_activate(a,o) then raise exception 'FREE activation replay failed';end if;
 if public.ly_bill_active(o) then raise exception 'FREE incorrectly paid';end if;
 if not public.ly_bill_core_active(o) or public.ly_bill_setup_open(o) then raise exception 'FREE core or setup isolation';end if;
 if public.ly_arch_workspace(a,o,dev,'architecture_site_create',jsonb_build_object('event_id',st,'name','Free site'))->>'ok' is distinct from 'true' then raise exception 'FREE first site';end if;
 inp:=jsonb_build_object('event_id',unit,'site_id',st,'label','Free unit');
 if public.ly_property_workspace(a,o,dev,'create_unit',inp)->>'ok' is distinct from 'true' then raise exception 'FREE unit creation';end if;
 if public.ly_property_workspace(a,o,dev,'create_unit',inp)->>'ok' is distinct from 'true' then raise exception 'FREE unit replay';end if;
 if public.ly_property_workspace(a,o,dev,'create_unit',inp||jsonb_build_object('event_id',gen_random_uuid(),'label','Second'))->>'ok' is distinct from 'false' then raise exception 'FREE second unit';end if;
 rejected:=false;begin insert into public.ly_auth_sites(id,org_id,name) values(gen_random_uuid(),o,'Second site');exception when check_violation then rejected:=true;end;
 if not rejected then raise exception 'FREE site bypass';end if;
 for i in 1..3 loop
  t:=gen_random_uuid();tu:=gen_random_uuid();po:=gen_random_uuid();
  insert into auth.users(id) values(tu);
  insert into public.ly_auth_orgs(id,name) values(po,'Free tenant '||i);
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(t,tu,'LY-T'||suffix||i,lower('freet-'||suffix||i)||'@example.invalid',po,'Free tenant '||i,'tenant',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
  insert into public.ly_auth_personal_tenants(account_id,personal_org_id) values(t,po);
  people:=array_append(people,t);
 end loop;
 for i in 1..2 loop
  m:=public.ly_auth_tenant_invite(a,st,'LY-T'||suffix||i);
  if m is null or public.ly_auth_tenant_invite(a,st,'LY-T'||suffix||i) is distinct from m or not public.ly_auth_tenant_transition(people[i],m,'accept') then raise exception 'FREE membership %',i;end if;
  members:=array_append(members,m);
 end loop;
 rejected:=false;begin perform public.ly_auth_tenant_invite(a,st,'LY-T'||suffix||'3');exception when check_violation then rejected:=true;end;
 if not rejected or not public.ly_bill_free_active(o) then raise exception 'FREE tenant cap';end if;
 if public.ly_property_workspace(a,o,dev,'create_lease',jsonb_build_object('event_id',lease,'unit_id',unit,'membership_id',members[1],'starts_on','2026-12-01','ends_on','2027-11-30','monthly_rent',50000))->>'ok' is distinct from 'true' then raise exception 'FREE lease';end if;
 if public.ly_property_workspace(a,o,dev,'create_due',jsonb_build_object('event_id',due,'lease_id',lease,'due_on','2026-12-05'))->>'ok' is distinct from 'true' then raise exception 'FREE due';end if;
 if public.ly_property_workspace(a,o,dev,'confirm_payment',jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',25000,'channel','cash','reference','FREE-TEST'))->>'ok' is distinct from 'true' then raise exception 'FREE payment';end if;
 if public.ly_property_workspace(a,o,dev,'record_charge','{}') is not null or public.ly_property_bulk(a,o,dev,'accounting_journal','{}') is not null or public.ly_arch_workspace(a,o,dev,'architecture_status','{}') is not null or public.ly_bill_referral_get(a,o) is not null then raise exception 'FREE paid operation leak';end if;
 if public.ly_property_draft_allowance(a,o,dev,'draft_allowance','{}')#>>'{data,contract_remaining}' is distinct from '2' then raise exception 'FREE initial contract quota';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'kind','contract','digest',repeat('a',64),'confirmed',true);
 if public.ly_property_draft_allowance(a,o,dev,'draft_reserve',inp)#>>'{data,contract_remaining}' is distinct from '1' then raise exception 'FREE first contract';end if;
 if public.ly_property_draft_allowance(a,o,dev,'draft_reserve',inp)#>>'{data,contract_remaining}' is distinct from '1' then raise exception 'FREE contract replay';end if;
 if public.ly_property_draft_allowance(a,o,dev,'draft_reserve',inp||jsonb_build_object('digest',repeat('b',64))) is not null then raise exception 'FREE replay changed payload';end if;
 if public.ly_property_draft_allowance(a,o,dev,'draft_reserve',inp||jsonb_build_object('event_id',gen_random_uuid(),'lease_id',gen_random_uuid())) is not null then raise exception 'FREE foreign lease';end if;
 if public.ly_property_draft_allowance(a,o,gen_random_uuid(),'draft_reserve',inp) is not null then raise exception 'FREE foreign device';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'kind','contract','owner_name','Fixture owner','notes','Fixture clauses','confirmed',true);
 if public.ly_property_draft_generate(a,o,dev,inp)#>>'{data,contract_remaining}' is distinct from '0' then raise exception 'FREE second contract generated';end if;
 if position('Fixture owner' in coalesce(public.ly_property_draft_generate(a,o,dev,inp)#>>'{data,content}',''))=0 or position('50000 FCFA' in coalesce(public.ly_property_draft_generate(a,o,dev,inp)#>>'{data,content}',''))=0 then raise exception 'FREE server draft content or replay';end if;
 if public.ly_property_draft_generate(a,o,dev,inp||'{"notes":"Changed clauses"}') is not null then raise exception 'FREE generation collision';end if;
 if public.ly_property_draft_generate(a,o,dev,inp||jsonb_build_object('event_id',gen_random_uuid()))->>'error' is distinct from 'document_quota_exhausted' then raise exception 'FREE generated contract quota';end if;
 inp:=inp||jsonb_build_object('digest',repeat('a',64));
 if public.ly_property_draft_allowance(a,o,dev,'draft_reserve',inp||jsonb_build_object('event_id',gen_random_uuid()))->>'error' is distinct from 'document_quota_exhausted' then raise exception 'FREE third contract';end if;
 for i in 1..4 loop
  if public.ly_property_draft_allowance(a,o,dev,'draft_reserve',inp||jsonb_build_object('event_id',gen_random_uuid(),'kind','inspection'))#>>'{data,inspection_remaining}' is distinct from (4-i)::text then raise exception 'FREE inspection quota %',i;end if;
 end loop;
 if public.ly_property_draft_allowance(a,o,dev,'draft_reserve',inp||jsonb_build_object('event_id',gen_random_uuid(),'kind','inspection'))->>'error' is distinct from 'document_quota_exhausted' then raise exception 'FREE fifth inspection';end if;
 if has_table_privilege('anon','public.ly_property_draft_grant','SELECT') or has_function_privilege('authenticated','public.ly_property_draft_allowance(uuid,uuid,uuid,text,jsonb)','EXECUTE') then raise exception 'FREE document ACL';end if;
 if not public.ly_auth_tenant_transition(a,members[2],'end') or public.ly_auth_tenant_invite(a,st,'LY-T'||suffix||'3') is null then raise exception 'FREE ended membership capacity';end if;
 if public.ly_bill_quote(a,o,'monthly','mtn_momo',gen_random_uuid()) is not null then raise exception 'FREE legacy charge';end if;
 q:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'access');
 if q is null or not public.ly_bill_confirm(q,'free-upgrade-'||suffix,'mtn_momo','FREE'||suffix,500) then raise exception 'FREE upgrade payment';end if;
 if public.ly_bill_free_active(o) or not public.ly_bill_active(o) then raise exception 'FREE upgrade rights';end if;
 if public.ly_arch_premium_allowed(o) then raise exception 'ACCESS Premium leakage';end if;
 if public.ly_property_draft_allowance(a,o,dev,'draft_allowance','{}')#>>'{data,unlimited}' is distinct from 'true' then raise exception 'ACCESS documents unlimited';end if;
 if public.ly_property_workspace(a,o,dev,'create_principal',jsonb_build_object('event_id',gen_random_uuid(),'name','Forbidden principal')) is not null then raise exception 'ACCESS multi-owner leakage';end if;
 update public.ly_bill_subscription set valid_until=now()-interval '1 second' where org_id=o;
 if public.ly_bill_free_activate(a,o) or public.ly_bill_core_active(o) then raise exception 'FREE implicit downgrade';end if;
 if public.ly_property_draft_allowance(a,o,dev,'draft_allowance','{}') is not null then raise exception 'expired draft permission';end if;
 q:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'premium');
 if q is null or not public.ly_bill_confirm(q,'premium-upgrade-'||suffix,'mtn_momo','PREM'||suffix,1000) then raise exception 'Premium settlement';end if;
 if not public.ly_arch_premium_allowed(o) then raise exception 'Premium entitlement missing';end if;
 if has_function_privilege('authenticated','public.ly_bill_free_activate(uuid,uuid)','EXECUTE') or has_table_privilege('anon','public.ly_bill_free_enrollment','SELECT') then raise exception 'FREE ACL';end if;
 raise exception using errcode='P9001',message='LOYABLE synthetic fixture rollback';
 exception when sqlstate 'P9001' then null;end;
 if exists(select 1 from public.ly_auth_orgs where id=o) or exists(select 1 from auth.users where id=au) or exists(select 1 from public.ly_bill_free_enrollment where org_id=o) then raise exception 'LOYABLE fixture rollback failed';end if;
end$hosted_fixture$;

```
