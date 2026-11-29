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
create table public.ly_property_finance_receipt(source_id uuid not null,kind text not null check(kind in ('advance','advance_refund','rebill')),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now(),primary key(kind,source_id));
create table public.ly_property_tenant_contact(
 membership_id uuid primary key references public.ly_auth_tenant_memberships(id),org_id uuid not null references public.ly_auth_orgs(id),
 phone text not null default '' check(phone='' or phone ~ '^[+]?[0-9]{7,15}$'),
 contact_name text not null default '' check(length(contact_name)<=120),
 contact_phone text not null default '' check(contact_phone='' or contact_phone ~ '^[+]?[0-9]{7,15}$'),
 updated_by uuid not null references public.ly_auth_accounts(id),updated_at timestamptz not null default now(),
 check((contact_name='')=(contact_phone='')));
create table public.ly_property_event(org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_finance_receipt','ly_property_tenant_contact','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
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
 'payments',coalesce((select jsonb_agg(to_jsonb(x) order by x.confirmed_at) from (select pp.id,pp.due_id,pp.amount,pp.channel,pp.reference,pp.confirmed_at,pr.lookup_id,exists(select 1 from public.ly_property_advance_allocation aa where aa.payment_id=pp.id) as from_advance from public.ly_property_payment pp left join public.ly_property_receipt pr on pr.id=pp.id where pp.org_id=p_org)x),'[]'::jsonb),
 'advances',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'confirmed_at',x.confirmed_at) order by x.confirmed_at,x.id) from public.ly_property_advance x where x.org_id=p_org),'[]'::jsonb),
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
  if (phone_value<>'' and phone_value !~ '^[+]?[0-9]{7,15}$') or length(contact_value)>120 or (contact_phone_value<>'' and contact_phone_value !~ '^[+]?[0-9]{7,15}$') or (contact_value='')<>(contact_phone_value='') then return null;end if;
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
end$ly$;
revoke all on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_workspace(uuid,uuid,uuid,text,jsonb) to service_role;
-- Archive read deliberately independent of subscription validity and ended membership.
-- Access requires the original tenant account or owner of the original organization.
create function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_finance_receipt) r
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
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_finance_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1'] and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;

-- N4 advanced slices: independent private metadata, declarative receipts, allocations, reminder journal, expense claims and cash export.
create table public.ly_property_expense_proof(id uuid primary key,org_id uuid not null,expense_id uuid not null references public.ly_property_charge(id),uploaded_by uuid not null references public.ly_auth_accounts(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(sha256 ~ '^[0-9a-f]{64}id uuid primary key,org_id uuid not null,lease_id uuid not null,uploaded_by uuid not null references public.ly_auth_accounts(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(length(sha256)=64),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create table public.ly_property_contract_revocation(contract_id uuid primary key references public.ly_property_contract(id),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create table public.ly_property_declaration(id uuid primary key,org_id uuid not null,due_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),created_at timestamptz not null default now(),foreign key(due_id,org_id) references public.ly_property_due(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_declaration_decision(declaration_id uuid primary key references public.ly_property_declaration(id),actor uuid not null references public.ly_auth_accounts(id),decision text not null check(decision in ('confirmed','rejected')),payment_id uuid references public.ly_property_payment(id),note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now(),check((decision='confirmed')=(payment_id is not null)));
create table public.ly_property_declaration_proof(id uuid primary key,declaration_id uuid not null unique references public.ly_property_declaration(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),created_at timestamptz not null default now());
create table public.ly_property_batch(id uuid primary key,org_id uuid not null,lease_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),allocations jsonb not null,actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_reminder(id uuid primary key,org_id uuid not null,due_id uuid not null,level integer not null check(level between 1 and 3),balance bigint not null check(balance>0),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(due_id,org_id) references public.ly_property_due(id,org_id),unique(due_id,level));
create table public.ly_property_reminder_decision(reminder_id uuid primary key references public.ly_property_reminder(id),actor uuid not null references public.ly_auth_accounts(id),decision text not null check(decision in ('approved','dismissed')),created_at timestamptz not null default now());
create table public.ly_property_rebill(id uuid primary key,org_id uuid not null,expense_id uuid not null unique references public.ly_property_charge(id),lease_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),note text not null check(length(trim(note)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create table public.ly_property_reminder_delivery(reminder_id uuid primary key references public.ly_property_reminder(id),actor uuid not null references public.ly_auth_accounts(id),published_at timestamptz not null default now());
create table public.ly_property_reminder_read(reminder_id uuid primary key references public.ly_property_reminder_delivery(reminder_id),tenant_id uuid not null references public.ly_auth_accounts(id),read_at timestamptz not null default now());
create table public.ly_property_rebill_payment(id uuid primary key,org_id uuid not null,rebill_id uuid not null references public.ly_property_rebill(id),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),actor uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),unique(org_id,channel,reference));
create table public.ly_property_advance(id uuid primary key,org_id uuid not null,lease_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),actor uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_advance_refund(id uuid primary key,org_id uuid not null,advance_id uuid not null references public.ly_property_advance(id),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),note text not null check(length(trim(note)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),unique(org_id,channel,reference));
create table public.ly_property_advance_allocation(payment_id uuid primary key references public.ly_property_payment(id) deferrable initially deferred,advance_id uuid not null references public.ly_property_advance(id),due_id uuid not null references public.ly_property_due(id),amount bigint not null check(amount between 1 and 1000000000));
create table public.ly_property_lease_request(id uuid primary key,org_id uuid not null,lease_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),kind text not null check(kind in ('renewal','notice','termination')),proposed_on date not null,note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create table public.ly_property_lease_request_decision(request_id uuid primary key references public.ly_property_lease_request(id),actor uuid not null references public.ly_auth_accounts(id),decision text not null check(decision in ('approved','rejected')),note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now());
create table public.ly_property_lease_notice(id uuid primary key,org_id uuid not null,lease_id uuid not null,notice_on date not null,proposed_end date not null,note text not null check(length(trim(note)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(lease_id,notice_on),check(proposed_end>=notice_on));
create table public.ly_property_lease_close(lease_id uuid primary key references public.ly_property_lease(id),actor uuid not null references public.ly_auth_accounts(id),note text not null check(length(trim(note)) between 10 and 500),closed_at timestamptz not null default now());
create table public.ly_property_lease_renewal(previous_id uuid primary key references public.ly_property_lease(id),next_id uuid not null unique references public.ly_property_lease(id),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create table public.ly_property_bulk_event(actor uuid not null,org_id uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,primary key(actor,org_id,device,event_id));
do $bulk$declare t text;begin foreach t in array array['ly_property_expense_proof','ly_property_contract','ly_property_contract_revocation','ly_property_declaration','ly_property_declaration_decision','ly_property_declaration_proof','ly_property_batch','ly_property_reminder','ly_property_reminder_decision','ly_property_rebill','ly_property_reminder_delivery','ly_property_reminder_read','ly_property_rebill_payment','ly_property_advance','ly_property_advance_refund','ly_property_advance_allocation','ly_property_lease_request','ly_property_lease_request_decision','ly_property_lease_notice','ly_property_lease_close','ly_property_lease_renewal','ly_property_bulk_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$bulk$;
create function public.ly_property_bulk(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $bulk$
declare is_owner boolean;is_tenant boolean;eid uuid;old public.ly_property_bulk_event%rowtype;l public.ly_property_lease%rowtype;d public.ly_property_due%rowtype;ct public.ly_property_contract%rowtype;decl public.ly_property_declaration%rowtype;rem public.ly_property_reminder%rowtype;ex public.ly_property_charge%rowtype;rb public.ly_property_rebill%rowtype;av public.ly_property_advance%rowtype;target_org uuid;amt bigint;bal bigint;total bigint:=0;ch text;ref text;note text;choice text;lev integer;part jsonb;alloc jsonb:='[]';pid uuid;ids uuid[]:='{}';res jsonb;result jsonb;month text;site uuid;notice_date date;end_date date;
begin
 if jsonb_typeof(p_input) is distinct from 'object' or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) then return null;end if;
 is_owner:=public.ly_bill_owner(p_actor,p_org) and public.ly_bill_active(p_org);
 is_tenant:=exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants pt on pt.account_id=a.id and pt.personal_org_id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1']);
 if not is_owner and not is_tenant then return null;end if;
 if p_operation='bulk_list' then
  return jsonb_build_object('ok',true,'data',jsonb_build_object(
  'leases',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'unit',u.label,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'closed_at',(select cl.closed_at from public.ly_property_lease_close cl where cl.lease_id=x.id),'renewed_to',(select rn.next_id from public.ly_property_lease_renewal rn where rn.previous_id=x.id)) order by x.starts_on,x.id) from public.ly_property_lease x join public.ly_property_unit u on u.id=x.unit_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'lease_requests',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lease_id',q.lease_id,'kind',q.kind,'proposed_on',q.proposed_on,'note',q.note,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'created_at',q.created_at) order by q.created_at,q.id) from public.ly_property_lease_request q left join public.ly_property_lease_request_decision v on v.request_id=q.id join public.ly_property_lease x on x.id=q.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id))),'[]'::jsonb),
  'lease_notices',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'lease_id',n.lease_id,'notice_on',n.notice_on,'proposed_end',n.proposed_end,'note',n.note) order by n.notice_on,n.id) from public.ly_property_lease_notice n join public.ly_property_lease x on x.id=n.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and n.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(n.org_id))),'[]'::jsonb),
  'dues',coalesce((select jsonb_agg(jsonb_build_object('id',z.id,'lease_id',z.lease_id,'due_on',z.due_on,'balance',z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0)) order by z.due_on,z.id) from public.ly_property_due z join public.ly_property_lease x on x.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and z.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(z.org_id))),'[]'::jsonb),
  'contracts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'lease_id',c.lease_id,'mime',c.mime,'byte_count',c.byte_count,'created_at',c.created_at,'revoked',v.contract_id is not null) order by c.created_at,c.id) from public.ly_property_contract c join public.ly_property_lease x on x.id=c.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id left join public.ly_property_contract_revocation v on v.contract_id=c.id where (is_owner and c.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and v.contract_id is null)),'[]'::jsonb),
  'declarations',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'due_id',q.due_id,'amount',q.amount,'channel',q.channel,'reference',q.reference,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'proof_id',case when is_owner or exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=q.due_id and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id)) then pf.id else null end) order by q.created_at,q.id) from public.ly_property_declaration q left join public.ly_property_declaration_decision v on v.declaration_id=q.id left join public.ly_property_declaration_proof pf on pf.declaration_id=q.id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor)),'[]'::jsonb),
  'expense_proofs',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'expense_id',p.expense_id,'mime',p.mime,'byte_count',p.byte_count,'created_at',p.created_at) order by p.created_at,p.id) from public.ly_property_expense_proof p where p.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'expenses',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'reference',x.reference,'amount',x.amount,'description',x.description) order by x.occurred_on,x.id) from public.ly_property_charge x where x.org_id=p_org and x.kind='expense'),'[]'::jsonb) else '[]'::jsonb end,
  'reminders',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'due_id',x.due_id,'level',x.level,'balance',x.balance,'state',coalesce(v.decision,'draft'),'published_at',pub.published_at,'read_at',rd.read_at,'due_on',z.due_on,'unit',u.label) order by x.created_at,x.id) from public.ly_property_reminder x join public.ly_property_due z on z.id=x.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_property_unit u on u.id=l2.unit_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id left join public.ly_property_reminder_decision v on v.reminder_id=x.id left join public.ly_property_reminder_delivery pub on pub.reminder_id=x.id left join public.ly_property_reminder_read rd on rd.reminder_id=x.id where (is_owner and x.org_id=p_org) or (is_tenant and pub.reminder_id is not null and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'rebills',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'expense_id',x.expense_id,'lease_id',x.lease_id,'amount',x.amount,'note',x.note,'balance',x.amount-coalesce((select sum(p.amount) from public.ly_property_rebill_payment p where p.rebill_id=x.id),0)) order by x.created_at,x.id) from public.ly_property_rebill x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'rebill_payments',case when is_owner then coalesce((select jsonb_agg(to_jsonb(p) order by p.confirmed_at,p.id) from public.ly_property_rebill_payment p where p.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'advances',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'channel',x.channel,'refunded',coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0),'balance',x.amount-coalesce((select sum(aa.amount) from public.ly_property_advance_allocation aa where aa.advance_id=x.id),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0)) order by x.confirmed_at,x.id) from public.ly_property_advance x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'batches',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'allocations',x.allocations) order by x.created_at,x.id) from public.ly_property_batch x where x.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end));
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
 select * into old from public.ly_property_bulk_event where actor=p_actor and org_id=p_org and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='expense_proof_register' and is_owner then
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
 elsif p_operation='draft_reminder' and is_owner then
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org;
  if not found or d.due_on>=(now() at time zone 'Africa/Douala')::date then return null;end if;
  lev:=(p_input->>'level')::integer;
  select d.amount-coalesce(sum(pp.amount),0) into bal from public.ly_property_payment pp where pp.due_id=d.id;
  if bal<=0 or lev is null or lev not between 1 and 3 or (lev>1 and not exists(select 1 from public.ly_property_reminder x join public.ly_property_reminder_decision v on v.reminder_id=x.id and v.decision='approved' where x.due_id=d.id and x.level=lev-1)) then return null;end if;
  insert into public.ly_property_reminder(id,org_id,due_id,level,balance,actor) values(eid,p_org,d.id,lev,bal,p_actor);
 elsif p_operation='decide_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found then return null;end if;choice:=p_input->>'decision';
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z where z.id=rem.due_id;
  if choice is null or choice not in ('approved','dismissed') or (choice='approved' and (bal<=0 or bal<>rem.balance)) then return null;end if;
  insert into public.ly_property_reminder_decision(reminder_id,actor,decision) values(rem.id,p_actor,choice);
 elsif p_operation='publish_rent_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=rem.due_id and m.state='active';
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
revoke all on function public.ly_property_bulk(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_bulk(uuid,uuid,uuid,text,jsonb) to service_role;

commit;
),created_at timestamptz not null default now());
create table public.ly_property_contract(id uuid primary key,org_id uuid not null,lease_id uuid not null,uploaded_by uuid not null references public.ly_auth_accounts(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(length(sha256)=64),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create table public.ly_property_contract_revocation(contract_id uuid primary key references public.ly_property_contract(id),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create table public.ly_property_declaration(id uuid primary key,org_id uuid not null,due_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),created_at timestamptz not null default now(),foreign key(due_id,org_id) references public.ly_property_due(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_declaration_decision(declaration_id uuid primary key references public.ly_property_declaration(id),actor uuid not null references public.ly_auth_accounts(id),decision text not null check(decision in ('confirmed','rejected')),payment_id uuid references public.ly_property_payment(id),note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now(),check((decision='confirmed')=(payment_id is not null)));
create table public.ly_property_declaration_proof(id uuid primary key,declaration_id uuid not null unique references public.ly_property_declaration(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),created_at timestamptz not null default now());
create table public.ly_property_batch(id uuid primary key,org_id uuid not null,lease_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),allocations jsonb not null,actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_reminder(id uuid primary key,org_id uuid not null,due_id uuid not null,level integer not null check(level between 1 and 3),balance bigint not null check(balance>0),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(due_id,org_id) references public.ly_property_due(id,org_id),unique(due_id,level));
create table public.ly_property_reminder_decision(reminder_id uuid primary key references public.ly_property_reminder(id),actor uuid not null references public.ly_auth_accounts(id),decision text not null check(decision in ('approved','dismissed')),created_at timestamptz not null default now());
create table public.ly_property_rebill(id uuid primary key,org_id uuid not null,expense_id uuid not null unique references public.ly_property_charge(id),lease_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),note text not null check(length(trim(note)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create table public.ly_property_reminder_delivery(reminder_id uuid primary key references public.ly_property_reminder(id),actor uuid not null references public.ly_auth_accounts(id),published_at timestamptz not null default now());
create table public.ly_property_reminder_read(reminder_id uuid primary key references public.ly_property_reminder_delivery(reminder_id),tenant_id uuid not null references public.ly_auth_accounts(id),read_at timestamptz not null default now());
create table public.ly_property_rebill_payment(id uuid primary key,org_id uuid not null,rebill_id uuid not null references public.ly_property_rebill(id),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),actor uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),unique(org_id,channel,reference));
create table public.ly_property_advance(id uuid primary key,org_id uuid not null,lease_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),actor uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_advance_refund(id uuid primary key,org_id uuid not null,advance_id uuid not null references public.ly_property_advance(id),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),note text not null check(length(trim(note)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),unique(org_id,channel,reference));
create table public.ly_property_advance_allocation(payment_id uuid primary key references public.ly_property_payment(id) deferrable initially deferred,advance_id uuid not null references public.ly_property_advance(id),due_id uuid not null references public.ly_property_due(id),amount bigint not null check(amount between 1 and 1000000000));
create table public.ly_property_lease_request(id uuid primary key,org_id uuid not null,lease_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),kind text not null check(kind in ('renewal','notice','termination')),proposed_on date not null,note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create table public.ly_property_lease_request_decision(request_id uuid primary key references public.ly_property_lease_request(id),actor uuid not null references public.ly_auth_accounts(id),decision text not null check(decision in ('approved','rejected')),note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now());
create table public.ly_property_lease_notice(id uuid primary key,org_id uuid not null,lease_id uuid not null,notice_on date not null,proposed_end date not null,note text not null check(length(trim(note)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(lease_id,notice_on),check(proposed_end>=notice_on));
create table public.ly_property_lease_close(lease_id uuid primary key references public.ly_property_lease(id),actor uuid not null references public.ly_auth_accounts(id),note text not null check(length(trim(note)) between 10 and 500),closed_at timestamptz not null default now());
create table public.ly_property_lease_renewal(previous_id uuid primary key references public.ly_property_lease(id),next_id uuid not null unique references public.ly_property_lease(id),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create table public.ly_property_bulk_event(actor uuid not null,org_id uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,primary key(actor,org_id,device,event_id));
do $bulk$declare t text;begin foreach t in array array['ly_property_contract','ly_property_contract_revocation','ly_property_declaration','ly_property_declaration_decision','ly_property_declaration_proof','ly_property_batch','ly_property_reminder','ly_property_reminder_decision','ly_property_rebill','ly_property_reminder_delivery','ly_property_reminder_read','ly_property_rebill_payment','ly_property_advance','ly_property_advance_refund','ly_property_advance_allocation','ly_property_lease_request','ly_property_lease_request_decision','ly_property_lease_notice','ly_property_lease_close','ly_property_lease_renewal','ly_property_bulk_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$bulk$;
create function public.ly_property_bulk(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $bulk$
declare is_owner boolean;is_tenant boolean;eid uuid;old public.ly_property_bulk_event%rowtype;l public.ly_property_lease%rowtype;d public.ly_property_due%rowtype;ct public.ly_property_contract%rowtype;decl public.ly_property_declaration%rowtype;rem public.ly_property_reminder%rowtype;ex public.ly_property_charge%rowtype;rb public.ly_property_rebill%rowtype;av public.ly_property_advance%rowtype;target_org uuid;amt bigint;bal bigint;total bigint:=0;ch text;ref text;note text;choice text;lev integer;part jsonb;alloc jsonb:='[]';pid uuid;ids uuid[]:='{}';res jsonb;result jsonb;month text;site uuid;notice_date date;end_date date;
begin
 if jsonb_typeof(p_input) is distinct from 'object' or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) then return null;end if;
 is_owner:=public.ly_bill_owner(p_actor,p_org) and public.ly_bill_active(p_org);
 is_tenant:=exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_personal_tenants pt on pt.account_id=a.id and pt.personal_org_id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='tenant' and a.active and not a.reset_pending and not a.password_change_required and a.discovery_completed and a.tour_completed and a.accepted_legal_documents @> array['terms:2026-11-v1','privacy:2026-11-v1']);
 if not is_owner and not is_tenant then return null;end if;
 if p_operation='bulk_list' then
  return jsonb_build_object('ok',true,'data',jsonb_build_object(
  'leases',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'unit',u.label,'starts_on',x.starts_on,'ends_on',x.ends_on,'monthly_rent',x.monthly_rent,'closed_at',(select cl.closed_at from public.ly_property_lease_close cl where cl.lease_id=x.id),'renewed_to',(select rn.next_id from public.ly_property_lease_renewal rn where rn.previous_id=x.id)) order by x.starts_on,x.id) from public.ly_property_lease x join public.ly_property_unit u on u.id=x.unit_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'lease_requests',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'lease_id',q.lease_id,'kind',q.kind,'proposed_on',q.proposed_on,'note',q.note,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'created_at',q.created_at) order by q.created_at,q.id) from public.ly_property_lease_request q left join public.ly_property_lease_request_decision v on v.request_id=q.id join public.ly_property_lease x on x.id=q.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id))),'[]'::jsonb),
  'lease_notices',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'lease_id',n.lease_id,'notice_on',n.notice_on,'proposed_end',n.proposed_end,'note',n.note) order by n.notice_on,n.id) from public.ly_property_lease_notice n join public.ly_property_lease x on x.id=n.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and n.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(n.org_id))),'[]'::jsonb),
  'dues',coalesce((select jsonb_agg(jsonb_build_object('id',z.id,'lease_id',z.lease_id,'due_on',z.due_on,'balance',z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0)) order by z.due_on,z.id) from public.ly_property_due z join public.ly_property_lease x on x.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where (is_owner and z.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(z.org_id))),'[]'::jsonb),
  'contracts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'lease_id',c.lease_id,'mime',c.mime,'byte_count',c.byte_count,'created_at',c.created_at,'revoked',v.contract_id is not null) order by c.created_at,c.id) from public.ly_property_contract c join public.ly_property_lease x on x.id=c.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id left join public.ly_property_contract_revocation v on v.contract_id=c.id where (is_owner and c.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(c.org_id) and v.contract_id is null)),'[]'::jsonb),
  'declarations',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'due_id',q.due_id,'amount',q.amount,'channel',q.channel,'reference',q.reference,'state',coalesce(v.decision,'pending'),'decision_note',v.note,'proof_id',case when is_owner or exists(select 1 from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=q.due_id and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(q.org_id)) then pf.id else null end) order by q.created_at,q.id) from public.ly_property_declaration q left join public.ly_property_declaration_decision v on v.declaration_id=q.id left join public.ly_property_declaration_proof pf on pf.declaration_id=q.id where (is_owner and q.org_id=p_org) or (is_tenant and q.tenant_id=p_actor)),'[]'::jsonb),
  'expenses',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'reference',x.reference,'amount',x.amount,'description',x.description) order by x.occurred_on,x.id) from public.ly_property_charge x where x.org_id=p_org and x.kind='expense'),'[]'::jsonb) else '[]'::jsonb end,
  'reminders',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'due_id',x.due_id,'level',x.level,'balance',x.balance,'state',coalesce(v.decision,'draft'),'published_at',pub.published_at,'read_at',rd.read_at,'due_on',z.due_on,'unit',u.label) order by x.created_at,x.id) from public.ly_property_reminder x join public.ly_property_due z on z.id=x.due_id join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_property_unit u on u.id=l2.unit_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id left join public.ly_property_reminder_decision v on v.reminder_id=x.id left join public.ly_property_reminder_delivery pub on pub.reminder_id=x.id left join public.ly_property_reminder_read rd on rd.reminder_id=x.id where (is_owner and x.org_id=p_org) or (is_tenant and pub.reminder_id is not null and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'rebills',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'expense_id',x.expense_id,'lease_id',x.lease_id,'amount',x.amount,'note',x.note,'balance',x.amount-coalesce((select sum(p.amount) from public.ly_property_rebill_payment p where p.rebill_id=x.id),0)) order by x.created_at,x.id) from public.ly_property_rebill x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'rebill_payments',case when is_owner then coalesce((select jsonb_agg(to_jsonb(p) order by p.confirmed_at,p.id) from public.ly_property_rebill_payment p where p.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end,
  'advances',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'channel',x.channel,'refunded',coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0),'balance',x.amount-coalesce((select sum(aa.amount) from public.ly_property_advance_allocation aa where aa.advance_id=x.id),0)-coalesce((select sum(r.amount) from public.ly_property_advance_refund r where r.advance_id=x.id),0)) order by x.confirmed_at,x.id) from public.ly_property_advance x join public.ly_property_lease l2 on l2.id=x.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where (is_owner and x.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(x.org_id))),'[]'::jsonb),
  'batches',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'lease_id',x.lease_id,'amount',x.amount,'reference',x.reference,'allocations',x.allocations) order by x.created_at,x.id) from public.ly_property_batch x where x.org_id=p_org),'[]'::jsonb) else '[]'::jsonb end));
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
   select c.* into ct from public.ly_property_contract c join public.ly_property_lease x on x.id=c.lease_id join public.ly_auth_tenant_memberships m on m.id=x.membership_id where c.id=(p_input->>'contract_id')::uuid and not exists(select 1 from public.ly_property_contract_revocation v where v.contract_id=c.id) and ((is_owner and c.org_id=p_org) or (is_tenant and m.tenant_id=p_actor and m.state='active' and public.ly_bill_active(c.org_id)));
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
 select * into old from public.ly_property_bulk_event where actor=p_actor and org_id=p_org and device=p_device and event_id=eid;
 if found then if old.operation=p_operation and old.input=p_input then return old.result;else return jsonb_build_object('ok',false,'error','event_conflict');end if;end if;
 if p_operation='proof_register' and is_tenant then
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
 elsif p_operation='draft_reminder' and is_owner then
  select * into d from public.ly_property_due where id=(p_input->>'due_id')::uuid and org_id=p_org;
  if not found or d.due_on>=(now() at time zone 'Africa/Douala')::date then return null;end if;
  lev:=(p_input->>'level')::integer;
  select d.amount-coalesce(sum(pp.amount),0) into bal from public.ly_property_payment pp where pp.due_id=d.id;
  if bal<=0 or lev is null or lev not between 1 and 3 or (lev>1 and not exists(select 1 from public.ly_property_reminder x join public.ly_property_reminder_decision v on v.reminder_id=x.id and v.decision='approved' where x.due_id=d.id and x.level=lev-1)) then return null;end if;
  insert into public.ly_property_reminder(id,org_id,due_id,level,balance,actor) values(eid,p_org,d.id,lev,bal,p_actor);
 elsif p_operation='decide_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found then return null;end if;choice:=p_input->>'decision';
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z where z.id=rem.due_id;
  if choice is null or choice not in ('approved','dismissed') or (choice='approved' and (bal<=0 or bal<>rem.balance)) then return null;end if;
  insert into public.ly_property_reminder_decision(reminder_id,actor,decision) values(rem.id,p_actor,choice);
 elsif p_operation='publish_rent_reminder' and is_owner then
  select * into rem from public.ly_property_reminder where id=(p_input->>'reminder_id')::uuid and org_id=p_org;
  if not found or not exists(select 1 from public.ly_property_reminder_decision where reminder_id=rem.id and decision='approved') then return null;end if;
  select z.amount-coalesce((select sum(pp.amount) from public.ly_property_payment pp where pp.due_id=z.id),0) into bal from public.ly_property_due z join public.ly_property_lease l2 on l2.id=z.lease_id join public.ly_auth_tenant_memberships m on m.id=l2.membership_id where z.id=rem.due_id and m.state='active';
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
revoke all on function public.ly_property_bulk(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_bulk(uuid,uuid,uuid,text,jsonb) to service_role;

commit;
