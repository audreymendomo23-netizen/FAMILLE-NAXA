# NAXA 360 — Document de continuité canonique
Dernière passe : 06 décembre 2026. Produit autonome SaaS, performance commerciale par objectifs et Customer 360. Périmètre exclusif NAXA 360 ; lecture des autres produits autorisée pour capitalisation, pas de modification. Baseline [CDC V1.0](../cahiers-des-charges/NAXA_360_V1_0.md).
## 1. Mandat permanent du porteur — obligations non négociables
1. **Mettre à jour ce document de continuité à chaque réponse relative au projet NAXA 360**, y compris check, contrôle, audit, proposition, correction, relance, blocage et reprise. Avant la réponse de clôture de chaque passe, lire la dernière version, intégrer uniquement faits vérifiés, décisions, résultats, preuves SHA/CI/tests, écarts, blocages, état par bulk, prochaine action et prochain rôle, puis enregistrer et relire la modification dans le dépôt. Pour une réponse sans changement technique, ajouter une entrée courte datée indiquant le contrôle réalisé et le résultat. Si accès/écriture impossible, le signaler explicitement, ne jamais simuler la mise à jour, conserver les éléments nécessaires à la reprise. Ne pas écraser les entrées concurrentes ; relire SHA avant écriture.
2. **Auditer le meilleur profil, les meilleures compétences et le meilleur rôle pour exécuter l'action suivante à chaque réponse**, et les inscrire ici avant clôture. Comparer les responsabilités pertinentes à la mission réelle, retenir le rôle le plus spécialisé et senior adéquat, indiquer pourquoi, le livrable, le critère de sortie et les dépendances. Au changement de tâche, changer de rôle selon besoin ; QA contradictoire indépendante de la déclaration de développement. Ne pas prétendre à des agents autonomes effectivement lancés sans preuve.
3. À chaque reprise lire ce document, CDC, audit et AGENTS.md ; contrôler état réel, preuves GitHub et CI, divergence document/code/production ; ne jamais repartir de zéro ni inventer de vert. Méthode audit → contradiction → cause racine → correction → test/preuve → documentation → état. Capitaliser avant de créer ; travailler les bulks indépendants en parallèle selon contrats, sans interruption artificielle, sans écraser autres chantiers. Toute action irréversible ou production respecte les autorisations explicites ; aucun secret/PII dans dépôt public.
4. Chaque passe distingue ACQUIS vérifié, PARTIEL, BLOQUÉ, NON PROUVÉ, NON DÉMARRÉ ; le vert exige critères et preuves complets, version exacte, sécurité, non-régression et publication si applicable. Pas de pourcentage arbitraire. Conserver décisions validées et paramètres proposés distincts.
## 2. Référentiels et décisions figées
- Nom NAXA 360 ; commercialisation autonome ; NAXA premier utilisateur via My NAXA ; cœur SPM, CRM deuxième pilier ; 9 disciplines, 7 piliers, 24 modules, 10 studios, 12 vues, 8 assistants IA ; hiérarchie configurable par défaut commercial → superviseur → responsable → directeur.
- Relances automatisées et notifications client dormant/inactif P0, consentement et préférences, déduplication, arrêt sur réponse/renouvellement, escalade, séparation état relationnel/facturation.
- Socle monolithe modulaire candidat, Web/PWA/Android, architecture multi-tenant et intégration par événements. Aucune modification des autres solutions sans mandat.
- CDC V1.0 commit e8965ff9bf7a1fdcb6b902a2a45b9a12b382703d, index 794df1a533c4d6970c0349a4b6c8f172634ca8c4.
## 3. Journal de passes
### 06/12/2026 — B0.1 inventaire et capitalisation
Rôle exécuté : Principal Enterprise Software Architect & Code Reuse Specialist.
Preuves : [audit B0](AUDIT_B0_CAPITALISATION.md), commit 6295fa554ad4a07f6399a43754f21dffce51f319. FAMILLE-NAXA main arbre 8924c52febee31ab1817fecaa2168f7091c1c9c4 : 9650 entrées, non tronqué, 66 branches recensées ; deux dépôts identifiés ; arbres ciblés My NAXA, LOYABLE, NAXA Services et sources transverses lues. Contrats et modules repérés pour tous produits, JOBLY archive non ouverte.
Acquis : matrice R/A/C/E initiale ; confirmation du cycle dormant/inactif SQL 3/5 mois sur expiration abonnement, des notifications CRM internes et de l'absence d'envoi externe actif selon UI ; code et fichiers sources ciblés référencés.
Partiels : compatibilité et CI de réutilisation, branches de production, audit exhaustif des dépôts, catalogue Replay/Production, contrats d'intégration, dictionnaire KPI, exigences atomiques.
Contradictions : reporting My NAXA = activités déclarées, pas résultats payés ; refresh UI ≠ scheduler ; échéance abonnement ≠ inactivité relationnelle ; AppId fermé 10 produits, pas de rôle universel ; offline IndexedDB non cloisonné par tenant dans module inspecté. Aucune donnée live ni test exécuté. Aucun code modifié.
Décision de passe : adapter les briques confirmées plutôt que copier sans audit ; construire uniquement écarts démontrés. Les canaux externes, règles et tarifs restent à arbitrer ; disponibilité du nom non vérifiée.
## 4. Registre des bulks
| Bulk | État | Prochain gate |
|---|---|---|
| B0 audit/cadrage | PARTIEL | B0.2 sources canoniques, droits, contrats, KPI et preuves CI ; B0.3 matrice exigences/architecture |
| B1 identité et hiérarchie | NON DÉMARRÉ | contrat tenant et RLS |
| B2 Smart Collect/offline | NON DÉMARRÉ | contrat sync |
| B3 CRM/portefeuille | NON DÉMARRÉ | référentiel client |
| B4 Performance/pipeline | NON DÉMARRÉ | KPI et cascade |
| B5 revenus/commissions | NON DÉMARRÉ | sources payées, politique |
| B6 intégrations | NON DÉMARRÉ | mapping/version/permissions |
| B7 rétention/support | NON DÉMARRÉ | lifecycle et SLA |
| B8 workflow/relances | NON DÉMARRÉ | outbox, consentement, retry |
| B9 BI/IA | NON DÉMARRÉ | qualité des faits |
| B10 UX/studios | NON DÉMARRÉ | référentiel UI et rôles |
| B11 qualification/livraison | NON DÉMARRÉ | preuves complètes |
## 5. Audit du rôle de la prochaine action
Mission immédiate B0.2 : identifier sources canoniques, contrats de faits commerciaux, permissions et écarts Replay/Production ; lire CI et qualifier provenance. Comparaison : Principal Data & Integration Architect (le plus adapté aux contrats et provenance), Principal IAM/RLS Architect (isolation), Principal RevOps Systems Engineer (KPI et attribution), Principal QA Architect (preuves). **Rôle directeur retenu : Principal Data & Integration Architect**, avec compétences architecture événementielle, PostgreSQL, Supabase, modélisation de données, data lineage, API, RBAC/RLS, intégration et rapprochement. IAM et RevOps pour les spécialités, QA contradictoire. Livrables : matrice source/événement/identité/permission/provenance, inventaire des branches et preuves, dictionnaire KPI et écarts ; gate : aucun fait financier non canonique, aucun accès inter-tenant implicite, source et statut documentés. Si accès live impossible, signaler et travailler les contrats statiques indépendants ; ne pas migrer. Ensuite réauditer le rôle selon le résultat.
