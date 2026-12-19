-- DSF evidence only. No change to ledger permissions or external transmission.
begin;
create table public.zp_dsf_writers (
 site_id uuid not null, member_id uuid not null, role text not null default 'accountant' check(role='accountant'),
 primary key(site_id,member_id),
 foreign key(site_id,member_id,role) references public.zp_specialist_grants(site_id,member_id,role) on delete cascade
);
create table public.zp_dsf_receipts (
 org_id uuid not null,site_id uuid not null,exercise integer not null check(exercise between 1000 and 9999),
 regime text not null check(regime in ('Normal','SMT')),revision integer not null check(revision>0),
 workbook text not null check(workbook ~ '^[a-f0-9]{64}$'),pdf text not null check(pdf ~ '^[a-f0-9]{64}$'),
 entered_by uuid not null, entered_at timestamptz not null default clock_timestamp(),
 primary key(site_id,exercise,regime,revision),
 foreign key(site_id,org_id) references public.zp_site_modes(site_id,org_id),
 foreign key(entered_by,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_dsf_receipts enable row level security;
alter table public.zp_dsf_writers enable row level security;
revoke all on public.zp_dsf_receipts,public.zp_dsf_writers from public,anon,authenticated,service_role;
grant select,insert on public.zp_dsf_receipts to service_role;
grant select,insert,delete on public.zp_dsf_writers to service_role;
create function public.zp_dsf_access(p_access text,p_site uuid,p_member uuid,p_enabled boolean) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;
begin
 m:=public.zp_actor(p_access,p_site);
 if m.role_code is distinct from 'promoteur' or not exists(
  select 1 from public.zp_specialist_grants where org_id=m.org_id and site_id=p_site and member_id=p_member and role='accountant'
 ) then raise exception 'DENIED';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_site::text||p_member::text,1));
 if p_enabled then insert into public.zp_dsf_writers(site_id,member_id) values(p_site,p_member) on conflict do nothing;
 elsif p_enabled is false then delete from public.zp_dsf_writers where site_id=p_site and member_id=p_member;end if;
 return jsonb_build_object('enabled',exists(select from public.zp_dsf_writers where site_id=p_site and member_id=p_member));
end;$f$;
create function public.zp_dsf_receipt(p_access text,p_site uuid,p_year integer,p_regime text,p_expected integer,p_workbook text,p_pdf text) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members; prior public.zp_dsf_receipts; writable boolean:=false;
begin
 m:=public.zp_actor(p_access,p_site);
 if m.role_code is distinct from 'promoteur' then
  m:=public.zp_specialist_actor(p_access,p_site,'accountant');
  perform pg_advisory_xact_lock(hashtextextended(p_site::text||m.id::text,1));
  perform 1 from public.zp_dsf_writers where site_id=p_site and member_id=m.id;
  writable:=found;
 end if;
 if p_year is null or p_year not between 1000 and 9999 or p_regime is null or p_regime not in ('Normal','SMT') then raise exception 'DENIED';end if;
 if p_expected is not null or p_workbook is not null or p_pdf is not null then
  if not writable or p_expected is null or p_workbook is null or p_pdf is null or p_pdf=p_workbook then raise exception 'DENIED';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_site::text||p_year::text||p_regime,0));
 end if;
 select * into prior from public.zp_dsf_receipts where site_id=p_site and org_id=m.org_id and exercise=p_year and regime=p_regime order by revision desc limit 1;
 if p_expected is not null and (prior.pdf is distinct from p_pdf or prior.workbook is distinct from p_workbook) then
  if p_expected<>coalesce(prior.revision,0) then raise exception 'DSF_REVISION_CONFLICT';end if;
  insert into public.zp_dsf_receipts(org_id,site_id,exercise,regime,revision,workbook,pdf,entered_by)
   values(m.org_id,p_site,p_year,p_regime,p_expected+1,p_workbook,p_pdf,m.id) returning * into prior;
 end if;
 return jsonb_build_object('writable',writable,'revision',coalesce(prior.revision,0),'workbook',prior.workbook,'pdf',prior.pdf,'entered_at',prior.entered_at);
end;$f$;
revoke all on function public.zp_dsf_access(text,uuid,uuid,boolean),public.zp_dsf_receipt(text,uuid,integer,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.zp_dsf_access(text,uuid,uuid,boolean),public.zp_dsf_receipt(text,uuid,integer,text,integer,text,text) to service_role;
commit;
