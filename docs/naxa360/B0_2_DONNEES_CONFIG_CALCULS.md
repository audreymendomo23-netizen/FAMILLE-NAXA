# NAXA 360 — B0.2 : données canoniques, paramétrage et calculs
Date : 06/12/2026. Statut PARTIEL. Décision du porteur : toute donnée métier adaptable est configurable et les calculs en dérivent. Ce contrat est normatif sur le principe, proposition détaillée à qualifier pour l'implémentation. Aucun changement de production, aucun envoi ni lecture de données personnelles.
## 1. Audit réel des catalogues (lecture seule)
Rôle : Principal Data & Integration Architect, spécialités IAM/RLS, RevOps Systems et Configuration Platform. Outils Supabase list_projects et SELECT sur pg_catalog/information_schema ; aucun SELECT des lignes métier. Quatre projets accessibles : FAMILLE-NAXA et NAXA (eu-west-3), JOBLY-PROD et JOBLY-E2E (eu-west-1), tous ACTIVE_HEALTHY au relevé. Les anciens projets Replay/Production cités par la documentation historique ne figurent pas dans les deux connexions actuelles : ne pas les confondre avec les projets visibles, ni assimiler JOBLY-E2E à un replay global. La comparaison globale Replay/Production est donc BLOQUÉE sur l'identification et l'accès.
| Projet / schéma | Tables | RLS activé | Vues |
|---|---:|---:|---:|
| FAMILLE-NAXA / bootik | 97 | 97 | 0 |
| famille_core | 22 | 22 | 0 |
| famille_private | 6 | 6 | 0 |
| grillad_private | 62 | 62 | 0 |
| naxa_control_private | 36 | 36 | 0 |
| ns_control_private | 1 | 1 | 0 |
| ns_private | 1 | 1 | 0 |
| public | 547 | 547 | 11 |
| sec_private | 17 | 0 | 1 |
| NAXA / public | 37 | 37 | 0 |
| JOBLY-PROD / public | 181 | 181 | 1 |
| JOBLY-PROD / recovery | 2 | 2 | 0 |
| JOBLY-E2E / public | 182 | 182 | 1 |
Comptages hors schémas système et infrastructure écartés par la requête. FAMILLE-NAXA total observé : 789 tables, 772 RLS, 12 vues. RLS actif ne suffit pas à établir l'isolement. Contrôle ACL SELECT : bootik/famille_core/grillad_private/naxa_control_private/sec_private = 0 table SELECT anon ou authenticated ; public = 0 anon, 105 authenticated. sec_private : USAGE authenticated vrai, anon faux, 17 tables sans RLS ; pas de preuve de fuite directe SELECT, mais audit RPC, autres privilèges, vues et fonctions SECURITY DEFINER indispensable avant intégration. Ne pas modifier le schéma d'un autre produit. Aucune donnée ni identifiant client extrait.
Contrôle CI main : run 47709691675 SUCCESS (reprise duo), 47709691737 et 47709691678 QUEUED au relevé ; run 47708832350 et 47708832170 SUCCESS (reprise triple). Ces preuves concernent d'autres chantiers/socle, pas NAXA 360 ; aucun test NAXA 360 exécuté.
## 2. Matrice des sources candidates
| Source | Identité / preuve candidate réellement observée | Contrat proposé / limite |
|---|---|---|
| famille_core | organizations, memberships, subscriptions (org/app/plan, status, starts/ends/grace), payment_intents, payment_matches (transaction ref, amount, verified_at/status) | registre et rapprochement si canonique pour produit ; aucun doublon avec sources natives |
| My NAXA | crm_activities (request_id, report_id, app_id, kind, followup_at), crm_portfolio_projection (canonical_account_id, owner_id, first_paid_activation_at, paid_until, source_as_of), ba_commission_ledger | activités déclarées, attribution et projections ; ne pas générer vente payée depuis activité ; réconcilier ledger |
| LOYABLE | ly_bill_payment (event_id, intent_id, amount, confirmed_at), ly_bill_subscription (org_id, valid_until, paid_plan) | paiement + jointure intent/organisation à qualifier ; renouvellement distingué de première vente |
| SERVICES | ns_subscription_intents (id, org_id, amount_xaf, status, confirmed_at, period_start/end), ns_subscriptions | vérification statut, périodes exclusives, annulations et attribution |
| BOOTIK | bk_organizations (org/app), bk_payment_intents (id, org/app, amount_fcfa, state, paid_period_id) | preuve de paiement et période à qualifier via RPC native ; pas de SELECT direct client |
| ZIPPLE | zp_subscription_intents (id, org_id, provider_reference, status, period_id), zp_subscription_periods | preuve et statut à vérifier ; pas de rapprochement sur montant seul |
| GRILLAD | subscription_proofs (reference, normalized_reference, amount, occurred_at), subscription_reference_claims | joindre à compte/abonnement canonique avant comptage ; pas de vente à partir d'une référence isolée |
| WIDEMEET | wm_billing_intents (workspace_id, request_id, amount, currency, status, confirmed_at), wm_workspaces | workspace et droits ; vérifier entitlements, annulations |
| NAXA SECURITY | sec_payment_receipts (id, org/site, reference, amount_fcfa, provider_confirmed_at), sec_subscriptions (receipt_id, org/site, starts/ends) | reçu et période, audit frontière private ; exclure données de surveillance |
| NAXA+ | NAXA public partners, partner_members, admin_partner_dossiers, partner_products, partner_universes | candidat identité partenaire ; pas de table de paiement d'abonnement identifiée dans filtre ; audit source native nécessaire |
| COTIZ | cz_b1_memberships/partners, cz_b2_payment_batches | candidat relation organisationnelle ; lots de tontine ≠ ventes NAXA |
| CAMPUS237/KIOSKO/HOTEL | sources dédiées non établies dans ce filtre catalogue | retrouver tables/contrats exacts et vérifier déploiements ; ne pas conclure inexistence |
| JOBLY | public Partner, PartnerMonthlyPerformance, PartnerPerformanceDaily, Commission, Payment, Subscription, Notification dans PROD et E2E | candidat employeur/partenaire ; vérifier sémantique, isolation et permission ; pas de données candidat |
| Portail NAXA | lead web à qualifier | événement lead.created avec consentement et id source |
Toutes les lignes sont des candidats, pas des connecteurs validés. Contrats natifs, valeurs d'états, FK, transitions, remboursements et preuves CI restent à lire. Source canonique unique par type de fait/produit/version ; le registre d'intégration interdit deux producteurs autoritaires pour un même fait.
## 3. CONFIG-01..09 — règle de configurabilité obligatoire
CONFIG-01 : aucune constante métier adaptable dans la logique, SQL, UI, worker, tests de production ou intégration. Paramètres à éditer par administrateur/délégataire habilité, tenant, organisation, produit, équipe, territoire, rôle ou segment selon type. Exemples NAXA (155 ventes, 20 prospects, 3/5 mois, 30 %, 7 collaborateurs) = modèles de configuration importables, jamais fallback silencieux. Aucun objectif obligatoire, règle de relance ou valeur de commission inventé si non configuré. L'état explicite CONFIGURATION_REQUISE n'est pas un zéro.
CONFIG-02 : catalogue de paramètres typés et validés (unités, devise, durée et unité calendaire, min/max, valeurs autorisées, dépendances), schemaVersion, policyId, version, tenantId, scope, validFrom/validTo, status draft/approved/published/retired, approbateur, raison et audit. Les valeurs métier modifiables incluent objectifs, KPI, périodes, jours ouvrés, congés, seuils, pondérations, taux, paliers, plafonds, arrondis, formules, hiérarchies, territoires, cycles, délais, SLA, relances, canaux, quotas, offres, devises, scoring, alertes, catalogues, formulaires, pipelines et permissions déléguables.
CONFIG-03 : résolution déterministe d'une version publiée à la date d'effet : tenant → organisation → sous-unité → affectation autorisée selon le type de règle ; dimensions produit/territoire/segment par priorité explicitement configurée. Rejeter égalité ambiguë, chevauchement et cycle ; interdiction de fallback inter-tenant. Un template système ne devient actif qu'après import/approbation tenant. Les secrets, contraintes de sécurité, isolation, exigences légales et intégrité ne sont pas des paramètres librement désactivables.
CONFIG-04 : cycle brouillon → simulation → validation → publication datée → retrait prospectif ; séparation auteur/approbateur pour impact financier/sensible ; rollback via nouvelle version, jamais suppression du journal. Contrôle de concurrence et cache invalidé par version. UI admin affiche valeur héritée, origine, impact et date d'effet, aperçus avant publication.
CONFIG-05 : chaque calcul consomme un snapshot explicite de politique résolue, dates, calendrier, faits canoniques, périmètre et source. Journal : policy_id/version, input_event_ids, calculation_version, période, résultat, unité/devise, date, état/fraîcheur et provenance ; version figée pour période clôturée, corrections via ajustement auditable. Simulation séparée de la paie et de la production.
CONFIG-06 : moteur de formules déclaratives typées (AST avec opérateurs whitelistés, validation dimensions, bornes et complexité, pas de eval/SQL arbitraire). Comptage distinct, somme, ratio, moyenne pondérée, min/max, seuils, comparaison, quantification et arrondis explicites. Nombres financiers en unités mineures/decimal, pas de flottants pour paie. Objectif zéro, division zéro, source absente/incomplète ou devise non conciliée → état non applicable/indisponible, jamais performance 0 automatique. Ratios consolidés via numérateur/dénominateur, objectifs additifs sans double comptage.
CONFIG-07 : jours ouvrés, fuseau et vacances sont paramètres de calendrier. Durées en jours, jours ouvrés, mois calendaires ou heures, jamais interchangeables. Cycle client paramétrable par produit et événement de référence : dernière activité significative OU échéance facturation selon règle, deux dimensions distinctes. Relances paramétrées par déclencheur, échéance, canal, séquence, fréquence max, consentement, escalade et règles stop. Déduplication, relecture avant émission, consentement et sécurité non contournables.
CONFIG-08 : profils de configuration par secteur, onboarding guidé, import/export versionnés, validation serveur, contrôle droits par type, réversibilité, audit. Aucune modification de code ou redéploiement pour changer les paramètres supportés. Si nouveau type de règle non supporté, évolution de moteur qualifiée, pas script arbitraire.
CONFIG-09 : recettes obligatoires, même jeu de faits avec deux tenants/politiques distincts : objectif 100 vs 200 et 80 faits → 80 % vs 40 % ; délai dormant 30 vs 90 jours et 45 jours écoulés → dormant vs non dormant (si les autres conditions le permettent) ; poids 70/30 vs 30/70 ; taux commission 5 % vs 10 % ; calendrier différent ; publication future, clôture historique immuable, chevauchement rejeté, conflit de priorité, configuration absente, accès hors tenant refusé, formule invalide, arrondi, date limite, changement de consentement, aucun envoi doublon. Ces cas sont spécifiés, PAS exécutés.
## 4. Dictionnaire KPI initial (formules sous politique versionnée)
| KPI | Source/unité | Formule / garde |
|---|---|---|
| Prospects qualifiés | lead.qualified, personne/organisation distincte selon règle | count distinct, qualification et périmètre paramétrés |
| Activités | activity.completed, événements distincts | count type filtré ; déclaré et validé séparés |
| Ventes confirmées | sale.confirmed produit, preuve canonique | count distinct transaction/opportunité selon politique ; annulations ajustées ; jamais crm déclaré |
| Activations payées | subscription.first_paid_activation | count distinct compte+produit ; pas renouvellement |
| Renouvellements | subscription.renewed | count période unique ; pas double première vente |
| CA confirmé / encaissement | invoice.confirmed / payment.confirmed | somme devise et période, avoir/remboursement distinct ; CA et cash séparés |
| Marge | CA moins coûts canoniques | coût absent = indisponible ; devise explicite |
| Taux réalisation | fait, target_assignment snapshot | réalisé/cible si KPI croissant/cible >0, sens configurable ; ratio consolidé pondéré |
| Rythme requis | cible, réalisé, calendrier | max(cible-réalisé,0)/jours ouvrés restants ; période close = non applicable |
| Conversion | cohorte prospects → ventes | distincts convertis/distincts éligibles ; dates et fenêtre définies |
| Rétention / churn | cohortes client initiales et états | clients conservés/perdus sur cohorte éligible, politique d'activité explicite |
| Réactivation | client.reactivated | count transition confirmée et unique |
| SLA relances/tickets | task, ticket, policy | à temps/éligibles ; délai calculé selon calendrier |
| Score multicritère | KPI normalisés + poids | somme poids=100%, politique données manquantes ; pas RH automatique |
| Commission | commission_ledger, vente éligible et barème | règles versionnées, seuils/paliers/prorata, arrondis, annulations et validation finance |
## 5. Contrats de données proposés
EventEnvelope : event_id, source_system, source_event_id, source_version, tenant_id, organization_id, subject_id, product_id, event_type, occurred_at, received_at, schema_version, correlation_id, provenance, minimal_payload. Unique (tenant_id, source_system, source_event_id, event_type), validation identité et scopes, authentification transport, outbox idempotente, compensation liée à événement original ; ne pas déduire confirmation d'un champ de nom non vérifié. Faits financiers immuables et autorité source vérifiée.
PolicyVersion : tenant, type, scope, dimensions, version, effective interval, typed payload, state, approver, hash, audit. CalculationSnapshot : policy refs, input fact refs, as_of, period, calendar_version, engine_version, result and status. Contrats à implémenter après gate B0, tests sur replay local avant production.
## 6. Prochaine action et rôle
B0.2 acquis : catalogues et ACL SELECT limités, sources candidates, règle de paramétrage et dictionnaire initial. B0 toujours PARTIEL : replay global non accessible, audit exhaustif des sources/CI, FK/RPC et RLS/permissions non achevé, pas de tests NAXA 360.
B0.3 : Principal Configuration Platform & Domain Architect (rôle directeur), spécialiste moteur déclaratif, versionnement temporel, multi-tenant et calcul déterministe ; Principal IAM/RLS Architect pour frontière serveur, Principal RevOps Engineer pour validation formules, QA Architect pour tests. Produire contrats atomiques de configuration/hiérarchie/événements, matrice d'acceptation, architecture isolée et recettes locales ; vérifier avant de modifier le socle. Paralléliser la cartographie source manquante et les contrats sans données métier. Pas de migrations ni production.
