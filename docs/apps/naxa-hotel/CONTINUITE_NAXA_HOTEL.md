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


## Passe de consolidation — 06/12/2026
CI 47706935960 @d700d5e9 : dernier relevé intermédiaire Android Kiosko SUCCESS et Web Hôtel SUCCESS ; cinq autres jobs non conclus. Audit Supabase en lecture seule : projet FAMILLE-NAXA actif PostgreSQL 17 distinct de NAXA historique. Tables famille_core applications, organizations, organization_apps, locations, memberships, devices, subscriptions présentes ; organisations/membres/appareils/abonnements RLS active et une policy observée. Fonctions current_app_id(), subscription_allows_workspace(uuid,uuid), famille_private.register_device et revoke_device localisées ; signatures uniquement, compatibilité/ACL non qualifiées. Recherche nominale sans tables métier explicitement Campus237/Kiosko/Hôtel (alias possibles). Aucune mutation de base ni lecture de données client. Reprise sur main 794df1a5, deux commits concurrents sur index/CDC NAXA 360 préservés.
H2 : supabase/drafts/naxa_hotel_booking_exclusion_candidate.sql et tests SQL. Exclusion GiST dates [arrivée,départ) par org/site/chambre, FK composite, RLS sans policy et aucune permission publique. Cas chevauchement, contiguïté, autre org, annulation, dates, chambre inconnue. Aucun déploiement ; intégration et test concurrence réelle restent ouverts.

### Checkpoint CI — dernière observation de la passe
Run [47706935960](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47706935960) : 5/7 succès (3 Web, Kiosko Android, ressources communes), 0 échec, Android Campus et Hôtel en cours. Révision d700d5e9. Nouveau commit code 3928068fcc18555c6efd5f6e821e01b66524e3f0 : [47708832170](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47708832170) qualification sources et nouveaux tests Kiosko, [47708832350](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47708832350) extraction Campus + SQL Hôtel, tous deux QUEUED. Workflow familial automatique 47708832234 également QUEUED. Aucun résultat du nouveau SHA attesté. Reprendre ces runs, récupérer le texte Campus et qualifier les cinq tests Kiosko et le draft SQL Hôtel avant toute intégration.


## Recentrage du mandat — 06/12/2026
KIOSKO en pause sur décision du porteur, acquis conservés. Nouvelle matrice dédiée sans KIOSKO (2 Web, 2 Android, ressources communes). Les workflows familiaux préexistants ne sont pas modifiés. Run 47706935960 : 7/7 jobs SUCCESS. Run 47708832350 : 2/2 SUCCESS, extraction sources Campus et exclusion SQL Hôtel. Run 47708832170 : 5 SUCCESS, 2 en cours au relevé initial. Aucune clôture métier globale déduite de ces résultats. Révision concurrente NAXA360 préservée.
H1 : lecture prompt 7.1, stay-pricing.mjs et 4 tests : type, saison, jours de semaine, durée, priorité explicite, ambiguïté en revue, FCFA entiers, devis de base sans taxe. Tarifs agence/entreprise, suppléments, taxes et taux non implémentés/non validés. H2 : test SQL initial 47708832350 vert. Ajout test concurrence deux sessions PostgreSQL éphémères, une transaction gagne et le doublon doit recevoir SQLSTATE 23P01 ; alerte métier/replacement, transaction RPC/RLS et raccordement UI/Android restent ouverts. Aucun SQL appliqué à Supabase hébergé.
