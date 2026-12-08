-- Candidate only; depends on connect_pairs_v1 and menu_design_v1.
begin;
alter table grillad_private.connect_table_pairs drop constraint connect_table_pairs_zipple_hash_key;
create index grillad_connect_pairs_table_idx on grillad_private.connect_table_pairs(zipple_hash) where enabled;
create or replace function grillad_private.connect_pair_set(p_link uuid,p_zipple_hash text,p_operator uuid,p_proof text,p_enabled boolean) returns boolean language plpgsql security definer set search_path=pg_catalog as $fn$
declare l grillad_private.connect_links%rowtype;
begin
 if p_enabled is null or p_zipple_hash is null or p_zipple_hash!~'^[0-9a-f]{64}$' or p_proof is null or p_proof!~'^[0-9a-f]{64}$' or not exists(select 1 from auth.users where id=p_operator) then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_zipple_hash,0));
 if not p_enabled then update grillad_private.connect_table_pairs set enabled=false where link=p_link and zipple_hash=p_zipple_hash;return found;end if;
 select * into l from grillad_private.connect_links where id=p_link;
 if not found or not grillad_private.connect_active(p_link) then raise exception 'GRILLAD_PARTNER_UNAVAILABLE' using errcode='42501';end if;
 if exists(select 1 from grillad_private.connect_table_pairs p join grillad_private.connect_links x on x.id=p.link where p.zipple_hash=p_zipple_hash and (x.zipple_org<>l.zipple_org or x.zipple_site<>l.zipple_site)) then raise exception 'GRILLAD_PAIR_SCOPE' using errcode='42501';end if;
 insert into grillad_private.connect_table_pairs(link,zipple_hash,operator,proof_hash) values(p_link,p_zipple_hash,p_operator,p_proof) on conflict(link,zipple_hash) do nothing;
 if not exists(select 1 from grillad_private.connect_table_pairs where link=p_link and zipple_hash=p_zipple_hash and operator=p_operator and proof_hash=p_proof and enabled) then raise exception 'GRILLAD_PAIR_CONFLICT' using errcode='22023';end if;
 return true;
end $fn$;
create function grillad_private.market_link(p_table text,p_link uuid) returns grillad_private.connect_links
language plpgsql stable security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;
begin
 if p_table is null or p_table!~'^[0-9a-f]{64}$' then raise exception 'GRILLAD_PAIR_INPUT' using errcode='22023';end if;
 select x.* into l from grillad_private.connect_table_pairs p join grillad_private.connect_links x on x.id=p.link where p.zipple_hash=p_table and p.link=p_link and p.enabled;
 if not found or not grillad_private.connect_active(l.id) then raise exception 'GRILLAD_PAIR_DENIED' using errcode='42501';end if;
 return l;
end $$;
create function grillad_private.market_list(p_table text) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('partners',coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',s.name) order by s.name,l.id),'[]'::jsonb))
 from grillad_private.connect_table_pairs p join grillad_private.connect_links l on l.id=p.link join famille_core.locations s on s.id=l.site and s.organization_id=l.org
 where p.zipple_hash=p_table and p.enabled and grillad_private.connect_active(l.id)
$$;
create function grillad_private.market_request(p_table text,p_link uuid,p_action text,p_order uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare l grillad_private.connect_links%rowtype;
begin
 -- Serialize revocation/provisioning with dispatch for this table. Existing stock locks remain authoritative.
 perform pg_advisory_xact_lock(hashtextextended('grillad-pair:'||p_table,0));
 l:=grillad_private.market_link(p_table,p_link);
 case p_action
 when 'catalog' then return grillad_private.connect_public_catalog(l.token_hash);
 when 'design' then return grillad_private.menu_design_public(l.token_hash);
 when 'submit' then return grillad_private.connect_submit(l.token_hash,p_order,p_lines);
 when 'status' then return grillad_private.connect_public_status(l.token_hash,p_order);
 else raise exception 'MARKET_ACTION' using errcode='22023';
 end case;
end $$;
create function public.grillad_market_list(p_table text) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select grillad_private.market_list(p_table)$$;
create function public.grillad_market_request(p_table text,p_link uuid,p_action text,p_order uuid,p_lines jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $$select grillad_private.market_request(p_table,p_link,p_action,p_order,p_lines)$$;
revoke all on function grillad_private.market_link(text,uuid),grillad_private.market_list(text),grillad_private.market_request(text,uuid,text,uuid,jsonb),public.grillad_market_list(text),public.grillad_market_request(text,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function grillad_private.market_list(text),grillad_private.market_request(text,uuid,text,uuid,jsonb),public.grillad_market_list(text),public.grillad_market_request(text,uuid,text,uuid,jsonb) to service_role;
commit;
