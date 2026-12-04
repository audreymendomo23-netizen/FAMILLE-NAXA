# MY NAXA — Pilotage de développement en quatre macro-BULKS
Décision porteur du 03/12/2026. Ce canevas organise l'exécution globale de NAXA CONTROL, sans remplacer le périmètre normatif B0–B9 ni les portes V1–V3. Les cinq axes cités par le porteur sont conservés : quatre macro-BULKS, le quatrième comportant deux sous-lots, qualification des interactions puis mise en service métier. Cet ordre est une organisation CTO pour empêcher une ouverture non qualifiée ; les travaux indépendants avancent en parallèle, la promotion reste séquentielle par périmètre.

| Macro-BULK | Objet | Entrée / sortie attendue |
|---|---|---|
| M1 | Construction des fonctionnalités métiers globales | Inventorier et réutiliser le construit, terminer les écarts B0–B9, contrats UI/serveur, rôles, règles métier, persistance et adaptateurs ; chaque exigence possède une implémentation et un état vérifiable. |
| M2 | Lancement des recettes applicatives | Exécuter les recettes existantes de compilation, tests unitaires, SQL, Auth, API, Chromium, PWA responsive, erreurs et isolation, performance et sécurité dans leur périmètre ; zéro échec non résolu dans le lot, preuve au SHA exact ; pas de réduction de recettes. |
| M3 | Lancement des recettes fonctionnelles | Valider les parcours de bout en bout et les résultats métier attendus par rôle, produit et état ; vrais contrats et sources canoniques, vérification des refus, réconciliation, reprise ; ne pas confondre déclarations CRM, KYC validé, compte créé, paiement confirmé, activation et commission. |
| M4 | Interactions transversales et lancement opérationnel métier | M4-A : générer une matrice traçable des interactions possibles dans le périmètre approuvé (rôles, solutions, actions, états, données, canaux, sessions, dépendances, concurrence, pannes, rejeu, droits et transitions), exécuter les combinaisons réalisables et les refus. M4-B : mise en service progressive V1–V3 après gates M1–M4-A, migration, configuration, smoke hébergé, rollback, supervision, preuve utilisateur ; aucun lancement sans autorisation ou prérequis. |

## M1 — registre de construction par domaine historique
- B0 inventaire et contrats Famille ; B1/B9 identité, STAFF, habilitations, hiérarchie et livraison comptes ; B2 Compliance et KYC ; B3 CRM, portefeuille, objectifs et supervision ; B4 provisionnement clients et renouvellement ; B5 Support et Livechat ; B6 Finance, rapprochement, BA ; B7 BI, notifications et automatisation ; B8 qualification et sécurité transverse. Tous restent au registre, pas de reconstruction des modules acquis.
- Conserver les six espaces : Administration, Commercial (Corporate Sales et Regional Business Development Managers), Support, Finance, Technique/BI, Brand Ambassador. Priorité actuelle V2 STAFF puis suites selon le canevas validé ; préserver le parcours LOYABLE publié.
## M2 — applicatif
Utiliser les workflows naxa-control.yml et naxa-control-real-auth.yml, les assertions SQL, scénarios Auth et navigateur déjà en place ; enrichir seulement les lacunes rattachées aux exigences existantes. Distinguer recette isolée, fixture HTTP, vraie Auth locale, serveur hébergé et production. Aucune recette artificiellement verte, aucune suppression de test. Relever SHA, run/job, conclusion et limites.
## M3 — fonctionnel
Reprendre les cas métier historiques des sections 1–85, cahier BA, architecture, B3 et authentification : création/affectation/reset/rotation/suspension STAFF ; prospection, recrutement, KYC, décision, activation, portefeuille, objectifs ; support ; renouvellement et rapprochement, commissions plafonnées ; BI et notifications. Vérifier chaque étape autorisée, sortie persistée, identité, refus interrôles et cohérence entre systèmes. Données de test explicitement synthétiques et isolées ; aucune opération réelle d'argent ou d'identité sans mandat adapté.
## M4 — matrice d'interactions et livraison
Axes : acteurs (six profils, CSO/RM, client, système), produit réellement raccordé, action, état initial et final, scope application/organisation/territoire, session et habilitation, canal/appareil, réseau et dépendance, concurrence/rejeu, erreurs et reprise. Cas autorisés, interdits, limites, transition et effet secondaire attendu, traces et source. Classer les combinaisons valides/inapplicables avec motif ; couvrir exhaustivement les cas critiques de droits, paiements, données personnelles et intégrité ; combinaisons restantes selon couverture combinatoire documentée, pas de promesse d'infinité de scénarios ou de taux exhaustif sans dénominateur. Pas de nouvelles fonctionnalités, pas de nouvelles recettes autonomes hors exigences. Les quatre macro-BULKS peuvent être instruits en parallèle par lots compatibles, sans collision ; la clôture et mise en service d'un périmètre exigent les preuves des gates précédentes. 
## Tableau de pilotage
Une ligne par exigence historique et par macro-BULK ; identifiant stable, B0–B9, version V1–V3, fonctionnalité, statut construction/recette applicative/recette fonctionnelle/interactions/livraison, SHA, preuve et blocage. Vert = preuve complète dans le périmètre indiqué, jaune = partiel/à vérifier, rouge = échec ou blocage confirmé, gris = non applicable motivé ou non engagé identifié distinctement. Pourcentage uniquement avec nombre de cas clos/total inventorié, séparé par macro-BULK. Aucun score global dérivé de 2 jobs CI.
## Point de départ
Candidat 2744565d : campagne 47213971214 SUCCESS, Web et SQL/Chromium 2/2, STAFF candidat et deux parcours LOYABLE verts en recette. Backend 25 tables RLS, 17 nouvelles RPC B2/B3/notifications ; STAFF non publié, 0 comptes STAFF et 0 application active du registre au dernier relevé §88. M1 partiel, M2 vert sur périmètre candidat uniquement (global ouvert), M3 partiel, M4 partiel avec ouverture STAFF bloquée. Les quatre macro-BULKS ne sont pas déclarés clos. Priorité immédiate : V2 B1/B2/B3/B9, accès administratif STAFF, rattachement régional, raccordement des applications, politiques KYC, qualification hébergée. Le présent changement est documentaire, sans mutation production ni ouverture de recette autonome.


## Relevé M4-A — 03/12/2026
Qualification régionale 23f365a0 : run 47222229873 SUCCESS. Registre de départ `INTERACTIONS_M4.md` : 24 familles, couverture ciblée des interactions Auth/CRM/RM, 15 familles nouvellement intégrées aux recettes existantes ; preuve CI du nouveau SHA à constater. M4-A ouvert, M4-B non publié. Pas de pourcentage global prématuré.


## Relevé 04/12/2026 — §94
Lot régional M4-A : Auth réelle locale et navigateur verts (47222855005 / 47223316909), schéma régional hébergé installé et contrôlé. M4-B reste ouvert : aucun compte STAFF, aucune solution active du registre, aucune publication STAFF. Maintenir les gates de sécurité et les preuves par périmètre.


## Relevé §95 — candidat de livraison conjoint
Préparer un unique artefact admin-initial avec entrée LOYABLE par défaut et entrée STAFF explicite ?workspace=staff. Activation conditionnée aux flags de déploiement et qualification des deux parcours dans la recette Chromium existante. Aucun contournement du contrôle serveur AAL2 ; publication non effectuée.


## Méthode architecturale §96
L'unité de traitement est un lot racine transversal avec cartographie des impacts, invariants, correction serveur + frontend et requalification des recettes historiques ; voir AUDIT_ARCHITECTURAL_M4.md. Ne pas confondre la qualification d'un correctif avec la clôture de tous ses domaines dépendants.


## Relevé §97
M1/M4-B : promotion serveur du lot qualifié §96 (31 tables privées RLS, deux RPC financières), sans ouverture des paiements ni activation produit. M1/M2/M3/M4-A : candidat de diagnostic registre/sources, raccordement des lectures déjà construites et vérification dans recettes historiques. Référentiel RACCORDEMENT_SOURCES_M4.md. M4-B STAFF non publié.


## Relevé §98 — 04/12/2026
Candidat 7266a0e6 : 2/3 jobs verts, Web et Auth locale SUCCESS, SQL FAILURE (47227755011, job 144686459465 : inventaire appelle loyable_owner_requests avant disponibilité de la relation). Chromium aval non qualifié. Backend hébergé 31/31 tables RLS, 0 application active, 0 STAFF/KYC approuvé/mapping BA, 1 création LOYABLE complète ; inventaire non installé. M1/M3/M4-A ouverts, M2 rouge sur dernier lot, M4-B STAFF non publié. Voir §98 de CONTINUITE.md pour priorités et limites. Mise à jour documentaire seulement.


## §99 — Administration STAFF
M1 : candidat gouvernance d'affectation, territoire, mandat et historique ; M2/M3/M4-A recettes existantes enrichies. M4-B soumis à qualification et contrôle hébergé. Finance/Support : affectations seulement, onboarding et livraison distincts.


## §101 — Backend gouvernance STAFF promu
M1/M4-B : installation effective du lot gouvernance v7 qualifié (32/32 RLS, 4 RPC), sans activation produit ni compte. M2/M3 : preuves locales 47269496870 et 47230255288. Publication et parcours hébergé STAFF restent ouverts ; voir CONTINUITE.md §101.


## §102 — Livraison contrôlée point 2
Point 1 vert (backend), candidat publication conjointe conditionnée à branche/projet et prérequis. M4-B reste jaune jusqu'à preuve Pages et AAL2 réelle. Modules non installés masqués, recette exacte du profil et rollback explicités.


## §102 — Preuves terminales du candidat
47283851874 2/2 SUCCESS, 87/87 tests Node, profil de publication conjoint et non-régression LOYABLE verts. Backend 30/30 RPC contrôlées. Publication Git déclenchée sur 6311d575, check Pages au relevé : aucun check Pages CONTROL encore retourné. AAL2 réelle et accès STAFF opérationnel non attestés. Ne pas déclarer M4-B entièrement vert.
