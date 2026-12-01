# Infrastructure — BULK 0
Date : 01/12/2026. Préparation uniquement. Les propositions ne valent ni autorisation ni qualification.

| Service | Constat / limite | Action préparatoire |
|---|---|---|
| GitHub | 8 heads unchanged; repo public, main, read/push metadata true; protection 403 | verify Work runtime and permissions separately |
| Supabase | FAMILLE-NAXA historical; LOYABLE 0/4 RPC historical only | read-only schema, isolate test DB, no hosted mutation |
| Firebase/FCM | external proof separate | inventory project/app bindings, no push |
| Gemini | no verified real call or free-tier proof | inspect names/flags; no API call |
| Drive / Google Auth | OAuth physical/live not proven | map per-app clients, scopes and package IDs |
| Cloudflare | ZIPPLE Pages build workflow path filters do not include docs | verify external auto-build settings read-only; no release |
| Android / Chromium | existing workflows, port collision and Maven failures historical | isolate ports/cache, inventory test fixtures |
| Admin / support / WhatsApp | central rights and prepared messages | contract audit, no live message |

No live external service checked in this pass other than GitHub.

## 01/12 — Contrôle hébergé réel, métadonnées seulement
Source : connecteur Supabase, projet FAMILLE-NAXA sélectionné par son nom exact; projet déclaré ACTIVE_HEALTHY, PostgreSQL 17. Aucune donnée métier ni secret lu. SELECT sur pg_class, pg_namespace et pg_proc; list_edge_functions, list_migrations. 48 migrations enregistrées et 12 Edge Functions ACTIVE au relevé. Une fonction ACTIVE ne prouve pas son code exact ni son fonctionnement. public 182 tables/182 RLS activées et 4 vues; famille_core 22/22, famille_private 6/6, grillad_private 59/59, ns_private 1/1. Ne pas déduire efficacité des politiques, grants, security_invoker ou intégration. LOYABLE : 0/4 routines ly_n6_account, ly_n6_ai_context, ly_n6_ai_reserve, ly_n6_owner_tools (recontrôle pg_proc); aucune Edge Function LOYABLE dans la liste. Blocage confirmé. Comptage indicatif de noms de routines par préfixe : ns_ 152, wm_ 70, grillad_ 84, security_ 4, ly_/zipple_/bootik_/cotiz_ 0. Ce dernier zéro n'établit pas absence de schéma : les noms peuvent différer, ZIPPLE a une Edge Function active et COTIZ quatre migrations B1 enregistrées. Relever les namespaces et signatures exacts avant toute conclusion. Les deux projets accessibles sont FAMILLE-NAXA et NAXA; aucun environnement jetable supplémentaire identifié. Aucun DDL/DML ni appel de fonction métier, aucune dépense engagée; quota/facturation réels non attestés.

NAXA historique : accès lecture confirmé par GitHub, main c340b905fbb29ba412ad95b132cf91371f79605f. JOBLY : aucun dépôt distinct retourné par liste des deux dépôts accessibles ni recherche par propriétaire; rechercher les sources embarquées dans NAXA/FAMILLE-NAXA et ne pas déclarer JOBLY indisponible au-delà de ces recherches.

## Nouvelle frontière de responsabilité
Le registre machine [external-handover.json](evidence/external-handover.json) contient dix familles candidates de remise externe. Elles ne sont ni dix actions définitives ni des configurations déjà faites. Compléter les fiches exactes par app à partir du code préparé; fournir liens directs de console, instructions, noms et source de valeur, test et retour arrière. Les valeurs secrètes ne vont jamais dans GitHub public. Les preuves hébergées sont indépendantes du compteur Work. Les services absents du CDC sont écartés. Aucun nouveau service ni frais.

## 01/12 — Transverses administration/support/restauration
Index exact evidence/android-admin-support-restore-index.json : candidats par application issus des manifestes immuables; chemins communs répétés ne prouvent pas raccordement. Sources 0004 et support WideMeet examinées, restent routes réelles, RLS/ACL, attribution agent, transport et parité de chaque produit. Configuration externe séparée W/E/R; ne pas créer deuxième administration. Aucun appel live ni activation.

## 01/12 — Catalogue signatures et droits (lecture seule)
evidence/hosted-catalogue-signatures.json : FAMILLE-NAXA confirmé ACTIVE_HEALTHY; 434 signatures pg_proc (cinq schémas), contrôle total indépendant identique. public 328 routines, 157 SECURITY DEFINER dont 74 exécutables par authenticated; dans les cinq schémas zéro definer exécutable anon, search_path fixé pour tous les definer recensés. public 182 tables RLS sur 182, 114 sans policy explicite (peut être service-only deny), 4 vues toutes security_invoker, 100 policies public et 14 Storage. Aucun corps de fonction, donnée métier, valeur de secret ni DDL/DML; le catalogue ne prouve ni exposition Data API ni droits corrects par tenant. D02/F05/F06 restent partiels. DNS clone Git local échoue; connecteur lecture/écriture docs opérationnel. Pas de nouveau projet, service payant ou migration.

## Prévol final CTO
GitHub main 3716f20b2f469d421a9512d110cd115934a4f644, huit branches inchangées à la passe. Métadonnées repo public/default main/pull+push true; endpoints Actions permissions, runners, secrets/vars non accessibles; protection détaillée 403, rulesets visibles vides. Ne pas déduire capacités Work ou quota. Réutiliser catalogue Supabase historique sans nouvel appel; pas de projet isolé attesté. Contrôle au démarrage Work : Git/checkout, outils Node/Android/Chromium/SQL, ports/cache et réseau, fixtures synthétiques, DB locale distincte de production. Si une capacité manque, poursuivre indépendants autorisés, remise externe séparée. Aucun push distant avant sûreté des triggers vérifiée. Voir evidence/WORK_LAUNCH.md.

## Checkpoint 35 — optimisation environnement CTO (01/12/2026)
Parent 81070b03c0a38e5d73f1c9b136be66590f931892; huit têtes produit revérifiées inchangées. BULK0-CTO-ENV-20261201: [protocole WORK_ENV_OPTIMIZATION](evidence/WORK_ENV_OPTIMIZATION.md) et [routes machine](evidence/work-env-optimization-35.json). 18 workflows distincts sélectionnés par ancres et un script GRILLAD lus; réutilisation des 43 diagnostics existants, huit routes exactes, Node22/JDK17/Gradle8.7/Postgres17 et variantes Playwright, isolation ports/DB/émulateurs/cache, regroupement causes et gates finaux. Risques nouveaux explicites: port 5432 partagé si jobs transplantés sur même hôte; ZIPPLE local L148 contient origine hébergée, vérifier routage/interception et interdire egress avant exécution; GRILLAD hostname synthétique + ID stack constant à isoler. Aucun lancement CI, recette, code métier, migration, publication, dépense. 26 CLOSED/76 PARTIAL/0 OPEN conservés, aucun vert runtime créé. Work runtime, quota, permissions et sûreté push non vérifiés; L4 conditionnelle, aucun nouveau pré-audit général.
