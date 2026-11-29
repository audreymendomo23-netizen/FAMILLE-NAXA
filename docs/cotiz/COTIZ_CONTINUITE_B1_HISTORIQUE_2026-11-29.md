# COTIZ — continuité, construction B1 passe 2, 29 novembre 2026
Périmètre : 14 lots B1 seulement. Réexamen des lectures de la passe précédente du CDC V2.1 (§§3–5, 23, 27–30, 41), de la continuité officielle et de la matrice de reprise ; aucune nouvelle consultation GitHub, aucune modification du dépôt, aucune recette, build, test ou action GitHub. Base locale : COTIZ_Bulk1_sources_construction.zip. Livraison additive, non qualifiée. Le vert construction signifie code intégralement raccordé même sans recette ; le vert strict du référentiel exige une preuve distincte. Aucun des deux n'est revendiqué pour le bulk complet.

## Capitalisation
ZIPPLE : adaptation du coffre Keystore et du modèle HMAC local à COTIZ, sans seuil historique figé ; modèle SQL privé réutilisé. NAXA Services : modèle session et outbox documenté. BOOTIK : scope compte/appareil/groupe et acquittement. LOYABLE/NAXA : identité et adhésions indépendantes ; JOBLY : modèle QR opaque et révocable (pas d'extraction directe de code). WideMeet/SECURITY : modèles de support et contrôle d'accès, non réutilisation de flux média ou permissions étrangers. Aucun fichier donneur modifié. Les chemins donneurs et SHA de lecture restent dans l'addendum précédent.

## Registre de construction locale
| Lot | Avant local | Après local | Réalisation et reste |
|---|---|---|---|
|01|J|J|Inscription native ajoutée, demande de récupération générique et registre serveur ; procédure agent et consommation sécurisée du reset, vérification téléphone, CGU publiées à fermer.|
|02|R|J|Registre appareils/session, révocation, refresh, coffre Android Keystore et PIN, biométrie système, phrase secrète Web ; seuils Android à arbitrer, MFA agents et verrouillage complet/refresh automatique restent.|
|03|J|J|Profil existant et coffre mémoire ; avatar privé et parité de préférences non terminés.|
|04|J|J|États KYC, pièces privées candidates, upload Web conditionnel et contrôle MIME/scanner, revue et recours ; preuve téléphone, GPS proportionné, lecture sécurisée des pièces agents, remplacement, affectation, Android natif, rétention et verrous juridiques restent.|
|05|R|J|QR généré localement Web et Compose, code opaque, empreinte serveur, attributs nom facultatif/statut, expiration et révocation ; lecteur caméra, arbitrage de durée et contrôles de partage restent.|
|06|J|J|Annuaire partenaires, affiliation et groupes ; espace institutionnel privé et adhésion partenaire à compléter.|
|07|J|J|Candidatures groupe, revue, acceptation versionnée, retrait ; mandats historiques existants ; invitation lien/téléphone/QR, délégations, révocation UI restent.|
|08|J|J|Formulaire natif dossier, revue native, habilitation organisateur et affiliation partenaire ; dossier partenaire complet, habilitations et recours à compléter.|
|09|J|J|Contrôles acteur/session/MFA côté serveur et journal ; permissions fines, séparation tâches, délégation/expiration et audit de tous accès restent.|
|42|J|J|Nouveaux écrans partiellement bilingues ; dictionnaires complets, thème natif, accessibilité et voix non terminés. Fulfulde vocal qualifié relève B5.|
|45|J|J|Conversation support par ticket, affectation et réponses Web/Android ; disponibilité agent, notifications, appels/partage écran et console dédiée restent.|
|46|J|J|RLS/ACL candidats, politiques restrictives de buckets, procédure sauvegarde ; export/restore exécutable, preuve de privilège auth.sessions, isolation effective, rétention et intégrité à fermer.|
|47|J|J|File Android Room + coffre et rejeu, IndexedDB chiffré et sync Web ; conflits, reprise après expiration, gestion des pertes de réponse et verrouillage des caches à compléter.|
|48|J|J|Nouvelles pages dans les deux clients, shell PWA conservé ; parité, ergonomie, dépendances verrouillées et raccordements restants.|

Avant local 0V/12J/2R ; après local 0V/14J/0R, au sens des lots possédant au moins des sources candidates. Deux lots sortent du rouge local ; aucune fermeture intégrale démontrée. Dépôt officiel inchangé 0V/2J/12R (dernier état lu). Registre strict global 0/48 verts (dernier état lu). Le périmètre des autres bulks n'a pas été étendu.

## Décisions et blocages
Les durées de partage (une heure, borne 24 h), phrase secrète Web 12 caractères, PIN natif configurable et choix techniques sont des paramètres candidats, non des décisions validées. Les dépendances QR et biométrie ont été ajoutées aux manifestes sans installation ni mise à jour de lockfile. Les sources de stockage/SQL/gateway ne sont pas une migration prête pour production. Aucune donnée réelle, aucun secret, aucune autorisation de collecte KYC ou d'exploitation. Le statut final B1 intégralement construit ne peut pas être attribué honnêtement : écarts listés ci-dessus. Aucun résultat de recette inventé.


# Passe exclusive de migrations Supabase — 29 novembre 2026

## Autorisation et portée
Autorisation explicite de migrer le SQL déjà construit, sans autre développement, recette, compilation, GitHub Actions, push, publication, déploiement Edge Function ni activation KYC. Projet hébergé FAMILLE-NAXA (`idupfjbkwjcavyisxteo`), PostgreSQL 17, état ACTIVE_HEALTHY. Le dépôt historique NAXA n'a pas été ciblé. Les trois scripts candidats de l'archive `COTIZ_Bulk1_Passe2_sources.zip` sont la base de cette passe. Les restrictions d'exploitation de la section précédente restent applicables ; l'interdiction antérieure de migration est levée exclusivement pour les scripts existants.

## Registre des migrations réellement enregistrées
| Script source | Version Supabase | Nom | Résultat |
|---|---|---|---|
| `docs/cotiz/b1/schema.sql` | `20261129135912` | `cotiz_b1_foundation` | VERT — exécutée et enregistrée |
| `docs/cotiz/b1/schema-extension.sql` | `20261129140036` | `cotiz_b1_extension` | VERT — exécutée et enregistrée, adaptation ACL ci-dessous |
| `docs/cotiz/b1/private-storage.sql` | `20261129140045` | `cotiz_b1_private_storage` | VERT — exécutée et enregistrée |

Les trois appels de migration ont renvoyé `success: true`, et les trois versions sont présentes dans le registre Supabase relu après exécution. Aucun échec d'application. Aucune reprise de données réelles.

## Contradiction et correction strictement migratoire
Le candidat `cz_b1_session_valid` interrogeait directement `auth.sessions` en SECURITY INVOKER. Le contrôle préalable a montré que `service_role` dispose d'USAGE sur `auth`, mais pas du droit SELECT sur `auth.sessions`. PostgreSQL aurait donc refusé l'accès lors de l'utilisation de cette fonction. Aucun droit global n'a été ajouté sur `auth.sessions`.

Adaptation de `schema-extension.sql` au moment de la migration : création du schéma non exposé `cotiz_b1_private`, avec USAGE réservé au rôle serveur parmi les rôles clients/serveur ; fonction interne `cotiz_b1_private.session_valid(uuid,uuid)` SECURITY DEFINER, chemin de recherche fixé à `pg_catalog`, lecture limitée à l'existence d'une session correspondant à un appareil COTIZ non révoqué et à son membre. La fonction publique `cz_b1_session_valid(uuid,uuid)` reste SECURITY INVOKER et délègue à cette fonction interne. Les deux fonctions ont leurs droits EXECUTE retirés à PUBLIC, anon et authenticated et attribués au service_role. Le contrôle de la session en situation réelle reste à qualifier lors d'une passe autorisée ; aucun compte de test créé. Le rôle serveur n'a toujours pas SELECT sur `auth.sessions`.

## Contrôles de catalogue (lecture seule, aucune recette métier)
| Indicateur | Avant | Après |
|---|---:|---:|
| Migrations COTIZ enregistrées | 0 | 3 |
| Tables COTIZ `cz_b1_*` | 0 | 20 |
| Tables COTIZ RLS activée | 0 | 20 |
| Tables avec privilège direct anon/authenticated | 0 | 0 |
| Fonctions COTIZ (5 publiques + 1 interne) | 0 | 6 |
| Fonctions exécutables par anon/authenticated | 0 | 0 |
| Fonctions exécutables par service_role | 0 | 6 |
| Buckets COTIZ privés | 0 | 2 |
| Tables publiques non-COTIZ | 162 | 162 |

Les buckets `cotiz-kyc-private` (5 Mio, JPEG/PNG/PDF) et `cotiz-avatar-private` (2 Mio, JPEG/PNG) sont non publics. La policy `cotiz_b1_storage_deny_direct` est RESTRICTIVE, ALL, pour anon/authenticated et refuse ces deux buckets en USING et WITH CHECK ; elle laisse les autres buckets aux règles existantes. Le rôle serveur ne dispose pas de UPDATE/DELETE/TRUNCATE sur `cz_b1_audit`. Le contrôle de sécurité Supabase a remonté un avis INFO `rls_enabled_no_policy` relatif au périmètre COTIZ : cohérent avec l'architecture de refus d'accès client direct ; aucune politique permissive n'est ajoutée. Référence : https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy . Ce contrôle ne démontre pas une sécurité opérationnelle complète.

État observé après migration : 0 profil, 0 agent, 0 fichier dans les deux buckets COTIZ. Aucun compte, donnée KYC, ni contenu réel introduit. Le compte des tables publiques des autres applications est stable ; il ne constitue pas une recette de non-régression des autres applications.

## Jauges séparées
- **Migrations SQL existantes B1 : VERT 3/3 (100 %), contre 0/3 avant.** Le vert couvre l'exécution et l'enregistrement des scripts ainsi que les contrôles de catalogue indiqués.
- Construction B1 locale : 0V/14J/0R selon le registre précédent, non reclassé (aucun développement métier cette passe).
- Qualification stricte B1 et globale : aucun nouveau lot vert attribué ; 0/14 et 0/48 au dernier registre. Aucun résultat de recette inventé.
- Lot 46 : sous-périmètre installation SQL/RLS/ACL/Storage vert ; sauvegarde/restauration, isolation en exploitation, rétention et accès KYC restent non qualifiés.
- La passerelle Edge, les applications clientes et les procédures de récupération/collecte KYC n'ont pas été déployées ni activées. La migration ne signifie pas que l'API ou l'application est disponible. Aucun nouveau bulk engagé.

## Traçabilité et restrictions
Console : https://supabase.com/dashboard/project/idupfjbkwjcavyisxteo . Les SQL sources locaux d'origine restent inchangés ; l'adaptation de privilèges ci-dessus est enregistrée dans la migration hébergée. Cet addendum cumulatif est la continuité actualisée localement ; aucune écriture GitHub afin de respecter l'interdiction d'autres actions et d'éviter un déclenchement automatique de CI. Le dépôt officiel n'est pas synchronisé par cette passe.


# Passe exclusive de recettes techniques B1 — 29 novembre 2026

## Périmètre et décision d'interprétation

La demande mentionne à la fois « E2E applicative » et une interdiction explicite de recette applicative/fonctionnelle ; priorité donnée à la dernière instruction opérationnelle : uniquement contrôles techniques des éléments existants B1. Aucun parcours métier ni interaction utilisateur applicative, aucun compte créé, aucune collecte KYC, aucun développement/correctif des sources, aucune migration, aucun déploiement, aucun push, aucun workflow GitHub Actions, aucun B2–B6. Banc de transport HTTP sur boucle locale Node, adaptateur Deno simulé ; aucun accès réseau upstream. Les fichiers de test sont séparés des sources. Archive source SHA-256 : `08f60d46a4d7cf874fec2f8271617c3bf5bb3dff157b7c087bb7218abee10302`. Projet : FAMILLE-NAXA `idupfjbkwjcavyisxteo`.

## Registre des contrôles réalisés
| ID | Contrôle | Résultat | Observation |
|---|---|---|---|
| S01 | Catalogue tables/RLS/ACL | VERT | 20 tables, 20 RLS, 0 accès client |
| S02 | Fonctions SQL et droits | VERT | 6 fonctions, zéro exécution client, 6 serveur ; search_path fixé |
| S03 | Buckets privés | VERT | 2 non publics |
| S04 | Policy Storage | VERT | RESTRICTIVE ALL, anon/authenticated, USING et WITH CHECK |
| S05 | Privilèges critiques | VERT | auth.sessions direct=false ; audit mutable=false ; accès clients schéma privé=false |
| S06 | Session fictive (rôle connexion) | VERT | false |
| S07 | Absence de données | VERT | 0 profils, 0 agents, 0 objets dans les 2 buckets |
| S08 | Registre migrations | VERT | 20261129135912, 20261129140036, 20261129140045 |
| S09 | Session fictive sous service_role | VERT | false ; rôle vérifié service_role |
| S10 | SELECT profil anon | VERT | 42501 permission denied attendu |
| S11 | SELECT profil authenticated | VERT | 42501 permission denied attendu |
| S12 | RPC session anon | VERT | 42501 permission denied attendu |
| S13 | RPC session authenticated | VERT | 42501 permission denied attendu |
| L01 | TS/TSX syntaxe | VERT | 6 fichiers |
| L02 | SW syntaxe | VERT | JS analysé |
| L03 | intégrité imports locaux | VERT | imports relatifs présents |
| L04 | prérequis build Web | BLOQUÉ prérequis | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: + actual - expected  + [ +   'file:../../../packages/contracts', +   'file:../../../packages/design-system', +   'index.html', +   'public/manifest.webmanifest' + ] - []  |
| L05 | prérequis build Android | BLOQUÉ prérequis | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: + actual - expected  + [ +   'settings.gradle.kts', +   'gradlew', +   'SDK Android non configuré' + ] - []  |
| G01 | HTTP méthode | VERT | Assertion satisfaite |
| G03 | preflight CORS | VERT | Assertion satisfaite |
| G02 | CORS interdit | VERT | Assertion satisfaite |
| G04 | UUID invalide | VERT | Assertion satisfaite |
| G05 | sans authentification | VERT | Assertion satisfaite |
| G06 | taille enveloppe | VERT | Assertion satisfaite |
| G07 | JSON invalide | VERT | Assertion satisfaite |
| G08 | non-cache | VERT | Assertion satisfaite |
| G09 | aucune requête upstream | VERT | Assertion satisfaite |
| G10 | configuration manquante fail closed | VERT | Assertion satisfaite |
| T01 | Typage strict TS offline et session-vault | VERT | tsc --noEmit, code 0 |
| T02 | Typage strict passerelle | VERT | tsc --noEmit, code 0 ; déclaration Deno minimale de banc, pas runtime Deno |
| T03 | Manifest Android | VERT | XML valide, sauvegarde système et cleartext désactivés |

Bilan : 29 contrôles techniques réussis (13 SQL, 10 transport HTTP local, 6 statiques/typage/manifest). Deux vérifications de prérequis de build non satisfaites, pas d'échec produit prouvé. Le premier G10 a renvoyé 401 au lieu de 503 car la configuration est capturée à l'initialisation de la passerelle ; relance avec nouvelle instance du banc uniquement, G10 PASS 503. Aucune modification métier. Les contrôles de catalogue ne sont pas assimilés à une recette E2E.

## Recettes envisagées mais non exécutables dans le périmètre actuel
| Domaine | État | Cause |
|---|---|---|
| Web build Vite, résolution dépendances et lockfile | Bloqué | Overlay local sans packages communs, index.html ni manifest.webmanifest ; dépôt complet non intégré |
| Android Gradle, Kotlin/Compose, Room/KAPT, APK | Bloqué | settings.gradle.kts, gradlew, SDK Android absents dans le banc |
| Chromium W01–W14 : installation SW, contrôle, cache, exclusion Authorization, préservation autres caches, coffre chiffré, mauvais secret, effacement, outbox scope, perte réseau UUID, accusé simulé, conflit, suppression cross-scope, shell offline | Bloqué 14/14 avant exécution | ERR_BLOCKED_BY_ADMINISTRATOR sur la navigation loopback ; aucun contournement |
| E2E réseau Web/Android → Edge → Auth/SQL/Storage | Bloqué | aucune Edge Function COTIZ listée ; déploiement interdit, clients non construits |
| Sessions positives, révocation réelle, refresh concurrent, isolation inter-comptes, MFA, JWT, quotas, idempotence serveur, audit complet | Non exécuté | nécessite banc isolé avec comptes synthétiques, gateway et données de test ; pas de mutation hébergée autorisée dans cette passe |
| Stockage upload/download, liens temporaires, intégrité/scanner, chiffrement natif Keystore, PIN, biométrie et capteur | Non exécuté | pas de gateway ni d'émulateur/appareil ; aucune collecte ou upload KYC |
| Sauvegarde/restauration complète, performance et concurrence, accessibilité technique, parité appareils, installation PWA/APK et intégration CI | Non exécuté | environnement isolé complet et/ou build requis ; aucune CI lancée |

Aucun test métier (inscription, adhésion, approbation, cotisation, KYC, QR, mandats, support) exécuté. Les probes HTTP sont non métier et utilisent action technique fictive. La campagne HTTP locale est transport E2E jusqu'à la passerelle candidate mais ne couvre pas un système applicatif intégré. Les contrôles SQL sont réels, les quatre erreurs 42501 sont des refus attendus. La liste Edge est une preuve d'absence de la passerelle, pas une recette réussie.

## Jauges
- Migrations B1 : 3/3 vert, confirmé.
- Contrôles techniques réussis : 29 ; 2 contrôles de prérequis bloqués ; 14 scénarios navigateur bloqués avant exécution ; autres familles non exécutées, pas de dénominateur exhaustif de toutes recettes possibles.
- Construction locale B1 : 0V/14J/0R inchangé. Qualification stricte : 0/14 et 0/48 inchangés. Aucune recette fonctionnelle, aucun E2E applicatif complet.
- Aucun changement de production ni des applications donneuses, 0 KYC collecté. Continuité cumulative locale ; dépôt officiel non modifié.


# Passe E2E technique B1 — 29 novembre 2026

Périmètre exclusif : contrôles de chaîne technique des composants déjà construits, aucun test métier, aucune recette de fonctionnalité, aucun déploiement, aucun B2–B6, aucun développement/correctif métier, aucune collecte KYC, aucune migration ou CI déclenchée. Les scripts de banc sont séparés des sources. Archive source SHA-256 : `08f60d46a4d7cf874fec2f8271617c3bf5bb3dff157b7c087bb7218abee10302`.

## Audit des chaînes et prérequis
| Chaîne | État de cette passe | Limite |
|---|---|---|
| Client HTTP de banc → passerelle candidate → fournisseur HTTP simulé (Auth/RPC) → réponse | 10/10 VERT | Code réel de passerelle transpile TS, adaptateur Deno/Node, fournisseur simulé, aucune vraie authentification |
| SQL sous rôle réel → ACL/fonction → refus attendu | 8/9 VERT, 1 BLOQUÉ | PostgreSQL hébergé réel, UUID fictifs ; pas de chaîne client → Edge → DB |
| Web/PWA → Chromium → SW/cache/coffre/IndexedDB → réseau | BLOQUÉ | 14 scénarios précédemment bloqués par politique Chromium ERR_BLOCKED_BY_ADMINISTRATOR ; non relancés sans changement de prérequis, aucun contournement |
| Android → APK/émulateur → HTTPS/Keystore/Room/offline | BLOQUÉ | SDK, wrapper et projet complet absents du banc ; pas de compilation ni d'émulateur disponible |
| Web/Android → passerelle réellement hébergée → Auth/SQL/Storage | BLOQUÉ | Aucun endpoint COTIZ vérifié à la passe précédente ; nouveau relevé Edge échoué (erreur connecteur) ; aucun déploiement autorisé |
| Isolation inter-comptes réelle, refresh positif, révocation réelle, MFA, rejeu/idempotence et concurrence intégrés | NON EXÉCUTÉ | Banc complet isolé et identités synthétiques nécessaires ; aucun compte ajouté |
| Transfert privé et liens temporaires, scanner, chiffrement sur appareil | NON EXÉCUTÉ | Environnement intégré absent, aucun upload KYC |
| Sauvegarde/restauration E2E | NON EXÉCUTÉ | Aucun environnement de restauration isolé établi, aucune restauration de production autorisée |

## Registre des scénarios réseau (10 en parallèle)
| ID / scénario | HTTP observé | Résultat | Chaîne amont simulée |
|---|---:|---|---|
| E01 auth fournisseur refuse | 400 | PASS | /auth/v1/user |
| E02 identité autre application | 403 | PASS | /auth/v1/user |

| E03 sujet incohérent | 401 | PASS | /auth/v1/user |
| E04 session absente | 401 | PASS | /auth/v1/user |
| E05 session invalide/révoquée | 401 | PASS | /auth/v1/user → /rest/v1/rpc/cz_b1_session_valid |
| E06 indisponibilité SQL | 400 | PASS | /auth/v1/user → /rest/v1/rpc/cz_b1_session_valid |
| E07 réponse Auth non JSON | 400 | PASS | /auth/v1/user |
| E08 erreur Auth sans fuite | 400 | PASS | /auth/v1/user |
| E09 refresh session invalide | 401 | PASS | /auth/v1/token?grant_type=refresh_token → /rest/v1/rpc/cz_b1_session_valid |
| E10 refresh autre application | 401 | PASS | /auth/v1/token?grant_type=refresh_token |

Les assertions incluent absence de fuite des messages internes/clé serveur, en-têtes Cache-Control no-store et CORS attendu, ordre exact des appels amont et vérification des identifiants transmis à la RPC. Des codes 400 génériques sont ceux du candidat existant pour erreurs amont ; le succès signifie refus technique sans fuite selon l'assertion, non conformité d'une sémantique HTTP complète. Aucun compte ou jeton réel. Aucun test de métier.

## Registre des contrôles PostgreSQL réels (9 lancés en parallèle)
| ID | Rôle | Scénario | Résultat | Observation |
|---|---|---|---|---|
| P01 | service_role | session synthétique inexistante | PASS | false |
| P02 | service_role | RPC extended sans session | PASS | P0001 unauthorized |
| P03 | service_role | RPC action sans identité | PASS | P0001 unauthorized |
| P04 | anon | RPC action | PASS | 42501 permission denied for function |
| P05 | authenticated | RPC extended | PASS | 42501 permission denied for function |
| P06 | authenticated | lecture appareils | BLOCKED | Erreur interne du connecteur, deux tentatives |
| P07 | anon | lecture journal | PASS | 42501 permission denied for table |
| P08 | authenticated | fonction privée | PASS | 42501 permission denied for schema, après relance |
| P09 | service_role | lecture directe auth.sessions | PASS | 42501 permission denied for table sessions |

P08 relancé isolément après erreur du connecteur : refus de schéma 42501 confirmé. P06 relancé isolément : erreur interne persistante, non échec produit confirmé. Les requêtes sont en transaction avec SET LOCAL ROLE ; aucune mutation métier. Les erreurs attendues ne doivent pas être corrigées par attribution de droits. Relevés additionnels (liste Edge et compteurs de données) échoués côté connecteur ; ne pas les assimiler à un résultat de recette. Aucune donnée KYC envoyée dans cette passe. La présence de zéro profil/agent/fichier lors de la précédente passe est une observation historique et non un nouveau relevé.

## Bilan de la passe
- Réseau local avec amont simulé : 10/10 réussis.
- Contrôles d'exécution SQL hébergés : 8/9 réussis, 1 bloqué.
- Total de cette campagne de 19 scénarios lancés : 18 réussis, 1 bloqué, 0 échec produit confirmé. Ce total ne représente pas 19 E2E applicatifs et n'inclut pas les prérequis bloqués/non exécutés.
- Qualification E2E technique intégrale B1 : JAUNE, non prouvée. Migrations : 3/3 vert historique, aucun changement demandé ou exécuté. Construction 0V/14J/0R et qualification stricte 0/14, 0/48 inchangées. Ne pas additionner mécaniquement avec les 29 contrôles précédents (chevauchements de périmètre).
- Aucune recette métier, aucun déploiement, aucun développement métier, aucune collecte KYC, aucun autre bulk, aucune CI. Document de continuité cumulatif local ; dépôt GitHub inchangé.


# Passe de reprise E2E B1 — 29 novembre 2026

## Arbitrage du périmètre
La demande associe E2E métier à une interdiction stricte de recettes de fonctionnalités et applicatives, puis demande explicitement des recettes techniques. Par prudence, seule la campagne E2E technique existante a été relancée. Aucun scénario métier n'a été exécuté. Aucun développement applicatif ou métier, déploiement, migration, GitHub Actions, collecte KYC ou autre bulk.

## Exécution groupée
Deux groupes lancés successivement, avec parallélisme à l'intérieur de chaque groupe : E01–E10 via Promise.all sur le banc HTTP local existant (code passerelle réel, fournisseur Auth/RPC simulé) et P01–P09 via Promise.allSettled sur PostgreSQL hébergé, transactions sous les rôles concernés, UUID fictifs et aucune mutation métier. Les tests ne constituent pas une chaîne Web/Android → Edge → Supabase intégrée.

| Campagne | Avant | Après | Delta |
|---|---|---|---|
| E01–E10 | 10/10 PASS | 10/10 PASS | Stable |
| P01–P09 | 8/9 PASS, 1 bloqué | 9/9 PASS | +1 |
| Total registre relancé | 18/19 PASS | 19/19 PASS | +1, 94,74 % → 100 % |

P06 : le connecteur a cette fois renvoyé le refus PostgreSQL attendu `42501: permission denied for table cz_b1_devices` sous `authenticated`. Il s'agit de la disparition du blocage de mesure, pas d'une correction du code ou des ACL. Les autres refus attendus sont confirmés. Aucun échec produit observé sur ces 19 contrôles. Les résultats sont une reprise du même registre, non 19 nouveaux scénarios à additionner à l'historique.

## Audit des interactions métier à qualifier après levée de la contradiction (non lancées)
Inventaire par lot, non exhaustivité combinatoire garantie :
| Lot | Parcours et interactions à couvrir ultérieurement |
|---|---|
| 01 | Inscription, consentements/version, connexion, récupération, accès public/privé, rejet doublon et identifiants invalides |
| 02 | Connexion persistante, renouvellement, PIN et biométrie, appareil nouveau, révocation, déconnexion multi-appareils, expiration, tentatives |
| 03 | Profil, langue, thème, avatar, droits de lecture et modification, confidentialité |
| 04 | Dossier, complément, examen, recours, séparation des pièces et statuts, sans collecte réelle ; activation KYC interdite |
| 05 | Création du partage ID, portée, lecture consentie, expiration, révocation, QR sur les deux plateformes |
| 06 | Organisations, affiliations, changement de groupe, appartenance indépendante, accès croisé refusé |
| 07 | Invitations, adhésion, candidature, règlement versionné, nomination, acceptation, refus, révocation et expiration des mandats |
| 08 | Soumission et revue NAXA, habilitation organisateur distincte, approbation, activation, refus et complément |
| 09 | Permissions fines, séparation de tâches, rôles, contexte groupe, audit et restrictions agents |
| 42 | Langues, thème, accessibilité, réduction animations, continuité des préférences |
| 45 | FAQ, ticket, affectation, conversation support, clôture, accès non affecté refusé |
| 46 | Isolation RLS, accès aux objets privés, URL temporaires, sauvegarde/restauration en environnement isolé |
| 47 | File hors ligne, perte réseau, rejeu idempotent, conflit, accusé serveur, changement de compte et purge du cache |
| 48 | Navigation native et Web, routes gardées, installation, parité, cache/service worker et intégration réseau |

## Limites techniques maintenues
Les 14 scénarios Chromium et les compilations complètes Android/Web restent non relancés faute de changement des prérequis établis dans les passes précédentes ; environnement intégré, émulateur/appareil, gateway hébergée et banc de restauration indisponibles ou non vérifiés. Aucune recette E2E globale réelle n'est déclarée verte. Aucun nouveau relevé de l'état des comptes/objets ou des migrations ; le vert 3/3 des migrations est historique. Construction B1 0V/14J/0R, qualification stricte B1 0/14, globale 0/48 inchangées. Continuité mise à jour localement uniquement, dépôt officiel inchangé.


# Passe E2E métier et interactions B1 — 29 novembre 2026

Périmètre : autorisation explicite des chaînes métier et interactions B1 uniquement. Aucun développement métier, déploiement, CI, nouveau bulk, migration ni collecte KYC. Sources candidates inchangées. Archive source SHA-256 : `08f60d46a4d7cf874fec2f8271617c3bf5bb3dff157b7c087bb7218abee10302`.

## Audit du registre B1 et limites
Les 14 lots du registre officiel sont couverts par l’inventaire ci-dessous. Les scénarios exécutables ont été lancés par groupes parallèles (59 HTTP, 12 SQL puis 3 cas limites SQL). Le serveur local utilise le code réel de la passerelle transpilé et un fournisseur Auth/RPC simulé ; il ne prouve pas les résultats métier retournés par le vrai fournisseur. Les tests SQL exécutent les RPC et vérifient des états réellement persistés à l’intérieur de transactions temporaires sur PostgreSQL hébergé. Les identités et sessions SQL sont synthétiques, sans jeton GoTrue ni compte utilisable ; aucun document KYC ni fichier transféré. Les fixtures sont annulées par exception de sous-transaction ou par l'échec d'assertion. Prévol : aucun trigger non interne sur auth.users, auth.sessions et les tables cz_b1_*. Postvol : zéro profil, agent, groupe, appareil, dossier KYC, événement d’audit, reçu et objet Storage. Aucune Edge Function COTIZ identifiée dans la liste actuelle. L'installation du moteur PostgreSQL local via npm a échoué (EAI_AGAIN). Pas de banc de restauration.


| Lot | Exécuté et observations | Reste non exécuté / non démontré |
|---|---|---|
| 01 | HTTP inscription, consentement, login, recovery et compensation de création simulés | Auth réelle, possession téléphone, récupération jusqu’à réinitialisation, doublons réels |
| 02 | M02 registre et révocation SQL ; HTTP refresh/logout simulés | PIN/biométrie système, session réelle multi-appareils, notification et expiration |
| 03 | M01 profil et préférences SQL | Avatar, édition et lecture réelles sur clients |
| 04 | M04 brouillon vide, rejet tiers, soumission refusée ; six routes KYC bloquées HTTP | Revue complète, recours, pièces, GPS, scanner, rétention ; activation interdite |
| 05 | M03 partage sélectif, révocation ; hachage HTTP | Rendu et lecture QR sur appareils, expiration réelle |
| 06 | M05/06/11 affiliations et appartenance | Cumul UI, organisations et visibilité après suspension (M14 à arbitrer) |
| 07 | M05/06/12 invitations, candidatures, mandat et versions ; M13 échec plafond | Liens/QR d’invitation, admission par organisation, rôles personnalisés, délégations, renouvellement, concurrence |
| 08 | M07/08 habilitation distincte, approbation et activation | Dossier partenaire complet, refus/complément/recours exhaustifs, MFA fournisseur réel |
| 09 | M05/07/09/10/11/12 séparation partielle et audit | Permissions fines, séparation de toutes tâches, révocation globale, concurrence |
| 42 | M01 choix FR/EN, thème, réduction mouvement en SQL | Traductions et accessibilité UI réelles, voix non qualifiée |
| 45 | M09 ticket, affectation, échanges et clôture | FAQ, Livechat temps réel, support central réel |
| 46 | Refus KYC HTTP, accès tiers M04 ; protections SQL acquises historiquement | Storage réel, liens temporaires, sauvegarde/restauration isolée |
| 47 | M10/15 rejeu, conflit et version côté SQL | IndexedDB/Room, perte réseau, cache, purge et sync client intégrés |
| 48 | Inventaire des pages et routes à partir des sources | Compilation, navigation UI, Chromium, Android, parité et chaîne intégrée entière |

## Résultats PostgreSQL métier
| ID | Lot | Scénario | Résultat | Preuve |
|---|---|---|---|---|
| M01 | 03/42 | Profil, préférences et nom protégé | PASS | `M01_PASS_ROLLED_BACK` |
| M02 | 02 | Appareil courant, révocation et session refusée | PASS | `M02_PASS_ROLLED_BACK` |
| M03 | 05 | Partage sélectif, résolution et révocation | PASS | `M03_PASS_ROLLED_BACK` |
| M04 | 04 | Dossier vide, confidentialité et refus de soumission sans pièce | PASS | `M04_PASS_ROLLED_BACK` |
| M05 | 06/07/09 | Invitation, règlement versionné, adhésion et mandat | PASS | `M05_PASS_ROLLED_BACK` |
| M06 | 06/07 | Candidature, décision et adhésion | PASS | `M06_PASS_ROLLED_BACK` |
| M07 | 08/09 | Habilitation organisateur et contrôle du niveau AAL déclaré | PASS | `M07_PASS_ROLLED_BACK` |
| M08 | 08 | Dossier complet, approbation, activation, visibilité publique | PASS | `M08_PASS_ROLLED_BACK` |
| M09 | 45/09 | Assistance, affectation, conversation, clôture | PASS | `M09_PASS_ROLLED_BACK` |
| M10 | 47/09 | Idempotence et conflit de rejeu, journal unique | PASS | `M10_PASS_ROLLED_BACK` |
| M11 | 06/09 | Partenaire, affiliation et indépendance des accès | PASS | `M11_PASS_ROLLED_BACK` |
| M12 | 07/09 | Non vérifié, cloisonnement, mandat expiré | PASS | `M12_PASS_ROLLED_BACK` |
| M13 | 07 | Capacité maximale lors de l’acceptation d’une invitation | FAIL | `P0001: ASSERT_CAPACITY_EXCEEDED` |
| M14 | 06/09 | Accès membre à une tontine suspendue | REVIEW | `P0001: ASSERT_SUSPENDED_GROUP_STILL_VISIBLE (règle de visibilité historique non arbitrée)` |
| M15 | 47 | Conflit de version du brouillon | PASS | `M15_PASS_ROLLED_BACK` |

13 scénarios réussis sur 15 ; un échec confirmé (M13), une assertion en échec nécessitant arbitrage (M14). M13 : le moteur accepte l’invitation malgré un maximum d’un membre déjà atteint ; aucun contrôle du plafond dans la branche invite_accept. M14 : me conserve le groupe suspendu dans la liste d’un membre actif ; l’exigence de conservation historique ne permet pas de conclure que cette visibilité est interdite. Aucun correctif entrepris. M07 contrôle le paramètre AAL transmis à la RPC, pas un véritable challenge MFA.

## Résultats HTTP métier
59/59 assertions de routage et de contrat réussies en parallèle, dont inscription/consentement/login/refresh/logout/recovery, routage des 40 actions, six refus KYC sans upload, et propagation d’un refus RPC. Le fournisseur simulé ne prouve pas les mutations métier ; les résultats SQL ne sont pas reliés au même appel HTTP. Voir `gateway-business.cjs` et `gateway-business-results.json`.

## Bilan
- 74 scénarios lancés : 72 réussis dans leur périmètre, 1 échec produit confirmé, 1 assertion non satisfaite à arbitrer. Ne pas interpréter ce ratio comme une couverture exhaustive de toutes interactions ni comme 74 E2E applicatifs intégrés.
- B1 qualification stricte : 0/14 lots intégralement verts, 0/48 global. Migrations : 3/3 acquises.
- Web/Android → passerelle → vraie Auth → PostgreSQL/Storage : non exécuté (pas de passerelle hébergée, banc de compilation/navigateur indisponible). Aucun déploiement, GitHub Actions, développement métier, migration, autre bulk ou collecte KYC.
- Continuité cumulative locale uniquement ; dépôt officiel inchangé.


# Passe corrective ciblée B1 — 29 novembre 2026

## Objectif et portée
Corriger les points M13 et M14 issus de la campagne métier, vérifier les non-régressions directement concernées, réduire les blocages d'intégration récupérables sans déploiement. Aucun autre bulk, aucune CI, aucun push, aucune collecte KYC, aucune activation de passerelle. Une migration SQL corrective, limitée à COTIZ, a été appliquée sur FAMILLE-NAXA au titre de la demande de correction. Les sources et la continuité sont actualisées localement ; GitHub reste inchangé.

## Causes et corrections
- M13 : la capacité maximale n'était contrôlée par aucune des deux branches d'admission. Protection unique au registre cz_b1_memberships (trigger BEFORE INSERT/UPDATE de active, group_id, member_id) ; verrouillage par écriture de la ligne groupe sans modifier la version métier ; contrôle du groupe actif, plafond valide, comptage des membres actifs, refus avant mutation, pas de double comptage d'un membre déjà actif. Le verrouillage est conçu pour sérialiser les admissions concurrentes, mais un essai multi-connexion simultané reste à réaliser.
- M14 : `me` mélangeait groupes opérationnels et suspendus. Choix conservatoire, faute d'une règle détaillée arbitrée : exclure les suspendus de `groups`, conserver un résumé `suspended_history` (ID, nom, état, lecture seule) pour créateur et membre vérifié actif, sans dossier, sans accès tiers. Les règlements des invitations et candidatures suspendues ne sont plus exposés ; acceptations bloquées par les gardes existants. L'historique en base reste intact ; la portée définitive des informations historiques après suspension doit être confirmée par le porteur. Les écrans locaux Web et Android affichent cet historique séparé ; Web n'ouvre plus un dossier sélectionné qui a disparu du résultat serveur. Invitations sans version et candidatures sans règlement n'affichent plus d'acceptation active. Aucun build ou test UI complet de ces modifications n'est prouvé.
- Migration hébergée `20261129143320 cotiz_b1_capacity_and_suspended_history` : réussite Supabase, trigger `cz_b1_capacity_guard` présent, fonction privée sans EXECUTE pour anon/authenticated. 20 tables COTIZ protégées RLS, 162 autres tables publiques au relevé (nombre inchangé, pas une preuve exhaustive de non-régression inter-applications). Le fichier `docs/cotiz/b1/capacity-and-suspended-history.sql` contient le correctif appliqué ; ne pas rejouer sur la base hébergée. L'extension SQL locale est alignée sur le helper privé de session de la passe de migration antérieure.

## Contrôles exécutés en parallèle
| ID | Scénario | Résultat / marqueur |
|---|---|---|
| M13 | Invitation au plafond, état pending conservé | PASS : `M13_PASS_ROLLED_BACK` |
| M13B | Candidature au plafond, état approved conservé | PASS : `M13B_PASS_ROLLED_BACK` |
| M13C | Invitation sous le plafond | PASS : `M13C_PASS_ROLLED_BACK` |
| M13D | Candidature sous le plafond | PASS : `M13D_PASS_ROLLED_BACK` |
| M13E | Adhésion déjà active, pas de double comptage | PASS : `M13E_PASS_ROLLED_BACK` |
| M13F | Plafond absent, refus | PASS : `M13F_PASS_ROLLED_BACK` |
| M13G | Réactivation directe au plafond, refus | PASS : `M13G_PASS_ROLLED_BACK` |
| M14 | Historique minimal suspendu, invisibilité opérationnelle et refus tiers | PASS : `M14_PASS_ROLLED_BACK` |
| M14B | Invitation suspendue, règlement masqué et acceptation refusée | PASS : `M14B_PASS_ROLLED_BACK` |
| M14C | Candidature suspendue, règlement masqué et acceptation refusée | PASS : `M14C_PASS_ROLLED_BACK` |
| M15 | Conflit de version sans écrasement | PASS : `M15_PASS_ROLLED_BACK` |
| NR05 | Invitation et acceptation/révocation de mandat | PASS : `NR05_PASS_ROLLED_BACK` |
| NR08 | Soumission, revue, approbation et activation | PASS : `NR08_PASS_ROLLED_BACK` |
| NR12 | Cloisonnement tiers et visibilité groupe actif | PASS : `NR12_PASS_ROLLED_BACK` |

14/14 parcours SQL ciblés réussis sur le backend réel avec identités synthétiques, sous-transactions annulées. Les tests M13 et M14 précédemment non satisfaits passent désormais ; M14 valide la séparation opération/historique, et non une interdiction générale de conserver l'historique. Non-régression de la passerelle : 59/59 interactions HTTP avec fournisseur simulé, réexécutées sur l'overlay correctif. Syntaxe TSX des deux fichiers Web modifiés : 2/2 PASS (transpilation TypeScript, pas compilation complète). Postvol après les dernières recettes : zéro profil, groupe, membership, agent, audit, reçu, dossier KYC, fichier Storage. Aucun compte réel, pièce ou jeton utilisable créé.

## Prérequis récupérés et blocages restants
Lecture seule du dépôt main : `apps/web/cotiz/index.html`, `vite.config.ts`, `manifest.webmanifest` (copié dans public pour que le SW le trouve), `packages/design-system/package.json` et `src/tokens.css`, `packages/contracts/package.json` et `src/index.ts`. Ils sont inclus dans l'overlay local. La tentative d'installation locale npm hors ligne a échoué sur `@types/qrcode` (ENOTCACHED), aucun build complet Web n'a pu être lancé. Aucun SDK Android ni Gradle disponible. Aucun contournement de la politique Chromium (`ERR_BLOCKED_BY_ADMINISTRATOR` dans la campagne antérieure). Pas de vraie passerelle hébergée ni de banc complet GoTrue/Storage/restore. Les preuves de biométrie, vraie récupération de compte, QR lu sur appareil, KYC réel (interdit), cache/sync intégrés, sauvegarde/restauration, accessibilité et traduction UI restent ouvertes. Les fonctionnalités non encore construites mentionnées dans les addenda précédents ne sont pas clôturées par cette passe ciblée.


## Bilan cumulatif
- M13/M14 : 0/2 satisfaits avant -> 2/2 satisfaits sur le backend corrigé, sous réserve de confirmation du choix historique M14 et du test de concurrence M13.
- Migrations enregistrées : 3/3 historiques -> 4/4 avec correctif.
- Recettes ciblées de cette passe : 14/14 SQL + 59/59 HTTP simulées = 73/73, dont 59 reprises du registre antérieur ; ne pas additionner au total historique comme des scénarios uniques. Ne pas convertir en vert des 14 lots B1. Les 15 anciennes recettes SQL n'ont pas été toutes relancées : seuls les cas impactés et les nouveaux cas limites ont été exécutés.
- Construction/qualification stricte : 0/14 lots intégralement verts, 14 partiels, 0/48 global, faute de preuve intégrée et de fermeture des fonctionnalités déjà signalées. Objectif global non atteint. L'absence de déploiement est volontaire, les dépendances/SDK/politique navigateur bloquent la recette complète.
- Prochain objectif : banc local avec dépendances et SDK, E2E intégrées et concurrence multi-session ; terminer les écarts B1 dans le périmètre autorisé. Aucun B2.
