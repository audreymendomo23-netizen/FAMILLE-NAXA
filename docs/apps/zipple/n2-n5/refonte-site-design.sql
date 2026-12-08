-- Candidate visual configuration, site-scoped; no new commercial data or price authority.
begin;
create table public.zp_site_design(
 org_id uuid not null,site_id uuid primary key,revision int not null default 0 check(revision>=0),
 primary_color text not null default '#142744' check(primary_color~'^#[0-9A-Fa-f]{6}$'),
 accent_color text not null default '#A43B08' check(accent_color~'^#[0-9A-Fa-f]{6}$'),
 style text not null default 'classic' check(style in ('classic','visual','express')),
 logo bytea,cover bytea,updated_by uuid not null,updated_at timestamptz not null default now(),
 foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(updated_by,org_id) references public.zp_members(id,org_id)
);
create table public.zp_menu_photos(
 org_id uuid not null,site_id uuid not null,item_id uuid primary key,photo bytea not null,updated_by uuid not null,updated_at timestamptz not null default now(),
 foreign key(item_id,org_id,site_id) references public.zp_menu_items(id,org_id,site_id),foreign key(updated_by,org_id) references public.zp_members(id,org_id)
);
create table public.zp_menu_cutouts(
 org_id uuid not null,site_id uuid not null,item_id uuid primary key,png bytea not null,updated_by uuid not null,
 foreign key(item_id,org_id,site_id) references public.zp_menu_items(id,org_id,site_id),
 foreign key(updated_by,org_id) references public.zp_members(id,org_id),
 check(octet_length(png) between 45 and 349000 and substring(png from 1 for 26)=decode('89504e470d0a1a0a0000000d4948445200000100000001000806','hex'))
);
alter table public.zp_menu_cutouts enable row level security;
revoke all on public.zp_menu_cutouts from public,anon,authenticated;
grant select,insert,update,delete on public.zp_menu_cutouts to service_role;
alter table public.zp_site_design enable row level security;alter table public.zp_menu_photos enable row level security;
revoke all on public.zp_site_design,public.zp_menu_photos from public,anon,authenticated;
grant select,insert,update,delete on public.zp_site_design,public.zp_menu_photos to service_role;
create function public.zp_design_jpeg(p_image text) returns bytea language plpgsql immutable security invoker set search_path=pg_catalog,public as $f$
declare v bytea;
begin
 if p_image is null or length(p_image)>349528 or p_image!~'^[A-Za-z0-9+/]+={0,2}$' then raise exception 'INVALID_INPUT';end if;
 v:=decode(p_image,'base64');
 if octet_length(v) not between 16 and 262144 or substring(v from 1 for 3)<>decode('ffd8ff','hex') or substring(v from octet_length(v)-1 for 2)<>decode('ffd9','hex') then raise exception 'INVALID_INPUT';end if;return v;
end $f$;
create function public.zp_design_projection(p_org uuid,p_site uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $f$
 select jsonb_build_object('site_name',s.name,'revision',coalesce(d.revision,0),'primary_color',coalesce(d.primary_color,'#142744'),'accent_color',coalesce(d.accent_color,'#A43B08'),'style',coalesce(d.style,'classic'),'logo',replace(encode(d.logo,'base64'),chr(10),''),'cover',replace(encode(d.cover,'base64'),chr(10),'')) from public.zp_sites s left join public.zp_site_design d on d.site_id=s.id and d.org_id=s.org_id where s.id=p_site and s.org_id=p_org
$f$;
create function public.zp_site_design_read(p_access text,p_site uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;begin m:=public.zp_business_actor(p_access,p_site);return public.zp_design_projection(m.org_id,p_site);end $f$;
create function public.zp_site_design_write(p_access text,p_site uuid,p_revision int,p_op text,p_primary text,p_accent text,p_style text,p_image text,p_item uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;d public.zp_site_design;v bytea;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 perform 1 from public.zp_sites where id=p_site and org_id=m.org_id for update;
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 if p_op is null or p_op not in ('settings','logo','cover','remove_logo','remove_cover','photo','remove_photo','cutout','remove_cutout') or p_revision is null or p_revision<0 then raise exception 'INVALID_INPUT';end if;
 insert into public.zp_site_design(org_id,site_id,updated_by) values(m.org_id,p_site,m.id) on conflict(site_id) do nothing;
 select * into d from public.zp_site_design where site_id=p_site and org_id=m.org_id for update;
 if d.revision<>p_revision then raise exception 'STALE_DESIGN';end if;
 if p_op='settings' then
  if p_primary is null or p_primary!~'^#[0-9A-Fa-f]{6}$' or p_accent is null or p_accent!~'^#[0-9A-Fa-f]{6}$' or p_style is null or p_style not in ('classic','visual','express') then raise exception 'INVALID_INPUT';end if;
  update public.zp_site_design set primary_color=p_primary,accent_color=p_accent,style=p_style where site_id=p_site;
 elsif p_op in ('logo','cover','photo') then
  v:=public.zp_design_jpeg(p_image);
  if p_op='logo' then update public.zp_site_design set logo=v where site_id=p_site;
  elsif p_op='cover' then update public.zp_site_design set cover=v where site_id=p_site;
  else
   if not exists(select 1 from public.zp_menu_items where id=p_item and org_id=m.org_id and site_id=p_site) then raise exception 'DENIED';end if;
   insert into public.zp_menu_photos(org_id,site_id,item_id,photo,updated_by) values(m.org_id,p_site,p_item,v,m.id) on conflict(item_id) do update set photo=excluded.photo,updated_by=excluded.updated_by,updated_at=clock_timestamp();
  end if;
 elsif p_op in ('cutout','remove_cutout') then
  if not exists(select 1 from public.zp_menu_items where id=p_item and org_id=m.org_id and site_id=p_site) then raise exception 'DENIED';end if;
  if p_op='cutout' then
   if p_image is null or length(p_image)>465336 or p_image!~'^[A-Za-z0-9+/]+={0,2}$' then raise exception 'INVALID_INPUT';end if;
   v:=decode(p_image,'base64');
   if octet_length(v) not between 45 and 349000 or substring(v from 1 for 26)<>decode('89504e470d0a1a0a0000000d4948445200000100000001000806','hex') then raise exception 'INVALID_INPUT';end if;
   insert into public.zp_menu_cutouts(org_id,site_id,item_id,png,updated_by) values(m.org_id,p_site,p_item,v,m.id) on conflict(item_id) do update set png=excluded.png,updated_by=excluded.updated_by;
  else delete from public.zp_menu_cutouts where item_id=p_item and org_id=m.org_id and site_id=p_site;end if;
 elsif p_op='remove_logo' then update public.zp_site_design set logo=null where site_id=p_site;
 elsif p_op='remove_cover' then update public.zp_site_design set cover=null where site_id=p_site;
 else
  if not exists(select 1 from public.zp_menu_items where id=p_item and org_id=m.org_id and site_id=p_site) then raise exception 'DENIED';end if;
  delete from public.zp_menu_photos where item_id=p_item and org_id=m.org_id and site_id=p_site;
 end if;
 update public.zp_site_design set revision=revision+1,updated_by=m.id,updated_at=clock_timestamp() where site_id=p_site;
 return public.zp_design_projection(m.org_id,p_site);
end $f$;
-- Guest design has no write rights and contains only publication data. After closure it is not needed to read the original receipt.
create function public.zp_guest_design(p_guest_hash text) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;begin
 select x.* into g from public.zp_guest_sessions x join public.zp_table_sessions t on t.id=x.table_session_id and t.org_id=x.org_id and t.site_id=x.site_id join public.zp_sites s on s.id=x.site_id and s.org_id=x.org_id join public.zp_organizations o on o.id=x.org_id where x.token_hash=p_guest_hash and x.expires_at>now() and t.closed_at is null and s.active and o.active and public.zp_operational_plan(x.org_id) is not null;
 if g.id is null then raise exception 'DENIED';end if;
 return public.zp_design_projection(g.org_id,g.site_id)||jsonb_build_object('photo_ids',coalesce((select jsonb_agg(p.item_id order by p.item_id) from public.zp_menu_photos p join public.zp_menu_items i on i.id=p.item_id and i.site_id=p.site_id and i.org_id=p.org_id where p.org_id=g.org_id and p.site_id=g.site_id and i.active),'[]'::jsonb),'cutout_ids',coalesce((select jsonb_agg(p.item_id order by p.item_id) from public.zp_menu_cutouts p join public.zp_menu_items i on i.id=p.item_id and i.site_id=p.site_id and i.org_id=p.org_id where p.org_id=g.org_id and p.site_id=g.site_id and i.active),'[]'::jsonb));
end $f$;
create function public.zp_guest_menu_photo(p_guest_hash text,p_item uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;v bytea;cut bytea;begin
 select x.* into g from public.zp_guest_sessions x join public.zp_table_sessions t on t.id=x.table_session_id and t.org_id=x.org_id and t.site_id=x.site_id join public.zp_sites s on s.id=x.site_id and s.org_id=x.org_id join public.zp_organizations o on o.id=x.org_id where x.token_hash=p_guest_hash and x.expires_at>now() and t.closed_at is null and s.active and o.active and public.zp_operational_plan(x.org_id) is not null;
 if g.id is null then raise exception 'DENIED';end if;
 select p.photo into v from public.zp_menu_photos p join public.zp_menu_items i on i.id=p.item_id and i.org_id=p.org_id and i.site_id=p.site_id where p.item_id=p_item and p.org_id=g.org_id and p.site_id=g.site_id and i.active;
 select p.png into cut from public.zp_menu_cutouts p join public.zp_menu_items i on i.id=p.item_id and i.org_id=p.org_id and i.site_id=p.site_id where p.item_id=p_item and p.org_id=g.org_id and p.site_id=g.site_id and i.active;
 return jsonb_build_object('photo',replace(encode(v,'base64'),chr(10),''),'cutout',replace(encode(cut,'base64'),chr(10),''));
end $f$;
-- Shared read-only canonical receipt projection: existing financial calculations retained verbatim.
create function public.zp_receipt_document(p_order uuid,p_org uuid,p_site uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare o public.zp_orders;r public.zp_cash_receipts;s public.zp_credit_sales;site_name text;
 paid bigint;refund bigint:=0;credit_note bigint:=0;methods jsonb;settled_at timestamptz;
begin
 select * into o from public.zp_orders where id=p_order and org_id=p_org and site_id=p_site;
 if o.id is null then raise exception 'DENIED';end if;
 select * into r from public.zp_cash_receipts where order_id=o.id and org_id=o.org_id and site_id=o.site_id;
 if o.status='cancelled' or r.id is null or public.zp_credit_status(o.id)<>'paid' then return jsonb_build_object('available',false);end if;
 select name into site_name from public.zp_sites where id=o.site_id and org_id=o.org_id;
 if r.method='credit' then
   select * into s from public.zp_credit_sales where receipt_id=r.id and org_id=o.org_id and site_id=o.site_id;
   select coalesce(sum(amount_xaf),0),max(created_at) into paid,settled_at from public.zp_credit_payments where sale_id=s.id and org_id=o.org_id and site_id=o.site_id;
   if paid<=0 or paid is distinct from s.paid_xaf then return jsonb_build_object('available',false);end if;
   refund:=s.refunded_xaf;credit_note:=s.credit_note_xaf;
   select coalesce(jsonb_agg(to_jsonb(m) order by m.method),'[]') into methods from (select method,sum(amount_xaf) amount_xaf from public.zp_credit_payments where sale_id=s.id and org_id=o.org_id and site_id=o.site_id group by method)m;
 else
   paid:=r.amount_xaf;settled_at:=r.created_at;
   select coalesce(sum(amount_xaf),0) into refund from public.zp_cash_outflows where kind='refund' and source_id=r.id and org_id=o.org_id and site_id=o.site_id;
   if r.method='mixed' then
      select coalesce(jsonb_agg(to_jsonb(m) order by m.method),'[]') into methods from (select method,sum(amount_xaf) amount_xaf from public.zp_cash_tenders where receipt_id=r.id and org_id=o.org_id and site_id=o.site_id group by method)m;
   else methods:=jsonb_build_array(jsonb_build_object('method',r.method,'amount_xaf',paid));end if;
 end if;
 return jsonb_build_object('available',true,'receipt_id',r.id,'order_number',o.service_number,'site_name',site_name,'settled_at',settled_at,
 'total_xaf',o.total_xaf,'paid_xaf',paid,'refunded_xaf',refund,'credit_note_xaf',credit_note,'methods',methods,'lines',
 coalesce((select jsonb_agg(jsonb_build_object('name',l->>'name','qty',l->'qty','price_xaf',l->'price_xaf') order by ord) from jsonb_array_elements(o.commercial_lines) with ordinality a(l,ord)),'[]'::jsonb));
end $f$;
create or replace function public.zp_guest_receipt(p_guest_hash text,p_order uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare o public.zp_orders;v jsonb;
begin
 select x.* into o from public.zp_orders x join public.zp_guest_sessions g on g.id=x.guest_id and g.org_id=x.org_id and g.site_id=x.site_id
 join public.zp_sites si on si.id=x.site_id and si.org_id=x.org_id
 join public.zp_organizations org on org.id=x.org_id
 where x.id=p_order and g.token_hash=p_guest_hash and g.expires_at>now() and si.active and org.active and public.zp_operational_plan(x.org_id) is not null;
 if o.id is null then raise exception 'DENIED';end if;
 v:=public.zp_receipt_document(o.id,o.org_id,o.site_id);
 return case when v->>'available'='true' then v||jsonb_build_object('design',public.zp_design_projection(o.org_id,o.site_id)) else v end;
end $f$;
create function public.zp_staff_receipt_document(p_access text,p_site uuid,p_order uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;v jsonb;begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'cash') then raise exception 'DENIED';end if;
 v:=public.zp_receipt_document(p_order,m.org_id,p_site);
 return case when v->>'available'='true' then v||jsonb_build_object('design',public.zp_design_projection(m.org_id,p_site)) else v end;
end $f$;
revoke all on function public.zp_design_jpeg(text),public.zp_design_projection(uuid,uuid),public.zp_site_design_read(text,uuid),public.zp_site_design_write(text,uuid,int,text,text,text,text,text,uuid),public.zp_guest_design(text),public.zp_guest_menu_photo(text,uuid),public.zp_receipt_document(uuid,uuid,uuid),public.zp_staff_receipt_document(text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.zp_design_jpeg(text),public.zp_design_projection(uuid,uuid),public.zp_site_design_read(text,uuid),public.zp_site_design_write(text,uuid,int,text,text,text,text,text,uuid),public.zp_guest_design(text),public.zp_guest_menu_photo(text,uuid),public.zp_receipt_document(uuid,uuid,uuid),public.zp_staff_receipt_document(text,uuid,uuid) to service_role;
commit;
