begin;
-- N4 uses existing LOYABLE sites as property locations and existing personal tenant memberships.
create table public.ly_property_unit(id uuid primary key,org_id uuid not null,site_id uuid not null,label text not null check(length(trim(label)) between 1 and 120),created_at timestamptz not null default now(),unique(id,org_id),unique(org_id,site_id,label),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id));
create table public.ly_property_lease(id uuid primary key,org_id uuid not null,unit_id uuid not null,membership_id uuid not null references public.ly_auth_tenant_memberships(id),starts_on date not null,ends_on date not null,monthly_rent bigint not null check(monthly_rent between 1 and 1000000000),created_at timestamptz not null default now(),unique(id,org_id),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id),check(ends_on>=starts_on));
create table public.ly_property_due(id uuid primary key,org_id uuid not null,lease_id uuid not null,due_on date not null,amount bigint not null check(amount between 1 and 1000000000),unique(lease_id,due_on),unique(id,org_id),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
alter table public.ly_property_due add column kind text not null default 'rent' check(kind in ('rent','opening_arrears')),add column evidence_note text check((kind='rent' and evidence_note is null) or (kind='opening_arrears' and length(trim(evidence_note)) between 10 and 500));
create table public.ly_property_payment(id uuid primary key,org_id uuid not null,due_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),confirmed_by uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),unique(org_id,channel,reference),foreign key(due_id,org_id) references public.ly_property_due(id,org_id));
create table public.ly_property_receipt(id uuid primary key references public.ly_property_payment(id),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now());
create table public.ly_property_quittance(id uuid primary key references public.ly_property_due(id),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now());
create table public.ly_property_charge(id uuid primary key,org_id uuid not null,unit_id uuid not null,kind text not null check(kind in ('quote','expense')),description text not null check(length(trim(description)) between 3 and 160),occurred_on date not null,amount bigint not null check(amount between 1 and 1000000000),quote_id uuid references public.ly_property_charge(id),reference text not null check(length(trim(reference)) between 3 and 120),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id),unique(org_id,kind,reference),check(kind='expense' or quote_id is null));
create table public.ly_property_deposit(id uuid primary key,org_id uuid not null,lease_id uuid not null,kind text not null check(kind in ('received','returned','retained')),amount bigint not null check(amount between 1 and 1000000000),occurred_on date not null,reference text not null check(length(trim(reference)) between 3 and 120),justification text not null check(length(trim(justification)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(org_id,reference));
create table public.ly_property_deposit_receipt(id uuid primary key references public.ly_property_deposit(id),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now());
create table public.ly_property_tenant_contact(
 membership_id uuid primary key references public.ly_auth_tenant_memberships(id),org_id uuid not null references public.ly_auth_orgs(id),
 phone text not null default '' check(phone='' or phone ~ '^[+]?[0-9]{7,15}org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_tenant_contact','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
grant update(phone,contact_name,contact_phone,updated_by,updated_at) on public.ly_property_tenant_contact to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid; event_input jsonb; phone_value text; contact_value text; contact_phone_value text;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'tenant_directory',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name,'state',tm.state,
 'phone',case when tm.state='active' and a.active then coalesce(tc.phone,'') else '' end,
 'contact_name',case when tm.state='active' and a.active then coalesce(tc.contact_name,'') else '' end,
 'contact_phone',case when tm.state='active' and a.active then coalesce(tc.contact_phone,'') else '' end,
 'editable',tm.state='active' and a.active) order by a.display_name,tm.id)
 from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id
 left join public.ly_property_tenant_contact tc on tc.membership_id=tm.id and tc.org_id=tm.landlord_org_id
 where tm.landlord_org_id=p_org and ((tm.state='active' and a.active) or exists(select 1 from public.ly_property_lease pl where pl.org_id=p_org and pl.membership_id=tm.id))),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 event_input:=case when p_operation='save_tenant_contact' then jsonb_build_object('digest',encode(sha256(convert_to(p_input::text,'UTF8')),'hex')) else p_input end;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=event_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
 elsif p_operation='save_tenant_contact' then
  select * into m from public.ly_auth_tenant_memberships where id=(p_input->>'membership_id')::uuid and landlord_org_id=p_org and state='active' and exists(select 1 from public.ly_auth_accounts where id=tenant_id and active);
  if not found then return null;end if;
  if jsonb_typeof(p_input->'phone') is distinct from 'string' or jsonb_typeof(p_input->'contact_name') is distinct from 'string' or jsonb_typeof(p_input->'contact_phone') is distinct from 'string' then return null;end if;
  phone_value:=trim(p_input->>'phone');contact_value:=trim(p_input->>'contact_name');contact_phone_value:=trim(p_input->>'contact_phone');
  if (phone_value<>'' and phone_value !~ '^[+]?[0-9]{7,15}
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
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
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
),
 contact_name text not null default '' check(length(contact_name)<=120),
 contact_phone text not null default '' check(contact_phone='' or contact_phone ~ '^[+]?[0-9]{7,15}org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
),
 updated_by uuid not null references public.ly_auth_accounts(id),updated_at timestamptz not null default now(),
 check((contact_name='')=(contact_phone='')));
create table public.ly_property_event(org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
) or length(contact_value)>120 or (contact_phone_value<>'' and contact_phone_value !~ '^[+]?[0-9]{7,15}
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
),
 contact_name text not null default '' check(length(contact_name)<=120),
 contact_phone text not null default '' check(contact_phone='' or contact_phone ~ '^[+]?[0-9]{7,15}org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
),
 updated_by uuid not null references public.ly_auth_accounts(id),updated_at timestamptz not null default now(),
 check((contact_name='')=(contact_phone='')));
create table public.ly_property_event(org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
) or (contact_value='')<>(contact_phone_value='') then return null;end if;
  insert into public.ly_property_tenant_contact(membership_id,org_id,phone,contact_name,contact_phone,updated_by)
   values(m.id,p_org,phone_value,contact_value,contact_phone_value,p_actor)
   on conflict(membership_id) do update set phone=excluded.phone,contact_name=excluded.contact_name,contact_phone=excluded.contact_phone,updated_by=excluded.updated_by,updated_at=now()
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
),
 contact_name text not null default '' check(length(contact_name)<=120),
 contact_phone text not null default '' check(contact_phone='' or contact_phone ~ '^[+]?[0-9]{7,15}org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
),
 updated_by uuid not null references public.ly_auth_accounts(id),updated_at timestamptz not null default now(),
 check((contact_name='')=(contact_phone='')));
create table public.ly_property_event(org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid;
begin
 if not public.ly_bill_owner(p_actor,p_org) or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
 if p_operation='list' then
 return jsonb_build_object('ok',true,'data',jsonb_build_object(
 'sites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.ly_auth_sites where org_id=p_org and active),'[]'::jsonb),
 'memberships',coalesce((select jsonb_agg(jsonb_build_object('id',tm.id,'site_id',tm.site_id,'name',a.display_name) order by a.display_name) from public.ly_auth_tenant_memberships tm join public.ly_auth_accounts a on a.id=tm.tenant_id where tm.landlord_org_id=p_org and tm.state='active' and a.active),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select pu.id,pu.site_id,pu.label from public.ly_property_unit pu where pu.org_id=p_org)x),'[]'::jsonb),
 'leases',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_on) from (select id,unit_id,membership_id,starts_on,ends_on,monthly_rent from public.ly_property_lease where org_id=p_org)x),'[]'::jsonb),
 'dues',coalesce((select jsonb_agg(to_jsonb(x) order by x.due_on) from (select z.id,z.lease_id,z.due_on,z.amount,z.kind,z.amount-coalesce(sum(p.amount),0) as balance from public.ly_property_due z left join public.ly_property_payment p on p.due_id=z.id and p.org_id=z.org_id where z.org_id=p_org group by z.id)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'quittances',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lookup_id',q.lookup_id,'period',q.snapshot->>'period','unit',q.snapshot->>'unit') order by q.issued_at) from public.ly_property_quittance q where q.org_id=p_org),'[]'::jsonb),
 'charges',coalesce((select jsonb_agg(to_jsonb(ch) order by ch.occurred_on,ch.id) from (select c.id,c.unit_id,c.kind,c.description,c.occurred_on,c.amount,c.reference,c.quote_id from public.ly_property_charge c where c.org_id=p_org)ch),'[]'::jsonb),
 'deposits',coalesce((select jsonb_agg(to_jsonb(de) order by de.occurred_on,de.id) from (select t.id,t.lease_id,t.kind,t.amount,t.occurred_on,t.reference,t.justification,dr.lookup_id from public.ly_property_deposit t left join public.ly_property_deposit_receipt dr on dr.id=t.id where t.org_id=p_org)de),'[]'::jsonb),
 'arrears',coalesce((select jsonb_agg(to_jsonb(x) order by x.lease_id) from (select z.lease_id, sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)) as outstanding from public.ly_property_due z where z.org_id=p_org and z.due_on<(now() at time zone 'Africa/Douala')::date group by z.lease_id)x where x.outstanding>0),'[]'::jsonb)));
 end if;
 eid:=(p_input->>'event_id')::uuid;if eid is null then return null;end if;
 -- One organization transaction lock serializes inventory projection, lease and balance changes.
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||p_org::text,0));
 select * into old from public.ly_property_event where org_id=p_org and actor=p_actor and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='create_unit' then
  site:=(p_input->>'site_id')::uuid;label:=trim(p_input->>'label');
  if label is null or length(label) not between 1 and 120 or not exists(select 1 from public.ly_auth_sites where id=site and org_id=p_org and active) then return null;end if;
  select quantity_revision,room_count into revision,prior_count from public.ly_bill_subscription where org_id=p_org for update;
  if not found then return null;end if;
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if total<>prior_count then return jsonb_build_object('ok',false,'error','inventory_reconciliation_required');end if;
  insert into public.ly_property_unit values(eid,p_org,site,label);
  select count(*) into total from public.ly_property_unit where org_id=p_org;
  if not public.ly_bill_observe_quantity(p_org,p_actor,total::integer,revision) then raise exception 'quantity projection failed';end if;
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
  if not found then return null;end if;
  vdate:=(p_input->>'due_on')::date;
  if vdate is null or vdate<l.starts_on or vdate>l.ends_on then return null;end if;
  -- Rent amount comes only from signed lease record; no free client amount.
  if exists(select 1 from public.ly_property_due where lease_id=l.id and date_trunc('month',due_on::timestamp)=date_trunc('month',vdate::timestamp)) then return jsonb_build_object('ok',false,'error','monthly_due_exists');end if;
  insert into public.ly_property_due values(eid,p_org,l.id,vdate,l.monthly_rent);
 elsif p_operation='generate_schedule' then
  select * into l from public.ly_property_lease where id=(p_input->>'lease_id')::uuid and org_id=p_org;
  if not found then return null;end if;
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
  insert into public.ly_property_charge(id,org_id,unit_id,kind,description,occurred_on,amount,quote_id,reference,actor) values(eid,p_org,u.id,vkind,vnote,vdate,amt,vquote,ref,p_actor);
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
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org for update;
  if not found then return null;end if;
  amt:=(p_input->>'amount')::bigint;channel:=p_input->>'channel';ref:=trim(p_input->>'reference');
  if amt is null or amt<=0 or channel is null or channel not in ('cash','mtn_momo','orange_money') or ref is null or length(ref) not between 1 and 120 then return null;end if;
  select coalesce(sum(amount),0) into total from public.ly_property_payment where due_id=d.id and org_id=p_org;
  if amt>d.amount-total then return jsonb_build_object('ok',false,'error','overpayment');end if;
  due_balance:=d.amount-total;
  select * into l from public.ly_property_lease where id=d.lease_id and org_id=p_org;
  select coalesce(sum(z.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)),0) into previous_balance from public.ly_property_due z where z.lease_id=l.id and z.org_id=p_org and z.due_on<d.due_on;
  insert into public.ly_property_payment(id,org_id,due_id,amount,channel,reference,confirmed_by) values(eid,p_org,d.id,amt,channel,ref,p_actor);
  select jsonb_build_object('number','LY-RCP-'||replace(eid::text,'-',''),'landlord',o.name,'tenant',a.display_name,'site',ss.name,'unit',uu.label,'due_on',d.due_on,'period',to_char(d.due_on,'YYYY-MM'),'arrears',previous_balance,'rent',case when d.kind='rent' then d.amount else 0 end,'due_kind',d.kind,'due_balance_before',due_balance,'total_before',previous_balance+due_balance,'paid',amt,'remaining',previous_balance+due_balance-amt,'channel',pp.channel,'reference',pp.reference,'confirmed_by',actor.display_name,'confirmed_at',pp.confirmed_at,'period_settled',due_balance=amt,'template_version',1) into receipt
  from public.ly_property_payment pp join public.ly_auth_orgs o on o.id=pp.org_id join public.ly_property_lease ll on ll.id=d.lease_id join public.ly_property_unit uu on uu.id=ll.unit_id join public.ly_auth_sites ss on ss.id=uu.site_id join public.ly_auth_tenant_memberships tm on tm.id=ll.membership_id join public.ly_auth_accounts a on a.id=tm.tenant_id join public.ly_auth_accounts actor on actor.id=pp.confirmed_by where pp.id=eid;
  insert into public.ly_property_receipt(id,org_id,tenant_id,snapshot) select eid,p_org,tm.tenant_id,receipt from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  if d.kind='rent' and due_balance=amt then
   insert into public.ly_property_quittance(id,org_id,tenant_id,snapshot) select d.id,p_org,tm.tenant_id,
    receipt||jsonb_build_object('document_kind','quittance','number','LY-QT-'||replace(d.id::text,'-',''),'arrears',0,'due_balance_before',d.amount,'total_before',d.amount,'paid',d.amount,'remaining',0,'period_settled',true)
   from public.ly_auth_tenant_memberships tm where tm.id=l.membership_id;
  end if;
 else return null;end if;
 result:=jsonb_build_object('ok',true,'data',jsonb_build_object('id',eid,'generated',generated));
 insert into public.ly_property_event values(p_org,p_actor,p_device,eid,p_operation,p_input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range or not_null_violation or check_violation or unique_violation or foreign_key_violation then return jsonb_build_object('ok',false,'error','invalid_or_duplicate');
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;
commit;
