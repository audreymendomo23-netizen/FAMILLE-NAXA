# NAXA 360 — Plan de reprise BULK 2

Ouverture 09/12/2026, base administrative 2ce5fc1a. 34 exigences touchent BULK 2, dont 27 partagées avec BULK 1. Les réserves BULK 1 hors périmètre restent ouvertes au registre. Le mandat est une construction et qualification, pas une mise en production.

## Lot 1 — Automatisation et calendriers

| ID | Socle | Critère restant | État |
|---|---|---|---|
| CONFIG-07 | Calendriers SLA, rythme et relances | Fuseaux, congés, mois calendaires, fréquence et règles stop complètes | P |
| AUTO-01 | Outbox, planificateur et retry de référence | Événements génériques, branches, règles calendaires et worker exploité | P |
| AUTO-02 | Relances cycle client et tâches | Déclencheurs de tous objets, séquences, fréquence et arrêt transversal | P |
| AUTO-03 | États actif/dormant/inactif et santé | Réactivation confirmée, mois calendaires, autres états et faits réels | P |
| AUTO-04 | Planification dormant et inactif | Pré-alertes, SLA réactivation, canaux autorisés et source de confirmation | P |
| AUTO-05 | Outbox et simulation fournisseur | Fournisseurs réels, préférences multicanales, quotas, quiet hours, webhooks | P |
| AUTO-06 | Alertes de performance, SLA et escalade manuelle | Autres déclencheurs KYC/sync/CRM et notification réelle | P |
| AUTO-07 | Onboarding, satisfaction, santé trois facteurs | Usage, paiements, support, NPS, cohortes et réactivation | P |
| AUTO-08 | Idempotence, retry, annulation et consentement | Matrice complète fournisseurs, rollback et métriques de livraison | P |

## Lot 2 — Finance et revenus

| ID | Socle | Critère restant | État |
|---|---|---|---|
| PERF-08 | Politiques objectifs et commission sans barème universel | Réconciliation barème NAXA et faits natifs avant usage paie | P |
| CRM-05 | Catalogue, devis versionné, documents et suggestions ; remise avec approbation qualifiée en référence (48325795517) | Qualification candidat, remise universelle, échéancier candidat non facturant, devis fiscal configuré qualifié en référence (48330122660) ; facturation officielle, signature et éligibilité | P |
| REV-01 | Projection vente et corrections | Prévu/facturé/encaissé distincts, MRR/ARR, marge, FX, taxes | P |
| REV-02 | Paliers, allocation, régularisation et contestation | Payé et rapprochement réel, règles supervision et récurrence exhaustives | P |

## Lot 3 — CRM, performance et parcours clients

| ID | Socle | Critère restant | État |
|---|---|---|---|
| CONFIG-05 | Projection et objectifs publiés | Snapshot canonique de tous KPI, périodes closes et ajustements | P |
| ORG-02 | Cockpit personnel, agenda et portefeuille | Itinéraires, rapports terrain et auto-évaluation | P |
| ORG-04 | Cascade et cockpit responsable | Arbitrage capacité, rentabilité et supervision réelle | P |
| ORG-05 | Enveloppes, publication et cockpit directeur | Drill-down jusqu'à événement source, stratégie et délégations générales | P |
| ORG-07 | Portail client, partage et demande renouvellement | Factures source, enquête ; retrait marketing et demandes de droits qualifiés en référence (48328193252), traitement effectif à qualifier | P |
| PERF-01 | KPI configurés, politique et aperçu | Catalogue complet unités, sens, formule, sources, fréquence et KPI moyens | P |
| PERF-04 | Rythme, restant et ratios sur projection | Cohortes conversion, provenance native et confiance | P |
| CRM-02 | Prospect natif, pipeline, scoring et territoire | Enrichissement opportunité native qualifié en référence (48329604507) ; round-robin, SLA prospect ; agrégat portefeuille enrichi qualifié (48339220752), couverture globale restante | P |
| CRM-03 | Chaîne de référence LOYABLE et onboarding | Cycle B2B crédit, autres modèles, activation et réactivation natives | P |
| CRM-04 | Timeline contacts, notes, tâches et qualifications | Historique omnicanal, multi-sites/produits, facturation et filtres | P |
| CRM-06 | Audience consentie et tâches marketing | Import/export portefeuille CSV qualifié (48327419286) ; campagnes autonomes, leads web, funnel, ROI et activités CSV | P |
| FIELD-04 | Mapping collecte vers prospect/opportunité ; rapport déclaré et examen qualifiés en référence (48325795517) | Rapport déclaré qualifié ; candidat lecture des déclarations acceptées Smart Collect ; liaison persistante et exigence à l'examen qualifiées en référence (48329283559) ; mapping ticket/activité et export | P |
| SUP-01 | Tickets, SLA, FAQ et réouverture | Pièces, enquête ticket, files avancées et WIDEMEET | P |
| SUP-02 | Devis, KYC déclaré, PDF privé, coaching, revue conservation | Stockage hébergé, modèles, suppression gouvernée, factures et canaux | P |

## Lot 4 — Intégration native et sécurité

| ID | Socle | Critère restant | État |
|---|---|---|---|
| ARCH-01 | Modules et API de référence | Architecture hébergée, Android, isolation opérationnelle | P |
| ARCH-02 | Schémas de référence et agrégat métier | Entités restantes, contraintes, index et migrations de production | P |
| ARCH-03 | API signées et idempotence | Contrats complets, webhooks, compensation et fraîcheur native | P |
| ARCH-04 | Séparation source/CRM et replay LOYABLE | Identité commune et mandat My NAXA, sources natives | P |
| ARCH-05 | Replay LOYABLE et diagnostic prospect | Contrat et preuve hébergée pour chaque connecteur | P |
| ARCH-06 | Registre de récupération et réemploi attesté par livraisons | Audit branches actives, licences, compatibilité et preuves de réutilisation | P |
| SEC-01 | RLS, sessions signées, grants et pièces privées | Identité hébergée, MFA risque, rotation, ACL et tests de sécurité | P |

## Première livraison et limites


### 09/12/2026 — ouverture BULK 2, mandat validé
BULK 1 clôturé administrativement, réserves transférées sans changement P/O/V. Consolidation de décision 48395731961 SUCCESS. BULK 2 : 34 IDs, dont 27 communs au BULK 1, 7 hors BULK 1 ; répartition par lots : L1=9, L2=4, L3=14, L4=7. Plan directeur dédié PLAN_REPRISE_BULK2.md. Première construction fe2dd68ab8e24a2cb69b82d3508054d555b5d348 : CONFIG-07/AUTO-03/AUTO-04, unité calendar_months dans moteur domaine et validation PostgreSQL de référence, anniversaire UTC borné/clamp du dernier jour sans dérive, conservation elapsed_days, délai de relance en jours après anniversaire, réemploi planner/outbox durable ; recettes domaine, planner et worker SQL. Pas de calendrier local multi-fuseaux ni envoi fournisseur. [Campagne](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48396995835) 2/10 success, 0 échec, 8 non terminés. PR #8 mergeable=true, non fusionnée ; réconciliation avec main requise si non fusionnable. Toutes les réserves transférées, même hors 34 IDs, restent au registre de clôture BULK 1. Pas de modification production, NO GO global.


## Conditions de sortie
Preuves atomiques par ID, raccordement sources authentiques, tests inter-tenants et non-régression, réconciliation GitHub, revue indépendante. Les jobs verts ne remplacent pas la recette intégrale.


### BULK 2 — passe simultanée P01 à P04
Révision métier 00bea18bfde921fcc6436e37cc596031b74f08a2. P01 CONFIG-07/AUTO-03/04 : campagne 48396995835 9/10, workflow-reference échec job 148636006098, consolidation 48397112396 échec. Cause confirmée dans workflow-published-reference.test.mjs:9 : le scénario calendaire précédent publiait une règle pour P dans le même PostgreSQL, contaminant le test d'absence de politique publiée. Correction : produit isolé P-CALENDAR, règle et contexte concordants, aucune assertion de sécurité supprimée. P02 REV-01 : recette HTTP signée du port persistant de revenus récurrents, couverture complète, deux cadences, ARR 2400 et MRR 200 de fixture, refus absence, acteur non habilité et révocation. Source de laboratoire uniquement, pas de raccordement financier natif. P03 CRM-04 : interactions déclarées intégrées à la fiche 360 (canal, résultat, sens et classification), projection limitée au client autorisé et sans référence de preuve brute ; recette domaine et affichage. P04 ARCH-04/SEC-01 : observation My NAXA refuse la session d'un autre workspace avant RPC, y compris appel direct du port ; test négatif ajouté. Pas de mise en place de résolveur de session hébergé.
Nouvelle qualification [48401937253](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48401937253) : 1/10 réussis, 0 échec(s), 9 non terminés au relevé. PR #8 mergeable=true, non fusionnée. 34 exigences affectées, 27 communes BULK 1 ; statuts P/O inchangés. Restent automatisation multicanal réelle, sources financières natives, cycle CRM complet, identité et connecteurs hébergés, certification atomique. Aucune modification de production. 
