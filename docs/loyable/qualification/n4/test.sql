begin;
do $ly$
declare o uuid:=gen_random_uuid();a uuid:=gen_random_uuid();au uuid:=gen_random_uuid();s uuid:=gen_random_uuid();dev uuid:=gen_random_uuid();personal uuid:=gen_random_uuid();tenant uuid:=gen_random_uuid();tu uuid:=gen_random_uuid();mem uuid:=gen_random_uuid();unit uuid:=gen_random_uuid();lease uuid:=gen_random_uuid();due uuid:=gen_random_uuid();pay uuid:=gen_random_uuid();inp jsonb;r jsonb;arch jsonb;lookup uuid;dep_lookup uuid;dep_arch jsonb;td uuid:=gen_random_uuid(); mail_id uuid; mail_token uuid:=gen_random_uuid(); bld uuid:=gen_random_uuid(); principal uuid:=gen_random_uuid(); profile_id uuid:=gen_random_uuid(); profile2 uuid:=gen_random_uuid(); other_site uuid:=gen_random_uuid();
begin
 insert into auth.users values(au),(tu);
 insert into public.ly_auth_orgs(id,name) values(o,'Property owner'),(personal,'Personal tenant');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(a,au,'LY-N4OWNER','n4-owner@example.invalid',o,'Owner','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']),(tenant,tu,'LY-N4TENANT','n4-tenant@example.invalid',personal,'Tenant','tenant',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
 insert into public.ly_auth_personal_tenants values(tenant,personal);
 insert into public.ly_auth_sites(id,org_id,name) values(s,o,'Property site');
 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(dev,a,gen_random_uuid(),gen_random_uuid(),'n4-fixture');
 insert into public.ly_auth_tenant_memberships(id,tenant_id,landlord_org_id,site_id,created_by,state) values(mem,tenant,o,s,a,'active');
 insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o,0,0,now()+interval '1 day');
 inp:=jsonb_build_object('event_id',unit,'site_id',s,'label','Studio A');r:=public.ly_property_workspace(a,o,dev,'create_unit',inp);
 if r->>'ok' is distinct from 'true' then raise exception 'unit %',r;end if;
 if public.ly_property_workspace(a,o,dev,'create_unit',inp) is distinct from r then raise exception 'unit replay';end if;
 if public.ly_property_workspace(a,o,dev,'create_unit',inp||'{"label":"collision"}')->>'error' is distinct from 'event_conflict' then raise exception 'collision';end if;
 if (select room_count from public.ly_bill_subscription where org_id=o)<>1 then raise exception 'projection';end if;
 if public.ly_property_workspace(a,personal,dev,'list','{}') is not null or public.ly_property_workspace(a,o,gen_random_uuid(),'list','{}') is not null then raise exception 'scope';end if;
 inp:=jsonb_build_object('event_id',lease,'unit_id',unit,'membership_id',mem,'starts_on','2026-12-01','ends_on','2027-11-30','monthly_rent',50000);
 if public.ly_property_workspace(a,o,dev,'create_lease',inp)->>'ok' is distinct from 'true' then raise exception 'lease';end if;
 if public.ly_property_workspace(a,o,dev,'create_lease',inp||jsonb_build_object('event_id',gen_random_uuid()))->>'error' is distinct from 'lease_overlap' then raise exception 'overlap';end if;
 inp:=jsonb_build_object('event_id',due,'lease_id',lease,'due_on','2026-12-05','amount',1);
 if public.ly_property_workspace(a,o,dev,'create_due',inp)->>'ok' is distinct from 'true' then raise exception 'due';end if;
 if (select amount from public.ly_property_due where id=due)<>50000 then raise exception 'client amount accepted';end if;
 if public.ly_property_workspace(a,o,dev,'create_due',inp||jsonb_build_object('event_id',gen_random_uuid(),'due_on','2026-12-20'))->>'error' is distinct from 'monthly_due_exists' then raise exception 'duplicate month';end if;
 inp:=jsonb_build_object('event_id',pay,'due_id',due,'amount',20000,'channel','cash','reference','TEST-01');
 -- Execute payment RPCs with the gateway's database role, using the fixture owner only for setup.
 set local role service_role;
 if has_any_column_privilege(current_user,'public.ly_property_due','UPDATE') then raise exception 'unnecessary due UPDATE privilege';end if;
 r:=public.ly_property_workspace(a,o,dev,'confirm_payment',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_workspace(a,o,dev,'confirm_payment',inp) is distinct from r then raise exception 'payment/replay';end if;
 if public.ly_property_workspace(a,o,dev,'confirm_payment',inp||jsonb_build_object('event_id',gen_random_uuid(),'amount',30001,'reference','TEST-02'))->>'error' is distinct from 'overpayment' then raise exception 'overpayment';end if;
 r:=public.ly_property_workspace(a,o,dev,'list','{}');if r#>>'{data,dues,0,balance}' is distinct from '30000' then raise exception 'balance %',r;end if;
 if r#>>'{data,units,0,site_id}' is distinct from s::text or r#>>'{data,leases,0,unit_id}' is distinct from unit::text or r#>>'{data,dues,0,lease_id}' is distinct from lease::text or r#>>'{data,payments,0,due_id}' is distinct from due::text then raise exception 'report scope join projection';end if;
 select lookup_id into lookup from public.ly_property_receipt where id=pay;
 arch:=public.ly_property_receipt_read(a,o,dev,lookup);
 if arch->>'paid' is distinct from '20000' or arch->>'remaining' is distinct from '30000' or arch->>'period_settled' is distinct from 'false' then raise exception 'receipt snapshot %',arch;end if;
 if exists(select 1 from public.ly_property_quittance where id=due) then raise exception 'premature quittance';end if;
 if (select count(*) from public.ly_property_receipt where id=pay)<>1 then raise exception 'receipt duplication';end if;
 reset role;
 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(td,tenant,gen_random_uuid(),gen_random_uuid(),'n4-tenant-fixture');
 set local role service_role;
 if public.ly_property_workspace(tenant,personal,td,'confirm_payment',inp||jsonb_build_object('event_id',gen_random_uuid(),'reference','TENANT-DENIED')) is not null then raise exception 'tenant confirmation';end if;
 if public.ly_property_receipt_read(tenant,personal,td,lookup) is distinct from arch or public.ly_property_receipt_read(tenant,personal,dev,lookup) is not null then raise exception 'receipt scope';end if;
 reset role;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'membership_id',mem,'phone','+237699000001','contact_name','Contact fixture','contact_phone','699000002');
 r:=public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp) is distinct from r then raise exception 'contact save/replay';end if;
 if public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp||'{"phone":"699000003"}')->>'error' is distinct from 'event_conflict' then raise exception 'contact collision';end if;
 if public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp||jsonb_build_object('event_id',gen_random_uuid(),'membership_id',gen_random_uuid())) is not null or public.ly_property_workspace(tenant,personal,td,'save_tenant_contact',inp) is not null then raise exception 'contact scope';end if;
 if public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp||jsonb_build_object('event_id',gen_random_uuid(),'phone','abc')) is not null or public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp||jsonb_build_object('event_id',gen_random_uuid(),'contact_phone','')) is not null then raise exception 'contact invalid';end if;
 if public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,tenant_directory,0,phone}' is distinct from '+237699000001' or public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,tenant_directory,0,contact_name}' is distinct from 'Contact fixture' then raise exception 'contact projection';end if;
 if exists(select 1 from public.ly_property_event where org_id=o and operation='save_tenant_contact' and (input ? 'phone' or input ? 'contact_name' or not (input ? 'digest'))) or has_table_privilege('authenticated','public.ly_property_tenant_contact','SELECT') or has_column_privilege('service_role','public.ly_property_tenant_contact','org_id','UPDATE') then raise exception 'contact privacy';end if;
 inp:=inp||jsonb_build_object('event_id',gen_random_uuid(),'phone','','contact_name','','contact_phone','');
 if public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp)->>'ok' is distinct from 'true' or public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,tenant_directory,0,phone}' is distinct from '' then raise exception 'clear contacts';end if;
 inp:=inp||jsonb_build_object('event_id',gen_random_uuid(),'phone','699000004','email','tenant@example.invalid','civilite','m');
 if public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp)->>'ok' is distinct from 'true' then raise exception 'contact restore';end if;
 -- Three explicitly selected salutations; no inference from names or emergency contacts.
 declare salutation_value text; begin
 for salutation_value in select unnest(array['m','mme','mlle','']) loop
  r:=public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp||jsonb_build_object('event_id',gen_random_uuid(),'civilite',salutation_value,'contact_name','Contact urgence','contact_phone','699000002'));
  if r->>'ok' is distinct from 'true' or public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,tenant_directory,0,civilite}' is distinct from salutation_value then raise exception 'salutation persistence';end if;
 end loop;
 if public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp||jsonb_build_object('event_id',gen_random_uuid(),'civilite','invalid')) is not null then raise exception 'unknown salutation accepted';end if;
 if public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,tenant_directory,0,contact_phone}' is distinct from '699000002' then raise exception 'emergency phone persistence';end if;
 end;
 -- Separation regression: queue existing payment receipt before ending the relationship.
 if not exists(select 1 from public.ly_property_mail_job where membership_id=mem and kind='receipt') then raise exception 'receipt job missing before separation';end if;
 select id into mail_id from public.ly_property_mail_job where membership_id=mem and kind='receipt' limit 1;
 if public.ly_property_mail_claim(mail_id,mail_token)->>'email' is distinct from 'tenant@example.invalid' or public.ly_property_mail_claim(mail_id,gen_random_uuid()) is not null then raise exception 'exclusive claim and contact';end if;
 insert into public.ly_property_mail_job(org_id,membership_id,due_id,kind,stage,source) values(o,mem,due,'due','manual','manual');
 if not exists(select 1 from public.ly_property_owner_notification_candidates(100) c where c.org_id=o and c.device_id=dev and c.kind='due_pending') or exists(select 1 from public.ly_property_owner_notification_candidates(100) c where c.device_id=td or c.kind='due_email_accepted') then raise exception 'owner notification scope/pending';end if;
 -- CAP-16 accepted state requires a successful dispatch reservation and provider acceptance.
 select id into mail_id from public.ly_property_mail_job where membership_id=mem and kind='due' and source='manual' limit 1;
 if public.ly_property_mail_claim(mail_id,mail_token) is null then raise exception 'due mail reservation';end if;
 if public.ly_property_mail_finish(mail_id,mail_token,'accepted','synthetic-provider-id') then raise exception 'acceptance before dispatch';end if;
 if public.ly_property_mail_dispatch(mail_id,mail_token) is null then raise exception 'due mail dispatch';end if;
 if public.ly_property_mail_finish(mail_id,mail_token,'accepted',null) then raise exception 'missing provider proof';end if;
 if not public.ly_property_mail_finish(mail_id,mail_token,'accepted','synthetic-provider-id') then raise exception 'accepted due proof';end if;
 if not exists(select 1 from public.ly_property_owner_notification_candidates(100) c where c.org_id=o and c.kind='due_email_accepted' and c.device_id=dev) then raise exception 'accepted push projection';end if;
 if not exists(select 1 from jsonb_array_elements(public.ly_property_bulk(a,o,dev,'bulk_list','{}')#>'{data,mail_notifications}') x where x->>'id'=mail_id::text and x->>'sent_at' is not null) then raise exception 'accepted owner display';end if;
 -- Restore original receipt job to exercise separation between claim and dispatch.
 select id into mail_id from public.ly_property_mail_job where membership_id=mem and kind='receipt' limit 1;
 update public.ly_auth_tenant_memberships set state='ended' where id=mem;
 if exists(select 1 from public.ly_property_owner_notification_candidates(100) c where c.org_id=o and c.kind='due_pending') then raise exception 'separation suppresses push candidate';end if;
 if public.ly_property_mail_dispatch(mail_id,mail_token) is not null then raise exception 'separation between claim and send';end if;
 if public.ly_property_bulk(a,o,dev,'queue_manual_receipt_email',jsonb_build_object('event_id',gen_random_uuid(),'lookup_id',lookup,'confirmed',true)) is not null then raise exception 'manual after separation';end if;
 if exists(select 1 from public.ly_property_mail_job j where j.membership_id=mem and not exists(select 1 from public.ly_property_mail_sent x where x.job_id=j.id) and not exists(select 1 from public.ly_property_mail_cancelled x where x.job_id=j.id and x.reason='membership_ended')) then raise exception 'separation must cancel unsent jobs';end if;
 if exists(select 1 from public.ly_property_mail_job j where j.membership_id=mem and public.ly_property_mail_prepare(j.id) is not null) then raise exception 'ended mail prepare refused';end if;
 if exists(select 1 from jsonb_array_elements(public.ly_property_bulk(a,o,dev,'bulk_list','{}')#>'{data,mail_notifications}') x join public.ly_property_mail_job j on j.id=(x->>'id')::uuid where j.membership_id=mem and x->>'sent_at' is null) then raise exception 'ended pending notifications hidden';end if;
 insert into public.ly_property_mail_job(org_id,membership_id,due_id,kind,stage,source) values(o,mem,due,'due','manual','manual');
 if found then raise exception 'ended direct enqueue refused';end if;
 if has_table_privilege('authenticated','public.ly_property_mail_cancelled','SELECT') or has_function_privilege('authenticated','public.ly_property_mail_relation_active(uuid,uuid,uuid)','EXECUTE') then raise exception 'mail cancellation ACL';end if;
 if public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,tenant_directory,0,phone}' is distinct from '' or public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,tenant_directory,0,editable}' is distinct from 'false' or public.ly_property_workspace(a,o,dev,'save_tenant_contact',inp||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'ended membership contacts';end if;
 if public.ly_property_receipt_read(tenant,personal,td,lookup) is distinct from arch then raise exception 'historical tenant';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'due_on','2026-09-05','amount',80000,'evidence_note','Reprise du registre antérieur signé');
 if public.ly_property_workspace(a,o,dev,'import_arrears',inp)->>'ok' is distinct from 'true' then raise exception 'arrears import';end if;
 if public.ly_property_workspace(a,o,dev,'import_arrears',inp||jsonb_build_object('event_id',gen_random_uuid()))->>'error' is distinct from 'monthly_due_exists' then raise exception 'arrears duplicate';end if;
 if public.ly_property_receipt_read(a,o,dev,lookup) is distinct from arch then raise exception 'receipt changed after import';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',30000,'channel','orange_money','reference','TEST-SETTLE-02');
 set local role service_role;
 r:=public.ly_property_workspace(a,o,dev,'confirm_payment',inp);
 if r->>'ok' is distinct from 'true' then raise exception 'final payment';end if;
 if exists(select 1 from public.ly_property_mail_job j join public.ly_property_receipt rr on rr.lookup_id=j.receipt_lookup where rr.id=(inp->>'event_id')::uuid) then raise exception 'late payment must not generate mail';end if;
 if not exists(select 1 from public.ly_property_receipt where id=(inp->>'event_id')::uuid and snapshot->>'period_settled'='true' and snapshot->>'remaining'='80000' and snapshot->>'arrears'='80000') then raise exception 'receipt final balance';end if;
 if public.ly_property_receipt_read(a,o,dev,lookup) is distinct from arch then raise exception 'receipt changed after later payment';end if;
 if not exists(select 1 from public.ly_property_quittance q where q.id=due and q.snapshot->>'document_kind'='quittance' and q.snapshot->>'paid'='50000' and q.snapshot->>'remaining'='0') then raise exception 'quittance missing or wrong period';end if;
 if (select public.ly_property_receipt_read(tenant,personal,td,q.lookup_id)->>'document_kind' from public.ly_property_quittance q where q.id=due) is distinct from 'quittance' then raise exception 'tenant historical quittance';end if;
 if has_table_privilege('service_role','public.ly_property_quittance','UPDATE') or has_table_privilege('authenticated','public.ly_property_quittance','SELECT') then raise exception 'quittance acl';end if;
 reset role;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'from','2026-12-01','through','2027-03-31','day',31);
 r:=public.ly_property_workspace(a,o,dev,'generate_schedule',inp);
 if r#>>'{data,generated}' is distinct from '3' then raise exception 'schedule %',r;end if;
 if public.ly_property_workspace(a,o,dev,'generate_schedule',inp) is distinct from r then raise exception 'schedule replay';end if;
 if not exists(select 1 from public.ly_property_due z where z.lease_id=lease and z.due_on='2027-02-28') then raise exception 'month clamp';end if;
 if public.ly_property_workspace(a,o,dev,'generate_schedule',inp||jsonb_build_object('event_id',gen_random_uuid()))#>>'{data,generated}' is distinct from '0' then raise exception 'schedule duplicate';end if;
 if public.ly_property_workspace(a,o,dev,'list','{}')#>>'{data,arrears,0,outstanding}' is distinct from '80000' then raise exception 'arrears projection';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'kind','quote','description','Travaux plomberie','occurred_on','2026-11-01','amount',25000,'reference','QUOTE-1');
 if public.ly_property_workspace(a,o,dev,'record_charge',inp)->>'ok' is distinct from 'true' then raise exception 'quote';end if;
 inp:=inp||jsonb_build_object('quote_id',inp->>'event_id','event_id',gen_random_uuid(),'kind','expense','amount',20000,'reference','EXPENSE-1');
 r:=public.ly_property_workspace(a,o,dev,'record_charge',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_workspace(a,o,dev,'record_charge',inp) is distinct from r then raise exception 'expense or replay';end if;
 if public.ly_property_workspace(a,o,dev,'record_charge',inp||jsonb_build_object('event_id',gen_random_uuid()))->>'ok' is distinct from 'false' then raise exception 'duplicate expense';end if;
 if public.ly_property_workspace(a,o,dev,'record_charge',inp||jsonb_build_object('event_id',gen_random_uuid(),'reference','EXPENSE-2','quote_id',gen_random_uuid())) is not null then raise exception 'foreign quote';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'kind','received','amount',100000,'occurred_on','2026-11-01','reference','DEPOSIT-1','justification','Caution reçue et confirmée');
 r:=public.ly_property_workspace(a,o,dev,'record_deposit',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_workspace(a,o,dev,'record_deposit',inp) is distinct from r then raise exception 'deposit receipt or replay';end if;
 select dr.lookup_id into dep_lookup from public.ly_property_deposit_receipt dr where dr.id=(inp->>'event_id')::uuid;
 dep_arch:=public.ly_property_receipt_read(a,o,dev,dep_lookup);
 if dep_arch->>'document_kind' is distinct from 'deposit' or dep_arch->>'paid' is distinct from '100000' or dep_arch->>'deposit_after' is distinct from '100000' then raise exception 'deposit snapshot %',dep_arch;end if;
 if public.ly_property_receipt_read(tenant,personal,td,dep_lookup) is distinct from dep_arch or public.ly_property_receipt_read(tenant,personal,dev,dep_lookup) is not null then raise exception 'deposit archive scope';end if;
 inp:=inp||jsonb_build_object('event_id',gen_random_uuid(),'kind','returned','amount',40000,'reference','DEPOSIT-2','justification','Restitution partielle confirmée');
 if public.ly_property_workspace(a,o,dev,'record_deposit',inp)->>'ok' is distinct from 'true' then raise exception 'deposit return';end if;
 if public.ly_property_workspace(a,o,dev,'record_deposit',inp||jsonb_build_object('event_id',gen_random_uuid(),'amount',60001,'reference','DEPOSIT-3'))->>'error' is distinct from 'deposit_balance_or_date' then raise exception 'deposit overdraw';end if;
 inp:=inp||jsonb_build_object('event_id',gen_random_uuid(),'kind','retained','amount',10000,'reference','DEPOSIT-4','justification','Retenue justifiée et documentée');
 if public.ly_property_workspace(a,o,dev,'record_deposit',inp)->>'ok' is distinct from 'true' then raise exception 'retention';end if;
 if (select sum(case when t.kind='received' then t.amount else -t.amount end) from public.ly_property_deposit t where t.lease_id=lease)<>50000 then raise exception 'deposit balance';end if;
 if public.ly_property_receipt_read(a,o,dev,dep_lookup) is distinct from dep_arch or (select count(*) from public.ly_property_deposit_receipt where org_id=o)<>1 then raise exception 'deposit archive changed or issued for refund';end if;
 if has_table_privilege('authenticated','public.ly_property_deposit_receipt','SELECT') or has_table_privilege('service_role','public.ly_property_deposit_receipt','UPDATE') then raise exception 'deposit archive acl';end if;
 if (select sum(c.amount) from public.ly_property_charge c where c.org_id=o and c.kind='expense')<>20000 then raise exception 'quotes counted';end if;
 if has_table_privilege('authenticated','public.ly_property_deposit','SELECT') or has_table_privilege('authenticated','public.ly_property_charge','SELECT') then raise exception 'new acl';end if;
 if has_table_privilege('service_role','public.ly_property_receipt','UPDATE') or has_table_privilege('authenticated','public.ly_property_receipt','SELECT') then raise exception 'archive immutability/acl';end if;
 if has_table_privilege('authenticated','public.ly_property_payment','SELECT') or has_function_privilege('anon','public.ly_property_workspace(uuid,uuid,uuid,text,jsonb)','EXECUTE') then raise exception 'direct acl';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'label','Studio A rénové');
 r:=public.ly_property_workspace(a,o,dev,'rename_unit',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_workspace(a,o,dev,'rename_unit',inp) is distinct from r then raise exception 'rename/replay';end if;
 if public.ly_property_workspace(a,o,dev,'rename_unit',inp||'{"label":"Collision"}')->>'error' is distinct from 'event_conflict' then raise exception 'rename collision';end if;
 if public.ly_property_workspace(a,o,dev,'rename_unit',inp||jsonb_build_object('event_id',gen_random_uuid(),'unit_id',gen_random_uuid())) is not null then raise exception 'foreign unit rename';end if;
 if public.ly_property_workspace(a,o,dev,'rename_unit',inp||jsonb_build_object('event_id',gen_random_uuid(),'label',' ')) is not null then raise exception 'empty rename';end if;
 if (select label from public.ly_property_unit where id=unit) is distinct from 'Studio A rénové' or (select room_count from public.ly_bill_subscription where org_id=o)<>1 or public.ly_property_receipt_read(a,o,dev,lookup) is distinct from arch or public.ly_property_receipt_read(a,o,dev,dep_lookup) is distinct from dep_arch then raise exception 'rename projection or archive integrity';end if;
 if has_column_privilege('authenticated','public.ly_property_unit','label','UPDATE') or has_column_privilege('service_role','public.ly_property_unit','site_id','UPDATE') then raise exception 'rename grants';end if;
 update public.ly_auth_devices set revoked=true where id=dev;if public.ly_property_workspace(a,o,dev,'list','{}') is not null then raise exception 'revocation';end if;
 update public.ly_auth_devices set revoked=false where id=dev;update public.ly_bill_subscription set valid_until=null where org_id=o;
 if public.ly_property_workspace(a,o,dev,'list','{}') is not null then raise exception 'subscription';end if;
 if public.ly_property_receipt_read(a,o,dev,lookup) is distinct from arch then raise exception 'historic owner';end if;
 if public.ly_property_receipt_read(a,o,dev,dep_lookup) is distinct from dep_arch then raise exception 'historic deposit';end if;
 r:=public.ly_property_receipt_list(a,o,dev,0);
 if jsonb_array_length(r->'documents')<>4 or not exists(select 1 from jsonb_array_elements(r->'documents') x where x->>'lookup_id'=dep_lookup::text and x->>'kind'='deposit') then raise exception 'owner archive list %',r;end if;
 if public.ly_property_receipt_list(tenant,personal,td,0) is distinct from r or public.ly_property_receipt_list(tenant,personal,dev,0) is not null or public.ly_property_receipt_list(a,personal,dev,0) is not null then raise exception 'archive list scope';end if;
 if jsonb_array_length(public.ly_property_receipt_list(a,o,dev,50)->'documents')<>0 or has_function_privilege('authenticated','public.ly_property_receipt_list(uuid,uuid,uuid,integer)','EXECUTE') then raise exception 'archive list paging/acl';end if;

 -- Advanced N4 slices: run after legacy archive counts and revocation checks.
 update public.ly_bill_subscription set valid_until=now()+interval '1 day' where org_id=o;
 update public.ly_auth_tenant_memberships set state='active' where id=mem;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'mime','application/pdf','byte_count',20,'sha256',repeat('a',64));
 r:=public.ly_property_bulk(a,o,dev,'contract_register',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'contract_register',inp) is distinct from r then raise exception 'contract register/replay';end if;
 if public.ly_property_bulk(tenant,personal,td,'contract_get',jsonb_build_object('contract_id',inp->>'event_id'))#>>'{data,id}' is distinct from inp->>'event_id' or public.ly_property_bulk(tenant,personal,dev,'contract_get',jsonb_build_object('contract_id',inp->>'event_id')) is not null then raise exception 'contract access';end if;
 update public.ly_bill_subscription set administratively_suspended=true where org_id=o;
 if public.ly_property_bulk(tenant,personal,td,'contract_get',jsonb_build_object('contract_id',inp->>'event_id'))#>>'{data,id}' is distinct from inp->>'event_id' or not exists(select 1 from jsonb_array_elements(public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>'{data,contracts}') x where x->>'id'=inp->>'event_id') or public.ly_property_bulk(a,o,dev,'contract_prepare',jsonb_build_object('lease_id',lease,'contract_id',gen_random_uuid())) is not null then raise exception 'contract access during suspension';end if;
 update public.ly_bill_subscription set administratively_suspended=false where org_id=o;
 if public.ly_property_bulk(a,o,dev,'contract_revoke',jsonb_build_object('event_id',gen_random_uuid(),'contract_id',inp->>'event_id'))->>'ok' is distinct from 'true' or public.ly_property_bulk(tenant,personal,td,'contract_get',jsonb_build_object('contract_id',inp->>'event_id')) is not null then raise exception 'contract revoke';end if;
 if public.ly_property_bulk(a,o,dev,'contract_prepare',jsonb_build_object('lease_id',lease,'contract_id',inp->>'event_id')) is not null then raise exception 'revoked contract reupload';end if;
 select id into due from public.ly_property_due where lease_id=lease and kind='opening_arrears';
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',10000,'channel','cash','reference','DECL-N4');
 set local role service_role;
 r:=public.ly_property_bulk(tenant,personal,td,'declare_rent',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(tenant,personal,td,'declare_rent',inp) is distinct from r or exists(select 1 from public.ly_property_payment where reference='DECL-N4') then raise exception 'declaration pending/replay';end if;
 if public.ly_property_bulk(a,o,dev,'decide_declaration',jsonb_build_object('event_id',gen_random_uuid(),'declaration_id',inp->>'event_id','decision','confirmed','note','Reviewed fixture receipt')) is not null then raise exception 'declaration implicit confirmation';end if;
 r:=public.ly_property_bulk(a,o,dev,'decide_declaration',jsonb_build_object('event_id',gen_random_uuid(),'declaration_id',inp->>'event_id','decision','confirmed','confirmed',true,'note','Reviewed fixture receipt'));
 if r->>'ok' is distinct from 'true' then raise exception 'declaration confirmation RPC %',r;end if;
 if (select count(*) from public.ly_property_payment where reference='DECL-N4')<>1 then raise exception 'declaration confirmation persisted count';end if;
 reset role;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'level',1);r:=public.ly_property_bulk(a,o,dev,'draft_reminder',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'draft_reminder',inp) is distinct from r then raise exception 'reminder draft';end if;
 if public.ly_property_bulk(a,o,dev,'draft_reminder',inp||jsonb_build_object('event_id',gen_random_uuid(),'level',2)) is not null then raise exception 'reminder escalation before approval';end if;
 if public.ly_property_bulk(a,o,dev,'decide_reminder',jsonb_build_object('event_id',gen_random_uuid(),'reminder_id',inp->>'event_id','decision','approved'))->>'ok' is distinct from 'true' then raise exception 'reminder approve';end if;
 if public.ly_property_bulk(a,o,dev,'draft_reminder',inp||jsonb_build_object('event_id',gen_random_uuid(),'level',2))->>'ok' is distinct from 'true' then raise exception 'reminder stage2';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'amount',20000,'channel','cash','reference','BATCH-N4','confirmed',true,'allocations',jsonb_build_array(jsonb_build_object('due_id',due,'amount',10000),jsonb_build_object('due_id',(select id from public.ly_property_due where lease_id=lease and due_on='2027-01-31'),'amount',10000)));
 r:=public.ly_property_bulk(a,o,dev,'confirm_batch',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'confirm_batch',inp) is distinct from r or (select sum(amount) from public.ly_property_payment where org_id=o and reference like 'ALLOC-%')<>20000 then raise exception 'batch/replay %',r;end if;
 if public.ly_property_workspace(a,o,dev,'confirm_payment',jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',1,'channel','cash','reference','BATCH-N4'))->>'error' is distinct from 'duplicate_reference' then raise exception 'batch duplicate direct';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'kind','expense','description','Repair fixture','occurred_on','2026-12-01','amount',20000,'reference','REBILL-EXP');
 -- Existing expense dates precede the fixture lease. Create a distinct prior lease-independent test only if the date is not future.
 if (now() at time zone 'Africa/Douala')::date>='2026-12-01'::date then
  if public.ly_property_workspace(a,o,dev,'record_charge',inp)->>'ok' is distinct from 'true' then raise exception 'rebill expense';end if;
  inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'expense_id',inp->>'event_id','amount',10000,'note','Authorized fixture charge','authorized',true);
  if public.ly_property_bulk(a,o,dev,'record_rebill',inp)->>'ok' is distinct from 'true' then raise exception 'rebill';end if;
 else
  -- Move only the synthetic lease start, after legacy receipt checks, to make existing expense eligible.
  update public.ly_property_lease set starts_on='2026-11-01' where id=lease;
  inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'expense_id',(select id from public.ly_property_charge where org_id=o and reference='EXPENSE-1'),'amount',10000,'note','Authorized fixture charge','authorized',true);
  if public.ly_property_bulk(a,o,dev,'record_rebill',inp)->>'ok' is distinct from 'true' then raise exception 'rebill';end if;
 end if;
 if public.ly_property_bulk(a,o,dev,'record_rebill',inp||jsonb_build_object('event_id',gen_random_uuid(),'amount',30000)) is not null then raise exception 'rebill overcharge';end if;
 r:=public.ly_property_bulk(a,o,dev,'accounting_journal',jsonb_build_object('month','2026-11','site_id',s));
 if not exists(select 1 from jsonb_array_elements(r#>'{data,rows}') x where x->>'category'='deposit_received' and x->>'deposit_delta'='100000') or exists(select 1 from jsonb_array_elements(r#>'{data,rows}') x where x->>'reference'='QUOTE-1') or public.ly_property_bulk(tenant,personal,td,'accounting_journal','{"month":"2026-11"}') is not null then raise exception 'journal separation';end if;
 -- Publish a freshly approved reminder with current balance; tenant sees only published reminders.
 select id into due from public.ly_property_due where lease_id=lease and kind='opening_arrears';
 select id into pay from public.ly_property_reminder where due_id=due and level=2;
 if public.ly_property_bulk(a,o,dev,'publish_rent_reminder',jsonb_build_object('event_id',gen_random_uuid(),'reminder_id',pay)) is not null then raise exception 'unapproved publication';end if;
 -- First two reminders have stale balances after allocation; require a fresh level 3.
 if public.ly_property_bulk(a,o,dev,'decide_reminder',jsonb_build_object('event_id',gen_random_uuid(),'reminder_id',pay,'decision','approved')) is not null then raise exception 'stale approval';end if;
 -- Separate overdue synthetic installment, using a prior month with no existing due.
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'due_on','2026-08-05','amount',12000,'evidence_note','Historical fixture for reminder delivery');
 r:=public.ly_property_workspace(a,o,dev,'import_arrears',inp);if r->>'ok' is distinct from 'true' then raise exception 'delivery fixture %',r;end if;
 due:=(inp->>'event_id')::uuid;inp:=jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'level',1);
 r:=public.ly_property_bulk(a,o,dev,'draft_reminder',inp);if r->>'ok' is distinct from 'true' then raise exception 'delivery draft';end if;pay:=(inp->>'event_id')::uuid;
 if public.ly_property_bulk(a,o,dev,'decide_reminder',jsonb_build_object('event_id',gen_random_uuid(),'reminder_id',pay,'decision','approved'))->>'ok' is distinct from 'true' then raise exception 'delivery approval';end if;
 if exists(select 1 from jsonb_array_elements(public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>'{data,reminders}') x where x->>'id'=pay::text) then raise exception 'draft exposed';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'reminder_id',pay);r:=public.ly_property_bulk(a,o,dev,'publish_rent_reminder',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'publish_rent_reminder',inp) is distinct from r then raise exception 'publish replay';end if;
 if not exists(select 1 from jsonb_array_elements(public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>'{data,reminders}') x where x->>'id'=pay::text and x->>'published_at' is not null) then raise exception 'published reminder missing';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'reminder_id',pay);r:=public.ly_property_bulk(tenant,personal,td,'read_rent_reminder',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(tenant,personal,td,'read_rent_reminder',inp) is distinct from r or public.ly_property_bulk(a,o,dev,'read_rent_reminder',inp) is not null then raise exception 'read role/replay';end if;
 select id into pay from public.ly_property_rebill where org_id=o;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'rebill_id',pay,'amount',4000,'channel','cash','reference','REBILL-PAY-1','confirmed',true);
 r:=public.ly_property_bulk(a,o,dev,'settle_rebill',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'settle_rebill',inp) is distinct from r then raise exception 'rebill settlement/replay %',r;end if;
 if public.ly_property_bulk(a,o,dev,'settle_rebill',inp||jsonb_build_object('event_id',gen_random_uuid(),'amount',6001,'reference','REBILL-PAY-2')) is not null or public.ly_property_bulk(tenant,personal,td,'settle_rebill',inp) is not null then raise exception 'rebill settlement bounds';end if;
 if public.ly_property_workspace(a,o,dev,'confirm_payment',jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',1,'channel','cash','reference','REBILL-PAY-1'))->>'error' is distinct from 'duplicate_reference' then raise exception 'rebill rent duplicate';end if;
 if public.ly_property_bulk(a,o,dev,'bulk_list','{}')#>>'{data,rebills,0,balance}' is distinct from '6000' then raise exception 'rebill balance';end if;
 r:=public.ly_property_bulk(a,o,dev,'accounting_journal',jsonb_build_object('month',to_char(now() at time zone 'Africa/Douala','YYYY-MM'),'site_id',s));
 if not exists(select 1 from jsonb_array_elements(r#>'{data,rows}') x where x->>'reference'='REBILL-PAY-1' and x->>'debit_account'='CASH' and x->>'credit_account'='CHARGE_RECOVERY' and x->>'entry_amount'='4000') or exists(select 1 from jsonb_array_elements(r#>'{data,rows}') x where x->>'debit_account' is null or x->>'credit_account' is null or (x->>'entry_amount')::bigint<=0) then raise exception 'journal mapping';end if;
 -- Receipt and allocation are two distinct business events, not two cash movements.
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'amount',15000,'channel','cash','reference','ADVANCE-N4','confirmed',true);
 r:=public.ly_property_bulk(a,o,dev,'receive_advance',inp);if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'receive_advance',inp) is distinct from r then raise exception 'advance receipt %',r;end if;
 pay:=(inp->>'event_id')::uuid;inp:=jsonb_build_object('event_id',gen_random_uuid(),'advance_id',pay,'due_id',due,'amount',5000);
 r:=public.ly_property_bulk(a,o,dev,'allocate_advance',inp);if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'allocate_advance',inp) is distinct from r then raise exception 'advance allocation %',r;end if;
 if public.ly_property_bulk(a,o,dev,'allocate_advance',inp||jsonb_build_object('event_id',gen_random_uuid(),'amount',10001)) is not null or public.ly_property_bulk(a,o,dev,'allocate_advance',inp||jsonb_build_object('event_id',gen_random_uuid(),'due_id',gen_random_uuid())) is not null then raise exception 'advance bounds';end if;
 if public.ly_property_bulk(a,o,dev,'bulk_list','{}')#>>'{data,advances,0,balance}' is distinct from '10000' then raise exception 'advance balance';end if;
 if not exists(select 1 from public.ly_property_receipt rr join public.ly_property_advance_allocation aa on aa.payment_id=rr.id where aa.advance_id=pay and rr.snapshot->>'payment_source'='advance_allocation' and rr.snapshot->>'advance_reference'='ADVANCE-N4') then raise exception 'advance receipt provenance';end if;
 r:=public.ly_property_bulk(a,o,dev,'accounting_journal',jsonb_build_object('month',to_char(now() at time zone 'Africa/Douala','YYYY-MM'),'site_id',s));
 if not exists(select 1 from jsonb_array_elements(r#>'{data,rows}') x where x->>'reference'='ADVANCE-N4' and x->>'category'='advance_received' and x->>'cash_delta'='15000' and x->>'credit_account'='ADVANCE_LIABILITY') or not exists(select 1 from jsonb_array_elements(r#>'{data,rows}') x where x->>'category'='advance_allocated' and x->>'cash_delta'='0' and x->>'entry_amount'='5000') then raise exception 'advance cash duplication';end if;
 -- CAP-13 refund only actual unallocated cash; allocation and refund share one balance.
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'advance_id',pay,'amount',3000,'channel','cash','reference','ADVANCE-REFUND-N4','note','Actual manual refund fixture','confirmed',true);
 if public.ly_property_bulk(tenant,personal,td,'refund_advance',inp) is not null or public.ly_property_bulk(a,o,dev,'refund_advance',inp||jsonb_build_object('confirmed',false)) is not null or public.ly_property_bulk(a,o,dev,'refund_advance',inp||jsonb_build_object('amount',10001)) is not null then raise exception 'advance refund guards';end if;
 r:=public.ly_property_bulk(a,o,dev,'refund_advance',inp);if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'refund_advance',inp) is distinct from r then raise exception 'advance refund replay %',r;end if;
 if public.ly_property_bulk(a,o,dev,'refund_advance',inp||jsonb_build_object('event_id',gen_random_uuid()))->>'error' is distinct from 'duplicate_reference' then raise exception 'refund reference replay';end if;
 if public.ly_property_bulk(a,o,dev,'bulk_list','{}')#>>'{data,advances,0,balance}' is distinct from '7000' or public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>>'{data,advances,0,balance}' is distinct from '7000' then raise exception 'advance refund balance';end if;
 if public.ly_property_bulk(a,o,dev,'allocate_advance',jsonb_build_object('event_id',gen_random_uuid(),'advance_id',pay,'due_id',due,'amount',7001)) is not null then raise exception 'allocation after refund bounds';end if;
 if public.ly_property_workspace(a,o,dev,'confirm_payment',jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',1,'channel','cash','reference','ADVANCE-REFUND-N4'))->>'error' is distinct from 'duplicate_reference' then raise exception 'refund rent duplicate';end if;
 r:=public.ly_property_bulk(a,o,dev,'accounting_journal',jsonb_build_object('month',to_char(now() at time zone 'Africa/Douala','YYYY-MM'),'site_id',s));
 if not exists(select 1 from jsonb_array_elements(r#>'{data,rows}') x where x->>'reference'='ADVANCE-REFUND-N4' and x->>'cash_delta'='-3000' and x->>'debit_account'='ADVANCE_LIABILITY' and x->>'credit_account'='CASH' and x->>'entry_amount'='3000') or has_table_privilege('authenticated','public.ly_property_advance_refund','SELECT') or has_table_privilege('authenticated','public.ly_property_advance_refund','INSERT') then raise exception 'refund journal or ACL';end if;
 -- Reverse collision: a refund reference cannot become a new advance.
 if public.ly_property_bulk(a,o,dev,'receive_advance',jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'amount',1,'channel','cash','reference','ADVANCE-REFUND-N4','confirmed',true))->>'error' is distinct from 'duplicate_reference' then raise exception 'refund advance reverse collision';end if;
 -- Archive snapshots remain unchanged after allocation/refund, visible to original tenant.
 select lookup_id into lookup from public.ly_property_finance_receipt where kind='advance' and source_id=pay;
 arch:=public.ly_property_receipt_read(a,o,dev,lookup);
 if arch->>'document_kind' is distinct from 'advance' or arch->>'balance_after' is distinct from '15000' or arch->>'paid' is distinct from '15000' or public.ly_property_receipt_read(tenant,personal,td,lookup) is distinct from arch or public.ly_property_receipt_read(tenant,personal,dev,lookup) is not null then raise exception 'advance archive snapshot/scope';end if;
 select lookup_id into lookup from public.ly_property_finance_receipt where kind='advance_refund' and source_id=(inp->>'event_id')::uuid;
 arch:=public.ly_property_receipt_read(a,o,dev,lookup);
 if arch->>'document_kind' is distinct from 'advance_refund' or arch->>'balance_before' is distinct from '10000' or arch->>'paid' is distinct from '3000' or arch->>'balance_after' is distinct from '7000' or public.ly_property_receipt_read(tenant,personal,td,lookup) is distinct from arch or public.ly_property_receipt_read(a,personal,dev,lookup) is not null then raise exception 'refund archive snapshot/scope';end if;
 if (select count(*) from public.ly_property_finance_receipt where kind='advance_refund' and org_id=o)<>1 or has_table_privilege('authenticated','public.ly_property_finance_receipt','SELECT') or has_table_privilege('authenticated','public.ly_property_finance_receipt','INSERT') or has_table_privilege('service_role','public.ly_property_finance_receipt','UPDATE') then raise exception 'finance archive replay/ACL';end if;
 -- A private proof is not an encashment, and rejection keeps the audit reason.
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',1000,'channel','cash','reference','PROOF-N4');
 r:=public.ly_property_bulk(tenant,personal,td,'declare_rent',inp);if r->>'ok' is distinct from 'true' then raise exception 'proof declaration';end if;
 pay:=(inp->>'event_id')::uuid;inp:=jsonb_build_object('event_id',gen_random_uuid(),'declaration_id',pay,'mime','application/pdf','byte_count',20,'sha256',repeat('b',64));
 if public.ly_property_bulk(a,o,dev,'proof_prepare',jsonb_build_object('declaration_id',pay,'proof_id',inp->>'event_id')) is not null then raise exception 'owner upload proof';end if;
 if public.ly_property_bulk(tenant,personal,td,'proof_prepare',jsonb_build_object('declaration_id',pay,'proof_id',inp->>'event_id'))#>>'{data,id}' is distinct from inp->>'event_id' then raise exception 'tenant proof prepare';end if;
 r:=public.ly_property_bulk(tenant,personal,td,'proof_register',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(tenant,personal,td,'proof_register',inp) is distinct from r or exists(select 1 from public.ly_property_payment where reference='PROOF-N4') then raise exception 'proof registration/replay';end if;
 if public.ly_property_bulk(a,o,dev,'proof_get',jsonb_build_object('declaration_id',pay,'proof_id',inp->>'event_id'))#>>'{data,sha256}' is distinct from repeat('b',64) or public.ly_property_bulk(tenant,personal,dev,'proof_get',jsonb_build_object('declaration_id',pay,'proof_id',inp->>'event_id')) is not null then raise exception 'proof access';end if;
 if public.ly_property_bulk(tenant,personal,td,'proof_prepare',jsonb_build_object('declaration_id',pay,'proof_id',gen_random_uuid())) is not null then raise exception 'proof overwrite';end if;
 r:=public.ly_property_bulk(a,o,dev,'decide_declaration',jsonb_build_object('event_id',gen_random_uuid(),'declaration_id',pay,'decision','rejected','note','Fixture proof insufficient'));if r->>'ok' is distinct from 'true' then raise exception 'proof rejection';end if;
 if not exists(select 1 from jsonb_array_elements(public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>'{data,declarations}') x where x->>'id'=pay::text and x->>'state'='rejected' and x->>'decision_note'='Fixture proof insufficient') or exists(select 1 from public.ly_property_payment where reference='PROOF-N4') then raise exception 'proof rejection state';end if;
 -- CAP-13/22: historical synthetic lease, notice, effective closure, renewal without automatic rent revision.
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'membership_id',mem,'starts_on','2026-06-01','ends_on','2026-06-30','monthly_rent',50000);
 r:=public.ly_property_workspace(a,o,dev,'create_lease',inp);if r->>'ok' is distinct from 'true' then raise exception 'calendar fixture %',r;end if;
 pay:=(inp->>'event_id')::uuid;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',pay,'notice_on','2026-06-10','proposed_end','2026-06-30','note','Notice recorded in fixture');
 r:=public.ly_property_bulk(a,o,dev,'record_lease_notice',inp);if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'record_lease_notice',inp) is distinct from r then raise exception 'notice/replay';end if;
 if public.ly_property_bulk(a,o,dev,'record_lease_notice',inp||jsonb_build_object('event_id',gen_random_uuid(),'proposed_end','2026-07-01')) is not null or public.ly_property_bulk(tenant,personal,td,'record_lease_notice',inp) is not null then raise exception 'notice bounds/role';end if;
 if not exists(select 1 from jsonb_array_elements(public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>'{data,lease_notices}') n where n->>'id'=inp->>'event_id') then raise exception 'notice tenant visibility';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',pay,'note','Effective natural expiry fixture','confirmed',true);
 r:=public.ly_property_bulk(a,o,dev,'close_lease',inp);if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'close_lease',inp) is distinct from r then raise exception 'close/replay';end if;
 if public.ly_property_workspace(a,o,dev,'create_due',jsonb_build_object('event_id',gen_random_uuid(),'lease_id',pay,'due_on','2026-06-15')) is not null then raise exception 'closed lease new due';end if;
 if public.ly_property_bulk(a,o,dev,'close_lease',inp||jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease)) is not null then raise exception 'premature closure';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',pay,'ends_on','2026-07-31','confirmed',true);
 r:=public.ly_property_bulk(a,o,dev,'renew_lease',inp);if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'renew_lease',inp) is distinct from r then raise exception 'renew/replay %',r;end if;
 if not exists(select 1 from public.ly_property_lease where id=(inp->>'event_id')::uuid and starts_on='2026-07-01' and ends_on='2026-07-31' and monthly_rent=50000) then raise exception 'renewal date/rent';end if;
 if public.ly_property_bulk(a,o,dev,'renew_lease',inp||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'duplicate renewal';end if;
 -- A renewal overlapping the original December lease must roll back atomically.
 pay:=(inp->>'event_id')::uuid;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',pay,'ends_on','2027-01-31','confirmed',true);
 r:=public.ly_property_bulk(a,o,dev,'renew_lease',inp);
 if r->>'ok'='true' or exists(select 1 from public.ly_property_lease where id=(inp->>'event_id')::uuid) or exists(select 1 from public.ly_property_lease_renewal where previous_id=pay) then raise exception 'renewal overlap rollback';end if;
 -- Full settlement after partial settlement; no additional payment may enter.
 select id into pay from public.ly_property_rebill where org_id=o;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'rebill_id',pay,'amount',6000,'channel','cash','reference','REBILL-PAY-FINAL','confirmed',true);
 r:=public.ly_property_bulk(a,o,dev,'settle_rebill',inp);if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'settle_rebill',inp) is distinct from r then raise exception 'rebill final settlement';end if;
 if public.ly_property_bulk(a,o,dev,'bulk_list','{}')#>>'{data,rebills,0,balance}' is distinct from '0' or public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>>'{data,rebills,0,balance}' is distinct from '0' then raise exception 'rebill zero balance';end if;
 if public.ly_property_bulk(a,o,dev,'settle_rebill',inp||jsonb_build_object('event_id',gen_random_uuid(),'amount',1,'reference','REBILL-PAY-EXCESS')) is not null then raise exception 'rebill after full settlement';end if;
 if (select count(*) from public.ly_property_finance_receipt where kind='rebill' and org_id=o)<>2 then raise exception 'rebill receipt count';end if;
 if not exists(select 1 from public.ly_property_finance_receipt where kind='rebill' and org_id=o and snapshot->>'balance_before'='10000' and snapshot->>'paid'='4000' and snapshot->>'balance_after'='6000') or not exists(select 1 from public.ly_property_finance_receipt where kind='rebill' and org_id=o and snapshot->>'balance_before'='6000' and snapshot->>'paid'='6000' and snapshot->>'balance_after'='0') then raise exception 'rebill receipts immutable balances';end if;
 r:=public.ly_property_receipt_list(a,o,dev,0);
 if public.ly_property_receipt_list(tenant,personal,td,0) is distinct from r or (select count(*) from jsonb_array_elements(r->'documents') x where x->>'kind' in ('advance','advance_refund','rebill'))<>4 then raise exception 'finance archive listing';end if;
 -- CAP-22 tenant request and explicit owner answer are distinct from changing the lease.
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'kind','renewal','proposed_on','2028-11-30','note','Tenant requests renewal fixture');
 if public.ly_property_bulk(a,o,dev,'submit_lease_request',inp) is not null or public.ly_property_bulk(tenant,personal,td,'submit_lease_request',inp||jsonb_build_object('lease_id',gen_random_uuid())) is not null or public.ly_property_bulk(tenant,personal,td,'submit_lease_request',inp||jsonb_build_object('proposed_on','2027-11-30')) is not null then raise exception 'lease request guards';end if;
 r:=public.ly_property_bulk(tenant,personal,td,'submit_lease_request',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(tenant,personal,td,'submit_lease_request',inp) is distinct from r or public.ly_property_bulk(tenant,personal,td,'submit_lease_request',inp||jsonb_build_object('event_id',gen_random_uuid())) is not null then raise exception 'lease request replay/pending';end if;
 pay:=(inp->>'event_id')::uuid;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'request_id',pay,'decision','approved','note','Owner answer only fixture');
 if public.ly_property_bulk(tenant,personal,td,'decide_lease_request',inp) is not null then raise exception 'tenant decide denied';end if;
 r:=public.ly_property_bulk(a,o,dev,'decide_lease_request',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'decide_lease_request',inp) is distinct from r or public.ly_property_bulk(a,o,dev,'decide_lease_request',inp||jsonb_build_object('event_id',gen_random_uuid(),'decision','rejected')) is not null then raise exception 'lease decision replay';end if;
 if not exists(select 1 from jsonb_array_elements(public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>'{data,lease_requests}') x where x->>'id'=pay::text and x->>'state'='approved') or exists(select 1 from public.ly_property_lease_renewal where previous_id=lease) or exists(select 1 from public.ly_property_lease_close where lease_id=lease) or (select ends_on from public.ly_property_lease where id=lease) is distinct from '2027-11-30'::date then raise exception 'request must not mutate contract';end if;
 foreach pay in array array[gen_random_uuid(),gen_random_uuid()] loop
  inp:=jsonb_build_object('event_id',pay,'lease_id',lease,'kind',case when exists(select 1 from public.ly_property_lease_request where lease_id=lease and kind='notice') then 'termination' else 'notice' end,'proposed_on','2027-06-30','note','Tenant requests end fixture');
  if public.ly_property_bulk(tenant,personal,td,'submit_lease_request',inp)->>'ok' is distinct from 'true' then raise exception 'notice/termination submit';end if;
  if public.ly_property_bulk(a,o,dev,'decide_lease_request',jsonb_build_object('event_id',gen_random_uuid(),'request_id',pay,'decision','rejected','note','Owner rejection fixture'))->>'ok' is distinct from 'true' then raise exception 'notice/termination reject';end if;
 end loop;
 if has_table_privilege('authenticated','public.ly_property_lease_request','SELECT') or has_table_privilege('authenticated','public.ly_property_lease_request_decision','INSERT') then raise exception 'lease request ACL';end if;
 -- CAP-17 expense evidence, independent of cash ledger.
 select id into pay from public.ly_property_charge where org_id=o and kind='expense' limit 1;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'expense_id',pay,'mime','application/pdf','byte_count',36,'sha256',repeat('a',64));
 if public.ly_property_bulk(tenant,personal,td,'expense_proof_register',inp) is not null or public.ly_property_bulk(a,o,dev,'expense_proof_register',inp||jsonb_build_object('expense_id',gen_random_uuid())) is not null then raise exception 'expense proof scope';end if;
 r:=public.ly_property_bulk(a,o,dev,'expense_proof_register',inp);
 if r->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'expense_proof_register',inp) is distinct from r then raise exception 'expense proof replay';end if;
 if public.ly_property_bulk(a,o,dev,'expense_proof_get',jsonb_build_object('expense_id',pay,'proof_id',inp->>'event_id'))#>>'{data,sha256}' is distinct from repeat('a',64) or public.ly_property_bulk(tenant,personal,td,'expense_proof_get',jsonb_build_object('expense_id',pay,'proof_id',inp->>'event_id')) is not null then raise exception 'expense proof read';end if;
 if jsonb_array_length(public.ly_property_bulk(tenant,personal,td,'bulk_list','{}')#>'{data,expense_proofs}')<>0 or has_table_privilege('authenticated','public.ly_property_expense_proof','SELECT') or has_table_privilege('service_role','public.ly_property_expense_proof','UPDATE') then raise exception 'expense proof ACL';end if;
 if has_function_privilege('authenticated','public.ly_property_bulk(uuid,uuid,uuid,text,jsonb)','EXECUTE') or has_table_privilege('authenticated','public.ly_property_contract','SELECT') then raise exception 'advanced ACL';end if;
 -- Dedicated assertions for previously unqualified N4 building/profile/target/principal/photo paths.
 inp:=jsonb_build_object('event_id',bld,'site_id',s,'name','Immeuble fixture','address','Adresse fixture');
 if public.ly_property_workspace(a,o,dev,'create_building',inp)->>'ok' is distinct from 'true' then raise exception 'building';end if;
 inp:=jsonb_build_object('event_id',profile_id,'unit_id',unit,'building_id',bld,'address','Adresse logement','property_type','Studio','room_count',2,'equipment','Eau','neighborhood','Bonamoussadi');
 if public.ly_property_workspace(a,o,dev,'save_unit_profile',inp)->>'ok' is distinct from 'true' then raise exception 'profile';end if;
 if public.ly_property_workspace(a,o,dev,'save_unit_profile',inp||jsonb_build_object('event_id',profile2,'address','Adresse version deux'))->>'ok' is distinct from 'true' then raise exception 'profile history';end if;
 insert into public.ly_auth_sites(id,org_id,name) values(other_site,o,'Other site fixture');
 if public.ly_property_workspace(a,o,dev,'create_building',jsonb_build_object('event_id',gen_random_uuid(),'site_id',other_site,'name','Other building'))->>'ok' is distinct from 'true' then raise exception 'other building';end if;
 if public.ly_property_workspace(a,o,dev,'save_unit_profile',inp||jsonb_build_object('event_id',gen_random_uuid(),'building_id',(select id from public.ly_property_building where site_id=other_site))) is not null then raise exception 'cross-site building';end if;
 if public.ly_property_bulk(a,o,dev,'unit_photo_register',jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'mime','image/png','byte_count',128,'sha256',repeat('b',64)))->>'ok' is distinct from 'true' then raise exception 'unit photo';end if;
 if public.ly_property_workspace(a,o,dev,'save_month_target',jsonb_build_object('event_id',gen_random_uuid(),'month','2026-12-01','rent_target',50000))->>'ok' is distinct from 'true' then raise exception 'month target';end if;
 if public.ly_property_workspace(a,o,dev,'create_principal',jsonb_build_object('event_id',principal,'name','Principal fixture'))->>'ok' is distinct from 'true' then raise exception 'principal';end if;
 if public.ly_property_workspace(a,o,dev,'assign_principal',jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'principal_id',principal,'effective_month','2026-12-01'))->>'ok' is distinct from 'true' then raise exception 'principal assignment';end if;
 if public.ly_property_workspace(a,o,dev,'assign_principal',jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'principal_id',principal,'effective_month','2026-11-01')) is not null then raise exception 'retroactive assignment';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'principal_id',principal,'month','2026-12-01','basis','cash_rent','value',500,'contract_reference','Convention fixture','confirmed',true);
 if public.ly_property_workspace(a,o,dev,'record_commission_agreement',inp||'{"confirmed":false}') is not null or public.ly_property_workspace(a,o,dev,'record_commission_agreement',inp)->>'ok' is distinct from 'true' then raise exception 'commission confirmation';end if;
 r:=public.ly_property_workspace(a,o,dev,'list','{}');
 if not exists(select 1 from jsonb_array_elements(r#>'{data,unit_profile_history}') x where x->>'id'=profile_id::text and x->>'neighborhood'='Bonamoussadi' and x->>'room_count'='2' and x->>'equipment'='Eau') or not exists(select 1 from jsonb_array_elements(r#>'{data,unit_profile_history}') x where x->>'id'=profile2::text and x->>'address'='Adresse version deux') then raise exception 'profile history projection';end if;
 if not exists(select 1 from jsonb_array_elements(r#>'{data,principal_assignments}') x where x->>'principal_id'=principal::text and x->>'unit_id'=unit::text) or not exists(select 1 from jsonb_array_elements(r#>'{data,commission_agreements}') x where x->>'principal_id'=principal::text and x->>'value'='500') or not exists(select 1 from jsonb_array_elements(r#>'{data,month_targets}') x where x->>'rent_target'='50000') then raise exception 'management projections';end if;
 if not exists(select 1 from jsonb_array_elements(r#>'{data,unit_photos}') x where x->>'unit_id'=unit::text) or has_table_privilege('authenticated','public.ly_property_unit_photo','SELECT') then raise exception 'photo ACL and projection';end if;
 -- Journal sharing and category/provider are explicitly within CAP-17/20.
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'unit_id',unit,'kind','expense','description','Fixture expense category','occurred_on',(now() at time zone 'Africa/Douala')::date,'amount',1200,'reference','CATEGORY-FIXTURE','category','Entretien','provider_name','Prestataire fixture');
 r:=public.ly_property_workspace(a,o,dev,'record_charge',inp);
 if r->>'ok' is distinct from 'true' then raise exception 'expense category/provider mutation: %',r;end if;
 if not exists(select 1 from public.ly_property_charge c where c.id=(inp->>'event_id')::uuid and c.category='Entretien' and c.provider_name='Prestataire fixture') then raise exception 'expense category/provider persisted values';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'month',to_char(now() at time zone 'Africa/Douala','YYYY-MM'),'hours',24,'token_hash',repeat('a',64),'confirmed',true);
 if public.ly_property_bulk(a,o,dev,'create_journal_share',inp||'{"confirmed":false}') is not null or public.ly_property_bulk(a,o,dev,'create_journal_share',inp)->>'ok' is distinct from 'true' then raise exception 'journal share consent';end if;
 if public.ly_property_journal_share_read(repeat('a',64)) is null or public.ly_property_journal_share_read(repeat('b',64)) is not null then raise exception 'journal share token';end if;
 r:=public.ly_property_bulk(a,o,dev,'revoke_journal_share',jsonb_build_object('event_id',gen_random_uuid(),'share_id',inp->>'event_id'));
 if r->>'ok' is distinct from 'true' then raise exception 'journal share revocation mutation: %',r;end if;
 if public.ly_property_journal_share_read(repeat('a',64)) is not null then raise exception 'journal share revocation persisted';end if;
 if has_function_privilege('authenticated','public.ly_property_journal_share_read(text)','EXECUTE') or has_table_privilege('authenticated','public.ly_property_journal_share','SELECT') then raise exception 'journal share ACL';end if;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'remind_on','2027-10-31');
 if public.ly_property_bulk(a,o,dev,'save_renewal_reminder',inp)->>'ok' is distinct from 'true' or public.ly_property_bulk(a,o,dev,'save_renewal_reminder',inp||jsonb_build_object('event_id',gen_random_uuid(),'remind_on','2027-11-30')) is not null then raise exception 'renewal reminder dates';end if;
 if not exists(select 1 from jsonb_array_elements(public.ly_property_bulk(a,o,dev,'bulk_list','{}')#>'{data,renewal_reminders}') x where x->>'lease_id'=lease::text and x->>'remind_on'='2027-10-31') then raise exception 'renewal reminder projection';end if;
 -- Latest configured renewal only, scoped to the active owner and device.
 update public.ly_property_renewal_reminder set created_at=now()-interval '1 second' where lease_id=lease;
 inp:=jsonb_build_object('event_id',gen_random_uuid(),'lease_id',lease,'remind_on',(now() at time zone 'Africa/Douala')::date);
 r:=public.ly_property_bulk(a,o,dev,'save_renewal_reminder',inp);
 if r->>'ok' is distinct from 'true' then raise exception 'due renewal reminder fixture: %',r;end if;
 if not exists(select 1 from public.ly_property_owner_notification_candidates(100) c where c.org_id=o and c.device_id=dev and c.kind='renewal' and c.event_key='renewal:'||(inp->>'event_id')) then raise exception 'renewal notification candidate';end if;
 -- Qualify all five approved automatic reminder offsets, idempotence and non-eligible dates.
 declare today date:=(now() at time zone 'Africa/Douala')::date; delta integer; fx_unit uuid; fx_lease uuid; fx_due uuid; stage_name text; expected jsonb:='{}';
 begin
  foreach delta in array array[-3,0,3,7,15,2,4] loop
   fx_unit:=gen_random_uuid();fx_lease:=gen_random_uuid();fx_due:=gen_random_uuid();
   insert into public.ly_property_unit(id,org_id,site_id,label) values(fx_unit,o,s,'Schedule fixture '||delta);
   insert into public.ly_property_lease(id,org_id,unit_id,membership_id,starts_on,ends_on,monthly_rent) values(fx_lease,o,fx_unit,mem,today-30,today+30,50000);
   insert into public.ly_property_due(id,org_id,lease_id,due_on,amount) values(fx_due,o,fx_lease,today-delta,50000);
   stage_name:=case delta when -3 then 'before3' when 0 then 'due0' when 3 then 'late3' when 7 then 'late7' when 15 then 'late15' end;
   expected:=expected||jsonb_build_object(fx_due::text,stage_name);
  end loop;
  perform public.ly_property_mail_schedule();
  for fx_due,stage_name in select key::uuid,value#>>'{}' from jsonb_each(expected) loop
   if stage_name is null then
    if exists(select 1 from public.ly_property_mail_job j where j.due_id=fx_due) then raise exception 'off-cadence email';end if;
   elsif (select count(*) from public.ly_property_mail_job j where j.due_id=fx_due and j.stage=stage_name and j.source='automatic')<>1 then raise exception 'missing cadence %',stage_name;
   end if;
  end loop;
  if public.ly_property_mail_schedule()<>0 then raise exception 'scheduler duplicate';end if;
  if has_function_privilege('authenticated','public.ly_property_mail_schedule()','EXECUTE') then raise exception 'scheduler ACL';end if;
 end;
 update public.ly_auth_tenant_memberships set state='ended' where id=mem;
 if exists(select 1 from public.ly_property_owner_notification_candidates(100) c where c.org_id=o) or has_function_privilege('authenticated','public.ly_property_owner_notification_candidates(integer)','EXECUTE') then raise exception 'notification termination and ACL';end if;
end$ly$;
rollback;
select 'LOYABLE_N4_PROPERTY_LEDGER_PASS' as proof;


-- ARC/RES/ASC: independent fixture, positive and adversarial real SQL qualification.
begin;
do $arch$
declare o uuid:=gen_random_uuid(); foreign_o uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); manager uuid:=gen_random_uuid(); care uuid:=gen_random_uuid(); asc1 uuid:=gen_random_uuid(); asc2 uuid:=gen_random_uuid(); sup uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); s2 uuid:=gen_random_uuid(); foreign_s uuid:=gen_random_uuid(); ad uuid:=gen_random_uuid(); md uuid:=gen_random_uuid(); cd uuid:=gen_random_uuid(); d1 uuid:=gen_random_uuid(); d2 uuid:=gen_random_uuid(); sd uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); u2 uuid:=gen_random_uuid(); tid uuid:=gen_random_uuid(); payment uuid:=gen_random_uuid(); m date:=date_trunc('month',now() at time zone 'Africa/Douala')::date; p jsonb; r jsonb; x record; auth_id uuid; t text;
begin
 insert into public.ly_auth_orgs(id,name) values(o,'ARC fixture'),(foreign_o,'Outside fixture');
 for x in select * from (values(a,'owner','OWNER',ad,o),(manager,'manager','MANAGER',md,o),(care,'concierge','CARE',cd,o),(asc1,'associate','ASSOC1',d1,o),(asc2,'associate','ASSOC2',d2,o),(sup,'support','SUPPORT',sd,foreign_o)) v(id,role,suffix,device,org) loop
  auth_id:=gen_random_uuid();insert into auth.users values(auth_id);
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(x.id,auth_id,'LY-ARC'||x.suffix,'arc-'||x.suffix||'@example.invalid',x.org,x.suffix,x.role,false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
  insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(x.device,x.id,gen_random_uuid(),gen_random_uuid(),x.device::text);
 end loop;
 insert into public.ly_auth_operators(account_id) values(sup);
 insert into public.ly_auth_sites(id,org_id,name) values(s,o,'First'),(foreign_s,foreign_o,'Foreign');
 insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values(o,0,0,now()+interval '1 day');
 insert into public.ly_auth_scopes(account_id,org_id,site_id) values(manager,o,s),(care,o,s),(asc1,o,s),(asc2,o,s);
 p:=jsonb_build_object('event_id',gen_random_uuid(),'multisite',true,'multi_owner',true,'multi_associate',true);
 if public.ly_arch_workspace(a,o,ad,'architecture_save',p) is not null then raise exception 'ARC entitlement bypass';end if;
 if not public.ly_arch_entitlement_set(sup,'LY-ARCOWNER',true,'Fixture approved entitlement') then raise exception 'ARC entitlement';end if;
 if public.ly_arch_entitlement_set(a,'LY-ARCOWNER',true,'Unauthorized self entitlement') then raise exception 'ARC self activation';end if;
 -- Independent axes: exercise all eight combinations before a second site exists.
 for x in select geo,own,assoc from (values(false),(true)) g(geo) cross join (values(false),(true)) w(own) cross join (values(false),(true)) k(assoc) loop
  r:=public.ly_arch_workspace(a,o,ad,'architecture_save',jsonb_build_object('event_id',gen_random_uuid(),'multisite',x.geo,'multi_owner',x.own,'multi_associate',x.assoc));
  if r->>'ok' is distinct from 'true' then raise exception 'ARC combination rejected: %, %, %',x.geo,x.own,x.assoc;end if;
  r:=public.ly_arch_workspace(a,o,ad,'architecture_status','{}');
  if (r#>>'{data,multisite}')::boolean is distinct from x.geo or (r#>>'{data,multi_owner}')::boolean is distinct from x.own or (r#>>'{data,multi_associate}')::boolean is distinct from x.assoc then raise exception 'ARC configuration round trip: %',r;end if;
 end loop;
 raise notice 'LOYABLE_ARC_EIGHT_CONFIGURATIONS_PASS';

 r:=public.ly_arch_workspace(a,o,ad,'architecture_save',p);
 if r->>'ok' is distinct from 'true' or public.ly_arch_workspace(a,o,ad,'architecture_save',p) is distinct from r then raise exception 'ARC configuration/replay %',r;end if;
 if public.ly_arch_workspace(a,o,ad,'architecture_site_create',jsonb_build_object('event_id',s2,'name','Second'))->>'ok' is distinct from 'true' then raise exception 'ARC site';end if;
 if public.ly_arch_workspace(a,o,ad,'architecture_save',p||jsonb_build_object('event_id',gen_random_uuid(),'multisite',false)) is not null then raise exception 'ARC destructive downgrade';end if;
 if public.ly_arch_workspace(manager,o,md,'architecture_members','{}') is not null or public.ly_arch_workspace(asc1,o,d1,'architecture_members','{}') is not null then raise exception 'ARC private members';end if;
 p:=jsonb_build_object('event_id',u,'site_id',s,'label','Delegated unit');
 if public.ly_property_workspace(manager,o,md,'create_unit',p) is not null then raise exception 'RES default deny';end if;
 r:=public.ly_arch_workspace(a,o,ad,'manager_grant',jsonb_build_object('event_id',gen_random_uuid(),'account_id',manager,'site_id',s,'capability','property','read',true,'write',false));
 if r->>'ok' is distinct from 'true' or public.ly_property_workspace(manager,o,md,'create_unit',p) is not null then raise exception 'RES read only %',r;end if;
 r:=public.ly_arch_workspace(a,o,ad,'manager_grant',jsonb_build_object('event_id',gen_random_uuid(),'account_id',manager,'site_id',s,'capability','property','read',true,'write',true));
 if r->>'ok' is distinct from 'true' then raise exception 'RES grant %',r;end if;
 r:=public.ly_property_workspace(manager,o,md,'create_unit',p);
 if r->>'ok' is distinct from 'true' then raise exception 'RES delegated inventory %',r;end if;
 if (select room_count from public.ly_bill_subscription where org_id=o)<>1 then raise exception 'RES quantity';end if;
 if public.ly_property_workspace(manager,o,md,'create_unit',p||jsonb_build_object('event_id',gen_random_uuid(),'site_id',s2)) is not null then raise exception 'RES out of site';end if;
 if public.ly_property_workspace(a,o,ad,'create_unit',jsonb_build_object('event_id',u2,'site_id',s2,'label','Private second site'))->>'ok' is distinct from 'true' then raise exception 'ARC second inventory';end if;
 r:=public.ly_arch_workspace(manager,o,md,'manager_view','{}');
 if jsonb_array_length(r#>'{data,units}')<>1 or r#>>'{data,units,0,id}' is distinct from u::text then raise exception 'RES projection %',r;end if;
 if public.ly_property_workspace(manager,o,md,'list','{}') is not null or public.ly_property_bulk(manager,o,md,'bulk_list','{}') is not null then raise exception 'RES unscoped projection';end if;
 if public.ly_arch_workspace(a,o,ad,'manager_grant',jsonb_build_object('event_id',gen_random_uuid(),'account_id',manager,'site_id',foreign_s,'capability','property','read',true,'write',true)) is not null then raise exception 'RES foreign grant';end if;
 r:=public.ly_arch_workspace(a,o,ad,'manager_grant',jsonb_build_object('event_id',gen_random_uuid(),'account_id',manager,'site_id',s,'capability','expense','read',true,'write',true,'amount_limit',10000));
 if r->>'ok' is distinct from 'true' then raise exception 'RES expense grant';end if;
 p:=jsonb_build_object('event_id',gen_random_uuid(),'unit_id',u,'kind','expense','description','Fixture expense','amount',10001,'reference','ARC-EX-1','occurred_on',(now() at time zone 'Africa/Douala')::date);
 if public.ly_property_workspace(manager,o,md,'record_charge',p) is not null then raise exception 'RES ceiling bypass';end if;
 if public.ly_property_workspace(manager,o,md,'record_charge',p||'{"amount":10000}')->>'ok' is distinct from 'true' then raise exception 'RES expense at ceiling';end if;
 if public.ly_arch_workspace(a,o,ad,'manager_grant',jsonb_build_object('event_id',gen_random_uuid(),'account_id',manager,'site_id',s,'capability','supervision','read',true,'write',true))->>'ok' is distinct from 'true' then raise exception 'RES supervision grant';end if;
 if public.ly_arch_workspace(a,o,ad,'manager_assign_caretaker',jsonb_build_object('event_id',gen_random_uuid(),'account_id',manager,'site_id',s,'caretaker_id',care,'assigned',true))->>'ok' is distinct from 'true' then raise exception 'RES hierarchy';end if;
 p:=jsonb_build_object('event_id',tid,'site_id',s,'caretaker_id',care,'title','Fixture task','note','Check common area');
 if public.ly_arch_workspace(manager,o,md,'supervision_task_create',p)->>'ok' is distinct from 'true' then raise exception 'RES task create';end if;
 if public.ly_arch_workspace(care,o,cd,'supervision_tasks','{}')#>>'{data,tasks,0,id}' is distinct from tid::text then raise exception 'RES caretaker scope';end if;
 p:=jsonb_build_object('event_id',gen_random_uuid(),'task_id',tid,'state','cancelled');
 if public.ly_arch_workspace(care,o,cd,'supervision_task_state',p) is not null then raise exception 'RES caretaker cancellation';end if;
 if public.ly_arch_workspace(care,o,cd,'supervision_task_state',p||'{"state":"completed"}')->>'ok' is distinct from 'true' then raise exception 'RES caretaker completes';end if;
 if public.ly_arch_workspace(manager,o,md,'supervision_tasks','{}')#>>'{data,tasks,0,state}' is distinct from 'completed' then raise exception 'RES completed projection';end if;
 p:=jsonb_build_object('event_id',gen_random_uuid(),'account_id',asc1,'scope_kind','unit','scope_id',u,'month',m,'bps',6000,'convention','Fixture agreement','basis','net_collected_rent','confirmed',true);
 r:=public.ly_arch_workspace(a,o,ad,'associate_share',p);
 if r->>'ok' is distinct from 'true' then raise exception 'ASC share %',r;end if;
 if public.ly_arch_workspace(a,o,ad,'associate_share',p||jsonb_build_object('event_id',gen_random_uuid(),'account_id',asc2,'bps',4001))->>'error' is distinct from 'share_over_100' then raise exception 'ASC excess share';end if;
 if public.ly_arch_workspace(a,o,ad,'associate_share',p||jsonb_build_object('event_id',gen_random_uuid(),'account_id',asc2,'bps',4000))->>'ok' is distinct from 'true' then raise exception 'ASC 100 percent';end if;
 if public.ly_arch_workspace(a,o,ad,'associate_share',p||jsonb_build_object('event_id',gen_random_uuid(),'scope_id',u2)) is not null then raise exception 'ASC unauthorized site';end if;
 r:=public.ly_arch_workspace(asc1,o,d1,'associate_view',jsonb_build_object('month',m,'account_id',asc2));
 if r#>>'{data,units,0,bps}' is distinct from '6000' or jsonb_array_length(r#>'{data,units}')<>1 or r#>>'{data,units,0,expense}' is distinct from '10000' then raise exception 'ASC self scoped report %',r;end if;
 if public.ly_arch_workspace(asc1,o,d1,'associate_share',p) is not null or public.ly_property_workspace(asc1,o,d1,'rename_unit',jsonb_build_object('event_id',gen_random_uuid(),'unit_id',u,'label','Forbidden')) is not null then raise exception 'ASC write bypass';end if;
 if public.ly_arch_workspace(asc1,o,d1,'associate_view',jsonb_build_object('month',m))#>>'{data,notices,0,kind}' is distinct from 'share_changed' then raise exception 'ASC notices';end if;
 if public.ly_arch_workspace(a,o,ad,'associate_payment',jsonb_build_object('event_id',payment,'account_id',asc1,'month',m,'amount',1000,'channel','cash','reference','ARC-PAY','occurred_on',(now() at time zone 'Africa/Douala')::date,'confirmed',true))->>'ok' is distinct from 'true' then raise exception 'ASC payment';end if;
 if public.ly_arch_workspace(asc1,o,d1,'associate_view',jsonb_build_object('month',m))#>>'{data,paid}' is distinct from '1000' then raise exception 'ASC payment projection';end if;
 if public.ly_arch_workspace(a,o,ad,'associate_payment_reverse',jsonb_build_object('event_id',gen_random_uuid(),'payment_id',payment,'reason','Fixture reversal'))->>'ok' is distinct from 'true' then raise exception 'ASC reverse';end if;
 if public.ly_arch_workspace(asc1,o,d1,'associate_view',jsonb_build_object('month',m))#>>'{data,paid}' is distinct from '0' then raise exception 'ASC reverse projection';end if;
 if public.ly_arch_workspace(a,o,ad,'associate_scope_revoke',jsonb_build_object('event_id',gen_random_uuid(),'account_id',asc1,'unit_id',u))->>'ok' is distinct from 'true' then raise exception 'ASC revoke';end if;
 if jsonb_array_length(public.ly_arch_workspace(asc1,o,d1,'associate_view',jsonb_build_object('month',m))#>'{data,units}')<>0 then raise exception 'ASC revoked projection';end if;
 if public.ly_arch_workspace(a,o,ad,'member_active',jsonb_build_object('event_id',gen_random_uuid(),'account_id',manager,'active',false))->>'ok' is distinct from 'true' then raise exception 'RES suspend';end if;
 if public.ly_arch_workspace(manager,o,md,'manager_view','{}') is not null then raise exception 'RES revoked session';end if;
 foreach t in array array['ly_architecture','ly_manager_grant','ly_manager_caretaker','ly_manager_task','ly_manager_task_event','ly_associate_share','ly_associate_payment','ly_associate_payment_reversal','ly_associate_scope','ly_associate_closed_month','ly_associate_notice','ly_associate_proof_access','ly_arch_event','ly_arch_entitlement_audit'] loop
  if has_table_privilege('authenticated','public.'||t,'SELECT') or has_table_privilege('anon','public.'||t,'INSERT') or not exists(select 1 from pg_class where oid=('public.'||t)::regclass and relrowsecurity) then raise exception 'ARC ACL %',t;end if;
 end loop;
 if has_function_privilege('authenticated','public.ly_arch_workspace(uuid,uuid,uuid,text,jsonb)','EXECUTE') then raise exception 'ARC RPC ACL';end if;
end $arch$;
rollback;
select 'LOYABLE_ARC_RES_ASC_REAL_SQL_PASS' as proof;

-- Run the FREE extension in an independent rollback transaction.
begin;

-- FREE core access never becomes a paid entitlement; authoritative quota and replay.
do $free$declare o uuid:=gen_random_uuid();a uuid:=gen_random_uuid();au uuid:=gen_random_uuid();st uuid:=gen_random_uuid();dev uuid:=gen_random_uuid();unit uuid:=gen_random_uuid();t uuid;tu uuid;po uuid;members uuid[]:='{}';people uuid[]:='{}';m uuid;i int;rejected boolean;inp jsonb;lease uuid:=gen_random_uuid();due uuid:=gen_random_uuid();q uuid;
begin
 insert into auth.users(id) values(au);
 insert into public.ly_auth_orgs(id,name) values(o,'Free fixture');
 insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(a,au,'LY-FREEFIX','freefixture@example.invalid',o,'Free fixture','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
 insert into public.ly_auth_sites(id,org_id,name) values(st,o,'Free site');
 insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values(dev,a,gen_random_uuid(),gen_random_uuid(),'free-fixture');
 if public.ly_bill_free_activate(gen_random_uuid(),o) then raise exception 'FREE foreign activation';end if;
 if not public.ly_bill_free_activate(a,o) then raise exception 'FREE activation failed';end if;
 if not public.ly_bill_free_activate(a,o) then raise exception 'FREE activation replay failed';end if;
 if public.ly_bill_active(o) then raise exception 'FREE incorrectly paid';end if;
 if not public.ly_bill_core_active(o) then raise exception 'FREE core not granted';end if;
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
  insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values(t,tu,'LY-FREET'||i,'freet'||i||'@example.invalid',po,'Free tenant '||i,'tenant',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
  insert into public.ly_auth_personal_tenants(account_id,personal_org_id) values(t,po);
  people:=array_append(people,t);
 end loop;
 for i in 1..2 loop
  m:=public.ly_auth_tenant_invite(a,st,'LY-FREET'||i);
  if m is null or public.ly_auth_tenant_invite(a,st,'LY-FREET'||i) is distinct from m or not public.ly_auth_tenant_transition(people[i],m,'accept') then raise exception 'FREE membership %',i;end if;
  members:=array_append(members,m);
 end loop;
 rejected:=false;begin perform public.ly_auth_tenant_invite(a,st,'LY-FREET3');exception when check_violation then rejected:=true;end;
 if not rejected or not public.ly_bill_free_active(o) then raise exception 'FREE tenant cap';end if;
 if public.ly_property_workspace(a,o,dev,'create_lease',jsonb_build_object('event_id',lease,'unit_id',unit,'membership_id',members[1],'starts_on','2026-12-01','ends_on','2027-11-30','monthly_rent',50000))->>'ok' is distinct from 'true' then raise exception 'FREE lease';end if;
 if public.ly_property_workspace(a,o,dev,'create_due',jsonb_build_object('event_id',due,'lease_id',lease,'due_on','2026-12-05'))->>'ok' is distinct from 'true' then raise exception 'FREE due';end if;
 if public.ly_property_workspace(a,o,dev,'confirm_payment',jsonb_build_object('event_id',gen_random_uuid(),'due_id',due,'amount',25000,'channel','cash','reference','FREE-TEST'))->>'ok' is distinct from 'true' then raise exception 'FREE payment';end if;
 if public.ly_property_workspace(a,o,dev,'record_charge','{}') is not null or public.ly_property_bulk(a,o,dev,'accounting_journal','{}') is not null or public.ly_arch_workspace(a,o,dev,'architecture_status','{}') is not null or public.ly_bill_referral_get(a,o) is not null then raise exception 'FREE paid operation leak';end if;
 if not public.ly_auth_tenant_transition(a,members[2],'end') or public.ly_auth_tenant_invite(a,st,'LY-FREET3') is null then raise exception 'FREE ended membership capacity';end if;
 if public.ly_bill_quote(a,o,'monthly','mtn_momo',gen_random_uuid()) is not null then raise exception 'FREE legacy charge';end if;
 q:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'access');
 if q is null or not public.ly_bill_confirm(q,'free-upgrade-event','mtn_momo','FREEUPGRADE1',500) then raise exception 'FREE upgrade payment';end if;
 if public.ly_bill_free_active(o) or not public.ly_bill_active(o) then raise exception 'FREE upgrade rights';end if;
 if public.ly_arch_premium_allowed(o) then raise exception 'ACCESS Premium leakage';end if;
 if public.ly_property_workspace(a,o,dev,'create_principal',jsonb_build_object('event_id',gen_random_uuid(),'name','Forbidden principal')) is not null then raise exception 'ACCESS multi-owner leakage';end if;
 update public.ly_bill_subscription set valid_until=now()-interval '1 second' where org_id=o;
 if public.ly_bill_free_activate(a,o) or public.ly_bill_core_active(o) then raise exception 'FREE implicit downgrade';end if;
 q:=public.ly_bill_quote_plan(a,o,'monthly','mtn_momo',gen_random_uuid(),'premium');
 if q is null or not public.ly_bill_confirm(q,'premium-upgrade-event','mtn_momo','PREMIUMUPGRADE1',1000) then raise exception 'Premium settlement';end if;
 if not public.ly_arch_premium_allowed(o) then raise exception 'Premium entitlement missing';end if;
 if has_function_privilege('authenticated','public.ly_bill_free_activate(uuid,uuid)','EXECUTE') or has_table_privilege('anon','public.ly_bill_free_enrollment','SELECT') then raise exception 'FREE ACL';end if;
end$free$;
rollback;
select 'LOYABLE_FREE_CORE_SQL_PASS' as proof;
