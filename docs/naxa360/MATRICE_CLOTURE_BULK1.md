# NAXA 360 — Matrice de couverture BULK 1 et dépendances transversales
Date 09/12/2026. Mandat directeur : Principal Enterprise Requirements & Functional Qualification Architect.
Baseline : CDC V1.0 + CONFIG-01..09 du contrat B0.2. Révision de référence contrôlée : 4794d826bac7983aa69c0fc71717fbbd4396706a. Campagne [48322582228](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48322582228) : 10/10 jobs success, dont domain 148368855993 (marqueur NAXA360_BUSINESS_CORE_PASS 43 et les sept scénarios A/B métier PASS). La preuve CI porte sur les suites de référence exécutées, pas sur l'intégralité de chaque exigence ni sur la production. La révision documentaire 41f3386b2211cde50b0507deba2165af2c032556 n'est pas le SHA métier du run.
## Règles
P = acquis partiels en référence, pas de conformité intégrale. O = lacune majeure sans preuve suffisante identifiée. V = vérifié intégralement uniquement sur preuve atomique et acceptation explicite (aucun V ici). Les jobs cités sont des pistes de preuve pour l'acquis partiel, pas des assertions exhaustives. Les quatre BULK directeurs : 1 métier/configuration, 2 raccordements/automatisation, 3 IA/UX, 4 qualification/sécurité/livraison. Un même ID peut traverser plusieurs BULK ; aucun transfert ne supprime le besoin métier. Les paragraphes composites sont inventoriés au niveau de leur identifiant, pas décomposés en toutes leurs assertions atomiques. Une ligne par ID ne vaut pas recette exhaustive.
## Couverture des identifiants
60/60 identifiants inventoriés sans doublon ; 58 P, 2 O, 0 V. 46 identifiants touchent directement le BULK 1, parfois avec dépendances. Aucune clôture globale.
| ID | Statut | BULK directeur | Jobs de référence | Acquis | Reste et critère de sortie |
|---|---|---|---|---|---|
| CONFIG-01 | P | 1 | domain | Politiques versionnées et catalogues | Inventorier chaque constante adaptable et prouver changement sans redéploiement |
| CONFIG-02 | P | 1 | domain | Validation typée et publication indépendante | Catalogue transversal avec unités, dépendances, date effet, propriétaire et retrait |
| CONFIG-03 | P | 1 | domain,api-postgres-reference | Résolution de politique et contrôles de périmètre | Priorités de toutes dimensions et chevauchements pour tous studios |
| CONFIG-04 | P | 1 | provenance-reference | Simulation/publication des objectifs ; candidat restauration en brouillon | Restauration en brouillon qualifiée (48326197683), aperçu de différences qualifié en référence (48327419286) ; candidat simulation formule déclarative ; simulation/rollback complet et audit de chaque type |
| CONFIG-05 | P | 1,2 | provenance-reference,sales-vertical | Projection et objectifs publiés | Snapshot canonique de tous KPI, périodes closes et ajustements |
| CONFIG-06 | P | 1 | domain | Calculs déterministes, ratios et commissions | AST borné avec unités et simulation qualifiés (48339220752) ; raccord effectif aux moteurs |
| CONFIG-07 | P | 1,2 | domain,workflow-reference | Calendriers SLA, rythme et relances | Fuseaux, congés, mois calendaires, fréquence et règles stop complètes |
| CONFIG-08 | P | 1 | collect-browser | Import XLSX Form Studio et politiques | Profils secteur, import/export configuration transversal et réversibilité |
| CONFIG-09 | P | 1,4 | domain,api-postgres-reference | Tests de calcul, rôles et version | Matrice complète deux tenants, calendrier, rollback et non-duplication |
| ORG-01 | P | 1 | domain,provenance-reference | Plan arbre, délégations CRM ; candidat affectations temporelles et lien examen | Affectations qualifiées (48326197683), concordance cascade qualifiée (48330887536) ; candidat génération/approbation de cohorte ; provisionnement source/IAM, matriciel et 2/10 niveaux |
| ORG-02 | P | 1,2 | domain,crm-reference | Cockpit personnel, agenda et portefeuille | Itinéraires, rapports terrain et auto-évaluation |
| ORG-03 | P | 1 | domain,provenance-reference | Cockpit superviseur, coaching et alertes | Validation rapports terrain, absences, distribution et comparaison complète |
| ORG-04 | P | 1,2 | provenance-reference | Cascade et cockpit responsable | Arbitrage capacité, rentabilité et supervision réelle |
| ORG-05 | P | 1,2 | provenance-reference | Enveloppes, publication et cockpit directeur | Drill-down jusqu'à événement source, stratégie et délégations générales |
| ORG-06 | P | 1,4 | api-postgres-reference,provenance-reference | RBAC, droits objets et KYC séparé | Rôles complémentaires, ABAC organisation et matrice négative complète |
| ORG-07 | P | 1,2 | provenance-reference | Portail client, partage et demande renouvellement | Factures source, enquête ; retrait marketing et demandes de droits qualifiés en référence (48328193252), traitement effectif à qualifier |
| PERF-01 | P | 1,2 | domain,provenance-reference | KPI configurés, politique et aperçu | Catalogue complet unités, sens, formule, sources, fréquence et KPI moyens |
| PERF-02 | P | 1 | provenance-reference | Enveloppes, simulation, approbation et publication | Accusé réception, toutes périodes et dimensions, révision/clôture intégrales |
| PERF-03 | P | 1 | provenance-reference | Cascade additive et allocation proportionnelle | Capacité, potentiel, absences et mutation à mi-période |
| PERF-04 | P | 1,2 | domain,sales-vertical | Rythme, restant et ratios sur projection | Cohortes conversion, provenance native et confiance |
| PERF-05 | P | 1 | domain | Calcul pondéré, coaching ; scorecard déclarée et contestation qualifiées en référence (48325795517) | Scorecard déclarée qualifiée ; candidat aperçu KPI source ; observation source persistante qualifiée en référence (48329283559) ; observation atomique avec provenance qualifiée en référence (48339703441), certification indépendante, entretiens et plans d'amélioration complets |
| PERF-06 | P | 1,3 | provenance-reference | Cockpits et rapports | Douze vues, filtres sauvegardés, cartes et drill-down |
| PERF-07 | P | 1,3 | domain | Scénarios linéaires et alertes acquittables | Pipeline pondéré, saisonnalité, backtests et incertitude |
| PERF-08 | P | 1,2 | domain,sales-vertical | Politiques objectifs et commission sans barème universel | Réconciliation barème NAXA et faits natifs avant usage paie |
| CRM-01 | P | 1 | domain,provenance-reference | Fiches, contacts, fusion réversible, partage | Sites et relations qualifiés en référence (48327419286) ; détection doublons et préférences complètes |
| CRM-02 | P | 1,2 | crm-reference,domain | Prospect natif, pipeline, scoring et territoire | Enrichissement opportunité native qualifié en référence (48329604507) ; round-robin, SLA prospect ; agrégat portefeuille enrichi qualifié (48339220752), couverture globale restante |
| CRM-03 | P | 1,2 | sales-vertical,domain | Chaîne de référence LOYABLE et onboarding | Cycle B2B crédit, autres modèles, activation et réactivation natives |
| CRM-04 | P | 1,2 | domain,provenance-reference | Timeline contacts, notes, tâches et qualifications | Historique omnicanal, multi-sites/produits, facturation et filtres |
| CRM-05 | P | 1,2 | domain,provenance-reference | Catalogue, devis versionné, documents et suggestions ; remise avec approbation qualifiée en référence (48325795517) | Qualification candidat, remise universelle, échéancier candidat non facturant, devis fiscal configuré qualifié en référence (48330122660) ; facturation officielle, signature et éligibilité |
| CRM-06 | P | 1,2 | domain,provenance-reference | Audience consentie et tâches marketing | Import/export portefeuille CSV qualifié (48327419286) ; campagnes autonomes, leads web, funnel, ROI et activités CSV |
| FIELD-01 | P | 1,3 | collect-reference,collect-browser | Formulaires versionnés, règles et XLSX partiel | Répétitions, médias, signature, QR, calculs, XLSForm et Kobo |
| FIELD-02 | P | 3,4 | collect-reference,collect-browser | File chiffrée Web et idempotence | Android natif, pièces reprises, conflits, pertes réseau réelles |
| FIELD-03 | P | 1,3 | domain,collect-browser | Agenda et collecte GPS ponctuelle | Tournées, zones, preuves photo et rapport journalier |
| FIELD-04 | P | 1,2 | crm-reference,collect-reference | Mapping collecte vers prospect/opportunité ; rapport déclaré et examen qualifiés en référence (48325795517) | Rapport déclaré qualifié ; candidat lecture des déclarations acceptées Smart Collect ; liaison persistante et exigence à l'examen qualifiées en référence (48329283559) ; mapping ticket/activité et export |
| AUTO-01 | P | 1,2 | workflow-reference | Outbox, planificateur et retry de référence | Événements génériques, branches, règles calendaires et worker exploité |
| AUTO-02 | P | 1,2 | workflow-reference,domain | Relances cycle client et tâches | Déclencheurs de tous objets, séquences, fréquence et arrêt transversal |
| AUTO-03 | P | 1,2 | domain,workflow-reference | États actif/dormant/inactif et santé | Réactivation confirmée, mois calendaires, autres états et faits réels |
| AUTO-04 | P | 1,2 | workflow-reference | Planification dormant et inactif | Pré-alertes, SLA réactivation, canaux autorisés et source de confirmation |
| AUTO-05 | P | 2 | workflow-reference | Outbox et simulation fournisseur | Fournisseurs réels, préférences multicanales, quotas, quiet hours, webhooks |
| AUTO-06 | P | 1,2 | domain | Alertes de performance, SLA et escalade manuelle | Autres déclencheurs KYC/sync/CRM et notification réelle |
| AUTO-07 | P | 1,2 | domain,provenance-reference | Onboarding, satisfaction, santé trois facteurs | Usage, paiements, support, NPS, cohortes et réactivation |
| AUTO-08 | P | 2,4 | workflow-reference | Idempotence, retry, annulation et consentement | Matrice complète fournisseurs, rollback et métriques de livraison |
| REV-01 | P | 1,2 | sales-vertical,provenance-reference | Projection vente et corrections | Prévu/facturé/encaissé distincts, MRR/ARR, marge, FX, taxes |
| REV-02 | P | 1,2 | domain,provenance-reference | Paliers, allocation, régularisation et contestation | Payé et rapprochement réel, règles supervision et récurrence exhaustives |
| SUP-01 | P | 1,2 | domain,provenance-reference | Tickets, SLA, FAQ et réouverture | Pièces, enquête ticket, files avancées et WIDEMEET |
| SUP-02 | P | 1,2 | domain,provenance-reference | Devis, KYC déclaré, PDF privé, coaching, revue conservation | Stockage hébergé, modèles, suppression gouvernée, factures et canaux |
| IA-01 | P | 3 | domain | Deux aides déterministes sur huit | Huit assistants complets, provenance et évaluation |
| IA-02 | P | 3 | domain | Scénarios et règles explicables | Modèle sécurisé, redaction, quotas, feedback et évaluations |
| IA-03 | O | 3,4 | — | Aucune campagne de mesure IA complète identifiée | Baselines, backtests, précision, coûts et seuils |
| ARCH-01 | P | 2,3,4 | api-postgres-reference | Modules et API de référence | Architecture hébergée, Android, isolation opérationnelle |
| ARCH-02 | P | 1,2 | postgres-reference,provenance-reference | Schémas de référence et agrégat métier | Entités restantes, contraintes, index et migrations de production |
| ARCH-03 | P | 2 | api-reference,workflow-reference | API signées et idempotence | Contrats complets, webhooks, compensation et fraîcheur native |
| ARCH-04 | P | 2 | sales-vertical | Séparation source/CRM et replay LOYABLE | Identité commune et mandat My NAXA, sources natives |
| ARCH-05 | P | 2 | sales-vertical | Replay LOYABLE et diagnostic prospect | Contrat et preuve hébergée pour chaque connecteur |
| ARCH-06 | P | 1,2,3 | — | Registre de récupération et réemploi attesté par livraisons | Audit branches actives, licences, compatibilité et preuves de réutilisation |
| SEC-01 | P | 2,4 | api-postgres-reference,provenance-reference | RLS, sessions signées, grants et pièces privées | Identité hébergée, MFA risque, rotation, ACL et tests de sécurité |
| SEC-02 | P | 1,4 | domain,provenance-reference | Consentements, revue de rétention et minimisation | Candidat demandes de droits et retrait marketing ; examen indépendant du traitement déclaré qualifié en référence (48330331312) ; traitement externe effectif, suppression, politique légale et résidence |
| UX-01 | P | 3 | collect-browser,crm-reference | Panneaux Web et parcours navigateur | Navigation 24 modules, FR/EN/AR RTL, WCAG, mobile et identité |
| NFR-01 | O | 4 | — | Aucun benchmark hébergé probant identifié | Charge p95, RPO/RTO, restauration, quotas, observabilité |
| NFR-02 | P | 4 | domain,collect-browser,provenance-reference | CI de référence 10 jobs | Android réel, charge, sécurité, langues, rollback et smoke hébergé |
## Catalogue des modules (24/24 inventoriés, tous incomplets)
| N° | Module | Exigences liées | Reste principal |
|---|---|---|---|
| 01 | Executive Cockpit | PERF-04,06,ORG-05 | Vues et sources complètes |
| 02 | Sales Performance | PERF-01..08 | Scorecards et couverture KPI |
| 03 | Field Force | FIELD-03,04,ORG-02,03 | Rapports, tournées, validation |
| 04 | Smart Collect | FIELD-01..04 | Types avancés et média |
| 05 | Prospect Intelligence | CRM-02 | Attributs, SLA, round-robin |
| 06 | Customer 360 | CRM-01,04 | Relations, timeline complète |
| 07 | Sales Pipeline | CRM-02,03 | Attributs et cycles B2B |
| 08 | Territory Management | ORG-01,CRM-02,FIELD-03 | Affectations et cartographie |
| 09 | Revenue Management | REV-01 | MRR, ARR, marge, FX |
| 10 | Commission Engine | REV-02 | Rapprochement et règles restantes |
| 11 | Customer Success | AUTO-07 | Adoption et NPS |
| 12 | Retention Intelligence | AUTO-03,04,07 | Réactivation confirmée |
| 13 | Marketing Automation | CRM-06,AUTO-01,05 | Campagnes et ROI |
| 14 | Customer Support | SUP-01 | Enquête et pièces |
| 15 | Omnichannel | AUTO-05,SUP-01 | Canaux réels |
| 16 | Product Intelligence | REV-01,AUTO-07,PERF-06 | Conversion, marge et objections |
| 17 | Workflow Studio | AUTO-01..08 | Déclencheurs génériques |
| 18 | KYC & Compliance | ORG-06,SEC-02,SUP-02 | Candidat contrat source obligatoire ; fournisseur KYC et pièces réelles à vérifier |
| 19 | Document Center | SUP-02,CRM-05 | Modèles et cycle de conservation |
| 20 | Training & Coaching | PERF-05,SUP-02 | Parcours et évaluation complète |
| 21 | Business Intelligence | PERF-01,04,06,07 | Agrégats et vues |
| 22 | AI Copilot | IA-01..03 | Huit assistants et évaluations |
| 23 | Integration Hub | ARCH-03..06 | Connecteurs réels |
| 24 | Administration & Governance | CONFIG-01..09,ORG-01,06,SEC-01,02 | Paramètres et droits exhaustifs |
## Catalogue des studios (10/10 inventoriés, tous incomplets)
| Studio | Exigences liées | Reste principal |
|---|---|---|
| Performance | PERF-01..08 | Catalogue KPI complet, scorecards et simulation |
| Organization | ORG-01,06 | Arbre actif, postes et historique |
| Dashboard | PERF-06,UX-01 | Éditeur graphique et drill-down |
| Form | FIELD-01..04 | Types complexes, médias et XLSForm |
| Commission | REV-02 | Barèmes et rapprochement |
| Workflow | AUTO-01..08 | Générique, événementiel et fournisseurs |
| Report | PERF-06,SUP-02 | Filtres, métriques, diffusion |
| Territory | CRM-02,FIELD-03 | Cartographie et optimisation |
| AI | IA-01..03 | Configuration des assistants, sécurité, métriques |
| Integration | ARCH-03..06 | Mappings, autorisations, connecteurs |
## Assistants (8/8 inventoriés)
| Assistant | Acquis | Reste |
|---|---|---|
| Sales Coach | Aucun assistant complet prouvé | Assistant spécialisé, provenance, évaluation et sécurité |
| Field Intelligence | Aucun assistant complet prouvé | Assistant spécialisé, provenance, évaluation et sécurité |
| Customer Intelligence | Aide déterministe de référence | Assistant spécialisé, provenance, évaluation et sécurité |
| Retention Agent | Aide déterministe de référence | Assistant spécialisé, provenance, évaluation et sécurité |
| Revenue Analyst | Aucun assistant complet prouvé | Assistant spécialisé, provenance, évaluation et sécurité |
| Compliance Agent | Aucun assistant complet prouvé | Assistant spécialisé, provenance, évaluation et sécurité |
| Support Copilot | Aucun assistant complet prouvé | Assistant spécialisé, provenance, évaluation et sécurité |
| Executive Intelligence | Aucun assistant complet prouvé | Assistant spécialisé, provenance, évaluation et sécurité |
## Obligations non numérotées
- Vision : sept piliers, douze axes, tenant SaaS autonome, FR/EN/AR RTL et multidevise — à prouver via modules, UX et configuration.
- Section 12 : onboarding tenant, essais, offres, droits/quotas, facturation, upgrade/downgrade, export/réversibilité, fermeture, documentation et formation : BULK 1 (fonctionnel), 2 (raccordement), 4 (commercialisation). Tarifs et SLA non validés, aucun GO.
- Section 13 : les douze portes B0..B11 de la baseline restent requises, pas de changement de périmètre. Pas de déploiement, migration, APK, message réel ou opération financière sans mandat.
- Section 14 : arbitrages barèmes, identité, fournisseurs/budgets, tarifs/SLA, charte, réglementation à maintenir ouverts.
## Plan de levée du BULK 1
1. ORG-01/03 et FIELD-03/04 : organisation active et validation des rapports terrain ; réutiliser Smart Collect, agenda, droits scoped, cascade, et audit des rapports My NAXA. Tester changement de manager, révocation et refus auto-approbation.
2. PERF-05 : scorecards commerciales, auto-évaluation, validation indépendante, contestation et plan d'amélioration ; consommer le calcul pondéré et coaching, aucun effet RH automatique.
3. CRM-05/REV-01/02 : catalogue et remises approuvées, contrat récurrent, prévisions de revenu ; distinguer déclaration, facturation et encaissement canonique.
4. CONFIG-01..09, PERF-01/02/06, FIELD-01 : compléter les paramètres, types et simulations des studios ; inventaire atomique des exigences et preuves positives/négatives.
5. CRM-01/02/04/06, SUP-01/02, ORG-07 : compléter relations, pipeline, timeline, imports/exports, consentements, portail, support et documents. KYC : vérification de pièces et séparation activation à raccorder sans données sensibles dans dépôt.
6. Décomposer chaque ligne composite en critères atomiques et prouver chacun au SHA exact. Toute dépendance BULK 2/3/4 non satisfaite reste explicite, pas de bascule V ni de clôture artificielle.
## Références de preuve
Workflow .github/workflows/naxa360-domain.yml : jobs domain (business-core, domain, portefeuille et extension, pilotage et produit), provenance-reference (business-reference, navigateur, projection et cascade), crm-reference (pipeline/prospect signés et navigateur), collect-reference et collect-browser (Smart Collect, Form Studio), workflow-reference (worker, publication, activation et scheduler), sales-vertical (replay LOYABLE et vente), postgres-reference, api-reference, api-postgres-reference. Les jobs ci-dessus sont vérifiés au run indiqué. Registre transversal et continuité conservent les preuves antérieures.
## Décision
Matrice de couverture au niveau des IDs constituée. BULK 1 NON CLÔTURÉ, NO GO commercial maintenu. Aucun autre produit, aucun déploiement.

## Relevé C+D — 09/12/2026
Pass C aa70dc22b3952d34559df3ab01eb449ff654aca2 : 48325795517, 10/10 jobs success ; log domain 148380398711 vérifié PASS staff field review, declared commercial scorecard, discount requires governed catalogue ; NAXA360_BUSINESS_CORE_PASS 46. Pass D 249ce0165fff978596a90736ee1850700935a828 : 48326197683, 5/10 jobs success, 0 failure au relevé ; domain completed/success. Six constructions, six nouvelles recettes composites, dix fichiers distincts (code, tests et documentation). Matrice actualisée avec acquis C qualifiés en référence et D qualifié domaine, campagne globale à confirmer si non complète. Preuves https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48325795517 et https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48326197683. Résiduels explicites : organigramme et source de projection/IAM, rapports Smart Collect natifs, scorecards sur faits certifiés et entretien, taxes et facturation, complétude CRM (sites/relations, opportunités et import/export), portail/support, KYC source, simulations/paramètres des studios et critères atomiques de la baseline. Ne pas confondre six nouvelles constructions avec conformité intégrale des exigences. BULK 1 non clos ; aucune autre application, aucune fusion main ni production.


### 09/12/2026 — BULK 1 passe E : multisites, relations, portefeuille CSV et aperçu studio
Contrôle 48326197683 : 10/10 jobs success ; domain 148381857104 log vérifié PASS affectations, récurrence et restauration, NAXA360_BUSINESS_CORE_PASS 49 et traçabilité 60 IDs/24 modules/10 studios/8 assistants. PR #8 non fusionnée et conflit de fusion signalé. R : agrégat CRM scoped, politiques, timeline, garde de rejeu, UI. C : catalogue publié des types de sites et relations ; création/édition/désactivation historisée, accès aux deux extrémités de relation avant lecture/mutation/rejeu, aucun transfert de droits ; export portefeuille CSV paginé et neutralisation formules, import CSV borné et atomique création uniquement (déduplication ID/source, propriétaire courant, contrôle rejeu après transfert), UI fichier ; aperçu de différence de configuration brouillon/publiée, validation schéma, sans effet ni publication. Trois recettes composites ajoutées. Limites : import sans mise à jour ni activités, export UI texte copiable paginé, sites sans géocodage, relations sans remapping source, aperçu non simulation métier ; pas de couverture intégrale CRM/CONFIG ni de production. BULK 1 reste partiel. Aucun autre produit modifié.


### 09/12/2026 — BULK 1 passe F : raccordements aux faits de référence
R : Smart Collect PostgreSQL collect_submission et RLS collect_device/collect_grant, catalogue KPI et loadCockpit, politiques versionnées. C : port SQL lecture uniquement, transaction repeatable read, compte personnel des déclarations acceptées sur formulaire/version/produit/période, reçu à date de connaissance, droit source courant, absence explicite de couverture/aucun zéro fictif, sans payload ni identité d'autres acteurs. Rapport source configuré, lecture UI/API. Score preview sur KPI target personnels autorisés, poids et normalisation plafonnée configurés, calcul exact, références politique, indépendance des lectures affichée, aucune décision RH et non scorecard certifiée persistante. Deux recettes domaine et deux contrôles verticaux PostgreSQL (avant/après révocation). Limites : ports à provisionner dans déploiement, rapport pas encore fusionné automatiquement dans soumission/validation staff-review, score preview sans snapshot atomique et sans lien persistant à scorecard, couverture sources partielles, absence de données pas preuve d'absence d'activité. BULK 1 reste incomplet : opportunités avancées, intégration organisation/projection, facturation, KYC et portail complets, autres studios et critères atomiques. Aucun autre produit ni production.


### 09/12/2026 — BULK 1 passe G : autonomie client et retrait marketing
R : portail signé séparé et grants, consentement marketing canonique, file de demandes support. C : projection des préférences propres au client, retrait explicite par produit (révision, preuve de la demande et journal), vérification avant rejeu et blocage conservateur d'une réactivation par simple déclaration staff après retrait client ; demandes d'accès, correction, suppression et portabilité typées et dédupliquées, sans données sensibles libres, sans mutation/effacement automatique. UI portail et recette verticale signée PostgreSQL (refus falsification, rejeu, révocation). Limites : traitement des droits par circuit support, non attestation juridique ni suppression automatique ; opt-in client ultérieur nécessite workflow dédié, blocage prudent ; aucun envoi marketing réel. BULK 1 non clos : autres écarts de la matrice, notamment opportunités, facturation native, KYC source et couverture atomique des studios. Aucun autre produit ni production.


### 09/12/2026 — bilan de complétude BULK 1, passes E+F+G
E (14d97e3be6474a1b9bda3b28f4ae71cb9cb7d24b), campagne 48327419286 10/10 jobs success. F (9642a929f6d836906637253e4d96ddf889628ac2), 48327868902 10/10 success, 0 failure au relevé ; journal domain 148387823516 vérifié PASS field source report et source score, NAXA360_BUSINESS_CORE_PASS 54. G (20bc2028efd897eeab1c00969cb6f4150695d659), 48328193252 1/10 success, 0 failure au relevé. Trois commits métier, huit nouveaux scénarios composites (cinq domaine et trois verticaux), 14 fichiers distincts. Preuves https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48327419286 ; https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48327868902 ; https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48328193252. Matrice révisée avec éléments E/F/G et acquis C/D. Statut BULK 1 NON CLÔTURÉ, pas de pourcentage artificiel : restent notamment enrichissement pipeline, intégration persistante des rapports/scores, organisation/projection, fiscalité et facturation natives, pièces KYC vérifiées, traitement effectif des droits, activités CSV, simulation métier et couverture atomique CONFIG/CDC. Aucun déploiement, aucune fusion main (conflit PR #8 au dernier contrôle), aucune autre application modifiée. Les campagnes portent sur leurs SHA métier respectifs et non sur le commit documentaire ultérieur.


### 09/12/2026 — BULK 1 passe H : preuve source persistante et examen
Contrôle direct G 48328193252 : 10/10 jobs success. Construction : politique versionnée staff-evidence-binding associant un rapport/scorecard à une règle source publiée, observation lue côté serveur par le sujet autorisé, persistée dans le dossier avec provenance, horodatage et révision ; exigence de présence configurable à l'acceptation indépendante ; correction invalide la preuve courante et conserve son historique. Port Smart Collect et KPI existants réutilisés, aucune valeur source saisie par le client, comparaison score déclaré/source sans confusion, absence explicite de certification atomique ou effet RH. UI/API et deux recettes domaine. Limites : rattachement aux observations de référence, pas de snapshot certifié multi-sources ni qualification hébergée ; politique source active au moment de l'acceptation, historique conservé. Pas de déclaration de clôture complète, pas d'autre produit ni déploiement.


### 09/12/2026 — BULK 1 passe I : enrichissement du pipeline natif
R : tables crm_prospect/crm_opportunity et grants/RLS, lien natif CRM existant, arrondi BigInt et politiques versionnées. C : port lecture SQL de l'opportunité avec contrôle tenant/prospect/produit/acteur/grants actuels ; configuration des probabilités par étape, motif de perte, devise, horizon ; montant déclaré, date de clôture, prochaine action, motif, révisions native et locale, historique ; aperçu pondéré avec suppression du calcul si donnée périmée ou étape terminale, jamais vente confirmée ni transition parallèle. UI/API et une recette domaine + deux contrôles verticaux avant/après révocation. Limites : pas de changement d'étape depuis cette fiche, pas de forecast agrégé, pas de conversion native en revenu, port à provisionner. BULK 1 non clos, qualification à confirmer. Aucun autre produit ni déploiement.


### 09/12/2026 — BULK 1 passe J : fiscalité configurée et traitement gouverné des droits
R : catalogue publié, devis, arrondi BigInt, portail et file support, droits objets. C : politique fiscale par article, taux configurable et explicitement non légal attesté, base/taxe/total calculés serveur par ligne, devis brouillon avec lignes de taxe et provenance ; simulation de brouillon limitée aux acteurs documents + configuration, création seulement depuis politique publiée. Circuit droits données : proposition support sur périmètre scoped, référence déclarée du traitement externe, validation indépendante par nouveau rôle privacy-review avec grant objet, retour/correction, clôture et réponse client après validation ; interdiction de clôture générique d'une demande privacy ; aucun effacement automatique, preuve déclarée non attestation légale. UI/API, deux recettes domaine. Limites : aucune facture fiscale officielle ni raccord facturation réelle, taux métier à arbitrer, aucun traitement externe exécuté, rôle à provisionner et migration hébergée non effectuée. KYC source réelle et projections organisationnelles restent à intégrer, couverture atomique incomplète. Aucun autre produit ni déploiement.


### 09/12/2026 — contre-audit confidentialité passe J
Projection support générique : suppression des champs internes privacyProposal/privacyReview/privacyHistory/privacyRevision ; seule vue privacyCases avec grant scoped expose les références internes. Refus de clôture générique privacy avant journal de rejeu. Ajout recette HTTP signée/PostgreSQL en workspace scoped : rôle/grant, auto-approbation, refus bypass, visibilité client et révocation avant rejeu. Qualification du correctif à confirmer. Aucun traitement de données réel ni migration hébergée.


### 09/12/2026 — BULK 1 passe K : KYC source obligatoire
R : KYC scoped, rôles soumission/examen et politique publiée, référence de pièce. C : mode configurable source-required, port serveur kycEvidence, approbation interdite si source absente/non vérifiée/hors tenant/workspace/fiche/produit/dossier/type/référence ou expirée ; attestation minimale persistée, durée d'approbation plafonnée par validité de toutes les preuves, classification explicite des anciennes approbations déclaratives. Une recette domaine avec port synthétique de référence. UI/API/port réutilisable. Limites : aucun fournisseur d'attestation KYC ni pièce réelle identifié/provisionné, mode source-required demeure bloquant sans intégration ; aucun contrôle biométrique ni activation automatique. Ne pas assimiler la qualification du port à la vérification de documents réels. BULK 1 reste non clôturé. Aucun autre produit ni déploiement.


### 09/12/2026 — BULK 1 passe L : concordance organisation/projection
R : plan et affectations temporelles, rôle courant serveur, cascade autorisée repeatable read. C : politique publiée reliant affectations, unité racine, produit et profil ; contrôle d'affectation du demandeur à date et maintenant, lecture cascade native sans élargir les droits, concordance exhaustive des unités/commerciaux/parents et périmètre des politiques de calcul, rejet des périodes instables, incohérences explicites, restitution agrégée uniquement si concordance. UI/API et une recette domaine. Limites : contrôle de concordance, pas d'écriture/activation IAM ni génération des cohortes, pas de gestion matricielle ou mutation intra-période ; source hébergée non qualifiée. BULK 1 toujours partiel. Aucun autre produit, ni fusion, ni production.


### 09/12/2026 — bilan H à L, résiduels BULK 1
G 48328193252 confirmé 10/10 success. Six commits métier H, I, J, correctif J, K, L, 18 fichiers distincts, dix nouveaux scénarios composites (sept domaine et trois verticaux). Contrôle direct CI au relevé :
- H preuves persistantes : SHA 4e16861ac5c35c383b9483a4c0d16f3e224a2deb, [48329283559](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48329283559) 10/10 success, 0 failure ; domain completed/success.
- I pipeline natif : SHA 057522e182d2cc221e73f16f1831c17cd391eafa, [48329604507](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48329604507) 10/10 success, 0 failure ; domain completed/success.
- J devis fiscal et droits : SHA c5f0d962f80f867c758a4b0ed35c5916d06f4867, [48330122660](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48330122660) 10/10 success, 0 failure ; domain completed/success.
- J contre-audit confidentialité : SHA 7f48f45e3fda8ed46586ba6b6ccf4f90a7c690f9, [48330331312](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48330331312) 10/10 success, 0 failure ; domain completed/success.
- K source KYC obligatoire : SHA 87d0c2bcd0d4be1f39a959aff549e94d9fbe63ac, [48330578704](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48330578704) 10/10 success, 0 failure ; domain completed/success.
- L concordance organisation : SHA b78a5d10c6a6d0ef5a75d301d0bd437ccc603169, [48330887536](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48330887536) 7/10 success, 0 failure ; domain completed/success.
Dernier journal domaine vert 148398745240 : NAXA360_BUSINESS_CORE_PASS 61. Matrice actualisée. Les sept résiduels ont reçu des extensions : liaison source persistante (H), enrichissement opportunité (I), estimation fiscale et simulation de brouillon (J), traitement gouverné des droits (J), contrat KYC fail-closed (K), concordance organisation/projection (L). Restent explicitement : fournisseur KYC et preuves réelles, facturation native et règles fiscales validées, traitement externe réel des droits, activation IAM et génération de cohortes/matriciel/mutations en cours de période, forecast pipeline agrégé, scorecard certifiée atomique et intégration hébergée, simulation générale des studios et décomposition/recette atomique de la baseline. Les sources réelles ne sont pas remplacées par les fixtures. BULK 1 NON CLÔTURÉ, 100 % métier non démontré, NO GO commercial. PR #8 non fusionnée (conflit signalé au contrôle précédent), branche préservée sans force-push. Aucun autre produit ni production.


### 09/12/2026 — BULK 1 passe M : agrégat pipeline et moteur de formules
Contrôle L 48330887536 confirmé 10/10 jobs success (60/60 cumul H–L), continuité/matrice/registre relus au SHA 8bd5de9a546022e22ad1938db30ed4252d0d8568. Construction : agrégat des opportunités enrichies visibles scoped, relecture native de chaque candidat, refus de total partiel si source interdite/périmée, exclusion terminales et échéances dépassées, ventilation par étape, limite de 50 candidats, arrondi par opportunité et absence de couverture globale explicite. Studio formule déclarative bornée (16 entrées, 64 nœuds, 12 niveaux, entiers exacts, unités, opérations arithmétiques autorisées, rejet division zéro, simulations brouillon/publié sans effet), politique versionnée et approbation indépendante existantes. UI/API, deux recettes domaine. Limites : lectures pipeline indépendantes et uniquement portefeuille enrichi, pas agrégat de tout le pipeline natif ni prévision statistique ; formules simulées sur valeurs déclarées, non branchées sur tous les moteurs ni simulation de chaque studio. Reste KYC réel/facturation/traitement externe droits/activation IAM et cohortes/score atomique/recette exhaustive ; BULK 1 non clôturé. Maintien branche PR #8 non fusionnée pour préserver les candidats, écart à AGENTS.md main-only préexistant. Aucun autre produit, déploiement ni migration.


### 09/12/2026 — BULK 1 passe N : score source atomique en PostgreSQL
R : createReferenceRepository.withTransaction (serializable), API calcul signée privée, projection canonique et références factIds, score-source-preview et liaison staff-review. C : option de politique consistency=atomic-required ; port de lecture par lot utilisant une seule transaction existante, contrôle du même rôle pour toutes requêtes, autorisations et calcul canonique pour chaque KPI, refus de tout résultat partiel, conservation des références factuelles par critère, aucune rétrogradation vers lectures indépendantes si port absent. Raccordement au dossier scorecard par chemin H existant. UI distingue transaction unique. Une recette domaine et une recette HTTP/PostgreSQL (projection réelle de laboratoire, scope refusé sur second critère). Limites : lecture atomique au niveau du snapshot SQL de référence, pas certification RH ni publication d'une décision, port non provisionné en hébergé, aucune garantie de fraîcheur externe supplémentaire. BULK 1 partiel : activation IAM, facturation/attestations/traitement réel, simulations de tous studios et critères atomiques. Aucun autre produit ni production.


### 09/12/2026 — BULK 1 passe O : génération de cohortes gouvernée
Audit team-cohort-reference.sql : lecture par RLS et grants source ; table provisionnée administrativement, aucun droit écriture métier. R : affectations temporelles, organigramme publié, roster courant, format evaluateCascade/team_cohort, approbation indépendante. C : génération d'une proposition de cohorte sur période stable, unités descendantes, commerciaux et périmètre produit, devise et indicateur configurés, refus de membres absents du roster ou affectations changeantes, approbation indépendante après recalcul et comparaison, export JSON du candidat approuvé. UI/API, une recette domaine. Aucun provisionnement dans team_cohort, grant IAM ou fait de vente créé ; habilitation source, écriture canonique et gestion mutations/matriciel restent à traiter. Aucun autre produit ni production ; BULK 1 non clos.


### 09/12/2026 — bilan M–O, poursuite clôture intégrale BULK 1
Correction du relevé L : 48330887536 10/10 success, H–L 60/60. Trois commits fonctionnels M/N/O, 13 fichiers distincts, cinq nouveaux scénarios composites (quatre domaine et une verticale signée PostgreSQL). Contrôle direct des campagnes :
- M prévisions et formules : SHA 93232894988de4c54918b46a17b6c3736b60d0a8, [48339220752](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48339220752) 10/10 success, 0 failure au relevé ; domain completed/success.
- N score atomique : SHA 03304ce218944084ef396b54dd3e1f4dc6981d15, [48339703441](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48339703441) 10/10 success, 0 failure au relevé ; domain completed/success.
- O cohorte organisation : SHA c0b80eb5402336ee390f2b6b73a3a2b5c970e9e9, [48340136396](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48340136396) 1/10 success, 0 failure au relevé ; domain queued/null.
Dernier journal domaine vert 148430420582 : NAXA360_BUSINESS_CORE_PASS 64. Matrice et continuité actualisées. Recherche ciblée GitHub sur branche par défaut des contrats de vérification KYC, facturation My NAXA et exécution des droits : aucun résultat retourné pour trois recherches combinées ; cela ne démontre pas l'absence de ces services. Ne pas remplacer les sources réelles par fixtures. Restent : raccord et provisionnement réels du KYC/facturation/traitement données ; provisionnement canonique cohorte et IAM, organisation matricielle/mutations, agrégat complet et atomique du pipeline, certification indépendante et port score hébergé, intégration du moteur de formules aux studios et recettes atomiques du CDC. BULK 1 NON CLÔTURÉ, NO GO commercial. PR #8 non fusionnée et non mergeable au relevé ; branche de qualification conservée, sans force-push, écart à AGENTS.md main-only pour préserver les candidats existants. Aucun déploiement, migration ou modification d'une autre application.


### 09/12/2026 — BULK 1 passe P : contrôle des approbations de cohorte obsolètes et reprise
Rôle directeur Principal Enterprise CRM & RevOps Architect ; expertises IAM, PostgreSQL et QA exercées par un seul assistant. Contrôle GitHub direct : M [48339220752](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48339220752), N [48339703441](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48339703441), O [48340136396](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48340136396) et consolidation [48340301677](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48340301677) : 40/40 jobs success cumulés, zéro échec ; dernière consolidation SHA d78d1aea95fb97cf69b4d4e12981eb3df4c41069. Ceci ne vaut pas réception métier exhaustive.
Contre-audit : une approbation historique pouvait rester affichée comme exportable après remplacement de la politique ou changement du roster. Réemploi du calcul cohortCandidate et des contrôles de publication/version : 5b984a69237aff37fb64be3e2d0a416b7d983713 (indicateur exportEligible recalculé, classification explicite obsolète, nouvelle proposition permise si ancien candidat non courant), 4ff8bf723e51f19b43e7be9d6288c0fd16ce35ab (suppression de la zone d'export UI lorsque non éligible), 4f5400e236123f79976c5041603f8143f81b375a (extension recette : éligibilité, roster manquant, doublon courant, version remplacée, renouvellement). CI du nouveau SHA pas encore attestée au relevé ; les données historiques restent accessibles aux rôles configuration autorisés à des fins d'audit. L'indicateur n'est pas une autorisation de provisionnement et ne révoque pas un export déjà copié. Aucun droit IAM, écriture canonique team_cohort, fournisseur externe ni paiement créé.
Réconciliation PR #8 : non mergeable ; divergence avec main et modifications concurrentes sur business-core.mjs, business-core.test.mjs, business-panel.mjs et deux documents (segmentation/territoire et onboarding). La branche est conservée, aucune fusion aveugle ni force-push. Les deux implémentations d'onboarding doivent être réconciliées et requalifiées sans perte. Aucun autre produit modifié.
BULK 1 NON CLÔTURÉ : provisionnement canonique de cohortes et IAM/mutations, raccord général des studios, agrégation native complète, certification score indépendante, facturation native, KYC réel, exécution effective des droits de données et critères atomiques restent à prouver. NO GO commercial maintenu.


### 09/12/2026 — BULK 1 : passe Q–T de levée simultanée des réserves
Mandat de clôture stricte. Rôles exercés par un assistant : Principal Enterprise CRM/RevOps Architect, PostgreSQL/IAM, Data Integration et QA. Pas d'agents externes indépendants.
- P : run [48345109120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48345109120) 10/10 jobs success sur 4f5400e236123f79976c5041603f8143f81b375a.
- Q : merge commit 93246102187f99c52c2ea3f59fc998e0b6151632, parents branche 735c853205c902bdc445644a871c4839af25f845 et main 8e8db25c9a92a69cbe39c7b661a512fc5d1a5e61. Diff comparé à ce main : 33 fichiers exclusivement NAXA 360/CI dédiée. Préservation de la classification et onboarding à double contrôle issus de main, et du parcours santé préexistant, dispatch par type de politique, contrôle fiche avant rejeu, six scénarios repris. PR #8 déclarée mergeable lors du contrôle suivant ; non fusionnée. Run [48346284340](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48346284340) 7/10 success, trois en cours, aucun échec au relevé.
- R : 57bc2d2967b4a07a09ed80d0ce6cdde2c93ef6f6, prévision stricte optionnelle native-atomic-required, lecture PostgreSQL REPEATABLE READ par acteur/produit et grants de référence, pas de fallback, refus couverture partielle ou enrichissement absent et révision discordante, borne 200. Un scénario domaine et deux verticaux ajoutés. Run [48346587634](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48346587634) 1/10 success, neuf en file au relevé. Pas de couverture globale entreprise ou source hébergée.
- S : feea9c7a5b1fc2fc92efffb760b76d1ed15bebda, commande de provisionnement de cohorte approuvée dans team_cohort et business_cohort_claim, transaction avec journal workspace, RLS tenant de service de confiance, absence de remplacement et absence de création de grant, contrôle courant du roster/politique/reviewer et rejeu. Une recette HTTP/PostgreSQL ajoutée. Run [48346973837](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48346973837) 10 jobs en file au relevé. Script SQL exclusivement laboratoire ; aucune migration hébergée.
- T : ddbb796e909574668685c45ed66660d0ba20d383, mode configurable atomic-review-required, certification explicite par reviewer distinct avec confirmation du score source, références factuelles, historique, refus d'acceptation préalable, révision optimiste et revalidation de la politique ; correctif rejeu d'acceptation et assertion supplémentaire dans la révision documentaire suivante. Run [48347270370](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48347270370) queued au relevé. Certification d'observation historique en référence, pas réexécution indépendante des sources ni décision RH.
Raccords externes : quatre recherches GitHub sur attestation KYC, facturation, exécution des droits et provisionnement n'ont retourné aucun résultat exploitable ; cela ne démontre pas l'absence des services. Aucun fournisseur réel, identifiant secret ni contrat de production supposé.
Résiduels : qualification intégrale au nouveau SHA (pas de vert anticipé), fusion PR après preuve, IAM réel/mutations et organisation matricielle, couverture native multi-acteurs et hébergée, intégration du moteur de formules aux studios, sources KYC/facturation/droits effectivement exécutés, décomposition et acceptation atomiques du CDC. Les chantiers Q–T sont des candidats et ne justifient pas une bascule globale V. BULK 1 NON CLÔTURÉ, NO GO commercial. Aucune autre application ni production modifiée.
