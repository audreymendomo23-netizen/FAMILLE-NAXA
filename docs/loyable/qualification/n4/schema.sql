begin;
-- N4 uses existing LOYABLE sites as property locations and existing personal tenant memberships.
create table public.ly_property_unit(id uuid primary key,org_id uuid not null,site_id uuid not null,label text not null check(length(trim(label)) between 1 and 120),created_at timestamptz not null default now(),unique(id,org_id),unique(org_id,site_id,label),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id));
create table public.ly_property_unit_photo(id uuid primary key,org_id uuid not null,unit_id uuid not null,uploaded_by uuid not null references public.ly_auth_accounts(id),mime text not null check(mime in ('image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(length(sha256)=64 and sha256 !~ '[^0-9a-f]'),created_at timestamptz not null default now(),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id));
create table public.ly_property_month_target(id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),month date not null check(extract(day from month)=1),rent_target bigint not null check(rent_target between 0 and 1000000000000),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create index ly_property_month_target_latest on public.ly_property_month_target(org_id,month,created_at desc,id desc);
create table public.ly_property_building(id uuid primary key,org_id uuid not null,site_id uuid not null,name text not null check(length(trim(name)) between 2 and 120),address text not null default '' check(length(address)<=250),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),unique(id,org_id),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id),unique(org_id,site_id,name));
create table public.ly_property_unit_profile(id uuid primary key,org_id uuid not null,unit_id uuid not null,building_id uuid,address text not null check(length(address)<=250),property_type text not null check(length(property_type)<=80),room_count integer check(room_count between 0 and 1000),equipment text not null check(length(equipment)<=1000),neighborhood text not null default '' check(length(neighborhood)<=120),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id),foreign key(building_id,org_id) references public.ly_property_building(id,org_id));
create index ly_property_unit_profile_latest on public.ly_property_unit_profile(unit_id,created_at desc,id desc);
create table public.ly_property_principal(id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),name text not null check(length(trim(name)) between 2 and 120),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),unique(id,org_id));
create unique index ly_property_principal_name on public.ly_property_principal(org_id,lower(trim(name)));
create table public.ly_property_commission_agreement(id uuid primary key,org_id uuid not null,principal_id uuid not null,month date not null check(extract(day from month)=1),basis text not null check(basis in ('fixed','cash_rent')),value bigint not null check((basis='fixed' and value between 0 and 1000000000) or (basis='cash_rent' and value between 0 and 10000)),contract_reference text not null check(length(trim(contract_reference)) between 5 and 160),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(principal_id,org_id) references public.ly_property_principal(id,org_id),unique(principal_id,month));
create table public.ly_property_principal_assignment(id uuid primary key,org_id uuid not null,unit_id uuid not null,principal_id uuid not null,effective_month date not null check(extract(day from effective_month)=1),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id),foreign key(principal_id,org_id) references public.ly_property_principal(id,org_id),unique(unit_id,effective_month));
create table public.ly_property_lease(id uuid primary key,org_id uuid not null,unit_id uuid not null,membership_id uuid not null references public.ly_auth_tenant_memberships(id),starts_on date not null,ends_on date not null,monthly_rent bigint not null check(monthly_rent between 1 and 1000000000),created_at timestamptz not null default now(),unique(id,org_id),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id),check(ends_on>=starts_on));
create table public.ly_property_due(id uuid primary key,org_id uuid not null,lease_id uuid not null,due_on date not null,amount bigint not null check(amount between 1 and 1000000000),unique(lease_id,due_on),unique(id,org_id),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
alter table public.ly_property_due add column kind text not null default 'rent' check(kind in ('rent','opening_arrears')),add column evidence_note text check((kind='rent' and evidence_note is null) or (kind='opening_arrears' and length(trim(evidence_note)) between 10 and 500));
create table public.ly_property_payment(id uuid primary key,org_id uuid not null,due_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),confirmed_by uuid not null references public.ly_auth_accounts(id),confirmed_at timestamptz not null default now(),unique(org_id,channel,reference),foreign key(due_id,org_id) references public.ly_property_due(id,org_id));
create table public.ly_property_receipt(id uuid primary key references public.ly_property_payment(id),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now());
create table public.ly_property_quittance(id uuid primary key references public.ly_property_due(id),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now());
create table public.ly_property_charge(id uuid primary key,org_id uuid not null,unit_id uuid not null,kind text not null check(kind in ('quote','expense')),description text not null check(length(trim(description)) between 3 and 160),occurred_on date not null,amount bigint not null check(amount between 1 and 1000000000),quote_id uuid references public.ly_property_charge(id),reference text not null check(length(trim(reference)) between 3 and 120),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id),unique(org_id,kind,reference),check(kind='expense' or quote_id is null));
alter table public.ly_property_charge add column category text not null default '' check(length(category)<=80),add column provider_name text not null default '' check(length(provider_name)<=120);
create table public.ly_property_deposit(id uuid primary key,org_id uuid not null,lease_id uuid not null,kind text not null check(kind in ('received','returned','retained')),amount bigint not null check(amount between 1 and 1000000000),occurred_on date not null,reference text not null check(length(trim(reference)) between 3 and 120),justification text not null check(length(trim(justification)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(org_id,reference));
create table public.ly_property_deposit_receipt(id uuid primary key references public.ly_property_deposit(id),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now());
create table public.ly_property_finance_receipt(source_id uuid not null,kind text not null check(kind in ('advance','advance_refund','rebill')),org_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),lookup_id uuid not null unique default gen_random_uuid(),snapshot jsonb not null,issued_at timestamptz not null default now(),primary key(kind,source_id));
create table public.ly_property_tenant_contact(
 membership_id uuid primary key references public.ly_auth_tenant_memberships(id),org_id uuid not null references public.ly_auth_orgs(id),
 phone text not null default '' check(phone='' or phone ~ '^[+]?[0-9]{7,15}$'),
 email text not null default '' check(length(email)<=254 and (email='' or email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),civilite text not null default '' check(civilite in ('','m','mme','mlle')),
 contact_name text not null default '' check(length(contact_name)<=120),
 contact_phone text not null default '' check(contact_phone='' or contact_phone ~ '^[+]?[0-9]{7,15}$'),
 updated_by uuid not null references public.ly_auth_accounts(id),updated_at timestamptz not null default now(),
 check((contact_name='')=(contact_phone='')));
create table public.ly_property_event(org_id uuid not null,actor uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,device,event_id));
do $ly$declare t text;begin foreach t in array array['ly_property_unit','ly_property_unit_photo','ly_property_month_target','ly_property_building','ly_property_unit_profile','ly_property_principal','ly_property_commission_agreement','ly_property_principal_assignment','ly_property_lease','ly_property_due','ly_property_payment','ly_property_receipt','ly_property_quittance','ly_property_charge','ly_property_deposit','ly_property_deposit_receipt','ly_property_finance_receipt','ly_property_tenant_contact','ly_property_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$ly$;
grant update(label) on public.ly_property_unit to service_role;
grant update(phone,email,civilite,contact_name,contact_phone,updated_by,updated_at) on public.ly_property_tenant_contact to service_role;
create function public.ly_property_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $ly$
declare eid uuid; old public.ly_property_event%rowtype; u public.ly_property_unit%rowtype; l public.ly_property_lease%rowtype; d public.ly_property_due%rowtype; m public.ly_auth_tenant_memberships%rowtype; revision bigint; prior_count integer; total bigint; rent bigint; vdate date; enddate date; site uuid; label text; result jsonb; amt bigint; channel text; ref text; receipt jsonb; previous_balance bigint; due_balance bigint; daynum integer; month_start date; month_end date; generated integer:=0; candidate date; vkind text; vnote text; vquote uuid; event_input jsonb; phone_value text; contact_value text; contact_phone_value text;
begin
 if not ((public.ly_bill_active(p_org) and (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input))) or (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_free_active(p_org) and p_operation in ('list','create_building','save_unit_profile','create_unit','save_tenant_contact','rename_unit','create_lease','create_due','generate_schedule','record_deposit','import_arrears','confirm_payment'))) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p_input)<>'object' then return null;end if;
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
 if not ((public.ly_bill_active(p_org) and (public.ly_bill_owner(p_actor,p_org) or public.ly_arch_manager_operation(p_actor,p_org,p_operation,p_input))) or (public.ly_bill_owner(p_actor,p_org) and public.ly_bill_free_active(p_org) and p_operation in ('list','create_building','save_unit_profile','create_unit','save_tenant_contact','rename_unit','create_lease','create_due','generate_schedule','record_deposit','import_arrears','confirm_payment'))) then return null;end if;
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
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)) and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_finance_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant') and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)) and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;

-- N4 advanced slices: independent private metadata, declarative receipts, allocations, reminder journal, expense claims and cash export.
create table public.ly_property_expense_proof(id uuid primary key,org_id uuid not null,expense_id uuid not null references public.ly_property_charge(id),uploaded_by uuid not null references public.ly_auth_accounts(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(length(sha256)=64 and sha256 !~ '[^0-9a-f]'),created_at timestamptz not null default now());
create table public.ly_property_contract(id uuid primary key,org_id uuid not null,lease_id uuid not null,uploaded_by uuid not null references public.ly_auth_accounts(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(length(sha256)=64),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create table public.ly_property_contract_revocation(contract_id uuid primary key references public.ly_property_contract(id),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create table public.ly_property_declaration(id uuid primary key,org_id uuid not null,due_id uuid not null,tenant_id uuid not null references public.ly_auth_accounts(id),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),created_at timestamptz not null default now(),foreign key(due_id,org_id) references public.ly_property_due(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_declaration_decision(declaration_id uuid primary key references public.ly_property_declaration(id),actor uuid not null references public.ly_auth_accounts(id),decision text not null check(decision in ('confirmed','rejected')),payment_id uuid references public.ly_property_payment(id),note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now(),check((decision='confirmed')=(payment_id is not null)));
create table public.ly_property_declaration_proof(id uuid primary key,declaration_id uuid not null unique references public.ly_property_declaration(id),mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),byte_count integer not null check(byte_count between 1 and 2097152),sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),created_at timestamptz not null default now());
create table public.ly_property_batch(id uuid primary key,org_id uuid not null,lease_id uuid not null,amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 1 and 120),allocations jsonb not null,actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(org_id,channel,reference));
create table public.ly_property_reminder(id uuid primary key,org_id uuid not null,due_id uuid not null,level integer not null check(level between 1 and 3),balance bigint not null check(balance>0),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(due_id,org_id) references public.ly_property_due(id,org_id),unique(due_id,level));
alter table public.ly_property_reminder add column tone text not null default 'courteous' check(tone in ('courteous','neutral','firm')),add column message_locale text not null default 'fr' check(message_locale in ('fr','en','ff-CM'));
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
create table public.ly_property_renewal_reminder(id uuid primary key,org_id uuid not null,lease_id uuid not null,remind_on date not null,actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id));
create index ly_property_renewal_reminder_latest on public.ly_property_renewal_reminder(lease_id,created_at desc,id desc);
create table public.ly_property_lease_notice(id uuid primary key,org_id uuid not null,lease_id uuid not null,notice_on date not null,proposed_end date not null,note text not null check(length(trim(note)) between 10 and 500),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(lease_id,org_id) references public.ly_property_lease(id,org_id),unique(lease_id,notice_on),check(proposed_end>=notice_on));
create table public.ly_property_lease_close(lease_id uuid primary key references public.ly_property_lease(id),actor uuid not null references public.ly_auth_accounts(id),note text not null check(length(trim(note)) between 10 and 500),closed_at timestamptz not null default now());
create table public.ly_property_lease_renewal(previous_id uuid primary key references public.ly_property_lease(id),next_id uuid not null unique references public.ly_property_lease(id),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now());
create table public.ly_property_journal_share(id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),actor uuid not null references public.ly_auth_accounts(id),device_id uuid not null references public.ly_auth_devices(id),token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),month text not null check(month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),created_at timestamptz not null default now(),expires_at timestamptz not null check(expires_at>created_at and expires_at<=created_at+interval '72 hours'));
create table public.ly_property_journal_share_revocation(share_id uuid primary key references public.ly_property_journal_share(id),actor uuid not null references public.ly_auth_accounts(id),revoked_at timestamptz not null default now());
create table public.ly_property_reminder_external_attestation(id uuid primary key,org_id uuid not null references public.ly_auth_orgs(id),reminder_id uuid not null references public.ly_property_reminder(id),actor uuid not null references public.ly_auth_accounts(id),status text not null check(status in ('sent_reported','received_reported')),reference text not null check(length(trim(reference)) between 5 and 240),created_at timestamptz not null default now());
create table public.ly_property_mail_job(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_auth_orgs(id),membership_id uuid not null references public.ly_auth_tenant_memberships(id),due_id uuid not null references public.ly_property_due(id),receipt_lookup uuid references public.ly_property_receipt(lookup_id),kind text not null check(kind in ('due','receipt')),stage text not null check(stage in ('before3','due0','late3','late7','late15','manual','receipt')),source text not null check(source in ('automatic','manual')),request_id uuid not null default gen_random_uuid(),created_at timestamptz not null default now(),check((kind='receipt')=(receipt_lookup is not null)),unique(org_id,request_id));
create unique index ly_property_mail_due_auto on public.ly_property_mail_job(due_id,stage) where source='automatic' and kind='due';
create unique index ly_property_mail_receipt_auto on public.ly_property_mail_job(receipt_lookup) where source='automatic' and kind='receipt';
create table public.ly_property_mail_sent(job_id uuid primary key references public.ly_property_mail_job(id),provider_message_id text not null check(length(provider_message_id) between 1 and 250),accepted_at timestamptz not null default now());
create table public.ly_property_mail_cancelled(job_id uuid primary key references public.ly_property_mail_job(id),reason text not null check(reason in ('membership_ended','lease_closed')),cancelled_at timestamptz not null default now());
-- A relation is scoped by the exact due, lease, membership and landlord organization.
create function public.ly_property_mail_relation_active(p_due uuid,p_membership uuid,p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $active$
 select exists(select 1 from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id and l.org_id=d.org_id join public.ly_auth_tenant_memberships m on m.id=l.membership_id and m.landlord_org_id=d.org_id join public.ly_auth_accounts a on a.id=m.tenant_id and a.active where d.id=p_due and d.org_id=p_org and m.id=p_membership and m.state='active' and l.ends_on>=(now() at time zone 'Africa/Douala')::date and not exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id))
$active$;
revoke all on function public.ly_property_mail_relation_active(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_mail_relation_active(uuid,uuid,uuid) to service_role;
create function public.ly_property_mail_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $guard$
begin
 -- Serialize enqueue with the existing membership transition row lock.
 perform 1 from public.ly_auth_tenant_memberships where id=new.membership_id and landlord_org_id=new.org_id for share;
 if not found or not public.ly_property_mail_relation_active(new.due_id,new.membership_id,new.org_id) then return null;end if;
 return new;
end$guard$;
revoke all on function public.ly_property_mail_guard() from public,anon,authenticated;
grant execute on function public.ly_property_mail_guard() to service_role;
create trigger ly_property_mail_guard_before_insert before insert on public.ly_property_mail_job for each row execute function public.ly_property_mail_guard();
create function public.ly_property_mail_cancel_on_end() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $cancel$
begin
 if TG_TABLE_NAME='ly_auth_tenant_memberships' then
  insert into public.ly_property_mail_cancelled(job_id,reason) select j.id,'membership_ended' from public.ly_property_mail_job j where j.membership_id=new.id and j.org_id=new.landlord_org_id and not exists(select 1 from public.ly_property_mail_sent s where s.job_id=j.id) on conflict do nothing;
 else
  insert into public.ly_property_mail_cancelled(job_id,reason) select j.id,'lease_closed' from public.ly_property_mail_job j join public.ly_property_due d on d.id=j.due_id and d.org_id=j.org_id where d.lease_id=new.lease_id and not exists(select 1 from public.ly_property_mail_sent s where s.job_id=j.id) on conflict do nothing;
 end if;
 return new;
end$cancel$;
revoke all on function public.ly_property_mail_cancel_on_end() from public,anon,authenticated;
grant execute on function public.ly_property_mail_cancel_on_end() to service_role;
create trigger ly_property_mail_cancel_membership after update of state on public.ly_auth_tenant_memberships for each row when (old.state is distinct from new.state and new.state='ended') execute function public.ly_property_mail_cancel_on_end();
create trigger ly_property_mail_cancel_lease after insert on public.ly_property_lease_close for each row execute function public.ly_property_mail_cancel_on_end();
create table public.ly_property_bulk_event(actor uuid not null,org_id uuid not null,device uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,primary key(actor,org_id,device,event_id));
do $bulk$declare t text;begin foreach t in array array['ly_property_expense_proof','ly_property_contract','ly_property_contract_revocation','ly_property_declaration','ly_property_declaration_decision','ly_property_declaration_proof','ly_property_batch','ly_property_reminder','ly_property_reminder_decision','ly_property_rebill','ly_property_reminder_delivery','ly_property_reminder_read','ly_property_rebill_payment','ly_property_advance','ly_property_advance_refund','ly_property_advance_allocation','ly_property_lease_request','ly_property_lease_request_decision','ly_property_renewal_reminder','ly_property_lease_notice','ly_property_lease_close','ly_property_lease_renewal','ly_property_journal_share','ly_property_journal_share_revocation','ly_property_reminder_external_attestation','ly_property_mail_job','ly_property_mail_sent','ly_property_mail_cancelled','ly_property_bulk_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert on public.%I to service_role',t);end loop;end$bulk$;
create function public.ly_property_bulk(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p_input jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $bulk$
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
revoke all on function public.ly_property_bulk(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_bulk(uuid,uuid,uuid,text,jsonb) to service_role;

-- The capability grants a frozen journal only, never an authenticated account or contract.
create function public.ly_property_journal_share_read(p_hash text) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $journal_share$
 select jsonb_build_object('month',s.month,'rows',s.snapshot->'rows','expires_at',s.expires_at)
 from public.ly_property_journal_share s join public.ly_auth_devices d on d.id=s.device_id and d.account_id=s.actor and not d.revoked
 where p_hash ~ '^[a-f0-9]{64}$' and s.token_hash=p_hash and s.expires_at>now() and public.ly_bill_owner(s.actor,s.org_id) and public.ly_bill_active(s.org_id)
 and not exists(select 1 from public.ly_property_journal_share_revocation r where r.share_id=s.id)
$journal_share$;
revoke all on function public.ly_property_journal_share_read(text) from public,anon,authenticated;
grant execute on function public.ly_property_journal_share_read(text) to service_role;
create function public.ly_property_mail_on_receipt() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $mail_receipt$
begin
 if current_setting('loyable.business_restore',true)='on' then return new;end if;
 insert into public.ly_property_mail_job(org_id,membership_id,due_id,receipt_lookup,kind,stage,source)
 select new.org_id,m.id,d.id,new.lookup_id,'receipt','receipt','automatic'
 from public.ly_property_payment p join public.ly_property_due d on d.id=p.due_id and d.org_id=p.org_id join public.ly_property_lease l on l.id=d.lease_id and l.org_id=d.org_id join public.ly_auth_tenant_memberships m on m.id=l.membership_id and m.landlord_org_id=new.org_id and m.tenant_id=new.tenant_id
 where p.id=new.id and p.org_id=new.org_id and public.ly_property_mail_relation_active(d.id,m.id,d.org_id) on conflict do nothing;
 return new;
end$mail_receipt$;
revoke all on function public.ly_property_mail_on_receipt() from public,anon,authenticated;
grant execute on function public.ly_property_mail_on_receipt() to service_role;
create trigger ly_property_mail_receipt_after_insert after insert on public.ly_property_receipt for each row execute function public.ly_property_mail_on_receipt();

create function public.ly_property_mail_schedule() returns integer language plpgsql security invoker set search_path=pg_catalog,public as $mail_schedule$
declare n integer;today date:=(now() at time zone 'Africa/Douala')::date;
begin
 insert into public.ly_property_mail_job(org_id,membership_id,due_id,kind,stage,source)
 select d.org_id,m.id,d.id,'due',case today-d.due_on when -3 then 'before3' when 0 then 'due0' when 3 then 'late3' when 7 then 'late7' when 15 then 'late15' end,'automatic'
 from public.ly_property_due d join public.ly_property_lease l on l.id=d.lease_id and l.org_id=d.org_id join public.ly_auth_tenant_memberships m on m.id=l.membership_id and m.landlord_org_id=d.org_id and m.state='active' join public.ly_auth_accounts a on a.id=m.tenant_id and a.active
 where d.kind='rent' and today-d.due_on in (-3,0,3,7,15) and public.ly_bill_active(d.org_id)
 and public.ly_property_mail_relation_active(d.id,m.id,d.org_id)
 and d.amount>coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=d.id and p.org_id=d.org_id),0)
 on conflict do nothing;
 get diagnostics n=row_count;return n;
end$mail_schedule$;
revoke all on function public.ly_property_mail_schedule() from public,anon,authenticated;
grant execute on function public.ly_property_mail_schedule() to service_role;

-- Revalidate live recipient and balance before a future transport reads a job. Never expose to app roles.
create function public.ly_property_mail_prepare(p_job uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $mail_prepare$
 select jsonb_build_object('id',j.id,'kind',j.kind,'stage',j.stage,'email',c.email,'civilite',c.civilite,'name',a.display_name,'locale',a.locale,'due_on',d.due_on,'due_id',d.id,'balance',d.amount-coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=d.id and p.org_id=d.org_id),0),'receipt',case when j.kind='receipt' then r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) else null end)
 from public.ly_property_mail_job j join public.ly_property_due d on d.id=j.due_id and d.org_id=j.org_id join public.ly_property_lease l on l.id=d.lease_id and l.org_id=d.org_id join public.ly_auth_tenant_memberships m on m.id=j.membership_id and m.id=l.membership_id and m.landlord_org_id=j.org_id and m.state='active' join public.ly_auth_accounts a on a.id=m.tenant_id and a.active join public.ly_property_tenant_contact c on c.membership_id=m.id and c.org_id=j.org_id and c.email<>'' left join public.ly_property_receipt r on r.lookup_id=j.receipt_lookup and r.org_id=j.org_id and r.tenant_id=m.tenant_id
 where j.id=p_job and public.ly_bill_active(j.org_id) and public.ly_property_mail_relation_active(j.due_id,j.membership_id,j.org_id) and not exists(select 1 from public.ly_property_mail_cancelled c2 where c2.job_id=j.id) and not exists(select 1 from public.ly_property_mail_sent s where s.job_id=j.id) and ((j.kind='receipt' and r.lookup_id is not null) or (j.kind='due' and d.amount>coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=d.id and p.org_id=d.org_id),0) and (j.source='manual' or (now() at time zone 'Africa/Douala')::date-j.created_at::date<=1)))
$mail_prepare$;
revoke all on function public.ly_property_mail_prepare(uuid) from public,anon,authenticated;
grant execute on function public.ly_property_mail_prepare(uuid) to service_role;

-- Internal delivery state: provider acceptance is not inferred from a reservation.
create table public.ly_property_mail_attempt(job_id uuid primary key references public.ly_property_mail_job(id),token uuid not null,phase text not null check(phase in ('reserved','dispatching','retry','unknown','accepted')),attempts integer not null check(attempts>0),lease_until timestamptz not null,next_try timestamptz not null default now());
alter table public.ly_property_mail_attempt enable row level security;
revoke all on public.ly_property_mail_attempt from public,anon,authenticated;
grant select,insert,update on public.ly_property_mail_attempt to service_role;

create function public.ly_property_mail_claim(p_job uuid,p_token uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $claim$
declare result jsonb;
begin
 if p_job is null or p_token is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-mail:'||p_job::text,0));
 result:=public.ly_property_mail_prepare(p_job);
 if result is null then return null;end if;
 insert into public.ly_property_mail_attempt(job_id,token,phase,attempts,lease_until)
 values(p_job,p_token,'reserved',1,clock_timestamp()+interval '5 minutes')
 on conflict(job_id) do update set token=excluded.token,phase='reserved',attempts=ly_property_mail_attempt.attempts+1,lease_until=excluded.lease_until
 where ly_property_mail_attempt.attempts<5 and ((ly_property_mail_attempt.phase='reserved' and ly_property_mail_attempt.lease_until<clock_timestamp()) or (ly_property_mail_attempt.phase='retry' and ly_property_mail_attempt.next_try<=clock_timestamp()));
 if not found then return null;end if;
 return result;
end$claim$;
create function public.ly_property_mail_dispatch(p_job uuid,p_token uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $dispatch$
declare result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('loyable-mail:'||p_job::text,0));
 result:=public.ly_property_mail_prepare(p_job);
 if result is null then return null;end if;
 update public.ly_property_mail_attempt set phase='dispatching' where job_id=p_job and token=p_token and phase='reserved' and lease_until>clock_timestamp();
 if not found then return null;end if;
 return result;
end$dispatch$;
create function public.ly_property_mail_finish(p_job uuid,p_token uuid,p_outcome text,p_provider_id text default null) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $finish$
begin
 if p_outcome is null or p_outcome not in ('accepted','retry','unknown') or (p_outcome='accepted' and (p_provider_id is null or length(p_provider_id) not between 1 and 250)) or (p_outcome<>'accepted' and p_provider_id is not null) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-mail:'||p_job::text,0));
 update public.ly_property_mail_attempt set phase=p_outcome,next_try=clock_timestamp()+interval '15 minutes'
 where job_id=p_job and token=p_token and (phase='dispatching' or (phase='reserved' and p_outcome='retry'));
 if not found then return false;end if;
 if p_outcome='accepted' then insert into public.ly_property_mail_sent(job_id,provider_message_id) values(p_job,p_provider_id) on conflict(job_id) do nothing;end if;
 return true;
end$finish$;
revoke all on function public.ly_property_mail_claim(uuid,uuid),public.ly_property_mail_dispatch(uuid,uuid),public.ly_property_mail_finish(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.ly_property_mail_claim(uuid,uuid),public.ly_property_mail_dispatch(uuid,uuid),public.ly_property_mail_finish(uuid,uuid,text,text) to service_role;

-- CAP-16/22: service-only notification candidates. One event per device and
-- source version; accepted email is a distinct event from the pending due.
-- No tenant names, amounts, addresses or contact details are sent to push transport.
create function public.ly_property_owner_notification_candidates(p_limit integer default 100) returns table(event_key text,device_id uuid,account_id uuid,org_id uuid,kind text,locale text) language sql stable security invoker set search_path=pg_catalog,public as $notify$
 with events as (
  select j.org_id,'due:'||j.id::text||case when ms.job_id is not null then ':email_accepted' else ':pending' end as event_key,
    case when ms.job_id is not null then 'due_email_accepted' else 'due_pending' end as kind
  from public.ly_property_mail_job j
  join public.ly_property_due z on z.id=j.due_id and z.org_id=j.org_id
  left join public.ly_property_mail_sent ms on ms.job_id=j.id
  where j.kind='due' and public.ly_property_mail_relation_active(j.due_id,j.membership_id,j.org_id)
   and not exists(select 1 from public.ly_property_mail_cancelled c where c.job_id=j.id)
   and (now() at time zone 'Africa/Douala')::date-(j.created_at at time zone 'Africa/Douala')::date between 0 and 1
   and z.amount>coalesce((select sum(p.amount) from public.ly_property_payment p where p.due_id=z.id and p.org_id=z.org_id),0)
  union all
  select p.org_id,'renewal:'||p.id::text,'renewal'
  from (select distinct on (r.lease_id) r.* from public.ly_property_renewal_reminder r order by r.lease_id,r.created_at desc,r.id desc) p
  join public.ly_property_lease l on l.id=p.lease_id and l.org_id=p.org_id
  join public.ly_auth_tenant_memberships m on m.id=l.membership_id and m.landlord_org_id=l.org_id and m.state='active'
  join public.ly_auth_accounts t on t.id=m.tenant_id and t.active
  where p.remind_on<=(now() at time zone 'Africa/Douala')::date and l.ends_on>=(now() at time zone 'Africa/Douala')::date
   and not exists(select 1 from public.ly_property_lease_close c where c.lease_id=l.id)
   and not exists(select 1 from public.ly_property_lease_renewal n where n.previous_id=l.id)
 )
 select e.event_key,dv.id,a.id,e.org_id,e.kind,a.locale from events e
 join public.ly_auth_accounts a on a.org_id=e.org_id and public.ly_bill_owner(a.id,e.org_id)
 join public.ly_auth_devices dv on dv.account_id=a.id and not dv.revoked
 where public.ly_bill_active(e.org_id)
 order by e.event_key,dv.id limit greatest(0,least(coalesce(p_limit,100),1000))
$notify$;
revoke all on function public.ly_property_owner_notification_candidates(integer) from public,anon,authenticated;
grant execute on function public.ly_property_owner_notification_candidates(integer) to service_role;

-- ARC/RES/ASC: distinct entitlement, operational delegations and financial participation.
create table public.ly_architecture(org_id uuid primary key references public.ly_auth_orgs(id),premium_entitled boolean not null default false,multisite boolean not null default false,multi_owner boolean not null default false,multi_associate boolean not null default false,revision bigint not null default 0,check(premium_entitled or not(multisite or multi_owner or multi_associate)));
create table public.ly_manager_grant(org_id uuid not null,account_id uuid not null,site_id uuid not null,capability text not null check(capability in ('property','tenant','lease','payment','expense','deposit','reminder','report','supervision')),can_read boolean not null,can_write boolean not null,amount_limit bigint check(amount_limit between 0 and 1000000000),primary key(account_id,site_id,capability),foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id),check(not can_write or can_read));
create table public.ly_manager_caretaker(org_id uuid not null,manager_id uuid not null,caretaker_id uuid not null,site_id uuid not null,primary key(caretaker_id,site_id),foreign key(manager_id,org_id) references public.ly_auth_accounts(id,org_id),foreign key(caretaker_id,org_id) references public.ly_auth_accounts(id,org_id),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id));
create table public.ly_associate_share(org_id uuid not null,account_id uuid not null,unit_id uuid not null,effective_month date not null check(extract(day from effective_month)=1),bps integer not null check(bps between 0 and 10000),basis text not null default 'unconfirmed' check(basis in ('unconfirmed','net_collected_rent')),convention text not null check(length(trim(convention)) between 5 and 160),actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),primary key(account_id,unit_id,effective_month),foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id));
create table public.ly_associate_payment(id uuid primary key,org_id uuid not null,account_id uuid not null,month date not null check(extract(day from month)=1),amount bigint not null check(amount between 1 and 1000000000),channel text not null check(channel in ('cash','mtn_momo','orange_money')),reference text not null check(length(trim(reference)) between 3 and 120),occurred_on date not null,actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),unique(org_id,channel,reference),foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id));
create table public.ly_associate_payment_reversal(payment_id uuid primary key references public.ly_associate_payment(id),actor uuid not null references public.ly_auth_accounts(id),reason text not null check(length(trim(reason)) between 10 and 500),created_at timestamptz not null default now());

create table public.ly_manager_task(id uuid primary key,org_id uuid not null,site_id uuid not null,caretaker_id uuid not null,title text not null check(length(trim(title)) between 3 and 160),note text not null check(length(note)<=500),due_on date,actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),foreign key(site_id,org_id) references public.ly_auth_sites(id,org_id),foreign key(caretaker_id,org_id) references public.ly_auth_accounts(id,org_id));
create table public.ly_manager_task_event(id uuid primary key,task_id uuid not null references public.ly_manager_task(id),actor uuid not null references public.ly_auth_accounts(id),state text not null check(state in ('in_progress','completed','cancelled')),note text not null check(length(note)<=500),created_at timestamptz not null default now());
create table public.ly_associate_scope(org_id uuid not null,account_id uuid not null,unit_id uuid not null,active boolean not null default true,primary key(account_id,unit_id),foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id),foreign key(unit_id,org_id) references public.ly_property_unit(id,org_id));
create table public.ly_associate_closed_month(org_id uuid not null,account_id uuid not null,month date not null,units jsonb not null,actor uuid not null references public.ly_auth_accounts(id),created_at timestamptz not null default now(),primary key(account_id,month),foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id));
create table public.ly_associate_notice(id uuid primary key default gen_random_uuid(),org_id uuid not null,account_id uuid not null,kind text not null check(kind in ('share_changed','scope_changed','payment_recorded','payment_reversed','month_closed')),created_at timestamptz not null default now(),read_at timestamptz,foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id));
create table public.ly_associate_proof_access(org_id uuid not null,account_id uuid not null,proof_id uuid not null references public.ly_property_expense_proof(id),active boolean not null,actor uuid not null references public.ly_auth_accounts(id),primary key(account_id,proof_id),foreign key(account_id,org_id) references public.ly_auth_accounts(id,org_id));
create table public.ly_arch_event(org_id uuid not null,actor uuid not null,event_id uuid not null,operation text not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(org_id,actor,event_id));
do $arc$ declare t text;begin foreach t in array array['ly_architecture','ly_manager_grant','ly_manager_caretaker','ly_manager_task','ly_manager_task_event','ly_associate_share','ly_associate_payment','ly_associate_payment_reversal','ly_associate_scope','ly_associate_closed_month','ly_associate_notice','ly_associate_proof_access','ly_arch_event'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update,delete on public.%I to service_role',t);end loop;end $arc$;
-- New paid plans determine Premium entitlement; only legacy retains operator-managed entitlement.
create function public.ly_arch_premium_allowed(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $arc$
 select public.ly_bill_active(p_org) and exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and (s.paid_plan='premium' or (s.paid_plan='legacy' and exists(select 1 from public.ly_architecture x where x.org_id=p_org and x.premium_entitled))))
$arc$;
revoke all on function public.ly_arch_premium_allowed(uuid) from public,anon,authenticated;
grant execute on function public.ly_arch_premium_allowed(uuid) to service_role;
create function public.ly_arch_associate_enabled(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $arc$
 select public.ly_arch_premium_allowed(p_org) and exists(select 1 from public.ly_architecture where org_id=p_org and multi_associate)
$arc$;
create function public.ly_arch_manager_access(p_actor uuid,p_org uuid,p_site uuid,p_cap text,p_write boolean,p_amount bigint default null) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $arc$
 select public.ly_bill_active(p_org) and exists(select 1 from public.ly_auth_accounts a join public.ly_auth_scopes sc on sc.account_id=a.id and sc.org_id=a.org_id join public.ly_auth_sites st on st.id=sc.site_id and st.org_id=sc.org_id and st.active join public.ly_manager_grant g on g.account_id=a.id and g.site_id=sc.site_id and g.org_id=a.org_id where a.id=p_actor and a.org_id=p_org and a.role_code='manager' and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)) and sc.site_id=p_site and g.capability=p_cap and g.can_read and (not p_write or g.can_write and (p_amount is null or g.amount_limit is not null and p_amount between 1 and g.amount_limit)))
$arc$;
create function public.ly_arch_manager_operation(p_actor uuid,p_org uuid,p_op text,p jsonb) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $arc$
declare st uuid; cap text; amount_limit bigint; uid uuid; lid uuid; did uuid; financial boolean:=false;
begin
 -- Deliberately exclude inventory quantity changes, organization-wide reports, account/ownership writes and unsafe multi-target operations.
 case
 when p_op in ('create_building','create_unit') then st:=(p->>'site_id')::uuid;cap:='property';
 when p_op in ('rename_unit','save_unit_profile','unit_photo_prepare','unit_photo_register','unit_photo_get') then uid:=(p->>'unit_id')::uuid;cap:='property';
 when p_op='accounting_journal' then st:=nullif(p->>'site_id','')::uuid;cap:='report';if st is null then return false;end if;
 when p_op='save_tenant_contact' then select site_id into st from public.ly_auth_tenant_memberships where id=(p->>'membership_id')::uuid and landlord_org_id=p_org and state='active';cap:='tenant';
 when p_op='create_lease' then uid:=(p->>'unit_id')::uuid;cap:='lease';
 when p_op in ('create_due','generate_schedule','record_lease_notice','close_lease','renew_lease','save_renewal_reminder','contract_prepare','contract_register') then lid:=(p->>'lease_id')::uuid;cap:='lease';
 when p_op in ('contract_get','contract_revoke') then select lease_id into lid from public.ly_property_contract where id=(p->>'contract_id')::uuid and org_id=p_org;cap:='lease';
 when p_op='record_charge' then uid:=(p->>'unit_id')::uuid;cap:='expense';financial:=true;
 when p_op in ('expense_proof_prepare','expense_proof_register','expense_proof_get') then select unit_id into uid from public.ly_property_charge where id=(p->>'expense_id')::uuid and org_id=p_org;cap:='expense';
 when p_op in ('confirm_payment','import_arrears') then if p_op='confirm_payment' then did:=(p->>'due_id')::uuid;else lid:=(p->>'lease_id')::uuid;end if;cap:='payment';financial:=true;
 when p_op='decide_declaration' then select due_id,amount into did,amount_limit from public.ly_property_declaration where id=(p->>'declaration_id')::uuid and org_id=p_org;cap:='payment';
 when p_op='decide_lease_request' then select lease_id into lid from public.ly_property_lease_request where id=(p->>'request_id')::uuid and org_id=p_org;cap:='lease';
 when p_op in ('receive_advance','confirm_batch') then lid:=(p->>'lease_id')::uuid;cap:='payment';financial:=true;
 when p_op='record_rebill' then select unit_id into uid from public.ly_property_charge where id=(p->>'expense_id')::uuid and org_id=p_org;cap:='expense';financial:=true;
 when p_op='queue_manual_receipt_email' then select pp.due_id into did from public.ly_property_receipt r join public.ly_property_payment pp on pp.id=r.id where r.lookup_id=(p->>'lookup_id')::uuid and r.org_id=p_org;cap:='payment';
 when p_op='proof_get' then select due_id into did from public.ly_property_declaration where id=(p->>'declaration_id')::uuid and org_id=p_org;cap:='payment';
 when p_op in ('refund_advance','allocate_advance') then select lease_id into lid from public.ly_property_advance where id=(p->>'advance_id')::uuid and org_id=p_org;cap:='payment';financial:=true;
 when p_op='settle_rebill' then select lease_id into lid from public.ly_property_rebill where id=(p->>'rebill_id')::uuid and org_id=p_org;cap:='payment';financial:=true;
 when p_op='record_deposit' then lid:=(p->>'lease_id')::uuid;cap:='deposit';financial:=true;
 when p_op='draft_reminder' then did:=(p->>'due_id')::uuid;cap:='reminder';
 when p_op in ('decide_reminder','publish_rent_reminder','prepare_reminder_share','queue_manual_reminder_email','attest_external_reminder') then select due_id into did from public.ly_property_reminder where id=(p->>'reminder_id')::uuid and org_id=p_org;cap:='reminder';
 else return false;end case;
 if did is not null then select lease_id into lid from public.ly_property_due where id=did and org_id=p_org;end if;
 if lid is not null then select unit_id into uid from public.ly_property_lease where id=lid and org_id=p_org;end if;
 if uid is not null then select site_id into st from public.ly_property_unit where id=uid and org_id=p_org;end if;
 if financial then amount_limit:=(p->>'amount')::bigint;if amount_limit is null then return false;end if;end if;
 return coalesce(public.ly_arch_manager_access(p_actor,p_org,st,cap,p_op not in ('unit_photo_get','expense_proof_get','contract_get','proof_get','accounting_journal'),amount_limit),false);
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end $arc$;
create function public.ly_arch_workspace(p_actor uuid,p_org uuid,p_device uuid,p_operation text,p jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $arc$
declare a public.ly_auth_accounts%rowtype; cfg public.ly_architecture%rowtype; owner boolean; eid uuid; target uuid; st uuid; uid uuid; effective date; bp integer; cap text; kind text; lim bigint; rowdata jsonb; old public.ly_arch_event%rowtype; result jsonb; selected uuid[]; m date; total bigint; revenue bigint; expenses bigint; share_value bigint; sent bigint; snapshot jsonb; proof_meta jsonb; task public.ly_manager_task%rowtype; task_state text; task_actor boolean;
begin
 select * into a from public.ly_auth_accounts where id=p_actor and org_id=p_org and active and not reset_pending and not password_change_required and (role_code='owner' or (discovery_completed and tour_completed));
 if not found or not public.ly_bill_active(p_org) or not exists(select 1 from public.ly_auth_devices where id=p_device and account_id=p_actor and not revoked) or jsonb_typeof(p) is distinct from 'object' then return null;end if;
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
end $arc$;
revoke all on function public.ly_arch_associate_enabled(uuid),public.ly_arch_manager_access(uuid,uuid,uuid,text,boolean,bigint),public.ly_arch_manager_operation(uuid,uuid,text,jsonb),public.ly_arch_workspace(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_arch_associate_enabled(uuid),public.ly_arch_manager_access(uuid,uuid,uuid,text,boolean,bigint),public.ly_arch_manager_operation(uuid,uuid,text,jsonb),public.ly_arch_workspace(uuid,uuid,uuid,text,jsonb) to service_role;

create table public.ly_arch_entitlement_audit(id uuid primary key default gen_random_uuid(),org_id uuid not null references public.ly_auth_orgs(id),actor uuid not null references public.ly_auth_accounts(id),enabled boolean not null,note text not null check(length(trim(note)) between 10 and 500),created_at timestamptz not null default now());
alter table public.ly_arch_entitlement_audit enable row level security;
revoke all on public.ly_arch_entitlement_audit from public,anon,authenticated;
grant select,insert on public.ly_arch_entitlement_audit to service_role;
create function public.ly_arch_entitlement_set(p_actor uuid,p_login text,p_enabled boolean,p_note text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $arc$
declare target_org uuid;
begin
 if p_enabled is null or length(trim(coalesce(p_note,''))) not between 10 and 500 or not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_operators x on x.account_id=a.id and x.active join public.ly_auth_orgs o on o.id=a.org_id and o.active where a.id=p_actor and a.role_code='support' and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed))) then return false;end if;
 select org_id into target_org from public.ly_auth_accounts where login_id=p_login and role_code='owner' and active;
 if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-property:'||target_org::text,0));
 -- New tariffs derive Premium from paid plan, not an operator toggle.
 if exists(select 1 from public.ly_bill_subscription s where s.org_id=target_org and s.paid_plan in ('access','premium')) then return false;end if;
 -- Preserve grandfathered portfolios; removing Premium never deletes data. Explicit migration policy before production.
 insert into public.ly_architecture(org_id,premium_entitled,multisite,multi_owner,multi_associate) values(target_org,p_enabled,p_enabled and (select count(*)>1 from public.ly_auth_sites where org_id=target_org and active),p_enabled and exists(select 1 from public.ly_property_principal where org_id=target_org),false)
 on conflict(org_id) do update set premium_entitled=excluded.premium_entitled,multisite=excluded.premium_entitled and ly_architecture.multisite,multi_owner=excluded.premium_entitled and ly_architecture.multi_owner,multi_associate=excluded.premium_entitled and ly_architecture.multi_associate,revision=ly_architecture.revision+1;
 insert into public.ly_arch_entitlement_audit(org_id,actor,enabled,note) values(target_org,p_actor,p_enabled,trim(p_note));
 return true;
end $arc$;
revoke all on function public.ly_arch_entitlement_set(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.ly_arch_entitlement_set(uuid,text,boolean,text) to service_role;


-- Receipt scope resolves immutable source IDs, never labels from the receipt snapshot.
create function public.ly_arch_receipt_site(p_org uuid,p_lookup uuid) returns uuid language sql stable security invoker set search_path=pg_catalog,public as $arc$
 select u.site_id from (
 select d.lease_id from public.ly_property_receipt r join public.ly_property_payment p on p.id=r.id join public.ly_property_due d on d.id=p.due_id where r.org_id=p_org and r.lookup_id=p_lookup
 union all select d.lease_id from public.ly_property_quittance r join public.ly_property_due d on d.id=r.id where r.org_id=p_org and r.lookup_id=p_lookup
 union all select dp.lease_id from public.ly_property_deposit_receipt r join public.ly_property_deposit dp on dp.id=r.id where r.org_id=p_org and r.lookup_id=p_lookup
 union all select ad.lease_id from public.ly_property_finance_receipt r join public.ly_property_advance ad on r.kind='advance' and ad.id=r.source_id where r.org_id=p_org and r.lookup_id=p_lookup
 union all select ad.lease_id from public.ly_property_finance_receipt r join public.ly_property_advance_refund ar on r.kind='advance_refund' and ar.id=r.source_id join public.ly_property_advance ad on ad.id=ar.advance_id where r.org_id=p_org and r.lookup_id=p_lookup
 union all select rb.lease_id from public.ly_property_finance_receipt r join public.ly_property_rebill_payment rp on r.kind='rebill' and rp.id=r.source_id join public.ly_property_rebill rb on rb.id=rp.rebill_id where r.org_id=p_org and r.lookup_id=p_lookup
 ) refs join public.ly_property_lease l on l.id=refs.lease_id and l.org_id=p_org join public.ly_property_unit u on u.id=l.unit_id and u.org_id=p_org
$arc$;
revoke all on function public.ly_arch_receipt_site(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_arch_receipt_site(uuid,uuid) to service_role;

create or replace function public.ly_property_receipt_read(p_actor uuid,p_org uuid,p_device uuid,p_lookup uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select r.snapshot||jsonb_build_object('lookup_id',r.lookup_id,'issued_at',r.issued_at) from (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_finance_receipt) r
 join public.ly_auth_accounts a on a.id=p_actor and a.org_id=p_org
 join public.ly_auth_orgs o on o.id=a.org_id and o.active
 join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where r.lookup_id=p_lookup and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)) and ((a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) or (a.role_code='manager' and r.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,public.ly_arch_receipt_site(p_org,r.lookup_id),case when r.snapshot->>'document_kind'='deposit' then 'deposit' else 'payment' end,false)));
$ly$;
revoke all on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_read(uuid,uuid,uuid,uuid) to service_role;
create or replace function public.ly_property_receipt_list(p_actor uuid,p_org uuid,p_device uuid,p_offset integer) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $ly$
 select jsonb_build_object('documents',coalesce((select jsonb_agg(to_jsonb(x) order by x.issued_at desc,x.lookup_id) from
 (select r.lookup_id,r.snapshot->>'number' as number,coalesce(r.snapshot->>'document_kind','receipt') as kind,r.snapshot->>'period' as period,r.snapshot->>'unit' as unit,r.snapshot->>'tenant' as tenant,r.issued_at from
 (select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_quittance union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_deposit_receipt union all select org_id,tenant_id,lookup_id,snapshot,issued_at from public.ly_property_finance_receipt) r
 where (a.role_code='owner' and r.org_id=p_org) or (a.role_code='tenant' and r.tenant_id=p_actor) or (a.role_code='manager' and r.org_id=p_org and public.ly_arch_manager_access(p_actor,p_org,public.ly_arch_receipt_site(p_org,r.lookup_id),case when r.snapshot->>'document_kind'='deposit' then 'deposit' else 'payment' end,false)) order by r.issued_at desc,r.lookup_id limit 50 offset p_offset)x),'[]'::jsonb))
 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id and o.active join public.ly_auth_devices d on d.id=p_device and d.account_id=a.id and not d.revoked
 where a.id=p_actor and a.org_id=p_org and a.role_code in ('owner','tenant','manager') and a.active and not a.reset_pending and not a.password_change_required and (a.role_code='owner' or (a.discovery_completed and a.tour_completed)) and p_offset between 0 and 1000000;
$ly$;
revoke all on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.ly_property_receipt_list(uuid,uuid,uuid,integer) to service_role;



-- FREE: separate enrollment, verified live inventory, serialized quota on all table writers.
create function public.ly_bill_free_inventory_ok(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select (select count(*) from public.ly_property_unit where org_id=p_org)<=1
 and (select count(distinct tenant_id) from public.ly_auth_tenant_memberships where landlord_org_id=p_org and state in ('pending','active'))<=2
 and (select count(*) from public.ly_auth_sites where org_id=p_org and active)<=1
$free$;
create or replace function public.ly_bill_free_active(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select public.ly_bill_free_enrolled(p_org) and public.ly_bill_free_inventory_ok(p_org)
 and exists(select 1 from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id and o.active where s.org_id=p_org and not s.administratively_suspended and s.room_count=(select count(*) from public.ly_property_unit where org_id=p_org))
$free$;
create function public.ly_bill_free_available(p_actor uuid,p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select public.ly_bill_owner(p_actor,p_org) and public.ly_bill_free_inventory_ok(p_org)
 and not exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and (s.valid_until is not null or s.paid_rooms<>0 or s.administratively_suspended or s.room_count<>(select count(*) from public.ly_property_unit where org_id=p_org)))
 and not exists(select 1 from public.ly_bill_period where org_id=p_org)
 and not exists(select 1 from public.ly_bill_payment p join public.ly_bill_intent i on i.id=p.intent_id where i.org_id=p_org)
$free$;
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
create trigger ly_free_unit_quota before insert or update on public.ly_property_unit for each row execute function public.ly_bill_free_quota_guard();
create trigger ly_free_tenant_quota before insert or update on public.ly_auth_tenant_memberships for each row execute function public.ly_bill_free_quota_guard();
create trigger ly_free_site_quota before insert or update on public.ly_auth_sites for each row execute function public.ly_bill_free_quota_guard();
revoke all on function public.ly_bill_free_inventory_ok(uuid),public.ly_bill_free_available(uuid,uuid),public.ly_bill_free_activate(uuid,uuid),public.ly_bill_free_quota_guard() from public,anon,authenticated;
grant execute on function public.ly_bill_free_inventory_ok(uuid),public.ly_bill_free_available(uuid,uuid),public.ly_bill_free_activate(uuid,uuid),public.ly_bill_free_quota_guard() to service_role;
commit;


-- FREE document generation: initial allowance, no automatic reset before commercial arbitration.
-- Candidate only. A distinct event consumes one generation; replay must match the exact payload.
begin;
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
revoke all on function public.ly_property_draft_allowance(uuid,uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_draft_allowance(uuid,uuid,uuid,text,jsonb) to service_role;
commit;


-- Authoritative document body; reserve only for an actual server-generated draft.
begin;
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
revoke all on function public.ly_property_draft_generate(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.ly_property_draft_generate(uuid,uuid,uuid,jsonb) to service_role;
commit;
