# Portage simultané B01–B08 — 09/12/2026
Baseline f085a9610a4d4a7e4de93afdba0996231bed1a10. SMS exclus. Passe 1 : sept composants sources récupérés, cinq tests Node ajoutés. Les fonctions non raccordées sont des candidats et non des fonctionnalités terminées. Support : brouillon uniquement ; planning : période d'objectif uniquement ; billing : calculs uniquement, façade mensuel/annuel à raccorder. Aucun appel API donneur.

| Cible | Source | Branche | SHA |
|---|---|---|---|
| multisite-summary.mjs | apps/web/bootik/src/multisite-summary.mjs | work/bootik-n0-20261126 | 599b91cb88f5facc52176263cef8daefb77bca50 |
| referral-link.mjs | apps/web/grillad/src/referral-link.mjs | work/grillad-foundation-20261127 | 2d3fb9da316e191c399f617bb6ff36319fcf44a7 |
| activity-series.mjs | apps/web/grillad/src/activity-series.mjs | work/grillad-foundation-20261127 | 2fe7bb87c0e3bf9a094b02f0760674c4348d94ce |
| cash-calculations.ts | apps/web/zipple/src/business/cash-calculations.ts | work/zipple-refonte-experiences-metier-20261208 | 0813fe90b29e7e5df0875777d78122e001e47b25 |
| central-support-request.mjs | apps/web/zipple/src/business/central-support-request.mjs | work/zipple-refonte-experiences-metier-20261208 | cae6f0c78fcefb007f2558e8c0c92b1c1b9e69cc |
| planning.ts | apps/web/naxa-services/src/erp/b4-planning.ts | work/naxa-services-completion-20261120 | b0079fb380b43bf73db21ff7390f2f00b965326e |
| billing-core.mjs | packages/billing-core/src/index.js | main | da850b2a141f8d78eeb3a09a92c3681e2da3382f |

## Passe simultanée 2/3
- B01 : session/lease et Identity V2 candidats (KI préfixe laboratoire), validation setup, pas d'activation.
- B02 : calculs de caisse ZIPPLE récupérés, écart raccordé ; moteur natif de trésorerie en mémoire.
- B03 : prévisualisation CSV existante et scénarios commerce ; pas de mutation serveur.
- B04 : période de planning NAXA SERVICES raccordée, test de séparation agent/créances.
- B05 : consolidation BOOTIK récupérée, tests de données manquantes et demandes float sans mutation.
- B06 : brouillon ZIPPLE, code parrainage GRILLAD et facturation partagée raccordés ; service externe non activé.
- B07 : exports existants, build Web dans matrice.
- B08 : Compose natif (18 entrées de navigation, caisse/transactions exécutables en mémoire), deux tests JVM et garde scope offline Web candidate. Les autres écrans natifs ne sont pas raccordés. Pas de persistance hors ligne ni de migration Room.
Campagne dédiée 8 jobs indépendants, fail-fast false. Tests candidats, pas de verdict sur nouveau SHA. Aucun SMS nouveau, aucune publication APK, aucun déploiement.

## BULK 12–16 — 09/12/2026
B12–14 : draft 0004 CRM, présence, dépenses et synthèse partielle ; preuves précédentes 0001–0003 48250937206 SUCCESS. B15 : contrat natif TreasuryContract aligné Web, pas de gateway réel. B16 : file IndexedDB KIOSKO dédiée, chiffrement AES-GCM 256 et AAD portée/event, insertion non écrasante, relecture ordonnée, suppression après reçu exact, lease injectée ; tests avec WebCrypto et magasin mémoire, pas de recette navigateur IndexedDB ni gestion réelle des clés/lease. Aucun SMS. Restent fidélité, planning, paie, coût/règlement et comptabilité complète, intégration UI/gateway, Room chiffré et qualification hébergée. PARTIEL.

## Extension M07–M09 / 09-12-2026
0005 : planning/annulation, préparations rémunération à double contrôle, règles fidélité et consentements sans attribution ; 0006 : FIFO déclaratif par période, refus de marge si coût inconnu, pas de bénéfice confirmé. Sources BOOTIK LoyaltyPanel, NAXA SERVICES StaffRoster, ZIPPLE FinancialStatements ; logique KIOSKO adaptée sans API donneuse. Nouvelles recettes SQL déclenchées, non attestées. Raccordement, fidélité active, échéancier, paie et comptabilité complète restent ouverts.

## Checkpoint preuves — 09/12/2026
Campagne 48292829481: 148264468392 completed success.
Campagne 48293016116: 148265105302 in_progress sans conclusion.
Web minimisation 48251925534 SUCCESS ; matrice 48251925358 SUCCESS. Campagne familiale 48251925470 FAILURE et 48292829493 CANCELLED ; pas de verdict familial. État métier toujours PARTIEL : aucun raccordement production, fidélité active/LOYABLE, paie, comptabilité complète et offline natif non attestés. SMS différés.

## B17–B19 — budgets et contrats centraux
0007 budgets et consolidation (ZIPPLE), 0008 lecture abonnement famille_core, contrat Web support/LOYABLE/SECURITY (ZIPPLE supportDraft). Aucune activation, aucune récompense, aucun accès caméra ; intégrations réelles restent à qualifier. Tests nouveaux non attestés.

## B20–B22 — checkpoint
Workspace bridge réutilise treasury-contract/central-contract ; Room dédiée et chiffrement natif reprennent le modèle treasury-outbox Web. Tests Web/JVM et matrice étendue. Aucun raccordement UI ou gateway actif ; test appareil et recette métier intégrale restent ouverts. B17 SQL 48293997024 SUCCESS.

## Checkpoint B17–B22 — 09/12/2026
48293997024 SQL B17 SUCCESS ; 48294157953 SQL B18 SUCCESS ; 48294157999 Web B18/B19 SUCCESS. 48294158148 matrice en cours au contrôle. 3a583965e34816886438fd90f4373af1e6c70bc5 : Web 48294368473 en cours ; preuve native nouvelle non attestée. Contre-audit : budget_report expose org/app/site, workspace bridge vérifie ces champs en plus de la période ; test de rejet site étranger ajouté. Dernier correctif déclenche une nouvelle recette, aucune conclusion encore. B17–B22 restent partiels ; pas de gateway réel, UI branchée, instrumentations Android ou validation métier intégrale. SMS différés, production inchangée.

## 09/12/2026 — War room d'intégration B23–B28, checkpoint
Audit détaillé [AUDIT_INTEGRATION_OPERATIONNELLE.md](AUDIT_INTEGRATION_OPERATIONNELLE.md). Preuves 48296180964 HTTP/PG réel SUCCESS (claims synthétiques), 48296577521 SQL acteur attendu SUCCESS, 48296577506 Web SUCCESS, 48296384935 matrice SUCCESS avant nouveau natif. Commit 6ca86708 : candidat transport HTTPS Android + écran Compose injectable, MainActivity toujours démo ; INTERNET et cleartext interdit. Nouvelle matrice 48296817849 en cours. Le Web connecté utilise configuration explicite et broker same-origin non livré ; aucun fallback démo. B23–B28 PARTIEL, pas de provisionnement Identity V2, intégration 18 UI, lease/appareil, connecteurs réels ni recette graphique attestés. Aucune migration/déploiement ni SMS. Famille 48295672876 FAILURE, verdict monorepo non validé. Socle métier fermé NON ATTEINT.

## 09/12/2026 — Passe intégration : lectures et interfaces métier
Acquis 48296577574 et 48296817849 : 8/8 SUCCESS chacun. 14ffda19 : 0010 read models 11 sections, plafond 100 et indication troncature, droits site/owner, découverte organisations billing même expirées. Recette 48300508071 FAILURE job 148291229731 : o.name absent du schéma commun ; correction 62836ea6 vers o.legal_name, aucune réduction des droits. 467a7507 : Web connecté 11 sections, formulaires création catalogue/fournisseur/client/staff, réception/vente, crédit/remboursement, pointage, charges/commissions ; sélection références et versions serveur, reçus stricts et retry stable en mémoire. Planning/paie/fidélité/transferts en lecture ; UI budget/abonnement déjà présente, accès billing sans site actif. Tests bridge, E2E HTTP/PG étendu. Preuves 48300945735 SQL SUCCESS et 48300945423 Web SUCCESS après correction ; 48300945398 matrice en cours au contrôle. 894a2a37 : MainActivity branchée sur ConnectedHostScreen, sélection site via contexte validé, interface KioskoSessionHost ; démonstration uniquement -PkioskoDemo=true, sinon refus sans host. Aucun fournisseur Application central réel livré ; tests JVM et compilation 48301133050 en file. Choix sécurité : pas d'identifiant/token dans Intent, pas de fallback demo natif, données UI limitées et owner pour dossiers sensibles. Web broker central et provisionnement Identity V2 restent ouverts ; reprise durable/lease, interface native hors trésorerie, écriture planning/paie/fidélité/transferts, alertes, connecteurs, UI/recettes navigateur et appareil restent non attestés. SQL local avec claims synthétiques, pas de migration ni production ; SMS différés. Fermeture métier intégrale NON ATTEINTE.
