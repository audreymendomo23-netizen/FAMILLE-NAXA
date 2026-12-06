-- Reference only: use the existing authoritative event ledger, not a second ledger.
begin;
create role n360_projection nologin;
grant n360_reader to n360_projection;
grant select on naxa360_ref.source_event to n360_projection;
create policy projection_source_read on naxa360_ref.source_event for select to n360_projection using(naxa360_ref.can_access(tenant_id,'read'));
create table naxa360_ref.sale_attribution(
 tenant_id text not null, source_system text not null, source_event_id text not null,
 event_type text generated always as ('sale.confirmed'::text) stored,
 commercial_id text not null check(btrim(commercial_id)<>''),
 attributed_at timestamptz not null default clock_timestamp(),
 primary key(tenant_id,source_system,source_event_id),
 foreign key(tenant_id,source_system,source_event_id,event_type)
 references naxa360_ref.source_event(tenant_id,source_system,source_event_id,event_type)
);
alter table naxa360_ref.sale_attribution enable row level security;
create policy attribution_projection_read on naxa360_ref.sale_attribution for select to n360_projection using(naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.sale_attribution to n360_projection;
-- Explicit completeness attestation. A missing row never means zero sales.
create table naxa360_ref.projection_coverage(
 tenant_id text not null, product_id text not null, currency text not null check(currency ~ '^[A-Z]{3}$'),
 period_start timestamptz not null, period_end timestamptz not null,
 as_of timestamptz not null, known_at timestamptz not null,
 coverage_id text not null check(btrim(coverage_id)<>''),
 primary key(tenant_id,product_id,currency,period_start,period_end,as_of,known_at),
 unique(tenant_id,coverage_id),
 check(period_start<period_end and period_end<=as_of and as_of<=known_at
 and isfinite(period_start) and isfinite(period_end) and isfinite(as_of) and isfinite(known_at))
);
alter table naxa360_ref.projection_coverage enable row level security;
create policy coverage_projection_read on naxa360_ref.projection_coverage for select to n360_projection using(naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.projection_coverage to n360_projection;
create function naxa360_ref.project_sales(t text,p text,s text,c text,lo timestamptz,hi timestamptz,cut timestamptz,knowledge timestamptz)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $$
declare coverage text; result jsonb;
begin
 if not naxa360_ref.can_access(t,'read') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if lo is null or hi is null or cut is null or knowledge is null or not (isfinite(lo) and isfinite(hi) and isfinite(cut) and isfinite(knowledge) and lo<hi and hi<=cut and cut<=knowledge) or c is null or c !~ '^[A-Z]{3}$' or p is null or btrim(p)='' or s is null or btrim(s)='' then raise exception 'INVALID_PROJECTION' using errcode='22023'; end if;
 select coverage_id into coverage from naxa360_ref.projection_coverage
 where tenant_id=t and product_id=p and currency=c and period_start=lo and period_end=hi and as_of=cut and known_at=knowledge;
 if not found then return jsonb_build_object('status','DATA_UNAVAILABLE'); end if;
 -- Fail closed if any eligible sale in this product/currency cohort lacks attribution.
 if exists(select 1 from naxa360_ref.source_event e
 left join naxa360_ref.sale_attribution a using(tenant_id,source_system,source_event_id)
 where e.tenant_id=t and e.product_id=p and e.currency=c and e.event_type='sale.confirmed'
 and e.occurred_at>=lo and e.occurred_at<hi and e.received_at<=knowledge
 and (a.commercial_id is null or a.attributed_at>knowledge))
 then return jsonb_build_object('status','DATA_UNAVAILABLE'); end if;
 with cohort as (
 select e.source_system,e.source_event_id,e.amount_minor,r.source_event_id reversal_id
 from naxa360_ref.source_event e join naxa360_ref.sale_attribution a using(tenant_id,source_system,source_event_id)
 left join naxa360_ref.source_event r on r.tenant_id=e.tenant_id and r.source_system=e.source_system and r.original_event_id=e.source_event_id and r.event_type='sale.reversed' and r.occurred_at<=cut and r.received_at<=knowledge
 where e.tenant_id=t and e.product_id=p and e.currency=c and e.event_type='sale.confirmed'
 and e.occurred_at>=lo and e.occurred_at<hi and e.received_at<=knowledge and a.commercial_id=s and a.attributed_at<=knowledge
 ), refs as (
 select jsonb_build_array(source_system,source_event_id,'sale.confirmed') ref from cohort
 union all select jsonb_build_array(source_system,reversal_id,'sale.reversed') from cohort where reversal_id is not null
 )
 select jsonb_build_object('status','OK','tenantId',t,'commercialId',s,'productId',p,'currency',c,
 'confirmedCount',count(*)::text,'reversedCount',count(reversal_id)::text,
 'netCount',count(*) filter(where reversal_id is null)::text,
 'netMinor',coalesce(sum(amount_minor) filter(where reversal_id is null),0)::text,
 'coverageId',coverage,'eventRefs',coalesce((select jsonb_agg(ref order by ref) from refs),'[]'::jsonb))
 into result from cohort;
 return result;
end $$;
revoke execute on function naxa360_ref.project_sales(text,text,text,text,timestamptz,timestamptz,timestamptz,timestamptz) from public;
grant execute on function naxa360_ref.project_sales(text,text,text,text,timestamptz,timestamptz,timestamptz,timestamptz) to n360_projection;
revoke all on naxa360_ref.sale_attribution,naxa360_ref.projection_coverage from public;
commit;
