# LOYABLE Android : qualification précommerciale

## Reprise du 12 décembre 2026
- Base consolidée : `977cb542cb1bd689b5e29f7dc1a0056adca2aa48`. [Qualification Android](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48781982026) : compilation et 10/10 tests sur émulateur, aucun saut. [Qualification des composants](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48781982004) et [build connecté](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48781982011) réussis sur la base uniquement.
- Les captures du candidat montrent des introductions redondantes et les opérations avancées avant les justificatifs. Les tests historiques ne qualifient pas la hiérarchie d’écran à eux seuls.
- Sur la branche précommerciale : raccourcis métier avant les résumés, accès direct au contenu des onglets et séparation Quittances/Déclarations pour le locataire. Les modules, les autorisations et les contrats serveur sont inchangés. La campagne native vérifie le sélecteur, l'affichage exclusif des deux panneaux et le retour aux quittances, en plus des recettes précédentes.
- Réception ouverte : contrôler le run du nouveau candidat et les captures correspondantes, puis vérifier le rendu des deux rôles, les transitions, le petit écran, la grande police, le mode sombre et la réduction des animations. Achever la qualification métier (connexion/récupération, loyers/quittances/QR, abonnement/rapprochement), la recette hébergée et l’APK exact avant toute décision de lancement.
- Pas de livraison partielle présentée comme finale. Pas de modification Web/PWA, backend ou production. Pas de déploiement ni de diffusion publique d’APK au titre de cette qualification.

## Préparation indépendante pendant la première recette
- Abonnement : placer la consultation et le résumé de l’offre au-dessus du catalogue, masquer les identifiants techniques de l’offre active et afficher la date d’échéance selon la locale en heure de Douala. Contrats de devis, de paiement et de rapprochement inchangés. Tests unitaires ajoutés pour le changement de date à minuit et les valeurs absentes ou invalides.
- Signature permanente : ne pas régénérer le certificat existant. Le workflow historique est manuel, absent de main et limité à une ancienne branche. Aucun APK de ce candidat n’a été signé avec le certificat permanent. Avant signature, vérifier l’accès à l’environnement protégé de signature et la voie de lancement officielle, sans exposer de secrets ni lancer la publication. Le build connecté debug n’est pas une preuve de signature commerciale.

## Contrôle visuel de la révision 04015299
- Run [48902360058](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48902360058) : 10/10 sur émulateur, aucun sauté. Artefact visuel 16584918978 : 26 PNG, dont les deux modes Loyers, et MP4 5,154 s. Les captures des deux rôles montrent un accès direct au contenu et la séparation Quittances/Déclarations. La vidéo de thème ne prouve ni fluidité des parcours métier ni rendu physique.
- Sur la même preuve, l’illustration occupe encore le premier écran et le premier raccourci est partiellement ou totalement sous le dock. Correctif préparé : action principale du rôle dans l’accueil au-dessus de la photo, autres raccourcis séparés, visuel plus compact sans mention technique visible. Une assertion exige que l’action soit visible sans défilement et au-dessus du dock pour les deux rôles. Les routes, données et contrats métier restent inchangés. Réception à prouver sur la nouvelle révision.

## Recette d’accueil et chaîne de signature

- Run Android `48907530324` : les deux jobs réussissent. Captures `16588300501` : « Quittances » et « Mes loyers » sont visibles avant défilement, au-dessus du dock. Il s’agit de preuves sur émulateur, pas sur téléphone physique.
- L’abonnement ne répète plus le titre du conteneur natif et ne place plus d’illustration avant les formules. Le test vérifie la visibilité des offres sans défilement. Nouvelle recette attendue.
- Sur Windows, utiliser `docs/loyable/qualification/b8/sign-local.ps1` depuis un clone propre de `work/loyable-android-precommercial` : Gradle 8.11.1 (SHA-256 de la distribution épinglé), JDK 17, plateforme API 36 et projet Navigation 3 isolé. Garder les entrées privées hors du dépôt, valider par empreinte le certificat permanent existant, ne pas régénérer de clé. Aucune exécution Windows/signature ni qualification physique à ce stade.

## LOYABLE V2 — rendu validé à 8/10, à qualifier en exécution

- Référence : planches bailleur, locataire et tiroir/menu/quittance ; observation utilisateur du 12/12 : recherche d’une immersion réelle au toucher, au défilement et au retour, au-delà des visuels statiques.
- En-tête natif compact avec logo officiel, tiroir pour compte/langue/thème et rubriques secondaires à gauche, notifications puis trois points contextuels à droite. Quatre destinations principales restent accessibles dans le dock. La décoration photographique est retirée des accueils, pas des autres parcours.
- Accueil bailleur : encaissements réels du mois d’après le patrimoine autorisé. Accueil locataire : loyer contractuel uniquement pour un bail actif unique ; aucun montant, échéance ou état de paiement fictif. Accès direct au parcours existant de déclaration et à la dernière quittance disponible après contrôle serveur.
- Les quittances s’ouvrent depuis leur carte avec continuité visuelle ; l’archive vérifie toujours les droits pour consulter, exporter ou partager. Le retour local ferme la fiche, et l’animation respecte la préférence système. Préserver sécurité, PNG, PDF, partage, exports et reçus des autres types.
- Recette à exécuter sur émulateur : cibles tactiles, menus, deux accueils, entrée déclaration et restauration de défilement. L’ambition d’une finition de motion cohérente sur toutes les pages reste à qualifier par parcours sur téléphone et inclut retours, scroll et typographie ; aucun feu vert commercial par simple comparaison de maquettes.


## Contre-audit Marketplace du 12 décembre
Le run 48970231850 (`6f2916dd`) valide 8/11 scénarios, dont le nouveau parcours Marketplace public, mais échoue sur le prix de la fiche et l'attente de photo dans les deux accueils. Le registre Android V2 documente les causes observées, les hypothèses et le correctif de densité/sémantique. Aucune clôture sur la seule compilation. Annexe de confidentialité Marketplace distincte de la politique 2026-11-v1, à valider avant publication. Aucun envoi réel de message ou appel durant les recettes.


## Consolidation des deux écarts restants — 12 décembre 2026
Runs 48973139246 et 48974617389 : 9/11, quittance/gestion et accueil locataire réussis. Prix et navigation bailleur : corrections ciblées et diagnostics expurgés dans android-v2-coverage.md. Nouvelle qualification intégrale exigée, aucune clôture commerciale.


## Reprise après diagnostics du 12 décembre
Run 48976002386 : 9/11, compte demandé mais Services reste actif. Run 48976128430 : build réussi, 6/11 réussis, 2 échoués, 3 non exécutés. Correctif intégré prix/titre dans hero, accès compte fixe et tiroir stabilisé, isolation des onze recettes sur APK identiques. Voir registre V2. Aucune promotion commerciale ni modification backend/Web/PWA.


## Dernier écart B5 — 12 décembre 2026
Run 48977779711 : 10/11, tous exécutés, accueil bailleur et public verts. Seul B5 connecté reste rouge (identité sémantique du titre). Réutilisation des cartes featured déjà qualifiées et contrôle renforcé de la fiche autoritative et de son titre/loyer affichés, sans modification des autres pages. Nouvelle campagne intégrale exigée. Aucune promotion commerciale.


## Qualification automatisée intégrale — 12 décembre 2026
- Candidat `51ea588113dc2df3e41f0349f4881411ea6ecbe7`, [run 48979511878](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48979511878) : jobs `android` et `native-real-auth` réussis ; 11/11 scénarios, aucun échec, aucun ignoré. Journal `MARKET_PRICE identity=true expectedAmount=true visible=true` et `LOYABLE_NATIVE_REAL_JOURNEYS_PASS: all eleven scenarios ran, none skipped`.
- APK debug isolé : [artefact 16619406137](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48979511878/artifacts/16619406137). Preuves visuelles : artefact 16618394251. Les preuves s'appliquent au SHA testé et à la fixture isolée, pas à une signature commerciale ni à la production hébergée. Les vérifications physiques, photos réelles hébergées et retour depuis WhatsApp réel restent à qualifier. Aucune modification fonctionnelle ni relance redondante après succès.
