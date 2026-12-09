# Registre des preuves initiales
Source relue : commit 8abe3d90ce46c962c3d66515c1c457e5485536f2.
| Contrôle | Résultat |
|---|---|
| Branche + 23 fichiers GitHub | PASS |
| main inchangé (03f9aca18928a60db71e50a95be5207d89e3aeb9) | PASS au contrôle |
| Domain Web : quatre routes et fallback | PASS V8 |
| Domain Web : normalisation | PASS V8 |
| Domain Web : entrées vides et >120 | PASS V8 |
| Domain Web : toggle immuable et compteur | PASS V8 |
| App et SW : parsing syntaxique (import retiré pour compilation V8) | PASS V8, pas de runtime |
| Contrat JSON | PASS lecture |
| Android Gradle/SDK, APK, appareil, predictive back, scroll | NON EXECUTE |
| Web navigateur, IndexedDB, SW hors ligne, accessibilité | NON EXECUTE |
| Production, RLS, IA, données terrain | NON EXECUTE / HORS PASSE |
Les contrôles directs V8 ne remplacent pas npm test, CI ni les recettes natives ou navigateur. Le commit suivant ajoute des corrections statiques à qualifier. Aucun bulk global déclaré vert.
## Qualification correctifs
| Source | Preuve | Résultat |
|---|---|---|
| 2d374cf7 | 9 tests agricoles, 3 tâches, 1 contraste, 3 parsings V8 sur code relu | 16/16 PASS |
| 2d374cf7 | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48247886814 | Web PASS, Android FAIL avant compilation |
| 06a049fe | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48248234843 | Web PASS : npm test, syntaxe et navigateur offline |
| 06a049fe | job 148111962312 | Android FAIL: sdkmanager introuvable, exit 127 |
| correctif suivant | SDK par chemin explicite, licences, SDK36, test unitaire et build inchangés | nouvelle CI à contrôler |
Le scénario navigateur démontre le stockage réel IndexedDB et une récolte saisie hors ligne puis relue après reload. Les 100 opérations V8 sont une sérialisation simulée, pas une recette 72h. Le stockage Android reste de démonstration (SharedPreferences), pas Room/WorkManager. Aucune intégration serveur/RLS testée. Aucun statut de recette finale attribué à l'ensemble du bulk.

## Qualification du checkpoint commerce
| Source | Preuve | Résultat |
|---|---|---|
| 3a0954b2 | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48248514763 | SUCCESS Web + Android testDebugUnitTest/assembleDebug |
| f7f0f692 | 30 cas unitaires JS (17 nouveaux) et 4 parsings directs V8 | 34/34 PASS |
| f7f0f692 | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48249317799 | queued au dernier contrôle |
| e11ac172 | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48249623375 | pending au dernier contrôle; 6 JUnit commerce ajoutés non attestés |
Les cas de marché prouvent règles locales d'allocation, réservation, annulation, exactitude XAF, rejeu et trace sans identité acheteur; Twin en lecture seule et reçu à scope strict. Pas de connexion réelle ni de confirmation de paiement. Les tests navigateur étendus sont écrits, pas encore attestés sur ces SHA. Le workflow précédent vert ne vaut pas recette de la nouvelle parité native.

## Passe intrants / laboratoire
| Source | Contrôle | Résultat |
|---|---|---|
| d60f834e | 42 tests unitaires JS + 5 parsings V8 sur code relu | 47/47 PASS |
| f7f0f692 et e11ac172 | runs 48249317799 et 48249623375 : Android | SUCCESS |
| f7f0f692 et e11ac172 | mêmes runs : Web navigateur | FAIL, état delivered absent après reload (job 148117722204) |
| 7b5681d0 | attente état committed avant reload puis assertion maintenue, E2E stock et simulation | à qualifier; run(s) [{"id":48250528821,"status":"pending","conclusion":null}] |
| 7b5681d0 | Room candidate import / isolation / CAS / restauration | test instrumenté écrit, non exécuté |

## Diversification
| SHA | Preuve | Résultat |
|---|---|---|
| 7b5681d0 | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48250528821 | Web et Android SUCCESS; test APK instrumenté assemblé uniquement |
| 593405b0 | 13 tests secteurs et 3 parsings V8 | 16/16 PASS |
| 4989c72c | E2E secteurs offline et reload | écrit, non attesté au checkpoint |
| nouveaux SHA | [{"sha":"593405b0e39475c7ff543c42183eb0d6a7deb2ec","runs":[{"id":48251328871,"status":"in_progress","conclusion":null}]},{"sha":"4989c72cce8015f34ec2bb14f145a5359643f2bf","runs":[{"id":48251445234,"status":"pending","conclusion":null}]}] | état observé, pas de vert anticipé |

## Géométrie et supply chain
| SHA | Contrôle | Résultat |
|---|---|---|
| 593405b0 | run 48251328871 | Web et Android SUCCESS |
| 4989c72c | run 48251445234 | Android SUCCESS, Web FAIL : select Événement inaccessible au locator, job 148123418755; commerce/intrants PASS |
| 502ada1a | 10 tests métier + 4 parsings directs V8 | 14/14 PASS |
| 502ada1a | CI [{"id":48254485277,"status":"in_progress","conclusion":null}] | état observé |
| commit suivant | E2E géométrie, transformation, température, équipement et persistance | écrit, non exécuté au checkpoint |
Contrôle de masse entre marché et transformation, consentement et géométrie simple, scope/version/rejeu, passeport sans coordonnées ni identité, chevauchement réservation et maintenance. Aucune qualification scientifique/cadastrale, sanitaire ou QR. Le nouveau test E2E est distinct des tests V8.

## Studio / Doctor / Experts / Coach / Library
| SHA / campagne | Preuve | Résultat |
|---|---|---|
| 502ada1a / ea7e37d5 | CI 48254485277, 48254656412 | Web + Android SUCCESS |
| 10d79a6f | CI 48288179045 | SUCCESS, recettes antérieures + tests Studio, pas E2E Studio dédié |
| fa24030d | 12 tests directs V8 + 3 parsings | 15/15 PASS |
| fa24030d | CI 48288708115 | en cours au checkpoint |
| commit présent | test/studio_e2e.py | écrit, à qualifier |
Aucune preuve de vision IA, guérison, télémétrie scientifique, accès expert réel, notification, catalogue massif, ou parité Android nouvelle. Tests logiciels distincts de validation scientifique.

## Huit axes AGRICOLTE — 09/12/2026
| SHA / campagne | Contrôle | Résultat |
|---|---|---|
| fa24030d / cdc6c8e5 | CI 48288708115 et 48288954100 | Web + Android SUCCESS (E2E Studio sur cdc6c8e5) |
| 5b49164a | 12 tests Studio + 8 tests Advanced + 3 parsings V8 directs sur sources relues | 23/23 PASS |
| a6b1f995 | CI 48292200164 | en cours |
| 5b49164a | CI 48292391362 | en attente |
| 5b49164a | 2 nouveaux tests natifs et migration Room raccordée | écrits, non prouvés par exécution à ce checkpoint |
| présent commit | E2E avancé et parcours précédent | écrit, non exécuté |
Aucun test de modèle photo, traitement réel, accès distant, notification, ou étude scientifique; aucune preuve de parité intégrale ou import 1500. 8 références éditoriales, dont 1 vidéo directe, liens uniquement.

## Couverture initiale métier
| SHA / campagne | Contrôle | Résultat |
|---|---|---|
| 48292200164 / 48292636439 | CI Web et Android | SUCCESS |
| 500fc910 | 33 dossiers, 3 tests directs + 3 parsings | 6/6 PASS |
| cbf7c0e8 | 48 dossiers, 4 tests directs + 3 parsings | 7/7 PASS |
| 48293638444 / 48293921174 | CI nouvelles | en cours / attente au checkpoint |
| commit présent | E2E lancement, persistance, revue et profil | écrit, non exécuté |
Aucun test instrumenté appareil ni effet externe; le test paramétré couvre les 48 schémas en mémoire, pas 48 parcours navigateur complets. Matrice de suivi, non certificat de couverture.

## Approfondissement transversal
| SHA / campagne | Preuve | Résultat |
|---|---|---|
| 48293921174 / 48294300704 | CI Web et Android (lancement) | SUCCESS |
| 0dc09586 | 7 suites directes V8, 5 nouveaux scénarios | 68/68 PASS |
| af8256be | 7 suites directes V8, 8 nouveaux scénarios + 63 régressions | 71/71 PASS |
| 48295187514 | CI e26e7b10 | en cours |
| 48295448964 | CI 0dc09586 | annulée |
| 48295679178 | CI af8256be | en attente |
| présent commit | test/deep_e2e.py | écrit, à qualifier |
Les tests V8 relisent les modules depuis GitHub et exécutent les assertions synchrones avec harnais direct, distinct du runner Node officiel. Aucune validation scientifique, exécution sur appareil ou preuve de transport distant.

Follow-up : 48295187514 Android SUCCESS / Web FAILURE, job 148272801262, Browser offline qualification : strict mode violation titre livraison ambigu après ajout du partiel. Correction sélecteur exact dans commerce_e2e.py, sans affaiblissement. CI suivante non prouvée à ce checkpoint.

## Passe 2
| SHA / campagne | Contrôle | Résultat |
|---|---|---|
| 48296181149 | Web / Android | Web SUCCESS, Android FAILURE classpath Maven HTTP 429 avant compilation |
| 1edc9d57 | 6 suites directes V8 | 63/63 PASS (10 field + 53 régressions) |
| a7785c17 | correctif API24 et E2E field | écrit, CI 48297471851 pending |
| 48296764842 | CI field initial | in_progress |
| 48296923091, 48297118078 | CI intermédiaires | cancelled |
JUnit irrigation écrit, non attesté exécuté sur nouveau SHA. Aucun flux externe interrogé dans l'app, aucune qualification biologique, modèle vision, LLM, droits serveur ou notification prouvés.

### Dernier contrôle de la passe 2
CI 48296764842 (c003b368) : Web et Android SUCCESS confirmés. CI 48297471851 (a7785c17) : les deux jobs en cours au dernier contrôle; la nouvelle recette terrain, le portage natif irrigation et le correctif API24 restent à qualifier sur ce SHA. Le succès intermédiaire ne vaut pas clôture de la passe.

## Passe 3
| SHA / campagne | Preuve | Résultat |
|---|---|---|
| 48297471851 | passe 2 Web et Android | SUCCESS confirmé |
| 48299127981 | acafce2b Web et Android | SUCCESS |
| b88b2a15 | 9 nouveaux + 26 régressions directes, 4 suites | 35/35 PASS |
| 48299409893 | CI intermédiaire | cancelled |
| 48299639431 | CI b88b2a15 | in_progress |
| 48299892626 | CI fcea7604 avec SQL et E2E | pending |
| présent commit | prédicat appartenance active supplémentaire | CI requise |
SQL PostgreSQL jetable avec auth.uid simulé : scénario écrit, non exécuté au checkpoint. Aucune preuve de Supabase hébergé, vrai JWT, notifications, vision, LLM, terrain, instrumenté Android ou parité complète. Catalogue 13 liens dont 5 vidéos, pas de copie ni validation éditoriale/scientifique des sources externes attestée.

### Dernier contrôle passe 3
CI 48299639431 (b88b2a15) : SUCCESS confirmé, Web et Android. CI 48299892626 (fcea7604) en cours et CI 48300199679 (3f774f55, durcissement RLS) en attente au dernier contrôle. Les nouvelles recettes PostgreSQL isolé et E2E import par lot ne sont pas encore attestées vertes. La réussite intermédiaire ne clôture pas la passe.


## Passe 4 — premier incrément multisource
- CI 48299892626 et 48300199679 : SUCCESS constatés ; PostgreSQL jetable et recette E2E sur SHA de passe 3, pas de serveur hébergé.
- 5/5 assertions nouvelles testées directement dans V8 sur knowledge.mjs préparé ; fichier Node pass4.test.mjs inclus dans glob npm existant. Qualification CI du nouveau SHA non encore attestée. 32 liens dont 5 vidéos, pas d'inférence, pas de copie de contenu tiers ni de validation scientifique.

## Passe 4 approfondissement
- 48301592754 : SUCCESS Web/Android/PostgreSQL jetable sur 96d7a9ef.
- 4/4 tests directs V8 nouveaux : fiches, climat conflictuel, scope expert, sync. Tests Node/JUnit et fixtures RPC ajoutés, CI nouveau SHA non attestée au checkpoint. Aucun modèle, terrain, vrai JWT, appareil ou transport réel.

## Passe 4 alimentation externe
- 5/5 tests catalogue V8 passés (46 références, 19 vidéos, unicité et garde documentaire), syntaxe intelligence et field-ui passée. Tests NASA mock écrits non exécutés dans V8; CI à qualifier. Pas d'appel réel au service ou vidéo vérifiée en lecture.

- 48303027497 : Web SUCCESS, SQL FAILURE syntaxe délimiteur job 148300068020 ; correction des 2 paires de délimiteurs, fixtures inchangées. Android en cours au contrôle. CI 48303310675 en attente. Nouveau SHA à qualifier.

## Passe 5
- 48303425984 : SUCCESS confirmée pour 4437af55, Web/Android/PostgreSQL jetable.
- 4/4 tests V8 nouveaux (quiz, journal, pertes pépinière, tendances bassin), syntaxe studio-ui et field-ui passée. Tests Node et SQL ajoutés, CI du nouveau SHA à qualifier. Aucune validation terrain, serveur hébergé ou appareil.

- Passe 5 parité : 1/1 test V8 de reçus ordonnés et atomiques ; 2 JUnit et E2E offline quiz écrits, non attestés sur nouveau SHA. Android compatibilité de sérialisation à qualifier.

### Contrôle de recette passe 5
Recette E2E Academy : ciblage du parent direct du titre exact pour exclure les sections ancêtres et éviter un clic sur un autre quiz; assertions de résultat et persistance inchangées. CI 48308329751 au contrôle : [{"name":"web","status":"in_progress","conclusion":null,"id":148318507569},{"name":"expert-rls-candidate","status":"completed","conclusion":"success","id":148318508149},{"name":"android","status":"in_progress","conclusion":null,"id":148318508315}]. CI 48308532144 en attente au contrôle; nouvelle CI nécessaire. Aucun vert anticipé.

## Passe 6
- 48308628325 et 48308329751 SUCCESS confirmées. 3/3 nouveaux tests V8 sur recherche, triage et journal, syntaxe UI validée. JUnit et SQL fixtures écrits, CI nouveau SHA non attestée. Aucun test scientifique, appareil ni JWT réel.

- Passe 6 Doctor natif et vision : 1/1 test V8 (preuves complètes ne permettent pas l'inférence), syntaxe UI réussie; JUnit écrit non attesté sur ce SHA.


### Checkpoint de qualification passe 6 — 09/12/2026
Résultats GitHub observés : [{"id":48309874447,"status":"in_progress","conclusion":null,"sha":"54e8598ca3a9684509bad6df4ab010e70b9abf09"},{"id":48310076063,"status":"pending","conclusion":null,"sha":"79f18810c0f598bec6df248dd4f62ed8e85e7471"}]. Jobs : [{"id":48309874447,"jobs":[{"name":"expert-rls-candidate","status":"completed","conclusion":"success"},{"name":"web","status":"completed","conclusion":"success"},{"name":"android","status":"in_progress","conclusion":null}]},{"id":48310076063,"jobs":[]}]. Les recettes Web et SQL jetable du premier incrément sont SUCCESS. 4/4 tests directs V8 des deux incréments; JUnit/CI du dernier SHA applicatif à confirmer selon états ci-dessus. Nom AGRICOLTE confirmé, identifiants techniques conservés. Raccordement distant non activé : aucune API de production, aucun JWT réel, aucun projet Supabase isolé déployé ni vérifié, aucune notification. Les procédures SECURITY DEFINER candidates restent dans schéma non exposé, revue d'exposition/autorisation serveur requise avant Data API; pas de déploiement ni dépense. Corpus local original et références de découverte, pas RAG scientifique; 46 références dont 19 vidéos, pas 1500. Modèle visuel non disponible, métriques non mesurées, preuve terrain et appareil manquantes. Passe 6 jaune; B01–B13 jaunes, B14/B15 non closes. Mise à jour documentaire sans modification applicative, pas de nouvelle recette déclenchée pour cette mise à jour.

## Passe 7
- CI 48309874447 SUCCESS; 48310076063 Web/SQL SUCCESS, Android en cours au dernier contrôle. 1/1 test V8 corpus et syntaxe UI. Tests Node, Python bridge/SQL et métriques synthétiques ajoutés; CI nouveau SHA à contrôler. Aucun poids réel évalué, aucun projet Supabase isolé disponible, aucun échange Web-APK réel. 

- Passe 7 transport : syntax only; test HTTP Web→bridge→SQL et JUnit HTTP loopback écrits. Pas de preuve d'exécution sur ce SHA au checkpoint.

- Passe 7 recherche : révision et SHA publics du candidat identifiés; téléchargement local non réussi. Jobs CI recherche-corpus et research-vision-smoke écrits, résultats non observés à ce checkpoint. Corpus et modèle non admis dans produit.


### Checkpoint final de cette intervention — passe 7 (09/12/2026)
CI 48310076063 : Android FAILURE avant compilation (Maven Central HTTP 429 sur kotlin-stdlib/reflect 2.0.21 et plugin Kotlin 2.2.21, job 148325855600); Web/SQL SUCCESS. Pas de preuve de défaut Kotlin ni de réussite Android sur ce SHA. CI 48311313327 : Web et PostgreSQL SUCCESS; log job 148328906703 confirme « AGRICOLTE isolated signed-token HTTP + SQL roundtrip PASS » et « Vision metric fixture PASS, no actual model evaluated ». Ce test HTTP utilise Python client et JWT HS256 de fixture, auth.uid simulé, PostgreSQL jetable; pas de vrai JWT Supabase, ni véritable APK-Web connecté. Etats au contrôle : [{"id":48310076063,"jobs":[{"name":"android","status":"completed","conclusion":"failure"},{"name":"web","status":"completed","conclusion":"success"},{"name":"expert-rls-candidate","status":"completed","conclusion":"success"}]},{"id":48311313327,"jobs":[{"name":"android","status":"in_progress","conclusion":null},{"name":"web","status":"completed","conclusion":"success"},{"name":"expert-rls-candidate","status":"completed","conclusion":"success"}]},{"id":48311838475,"jobs":[]}]. 48311503857 cancelled, remplacée par CI 48311838475 sur 9f497e713374210bf14fe4c3fb7e42a1ad2cfda4, avec 5 jobs prévus dont ingestion OA et inférence synthétique candidat. Aucune preuve des deux nouveaux jobs encore acquise. Couverture des quatre périmètres de construction 4/4, clôture fonctionnelle/scientifique complète 0/4. Priorités résiduelles : corpus complet et contrôlé intégré au produit, acquisition d'images annotées terrain indépendantes et droits, modèle réellement validé, authentification réelle sur environnement AGRICOLTE isolé, rattachement des journaux et synchronisation bidirectionnelle Web/Android (recettes appareil). Pas de modification de projet Supabase partagé, aucune dépense engagée volontairement, pas de mise en production. Continuite et preuves mises à jour sur branche work/kultiva; B01–B13 jaunes, B14/B15 non closes.


## Passe 8 — élargissement fonctionnel (09/12/2026)
Rôle Principal Agritech Platform, Applied AI & End-to-End Integration Architect; revue interne métier production, Android, intégration et recherche. Base 82147348eabdfa21c1bf1290b1b8ca610f8b1aee. CI 48311313327 SUCCESS 3/3; CI 48311838475 Web, SQL/HTTP (vrai adaptateur Node) et vision smoke SUCCESS; corpus FAILURE timeout réseau, Android en cours au contrôle. Vision réelle : 3 négatifs synthétiques, 1/3 rejet correct, ECE 0.7583482, F1 non calculable, SHA conforme. Modèle non admis, registre corrigé. Corpus : récupération Europe PMC puis NCBI EFetch en secours, contrôle DOI/PMCID/CC BY-CC0 inchangé, traitement parallèle des deux articles, provenance/empreinte brute et rapport échecs partiels, CI non verte si un article manque. Fixture de repli ajoutée. Android : pépinière création/perte/transfert, conservation quantitative, contrôle exploitation/culture/cycle/date/version, replay, clôture cycle protégée, persistance JSON rétrocompatible, formulaires Compose, JUnit écrit. Web : suivi animal chronologique et validation stricte date synthèse, cache v30. 1/1 test V8 métier passé. Dernier SHA à qualifier. Aucun changement de serveur partagé, aucune activation vision, aucun diagnostic validé. B01–B13 jaunes, B14/B15 non closes.

### Passe 8 — exploitation du corpus et lecture bidirectionnelle
Base 807984166c58ba2bcf866d174c71957e807ec8c7. Import local explicite de packs JSON de recherche (200k caractères, 500 passages, 5 packs), vérification schéma/DOI/PMCID/licence déclarée, attribution, empreintes et unicité; packs partiels explicités, recherche de passages dans l'UI Academy, persistance journal; aucun droit vérifié par simple déclaration ni diagnostic. 2/2 tests directs V8 et syntaxe UI/adaptateur réussis. Transport isolé : lecture des observations par dossier et organisation, max 100 sans troncature silencieuse, refus cross-org et après révocation, adaptateurs Web/Kotlin push/pull; test Node réel contre serveur PostgreSQL enrichi, JUnit loopback enrichi. Pas de fusion automatique dans le journal métier, pas de vrai JWT Supabase, pas de raccordement APK en réseau ni de synchronisation générale. Cache v31. Nouvelle CI requise. Aucun achat ni production.

### Checkpoint passe 8 — correction du test Android et preuves (09/12/2026)
CI 48311838475 terminée : 3/5 jobs SUCCESS Web, PostgreSQL/HTTP et vision smoke; corpus FAILURE timeout; Android FAILURE à compileDebugUnitTestKotlin (job 148331465297, com.sun.net.httpserver.HttpServer inaccessible sur classpath Android, erreurs en cascade). Remplacement du serveur de test par ServerSocket standard, boucle bornée, vérification réelle des requêtes/jetons et réponses HTTP push/pull, assertions scope et rejet externe conservées; aucune réduction des assertions ni changement SDK. CI intermédiaires : [{"id":48312960528,"jobs":[{"name":"expert-rls-candidate","status":"completed","conclusion":"success"},{"name":"research-vision-smoke","status":"completed","conclusion":"success"},{"name":"android","status":"in_progress","conclusion":null},{"name":"web","status":"completed","conclusion":"success"},{"name":"research-corpus","status":"completed","conclusion":"success"}]},{"id":48313257977,"jobs":[]}]. 3/3 tests directs V8 des incréments passe 8, qualification complète du dernier SHA non acquise. Les chantiers pépinière native, recherche/import local, robustesse corpus, lecture bidirectionnelle observations et modèle candidat avancés, mais corpus réel, droits/terrain, sync globale et authentification hébergée restent ouverts. Le modèle candidat a échoué à rejeter 2/3 négatifs synthétiques; son exécution technique verte ne valide pas le modèle. B01–B13 jaunes; B14/B15 non closes. Aucune modification de production ni achat.

### Preuve d'ingestion effective — passe 8
CI 48312960528, job 148334732742 SUCCESS : 2/2 articles, 112 passages, 0 échec; SHA-256 du JSON b8cf3d4288f6f966a37d5de2b27266e5fa37e61e745500d25b0f035d8515f18d; artefact 16291527148 (agricolte-oa-research-corpus.zip, 30083 octets, rétention 7 jours). Web, SQL/HTTP et vision smoke également SUCCESS sur 80798416, Android en cours au contrôle. L'import UI local a été construit ensuite sur 1392f40f, pas de preuve d'import du vrai artefact dans une instance applicative; test direct sur fixture. CI 48313257977 annulée, 48313419736 pending sur b94c88a2. Cette preuve confirme la collecte ciblée et non un corpus exhaustif ou une validation scientifique. Aucun modèle admis. Passe 8 jaune. Documentation seule, pas de nouvelle CI déclenchée.


## Passe 9 — constructions métier élargies (09/12/2026)
Rôle directeur Principal Agritech ERP & Native Offline Architect, revue interne des périmètres élevage, aquaculture, finance et coopératives. Base 77f0586cb964a9dea4f3d732f32a4517f44334bf. CI 48312960528 Web/SQL/corpus/vision SUCCESS, Android FAILURE sur ancien test com.sun déjà corrigé dans b94c88a2; 48313419736 en cours au contrôle. Android : portage du registre cheptel (entrées, sorties, naissance, mortalité, alimentation, pesée, vaccination déclarée, observation), bassin/cycle piscicole (mortalité, récolte, alimentation, pesée, observation eau et clôture), registre financier déclaratif cinq natures, doublons, verrouillage, totaux par ferme. État JSON rétrocompatible, journal natif, isolation ferme, versions, dates et conservation d'effectif. UI Compose connectée au reducer existant; 2 JUnit écrits. Web : suspension/réactivation adhésion avec capacité, annulation engagement, protection date cheptel/pisciculture et clôture après mesure eau, formulaires; 2/2 tests V8 réussis et syntaxe UI. Cache v32. Aucun paiement, prescription, comptabilité réglementaire, synchronisation distante ni production. Dernier SHA à qualifier.

### Passe 9 — logistique, transformation, finance et multisite
Base 9439b8d7315ccf2879a17c4820b68c4d4bf7d70c. Réutilisation dossiers transport et commandes canoniques : transitions départ/réception/retour/annulation, ordre chronologique, référence, confirmation, version, contrôle commande livrée avant réception, rappel bloque départ/réception, une expédition active par commande; UI. Re-quarantaine lot transformé précédemment libéré, trace effective du rappel et livraisons dans passeport local. Finance : synthèse période par ferme, distinction déclarations figées, solde et budget restant, ref normalisée, pas comptabilité légale ni paiement. Coop : exclure engagements annulés du total. Multisite : consolidation locale des exploitations visibles, sans présumer de droits distants ni hiérarchie. 3/3 tests V8 directs, syntaxe trois UI; cache v33. Pas de transporteur notifié, certification, synchronisation globale ou production. CI à qualifier.

### Checkpoint passe 9 — 09/12/2026
CI 48313419736 sur b94c88a2 : 5/5 SUCCESS Web, Android, SQL/HTTP, corpus et vision smoke; correction ServerSocket et import local passés en CI, sans preuve d'import du vrai artefact en instance, ni diagnostic validé. CI passe 9 au contrôle : [{"id":48314505866,"sha":"96defbb7407f81a3a1ab6a995f59cadfc0f68ad8","status":"pending","conclusion":null},{"id":48314249227,"sha":"9439b8d7315ccf2879a17c4820b68c4d4bf7d70c","status":"in_progress","conclusion":null},{"id":48313419736,"sha":"b94c88a265ffa0e5f0f116b8adad4f4830578426","status":"completed","conclusion":"success"},{"id":48313257977,"sha":"1392f40f0699d946bc4c40e27b2def9a69302988","status":"completed","conclusion":"cancelled"},{"id":48312960528,"sha":"807984166c58ba2bcf866d174c71957e807ec8c7","status":"completed","conclusion":"failure"}]. Jobs premier incrément 48314249227 : [{"name":"research-vision-smoke","status":"completed","conclusion":"success"},{"name":"android","status":"in_progress","conclusion":null},{"name":"research-corpus","status":"completed","conclusion":"success"},{"name":"web","status":"completed","conclusion":"failure"},{"name":"expert-rls-candidate","status":"completed","conclusion":"success"}]. Dernier SHA applicatif 96defbb7407f81a3a1ab6a995f59cadfc0f68ad8; 5/5 nouveaux tests V8 directs (2 secteurs/coops + 3 transport/finance/qualité), syntaxe UI vérifiée, 2 JUnit écrits; nouveau build non encore attesté. Sept périmètres avancés : élevage, aquaculture, finance, coopérative, logistique, transformation/trace, consolidation locale multisite. Pas de clôture globale; restent notamment parité native autres modules, comptabilité réglementaire, authentification hébergée, sync métier complète, corpus étendu, validation vision indépendante, marché/publication/paiement réels. B01–B13 jaunes, B14/B15 non closes. Aucune modification de production ni dépense volontaire. Continuité et preuves actualisées; commit documentaire seul ne déclenche pas de nouvelle CI.

### Correctif E2E passe 9
CI 48314249227, Web FAILURE job 148339375454 : secteurs_e2e.py attend le texte « 2500 FCFA · paiement non vérifié », perturbé par insertion du statut pledged. Libellé historique préservé, annulation affichée distinctement, compte membres actifs corrigé, états adhésion visibles en français. Recette E2E élargie : suspension, réactivation, annulation et persistance offline après reload, assertions initiales conservées. Cache v34. Syntaxe UI passée; nouvelle CI requise. Aucun vert anticipé. CI 48313419736 (passe 8) 5/5 SUCCESS confirmée.


## Passe 10 — commerce et parité métier (09/12/2026)
Rôle Principal Agritech ERP, Commerce & Distributed Systems Architect. Base 6ef3e6eda31fd17d28282d2048fe96b95423ec86; CI 48314753588 SUCCESS. Livraison locale : Android livraisons fractionnées, annulation du seul reliquat, clôture offre, calcul du stock après clôture, conservation des montants livrés; Web annulation reliquat avec libération de la quantité non livrée, trace et replay, UI. 1/1 test V8 direct, syntaxe UI validée, JUnit ajouté non encore exécuté. Cache v35. Aucun paiement, publication externe, livraison vérifiée ni synchronisation distante. Dernier SHA à qualifier.

### Passe 10 — coopératives et équipements natifs
Base 4bfb3fcab6682b15a33ff3b2408abe53207250c5. Android : groupe, adhésions, capacité active, suspension/réactivation, engagements/cotisations déclarés, annulation et agrégation; équipements, réservations à dates inclusives, refus chevauchement, retour/annulation, maintenance interdite pendant réservation, réouverture. Réutilisation reducer Agriculture (rejeu, identifiants, versions) et stockage JSON, champs optionnels rétrocompatibles; Compose connecté au journal natif. Deux JUnit ajoutés (capacité, cross-ferme, persistance, collision, maintenance), non encore attestés. Aucun encaissement, compte salarié réel, réservation externe ou serveur modifié. Pas de parité complète transformation/logistique ni sync globale. CI à qualifier.

### Passe 10 — transformation native et rapprochement commercial
Base 0e3a836154415c497477998bf85dba861e260992. Android transformation : consommation du stock canonique récolte (offres ouvertes et livraisons clôturées incluses), conservation masse, perte calculable, quarantaine/libération/rejet/re-quarantaine déclaratifs, relevé froid, historique JSON; UI et JUnit. Correction trace annulation reliquat Android. Web : tableau rapprochement intentions/valeurs livrées, alerte intentions multiples, aucun encaissement déduit. 1/1 test V8 direct, syntaxe UI; cache v36. Aucun certificat sanitaire ni comptabilité réglementaire; pas de vente des produits transformés ni synchronisation hébergée. CI à qualifier.

### Passe 10 — collaborateurs et affectations locales
Base b6db6ed2540d3541229c2a28a172152ba89c64b4. Deux nouveaux dossiers Web connectés à la même ferme : registre collaborateur (alias unique, fonction, date, consentement, revue, suspension/réactivation) et affectation (membre actif, durée max 1440 min, référence unique, revue et clôture). Refus cross-ferme et suspension si mission non clôturée à la date; synthèse 360 des collaborateurs et missions terminées. Ce ne sont PAS des sous-comptes authentifiés, aucun rôle d'accès réel, aucune paie. 1/1 test V8 direct et syntaxe UI. Cache v37. Pas d'extension corpus dans cette intervention, pas de sync globale. CI à qualifier.

### Checkpoint passe 10 — 09/12/2026
CI 48314753588 (passe 9) SUCCESS 5/5. CI 48316112101 (premier incrément 4bfb3fca) : les 5 jobs sont SUCCESS Web, Android, PostgreSQL/HTTP, ingestion et smoke vision; état workflow au relevé ci-dessous. Incréments intermédiaires 48316383792 et 48316638536 annulés par concurrence. Dernier état API : [{"id":48316824831,"sha":"3a8aed957fb60926acbb1d85535a360b8cab561f","status":"in_progress","conclusion":null},{"id":48316638536,"sha":"b6db6ed2540d3541229c2a28a172152ba89c64b4","status":"completed","conclusion":"cancelled"},{"id":48316383792,"sha":"0e3a836154415c497477998bf85dba861e260992","status":"completed","conclusion":"cancelled"},{"id":48316112101,"sha":"4bfb3fcab6682b15a33ff3b2408abe53207250c5","status":"completed","conclusion":"success"},{"id":48314753588,"sha":"6ef3e6eda31fd17d28282d2048fe96b95423ec86","status":"completed","conclusion":"success"},{"id":48314505866,"sha":"96defbb7407f81a3a1ab6a995f59cadfc0f68ad8","status":"completed","conclusion":"cancelled"}]. Tests directs nouveaux 3/3 (reliquat, rapprochement, collaborateurs) + 4/4 tests directs de régression launch avec fixture étendue aux deux nouveaux domaines, total 50 domaines structurés testés. JUnit ajoutés coop/équipements/transformation; non attestés sur dernier SHA. Couverture métier avancée : commerce local Web/Android, coopérative native, équipements natifs, transformation native, rapprochement commercial et collaborateurs/affectations Web. Reste : sous-comptes/authentification réels et autorisations, comptabilité réglementaire, parité native logistique, synchronisation complète, enrichissement du corpus, validation vision, transactions et publication réelles. Aucun modèle admis, aucun serveur partagé ni production modifié, aucune dépense volontaire. B01–B13 jaunes, B14/B15 non closes. Dernier commit contient mise à jour de la fixture de régression et docs, qualification complète à confirmer.


## Passe 11 — habilitations et journal financier serveur candidat (09/12/2026)
Rôle Principal Agritech ERP & Distributed Authorization Architect. Base babc22fc36c602b84589f5e98b9db25ae0e36a45; passe 9 et premier incrément passe 10 CI SUCCESS, dernière CI passe 10 48317028982 en cours au contrôle. Construction PostgreSQL isolée : sites, rôles attribuables à membres organisation actifs (administrateur initial provisionné par opérateur de confiance), délégation finance/terrain/logistique/lecture, révocation, audit des habilitations, aucun auto-élargissement administrateur; RLS finance limitée administrateur/finance, écritures RPC uniquement, sérialisation site, contrôle version et idempotence exacte par acteur, journal financier record/lock et confirmations serveur non comptabilisées. Tests SQL négatifs et positifs écrits, intégrés au job CI isolé. Non déployé, auth.uid de fixture; aucune création compte réel, aucune modification Supabase distant, aucun paiement ni comptabilité légale. Aucun résultat CI nouveau revendiqué.

### Passe 11 — raccordement HTTP financier isolé
Base 3cec2fdfb04b480569d7689ae5edd2a085500855. Endpoints push/pull limités journal financier, jetons de fixture signés, contrôle organisation + site côté SQL, pagination séquence monotone, rejeu exact, révocation immédiate, adaptateur Web Node et test réel HTTP/PostgreSQL écrit; assertions refus reçu comptabilisé, mauvais site, curseur régressif. Aucun raccord à l'interface réelle ni journal Android; aucune activation serveur partagé. Syntaxe adaptateur vérifiée, qualification CI attendue. Pas de comptabilité légale ni de paiement.

### Passe 11 — logistique native et durcissement du transport financier
Base b66e266d11aeda8ac76490090e4c4df9abae1875. Android : planification transport depuis commande réservée/partielle, capacité restante, départ, réception seulement après livraison, retour, annulation, interdiction départ concurrent pour même commande, contrôle dates/version/ferme/rejeu, historique JSON et UI. JUnit écrit; absence de rappels natifs (parité partielle), aucun prestataire connecté. Finance Web : liste explicite champs envoyés, impossibilité d'écraser siteId par attribut additionnel, test de régression ajouté. Syntaxe adaptateur passée. CI passe 10 48317028982 SUCCESS 5/5 sur babc22fc; passe 11 48317725019 annulée et 48317948951 en attente au contrôle. Qualification dernier SHA non acquise. Aucun compte authentifié réel, journal natif finance distant, ni production.

### Checkpoint de qualification passe 11 — 09/12/2026
CI 48317028982 sur babc22fc : SUCCESS 5/5 (passe 10). CI 48317948951 sur b66e266d, job 148352440538 SUCCESS : logs « AGRICOLTE finance site roles, replay, scope and revocation PASS », « AGRICOLTE finance Web HTTP push/replay/pull PASS », « AGRICOLTE finance HTTP token scope and revocation PASS ». Preuve réelle Node→HTTP loopback→PostgreSQL 16 jetable, auth.uid simulé, jetons signés fixture; aucun compte ni session Supabase réelle. Etats jobs au checkpoint [{"id":48317948951,"jobs":[{"name":"research-corpus","status":"completed","conclusion":"success"},{"name":"expert-rls-candidate","status":"completed","conclusion":"success"},{"name":"research-vision-smoke","status":"completed","conclusion":"success"},{"name":"web","status":"completed","conclusion":"success"},{"name":"android","status":"in_progress","conclusion":null}]},{"id":48318180808,"jobs":[]}]. Dernier SHA applicatif 1854d5100edffb44fbf9bd09e7dacf70ba632273, logistique Android et durcissement siteId non encore entièrement qualifiés. Quatre périmètres avancés : habilitations par site, journal financier versionné, transport HTTP finance et logistique Android. Pas d'intégration interface finance réelle ni journal natif distant, pas de sync métier générale; permissions terrain/logistique/lecteur non implémentées hors refus finance; création comptes, comptabilité réglementaire, acheteurs/fournisseurs/transporteurs externes, My NAXA abonnement, corpus massif et validation vision restent ouverts. Aucun changement de production, de Supabase partagé ou dépense volontaire. B01–B13 jaunes, B14/B15 non closes. Mise à jour docs seule, sans déclenchement CI.


## Passe 12 — raccordement et cohérence des journaux (09/12/2026)
Rôle Principal Agritech Enterprise Platform & Distributed Systems Architect. Base 0eb05c101c04c8d58f9f2f1ac70d7ae1fbd77aa8; CI 48318180808 sur 1854d510 SUCCESS 5/5. Finance Web : correction du prédicat référence normalisée (comparaison manquante bloquait toute deuxième écriture), conversion explicite des déclarations/locks locaux en événements candidats sans fausse confirmation, projection atomique lecture seule du journal distant avec curseur, version, contrôle scope, référence, montant, refus reçu comptabilisé et replay de page. Node intégration HTTP réelle enrichie de la projection. 2/2 tests directs V8 réussis. Pas de fusion automatique, aucune interface connectée ni auth réelle. Audit donneur My NAXA branche work/my-naxa-loyable-identity-v2-20261208, SHA 7329f6b693d58d2ca499cca27909a534ee6821ab : subscription-reconciliation.mjs et subscription-ussd.mjs; AGRICOLTE absent allowlist USSD. Aucune modification du donneur. CI dernier SHA à qualifier.

### Passe 12 — parité du protocole financier et documentation spécialisée
Base 60b99cc3b9a34d11ae87f2669fd15c6d2907ba6e. Android : conversion des événements finance natifs, protocole JSON identique Web/SQL, transport loopback push/pull borné, vérification scope/versions/curseur, projection lecture seule atomique et totaux; JUnit écrit avec fixtures communes de record/lock, refus page falsifiée et distante. UI native nombre événements locaux; Web préflight explicite sans transmission, aucune association org réelle (scope factice pour contrôle format uniquement), aucune confirmation fabriquée. Cinq références éditoriales supplémentaires vérifiées (FAO aquaculture et revues post-récolte DOI 10.1016/j.jspr.2025.102727, 10.1146/annurev-resource-111820-020601); pas de copie de textes, 51 liens dont 19 vidéos. Cache v38. Syntaxe UI vérifiée; tests natifs et CI à confirmer. Pas de connexion compte réel, aucun paiement ni synchronisation complète.

### Passe 12 — contrat d'abonnement My NAXA et régression catalogue
Base 1df185b128c7ec95d7261eb761aa413d372cf3b8. Reprise exacte de subscription-reconciliation.mjs et ba-pricing.mjs du SHA donneur 7329f6b693d58d2ca499cca27909a534ee6821ab, isolées en candidat serveur; préparation via catalogue/destination/account de confiance, pas de tarif AGRICOLTE approuvé ni inscription centrale; refus sans enregistrement, validation rapprochement/expiration selon donneur, aucune commission/droit/USSD/transaction effective. 2/2 tests V8 réussis (tarifs fixtures uniquement). Correction préflight Web sans association fictive org/site, fixture catalogue 51 liens/19 vidéos, cache v39. Pas de modification My NAXA ou Supabase partagé. CI à qualifier.

### Passe 12 — extension des habilitations opérationnelles
Base 53e8a5f399e3b76770aad7844d9d0a49799587b9. SQL site : journal d'observations terrain/logistique (record/review), RLS domaine, lecteur non financier, revue admin, contrôle scope/version/référence/rejeu, révocation. Tests SQL négatifs et positifs branchés CI PG isolé. Ne modifie ni stocks ni livraisons réelles; pas de client HTTP opérationnel ni raccordement aux interfaces pour ce journal. Aucune création d'identité réelle. CI à qualifier.

### Passe 12 — transport HTTP des journaux opérationnels
Base 514d6abf6da095264e13d0d921ae6399a1c026c8. Extension passerelle loopback : push/pull des observations terrain/logistique par domaine, site et org; RLS et RPC vérifient droits, pagination, replay, revue admin, lecteur non financier, refus après révocation. Recette réelle Python HTTP→PG écrite, sans raccordement stock/commande, sans UI client connectée. CI précédente 48321646371 : Web/SQL/corpus/vision SUCCESS, Android FAILURE dépendances Maven HTTP 429 avant compilation. 48321956148 : Web FAILURE fixture 51!==46 corrigée sur 53e8a5f3; qualification ultérieure requise. Pas d'activation réelle.

### Checkpoint final passe 12 — 09/12/2026
CI 48318180808 passe 11 SUCCESS 5/5. Passe 12 : cinq commits applicatifs 60b99cc3, 1df185b1, 53e8a5f3, 514d6abf, 5b9ab559. 4/4 nouveaux tests directs V8 (finance 2, abonnement 2), syntaxe UI et projection vérifiée. CI 48321646371 Web et SQL/HTTP finance SUCCESS (projection Node ajoutée), corpus/vision SUCCESS, Android FAILURE job 148365474812 HTTP 429 Maven Central avant compilation. CI 48321956148 Web FAILURE job 148368496487 : seul défaut constaté ancien test catalogue 51!==46; corrigé en 53e8a5f3, pas d'affaiblissement des contrôles droits/unicité. CI intermédiaires 48322554516 et 48322745623 annulées; dernier SHA 5b9ab559c1908a0bcb68532042e90a6f5460d895. Etats des campagnes au checkpoint : [{"id":48321646371,"jobs":[{"id":148365474812,"name":"android","status":"completed","conclusion":"failure"},{"id":148365475096,"name":"research-vision-smoke","status":"completed","conclusion":"success"},{"id":148365475344,"name":"expert-rls-candidate","status":"completed","conclusion":"success"},{"id":148365475478,"name":"research-corpus","status":"completed","conclusion":"success"},{"id":148365475522,"name":"web","status":"completed","conclusion":"success"}]},{"id":48321956148,"jobs":[{"id":148368495244,"name":"research-vision-smoke","status":"completed","conclusion":"success"},{"id":148368495858,"name":"android","status":"in_progress","conclusion":null},{"id":148368496126,"name":"expert-rls-candidate","status":"completed","conclusion":"success"},{"id":148368496136,"name":"research-corpus","status":"completed","conclusion":"success"},{"id":148368496487,"name":"web","status":"completed","conclusion":"failure"}]},{"id":48323017369,"jobs":[]}]. Couverture : projection et mapping des journaux financiers Web/Android, préflight UI sans transmission, observation terrain/logistique serveur rôle/site/org et HTTP candidat, contrat My NAXA avec deux fichiers donneurs exacts, 5 références scientifiques/techniques (51 liens dont 19 vidéos, corpus collecté ciblé antérieur 112 passages). Aucun nouveau corpus intégral ingéré ni modèle scientifique admis. Pas d'auth Supabase réelle, création de sous-comptes réels, correspondance site/organisation distante, synchronisation canonique des stocks/commandes et autres agrégats, comptabilité réglementaire, inscription AGRICOLTE dans My NAXA, tarifs approuvés ou encaissement. Les recettes SQL/HTTP activité et Android du dernier SHA ne sont pas encore attestées. Aucune modification My NAXA/Supabase partagé ou production, aucune dépense volontaire. B01–B13 jaunes, B14/B15 non closes. Passe 12 jaune. Documents actualisés, commit documentaire seul ne déclenche pas de CI.


## Passe 13 — journal canonique de production, stocks, commandes et coopératives (09/12/2026)
Rôle Principal Agritech ERP, Distributed Data & Supply Chain Architect. Base 03d0e954d5476759f826548aee2f70f695731284. Passe 12 CI 48323017369 Web/SQL/corpus/vision SUCCESS; Android FAILURE Maven HTTP 429 avant compilation. Réutilisation directe de six reducers Web et leurs dépendances dans un service candidat serveur : 3 fonctions exposées par module, 28 types de commandes allowlist (production, stocks intrants, plans, offres, commandes, transformation, coopératives, rappel local). Serveur calcule l'état, client ne fournit jamais le snapshot; rôle admin site/org uniquement, journal persistant PostgreSQL avec CAS révision, verrou site commun aux habilitations, replay exact par acteur, RPC privilégiées non accessibles aux clients, refus collision/scope et limite 1000 événements par site (pas de production). Test HTTP réel Python→Node→PG écrit, assertions conservation quantités, capacité, reliquat, refus état périmé, org/lecteur. 1/1 test direct V8 avec reducers existants réussi. Pas encore de CI du dernier SHA, pas de raccordement réel aux interfaces ni transport Android, pas de migration d'anciens journaux. Aucun serveur partagé, aucune transaction réelle.

### Passe 13 — adaptateurs et préflight local
Base afa466a6894b03d214947812fcc6e5d6457fedd6. Web transport loopback push/read, vérification indépendante du snapshot par replay des reducers, rejet conflit et faux reçu paiement; intégration Node réelle ajoutée à la recette HTTP. Android mapping explicite d'un sous-ensemble production/commerce/coops/transformation, adaptateur push/read borné, préflight bloque historique incomplet (annulation engagement ancien sans date, opérations non couvertes); aucun merge Room automatique, contrôle de snapshot natif structure/scope seulement. Interface Web et Android préflight sans transfert; cache v40. JUnit écrit, tests JS écrits; qualification CI attendue. Maven 429 : 3 tentatives bornées uniquement si erreur réseau 429, sinon arrêt immédiat; aucune modification versions/dépôts, assertions conservées. Aucun environnement distant activé.

### Passe 13 — concurrence et cohérence des clients
Base 33b4bdbd552c6a8e6c4f4daaedbb17e7117ef125. CI 48327009731 sur afa466a6, Web/SQL/corpus/vision SUCCESS, Android en cours au relevé. Job 148384776881 preuve log « AGRICOLTE canonical production, stock, order, transformation and cooperative HTTP PASS » : exécution réelle Python→Node (reducers existants)→PostgreSQL jetable; refus stock double affecté, dépassement réservation, capacité membre, révision périmée, org/lecteur; rejeu exact. Test concurrence supplémentaire écrit : deux clients visent 2 000 g chacun sur 3 000 g libres, un seul commit autorisé, vérification CAS et snapshot. Préflight natif : nouvelles annulations engagement avec date issue du formulaire, anciennes sans date bloquées. Durcissement lecture JSON native (requireNotNull). Pas de test concurrence observé sur dernier SHA, pas de production. Limite explicite : admin seul pour snapshot canonique mixte, 1000 événements, aucun merge automatique, pas de provisionnement réel, pas d'auth réelle ni d'accès réseau APK. Pas de comptabilité réglementaire ni nouveau corpus massif dans cette passe.

### Checkpoint final passe 13 — 09/12/2026
Passe 12 48323017369 : 4/5 SUCCESS, Android FAILURE Maven 429 (avant compilation); log 148371111539 confirme finance + activity SQL/HTTP PASS et contrat abonnement job vert. Passe 13 : trois commits applicatifs afa466a6,33b4bdbd,f3d7ed3c. 48327009731 sur afa466a6 : Web 148384776876, SQL/HTTP 148384776881, corpus 148384776491, vision smoke 148384776806 SUCCESS; Android 148384776134 in_progress au contrôle. Test direct V8 canonique 1/1; vraie recette HTTP avec PostgreSQL 16 et les reducers Node : PASS attesté. 48327395774 annulée; 48327616544 queued sur f3d7ed3c44a5c492665c0becafbc18ed08328fd0; nouvelles assertions client Web replay, mapping Kotlin et concurrence non encore qualifiées. Trois tentatives Gradle bornées sur 429 uniquement. 28 commandes candidates réparties production, récolte, intrants/plans, commerce, transformation, coopératives/rappels; réutilisation des six reducers. Limites : journal isolé, rôle administrateur seul, provisionnement site de fixture, 1000 événements/site, aucune fusion Room/IndexedDB, aucun JWT Supabase réel ni raccordement interfaces réseau. Habilitations terrain/logistique existantes séparées. Aucun règlement externe, aucun paiement, aucun tarif nouveau. Pas de déploiement, aucune modification My NAXA/Supabase partagé. Comptabilité réglementaire, corpus massif, validation vision, intégration réelle My NAXA et synchronisation multi-appareils restent ouverts. B01–B13 jaunes, B14/B15 non closes. Passe 13 jaune. Continuité et preuves actualisées; commit documentaire seul ne déclenche pas CI.

### Follow-up qualification passe 13 — 09/12/2026
CI 48327009731 (afa466a6) SUCCESS 5/5, Android job 148384776134 BUILD SUCCESSFUL in 3m 13s. Dernière CI 48327616544 (f3d7ed3c) in_progress/non conclu : [{"name":"expert-rls-candidate","status":"completed","conclusion":"success","id":148387645248},{"name":"android","status":"in_progress","conclusion":null,"id":148387645693},{"name":"research-corpus","status":"completed","conclusion":"success","id":148387645779},{"name":"web","status":"completed","conclusion":"success","id":148387645855},{"name":"research-vision-smoke","status":"completed","conclusion":"success","id":148387646275}]. Web job 148387645855 : 156/156 tests Node, 0 échec, dont vérification snapshot par rejeu et rejet reçu falsifié; job Web SUCCESS. SQL/HTTP job 148387645248 SUCCESS : logs « AGRICOLTE canonical Web adapter verified replay snapshot PASS », « AGRICOLTE canonical concurrent stock allocation CAS PASS », « AGRICOLTE canonical production, stock, order, transformation and cooperative HTTP PASS ». Concurrence 2 x 2000 g sur 3000 g libres : un commit, un conflit 409, conservation du stock. Recettes environnement isolé, aucune auth réelle, fusion multi-appareils, paiement ni production. Dernier Android non vert tant que non attesté; qualification métier globale B01–B13 partielle, B14/B15 non closes. Mise à jour documentaire uniquement.


## Passe 14 — élevage, aquaculture et habilitations granulaires (09/12/2026)
Rôle Principal Agritech Enterprise Platform, Distributed Systems & Security Architect. Base 4deb50f9bdde41f9723b7420aaf9d5d0bdebdb89. Passe 13 48327616544 SUCCESS 5/5, y compris Android. Extension du journal canonique à 34 commandes (+6 cheptels, événements, bassins, cycles et clôtures piscicoles), réutilisation reducer secteurs; alignement Web sur refus événement après effectif nul, mapping Kotlin. Habilitation terrain limitée aux six commandes, projection terrain séparée sans commerce/finance/outbox, contrôle au commit sous verrou site, reçu persistant accessible au seul acteur encore autorisé, révocation. Recette HTTP étendue (effectifs, refus surquantité, clôture, lecture filtrée, accès interdit, révocation) et JUnit écrit; 1/1 test direct V8 secteur réussi avec reducer existant. Cache v41. Pas d'identités réelles ni serveur hébergé, pas de fusion automatique. Qualification CI du nouvel incrément attendue.

### Passe 14 — conflits et persistance des confirmations
Base 443e4bff934766a6fc0a983189da9fa2c5e2ca6f. Plan de rapprochement Web : snapshot vérifié par rejeu, historique local complet exigé, séparation événements observés et à envoyer, refus collision et version périmée; révision modifiée exige confirmation explicite de rebase, aucune fusion ni réécriture locale. Récupération des reçus propres via endpoint serveur, confirmation persistée avant opération suivante, arrêt sur conflit et reprise par lecture; IndexedDB dédié, CAS par site/org/acteur local, aucun jeton stocké. Recette Node réelle de réponse perdue/rejeu et test navigateur de persistance/rechargement écrits. Android : récupération de reçu, registre sérialisable et dépôt Room séparé avec CAS (schéma inchangé), JUnit écrit; pas de test Room sur appareil, pas de fusion journal. Un contrôle direct V8 du registre et syntaxe modules réussi; CI complète à qualifier. Cache v42. Pas de création session réelle ni UI réseau connectée. La portée admin du rapprochement intégral reste volontairement conservée.

### Checkpoint passe 14 — 09/12/2026
Passe 13 : CI 48327616544 terminée SUCCESS 5/5, Android job 148387645693 SUCCESS, 156/156 tests Web. Passe 14 : commits applicatifs 443e4bff et cd1fa6f9; six nouvelles commandes canoniques (+6, 34), rôles terrain granulaires et projection filtrée, récupération des reçus propres, plan de réconciliation explicite et dépôts confirmations IndexedDB/Room. Premier incrément CI 48329122342 Web job 148392358014 SUCCESS, 157/157 tests, 0 échec; SQL/HTTP job 148392358157 SUCCESS, log « AGRICOLTE canonical livestock aquaculture field scope and receipt revocation PASS », conservation et concurrence antérieures restent PASS. Auth fixture signée uniquement. Etats exacts au checkpoint : [{"id":48329122342,"jobs":[{"id":148392357168,"name":"research-corpus","status":"completed","conclusion":"success"},{"id":148392357691,"name":"android","status":"in_progress","conclusion":null},{"id":148392358014,"name":"web","status":"completed","conclusion":"success"},{"id":148392358157,"name":"expert-rls-candidate","status":"completed","conclusion":"success"},{"id":148392358196,"name":"research-vision-smoke","status":"completed","conclusion":"success"}]},{"id":48329592577,"jobs":[]}]; dernier run pending/non conclu. Deux contrôles directs V8 (secteurs et registre de reçus) réussis. Recettes du second incrément Node récupération après réponse perdue, navigateur IndexedDB et JUnit/compilation natives ajoutées; ne pas déclarer réussies avant preuves. Pas de vrai compte ni Supabase Auth, pas d'UI synchronisée, pas de fusion Room/IndexedDB, pas de rôle logistique canonique (journal observation séparé seulement), pas de comptabilité réglementaire, pas de nouveau corpus massif ni modèle admis, pas d'intégration My NAXA réelle. Rôle administrateur conservé pour snapshot complet et rapprochement Web; agent terrain limité à six opérations et vue correspondante. Le stockage local des reçus historiques ne constitue pas une preuve d'habilitation actuelle; pas de jeton stocké. B01–B13 jaunes, B14/B15 non closes. Aucune mise en production, transaction réelle ou dépense volontaire. Continuité actualisée; commit docs uniquement.


## Passe 15 — identité et administration des accès (09/12/2026)
Rôle Principal Agritech Enterprise Integration & Identity Architect. Base c97eadf1156602daa41e7e9c34de9af9561640ed. Passe 14 premier incrément 48329122342 SUCCESS 5/5; dernier 48329592577 4/5 jobs verts, Android en cours au relevé initial. Candidat de vérification asymétrique RS256 (clé publique épinglée par configuration serveur, issuer/audience/expiration, org configurée et sujet signé), sans fournisseur externe actif. Session issue des membres et rôles actifs en PostgreSQL, répertoire admin, attribution/révocation versionnée réutilisant assign_site_role, refus inter-organisation et élévation. Routes isolées et adaptateurs Web; tests HTTP RSA éphémère et tests Node écrits, syntaxe JS vérifiée. Aucun compte distant créé ni modification Supabase ou production. Qualification CI à confirmer.

### Passe 15 — raccordement Web de session et rapprochement explicite
Base 57f833f787fab2f147c74591265372d21281252e. Contrôleur Web lié au fournisseur de jeton en mémoire et au site configuré; identité dérivée de la réponse serveur, vérification du rôle et de sa version, aperçu journal, confirmation explicite liée à l'aperçu, refus si identité/journal/révision changent, récupération des reçus et stockage séparé. Interface intégrée à Farm Twin : session, aperçu/confirmation, répertoire et gestion des rôles; aucun fournisseur branché par défaut, aucune persistance du jeton. Recette Node sur véritable passerelle RSA/HTTP/PG écrite; Chromium vérifie fermeture par défaut et restrictions via transport simulé. Cache v43. Syntaxe modules vérifiée; CI nouvelle à confirmer. Le raccordement Web reste candidat loopback et ne crée aucun compte; pas de migration ni fusion automatique. Android UI/session réelle restent à construire.

### Passe 15 — client natif lié à l'identité
Base 6fd253c90523519423c0bbff99720397c3316c4b. Android : lecture session serveur et vue terrain filtrée, contrôleur candidat en coroutine avec fournisseur de jeton mémoire, préparation explicite d'une opération terrain sur historique compatible uniquement, relecture identité/version/révision avant transmission, reçu lié acteur/site/org persistable via NativeReceiptRepository Room, rejeu identique sans duplication. JUnit avec port et stockage simulés ajouté (refus avant préparation, changement version/identité, révocation et idempotence). Aucun APK connecté au fournisseur réel, aucune UI native de connexion active ni fusion automatique; pas de recette Android HTTP instrumentée. Passe 14 dernière CI 48329592577 SUCCESS 5/5 vérifié. Nouveaux tests natifs à qualifier. Aucun serveur de production modifié.

### Checkpoint passe 15 — 09/12/2026
Passe 14 : dernière CI 48329592577 sur cd1fa6f9 SUCCESS 5/5, Web 159/159, logs job 148395204480 « AGRICOLTE IndexedDB receipt persistence, actor scope and CAS PASS (synthetic receipt fixture) », SQL/HTTP 148395204661 « AGRICOLTE canonical lost-response receipt recovery and explicit rebase PASS ». Passe 15 : trois commits applicatifs 57f833f7,6fd253c9,2915809a. Premier incrément CI 48330754564 : Web job 148398284956 SUCCESS, 161/161 tests, 0 échec; SQL/HTTP job 148398285273 SUCCESS, log « AGRICOLTE asymmetric identity verification, scoped role directory and immediate revocation PASS » ; signatures RSA réellement vérifiées avec clé éphémère fixture, expiration, issuer/audience, signature altérée, org/site et rôles DB. Pas de fournisseur d'identité réel, pas de création compte. Campagne intermédiaire 48331085815 annulée par concurrence. Etats au checkpoint : [{"id":48330754564,"status":"in_progress","conclusion":null,"jobs":[{"id":148398284709,"name":"android","status":"in_progress","conclusion":null},{"id":148398284956,"name":"web","status":"completed","conclusion":"success"},{"id":148398285273,"name":"expert-rls-candidate","status":"completed","conclusion":"success"},{"id":148398285384,"name":"research-corpus","status":"completed","conclusion":"success"},{"id":148398285399,"name":"research-vision-smoke","status":"completed","conclusion":"success"}]},{"id":48331386698,"status":"pending","conclusion":null,"jobs":[]}]. Dernier SHA applicatif 2915809abfc1d79e4e87fd4f7b1789f3bfc336e3. Contrôleur et panneau Web liés à session vérifiée, répertoire et gestion accès, aperçu/confirmation et reprise reçus; client natif terrain lié à identité et Room, commande unique et revue de révision. Recettes du second et troisième incréments écrites mais non déclarées réussies sans CI; test navigateur transport simulé, test natif ports simulés, pas d'appareil réel ni de fusion multi-appareils. Reste : intégration effective fournisseur d'identité, provisionnement comptes et sous-comptes, transport HTTPS et déploiement sécurisé sans passerelle privilégiée de fixture, UI native active, fusion contrôlée, comptabilité réglementaire, intégration effective My NAXA, corpus massif et admission scientifique du modèle. Les 34 commandes canoniques existantes sont conservées. Aucun changement de Supabase partagé, My NAXA ou production, aucun paiement ni dépense volontaire. B01–B13 jaunes, B14/B15 non closes. Passe 15 en qualification. Mise à jour documentaire seule, sans CI.
