# AGRICOLTE — Plan séquentiel de fermeture du BULK 2 (CL02)

Date : 10/12/2026. Mandat propriétaire : ne pas fermer les huit chantiers simultanément ; les classer selon facilité et fixer des passes. Base documentaire d3aa1b1f53e8c8b9c840269258bf14fc29aa5d19 ; preuve applicative 74b6b552f7f1b9d0fd24d1769392a83a3fc06bea, CI 48506704718 SUCCESS 6/6, 183 tests Web, 13 scripts Chromium, 4 tests Android instrumentés nominativement réussis, absence réseau avant/après. Matrice 76/76 candidats, 0/76 intégralement qualifiés.

Directeur : Chief Agritech Enterprise Delivery & Recovery Architect. Rôles ci-dessous = angles d'expertise, non experts humains effectivement engagés. 30 passes métier + 2 transversales (T0 et T1) = 32 passes de travail estimées, non délai ni garantie. Réemploi avant code neuf. Ordre séquentiel par sous-BULK, pas de fermeture simultanée. Le nombre de passes est une estimation à réviser uniquement sur preuve de résidu. Aucun ID déplacé vers un autre grand BULK sans justification contractuelle.

## T0 — passe transverse de préparation (avant 2.1)

Principal E2E Qualification & Offline Systems Architect : réconcilier le registre sur le dernier SHA vert, détailler sous-critères et preuves par ID/plateforme, déterminer G4–G6 selon contrat, définir les cas positifs/négatifs/limites/rôles, établir le protocole d'endurance 72h sur cible persistante autorisée (disponibilité non attestée), inventorier les prérequis TalkBack et traduction. Ne pas bloquer les constructions locales indépendantes par une dépendance externe documentée, mais ne pas les déclarer définitivement vertes sans portes applicables.

## Ordre de fermeture des huit sous-BULK

### 2.1 — Emploi, équipements et communauté (5 IDs ; 2 passes ; difficulté Faible relative)

Responsable : Principal Workforce, Equipment & Community Systems Architect. Réemploi : workforce.mjs, NativeWorkforce.kt, job-matching.mjs, NativeJobMatching.kt, supply, NativeOrganization, exchange. Justification : 5 IDs, workflows locaux déjà construits; portée réduite. Aucun service externe nécessaire pour les fonctions locales.

IDs : JOB-02, JOB-03, EQP-01, EQP-02, COM-01.

- P01 (2.1.1) : Pointage, équipes, horaires, matching consenti et explicable; compléter les limites, recours et scénarios négatifs Web/Android (JOB-02/03).

- P02 (2.1.2) : Location, maintenance, réservation, intervention et litige; publication/modération/recours locaux; qualification des 5 IDs et des conflits (EQP-01/02, COM-01).

### 2.2 — Marketplace et commerce (8 IDs ; 3 passes ; difficulté Modérée)

Responsable : Principal Marketplace, Order Management & Inventory Architect. Réemploi : market.mjs, exchange.mjs, Commerce.kt, NativeExchange.kt, deep/CommercePartial tests. Justification : Moteurs commandes, réservations, livraisons partielles et devis déjà présents; invariants de stock et consentement à compléter; utiliser le stock existant, puis retester après 2.3/2.5/2.6.

IDs : MKT-01, MKT-02, MKT-03, MKT-04, MKT-05, MKT-06, MKT-07, MKT-08.

- P03 (2.2.1) : Catalogue, besoins B2B/B2C, prix et agrégats datés, droits et capacité (MKT-01/02/06).

- P04 (2.2.2) : Devis, contre-offres, commandes, réservations, substitutions, historique et replay sans double effet (MKT-03/04/05).

- P05 (2.2.3) : Litiges, recours, groupage et consentement (MKT-07/08); E2E catalogue→commande→livraison sur deux clients, 8 fiches réconciliées.

### 2.3 — Production agricole (10 IDs ; 4 passes ; difficulté Élevée)

Responsable : Principal Agricultural ERP & Farm Operations Architect. Réemploi : production, farm, operations, input-lots, cycle-costs, NativeProduction, NativeInputLots, Agriculture. Justification : 10 IDs, noyau agricole solide; géométrie, médias, provenance, gestion des stocks et cohérence de cycle multiplient les invariants.

IDs : FARM-01, FARM-02, FARM-03, FARM-04, FARM-05, FARM-06, FARM-07, FARM-08, FARM-09, FARM-10.

- P06 (2.3.1) : Foncier GPS/manuelle, surfaces, documents, catalogue variétés et semences versionnées (FARM-01/02).

- P07 (2.3.2) : Cycle complet, journal médias/temps/coûts, observations, récoltes partielles et filiation (FARM-03/04/06).

- P08 (2.3.3) : Intrants, lots, FEFO, pertes, bilan hydrique et reprise transactionnelle (FARM-05/07).

- P09 (2.3.4) : Rotation, agroforesterie, matériel, carburant/amortissement et diversification (FARM-08/09/10); E2E cycle→récolte→stock et requalification du commerce.

### 2.4 — Santé, élevage, pêche et aquaculture (12 IDs ; 4 passes ; difficulté Élevée)

Responsable : Principal Agro-Biological Safety & Livestock Systems Architect. Réemploi : herd-safety, NativeHerdSafety, NativeCareFlow, NativeField, studio, production. Justification : 12 IDs avec règles sanitaires et confidentialité sensibles; aucun diagnostic automatique, seuil biologique ou avis expert réel inventé.

IDs : BIO-03, BIO-08, BIO-09, BIO-11, BIO-14, BIO-15, ANI-01, ANI-02, ANI-03, ANI-04, AQUA-01, AQUA-02.

- P10 (2.4.1) : Dossiers santé, symptômes, photos consenties, suivi daté et confidentialité (BIO-03/11/14).

- P11 (2.4.2) : Plans de soins, rappels, prévention, clôture déclarée, anonymisation des foyers et escalade locale (BIO-08/09/15).

- P12 (2.4.3) : Individus/bandes, reproduction, vaccination, quarantaine, ponte/lait et froid; blocage des sorties/produits (ANI-01–04).

- P13 (2.4.4) : Bassins, pêche, mesures/captures et raccordement au stock (AQUA-01/02); E2E traitement→quarantaine→sorties et 12 fiches.

### 2.5 — Logistique, transformation, traçabilité et environnement (8 IDs ; 4 passes ; difficulté Très élevée)

Responsable : Principal Supply Chain, Food Traceability & Quality Architect. Réemploi : supply, market, exchange, NativeLogistics, NativeFactory, NativeRecall, NativeProduction. Justification : 8 IDs mais filiation multi-niveaux et impacts de rappel transverses; dépend des lots stables de 2.3 et des commandes de 2.2.

IDs : LOG-01, LOG-02, LOG-03, FACT-01, FACT-02, TRACE-01, TRACE-03, ENV-01.

- P14 (2.5.1) : Collecte, créneaux, transporteurs, devis, capacité, tournées, preuves, GPS consenti (LOG-01/02).

- P15 (2.5.2) : Entrepôt, froid, FIFO/FEFO, transformation, bilan matière, coûts, qualité et blocages (LOG-03, FACT-01/02).

- P16 (2.5.3) : QR local, export, fraction/fusion et rappel amont/aval multi-niveaux (TRACE-01/03).

- P17 (2.5.4) : Eau/énergie/déchets et indicateurs déclarés (ENV-01); E2E récolte→transformation→rappel→commande; requalification 2.2/2.3/2.4 selon impacts.

### 2.6 — Finance et coopératives (6 IDs ; 4 passes ; difficulté Très élevée)

Responsable : Principal Financial ERP & Cooperative Accounting Architect. Réemploi : ledger, NativeLedger, procurement, NativeProcurement, stock-value, cycle-costs, NativeCoopVote. Justification : 6 IDs mais exactitude XAF, clôture, coût non dupliqué et dépendances livraison/stock; revue comptable indépendante à distinguer de la recette logicielle.

IDs : FIN-01, FIN-02, FIN-05, FIN-06, FIN-07, FIN-09.

- P18 (2.6.1) : Partie double, caisse, créances/dettes, budgets, clôture/contrepassation et export (FIN-01).

- P19 (2.6.2) : Coûts/marges, valorisation, réceptions partielles, répartition et rectifications sans double imputation (FIN-02/07).

- P20 (2.6.3) : Parts/membres, électorat, quorum, PV, registre de liaison COTIZ et simulations explicables (FIN-05/06/09); aucune transaction réelle.

- P21 (2.6.4) : E2E stock→commande→livraison→journal et coopérative→achat→répartition→comptabilité, rapprochement des montants et 6 fiches.

### 2.7 — Academy et Coach (19 IDs ; 5 passes ; difficulté Très élevée)

Responsable : Principal Agritech Learning, Coaching & Workflow Architect. Réemploi : learning-flow, NativeLearningFlow, studio, NativeStudio, knowledge, NativeKnowledge, cycle-costs. Justification : 19 IDs; capitalisation des moteurs production, Doctor, marché et finance précédemment stabilisés; droits pédagogiques et cohérence de numérotation.

IDs : ACA-02, ACA-03, ACA-04, ACA-05, ACA-06, ACA-11, ACA-12, COACH-01, COACH-02, COACH-03, COACH-04, COACH-05, COACH-06, COACH-07, COACH-08, COACH-09, COACH-10, COACH-11, COACH-12.

- P22 (2.7.1) : Catalogue, provenance/licence, recherche/filtres, niveaux et retrait (ACA-03/04/05).

- P23 (2.7.2) : Quiz, mentorat local, notes/favoris, progression, recommandations et packs licites offline (ACA-02/06/11/12).

- P24 (2.7.3) : Coach orientation, marché, foncier et checklist (COACH-01–04).

- P25 (2.7.4) : Sol/eau/climat, plan financier, préparation et installation (COACH-05–08).

- P26 (2.7.5) : Réconcilier numérotation 08–10 avec extension, suivi, récolte, vente et bilan (COACH-09–12); parcours 12 étapes, décisions humaines, raccordements et 19 fiches.

### 2.8 — Laboratoire et Farm Twin (8 IDs ; 4 passes ; difficulté Maximale)

Responsable : Principal Scientific Software, Experimentation & Digital Twin Architect. Réemploi : studio, lab, NativeLabProtocol, overview-ui, MarketScreen, NativeCL02ParityTest. Justification : 8 IDs; agrégateur final dépendant des domaines précédents; isolation et distinction scientifique/opérationnelle; pas d'admission de modèle CL04.

IDs : AI-04, LAB-01, LAB-02, LAB-03, LAB-04, LAB-07, LAB-08, LAB-09.

- P27 (2.8.1) : Espace accessible, hypothèses, brouillons, facteurs, témoins/variantes et répétitions (LAB-01/02/03).

- P28 (2.8.2) : Machine d'état, historique, comparaison, unités, coûts, incertitude, courbes/export (LAB-04/07).

- P29 (2.8.3) : Sandbox sans mutation, décision humaine et liens canoniques aux moteurs métier (LAB-08/09).

- P30 (2.8.4) : Farm Twin lecture seule et parité livraisons partielles (AI-04); E2E laboratoire→analyse→Twin→décision humaine, 8 fiches et régression des raccordements.

## T1 — passe transverse de clôture finale (après P30)

Principal Cross-platform E2E Qualification & Release Assurance Architect : requalification cumulative de chaque parcours intégré, G1 nominal/négatif/limite/rôle par plateforme ; G2 72h réelles, 100 opérations, reprise/redémarrage/conflits/rejeu ; G3 FR/EN, clavier/TalkBack, texte 200%, tailles cibles ; G4–G6 selon applicabilité, preuves exactes SHA ; analyse des régressions et révision du registre. Un essai 72h doit être effectivement horodaté sur une cible stable et toute modification impactant sa preuve exige requalification. Aucun test synthétique ne remplace durée réelle. Si une porte transverse demeure non prouvée, le sous-lot est prêt métier ou partiellement qualifié mais pas définitivement fermé. Les intégrations réelles, science et production relevant de CL03/CL04 ne sont pas maquillée en fonctionnalités locales ; aucune dépense ou activation externe autorisée.

## Règles de sortie à chaque sous-BULK

Audit contradictoire, réutilisation, implémentation Web/Android des sous-critères manquants, tests ciblés et E2E, CI dernier SHA et mise à jour CONTINUITE/PROUVES/matrice. Ne passer au chantier suivant qu'après clôture du périmètre local (ou réserve transverse explicite avec preuve et responsable, sans vert définitif). Le commerce peut être qualifié sur stock existant puis requalifié après production/supply/finance : aucune validation de raccordement futur par anticipation. Un échec implique correction du périmètre, pas abaissement des seuils. Si CI commune reste verte mais un critère individuel manque, l'ID reste jaune. T1 valide la clôture cumulative si et seulement si toutes portes applicables sont prouvées. Pas de fermeture globale de CL01, CL03, CL04 par ce plan.

État initial : plan enregistré uniquement, T0 et P01–P30/T1 non exécutées. Aucun changement applicatif ni relance CI dans ce mandat de planification.

### CL02 — déclaration CI P01/P02 et ouverture P03 (10/12/2026)
Mandat propriétaire : déclarer les résultats acquis et engager la priorité suivante. P01/P02 CI cumulative VERTE 6/6 sur 4370b78d23c37e15531a30ced23ee1c9c9096000, run 48564162098, Web 190/190 et 13 scripts, Android build 3m06s, instrumenté 149216768137 OK 4/4 nominatifs, Wi-Fi service off et 1/0/0, réseau none aux contrôles. P01/P02 clôturées au niveau CI exécuté ; pas de fermeture contractuelle G1–G6 (UI métier, migration, 72h réelles, TalkBack et droits distants non démontrés). P03 : MKT-01/02/06. Rôles Principal Marketplace & Order Management Architect, Principal Inventory Integrity Engineer, Principal Agricultural Market Data Architect, Principal Cross-platform Qualification Engineer. Audit : Android demandes/devis liés existants, Web seulement anciens dossiers launch et devis indépendants ; catalogue sans grade/localité/prévision structurée ; prix Web legacy et Android sans grade/unité. Construction : catalogue local présent lié à offre et disponibilité calculée, future lié cycle actif sans stock ni réservation ; grade/localité/date/quantité/prix, aucune publication externe. Web demandes B2C/B2B, revue/cancel confirmés, devis rattaché au besoin, capacité restante conservatrice et contrôle à acceptation atomique, scope ferme/date/produit/alias, reprise du moteur existant. Observations détaillées datées/sourcées, groupes grade/unité (kg/pièce/litre), exclusion future, médiane entière indicative, source affichée Android ; legacy non classé conservé. Cinq nouveaux tests Web/JVM, réemploi de la recette Android NativeCL02ParityTest pour demande. Cache v73. Choix : catalogue prévisionnel déclaratif non réservable, un descriptif par cible/mode ; capacité acceptée non libérée automatiquement après annulation (réconciliation P04), grade libre déclaré. Contrôle droits locaux via scope/confirmation, pas identité distante ni publication. CI de nouvelle révision requise, UI ciblée et portes individuelles ouvertes, P04 non engagé. Aucun autre projet ni production modifié.

### CL02 / P04 — raccordement devis → commande → substitution → livraison → capacité (10/12/2026)
Mandat propriétaire : poursuivre les raccordements sans attendre P03. Base 09ef86a54278f31c229782d62e0da81e3303e983. P03 Web 193/193 et 13 scénarios acquis ; run 48583946547 FAILURE 4/6, Android 149284997852 : cache restauré mais plugin com.android.application 8.13.2 absent, échec hors connexion 22 s avant tests ; diagnostic ancien filtre trop étroit. Correctif ciblé du workflow : reconnaître la signature Plugin Repositories (could not resolve plugin artifact et autoriser reprise en ligne contrôlée, sans neutraliser les tests. Rôle P04 : Principal Marketplace, Order Management & Inventory Integrity Architect, avec Cross-platform QA. Réemploi des reducers Market/Commerce/Exchange existants, UI Web/Android et journal local. Nouveau order.substitute : même exploitation, même culture, intitulé et tarif, autre lot/ offre réellement disponible, quantité et montant conservés, commande réservée non livrée, confirmation et référence du consentement, double contrôle version commande/cible, historique immuable et transfert atomique de la réservation entre offres existantes ; ancienne offre reste ouverte (capacité libérée dans l'offre, pas nécessairement dans le stock brut). Refus cible rappelée via disponibilité, pas de substitution après première livraison, aucun paiement. Capacité du besoin calculée sur la commande liée : annulation intégrale libère tout, annulation reliquat libère uniquement le non livré, lien manquant conservateur ; possibilité d'annuler un besoin sans engagement restant. Contrat brouillon local non signé, instantané du devis accepté et de la version de commande, devient historique après mutation de commande ; aucun effet de stock, signature, notification ou obligation juridique. UI et trois tests ciblés Web/JVM (2+1), cache v74. Reste qualification nouvelle révision, recettes UI ciblées, substitutions de reliquat/multi-lots ou changement tarifaire (non autorisés dans cette version), migration/72h/TalkBack, interop serveur et P05. P04 candidate, pas de vert strict. P03 non close Android. Aucun autre projet ni production modifiés.

### CL02 / P05 — médiation, recours, évaluation et groupage coopératif (10/12/2026)
Mandat : engager les prochains raccordements prioritaires. Base 3a296db4a61bec65880d64ea8fdab8b0ef7baab0. P04 run 48667890520 : Web/RLS/corpus/vision verts au relevé, Android en cours, instrumenté non encore exécuté. Rôle directeur Principal Marketplace, Cooperative Commerce & Dispute Resolution Architect, angles Inventory Integrity et Cross-platform QA. Web/Android : réemploi des litiges liés aux commandes, transition facultative médiation (alias, note, date/référence, confirmation), résolution déclarative, recours unique sur décision, réexamen motivé/versionné, refus doublon actif, aucune mutation de commande, paiement, stock ou comptabilité. Évaluation locale 1–5 après livraison totale ou reliquat annulé avec quantité livrée, une par commande, refus litige actif ; non vérifiée. Groupage local lié au groupe coopératif existant, lignes de commandes réservées et membres actifs alias concordant, versions commande/membre et consentement déclaré par ligne, unicité commande entre groupages non annulés, max 100 lignes, confirmation à partir de deux membres distincts, refus ligne périmée ou rappelée ; annulation du brouillon, historique, pas de nouvelle allocation ni expédition. UI dans Marché et trois nouveaux tests moteur (2 Web + 1 JVM), cache v75. Choix : groupage est un manifeste de préparation et pas un achat groupé externe ; aucun effet financier ni autorité de médiation réelle ; versions historiques affichées à réexaminer ; annulation du manifeste confirmé et réaffectation future à approfondir, UI E2E ciblée et cas limites supplémentaires requis. P03/P04 restent non clos Android ; P05 candidate, G1–G6 ouverts. Aucun autre projet ni production modifiés.

### CL02 / P06 — foncier, géométrie et semences versionnées (11/12/2026)
Mandat : engager le grand raccordement production. Base 98433563c3504fcfd86f83f89d3ddc3fc1724c14. P03/P04 campagne 48667890520 SUCCESS 6/6, Web 149585834293 195/195 avec deux tests P04 nominatifs, Android 149585834306 et instrumenté 149587965865 SUCCESS, RLS/corpus/vision verts. P05 run 48668601310 quatre premiers jobs verts, Android en cours au relevé initial. Rôle directeur Principal Agricultural ERP, Geospatial Data & Seed Traceability Architect. Web : réemploi boundary.set existant, sélection manuel/GPS déclaré. Android : port de la validation polygonale WGS84 locale (3–200 points, bornes, doublons, intersections, estimation plane, consentement et version), même commande locale, aucune acquisition GPS automatique. Surface cadastrale non certifiée, surface déclarée jamais écrasée. Web/Android : justificatif foncier sous forme de référence/alias uniquement lié à parcelle et déclaration existante, type/validité, instantané de surface et version de limite, confirmation et date, aucun fichier sensible ni vérification juridique. Révision append-only de variété par lot semencier existant et cycle actif, version attendue, refus branche concurrente, historique et projection courante, conservation identifiant lot et date de péremption contrôlée ; pas de certification ni réécriture historique. UI exploitation, deux tests moteur ciblés Web/JVM, cache v76. Pas de raccordement physique semence-pépinière/consommation dans cette passe (P07/P08). Réserves : acquisition GPS réelle, qualification UI, migration, endurance 72h, accessibilité et G1–G6 ; P06 candidate, pas de vert intégral. Aucun autre projet ou production modifié.

### CL02 / P07–P09 — raccordements parallèles production, intrants/eau, rotation/matériel (11/12/2026)
Mandat : traiter plusieurs chantiers simultanément, continuité à chaque passe. Base 0735504657a33017c89af1b0037a198ba08fdbaf. P03/P04 48667890520 6/6 SUCCESS Web 195/195. P05 48668601310 5/6, instrumentation 149589676621 FAILURE : LargeTextNavigationTest.navigationAt200PercentThroughAccessibilityTree, nœud visible Aujourd’hui absent ligne 63, 3 autres tests réussis, isolation réseau avant tests stable. P06 48669349167 relevé [{"name":"research-corpus","id":149590921376,"status":"completed","conclusion":"success"},{"name":"research-vision-smoke","id":149590922078,"status":"completed","conclusion":"success"},{"name":"android","id":149590922130,"status":"completed","conclusion":"success"},{"name":"web","id":149590922184,"status":"completed","conclusion":"success"},{"name":"expert-rls-candidate","id":149590922185,"status":"completed","conclusion":"success"},{"name":"android-instrumented / room-offline","id":149592450874,"status":"completed","conclusion":"success"}]. Rôles : Principal Agricultural Production & Traceability Architect, Principal Inventory/Water Data Engineer, Principal Farm Asset & Cost Architect, Cross-platform QA. P07 : liens append-only entre transfert pépinière existant et version de déclaration semencière correspondante (lot/culture/cycle/date/indice), qualification déclarative du lot récolté sans réallocation. P08 : rattachement d'une sortie FEFO déjà enregistrée au journal de fertilisation sans second débit ; Web exige catégorie fertilizer, Android ancien registre sans catégorie exige déclaration explicite d'usage sur sortie g/ml (asymétrie à lever) ; budget eau par cycle/période sans recouvrement, projection exacte des irrigations et solde pouvant être négatif, pas prescription. P09 : lien plan rotation→cycle suivant de même parcelle/culture/date, affectation d'une réservation matériel achevée à un cycle avec version, carburant/amortissement déclarés et tarif réservé conservé (sans écriture financière), simulation de diversification bornée à surface déclarée, recettes/coûts hypothétiques sans effet réel. Sept types de liens, UI Web/Android, 3 tests Web + 1 JVM, cache v77. Qualification ciblée fertilisation/matériel, tests UI, photos/media, main d’œuvre et coûts complets, rapprochement analytique, comparaison multi-scénarios, catégories stock natives, migration/72h/TalkBack et G1–G6 restent à traiter. P07–P09 candidates partielles, pas de clôture stricte ni nouvelle production. Aucun autre projet modifié.

### CL02 / P10–P13 — raccordements sanitaires et aquacoles simultanés (11/12/2026)
Mandat : prochaine vague groupée. Base 6b209bedfd69081a27af03185e277aec2a30725d. P07–P09 campagne 48670393242 : 5/6 SUCCESS, Android natif 149594585137 et instrumenté 149596145435 verts ; Web 149594584484 : 201/201 unitaires verts, navigateur supply_e2e.py échec visibilité du titre Tracteur E2E après création ; cause exacte non démontrée, aucune assertion affaiblie. P06 dernière CI intégrale 48669349167. Rôles : Principal Agro-Biological Safety & Livestock Systems Architect, Principal Aquaculture Traceability Engineer, Cross-platform QA. P10 : preuve locale sous alias liée à observation et dossier ouvert, date/consentement/unique, pas de fichier ni d'inférence. P11 : prévention déclarée liée à dossier (ouvert/clos), actions observer/contacter expert/consulter document, échéance et état calculé, clôture motivée unique, pas d'envoi ni prescription. P12 : traçabilité vaccination vers événement cheptel existant, professionnel/lot déclarés, contrôle date/doublon ; relevé qualité œufs/lait température lié produit, conserve blocage historique et actuel, aucune autorisation de commercialiser. P13 : lot piscicole descriptif lié à récolte canonique, compte/poids séparés, relevé eau antérieur facultatif même cycle, unique par récolte, aucun second débit ni entrée stock commercial. Six nouvelles commandes, interfaces Doctor et exploitation Web/Android, 3 tests Web + 1 JVM, cache v78. Choix : références de preuves sans octets, pas de carte de foyers ni notification distante, prévention déclarative uniquement, pas de prescription/dosage, aucune validation vétérinaire. Reste parité complète suivi et médias, plans et ressources/couts, cartographie agrégée/consentement réel, intégration stock commercial des produits animaux/piscicoles, recettes UI spécifiques et G1–G6 ; P10–P13 candidates partielles. P07–P09 non clos CI à cause du navigateur. Aucun autre projet ni production modifié.

### Mandat élargi V01–V15 — passe simultanée (11/12/2026)
Base b9e11bfb89b2a663a1071b2992fa3e960cfc84fb. Campagne 48672590705 5/6 : Web 149602267197 SUCCESS (13 scripts, équipements à nouveau PASS), Android natif 149602267369 SUCCESS, RLS/corpus/vision SUCCESS, instrumenté 149603798218 FAILURE avant instrumentation : SDK Android Emulator « Error on ZipFile unknown archive ». Correction SDK par tentatives bornées uniquement sur erreurs transitives, vérification des exécutables et package.xml, conservation des logs. Sept nouveaux types de rapprochement dans moteurs production existants et interfaces Web/Android : transport reçu→commande livrée avec version/rappel, lot transformé→filiation/qualité/température, mesures environnementales typées, instantané financier cycle (aucune écriture), formation évaluée→cycle, bilan Coach, expérience clôturée→cycle (2 mesures minimum par bras, sans effet opérationnel). Trois nouvelles recettes moteur (2 Web + 1 JVM), cache v79. Angles expertise supply chain, finance ERP, learning, science, SRE. V10–V15 : préparation des conditions de libération dans PLAN_VAGUES_SIMULTANEES.md, aucune activation réelle ni nouvelle validation scientifique. V01–V04 régression cumulative, V05–V08 incrément partiel, V09 CI à rejouer; tous critères individuels restent ouverts. Les contrôles UI et tests positifs spécifiques à chaque lien, 72h, parité approfondie, droits et intégrations réelles restent à effectuer. Aucune autre application modifiée.
