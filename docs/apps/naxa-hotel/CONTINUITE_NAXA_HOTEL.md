# NAXA HOTEL — Continuité de reprise
Date : 06 décembre 2026 — Africa/Douala. Mandat : reprise simultanée des trois produits. Baseline main : a7fd940877405ce42dde496c0fe0930fcec4761a. Statut PARTIEL / NON VERT. Aucun déploiement, changement de données réelles ou publication APK.

## Faits vérifiés
Web : apps/web/naxa-hotel/src/main.tsx est un écran de socle. Android MainActivity.kt (blob d0cb591d1ca07010fedf4cb0239efbaedd61ee46) est minimal. Pas de branche dédiée retrouvée. Aucun vert métier attesté.
## Sources
NAXA historique : 7 famille naxa/01-cahiers-des-charges/07-naxa-hotel.md (476d47f85909ffa7188833a90c0b8d089a965283), 02-prompts/07-naxa-hotel.md (37c17f9c4659da7966a8f33828a32be25b92fb43). Fichiers récupérés, titres des 11 prompts et principales sections lus ; revue normative intégrale à terminer.
## Lots
H0 matrice des 11 prompts, arbitrages. H1 chambres/types/tarifs/taxes paramétrables datées. H2 calendrier, réservation et conflits offline ; réservation hors ligne non confirmée tant que le serveur n'a pas garanti l'exclusivité. H3 arrivée/départ, registre voyageurs, folio, facturation. H4 ménage/maintenance, postes/planning/clôture de nuit. H5 stock/économat/restauration légère. H6 clients/avis/réservation/iCal, comptabilité/KPI, multi-hôtels, IA et briefings. H7 recettes concurrentes, RLS, annulations, caisse et Web/Android. Restent à confirmer taxes, obligations registre voyageurs, établissement pilote, imprimantes et liaison Zipple.
Donneurs candidats : LOYABLE biens/maintenance/dossiers/reçus, ZIPPLE restauration, BOOTIK stocks, NAXA SERVICES agenda, GRILLAD multi-sites. Adapter les invariants réservation/folio ; aucune fusion de caisses ou de droits inter-apps.
