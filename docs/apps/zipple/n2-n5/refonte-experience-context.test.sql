-- Real order/stock and cash RPCs on disposable database; no external payment or customer data.
begin;
insert into auth.users(id) values('12000000-0000-0000-0000-000000000001'),('12000000-0000-0000-0000-000000000002');
insert into public.zp_organizations(id,name) values('22000000-0000-0000-0000-000000000001','Settlement fixture');
insert into public.zp_sites(id,org_id,name) values('42000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','Fixture');
insert into public.zp_sites(id,org_id,name) values('42000000-0000-0000-0000-000000000002','22000000-0000-0000-0000-000000000001','Unconfigured fixture');
insert into public.zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values
('32000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','12000000-0000-0000-0000-000000000001','ZP-COLLAB-OWNER','collab-owner@example.test','promoteur'),
('32000000-0000-0000-0000-000000000002','22000000-0000-0000-0000-000000000001','12000000-0000-0000-0000-000000000002','ZP-COLLAB-STAFF','collab-staff@example.test','staff');
insert into public.zp_site_scopes(member_id,org_id,site_id) select id,org_id,'42000000-0000-0000-0000-000000000001' from public.zp_members where id::text like '32000000-%';
insert into public.zp_site_scopes(member_id,org_id,site_id) select id,org_id,'42000000-0000-0000-0000-000000000002' from public.zp_members where id::text like '32000000-%';
insert into public.zp_sessions(member_id,access_hash,access_until) values
('32000000-0000-0000-0000-000000000001',repeat('a',64),now()+interval '1 hour'),
('32000000-0000-0000-0000-000000000002',repeat('b',64),now()+interval '1 hour');
insert into public.zp_site_modes(site_id,org_id,space) values('42000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001','restaurant');
insert into public.zp_subscription_periods(org_id,plan,cadence,starts_at,ends_at,source_ref) values('22000000-0000-0000-0000-000000000001','PREMIUM','monthly',now()-interval '1 day',now()+interval '1 day','settlement-fixture');
insert into public.zp_tables(id,org_id,site_id,label,qr_hash)
select ('52000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'22000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','T'||n,repeat(n::text,64) from generate_series(1,5)n;
insert into public.zp_table_sessions(id,table_id,org_id,site_id) select ('62000000-0000-0000-0000-'||right(id::text,12))::uuid,id,org_id,site_id from public.zp_tables where id::text like '52000000-%';
insert into public.zp_guest_sessions(table_session_id,org_id,site_id,token_hash,expires_at)
select t.id,t.org_id,t.site_id,repeat(md5(n||':'||k),2),now()+interval '1 hour'
from public.zp_table_sessions t cross join generate_series(1,3)k cross join lateral (select right(t.id::text,1)::int n)x where t.id::text like '62000000-%';
insert into public.zp_menu_items(id,org_id,site_id,name,post,price_xaf,available_qty)
select ('82000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'22000000-0000-0000-0000-000000000001','42000000-0000-0000-0000-000000000001','Item '||n,'kitchen',price,100
from (values(1,5000),(2,3000),(3,7000))v(n,price);
set local role service_role;
do $$
declare s uuid:='42000000-0000-0000-0000-000000000001';v jsonb;
begin
 v:=public.zp_experience_context(repeat('b',64),'42000000-0000-0000-0000-000000000002');
 if v->>'configured' is distinct from 'false' or v->'space' is distinct from 'null'::jsonb then raise exception 'UNCONFIGURED_CONTEXT';end if;
 if public.zp_workspace_snapshot(repeat('b',64),'42000000-0000-0000-0000-000000000002','profile')->'profile'->>'role' is distinct from 'staff' then raise exception 'PROFILE_REGRESSION';end if;
 v:=public.zp_site_design_read(repeat('a',64),s);
 if v->>'revision'<>'0' then raise exception 'DESIGN_DEFAULT';end if;
 v:=public.zp_site_design_write(repeat('a',64),s,0,'settings','#112233','#AABBCC','visual',null,null);
 if v->>'style'<>'visual' or v->>'revision'<>'1' then raise exception 'DESIGN_SAVE';end if;
 begin perform public.zp_site_design_write(repeat('a',64),s,1,'cutout',null,null,null,'bm90IGEgcG5n','82000000-0000-0000-0000-000000000001');raise exception 'CUTOUT_INVALID_ACCEPTED';exception when others then if sqlerrm<>'INVALID_INPUT' then raise;end if;end;
 if public.zp_site_design_read(repeat('a',64),'42000000-0000-0000-0000-000000000002')->>'revision'<>'0' then raise exception 'CROSS_SITE_DESIGN';end if;
 if public.zp_guest_design(repeat(md5('1:1'),2))->>'primary_color'<>'#112233' then raise exception 'GUEST_DESIGN';end if;
 begin perform public.zp_site_design_write(repeat('b',64),s,1,'settings','#112233','#AABBCC','express',null,null);raise exception 'STAFF_DESIGN_WRITE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_site_design_write(repeat('a',64),s,0,'settings','#112233','#AABBCC','express',null,null);raise exception 'STALE_DESIGN_WRITE';exception when others then if sqlerrm<>'STALE_DESIGN' then raise;end if;end;
 -- Real PNG test fixture (synthetic transparent rectangle, not product imagery).
 v:=public.zp_site_design_write(repeat('a',64),s,1,'cutout',null,null,null,'iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAABPklEQVR42u3UMQ0AAAjAMKQhDedggI+LpE1mYdGVfSmAvwwADMAAwAAMAAzAAMAADAAMwADAAAwADMAAwAAMAAzAAMAAAAMADAAwAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADYDFNQvh9e5MnvAAAAAElFTkSuQmCC','82000000-0000-0000-0000-000000000001');
 if v->>'revision'<>'2' or not (public.zp_guest_design(repeat(md5('1:1'),2))->'cutout_ids' ? '82000000-0000-0000-0000-000000000001') then raise exception 'CUTOUT_SAVE';end if;
 if public.zp_guest_menu_photo(repeat(md5('1:1'),2),'82000000-0000-0000-0000-000000000001')->>'cutout' is distinct from 'iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAABPklEQVR42u3UMQ0AAAjAMKQhDedggI+LpE1mYdGVfSmAvwwADMAAwAAMAAzAAMAADAAMwADAAAwADMAAwAAMAAzAAMAAAAMADAAwAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADYDFNQvh9e5MnvAAAAAElFTkSuQmCC' then raise exception 'CUTOUT_READ';end if;
 if public.zp_guest_menu_photo(repeat(md5('1:1'),2),gen_random_uuid())->>'cutout' is not null then raise exception 'FOREIGN_CUTOUT';end if;
 v:=public.zp_site_design_write(repeat('a',64),s,2,'remove_cutout',null,null,null,null,'82000000-0000-0000-0000-000000000001');
 if v->>'revision'<>'3' or public.zp_guest_menu_photo(repeat(md5('1:1'),2),'82000000-0000-0000-0000-000000000001')->>'cutout' is not null then raise exception 'CUTOUT_REMOVE';end if;
 v:=public.zp_experience_context(repeat('b',64),s);
 if v->>'space'<>'restaurant' or v->>'role'<>'staff' or v->>'business_access'<>'true' or v->'operation_roles'<>'[]'::jsonb then raise exception 'CONTEXT_WRONG';end if;
 begin perform public.zp_business_snapshot(repeat('b',64),s);raise exception 'ORDER_PERMISSION_ELEVATED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 insert into public.zp_operational_grants(org_id,site_id,member_id,role,granted_by) values('22000000-0000-0000-0000-000000000001',s,'32000000-0000-0000-0000-000000000002','cashier','32000000-0000-0000-0000-000000000001');
 if public.zp_experience_context(repeat('b',64),s)->'operation_roles'<>'["cashier"]'::jsonb then raise exception 'GRANT_NOT_REFLECTED';end if;
 if public.zp_can_operate('32000000-0000-0000-0000-000000000002',s,'stock') or public.zp_can_operate('32000000-0000-0000-0000-000000000002',s,'security') or public.zp_can_operate('32000000-0000-0000-0000-000000000002',s,'plonge') then raise exception 'UNPROVEN_SPECIALIZED_GRANT';end if;
 begin perform public.zp_experience_context(repeat('b',64),gen_random_uuid());raise exception 'FOREIGN_SITE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 if public.zp_experience_context(repeat('a',64),s)->>'role'<>'promoteur' then raise exception 'OWNER_CONTEXT';end if;

 if public.zp_specialist_workspace(repeat('b',64),s)->'roles' is distinct from '[]'::jsonb then raise exception 'IMPLICIT_SPECIALIST';end if;
 begin perform public.zp_specialist_grant(repeat('b',64),s,'32000000-0000-0000-0000-000000000002','stock',true);raise exception 'SELF_GRANT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','stock',true);
 perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','stock',true);
 perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','plonge',true);
 perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','security',true);
 insert into public.zp_ingredients(id,org_id,site_id,name,sku,unit,reorder_milli) values('92000000-0000-0000-0000-000000000001','22000000-0000-0000-0000-000000000001',s,'Rice','RICE','kg',2000);
 insert into public.zp_work_items(org_id,site_id,author_id,assignee_id,kind,title,detail,category,priority) values
 ('22000000-0000-0000-0000-000000000001',s,'32000000-0000-0000-0000-000000000001','32000000-0000-0000-0000-000000000002','incident','Assigned safety','Fixture','safety','normal'),
 ('22000000-0000-0000-0000-000000000001',s,'32000000-0000-0000-0000-000000000001','32000000-0000-0000-0000-000000000001','incident','Other safety','Fixture','safety','normal');
 v:=public.zp_specialist_workspace(repeat('b',64),s);
 if v->'roles' is distinct from '["plonge","security","stock"]'::jsonb or jsonb_array_length(v->'stock')<>1 or v->'stock'->0 ? 'remaining_cost' or jsonb_array_length(v->'tasks')<>1 or v->'tasks'->0->>'title'<>'Assigned safety' then raise exception 'SPECIALIST_SCOPE';end if;
 if jsonb_array_length(v->'members')<>0 or jsonb_array_length(v->'sites')<>0 then raise exception 'STAFF_DIRECTORY_LEAK';end if;
 if (select count(*) from public.zp_specialist_grant_events where site_id=s)<>3 then raise exception 'GRANT_DUPLICATE_EVENT';end if;
 begin perform public.zp_erp_snapshot(repeat('b',64),s);raise exception 'ERP_ELEVATION';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 begin perform public.zp_specialist_workspace(repeat('b',64),gen_random_uuid());raise exception 'FOREIGN_SPECIALIST';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 if jsonb_array_length(public.zp_specialist_workspace(repeat('a',64),s)->'sites')<>2 then raise exception 'OWNER_SCOPES';end if;

 declare
  lot uuid;ob uuid;gain uuid;work uuid;other_work uuid;req uuid:=gen_random_uuid();task_req uuid:=gen_random_uuid();decision_result text;retry_id uuid;
 begin
  lot:=public.zp_receive_lot(repeat('a',64),s,'92000000-0000-0000-0000-000000000001',gen_random_uuid(),'LOT-A','Supplier',1000,1000,null);
  ob:=public.zp_specialist_count_submit(repeat('b',64),s,lot,req,1000,800,'Physical count');
  retry_id:=public.zp_specialist_count_submit(repeat('b',64),s,lot,req,1000,800,'Physical count');
  if ob is distinct from retry_id or (select remaining_milli from public.zp_ingredient_lots where id=lot) is distinct from 1000::bigint then raise exception 'COUNT_PREMATURE';end if;
  if public.zp_specialist_count_snapshot(repeat('b',64),s)->'lots'->0 ? 'remaining_cost' then raise exception 'COST_LEAK';end if;
  begin perform public.zp_specialist_count_decide(repeat('b',64),s,ob,'approved','Checked count');raise exception 'STAFF_APPROVAL';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  decision_result:=public.zp_specialist_count_decide(repeat('a',64),s,ob,'approved','Checked count');
  if decision_result is distinct from 'applied' then raise exception 'COUNT_DECISION_INVALID: %',decision_result;end if;
  if (select remaining_milli from public.zp_ingredient_lots where id=lot) is distinct from 800::bigint then raise exception 'COUNT_NOT_APPLIED: %',(select remaining_milli from public.zp_ingredient_lots where id=lot);end if;
  decision_result:=public.zp_specialist_count_decide(repeat('a',64),s,ob,'approved','Checked count');
  if decision_result is distinct from 'applied' or (select count(*) from public.zp_inventory_counts where lot_id=lot)<>1 then raise exception 'COUNT_DUPLICATE';end if;
  gain:=public.zp_specialist_count_submit(repeat('b',64),s,lot,gen_random_uuid(),800,900,'Physical surplus');
  decision_result:=public.zp_specialist_count_decide(repeat('a',64),s,gain,'approved','Verified surplus');
  if decision_result is distinct from 'gain_review' or (select remaining_milli from public.zp_ingredient_lots where id=lot) is distinct from 800::bigint then raise exception 'GAIN_AUTOMATIC';end if;
  select id into work from public.zp_work_items where site_id=s and title='Assigned safety';
  select id into other_work from public.zp_work_items where site_id=s and title='Other safety';
  begin perform public.zp_specialist_task_advance(repeat('b',64),s,'security',other_work,gen_random_uuid(),'open','Round started');raise exception 'FOREIGN_TASK';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  perform public.zp_specialist_task_advance(repeat('b',64),s,'security',work,task_req,'open','Round started');
  perform public.zp_specialist_task_advance(repeat('b',64),s,'security',work,task_req,'open','Round started');
  if (select count(*) from public.zp_work_messages where work_id=work)<>1 then raise exception 'TASK_DUPLICATE';end if;
  perform public.zp_specialist_task_advance(repeat('b',64),s,'security',work,gen_random_uuid(),'in_progress','Round completed');
  if (select state from public.zp_work_items where id=work)<>'done' then raise exception 'TASK_NOT_DONE';end if;
 end;
 declare supplier uuid;purchase uuid;proposal uuid;req uuid:=gen_random_uuid();v jsonb;
 begin
  supplier:=public.zp_supplier_add(repeat('a',64),s,'Fixture supplier','','',0);
  purchase:=public.zp_purchase_create(repeat('a',64),s,supplier,'92000000-0000-0000-0000-000000000001',gen_random_uuid(),'STOCK-RECEIVE-FIXTURE',2000,1000);
  v:=public.zp_specialist_receipt_snapshot(repeat('b',64),s);
  if jsonb_array_length(v->'orders')<>1 or v->'orders'->0 ? 'total_xaf' then raise exception 'RECEIPT_SCOPE_OR_COST_LEAK';end if;
  proposal:=public.zp_specialist_receipt_submit(repeat('b',64),s,purchase,req,1000,'Fixture reception',null,'Physical delivery checked');
  if proposal is distinct from public.zp_specialist_receipt_submit(repeat('b',64),s,purchase,req,1000,'Fixture reception',null,'Physical delivery checked') then raise exception 'RECEIPT_PROPOSAL_DUPLICATE';end if;
  if (select received_milli from public.zp_purchases where id=purchase)<>0 then raise exception 'PREMATURE_RECEIPT';end if;
  begin perform public.zp_specialist_receipt_decide(repeat('b',64),s,proposal,'accepted','Verified delivery');raise exception 'SELF_RECEIPT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  perform public.zp_specialist_receipt_decide(repeat('a',64),s,proposal,'accepted','Verified delivery');
  perform public.zp_specialist_receipt_decide(repeat('a',64),s,proposal,'accepted','Verified delivery');
  if (select received_milli from public.zp_purchases where id=purchase)<>1000 or (select count(*) from public.zp_purchase_receipts where purchase_id=purchase)<>1 then raise exception 'CANONICAL_RECEIPT';end if;
  proposal:=public.zp_specialist_receipt_submit(repeat('b',64),s,purchase,gen_random_uuid(),1000,'Rejected observation',null,'Packaging damaged');
  perform public.zp_specialist_receipt_decide(repeat('a',64),s,proposal,'rejected','Verified damage');
  if (select received_milli from public.zp_purchases where id=purchase)<>1000 then raise exception 'REJECTED_RECEIPT_MUTATION';end if;
 end;
 perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','stock',false);
 begin perform public.zp_specialist_receipt_snapshot(repeat('b',64),s);raise exception 'REVOKED_RECEIPT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 if jsonb_array_length(public.zp_specialist_workspace(repeat('b',64),s)->'stock')<>0 then raise exception 'REVOKED_STOCK';end if;
 begin perform public.zp_specialist_count_snapshot(repeat('b',64),s);raise exception 'REVOKED_COUNT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 update public.zp_site_modes set space='snack_bar',bar_enabled=false,delivery_enabled=false where site_id=s;
 if public.zp_specialist_workspace(repeat('b',64),s)->'roles' ? 'plonge' then raise exception 'SNACK_PLONGE';end if;
 begin perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','plonge',true);raise exception 'SNACK_GRANT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;

 if public.zp_experience_context(repeat('b',64),s)->>'space'<>'snack_bar' then raise exception 'SNACK_CONTEXT';end if;
 declare today date:=(now() at time zone 'Africa/Douala')::date;
 begin
  begin perform public.zp_accountant_workspace(repeat('b',64),s,today,today);raise exception 'UNGRANTED_ACCOUNTANT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','accountant',true);
  declare writer uuid:='32000000-0000-0000-0000-000000000002'; a text:=repeat('a',64); b text:=repeat('b',64); k text;
  begin
   foreach k in array array['Normal','SMT'] loop
    begin perform public.zp_dsf_receipt(b,s,2025,k,0,repeat('1',64),repeat('2',64));raise exception 'NON_DELEGATED';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
    perform public.zp_dsf_access(a,s,writer,true);
    if public.zp_dsf_receipt(b,s,2025,k,0,repeat('1',64),repeat('2',64))->>'revision' is distinct from '1' then raise exception 'DSF_WRITE';end if;
    if public.zp_dsf_receipt(b,s,2025,k,0,repeat('1',64),repeat('2',64))->>'revision' is distinct from '1' then raise exception 'DSF_RETRY';end if;
    begin perform public.zp_dsf_receipt(b,s,2025,k,0,repeat('1',64),repeat('3',64));raise exception 'CONFLICT';exception when others then if sqlerrm<>'DSF_REVISION_CONFLICT' then raise;end if;end;
    perform public.zp_dsf_receipt(b,s,2025,k,1,repeat('1',64),repeat('3',64));
    if public.zp_dsf_receipt(a,s,2025,k,null,null,null)->>'revision' is distinct from '2' then raise exception 'DSF_READ';end if;
    begin perform public.zp_dsf_receipt(a,s,2025,k,2,repeat('1',64),repeat('4',64));raise exception 'OWNER_WRITE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
    perform public.zp_dsf_access(a,s,writer,false);
   end loop;
   perform public.zp_dsf_access(a,s,writer,true);
   raise notice 'ZIPPLE_DSF_NORMAL_SMT_REVISIONS_OK';
  end;
  if public.zp_accountant_workspace(repeat('b',64),s,today,today)->>'entry_count' is distinct from '0' then raise exception 'ACCOUNTANT_SCOPE';end if;
  begin perform public.zp_ledger_snapshot(repeat('b',64),s);raise exception 'LEDGER_OWNER_ELEVATION';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  begin perform public.zp_experience_multisite(repeat('b',64),s,today,today);raise exception 'MULTISITE_STAFF';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  if jsonb_array_length(public.zp_experience_multisite(repeat('a',64),s,today,today)->'sites')<>1 then raise exception 'MULTISITE_SCOPE';end if;
  perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','accountant',false);
  if exists(select from public.zp_dsf_writers where site_id=s) then raise exception 'STALE_DSF';end if;
  begin perform public.zp_accountant_workspace(repeat('b',64),s,today,today);raise exception 'REVOKED_ACCOUNTANT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 end;

 declare cust uuid;unassigned uuid;follow uuid;today date:=(now() at time zone 'Africa/Douala')::date;req uuid:=gen_random_uuid();
 begin
  begin perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','sales',true);raise exception 'SNACK_SALES_GRANT';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  begin perform public.zp_sales_workspace(repeat('a',64),s);raise exception 'SNACK_SALES_MANAGE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  update public.zp_site_modes set space='restaurant' where site_id=s;
  perform public.zp_specialist_grant(repeat('a',64),s,'32000000-0000-0000-0000-000000000002','sales',true);
  cust:=public.zp_customer_add(repeat('a',64),s,'Assigned customer',null);
  unassigned:=public.zp_customer_add(repeat('a',64),s,'Unassigned customer',null);
  perform public.zp_followup_create(repeat('a',64),s,cust,gen_random_uuid(),'Initial contact','telephone',today);
  perform public.zp_sales_assign(repeat('a',64),s,'32000000-0000-0000-0000-000000000002',cust,true);
  perform public.zp_sales_assign(repeat('a',64),s,'32000000-0000-0000-0000-000000000002',cust,true);
  if (select count(*) from public.zp_sales_portfolio_events where site_id=s and customer_id=cust)<>1 then raise exception 'DUPLICATE_PORTFOLIO_EVENT';end if;
  if jsonb_array_length(public.zp_sales_workspace(repeat('b',64),s)->'customers')<>1 then raise exception 'SALES_CUSTOMER_LEAK';end if;
  begin perform public.zp_sales_followup(repeat('b',64),s,unassigned,req,'Contact','telephone',today);raise exception 'UNASSIGNED_CUSTOMER';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  follow:=public.zp_sales_followup(repeat('b',64),s,cust,req,'Contact','telephone',today);
  if follow is distinct from public.zp_sales_followup(repeat('b',64),s,cust,req,'Contact','telephone',today) then raise exception 'FOLLOWUP_DUPLICATE';end if;
  perform public.zp_sales_followup_complete(repeat('b',64),s,follow);
  if not exists(select 1 from public.zp_customer_followups where id=follow and completed_at is not null) then raise exception 'FOLLOWUP_NOT_DONE';end if;
  update public.zp_site_modes set space='snack_bar',bar_enabled=false,delivery_enabled=false where site_id=s;
  if public.zp_specialist_workspace(repeat('b',64),s)->'roles' ? 'sales' then raise exception 'SNACK_SALES_VISIBLE';end if;
  if exists(select 1 from jsonb_array_elements(public.zp_specialist_workspace(repeat('a',64),s)->'grants') g where g->>'role'='sales') then raise exception 'SNACK_SALES_GRANT_VISIBLE';end if;
  begin perform public.zp_sales_workspace(repeat('b',64),s);raise exception 'SNACK_SALES_READ';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  begin perform public.zp_sales_followup(repeat('b',64),s,cust,gen_random_uuid(),'Contact','telephone',today);raise exception 'SNACK_SALES_WRITE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  begin perform public.zp_sales_followup_complete(repeat('b',64),s,follow);raise exception 'SNACK_SALES_COMPLETE';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  begin perform public.zp_sales_assign(repeat('a',64),s,'32000000-0000-0000-0000-000000000002',cust,true);raise exception 'SNACK_SALES_ASSIGN';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
  if not exists(select 1 from public.zp_customer_followups where id=follow and completed_at is not null) then raise exception 'SALES_HISTORY_LOST';end if;
  update public.zp_site_modes set space='restaurant' where site_id=s;
  perform public.zp_sales_assign(repeat('a',64),s,'32000000-0000-0000-0000-000000000002',cust,false);
  perform public.zp_sales_assign(repeat('a',64),s,'32000000-0000-0000-0000-000000000002',cust,false);
  if (select count(*) from public.zp_sales_portfolio_events where site_id=s and customer_id=cust)<>2 then raise exception 'PORTFOLIO_AUDIT';end if;
  if jsonb_array_length(public.zp_sales_workspace(repeat('b',64),s)->'customers')<>0 or jsonb_array_length(public.zp_sales_workspace(repeat('b',64),s)->'followups')<>0 then raise exception 'SALES_REVOKED';end if;
  begin perform public.zp_sales_followup_complete(repeat('b',64),s,follow);raise exception 'REVOKED_FOLLOWUP';exception when others then if sqlerrm<>'DENIED' then raise;end if;end;
 end;
end$$;
reset role;
do $$begin if has_function_privilege('anon','public.zp_experience_context(text,uuid)','EXECUTE') then raise exception 'PUBLIC_SCOPE';end if;end$$;
rollback;
