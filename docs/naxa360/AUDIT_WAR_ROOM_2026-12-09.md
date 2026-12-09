# War room NAXA 360 — follow-up 09/12/2026
Base : AUDIT_CLOTURE_BULKS_2026-12-09.md, CDC V1.0, CONTINUITE, registre transversal, code et preuves GitHub. Mandat directeur validé inchangé ; responsabilités de crise exercées par un seul assistant, aucun agent autonome distinct. 
## Diagnostic probabiliste qualitatif
- Attente 20/20 jobs répartis entre deux campagnes ; autres applications également en attente, certaines campagnes NAXA Services abouties. Hypothèse capacité/limite de concurrence : plausible et prioritaire à contrôler ; panne générale : moins étayée ; erreur métier responsable de la file : faible soutien (aucun job démarré). Quota/billing/incident global non confirmé faute de métriques d'administration. Ne pas modifier quotas, annuler les autres applications ni déplacer la CI sans preuve.
- B4 publication : défaut certain par inspection du contrat SQL/JS (borne microseconde tronquée). Impact élevé : politique publiée introuvable à son instant de référence, cockpit en configuration requise ; test d'intégration réel ajouté. Pas de nouvelle preuve CI avant exécution.
- B1 expiration asynchrone : risque démontrable par scénario à la frontière temporelle ; pas de preuve d'exploitation réelle. B2 réponse requête invalide non corrélable : défaut de contrat, pas de perte de donnée démontrée. B4/B9 rythme ouvré : fonctionnalité manquante, pas panne.
## Cellules de crise par bulk
| Bulk | Expertise senior / reprise | Cause, effet, résultat attendu |
|---|---|---|
| B0 | Configuration Platform / domain, policies | précision temporelle corrigée candidate et base calendrier explicite ; studios universels, catalogues, versions et migrations à compléter |
| B1 | IAM / identity-verifier, annuaire, RLS | expiration après lookup corrigée candidate ; OIDC réel, rotation, révocation concurrence, matrices production non prouvés |
| B2 | Offline / queue, HTTP, transport | contrat 400 et tests de corrélation ; rupture socket, clé/reload, médias et Android à prouver |
| B3 | CRM / pipeline, prospect, My NAXA portefeuille | overflow corrigé passe antérieure non qualifié ; référentiel, fusion, affectation, timeline, devis, portail non livrés |
| B4 | RevOps / cascade, snapshot, policies | borne SQL/JS corrigée, rythme ajouté ; studio et périodes, affectations historiques, ratios non additifs encore ouverts |
| B5 | Revenue / projection, BigInt, billing-core | commission simple ≠ ledger multi-règles ; paliers/partage/paie validée manquants, pas de correction dans cette passe |
| B6 | Data Integration / source_event, LOYABLE replay | source candidate ≠ preuve déployée ; chaque connecteur à autoriser et qualifier |
| B7 | Customer Success / lifecycle, support existant | watermark corrigé candidat précédent ; support, onboarding, SLA et source canonique à raccorder |
| B8 | Reliability / planner, outbox | simulation ≠ fournisseur ; scheduler, consentement, quotas, livraison et webhook à qualifier |
| B9 | BI / explainSignals, snapshot et cascade | baseline rythme ouvré ajoutée, pas de confiance fictive ; données, scénarios, backtests, IA restent ouverts |
| B10 | UX/Mobile / VP360, panneaux, logo | shell global, 24 modules/10 studios, FR/EN/AR, accessibilité, PWA/Android restent ouverts |
| B11 | QA/Release / CI et gate | file commune, aucune preuve du nouveau SHA ; gate exacte des 10 jobs déjà candidate ; test d'intégration et tests purs ajoutés ; restauration/charge/production non qualifiées |
## Plan de fermeture
Priorité critique : qualification exacte, B4 studio signé et intégration ; A identité/config, B CRM/terrain, C performance/revenus, D sources, E workflow/BI, F UX en parallèle compatible sur interfaces stables, G contrôle preuves. Pas de suppression de critères. Réemploi direct là où contrat compatible, adaptation contrôlée sinon, création minimale. 0/12 clos, NO GO. 
