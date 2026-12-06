# KIOSKO — Continuité de reprise
Date : 06 décembre 2026 — Africa/Douala. Mandat : reprise simultanée des trois produits. Baseline main : a7fd940877405ce42dde496c0fe0930fcec4761a. Statut PARTIEL / NON VERT. Aucun déploiement, changement de données réelles ou publication APK.

## Faits vérifiés
Web : apps/web/kiosko/src/main.tsx est un écran de socle. Android MainActivity.kt (blob 7e82fda3f8624c4aa36df019d19652d557d16297) est minimal ; OfflineQueue.kt existe. Pas de branche dédiée retrouvée. Aucun vert métier attesté.
## Sources
NAXA historique : 7 famille naxa/01-cahiers-des-charges/01-kiosko.md (ce9e31256b66cf8aa44f82758825e2075eb9d80e), 02-prompts/01-kiosko.md (8c76b3877f7d919f7c98e4c30e9135d35e576a2c). Fichiers récupérés, titres des 13 prompts et sections principales examinés ; lecture normative intégrale et arbitrages récents à finir.
## Lots
K0 matrice atomique des 13 prompts et décisions. K1 récepteur SMS, permission, filtre expéditeur et rejet OTP/PIN sans stockage/transmission ; parseur versionné, corpus masqué obligatoire avant qualification des règles opérateur. K2 cohérence soldes, dédoublonnage, file à classer et secours. K3 espèces, floats, opérations, transactions, commissions, crédits et exports. K4 compte mère, multi-points, livreur/alertes, Wave conditionnel. K5 mode admin de détection abonnement, séparation stricte des circuits, parrainage/BI/IA et sauvegarde selon arbitrages. K6 tests réels Android, concurrence, isolation et hors connexion. K1 peut préparer contrat/fixtures synthétiques sans prétendre reconnaître les opérateurs réels. Corpus SMS masqué et expéditeurs confirmés restent ouverts.
Donneurs candidats : BOOTIK et ZIPPLE parseur SMS natif, COTIZ rapprochement, GRILLAD/BOOTIK caisse multi-points, My NAXA administration ; pas de réutilisation aveugle des schémas financiers. Aucun paiement réel ni données financières réelles.


## Passe de correction — 06/12/2026
Run 47705167715 terminé FAILURE, 4/7 jobs réussis (les trois Web et contrats/core-web/billing). Trois Android arrêtés avant compilation : sdkmanager tools, `Failed to find package 'tools'`, exit 1, journaux 146257941312/146257941543/146257941669. Correction workflow : SDK latest préinstallé, installation explicite API 35 et build-tools/platform-tools, vérification android.jar ; nouvelle campagne à contrôler. Aucun build Android attesté.
Candidat K1 : src/sms-intake.mjs, normalisation adaptée de Bootik, expéditeur explicitement autorisé, rejet de motifs OTP/PIN, tout autre message en revue manuelle ; 3 tests synthétiques. Aucun récepteur natif ni parseur opérateur raccordé, aucune validation du corpus réel, aucune preuve de détection exhaustive des secrets.


### Checkpoint CI après correction
Commit code `d700d5e9699a1d2450b187fa2af0654ea6851639`. Run dédié [47706935960](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47706935960) observé QUEUED sur ce SHA. Le workflow familial existant a également été déclenché par les chemins apps : [47706936031](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47706936031), QUEUED. Aucune conclusion nouvelle à ce checkpoint ; 4/7 reste le dernier résultat technique terminé. Reprise : contrôler les jobs/logs de 47706935960, en particulier le SDK et les neuf tests ajoutés, sans confondre tests unitaires et parcours métier.


## Passe de consolidation — 06/12/2026
CI 47706935960 @d700d5e9 : dernier relevé intermédiaire Android Kiosko SUCCESS et Web Hôtel SUCCESS ; cinq autres jobs non conclus. Audit Supabase en lecture seule : projet FAMILLE-NAXA actif PostgreSQL 17 distinct de NAXA historique. Tables famille_core applications, organizations, organization_apps, locations, memberships, devices, subscriptions présentes ; organisations/membres/appareils/abonnements RLS active et une policy observée. Fonctions current_app_id(), subscription_allows_workspace(uuid,uuid), famille_private.register_device et revoke_device localisées ; signatures uniquement, compatibilité/ACL non qualifiées. Recherche nominale sans tables métier explicitement Campus237/Kiosko/Hôtel (alias possibles). Aucune mutation de base ni lecture de données client. Reprise sur main 794df1a5, deux commits concurrents sur index/CDC NAXA 360 préservés.
K2 : lecture prompts 1.2/1.3 ; src/balance-reconciliation.mjs et cinq tests synthétiques : dépôt/retrait/approvisionnement, écarts, dédoublonnage par périmètre, ordre et conflit, absence de copie SMS brut. C2C/déstockage/frais et corpus non validés ; aucune mutation automatique, pas de persistance ou raccordement Android.

### Checkpoint CI — dernière observation de la passe
Run [47706935960](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47706935960) : 5/7 succès (3 Web, Kiosko Android, ressources communes), 0 échec, Android Campus et Hôtel en cours. Révision d700d5e9. Nouveau commit code 3928068fcc18555c6efd5f6e821e01b66524e3f0 : [47708832170](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47708832170) qualification sources et nouveaux tests Kiosko, [47708832350](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47708832350) extraction Campus + SQL Hôtel, tous deux QUEUED. Workflow familial automatique 47708832234 également QUEUED. Aucun résultat du nouveau SHA attesté. Reprendre ces runs, récupérer le texte Campus et qualifier les cinq tests Kiosko et le draft SQL Hôtel avant toute intégration.


## Mise en pause — 06/12/2026
Sur instruction du porteur : conserver les acquis et les preuves, aucun nouveau développement ni recette dédiée. Exclu de la matrice de reprise. Reprise ultérieure uniquement sur instruction. Les workflows familiaux historiques ne sont pas modifiés.
