-- Signed-off fiscal integration is intentionally not part of this candidate.
-- Applies only after the existing BOOTIK B2B fulfillment migration.
begin;
create table bootik.bk_b2b_delivery_routes (
 id uuid primary key, app_id uuid not null, seller_org uuid not null, seller_site uuid not null,
 seller_activity uuid not null, driver uuid not null references auth.users(id),
 delivery_date date not null, territory text not null check(length(territory) between 1 and 100)
);
create table bootik.bk_b2b_delivery_stops (
 route_id uuid not null references bootik.bk_b2b_delivery_routes(id),
 position integer not null check(position between 1 and 250),
 order_id uuid not null unique references bootik.bk_trade_fulfillment(order_id),
 primary key(route_id,position), unique(route_id,order_id)
);
create table bootik.bk_b2b_delivery_proofs (
 order_id uuid primary key, route_id uuid not null, driver uuid not null references auth.users(id),
 receiver text not null check(length(receiver) between 2 and 100),
 received_quantity numeric(20,6) not null check(received_quantity>0),
 registered_at timestamptz not null default clock_timestamp(),
 foreign key(route_id,order_id) references bootik.bk_b2b_delivery_stops(route_id,order_id)
);
create table bootik.bk_b2b_billing_documents (
 order_id uuid primary key references bootik.bk_trade_fulfillment(order_id),
 document_no uuid not null default gen_random_uuid() unique,
 app_id uuid not null, seller_org uuid not null, actor uuid not null references auth.users(id),
 issued_at timestamptz not null default clock_timestamp(), snapshot jsonb not null,
 constraint bk_b2b_internal_only check (jsonb_typeof(snapshot)='object' and (snapshot->'fiscal') is not distinct from 'false'::jsonb)
);
create table bootik.bk_b2b_logistics_headers (
 app_id uuid not null, organization_id uuid not null, header jsonb not null,
 changed_by uuid not null, changed_at timestamptz not null default clock_timestamp(),
 primary key(app_id,organization_id),
 foreign key(organization_id,app_id) references bootik.bk_organizations(organization_id,app_id),
 check(jsonb_typeof(header)='object')
);
create table bootik.bk_b2b_logistics_documents (
 order_id uuid not null references bootik.bk_trade_fulfillment(order_id),
 kind text not null check(kind in ('bc','ba','bl','br')),
 source_id uuid not null, request_id uuid not null,
 issuer uuid not null, author uuid not null,
 document_no uuid not null default gen_random_uuid() unique,
 issued_at timestamptz not null default clock_timestamp(), snapshot jsonb not null,
 primary key(order_id,kind,source_id),
 check(jsonb_typeof(snapshot)='object' and snapshot->'fiscal' is not distinct from 'false'::jsonb)
);
create function bootik.bk_valid_logistics_logo(encoded text)
returns boolean language plpgsql immutable strict set search_path=pg_catalog as $$
declare raw bytea;
begin
 if length(encoded)>16384 or encoded !~ '^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$' then return false; end if;
 raw:=decode(encoded,'base64');
 if octet_length(raw) not between 33 and 12288 or substring(raw from 1 for 16)<>decode('89504e470d0a1a0a0000000d49484452','hex') then return false; end if;
 return get_byte(raw,16)=0 and get_byte(raw,17)=0 and (get_byte(raw,18)*256+get_byte(raw,19)) between 1 and 384
    and get_byte(raw,20)=0 and get_byte(raw,21)=0 and (get_byte(raw,22)*256+get_byte(raw,23)) between 1 and 384;
exception when invalid_parameter_value then return false;
end;
$$;
revoke all on function bootik.bk_valid_logistics_logo(text) from public,anon,authenticated;
grant execute on function bootik.bk_valid_logistics_logo(text) to bootik_runtime;

create table bootik.bk_b2b_logistics_signatures (
 document_no uuid primary key references bootik.bk_b2b_logistics_documents(document_no),
 signer uuid not null references auth.users(id),
 signed_at timestamptz not null default clock_timestamp(),
 signer_name text,
 stamp_base64 text check(stamp_base64 is null or bootik.bk_valid_logistics_logo(stamp_base64))
);
create table bootik.bk_b2b_logistics_paper_copies (
 document_no uuid primary key references bootik.bk_b2b_logistics_documents(document_no),
 depositor uuid not null references auth.users(id), depositor_name text,
 deposited_at timestamptz not null default clock_timestamp(),
 png bytea not null check(octet_length(png) between 45 and 196608),
 sha256_hex text generated always as (encode(sha256(png),'hex')) stored
);
create table bootik.bk_b2b_logistics_discrepancies (
 discrepancy_id uuid primary key, order_id uuid not null references bootik.bk_trade_fulfillment(order_id),
 buyer_org uuid not null, actor uuid not null references auth.users(id),
 refused_quantity numeric(20,6) not null check(refused_quantity>0),
 accepted_to_date numeric(20,6) not null check(accepted_to_date>=0),
 shipped_to_date numeric(20,6) not null check(shipped_to_date>=accepted_to_date+refused_quantity),
 reason text not null check(length(reason) between 3 and 300),
 reported_at timestamptz not null default clock_timestamp()
);
create index bk_b2b_logistics_discrepancy_order_idx on bootik.bk_b2b_logistics_discrepancies(order_id);
do $guard$ declare t text; begin
 foreach t in array array['bk_b2b_delivery_routes','bk_b2b_delivery_stops','bk_b2b_delivery_proofs','bk_b2b_billing_documents','bk_b2b_logistics_headers','bk_b2b_logistics_documents','bk_b2b_logistics_signatures','bk_b2b_logistics_paper_copies','bk_b2b_logistics_discrepancies'] loop
  execute format('alter table bootik.%I enable row level security',t);
  execute format('alter table bootik.%I force row level security',t);
  execute format('revoke all on table bootik.%I from public,anon,authenticated,service_role,bootik_runtime',t);
 end loop;
end $guard$;
create function bootik.bk_b2b_prevent_receiving_refused()
returns trigger language plpgsql security definer set search_path=pg_catalog,bootik as $guard_receive$
begin
 if new.received>old.received and new.received+(
  select coalesce(sum(refused_quantity),0) from bootik.bk_b2b_logistics_discrepancies where order_id=new.order_id)>new.shipped
 then raise exception 'BOOTIK_B2B_STATUS' using errcode='22023';end if;
 return new;
end $guard_receive$;
revoke all on function bootik.bk_b2b_prevent_receiving_refused() from public,anon,authenticated,service_role,bootik_runtime;
create trigger bk_b2b_prevent_receiving_refused before update of received on bootik.bk_trade_fulfillment
 for each row execute function bootik.bk_b2b_prevent_receiving_refused();
create function bootik.bk_b2b_logistics_response(d bootik.bk_b2b_logistics_documents,p_issuer uuid,p_member uuid)
returns jsonb language sql stable security invoker set search_path=pg_catalog,bootik as $view$
 select d.snapshot || jsonb_build_object('document_no',d.document_no,'issued_at',d.issued_at,
   'can_sign',d.issuer=p_issuer and s.document_no is null and exists(select 1 from bootik.bk_member_profiles pr
      where pr.organization_id=p_issuer and pr.user_id=p_member and nullif(btrim(pr.display_name),'') is not null
      and pr.app_id=(select app_id from bootik.bk_trade_orders where id=d.order_id)),'can_upload_paper',d.issuer=p_issuer and pc.document_no is null) ||
  case when pc.document_no is null then '{}'::jsonb else jsonb_build_object('paper_copy',jsonb_strip_nulls(jsonb_build_object(
    'deposited_at',pc.deposited_at,'depositor_name',pc.depositor_name,'sha256',pc.sha256_hex))) end ||
  case when s.document_no is null then '{}'::jsonb else jsonb_build_object('verification_uri','bootik://verification/bon/'||d.order_id::text||'/'||d.document_no::text,'signature',
    jsonb_strip_nulls(jsonb_build_object('signed_at',s.signed_at,'signer_name',s.signer_name,'stamp_base64',s.stamp_base64))) end
 from (values(1)) v(i) left join bootik.bk_b2b_logistics_signatures s on s.document_no=d.document_no
 left join bootik.bk_b2b_logistics_paper_copies pc on pc.document_no=d.document_no
$view$;
revoke all on function bootik.bk_b2b_logistics_response(bootik.bk_b2b_logistics_documents,uuid,uuid) from public,anon,authenticated,service_role,bootik_runtime;

create function bootik.bk_b2b_assert_driver(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns void language plpgsql security invoker set search_path=pg_catalog,bootik as $driver$
begin
 perform bootik.bk_assert_scope(p_org,p_app,p_actor,p_site,false); -- Delivery is a scoped staff function, not a manager role.
 if not bootik.bk_can_access_activity(p_org,p_app,p_actor,p_site,p_activity) or
    not bootik.bk_resource_activity_access(p_org,p_app,p_actor,p_site,p_activity) or
    not bootik.bk_permits_operation(p_org,p_app,p_actor,'activities','{}'::jsonb) or
    not exists(select 1 from bootik.bk_members m join bootik.bk_member_functions f using(organization_id,app_id,user_id)
      where (m.organization_id,m.app_id,m.user_id)=(p_org,p_app,p_actor) and m.active and f.function_code='delivery') or
    not exists(select 1 from bootik.bk_activities a join bootik.bk_activity_locations al
      on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id)
      where (a.id,a.organization_id,a.app_id,al.location_id)=(p_activity,p_org,p_app,p_site) and a.status='active' and a.universe_code='distributor')
 then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501'; end if;
end $driver$;
revoke all on function bootik.bk_b2b_assert_driver(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role,bootik_runtime;

-- Existing session, authorization and resource-scoping contracts are reused. No direct client execution.
create function bootik.bk_b2b_delivery_document(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,bootik as $fn$
declare
 k text:=p->>'kind'; u text; r bootik.bk_b2b_delivery_routes%rowtype;
 proof bootik.bk_b2b_delivery_proofs%rowtype; doc bootik.bk_b2b_billing_documents%rowtype;
 o bootik.bk_trade_orders%rowtype; f bootik.bk_trade_fulfillment%rowtype;
 actor_role text; route uuid; driver uuid; ord uuid; seq integer; d date; territory_value text;
 discrepancy bootik.bk_b2b_logistics_discrepancies%rowtype; refused_sum numeric; refused_qty numeric; reason_value text;
 paper bootik.bk_b2b_logistics_paper_copies%rowtype; encoded text; png_bytes bytea;
 hdr jsonb; issuer_name text; buyer_name text; seller_name text;
 typ text; src uuid; req uuid; event_org uuid; event_site uuid; event_activity uuid;
 event_row bootik.bk_trade_action_receipts%rowtype; logdoc bootik.bk_b2b_logistics_documents%rowtype;
 line_item jsonb; unit_code text; qty numeric;
 received_name text; net numeric; returns_total numeric; seller boolean; buyer boolean; prev_rec numeric;
begin
 if k in ('document-issue','logistics-issue') and p?'fiscal' and p->'fiscal' is distinct from 'false'::jsonb then
  raise exception 'BOOTIK_B2B_FISCAL_ISSUE_UNSUPPORTED' using errcode='22023';
 end if;
 if jsonb_typeof(p) is distinct from 'object' or k is null or k not in ('route-options','route-create','route-add','route-view','proof-register','document-issue','order-documents','document-profile-read','document-profile-save','logistics-issue','logistics-sign','logistics-verify','logistics-paper-upload','logistics-paper-read','logistics-discrepancy-report') then
   raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';
 end if;
 select m.role into actor_role from bootik.bk_members m where (m.organization_id,m.app_id,m.user_id)=(p_org,p_app,p_actor) and m.active;
 if actor_role is distinct from 'promoteur' and k not in ('route-options','route-view','proof-register') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 if actor_role='promoteur' then
  u:=bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'partners');
 else
  perform bootik.bk_b2b_assert_driver(p_org,p_app,p_actor,p_site,p_activity);
  u:='distributor';
 end if;
 if k not in ('order-documents','document-profile-read','document-profile-save','logistics-issue','logistics-sign','logistics-verify','logistics-paper-upload','logistics-paper-read','logistics-discrepancy-report') and u is distinct from 'distributor' then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 if not bootik.bk_has_capability(p_org,p_app,u,case when k in ('document-issue','order-documents','document-profile-read','document-profile-save','logistics-issue','logistics-sign','logistics-verify','logistics-paper-upload','logistics-paper-read','logistics-discrepancy-report') then 'stock' else 'delivery' end) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 if k in ('document-profile-read','document-profile-save') then
  select display_name into strict issuer_name from bootik.bk_organizations where (organization_id,app_id)=(p_org,p_app);
  if k='document-profile-save' then
   if (p - array['kind','header','activity_id']) <> '{}'::jsonb or jsonb_typeof(p->'header') is distinct from 'object'
    or exists(select 1 from jsonb_each(p->'header') h where
       h.key not in ('display_name','legal_form','address','phone','email','niu','rccm','purchase_order_label','logo_base64','stamp_base64')
       or jsonb_typeof(h.value)<>'string' or length(h.value#>>'{}')>case when h.key in ('logo_base64','stamp_base64') then 16384 else 240 end
       or (h.key in ('logo_base64','stamp_base64') and h.value#>>'{}'<>'' and not bootik.bk_valid_logistics_logo(h.value#>>'{}'))
       or (h.value#>>'{}') ~ '[[:cntrl:]]')
    or coalesce(nullif(p->'header'->>'purchase_order_label',''),'bon_commande') not in ('bon_commande','bon_achat')
    then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023'; end if;
   select coalesce(jsonb_object_agg(h.key,btrim(h.value#>>'{}')),'{}'::jsonb) into hdr
     from jsonb_each(p->'header') h where btrim(h.value#>>'{}')<>'';
   insert into bootik.bk_b2b_logistics_headers(app_id,organization_id,header,changed_by) values(p_app,p_org,hdr,p_actor)
   on conflict(app_id,organization_id) do update set header=excluded.header,changed_by=excluded.changed_by,changed_at=clock_timestamp();
  end if;
  select header into hdr from bootik.bk_b2b_logistics_headers where (app_id,organization_id)=(p_app,p_org);
  return jsonb_build_object('header',jsonb_build_object('display_name',issuer_name,'purchase_order_label','bon_commande')||coalesce(hdr,'{}'::jsonb));
 end if;
 if k='route-options' then
  return jsonb_build_object('routes', (select coalesce(jsonb_agg(to_jsonb(x) order by delivery_date desc,id),'[]'::jsonb)
   from (select id,delivery_date,territory from bootik.bk_b2b_delivery_routes dr
    where (app_id,seller_org,seller_site,seller_activity)=(p_app,p_org,p_site,p_activity)
      and (actor_role='promoteur' or dr.driver=p_actor)
    order by delivery_date desc,id limit 100) x),
   'drivers', case when actor_role='promoteur' then
    (select coalesce(jsonb_agg(to_jsonb(x) order by name,id),'[]'::jsonb) from
     (select m.user_id as id,pr.display_name as name from bootik.bk_members m
      join bootik.bk_member_functions fn using(organization_id,app_id,user_id)
      join bootik.bk_member_profiles pr using(organization_id,app_id,user_id)
      where (m.organization_id,m.app_id)=(p_org,p_app) and m.active and fn.function_code='delivery'
        and bootik.bk_can_access_activity(p_org,p_app,m.user_id,p_site,p_activity)
        and bootik.bk_resource_activity_access(p_org,p_app,m.user_id,p_site,p_activity)
        and bootik.bk_permits_operation(p_org,p_app,m.user_id,'activities','{}'::jsonb)
      order by pr.display_name,m.user_id limit 100) x) else '[]'::jsonb end,
   'orders', case when actor_role='promoteur' then
    (select coalesce(jsonb_agg(to_jsonb(x) order by item,id),'[]'::jsonb) from
     (select ordrow.id,ful.item_name as item from bootik.bk_trade_orders ordrow
      join bootik.bk_trade_fulfillment ful on ful.order_id=ordrow.id
      where (ordrow.app_id,ordrow.seller_organization_id,ordrow.seller_activity_id,ful.seller_site)=(p_app,p_org,p_activity,p_site)
        and ordrow.status in ('confirmed','preparing','partially_shipped','shipped','partially_delivered')
        and not exists(select 1 from bootik.bk_b2b_delivery_stops st where st.order_id=ordrow.id)
      order by ful.item_name,ordrow.id limit 100) x) else '[]'::jsonb end);
 end if;
 if k in ('route-create','route-add','route-view','proof-register') then
  route:=(p->>'route_id')::uuid;
  if route is null then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';end if;
  if k='route-create' then
   driver:=(p->>'driver_id')::uuid; d:=(p->>'delivery_date')::date; territory_value:=btrim(p->>'territory');
   perform bootik.bk_b2b_assert_driver(p_org,p_app,driver,p_site,p_activity);
   insert into bootik.bk_b2b_delivery_routes values(route,p_app,p_org,p_site,p_activity,driver,d,territory_value) on conflict(id) do nothing;
  end if;
  select * into r from bootik.bk_b2b_delivery_routes where (id,app_id,seller_org,seller_site,seller_activity)=(route,p_app,p_org,p_site,p_activity) for update;
  if not found or (actor_role is distinct from 'promoteur' and r.driver<>p_actor) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  if k='route-create' then
   if (r.driver,r.delivery_date,r.territory) is distinct from (driver,d,territory_value) then raise exception 'BOOTIK_B2B_REQUEST_CONFLICT' using errcode='22023';end if;
   return jsonb_build_object('route_id',route);
  elsif k='route-view' then
   return jsonb_build_object('route_id',r.id,'driver_id',r.driver,'delivery_date',r.delivery_date,'territory',r.territory,'stops',
      (select coalesce(jsonb_agg(jsonb_build_object('position',s.position,'order_id',s.order_id,'proof_registered',pr.order_id is not null,'item',ful.item_name,'received_quantity',ful.received::text,'proof_eligible',ordrow.status='delivered' and ful.received>0 and ful.received=ful.shipped) order by s.position),'[]'::jsonb)
       from bootik.bk_b2b_delivery_stops s join bootik.bk_trade_fulfillment ful on ful.order_id=s.order_id join bootik.bk_trade_orders ordrow on ordrow.id=s.order_id left join bootik.bk_b2b_delivery_proofs pr on (s.route_id,s.order_id)=(pr.route_id,pr.order_id) where s.route_id=r.id));
  end if;
 end if;

 ord:=(p->>'order_id')::uuid;
 select * into o from bootik.bk_trade_orders where id=ord and app_id=p_app for update;
 if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 select * into f from bootik.bk_trade_fulfillment where order_id=ord for update;
 if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 seller:=u='distributor' and (o.seller_organization_id,o.seller_activity_id,f.seller_site)=(p_org,p_activity,p_site);
 buyer:=u='retailer' and (o.buyer_organization_id,o.buyer_activity_id,f.buyer_site)=(p_org,p_activity,p_site);
 if not seller and (k not in ('order-documents','logistics-issue','logistics-sign','logistics-verify','logistics-paper-upload','logistics-paper-read','logistics-discrepancy-report') or not buyer) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 select coalesce(sum(refused_quantity),0) into refused_sum from bootik.bk_b2b_logistics_discrepancies where order_id=ord;
 if k='logistics-discrepancy-report' then
  if not buyer then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  req:=(p->>'request_id')::uuid; reason_value:=btrim(p->>'reason');
  if req is null or jsonb_typeof(p->'reason') is distinct from 'string' or reason_value is null or
    length(reason_value) not between 3 and 300 or reason_value ~ '[[:cntrl:]]' or
    jsonb_typeof(p->'refused_quantity') is distinct from 'string' or p->>'refused_quantity' !~ '^[0-9]{1,14}(\.[0-9]{1,6})?$' or
    (p - array['kind','order_id','request_id','refused_quantity','reason','activity_id']) <> '{}'::jsonb
   then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';end if;
  refused_qty:=(p->>'refused_quantity')::numeric;
  if refused_qty<=0 then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';end if;
  select * into discrepancy from bootik.bk_b2b_logistics_discrepancies where discrepancy_id=req;
  if found then
   if (discrepancy.order_id,discrepancy.buyer_org,discrepancy.actor,discrepancy.refused_quantity,discrepancy.reason)
      is distinct from (ord,p_org,p_actor,refused_qty,reason_value)
    then raise exception 'BOOTIK_B2B_REQUEST_CONFLICT' using errcode='22023';end if;
  else
   if o.status not in ('partially_shipped','shipped','partially_delivered') or refused_qty>f.shipped-f.received-refused_sum
    then raise exception 'BOOTIK_B2B_STATUS' using errcode='22023';end if;
   insert into bootik.bk_b2b_logistics_discrepancies(discrepancy_id,order_id,buyer_org,actor,refused_quantity,accepted_to_date,shipped_to_date,reason)
    values(req,ord,p_org,p_actor,refused_qty,f.received,f.shipped,reason_value) returning * into discrepancy;
  end if;
  return jsonb_build_object('discrepancy_id',discrepancy.discrepancy_id,'refused_quantity',discrepancy.refused_quantity::text,
    'accepted_to_date',discrepancy.accepted_to_date::text,'shipped_to_date',discrepancy.shipped_to_date::text,
    'reason',discrepancy.reason,'reported_at',discrepancy.reported_at,'status','refused');
 elsif k in ('logistics-sign','logistics-verify','logistics-paper-upload','logistics-paper-read') then
  if (p - array['kind','order_id','document_no','activity_id','use_stamp','image_base64']) <> '{}'::jsonb
    or (p?'use_stamp' and (k<>'logistics-sign' or jsonb_typeof(p->'use_stamp')<>'boolean'))
    or (p?'image_base64' and k<>'logistics-paper-upload') then
   raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';end if;
  select * into logdoc from bootik.bk_b2b_logistics_documents
   where order_id=ord and document_no=(p->>'document_no')::uuid and (kind<>'ba' or buyer);
  if not found or (k in ('logistics-sign','logistics-paper-upload') and logdoc.issuer<>p_org) then
   raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  if k='logistics-paper-read' then
   select * into paper from bootik.bk_b2b_logistics_paper_copies where document_no=logdoc.document_no;
   if not found then raise exception 'BOOTIK_B2B_STATUS' using errcode='22023';end if;
   return jsonb_build_object('order_id',ord,'document_no',logdoc.document_no,'paper_copy',
     jsonb_strip_nulls(jsonb_build_object('deposited_at',paper.deposited_at,'depositor_name',paper.depositor_name,'sha256',paper.sha256_hex)),
     'image_base64',replace(encode(paper.png,'base64'),chr(10),''));
  elsif k='logistics-paper-upload' then
   encoded:=p->>'image_base64';
   if jsonb_typeof(p->'image_base64') is distinct from 'string' or length(encoded)>262144
    or encoded !~ '^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$' or length(encoded)%4<>0
    then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023'; end if;
   png_bytes:=decode(encoded,'base64');
   if octet_length(png_bytes) not between 45 and 196608
    or substring(png_bytes from 1 for 16)<>decode('89504e470d0a1a0a0000000d49484452','hex')
    or substring(png_bytes from octet_length(png_bytes)-11)<>decode('0000000049454e44ae426082','hex')
    or get_byte(png_bytes,16)<>0 or get_byte(png_bytes,17)<>0 or get_byte(png_bytes,20)<>0 or get_byte(png_bytes,21)<>0
    or (get_byte(png_bytes,18)*256+get_byte(png_bytes,19)) not between 1 and 1600
    or (get_byte(png_bytes,22)*256+get_byte(png_bytes,23)) not between 1 and 1600
    then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';end if;
   select * into paper from bootik.bk_b2b_logistics_paper_copies where document_no=logdoc.document_no;
   if found then
    if paper.png<>png_bytes then raise exception 'BOOTIK_B2B_REQUEST_CONFLICT' using errcode='22023';end if;
   else
    select nullif(btrim(display_name),'') into issuer_name from bootik.bk_member_profiles
      where (app_id,organization_id,user_id)=(p_app,p_org,p_actor);
    insert into bootik.bk_b2b_logistics_paper_copies(document_no,depositor,depositor_name,png)
      values(logdoc.document_no,p_actor,issuer_name,png_bytes);
   end if;
  elsif k='logistics-sign' and not exists(select 1 from bootik.bk_b2b_logistics_signatures where document_no=logdoc.document_no) then
   select header into hdr from bootik.bk_b2b_logistics_headers where (app_id,organization_id)=(p_app,p_org);
   select nullif(btrim(display_name),'') into issuer_name from bootik.bk_member_profiles
    where (app_id,organization_id,user_id)=(p_app,p_org,p_actor);
   if issuer_name is null then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023'; end if;
   insert into bootik.bk_b2b_logistics_signatures(document_no,signer,signer_name,stamp_base64)
    values(logdoc.document_no,p_actor,issuer_name,case when (p->'use_stamp')='true'::jsonb then hdr->>'stamp_base64' end) on conflict(document_no) do nothing;
  end if;
  return bootik.bk_b2b_logistics_response(logdoc,p_org,p_actor);
 elsif k='logistics-issue' then
  typ:=p->>'document_type'; req:=(p->>'request_id')::uuid;
  if req is null or typ is null or typ not in ('bc','ba','bl','br') or
    (p - array['kind','order_id','request_id','document_type','event_id','fiscal','activity_id']) <> '{}'::jsonb
    then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';end if;
  if (typ='bl' and not seller) or (typ<>'bl' and not buyer) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501'; end if;
  if typ in ('bl','br') then
   src:=(p->>'event_id')::uuid;
   event_org:=case when typ='bl' then o.seller_organization_id else o.buyer_organization_id end;
   event_site:=case when typ='bl' then f.seller_site else f.buyer_site end;
   event_activity:=case when typ='bl' then o.seller_activity_id else o.buyer_activity_id end;
   select * into event_row from bootik.bk_trade_action_receipts
    where (id,app_id,organization_id,site,activity)=(src,p_app,event_org,event_site,event_activity)
     and payload->>'kind'=case when typ='bl' then 'ship' else 'receive' end
     and payload->>'order_id'=ord::text and result->>'id'=ord::text;
   if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
   qty:=(event_row.payload->>'quantity')::numeric;
  else
   if p?'event_id' then raise exception 'BOOTIK_B2B_ARGUMENT' using errcode='22023';end if;
   src:=ord;qty:=f.quantity;
  end if;
  if qty is null or qty<=0 then raise exception 'BOOTIK_B2B_STATUS' using errcode='22023';end if;
  select * into logdoc from bootik.bk_b2b_logistics_documents where (order_id,kind,source_id)=(ord,typ,src);
  if not found then
   select display_name into strict seller_name from bootik.bk_organizations where (organization_id,app_id)=(o.seller_organization_id,p_app);
   select display_name into strict buyer_name from bootik.bk_organizations where (organization_id,app_id)=(o.buyer_organization_id,p_app);
   select header into hdr from bootik.bk_b2b_logistics_headers where (app_id,organization_id)=(p_app,p_org);
   select l.unit_code into strict unit_code from bootik.bk_trade_order_lines l where l.id=f.line_id;
   hdr:=jsonb_build_object('display_name',case when seller then seller_name else buyer_name end,'purchase_order_label','bon_commande')||coalesce(hdr,'{}'::jsonb);
   line_item:=jsonb_strip_nulls(jsonb_build_object('item',f.item_name,'unit',unit_code,'quantity',qty::text,'unit_price_fcfa',
      case when typ in ('bc','ba') then f.unit_price_fcfa::text end));
   insert into bootik.bk_b2b_logistics_documents(order_id,kind,source_id,request_id,issuer,author,snapshot)
    values(ord,typ,src,req,p_org,p_actor,line_item||jsonb_strip_nulls(jsonb_build_object(
      'document_type',typ,'order_id',ord,'issuer_header',hdr-'stamp_base64','buyer_name',buyer_name,'seller_name',seller_name,
      'lines',jsonb_build_array(line_item),'currency','XAF','event_id',event_row.id,'event_at',event_row.created_at,'fiscal',false))) returning * into logdoc;
  end if;
  return bootik.bk_b2b_logistics_response(logdoc,p_org,p_actor);
 elsif k='route-add' then
  seq:=(p->>'position')::integer;
  if o.status not in ('confirmed','preparing','partially_shipped','shipped','partially_delivered') then raise exception 'BOOTIK_B2B_STATUS' using errcode='22023';end if;
  insert into bootik.bk_b2b_delivery_stops values(route,seq,ord) on conflict do nothing;
  if not exists(select 1 from bootik.bk_b2b_delivery_stops where (route_id,position,order_id)=(route,seq,ord)) then raise exception 'BOOTIK_B2B_REQUEST_CONFLICT' using errcode='22023';end if;
  return jsonb_build_object('route_id',route,'order_id',ord,'position',seq);
 elsif k='proof-register' then
  if r.driver<>p_actor or not exists(select 1 from bootik.bk_b2b_delivery_stops where (route_id,order_id)=(route,ord)) then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  received_name:=btrim(p->>'receiver');
  prev_rec:=(p->>'received_quantity')::numeric;
  select * into proof from bootik.bk_b2b_delivery_proofs where order_id=ord;
  if found then
   if (proof.route_id,proof.driver,proof.receiver,proof.received_quantity) is distinct from (route,p_actor,received_name,prev_rec) then raise exception 'BOOTIK_B2B_REQUEST_CONFLICT' using errcode='22023';end if;
  else
   if (o.status is distinct from 'delivered') or f.received<=0 or f.received<>f.shipped
       or prev_rec is distinct from f.received then raise exception 'BOOTIK_B2B_STATUS' using errcode='22023';end if;
   insert into bootik.bk_b2b_delivery_proofs(order_id,route_id,driver,receiver,received_quantity) values(ord,route,p_actor,received_name,f.received) returning * into proof;
  end if;
  return jsonb_build_object('order_id',ord,'proof_registered',true,'registered_at',proof.registered_at,'received_quantity',proof.received_quantity::text);
 elsif k='document-issue' then
  select * into doc from bootik.bk_b2b_billing_documents where order_id=ord;
  if not found then
   if o.status is distinct from 'delivered' or f.received<=0 or f.received<>f.shipped or f.received+f.cancelled_quantity<>f.quantity then raise exception 'BOOTIK_B2B_STATUS' using errcode='22023';end if;
   select coalesce(sum(quantity),0) into returns_total from bootik.bk_trade_returns where order_id=ord and status='received';
   net:=(f.received-returns_total)*f.unit_price_fcfa;
   if net<0 or net<>trunc(net) then raise exception 'BOOTIK_B2B_AMOUNT' using errcode='22023';end if;
   insert into bootik.bk_b2b_billing_documents(order_id,app_id,seller_org,actor,snapshot) values (ord,p_app,p_org,p_actor,
     jsonb_build_object('order_id',ord,'currency','XAF','item',f.item_name,'unit_price_fcfa',f.unit_price_fcfa::text,
     'fulfilled_quantity',f.received::text,'returned_quantity',returns_total::text,'net_amount_fcfa',trunc(net)::text,
     'buyer_org',o.buyer_organization_id,'seller_org',o.seller_organization_id,'fiscal',false)) returning * into doc;
  end if;
  return doc.snapshot||jsonb_build_object('document_no',doc.document_no::text,'issued_at',doc.issued_at);
 else
  select * into doc from bootik.bk_b2b_billing_documents where order_id=ord;
  select * into proof from bootik.bk_b2b_delivery_proofs where order_id=ord;
  return jsonb_build_object('order_id',ord, 'billing',case when doc.order_id is not null then doc.snapshot||jsonb_build_object('document_no',doc.document_no::text,'issued_at',doc.issued_at) end,
     'can_report_discrepancy',buyer and o.status in ('partially_shipped','shipped','partially_delivered') and f.shipped>f.received+refused_sum,
     'refusable_quantity',greatest(f.shipped-f.received-refused_sum,0)::text,
     'logistics_discrepancies',(select coalesce(jsonb_agg(jsonb_build_object('discrepancy_id',d.discrepancy_id,'refused_quantity',d.refused_quantity::text,
        'accepted_to_date',d.accepted_to_date::text,'shipped_to_date',d.shipped_to_date::text,'reason',d.reason,
        'reported_at',d.reported_at,'status','refused') order by d.reported_at,d.discrepancy_id),'[]'::jsonb)
       from bootik.bk_b2b_logistics_discrepancies d where d.order_id=ord),
     'logistics_documents',(select coalesce(jsonb_agg(bootik.bk_b2b_logistics_response(ld,p_org,p_actor) order by ld.issued_at,ld.document_no),'[]'::jsonb)
       from bootik.bk_b2b_logistics_documents ld where ld.order_id=ord and (ld.kind<>'ba' or buyer)),
     'logistics_events',(select coalesce(jsonb_agg(jsonb_build_object('event_id',e.id,'document_type',case when seller then 'bl' else 'br' end,
       'quantity',e.payload->>'quantity','created_at',e.created_at) order by e.created_at,e.id),'[]'::jsonb)
       from bootik.bk_trade_action_receipts e where (e.app_id,e.organization_id,e.site,e.activity)=(p_app,p_org,p_site,p_activity)
        and e.payload->>'order_id'=ord::text and e.result->>'id'=ord::text
        and e.payload->>'kind'=case when seller then 'ship' else 'receive' end),
     'proof',case when proof.order_id is not null then jsonb_build_object('registered_at',proof.registered_at,'received_quantity',proof.received_quantity::text) end);
 end if;
end $fn$;
revoke all on function bootik.bk_b2b_delivery_document(uuid,uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function bootik.bk_b2b_delivery_document(uuid,uuid,uuid,uuid,uuid,jsonb) to bootik_runtime;
-- Required fixed PostgREST entry. Migration operator must be authorized to
-- assign bootik_runtime (the same guarded transaction as gateway v7).
create function bootik_rpc_private.bk_r130(p1 uuid,p2 uuid,p3 uuid,p4 uuid,p5 uuid,p6 jsonb)
returns jsonb language sql security definer set search_path to pg_catalog as $fixed$
 select jsonb_build_array(jsonb_build_object('data',bootik.bk_b2b_delivery_document($1,$2,$3,$4,$5,$6)))
$fixed$;
revoke all on function bootik_rpc_private.bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function bootik_rpc_private.bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb) to service_role;
alter function bootik_rpc_private.bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb) owner to bootik_runtime;
create function public.bootik_rpc_bk_r130(p1 uuid,p2 uuid,p3 uuid,p4 uuid,p5 uuid,p6 jsonb)
returns jsonb language sql security invoker set search_path to pg_catalog as $fixed$
 select bootik_rpc_private.bk_r130($1,$2,$3,$4,$5,$6)
$fixed$;
revoke all on function public.bootik_rpc_bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.bootik_rpc_bk_r130(uuid,uuid,uuid,uuid,uuid,jsonb) to service_role;
commit;
