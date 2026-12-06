# ZIPPLE — B2-006 : fiche de publication ciblée (NON EXÉCUTÉE)

Candidat `3faaa66b40c57807930149d64c82872e6fe18d1f`, source `bulk2-choices-pricing.sql` blob `5f6b36768b1f76ca291577cf931fffb34455b0f7`. Reprise stricte de la fonction déjà qualifiée ; aucun replay des autres scripts métier. Preuves : [SQL 53/53](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47713679506), [B2-006 PASS](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47713679437/job/146285355414). La publication reste conditionnée au rapport de qualification et au contrôle de l'état distant. Ce document n'est ni une migration appliquée ni une preuve de production.

## Préflight lecture seule

```sql
select p.oid::regprocedure as signature, md5(p.prosrc) as body_md5,
 p.provolatile, p.prosecdef, p.proconfig, p.proacl,
 has_function_privilege('anon',p.oid,'execute') as anon_exec,
 has_function_privilege('authenticated',p.oid,'execute') as auth_exec,
 has_function_privilege('service_role',p.oid,'execute') as service_exec
from pg_proc p where p.oid=to_regprocedure('public.zp_guest_menu(text)');
````
Attendu avant modification : une ligne, empreinte `7b2a85b4379ae79d7c7e07c609d44527`, stable (s), invoker (false), search_path pg_catalog/public, anon/authenticated false, service_role true. Archiver définition exacte via pg_get_functiondef et ACL. Si divergence, arrêter et réauditer. Vérifier aussi l'absence de PUBLIC execute et les privilèges effectifs ; ne pas élargir les ACL.

## DDL candidat à intégrer dans une migration ciblée

Le SQL ci-dessous est extrait sans changement du blob qualifié. Exécuter garde et DDL dans une même transaction, via mécanisme de migration approuvé, avec verrou de déploiement exclusif au niveau opérationnel. La garde empêche de rejouer la modification sur une définition inattendue. Aucun DML, aucune table ni fonction d'une autre solution.

```sql
DO $guard$
BEGIN
 IF NOT EXISTS (select 1 from pg_proc p where p.oid=to_regprocedure('public.zp_guest_menu(text)') and md5(p.prosrc)='7b2a85b4379ae79d7c7e07c609d44527' and p.provolatile='s' and not p.prosecdef and not has_function_privilege('anon',p.oid,'execute') and not has_function_privilege('authenticated',p.oid,'execute') and has_function_privilege('service_role',p.oid,'execute')) THEN
  RAISE EXCEPTION 'ZIPPLE B2-006 precondition mismatch';
 END IF;
END $guard$;
create or replace function public.zp_guest_menu(p_guest_hash text) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 select jsonb_build_object('site_id',g.site_id,'table_session_id',g.table_session_id,'site_name',s.name,'space',(select space from public.zp_site_modes where site_id=g.site_id and org_id=g.org_id),'table_label',(select label from public.zp_tables where id=t.table_id),'channel',(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id),'menu',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'price_xaf',public.zp_current_price(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id)),'groups',public.zp_formula_groups_view(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id)),'available',public.zp_sellable_channel_qty(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id))>0,'low',public.zp_sellable_channel_qty(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id))>0 and public.zp_sellable_channel_qty(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id))<=i.low_threshold,'category',i.category,'subcategory',i.subcategory,'description',i.description,'variant',i.variant,'sale_unit',i.sale_unit,'kind',i.kind,'components',coalesce((select jsonb_agg(jsonb_build_object('name',c.name,'qty',f.qty,'variant',c.variant)) from public.zp_formula_components f join public.zp_menu_items c on c.id=f.component_id where f.formula_id=i.id),'[]'::jsonb),'prep_minutes',i.prep_minutes,'post',i.post) order by i.name) from public.zp_menu_items i where i.site_id=g.site_id and i.org_id=g.org_id and i.active),'[]'::jsonb))
 from public.zp_guest_sessions g join public.zp_table_sessions t on t.id=g.table_session_id join public.zp_sites s on s.id=g.site_id join public.zp_organizations o on o.id=g.org_id where g.token_hash=p_guest_hash and g.expires_at>now() and t.closed_at is null and s.active and o.active and public.zp_operational_plan(g.org_id) is not null
$$;
```

## Vérification et retour arrière

Rejouer le préflight ; vérifier invariance des ACL exactes, owner, signature, volatility, search_path ; comparer le corps à la source qualifiée, en ignorant uniquement les espaces. Recette hébergée : réutiliser le scénario B2-006 sur une organisation synthétique autorisée isolée, article initialement visible, désactivation, disparition, panier obsolète refusé, stock inchangé, zéro ligne créée ; nettoyer les seules fixtures créées. Ne pas utiliser de données clients existantes. Si la vérification échoue avant commit, rollback transactionnel. Après commit, retour arrière uniquement par migration compensatoire contrôlée : revalider que la définition courante est exactement le candidat et que les ACL n'ont pas changé, puis restaurer la définition archivée avant migration. Le corps de secours ci-dessous est le candidat privé de l'unique prédicat et correspond à la comparaison précédente normalisée ; la définition réellement archivée prévaut.

```sql
create or replace function public.zp_guest_menu(p_guest_hash text) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 select jsonb_build_object('site_id',g.site_id,'table_session_id',g.table_session_id,'site_name',s.name,'space',(select space from public.zp_site_modes where site_id=g.site_id and org_id=g.org_id),'table_label',(select label from public.zp_tables where id=t.table_id),'channel',(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id),'menu',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'price_xaf',public.zp_current_price(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id)),'groups',public.zp_formula_groups_view(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id)),'available',public.zp_sellable_channel_qty(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id))>0,'low',public.zp_sellable_channel_qty(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id))>0 and public.zp_sellable_channel_qty(i.id,(select case when kind='pickup' then 'counter' else 'table' end from public.zp_tables where id=t.table_id))<=i.low_threshold,'category',i.category,'subcategory',i.subcategory,'description',i.description,'variant',i.variant,'sale_unit',i.sale_unit,'kind',i.kind,'components',coalesce((select jsonb_agg(jsonb_build_object('name',c.name,'qty',f.qty,'variant',c.variant)) from public.zp_formula_components f join public.zp_menu_items c on c.id=f.component_id where f.formula_id=i.id),'[]'::jsonb),'prep_minutes',i.prep_minutes,'post',i.post) order by i.name) from public.zp_menu_items i where i.site_id=g.site_id and i.org_id=g.org_id),'[]'::jsonb))
 from public.zp_guest_sessions g join public.zp_table_sessions t on t.id=g.table_session_id join public.zp_sites s on s.id=g.site_id join public.zp_organizations o on o.id=g.org_id where g.token_hash=p_guest_hash and g.expires_at>now() and t.closed_at is null and s.active and o.active and public.zp_operational_plan(g.org_id) is not null
$$;
```

La séparation des modes Web est une publication distincte ; vérifier le SHA Cloudflare et la recette live après publication. Aucun feu vert fonctionnel global déduit de ce correctif.
