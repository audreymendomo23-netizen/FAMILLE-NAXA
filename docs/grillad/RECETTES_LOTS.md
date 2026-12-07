# GRILLAD — Registre des campagnes de recettes

Baseline : bd266b0 ; dernière qualification 4/4 fd36c54. Périmètre V1.5, REC-01 à REC-39. Les cas GRC sont des contrôles techniques indépendants et ne certifient pas les REC produit.

## Lots (50 maximum)
| Lot | Contenu | Exécution | Taille |
|---|---|---|---:|
| 01 | GRC-001–050, 25 contrats API authentifiés + 25 refus anonymes | job lot-01 | 50 |
| 02 | Android 4, Web unitaires 14, Chromium démo 4 + connecté 2, infra/API historiques 10, 3 suites SQL transactionnelles + GRC-051–063 (13) | 9 jobs indépendants | 50 |
| 03 | GRC-064–093 (mode réseau, service, régularisations, composition, sites, affectations, objectifs, suspension) + 12 parcours Chromium métier (HTTP simulé) + 4 tests PIN Android (job Android du lot 02) + 1 drill de sauvegarde/restauration | 4 jobs concernés (incl. restauration isolée) | 47 |
| 04 | GRC-094–115 (recomptage, achats, arrivées manquantes, renouvellement, politique de pointage, Connect) + 9 parcours Chromium (horaires, demandes centrales, recomptage, achats, arrivée, renouvellement, politique, Connect) | job lot-04 + Web métier | 31 |

Total après extension : 174 tests nommés (115 GRC + 34 existants + 21 parcours Chromium + 4 PIN) et 3 suites SQL + 1 drill isolé (178 unités exécutables ; les assertions SQL internes ne constituent pas des tests indépendants). Ne pas gonfler le compteur avec les assertions ou compter deux fois les mêmes tests. Les matrices Web et SQL ont fail-fast:false et aucun partage de base. Une révision = un run ; les runs antérieurs ne sont pas annulés par le développement. Les échecs doivent rester visibles.

## REC produit : rapprochement et limites
| REC | Couverture actuelle candidate | Reste pour certification |
|---|---|---|
| 01–05 | Catalogue, stock, prix, SQL, UI | cinq familles et historique sur clients réels |
| 06–09 | Autorisations, annulation, caisse et dépenses | appareil/API, politique de caisse finale |
| 10 | coût manuel, inconnu explicite | composition validée |
| 11–14 | SQL sites/droits/rapport/replay | provisionnement et authentification réels |
| 15–16 | journal incertain et conflits SQL | hors-ligne métier validé et concurrence réelle |
| 17,20,25,27 | portée, accès et consolidation SQL | comptes et API réels |
| 18–19 | conditionnels | arbitrage IA étendue/parrainage |
| 21–22 | replay après rechargement, données serveur | offline étendu, chiffres partiels à qualifier |
| 23–24,26 | fixture comptes multiples, isolation et atomicité | création équipe/sites réelle, concurrence multi-vendeurs |
| 28 | tarifs tests unitaires et SQL | souscription commerciale et paiement |
| 29–30 | capture, photo privée, GPS, durée, SQL | téléphone, correction et minuit |
| 31–32 | QR, commande, statut, réservation et replay candidat | partenariat ZIPPLE réel |
| 33 | démo et build natif | parcours cinq familles sur appareil |
| 34 | liste caméra et refus vendeur | flux temporaire, partenaire et révocation réels |
| 35 | rapport, filtres, PDF/XLSX | rapprochement complet et API réelle |
| 36 | préférences, déduplication interne | FCM livré et événements réels |
| 37–38 | prévision, objectifs et rapport | historique suffisant et cas limite réels |
| 39 | service et daily_tick idempotent | minuit, corrections versionnées, état provisoire et cron |

Aucune recette produit n'est certifiée intégralement ici. Les tests HTTP simulent l'amont, les SQL utilisent PostgreSQL jetable ; pas de paiement, caméra, FCM, déploiement ou migration hébergée.

## Extension de reprise — sections 21–23
Trois tests nommés ajoutés aux jobs existants : récupération uniforme, export PDF achats, export XLSX achats. Assertions SQL complémentaires (même suite lifecycle). Nouveau total : 177 tests nommés + 3 suites SQL + 1 drill = 181 unités ; lot 04 : 34 unités (complément exécuté par infrastructure/Web unitaires). Les autres lots restent 50/50/47. Pas de qualification produit présumée.

Complément §24 : un parcours Chromium métier de réactivation après confirmation serveur ; lot 04 = 35 unités, total 182 (178 tests nommés + 3 suites SQL + 1 drill). Réactivation et paiements réels non simulés comme preuves de production.

Complément profil : un test API et un parcours Chromium métier (profil individuel), assertions SQL lifecycle enrichies. Total 184 unités (180 tests nommés, 3 suites SQL et 1 drill), lots 50/50/47/37. À qualifier sur le SHA de code.

Complément opérations : 1 test API nommé + 1 suite SQL intégrée lifecycle (provisionnement, paiement, lot et invitation). Total 186 unités (181 tests nommés, 4 suites SQL, 1 drill), lots 50/50/47/39 ; qualification en cours.

Complément invitation : 1 test API supplémentaire, assertions partenaires ZIPPLE/SECURITY ajoutées à la suite SQL opérations. Total 187 unités (182 tests nommés, 4 suites SQL, 1 drill), lots 50/50/47/40.

Complément : 1 test API paiement et 2 parcours Chromium (référence sans débit et lot de préparations). Total 190 unités (185 tests nommés, 4 suites SQL, 1 drill), lots 50/50/47/43.

Complément conflits hors ligne : 1 test API d’annulation vérifiée et assertions SQL tombstone/rejeu ; total 191 unités (186 tests nommés, 4 suites SQL, 1 drill), lots 50/50/47/44.

Complément démarrage Android : 1 test unitaire nommé (validité cache), assertions lifecycle invitation/renouvellement/projection enrichies. Total 192 unités (187 tests nommés + 4 suites SQL + 1 drill), lots 50/50/47/45.

Complément réorientation métier : assertions SQL vente MTN/réconciliation/caisse, 1 test nommé de pagination caméra (total 193 unités : 188 tests nommés + 4 suites SQL + 1 drill ; lots 50/50/47/46).
Complément modèle NAXA : 1 test API nommé d'extraction SMS volontaire sans confirmation et sans transmission du texte brut au RPC. Total 194 unités (189 tests nommés + 4 suites SQL + 1 drill), lots 50/50/47/47.

Complément : 2 tests nommés de la passerelle vidéo (refus non configuré, ticket HTTPS et périmètre). Total 196 unités (191 tests nommés + 4 suites SQL + 1 drill), lots 50/50/47/49. Assertions SQL registre de références global enrichies.

Complément : 1 parcours Chromium vente Orange Money déclarée manuellement, ajustement libellés et PDF Android. Total 197 unités (192 tests nommés + 4 suites SQL + 1 drill), lots 50/50/47/50.

Requalification : cinq campagnes complètes de cette passe vertes (70/70 jobs). Les campagnes 46087767668 et 46087851364 sont nouvelles et non certifiées au relevé ; voir section 30 de GRILLAD_CONTINUITE.md. Ne pas confondre les 197 unités du registre et les 14 jobs d'une campagne.

Passe challenge : 2 tests unitaires Web catalogue/lot, 2 tests identité centrale, 1 test natif ticket vidéo, 2 tests intake SMS, 1 parcours Chromium de reprise multi-lots. Total 205 unités (200 tests nommés + 4 suites SQL + 1 drill), lots 50/50/47/50/8. Les tests existants corrigés ne sont pas comptés deux fois.

Complément QR commun : 1 test API nommé, assertions SQL autorisation/révocation de paire. Total 206 unités (201 tests nommés + 4 suites SQL + 1 drill), lots indicatifs 50/50/47/50/9.

Dernier relevé : sept campagnes 14/14 ; dernière campagne 46089210628, quatre suites SQL vertes, vérifier le reste. 206 unités distinctes du nombre de jobs.

## Reprise challenge — section 32
4 tests nommés B1/B4 (UUID/autorevue, baux média et GPS) et 1 test API B5 (capture Admin sans dossier explicite) ajoutés ; assertions SQL de rapprochement par référence enrichies. Total 211 unités : 206 tests nommés + 4 suites SQL + 1 drill ; lots 50/50/47/50/14. Runs 46089210628 (relance), 46090190513, 46090290325 : chacun 14/14 SUCCESS. Migration 20261128005431 grillad_capture_match_a239147 réellement appliquée. Les 39 REC produit restent à certifier en environnement réel autorisé ; voir §32 de continuité.

## Section 33 — Recettes transactionnelles et contrats de raccordement
Ajout d'une suite PostgreSQL multivendeur (job server product-race, indépendante) et de cinq tests API nommés ; assertion minuit dans la suite de pointage existante. Total 217 unités (211 tests nommés + 5 suites SQL + 1 drill), lots 50/50/47/50/20. Les 15 jobs d'une campagne ne sont pas 217 jobs. Preuves : product-race SUCCESS sur 46091363065 ; les cinq nouveaux tests API SUCCESS dans infrastructure 46091421116 ; correctif syntaxe minuit f1b4db0, run 46091449597 à vérifier selon le relevé de continuité. Qualification produit complète et matérielle non présumée.

## Section 34 — NAXA Replay
Campagne locale 46091449597 : 15/15 SUCCESS. Un scénario supplémentaire enregistré (deux comptes Auth réels, Chromium, permissions et logout), workflow dédié 46091864360 : BLOCKED au préflight (six secrets absents), navigateur non exécuté. 217 unités locales + 1 scénario Replay bloqué = 218 enregistrées ; aucune recette réelle déclarée réussie. Voir §34 continuité.

## Section 35 — Réemploi du runner NAXA
Trois tests d'adaptateur ajoutés (ciblage Replay/opt-in, deux identités et clôture des sessions, refus du téléphone de profil non confirmé). Registre : 220 unités locales et 1 scénario Replay bloqué = 221 enregistrées. Campagne 46092177818 : 4/15 SUCCESS ; 0 échec(s) ; 11 en attente/en cours. Pas de preuve Auth réelle ; voir §35.

## Section 36 — Vérification effective des prérequis Replay
Campagne locale 46092177818 : 15/15 SUCCESS. Audit NAXA 46092597233 : comptes Promoteur/Caisse existants, téléphones Auth non confirmés, Edge GRILLAD 404, RPC non visibles ; scénario réel BLOCKED avant navigateur. Aucun changement de données et arbre NAXA temporaire restauré à l'identique. 220 unités locales + 1 scénario Replay bloqué, décompte 221 inchangé.

## Section 37 — Recettes d'interactions et Auth réelle locale
Matrice docs/grillad/RECETTES_INTERACTIONS.md. Run local réel 46092875856 bloqué au droit sur auth.sessions, nettoyage PASS. Run global 46092875806 15/15 SUCCESS. Correctif 00e7885 et enrichissement du scénario existant ; run réel 46093153386 local-real queued , run global 46093153453 lancé. Les assertions supplémentaires ne sont pas des recettes indépendantes ; 220 unités techniques locales historiques + 1 scénario autonome de qualification non encore validé, historique Replay conservé sans double comptage. Aucun nouveau PASS revendiqué.

## Section 38 — Vague parallèle
Six suites réelles isolées (journey existant, identity, catalogue, cash, read-models, resilience) ; 5 nouvelles recettes nommées. 220 unités historiques + 6 scénarios locaux réels = 226 enregistrées ; pas de PASS présumé. Campagnes 46093327908 (15 jobs standard), 46093327871 (6 jobs réels en attente de verrou précédent au relevé). Voir §38.

- Run 46093153386 : pile locale, schémas, provisionnement des deux identités, installation npm/Chromium PASS. Le premier login propriétaire retourne HTTP 401. Le log CLI confirme « no SMS provider is enabled. Disabling phone login ». Nettoyage effectué. Campagne standard 46093153453 : 15/15 SUCCESS.
- Commit 51140bcd2bab691eb55ecebff391b00ead110dd4 : configuration Twilio factice strictement locale, aucune clé de fournisseur réelle, aucun SMS envoyé ; précontrôle des deux grants password GoTrue et déconnexion des sessions temporaires. Configuration documentée par https://supabase.com/docs/guides/auth/testing-auth-flows. Aucun changement de handler/contrôles de sécurité produit. Verrou par SHA pour que les corrections n'attendent pas une ancienne révision. Les anciens runs continuent sans fail-fast.
- Nouvelles campagnes 46093425891 (6 suites réelles) et 46093425901 (15 jobs standard) acceptées par GitHub, en file au relevé. Aucun résultat nouveau encore certifié. 226 unités enregistrées et jauge 94 % maintenues ; aucune opération hébergée ni SMS payant.

- Révision 51140bcd : run 46093425901 15/15 SUCCESS ; run 46093425891 5/6 SUCCESS (journey Chromium, identity, catalogue, cash, resilience). Soit 20/21 jobs verts = 95,24 % de cette campagne, distinct de la jauge produit. Les vrais grants téléphone GoTrue, la vente UI, la persistance et les opérations réelles locales sont validés sur cette révision.
- Seul échec read-models, job 140819339160 : renouvellement attendu HTTP 200 alors que l'abonnement était actif. HTTP 403 est conforme au contrat renewal_guard. Aucun affaiblissement de la sécurité métier. Commit 5f0c3e505094b85ed139a7da0deaf21bed3bec07 : correction du test, refus de renouvellement-only sur abonnement actif, refus QR inconnu/malformé HTTP 403, transition locale contrôlée actif → expiré → actif, accès métier refusé à expiration, renouvellement propriétaire et rejeu/annulation, exclusion vendeur et site non autorisé. Transition uniquement via psql loopback sur fixture jetable, aucune écriture hébergée.
- Nouvelle vague complète : 46093780506 (15 jobs standard), 46093780509 (6 jobs réels), acceptées et en file au relevé. Aucun PASS présumé de la nouvelle révision. Les 226 unités enregistrées restent le décompte de référence (assertions supplémentaires dans le scénario existant). Jauge produit 94 % conservée en attendant le verdict et les réserves matérielles/externes. Aucun coût cloud ajouté, aucun main, aucun déploiement, aucun changement NAXA.


## Section 126.9 — Rapprochement atomique V1.5 du 06/12/2026
Source de référence : [GRILLAD_V1_5.md](../cahiers-des-charges/GRILLAD_V1_5.md), blob 13e7db9676b3b8d63bbaccc1fc9f68292bb52fdd, §16, 39 lignes REC. Baseline technique 0603e312, 40/41 jobs verts. Source détaillée relue : apps/web/grillad/e2e-local-real/parallel.spec.ts (blob 406e4c5c9a3b0f31b247901f1458d3fae9801671). Journaux directs de dix jobs : grants GoTrue locaux propriétaire/vendeur/manager distincts, aucun SMS, 9 jobs à 1 test et transverse à 6 tests, nettoyage PASS. L = assertion locale ciblée attestée (ne signifie pas réception intégrale), P = couverture partielle ou famille de tests candidate, C = conditionnel, arbitrage à vérifier. Aucun L/P ne constitue une certification commerciale. Les références de jobs sont des liens vers les campagnes 47699805148 et 47699805158 ; pour les familles non relues au niveau assertion, rester P. Les 39 REC ne sont pas 39 jobs. Ne pas substituer les 18 recettes du document V1.0 archivé à la V1.5.

| REC | Scénario V1.5 | État | Preuve locale / cible | Reste |
|---|---|---|---|---|
| REC-01 | Créer un article dans chacune des cinq familles | P | catalogue 146241017856 | 5 familles créées et réactivées ; réception UI native. |
| REC-02 | Créer une famille supplémentaire | L | catalogue 146241017856 | Pizza refusée 400 ; refaire en réception hébergée. |
| REC-03 | Enregistrer une préparation puis plusieurs ventes directes | L | resilience 146241018055 | 3 ventes/3 préparations, restant 0, CA 3000 ; réception réelle. |
| REC-04 | Tenter de vendre plus que le restant | L | resilience 146241018055 | 4e vente refusée ; réception réelle. |
| REC-05 | Modifier un prix | P | catalogue 146241017856 | Ancien/nouveau prix vérifiés ; auteur/date audit à rapprocher. |
| REC-06 | Annuler une vente avec un compte sans permission | P | cash 146241018096 | Annulation vendeur refusée 403 ; état stock/caisse avant-après à tracer. |
| REC-07 | Annuler/corriger avec un compte autorisé | P | cash 146241018096 | Annulation autorisée, replay identique, CA ; journal et stock à rapprocher. |
| REC-08 | Ouvrir et clôturer une caisse | L | cash 146241018096 | Montant erroné refusé, clôture 900 écart 0 ; politique complète et réception. |
| REC-09 | Enregistrer et valider une dépense | P | cash 146241018096 | Dépense bois 100 et clôture cohérente ; unicité et filtres site/période. |
| REC-10 | Vérifier coût avec composition complète puis composition absente | P | finance-review 146241018181 | Coût incomplet puis 367 et coût vente ; réception avec données métier. |
| REC-11 | Créer deux sites en mode indépendant | P | manager 146241018079 / identity 146241018040 | Sites préprovisionnés et accès limités ; création/mode indépendant à tracer. |
| REC-12 | Activer le mode centralisé | P | manager 146241018079 / read-models 146241018083 | Rapports locaux et refus hors site ; bascule et consolidation autorisée à rapprocher. |
| REC-13 | Affecter un vendeur à un seul site | P | identity 146241018040 / manager 146241018079 | Rôles distincts et scopes ; affectation dynamique et mutation croisée. |
| REC-14 | Répéter une requête de vente ou paiement | L | cash 146241018096 / resilience 146241018055 | Même événement de vente, même résultat et pas de double CA ; réception paiement. |
| REC-15 | Utiliser GRILLAD hors connexion puis resynchroniser | P | web business-connected 146241017903 / resilience 146241018055 | Rejeu et concurrence ; vrai hors-ligne sur appareil et périmètre validé. |
| REC-16 | Provoquer un conflit de stock ou de caisse | P | resilience 146241018055 / product-race 146241017769 | Concurrence stock sans dépassement ; conflit visible UI et caisse. |
| REC-17 | Demander une synthèse de plusieurs sites avec un rôle local | L | read-models 146241018083 / manager 146241018079 | Rapport réseau vendeur refusé 403, rapport autre site manager refusé 403. |
| REC-18 | Demander à l'IA de modifier un prix ou une dépense | C | V1.5 §10.2 et REC-18 | Assistant étendu conditionnel ; ne pas inventer validation. |
| REC-19 | Créer un code de parrainage et rattacher un filleul | C | V1.5 §9 et REC-19 | Parrainage conditionnel ; arbitrages de commission et activation à établir. |
| REC-20 | Enregistrer une vente dans le site A et consulter le site B | P | manager 146241018079 / identity 146241018040 | Refus autre organisation/site ; scénario vente A puis lecture B exact à tracer. |
| REC-21 | Répéter une synchronisation après coupure et reprise | P | cash 146241018096 / resilience 146241018055 | Idempotence HTTP réelle locale ; coupure et double synchronisation physique. |
| REC-22 | Générer un rapport avec opérations en attente | P | web business-connected 146241017903 | Candidat rapport partiel ; assertions et fraîcheur à rapprocher. |
| REC-23 | Créer un point de vente et y affecter trois vendeurs | P | product-race 146241017769 / manager 146241018079 | Trois profils distincts ≠ trois vendeurs ; création/attribution trois vendeurs à prouver. |
| REC-24 | Créer plusieurs points de vente avec plusieurs vendeurs chacun | P | product-race 146241017769 / manager 146241018079 | Isolation candidate ; création complète multisite multi-vendeurs à tracer. |
| REC-25 | Connecter un vendeur autorisé au point A puis tenter d'ouvrir le point B | P | identity 146241018040 | Espace vendeur sans autre site ; accès B explicite et preuve hébergée. |
| REC-26 | Faire vendre simultanément plusieurs vendeurs sur un même article | P | product-race 146241017769 / resilience 146241018055 | Concurrence HTTP même vendeur ; plusieurs vendeurs distincts à prouver via assertions SQL. |
| REC-27 | Comparer le rapport d'un responsable local au rapport du Promoteur en mode centralisé | P | manager 146241018079 / read-models 146241018083 | Rapports locaux autorisés, réseau vendeur interdit ; rapprochement consolidé promoteur. |
| REC-28 | Vérifier les tarifs mensuels et annuels ACCÈS/PREMIUM | P | server lifecycle 146241017757 / read-models 146241018083 | Renouvellement Premium 6000 attesté ; quatre tarifs et souscription commerciale. |
| REC-29 | Arrivée puis départ d'un vendeur affecté avec heure, GPS et photo | P | server attendance 146241017700 / attendance-review 146241018046 | Correction départ et historique ; capture physique GPS/photo. |
| REC-30 | Pointage incomplet, doublon, site non autorisé, passage de minuit | P | server attendance 146241017700 / attendance-review 146241018046 | Départ oublié approuvé ; minuit, doublon, refus et physique à tracer. |
| REC-31 | Scanner QR d'un Snack-Bar partenaire actif | P | zipple 146241018192 | Consentement, paire QR, commande et statut local ; vrai partenaire. |
| REC-32 | Partenaire inactif, accès inter-site, replay, deux paniers/paiements | P | zipple 146241018192 / zipple-mobile 146241018099 | Rejeu et encaissement séparé local ; partenaire réel et parcours deux paniers. |
| REC-33 | Vérifier le parcours vente et préparation sur les cinq familles | P | catalogue 146241017856 / android 146241017431 | 5 familles côté API ; parcours ergonomique sur appareils. |
| REC-34 | Consulter caméras d'un site autorisé et tenter accès hors site/org | P | security 146241018138 | Projection et révocation locales ; flux live absent et partenaire physique. |
| REC-35 | Générer rapport jour/semaine/mois/année et comparer consolidé aux sources | P | finance-review 146241018181 / read-models 146241018083 / zipple-mobile 146241018099 | Calculs CA/coût et absence double imputation ; quatre périodes, consolidation, données partielles. |
| REC-36 | Déclencher événements de caisse, stock, pointage, Connect et sécurité | P | push 146241018089 / push-worker 146241018048 | RPC réel local et FCM simulé, déduplication ; livraison réelle et tous événements. |
| REC-37 | Prévoir les ventes avec historique suffisant puis insuffisant/rupture | P | read-models 146241018083 | Endpoint prediction répond ; historique suffisant/rupture et absence action à tracer. |
| REC-38 | Suivre objectif et comparer CA par vendeur/site/article/famille | P | read-models 146241018083 / server business 146241017780 | Endpoint pilotage répond ; ventilation et objectifs exacts à tracer. |
| REC-39 | Générer point journalier sur service traversant minuit, rejouer et corriger | P | server attendance 146241017700 / read-models 146241018083 | Endpoint daily_list répond ; minuit, correction, idempotence et cron à qualifier. |

Bilan : 6 L, 31 P, 2 C ; 39/39 scénarios référencés, 0 certification commerciale intégrale attribuée ici. Prochain travail : compléter les assertions manquantes, séparer les preuves physiques/hébergées, couvrir les extensions §18–19 et décisions ultérieures (IAM, 72h, sécurité, PDF, sauvegarde), sans réexécuter par principe les acquis. Replay hébergé bloqué (PHONE_PROVIDER_NOT_ENABLED, EDGE_FIXTURES_NOT_CONFIGURED), CI alias 47703616783 encore queued. Ne pas confondre les 39 scénarios avec la totalité du périmètre étendu.


## Section 126.20 — Compléments ciblés aux recettes existantes, 07/12/2026 WAT
Révision b28c0bfa9c637b05b883a0a20fe4693f76a941bd, fichier e2e-local-real/parallel.spec.ts blob f4d420020f8addc61cc017cda8243c32bb98b864. Réemploi des trois scénarios existants, sans création de nouveau runner ni inflation du nombre de tests. Qualification en attente sur [47718114354](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47718114354).

| REC concernées | Complément ajouté | Job de preuve attendu |
|---|---|---|
| 01, 33 | cinq familles distinctes, préparation/vente sur chacune, restant 1, CA 6000 et clôture sans écart | catalogue 146299107080 |
| 05 | événement tarifaire unique, auteur propriétaire, horodatage, ancien/nouveau prix | catalogue 146299107080 |
| 06 | refus annulation vendeur, stock/caisse/finance inchangés, aucun événement persistant | cash 146299107026 |
| 07 | restitution du stock, correction CA et caisse, auteur/motif/date d'annulation, rejeu identique | cash 146299107026 |
| 09 | dépense payée unique après rejeu, auteur et valeur, absence au site B | cash 146299107026 |
| 20, 25 | vente site A, rapport snapshot B sans vente/article, refus explicite vendeur sur B | manager 146299107104 |

Huit REC partielles ciblées par assertions complémentaires, pas de promotion automatique : 6 L,31 P,2 C conservées jusqu'au résultat terminal et à la lecture des assertions. Réception sur appareils/production et autres réserves restent distinctes. Campagne globale de non-régression 47718114386, Android native 47718114364, émulateur 47718114319, Firebase 47718114377, première connexion Web 47718114325 sur même SHA. Aucun Replay hébergé relancé.


## Section 126.21 — Promotion sur preuves, 07/12/2026 WAT
Révision b28c0bfa9c637b05b883a0a20fe4693f76a941bd. Jobs catalogue 146299107080, cash 146299107026 et finance-review 146299107073 SUCCESS, chacun 1 scénario PASS, grants GoTrue locaux distincts et nettoyage PASS. Le job attendance SQL 146299106889 SUCCESS, source 5d131f0ff371c68b881db2d0383bc6eb9c9c40dd. Réemploi de la preuve product-race historique 146241017769 SUCCESS sur 0603e312 : les quatre sources runner/setup/worker/verify ont les mêmes blobs sur b28c0bfa (73bc936d/eab25224/dda87312/b295df64). Réexécution du job product-race actuel encore attendue.

| REC | État actualisé | Assertion ciblée attestée | Réserve restante |
|---|---|---|---|
| 01 | L | cinq familles distinctes et stock/vente par famille, catalogue | interface et réception |
| 05 | L | événement tarifaire unique, auteur/date/ancien/nouveau, catalogue | réception |
| 06 | L | refus vendeur, finance/caisse/stock identiques, aucun événement, cash | réception |
| 07 | L | restitution stock, correction caisse/CA, auteur/date/motif et rejeu, cash | réception |
| 09 | L | dépense unique, auteur, statut/valeur et isolation site, cash | réception |
| 10 | L | composition incomplète, coût arrondi 367, coût historique invariant, finance-review | données réelles |
| 26 | L | trois vendeurs distincts, trois ventes initiales, deux gagnants sur trois lors de la seconde course, stock 7 et total 7000, PostgreSQL historique | requalification SHA commun et parcours réel multi-appareils |
| 30 | L | doublon, départ sans arrivée, distance, site refusé, minuit et correction, PostgreSQL | GPS/photo physiques |
| 33 | L | préparation et vente des cinq familles, CA 6000, clôture zéro écart, catalogue | réception ergonomique/physique |

Neuf promotions P→L (six nouvelles assertions de catalogue/cash, trois preuves réutilisées finance/pointage/concurrence). Bilan actuel **15 L,22 P,2 C**, 39 REC sans changement de périmètre, zéro certification commerciale intégrale. L reste une assertion locale ciblée (SQL avec sessions synthétiques pour concurrence/pointage, API avec GoTrue réel pour catalogue/cash/finance), pas réception UI/production. REC-20/25 maintenues P jusqu'au résultat manager et rapprochement explicite des preuves ; REC-23/24 maintenues P, les vendeurs de la course sont préassignés dans les fixtures. Pas de nouveau runner ni nouveau test durant cette passe de contrôle ; éviter une nouvelle vague globale avant les résultats des six campagnes en cours.


## Section 126.22 — Campagne commune verte et approfondissement multisite, 07/12/2026 WAT
39/39 jobs SUCCESS sur b28c0bfa (six campagnes de §126.20). Manager 146299107104 : 1 scénario réel local PASS à 23:53:03 UTC et nettoyage PASS ; product-race 146299107025 SUCCESS sur même SHA ; ZIPPLE 146299107175 et zipple-mobile 146299107254 : 1 scénario chacun PASS et nettoyage. Promotions P→L limitées aux assertions précisément démontrées :
- REC-16 : concurrence stock, quatre ventes HTTP pour trois articles (3 succès/1 refus), absence de dépassement ; contrôle caisse erronée déjà prouvé. Conflit visible sur appareil reste ouvert.
- REC-20 : vente A 1000, B zéro et article absent, GoTrue réel manager.
- REC-25 : vendeur autorisé A, snapshot B explicitement refusé 403, GoTrue réel manager.
- REC-31 : paire QR locale avec partenaire fictif actif et consentement bilatéral, catalogue puis commande, révocation contrôlée. Scan physique et vrai partenaire restent ouverts.

Bilan **19 L,18 P,2 C** ; L signifie assertion locale ciblée, non réception commerciale. REC-26 requalifiée sur SHA commun ; REC-32 reste P (deux paniers/paiements interapplications réels non prouvés). Nouveau complément unique au scénario manager existant, commit 26fb246a2ed680ec01638db72a821400d687eabf, blob 405e8d7957023ddc30dd794e75e08707148a10bc : REC-11/12 création et rejeu de deux sites en indépendant, activation centralisation et refus réseau rôles locaux ; REC-27/35 CA local et réseau, quatre horizons glissants jour/7/30/365 jours, rapprochement 1000+500 et coût 600, distinction confirmed_server_only ; REC-28 quatre codes/tarifs/périodicités locaux ; REC-38 objectif 2000 et ventilation vendeur/site/famille/article. Ces six REC restent P jusqu'aux résultats, les horizons glissants ne valent pas toutes périodes calendaires et le contrôle quatre prix ne vaut pas achat réel. Aucun code métier changé.


## Section 126.23 — Qualification multisite attestée et réemploi prévision/point journalier, 07/12/2026 WAT
26fb246a2ed680ec01638db72a821400d687eabf : six campagnes 39/39 SUCCESS. Manager 146306081191, scénario PASS 07/12 à 00:25:06 UTC, trois comptes GoTrue réels locaux distincts, nettoyage PASS 00:25:16 UTC. Source 405e8d7957023ddc30dd794e75e08707148a10bc.
| REC | État | Preuve ciblée | Réserve |
|---|---|---|---|
| 11 | L | Deux nouveaux sites en mode indépendant, rejeu et répertoire | réception |
| 12 | L | Bascule centralisée, réseau refusé aux rôles locaux | réception |
| 27 | L | Rapports 1000 et 500, consolidé 1500, coût 600 | réception |
| 28 | L | Quatre codes, montants et périodes actifs : 2000/24000/6000/60000 | achat réel |
| 35 | L | Jour et horizons glissants 7/30/365 jours, CA et coûts rapprochés, somme des sites | périodes calendaires, sources réelles et UI |
| 38 | L | Objectif 2000, ventilation site/famille/vendeur et filtre article | objectifs dimensionnels et réception |
Bilan **25 L,12 P,2 C**, 39 REC ; L = assertion locale ciblée et non réception commerciale. P résiduelles : 13,15,21,22,23,24,29,32,34,36,37,39. C : 18,19. Pas de requalification implicite des cas non testés.
Nouveau complément read-models existant c1ccc26d, correction préventive de lecture du résultat psql 72905429 (dernière ligne JSON après SET), runner local réemployé à une seule suite dans 61f5af25. REC-37/39 restent P : création réelle via gateway, horodatages historiques ajustés dans DB jetable uniquement, trois services 18h à 18h avec ventes de part et d'autre de minuit, prévision données insuffisantes/ruptures/estimation, lecture sans mutation, daily_tick, version initiale et rejeu, recomptage demandé manager et approuvé propriétaire, version 2 et conservation de la version 1, refus rôle vendeur. Pas de preuve de temps physique écoulé, ni de cron hébergé. Campagne 47773618822 sur première révision et qualification ciblée sur 61f5af25 à relever. Aucun nouveau PASS présumé.


## Section 126.24 — Prévision et point journalier qualifiés localement, 07/12/2026 WAT
Run ciblé [47773752361](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47773752361), SHA 61f5af251907630b9ee788e65acca092d1399140, job 146476000470 SUCCESS : 1 scénario PASS à 07:43:21 UTC, trois identités GoTrue locales distinctes, nettoyage PASS 07:43:27 UTC. Source corrigée 72905429, blob e2511f19ae1a036f9b4703ab82eb50afff024f96.
| REC | État | Preuve ciblée | Réserve |
|---|---|---|---|
| 37 | L | Trois services historiques, prévisions quantité 2, rupture signalée, historique insuffisant null, CA agrégé non inventé, lecture sans mutation | réception des explications UI, historique réel |
| 39 | L | Services 18h-18h traversant minuit, synthèse exacte CA/stock/caisse, rejeu stable, recomptage version 2 et version 1 conservée | notification et état provisoire dans nouveau test, UI et cron hébergé |
Bilan **27 L,10 P,2 C**, 39 REC ; L = assertion locale ciblée, non réception intégrale. P : 13,15,21,22,23,24,29,32,34,36. C : 18,19.
Compléments dans parallel.spec.ts, commit c7a7a1b87729ffe5e5682e7653a0eaa8d6661d5c, blob eeef444e03eecbb2e0c81d9cf70c1507f5473ea3 : REC-39 notification unique par service après correction/rejeu, refus visibilité vendeur, accusé de lecture idempotent, ouverture historique et résolution d'un état provisoire par clôture. REC-29 arrivée/départ confirmés après régularisation précédente, écart 40s, deux preuves synthétiques distinctes, rejet réemploi photo, attribution site et vendeur, absence photo/coordonnées dans liste, lecture autorisée auditée et refus autre site/org. Données et horodatages adaptés exclusivement dans pile jetable ; GPS et JPEG synthétiques, pas validation caméra/GPS physique. Workflow ciblé e0bc5e9dbe1925989378aad12bfad87ebee83db5 réutilisé et étendu à deux suites, [47774806691](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47774806691), jobs 146479432290 attendance-review et 146479432905 read-models en cours. REC-29 reste P ; aucun nouveau PASS anticipé.


## Section 126.25 — Clôture du dernier défaut du banc technique, 07/12/2026 WAT
Run 47774806691 sur e0bc5e9d : 2/2 SUCCESS. Attendance-review 146479432290 PASS 07:50:32 UTC, nettoyage PASS 07:50:36 ; read-models 146479432905 PASS 07:50:55 UTC, nettoyage PASS 07:51:04. REC-29 P→L : arrivée/départ distincts, durée 40s, attribution et deux preuves synthétiques, refus photo réutilisée, confidentialité des listes, accès photo explicite audité et refus hors périmètre. GPS/photo physiques restent à recevoir. REC-39 compléments L attestés : notification unique après rejeu/correction, accusé lecture idempotent, refus vendeur, état provisoire registre ouvert puis résolution. Bilan **28 L,9 P,2 C**, 39 REC ; P 13,15,21,22,23,24,32,34,36 ; C 18,19. L n'est pas réception intégrale.
Ancien job 146475588329 (c1ccc26d) FAILURE à 07:49:10 UTC : SyntaxError Unexpected token 'S', "SET", JSON.parse sur sortie psql comprenant statut SET. Correctif 72905429, testé avec succès 146476000470 puis 146479432905. Le blob eeef444e03eecbb2e0c81d9cf70c1507f5473ea3 est identique à la tête 9e29be0a. Ne pas relancer le SHA fautif. 39/39 positions de la campagne technique couvertes logiquement (38 succès sur c1ccc26d + remplacement du job read-models par preuve sur e0bc5e9d). Historique des 42 exécutions suivies au relevé : 41 SUCCESS et 1 ancien FAILURE supersédé, 0 échec technique non résolu dans cette vague. Pas un run unique 39/39 sur e0bc5e9d ; pas de certification commerciale.


## Section 126.26 — Réemploi affectations et rejeu transactionnel, 07/12/2026 WAT
Acquis 28 L,9 P,2 C inchangés, dernière qualification technique consolidée §126.25. Deux suites ciblées sur 4647b317824b0613a8330dc23a37f89b254e5a5b : [47777714511](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47777714511), team-assignment 146488876961 et resilience 146488876732 en file au relevé.
| REC | Complément soumis à qualification | Limite |
|---|---|---|
| 13 | Retrait affectation A, refus session antérieure lecture/mutation, affectation site unique, refus croisé | réception UI |
| 23 | Création site, trois vendeurs distincts GoTrue et affectations dynamiques via API, attribution et rejeu vente | provisioning central réel |
| 24 | Deux sites créés, équipes 3+2, préparation/stock/caisse/rapports par site, attribution cinq vendeurs et refus croisés | réception physique et UI |
| 15,21 | Lot prepare/sell réel, réponse initiale ignorée, reconnexion/rejeu, conflit ID, vente/encaissement uniques et rollback lot dépense non autorisée | simulation perte d'accusé de réception, pas coupure réseau physique ni validation du périmètre offline O-03 ; dépense offline refusée |
Provisioner local étendu de 3 à 7 identités uniquement dans job team-assignment (baa3ebe5), seed des quatre candidats avec grants locaux mais sans affectation (ddb0390a), scénarios e347b8d2 blob f6816ac8d748ba746f32a96f19a073d768075af1 ; workflow ciblé réutilisé 4647b317. Aucun compte hébergé, aucun changement métier, aucune recette promue avant résultat terminal. REC-22/32/34/36 restent à traiter, 18/19 conditionnelles. Pas de décision de périmètre hors connexion présumée.


### 126.27. 07/12/2026 WAT — Tous les lots résiduels lancés simultanément
Run 47777714511 sur 4647b317 : 2/2 SUCCESS. Resilience 146488876732 PASS 08:11:48 UTC, nettoyage PASS 08:11:53 ; team-assignment 146488876961 PASS 08:13:53 UTC, GRILLAD_REAL_DYNAMIC_TEAM_ASSIGNMENTS_PASS, sept comptes GoTrue distincts, nettoyage PASS 08:13:58. Promotions P→L ciblées REC-13/23/24 (affectations dynamiques, retrait et refus ancien site, deux sites 3+2 vendeurs, attribution, caisse, stock, rapport) et REC-21 (rejeu transactionnel, vente et encaissement uniques, rollback dépense non autorisée). REC-15 reste P : périmètre O-03 et coupure physique non attestés. Bilan **32 L,5 P,2 C**, 39 REC ; P 15,22,32,34,36 ; C 18,19. L = assertion locale ciblée et non réception commerciale ; REC-21 ne certifie pas coupure physique ni dépenses hors ligne.
Instruction fondateur : lancer simultanément toutes les autres recettes. Réemploi des suites existantes, commits 7ef1a9b3799f08ebac22f4c6f9f0a46302a7fd82 (parallel.spec.ts), b6dce119f08c3ad265982413e4e9c4b5189e7a7a (business.spec.ts), 65eda661ddbea7b2817efc18402973d6cbbb41b5 (workflow ciblé). [47780342344](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47780342344) : six jobs en file, aucune validation anticipée.
| REC | Jobs | Compléments |
|---|---|---|
| 22 | 146497501105 report-pending | Chromium avec fixture, panier incertain, rapport chiffres confirmés et fraîcheur visibles, rejeu même ID |
| 32 | 146497501439 zipple, 146497500910 zipple-mobile | Direct/Connect séparés, stock, caisse, refus intersite et partenaire expiré, rejeu et règlement mobile déclaré sans débit |
| 34 | 146497501264 security | Projection incident dédupliquée, caméra état inconnu si observation périmée, refus croisés et révocation ; broker vidéo réel non configuré, refus 503 attendu |
| 36 | 146497501223 push, 146497501608 push-worker, zipple/security | Notifications stock/vente/caisse/pointage/Connect/sécurité, déduplication, périmètres, confidentialité, transport FCM simulé |
Aucun code métier, compte réel, secret ou production modifié. Aucun partenaire réel ni flux vidéo externe ni FCM physique certifié. REC-22 fixture UI, non E2E backend. REC-15 reste soumis à validation O-03 et réception appareil. Replay hébergé suspendu, NO-GO commercial maintenu. Point de reprise : six résultats, correction ciblée des écarts, rapprochement REC puis réception opérationnelle. Qualification technique consolidée 39/39 acquise §126.25 ; cette nouvelle vague ne constitue pas une nouvelle qualification globale. [skip ci] [CF-Pages-Skip].


### 126.28. 07/12/2026 WAT — Six derniers jobs verts, rapprochement des quatre REC
Run [47780342344](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47780342344), SHA 65eda661ddbea7b2817efc18402973d6cbbb41b5 : 6/6 SUCCESS, aucun job en attente. Lecture des journaux : report-pending 146497501105 PASS 08:27:59 UTC (Chromium fixture) ; zipple-mobile 146497500910 PASS 08:29:20, nettoyage 08:29:24 ; push 146497501223 PASS 08:29:06, nettoyage 08:29:10 ; security 146497501264 PASS 08:29:11, nettoyage 08:29:15 ; zipple 146497501439 PASS 08:30:00, nettoyage 08:30:05 ; push-worker 146497501608 PASS 08:29:39, nettoyage 08:29:49. Cinq jobs GoTrue locaux à trois identités distinctes et destruction des piles/credentials confirmée. Aucun changement métier depuis le lancement.
| REC | État | Assertion locale attestée | Réserve explicite |
|---|---|---|---|
| 22 | L | Rapport avec confirmation incertaine, montant confirmé seul, fraîcheur, rejeu même ID, Chromium avec fixture | E2E UI/backend réel et libellés explicites de données partielles |
| 32 | L | Vente directe 1000 + Connect 2000, caisse/stock, deux écritures distinctes, refus intersite/partenaire expiré, règlement mobile déclaré sans débit | Deux applications et deux paniers partenaires réels, rapprochement réel |
| 34 | L | Inventaire/incident projetés, déduplication, état inconnu si observation non probante, refus croisés et désactivation source ; vidéo refusée 503 | Flux temporaire réel, révocation de session vidéo et audit broker, statut santé faisant autorité |
| 36 | L | Notifications stock/vente/caisse/pointage/Connect/sécurité, isolation, déduplication, contenu privé, worker RPC avec transport FCM simulé | Livraison FCM sur appareil réel |
Bilan **36 L,1 P,2 C** (39 REC), 92,31% d'assertions locales ciblées, ou 36/37 non conditionnelles (97,30%). P : REC-15, périmètre/durée offline O-03 à confirmer et véritable coupure/reprise sur appareil. C : 18,19. Les promotions L ne signifient pas réception intégrale : REC-34 notamment n'a pas de preuve de flux réel, REC-22 reste une preuve de fixture, REC-32/36 utilisent des partenaires/transports simulés. Qualification technique consolidée 39/39 de §126.25 maintenue, nouvelle campagne ciblée 6/6 distincte, pas un nouveau run global. Réception UI/Android physique, My NAXA E2E, Drive/FCM et partenaires réels, Replay hébergé suspendu (PHONE_PROVIDER_NOT_ENABLED, EDGE_FIXTURES_NOT_CONFIGURED) restent ouverts. Aucun changement code, compte, secret, production ou autre application durant ce contrôle. NO-GO commercial maintenu. Point de reprise : REC-15 dans le périmètre existant, réserves opérationnelles et réception finale ; ne pas reconstruire le socle. Continuité seule [skip ci] [CF-Pages-Skip].

### 126.29. 07/12/2026 WAT — REC-15 coupure navigateur ciblée
Recontrôle 47780342344 : 6/6 SUCCESS. Nouveau scénario REC-15 (760d01b2) avec coupure Chromium, brouillons chiffrés, zéro opération confirmée hors connexion, restauration du réseau et synchronisation dans l'ordre sans duplication d'identifiant. Workflow d882d7a7, [run 47785927377](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47785927377), job 146516008359 : completed / success. Fixture HTTP, distinct de réception physique et du rejeu PostgreSQL local. 36 L,1 P,2 C inchangés. Les trois principes offline étendu, IA assistive et parrainage QR/commissions ont été validés dans le cahier V1.0 du 21/11/2026, section 2, mais paramètres détaillés et éventuelles décisions ultérieures à rapprocher avant certification V1.5. Voir continuité §126.29. Aucun changement de production. [skip ci] [CF-Pages-Skip].

### 126.32. 07/12/2026 WAT — Réconciliation candidat passerelle et REC-19
Mandat fondateur accordé. Révision de construction native : handler blob 50eb4a9df639e5328096684c6ac6d8ba8035e7e8 et index blob 2c7fd18f9ea72029a413ff598c71c625035e41f7 identiques au SHA c1ccc26d. Les 12 routes sont présentes côté candidat, liste d'activation explicite vide par défaut en production. Deux nouveaux scénarios de sécurité dans handler.test.mjs (2574382ccac2aa99ffa37a5f309ac916d994ba01) : neuf routes authentifiées contrôlées individuellement (refus sans bearer/flag, appel exact avec bearer et clé publique, refus SQL 42501 sans détail, réponse positive fixture) ; identité et Drive refusent configuration/entrée manquantes, aucune requête amont inattendue. Workflow ciblé 8cfb88c4d702e0275dc54a4f9d3e2eddba9c21b0, run [47789535253](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47789535253), job 146528051438 SUCCESS, 50 tests/50 PASS, 0 FAIL, 0 skipped (journal 09:24:06 UTC). Tests de contrat avec amont simulé, pas de publication ou réception hébergée.
REC-19 : rapprochement exact du job lifecycle 146478921287, run 47773618837 SUCCESS ; journal psql ON_ERROR_STOP=1 exécute grillad_transverse_assertions.sql. Assertions blob 4e87a30bf70e1a483181d997322a633ceff80826 et SQL transverse blob 6513ebadd79b00856a1680909bfbb71a679fd710 identiques entre c1ccc26d et tête. Deux organisations, code/rattachement, rejeu, accès croisé, cycles, conversion nulle si mauvais montant/preuve antérieure, conversion unique après preuve confirmée et pending_policy. REC-19 promue L sur preuve locale ciblée et décision V1.5 §18 confirmant le module ; aucune commission/recompense effective sans politique validée. REC-18 reclassée P (existence de l'IA confirmée, conversation/refus mutation à qualifier) ; REC-15 reste P. Nouveau bilan 37 L/2 P/0 C (94,87% des 39 REC locales ciblées), pas de réception commerciale. Supabase lecture seule confirme 12/12 RPC publics attendus, aucun EXECUTE anon, self_trial et federated_identity service_role uniquement. V22 hébergée inchangée et 12 routes toujours absentes ; bundle de déploiement et activation contrôlée à préparer, intégrations consenties et preuves physiques restantes. Aucun changement produit, production, secret ou compte. [skip ci] [CF-Pages-Skip].

### 126.38. 07/12/2026 WAT — Recettes ciblées et distinction réception opérationnelle
Run 47807327441 sur 0e806f05 : 4/4 jobs SUCCESS, gateway 146588531989, lifecycle 146588532319, android 146588532188 BUILD SUCCESSFUL, advisor-offline-web 146588532256 : 48/48 tests unitaires, 2/2 Chromium REC-15/18, scénario de refus des changements de prix/dépense et réponse CA à partir du snapshot sans mutation. REC-18 L pour l'assertion locale ciblée de refus et lecture bornée uniquement : assistant déterministe, ne certifie pas une conversation IA libre ou la totalité du §10.2. REC-15 reste P pour O03 et coupure physique, mais préparation/vente bornées, chiffrement, reprise et absence de doublon ont des preuves locales. Bilan 38 L/1 P/0 C (97,44%) des recettes locales ciblées, aucune promotion de réception commerciale. Campagne 6a5c1315 : foundation 15/15 (47806798465), real 20/20 (47806798484), native/emulator/configured 3/3 (47806798447/47806798538/47806798476), preuve publique 1/1 (47806798453 relance) ; 39/39 sur même SHA, antérieure au candidat assistant. Qualification ciblée ultérieure 4/4, nouvelle campagne commune non terminale à la dernière lecture. Ne pas additionner comme un nouveau 43/43 commun.
