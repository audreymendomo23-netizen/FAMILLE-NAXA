# NAXA HOTEL — Continuité de reprise
Date : 06 décembre 2026 — Africa/Douala. Mandat : reprise simultanée des trois produits. Baseline main : a7fd940877405ce42dde496c0fe0930fcec4761a. Statut PARTIEL / NON VERT. Aucun déploiement, changement de données réelles ou publication APK.

## Faits vérifiés
Web : apps/web/naxa-hotel/src/main.tsx est un écran de socle. Android MainActivity.kt (blob d0cb591d1ca07010fedf4cb0239efbaedd61ee46) est minimal. Pas de branche dédiée retrouvée. Aucun vert métier attesté.
## Sources
NAXA historique : 7 famille naxa/01-cahiers-des-charges/07-naxa-hotel.md (476d47f85909ffa7188833a90c0b8d089a965283), 02-prompts/07-naxa-hotel.md (37c17f9c4659da7966a8f33828a32be25b92fb43). Fichiers récupérés, titres des 11 prompts et principales sections lus ; revue normative intégrale à terminer.
## Lots
H0 matrice des 11 prompts, arbitrages. H1 chambres/types/tarifs/taxes paramétrables datées. H2 calendrier, réservation et conflits offline ; réservation hors ligne non confirmée tant que le serveur n'a pas garanti l'exclusivité. H3 arrivée/départ, registre voyageurs, folio, facturation. H4 ménage/maintenance, postes/planning/clôture de nuit. H5 stock/économat/restauration légère. H6 clients/avis/réservation/iCal, comptabilité/KPI, multi-hôtels, IA et briefings. H7 recettes concurrentes, RLS, annulations, caisse et Web/Android. Restent à confirmer taxes, obligations registre voyageurs, établissement pilote, imprimantes et liaison Zipple.
Donneurs candidats : LOYABLE biens/maintenance/dossiers/reçus, ZIPPLE restauration, BOOTIK stocks, NAXA SERVICES agenda, GRILLAD multi-sites. Adapter les invariants réservation/folio ; aucune fusion de caisses ou de droits inter-apps.


## Passe de correction — 06/12/2026
Run 47705167715 terminé FAILURE, 4/7 jobs réussis (les trois Web et contrats/core-web/billing). Trois Android arrêtés avant compilation : sdkmanager tools, `Failed to find package 'tools'`, exit 1, journaux 146257941312/146257941543/146257941669. Correction workflow : SDK latest préinstallé, installation explicite API 35 et build-tools/platform-tools, vérification android.jar ; nouvelle campagne à contrôler. Aucun build Android attesté.
Candidat H2 : src/booking-policy.mjs, dates civiles strictes, détection chevauchement même chambre, état offline_pending ou server_confirmation_required sans confirmation locale ; 3 tests. Exclusivité transactionnelle PostgreSQL et raccordement UI/RPC restent ouverts.


### Checkpoint CI après correction
Commit code `d700d5e9699a1d2450b187fa2af0654ea6851639`. Run dédié [47706935960](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47706935960) observé QUEUED sur ce SHA. Le workflow familial existant a également été déclenché par les chemins apps : [47706936031](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47706936031), QUEUED. Aucune conclusion nouvelle à ce checkpoint ; 4/7 reste le dernier résultat technique terminé. Reprise : contrôler les jobs/logs de 47706935960, en particulier le SDK et les neuf tests ajoutés, sans confondre tests unitaires et parcours métier.
