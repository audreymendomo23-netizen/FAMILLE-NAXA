# NAXA 360 — B0 audit de capitalisation et plan de reprise
Date 06/12/2026. Statut PARTIEL : inventaire structurel et inspection ciblée réalisés ; qualification complète de la réutilisation et architecture détaillée non closes.
Baseline : ../cahiers-des-charges/NAXA_360_V1_0.md. Rôle : Principal Enterprise Software Architect & Code Reuse Specialist, revue contradictoire par responsabilités IAM, RevOps, Data Integration, QA. Aucun agent distinct revendiqué. Aucune écriture applicative ni production.
## 1. Périmètre et preuves
GitHub, compte propriétaire : deux dépôts accessibles identifiés, FAMILLE-NAXA et NAXA (historique). FAMILLE-NAXA main SHA 8924c52febee31ab1817fecaa2168f7091c1c9c4 : arbre récursif non tronqué, 9650 entrées (pas 9650 fichiers audités). Liste branches 66 dont main, inventaire via API per_page=100. Lecture ciblée de trois autres arbres : My NAXA 0def3ece7d83 (9171 entrées), LOYABLE 8395da72bd6c (9399), NAXA Services 13bdd4e68699 (9219), non tronqués. Branche candidate ≠ release active. NAXA historique : racine src, android, supabase, services, docs observés ; code métier détaillé à lire. JOBLY : README d8c7efd04990 et archive source minimale ; explicitement produit externe aux dix apps, archive non ouverte (outil texte). Rechercher dépôt/source active sans inventer. Aucun test ou inspection live Supabase exécuté ici.
Sources : https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/tree/8924c52febee31ab1817fecaa2168f7091c1c9c4 ; https://github.com/audreymendomo23-netizen/NAXA ; branche work/naxa-control-20261203.
## 2. Classification des ressources
R = réutiliser candidat après qualification ; A = adapter ; C = construire si aucun équivalent compatible n'est prouvé ; E = écarter la reprise directe (conserver source existante intacte). Aucun R n'est une autorisation d'intégration ou preuve de production.
| Ressource | Preuve statique | Décision | Gate / risque |
|---|---|---|---|
| packages/contracts/src/index.ts | blob ebc8ab06bdc6 ; SyncEnvelope, états paiement/notification, politique conflits | A | AppId fermé 10 produits, ajouter contrat NAXA 360 isolé sans casser union existante ; versionnement et tests consommateurs |
| packages/offline-web/src/index.ts | 69aa55c24671, IndexedDB enqueue/listQueued/setQueueState | A | DB unique, eventId seul ; tenant/session, chiffrement, retry, sync serveur, logout et reprise manquants dans ce module ; ne pas copier tel quel |
| packages/core-kotlin/.../offline/SyncContract.kt | c525ee77fdb1 ; états, politique conflit, horloge serveur | A | aligner contrat Web/Android, isolation et preuves média |
| packages/core-android | arbre : NotificationChannels, BriefingScheduler/Worker, BiometricGate, LocalAppLock | A | audit source/manifest et politique de notification ; aucune preuve d'envoi serveur |
| packages/billing-core/src/index.js | da850b2a141f, prix FCFA, packages et prorata | A | règles propres à offres, pas moteur de commissions, multidevises et calcul décimal à construire ; E pour reprise directe du délai 24h et tarifs |
| packages/assistant/src/index.ts | 0f25d722e955, explainSignals, requiresHumanDecision | R | réutiliser le principe de recommandation explicable ; IA prédictive non implémentée par cette fonction |
| design-system | tokens, contrast, vision-product-360, startup présents | R | charte dédiée NAXA 360, accessibilité, conformité au référentiel, pas de changement transversal |
| core-web | package et arbre à auditer plus finement | A | vérifier exports, dépendances, routes et isolation |
| media-core/WIDEMEET | modules médias, tâches, réunions, support et tests recensés | A | lien démo / réunion et consentement ; E pour copier enregistrement/stockage sans besoin |
| supabase/migrations/0002_famille_core_rls.sql | bd4a63bfba53 ; commentaire NOT APPLIED, contexte app/roles | A | catalogue live Replay/Production et RLS avant conception ; E pour considérer migration appliquée |
| famille-account-lifecycle/index.ts | 8f1471da8920, téléphone E164 et validation app fermée | A | identité universelle / tenant, pas reprise des règles métier (âge, etc.) sans besoin |
| My NAXA CrmPanel, CrmProof | source inspectée précédemment ; GPS, photo, 5 activités | A | formulaire configurable, consentement, offline, multi-tenant, preuve ≠ vente |
| CrmSummary | 772653adf688, agrégat activités déclarées, max 93 jours | A | métriques canoniques et cohorte ; E pour transformer déclaration en CA |
| RegionalPanel | 0d2afc6da9c7, managers/régions/membres | A | arbre 2 à N niveaux, délégation, dates d'effet, agrégats sans double compte |
| registry.mjs | 1228dd405578, workspaceScope et inventory | A | registre et preuves distincts, rôles/scope tenant |
| ClientProvisionPanel | f06348b5217b ; capacités API et catégories produit | A | conserver My NAXA propriétaire du provisioning NAXA ; onboarding SaaS externe distinct |
| sales-policy.mjs / SalesTargetsPanel | politique NAXA 155 ventes/20 prospects et 7 produits ; inspectée passe antérieure | A | moteur configurable, objectifs versionnés, données payées canoniques, divergences VP à réconcilier |
| BaCommissionsPanel / BillingPanel | noms source recensés | A | moteur multidevises, paliers, annulations, audit ; inspecter calculs avant réemploi |
| KYC / Compliance / ChatInbox / StaffGovernance / Portfolio | fichiers recensés | A | contrats, rôle, données privées ; pas de duplication de gouvernance |
| crm_field_portfolio_v2.sql | 4b43111d30df, projection, staging photo, crm_lifecycle à 3/5 mois après p_until en Africa/Douala | A | distinguer inactivité relationnelle et facturation, politiques par tenant, transitions idempotentes ; test SQL et calendrier |
| NotificationsPanel | 9e56ec1cf82e, centre interne, aucun envoi externe actif selon UI | A | état de livraison, préférences, escalade, notifications client |
| naxa_control_notifications_v1.sql | 7f2d9437d46a, staff_notifications, trigger KYC, refresh relances échues | A | scheduler serveur autonome, outbox, retry, consentement, annulation sur réponse ; pas considérer refresh UI comme scheduler |
| Pipeline universel, KPI Studio, cascade objectifs, scorecard, prévisions, dashboard 4 niveaux | aucun équivalent universel démontré dans les sources inspectées | C | rechercher encore avant coder ; critères PERF-01..08 |
| Form Studio XLSForm, Workflow Studio, relances externes, réactivation multi-canal | aucun moteur universel démontré | C | contracts et sandbox fournisseurs ; pas envoi réel |
| Référentiel client multi-tenant, déduplication, portail, consentements, intégration event hub | besoin nouveau ou extension significative | C/A | réutiliser seulement primitives compatibles et vérifier règles d'identité |
## 3. Matrice par solution (couverture de l'inventaire, non homologation des connecteurs)
| Solution | Référence à vérifier | Décision et données minimales |
|---|---|---|
| My NAXA | work/naxa-control-20261203 @0def3ece7d83 ; CRM, notifications, staff | A P0 : identité, périmètre, activités, preuves et attribution ; source canonique native pour ventes |
| LOYABLE | work/loyable-web-kanban-20261204 @8395da72bd6c ; billing-panel, support, maintenance-followup | A P0 : abonnements bailleurs et échéances ; ne pas importer dossiers locataires |
| NAXA Services | work/naxa-services-loyable-bridge-20261130 @13bdd4e68699 ; subscription, billing-panel, drafts notifications v6/v31, promotions v5 | A P0 : abonnements et relation client, contrats notifications ; recette native à établir |
| BOOTIK | main + work/bootik-n0-20261126 @1bc2617de3e4 ; autres branches retail | A P0 : comptes et paiements autorisés ; branche/release et contrat à confirmer |
| ZIPPLE | main + work/zipple-delivery-commercial-20261203 @36f0766da2fa et autres branches delivery/metier/naxa | A P0 : organisation, abonnement et preuve de paiement ; outbox.ts/ZippleSyncWorker repérés |
| GRILLAD | main + work/grillad-foundation-20261127 @b9c675ce1f2b | A P0 : organisation et activation/renouvellement ; qualifier source |
| WIDEMEET | main et work/widemeet-central-naxa-20261128 @58ab925af938 ; TasksPanel, NoticeInbox, PushPreferences, SupportCenter | A P0 : abonnement/démo ; réunions autorisées seulement |
| NAXA+ | dépôt historique NAXA main, src/android/supabase | A P0 : pharmacies/partenaires ; aucun dossier médical ; branche et code à auditer |
| KIOSKO | main ; balance-reconciliation.mjs, sms-intake.mjs et tests recensés | A P1 : points de vente/abonnement ; E données transactions personnelles non nécessaires |
| COTIZ | main, cotiz-auth-only-20261130 @8906057598d2 et b1 | A P1 : organisations/adhésions autorisées ; E dossiers financiers individuels |
| CAMPUS237 | main scope.mjs et scope.test.mjs | A P1 : établissements et contrats ; E dossiers élèves |
| NAXA HOTEL | main booking-policy.mjs et test | A P1 : établissements, réservations autorisées ; pas de PII séjour inutile |
| NAXA SECURITY | main BusinessPanel, OperationalPanel, domain.mjs et work/naxa-security-completion-20261128 @9f355280778f | A P1 : organisations/sites/contrats ; E flux sécurité et surveillance |
| JOBLY | jobly/README.md et ZIP non inspecté ; source active externe à identifier | BLOQUÉ pour qualification, A prospectif : employeurs et opportunités, aucun dossier candidat |
| Portail NAXA | apps/web/naxa-portal, branche work/naxa-portal-video-reference-20261206 @895ad9374dd4 et autres | A : lead web autorisé, demande de démo ; aucun scraping ou copie de PII |
Branches candidates, pas sélection de release canonique ; valider continuité et preuves CI pour chacune. B0 ne déclare aucun raccordement opérationnel.
## 4. Ordre de réalisation retenu
1. B0.2 cartographie sources et responsabilités : inventaire contrats/CI et schémas live Replay vs Production en lecture seule si accès ; comparer RLS, GRANT, sources, contraintes, événements et versions. Aucune migration. Priorité My NAXA, LOYABLE, SERVICES, BOOTIK, ZIPPLE, GRILLAD, WIDEMEET, NAXA+. Dictionnaire KPI (activité vs résultat, valeur vs taux, source, attribution, date), matrice droits et données minimales par connecteur.
2. B0.3 spécification des contrats indépendants : tenant, hiérarchie, identité, objectifs, faits canoniques, événements, opt-in et outbox ; matrice des exigences et tests. Proposer modules isolés sous apps/web/naxa360 et apps/android/naxa360, schéma candidat naxa360 seulement après audit ; ne pas étendre le registre fermé avant décision.
3. B1 après gate B0 : IAM/RLS et hiérarchie ; tests multi-tenant et négatifs. B2/B3/B4 indépendants sur contrats stables ; B7/B8 automation et rétention en priorité avec données canoniques ; B5/6 intégrations finance ; B9 IA sur données validées ; B10/B11 qualité continue.
## 5. Contradictions bloquantes et critères
- La fonction de cycle client actuelle mesure échéance d'abonnement, pas nécessairement la dernière activité significative ; distinguer états.
- Le centre notifications actuel nécessite refresh côté UI ; relances externes ne sont pas prouvées ; développer worker/outbox et tests stop-on-reply/opt-out/dédoublonnage.
- Les rapports déclarés et la supervision ne prouvent pas ventes, encaissement, clients uniques ou commissions. KPI doivent référencer faits natifs et annulations.
- Le modèle dix apps et les rôles actuels sont fermés, non universels ; contrats additifs, aucun accès transverse implicite.
- Aucun taux de réutilisation chiffré crédible avant exigences atomiques et validation compatibilité. Aucun test lancé durant cette passe.
## 6. Audit du prochain rôle
Options : Principal Data & Integration Architect (sources et contrats), Principal IAM/RLS Architect (droits), Principal RevOps Systems Engineer (KPI), Principal QA Architect (preuves). Rôle directeur de prochaine action : Principal Data & Integration Architect, car la dépendance critique est la provenance des faits et l'isolation multi-tenant avant construction. IAM/RLS et RevOps interviennent sur leurs propres responsabilités, QA contradictoire. Première action : inventaire canonique des sources et droits Replay/Production en lecture seule et vérification des connecteurs/CI, puis dictionnaire KPI. Statut B0 PARTIEL jusqu'aux gates complets.
