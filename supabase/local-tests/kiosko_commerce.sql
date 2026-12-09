\set ON_ERROR_STOP on
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare o uuid:='92000000-0000-0000-0000-000000000001';a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';p uuid:='99000000-0000-0000-0000-000000000030';f uuid:='99000000-0000-0000-0000-000000000031';e uuid:='99000000-0000-0000-0000-000000000032';v uuid:='99000000-0000-0000-0000-000000000033';r jsonb;initial_treasury jsonb;
begin
 initial_treasury:=kiosko_private.read_treasury(o,a,s);
 perform kiosko_private.create_product(o,a,s,p,'cable-001','Câble fictif',2000);
 perform kiosko_private.create_supplier(o,a,s,f,'Fournisseur fictif');
 r:=kiosko_private.post_stock(o,a,s,e,p,'receive',f,10,1200,0);
 if (r->>'stock_after')::bigint<>10 or (r->>'total')::bigint<>12000 then raise exception 'receipt invariant';end if;
 if r is distinct from kiosko_private.post_stock(o,a,s,e,p,'receive',f,10,1200,0) then raise exception 'receipt replay';end if;
 begin perform kiosko_private.post_stock(o,a,s,v,p,'sale',null,1,100,1);raise exception 'price tampering accepted';exception when invalid_parameter_value then null;end;
 begin perform kiosko_private.post_stock(o,a,s,v,p,'sale',null,11,2000,1);raise exception 'overselling accepted';exception when invalid_parameter_value then null;end;
 r:=kiosko_private.post_stock(o,a,s,v,p,'sale',null,3,2000,1);
 if (r->>'stock_after')::bigint<>7 or (r->>'total')::bigint<>6000 then raise exception 'sale invariant';end if;
 if r is distinct from kiosko_private.post_stock(o,a,s,v,p,'sale',null,3,2000,1) then raise exception 'sale replay';end if;
 r:=kiosko_private.commercial_summary(o,a,s);
 if r->>'declared_sales_xaf'<>'6000' or r->>'declared_receipts_xaf'<>'12000' then raise exception 'summary invariant';end if;
 if initial_treasury is distinct from kiosko_private.read_treasury(o,a,s) then raise exception 'commerce polluted mobile money';end if;
 begin perform stock from kiosko_private.products;raise exception 'direct access accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
rollback;
