# LOYABLE — Éligibilité FREE en lecture seule

Source 97d431c3 N2/N4 ; cinq fonctions stables, droits strictement réservés au service. Vérification inventaire réel (logement, locataires distincts pending/active, site), historique payé et suspension. Aucun enrôlement ni trigger, aucun changement des opérations métier, aucune activation par l'API. Le registre doit être vide avant migration. Retour arrière uniquement après vérification des dépendances, via migration distincte.

## SQL de migration

```sql
set local lock_timeout='3s';
set local statement_timeout='20s';
do $guard$
begin
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_free_enrolled','ly_bill_free_inventory_ok','ly_bill_free_active','ly_bill_free_available','ly_bill_core_active')) then raise exception 'LOYABLE eligibility precondition changed';end if;
 if (select count(*) from public.ly_bill_free_enrollment)<>0 then raise exception 'LOYABLE enrollment registry already used';end if;
end $guard$;
create function public.ly_bill_free_enrolled(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select exists(select 1 from public.ly_bill_free_enrollment e join public.ly_bill_subscription s on s.org_id=e.org_id where e.org_id=p_org and s.valid_until is null and s.paid_rooms=0 and not exists(select 1 from public.ly_bill_period p where p.org_id=e.org_id) and not exists(select 1 from public.ly_bill_payment p join public.ly_bill_intent i on i.id=p.intent_id where i.org_id=e.org_id))
$free$;

create function public.ly_bill_free_inventory_ok(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select (select count(*) from public.ly_property_unit where org_id=p_org)<=1
 and (select count(distinct tenant_id) from public.ly_auth_tenant_memberships where landlord_org_id=p_org and state in ('pending','active'))<=2
 and (select count(*) from public.ly_auth_sites where org_id=p_org and active)<=1
$free$;

create function public.ly_bill_free_active(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select public.ly_bill_free_enrolled(p_org) and public.ly_bill_free_inventory_ok(p_org)
 and exists(select 1 from public.ly_bill_subscription s join public.ly_auth_orgs o on o.id=s.org_id and o.active where s.org_id=p_org and not s.administratively_suspended and s.room_count=(select count(*) from public.ly_property_unit where org_id=p_org))
$free$;

create function public.ly_bill_free_available(p_actor uuid,p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select public.ly_bill_owner(p_actor,p_org) and public.ly_bill_free_inventory_ok(p_org)
 and not exists(select 1 from public.ly_bill_subscription s where s.org_id=p_org and (s.valid_until is not null or s.paid_rooms<>0 or s.administratively_suspended or s.room_count<>(select count(*) from public.ly_property_unit where org_id=p_org)))
 and not exists(select 1 from public.ly_bill_period where org_id=p_org)
 and not exists(select 1 from public.ly_bill_payment p join public.ly_bill_intent i on i.id=p.intent_id where i.org_id=p_org)
$free$;

create function public.ly_bill_core_active(p_org uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $free$
select public.ly_bill_active(p_org) or public.ly_bill_free_active(p_org)
$free$;
revoke all on function public.ly_bill_free_enrolled(uuid),public.ly_bill_free_inventory_ok(uuid),public.ly_bill_free_active(uuid),public.ly_bill_free_available(uuid,uuid),public.ly_bill_core_active(uuid) from public,anon,authenticated;
grant execute on function public.ly_bill_free_enrolled(uuid),public.ly_bill_free_inventory_ok(uuid),public.ly_bill_free_active(uuid),public.ly_bill_free_available(uuid,uuid),public.ly_bill_core_active(uuid) to service_role;
do $verify$
begin
 if public.ly_bill_free_enrolled(null::uuid) is distinct from false or public.ly_bill_free_active(null::uuid) is distinct from false or public.ly_bill_core_active(null::uuid) is distinct from false or public.ly_bill_free_available(null::uuid,null::uuid) is distinct from false then raise exception 'LOYABLE unauthenticated eligibility regression';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('ly_bill_free_enrolled','ly_bill_free_inventory_ok','ly_bill_free_active','ly_bill_free_available','ly_bill_core_active') and not p.prosecdef and p.provolatile='s' and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE') and has_function_privilege('service_role',p.oid,'EXECUTE'))<>5 then raise exception 'LOYABLE eligibility ACL';end if;
end $verify$;

```
