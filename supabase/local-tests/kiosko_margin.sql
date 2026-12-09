\set ON_ERROR_STOP on
begin;
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare o uuid:='92000000-0000-0000-0000-000000000001';a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';p uuid:='99000000-0000-0000-0000-000000000060';f uuid:='99000000-0000-0000-0000-000000000061';d date:=(now() at time zone 'Africa/Douala')::date;r jsonb;
begin
 perform kiosko_private.create_product(o,a,s,p,'margin-test','Produit fictif',2000);
 perform kiosko_private.create_supplier(o,a,s,f,'Fournisseur fictif');
 perform kiosko_private.post_stock(o,a,s,'99000000-0000-0000-0000-000000000062',p,'receive',f,2,1000,0);
 perform kiosko_private.post_stock(o,a,s,'99000000-0000-0000-0000-000000000063',p,'receive',f,3,1500,1);
 perform kiosko_private.post_stock(o,a,s,'99000000-0000-0000-0000-000000000064',p,'sale',null,3,2000,2);
 r:=kiosko_private.commercial_margin(o,a,s,d,d);
 if r->>'declared_sales_xaf'<>'6000' or r->>'declared_cogs_xaf'<>'3500' or r->>'declared_gross_margin_xaf'<>'2500' or r->>'profit_xaf' is not null then raise exception 'FIFO invariant: %',r;end if;
 perform kiosko_private.post_stock(o,a,s,'99000000-0000-0000-0000-000000000065',p,'receive',f,1,0,3);
 perform kiosko_private.post_stock(o,a,s,'99000000-0000-0000-0000-000000000066',p,'sale',null,3,2000,4);
 r:=kiosko_private.commercial_margin(o,a,s,d,d);
 if r->>'unknown_cost_lines'<>'1' or r->>'declared_cogs_xaf' is not null or r->>'declared_gross_margin_xaf' is not null then raise exception 'unknown cost cannot produce margin: %',r;end if;
 begin perform kiosko_private.commercial_margin(o,a,s,d,d+1);raise exception 'future period accepted';exception when invalid_parameter_value then null;end;
end;
$test$;
reset role;
rollback;
