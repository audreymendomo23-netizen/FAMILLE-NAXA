# ZIPPLE — B2 : qualification des réserves du cœur opérationnel
Date : 02/12/2026. Base B1 qualifiée a402f313, 8/8 workflows et 23/23 jobs, 186/186 frontières, 53/53 SQL/contrats. B2 : 37 critères, 27 V historiques, 10 P, aucun A/D historique. Aucun reclassement sans preuve adéquate. Le rapport individuel B2–B6 compte 134 NO_INDEPENDENT_SCENARIO, 21 PARTIAL, 1 INTEGRATED_SUITE, 23 BLOCKED_EXTERNAL ; aucun MISSING/FAILED, mais bulk_closed=false.

| ID | Réserve et axe de qualification | Candidat |
|---|---|---|
| B2-002 | Hiérarchie, scopes et délégation multi-sites | Auditer modèle réel et droits fins, pas d'entité fictive |
| B2-008 | Stock libéré sans doublon, expiration, annulation, no-show | Nouveau Edge : annulation 3 canaux, idempotence, refus après préparation ; autres types et expiration/no-show ouverts |
| B2-019 | Transitions complètes et refus | Edge existant partiel ; compléter états et parité |
| B2-022 | ETA répétées, zéro, retard, horloges | Edge existant partiel ; compléter horloge/retard |
| B2-023 | Attestation client/personnel avant/après délai, avis | Recette intégrée existante ; isoler cas temporels |
| B2-027 | Catalogue bar et indicateurs par période | Réutiliser conversions B3, contrôler prix/ventes et UI |
| B2-032 | Réservation, concurrence, capacité, expiration | Edge existant partiel ; compléter UI/reprise |
| B2-034 | Fonctions cumulées et séparation des droits | Nouveau Edge/SQL : 8 combinaisons server/floor/cashier, 7 capacités, refus ERP/achats/compta, hors site et révocation ; autres rôles ouverts |
| B2-036 | Avis caisse/accueil, raisons, modération, seuil | Réutiliser feedback existant ; isoler modération et échantillons |
| B2-037 | Pilotage gérant/cuisine/bar/caisse | Réutiliser pilotage et snapshots ; parité exhaustive B6 |

La première passe est un candidat de qualification, pas une clôture. Les deux nouvelles recettes restent PARTIAL même si réussies. Rejouer toutes les vagues existantes et suites SQL/Web/Android pour non-régression. Les autres réserves B2 restent ouvertes, sans extension du CDC. Ne pas créer de troisième espace ni de compte client. Pas de production, autre application ou changement des tarifs.

## Seconde passe — mandat autonome 02/12
Première campagne 15/15 verte, 5 réserves PARTIAL. Lancement groupé de contrôles indépendants sur les dix réserves ; nouveaux tests 002/023/027/036/037 et approfondissement 008/019/022/032/034. Corrections code : refus explicite de zone hors site et excuse retard alignée sur ServiceClock. Aucun nouveau statut V avant résultat ; les écarts métier résiduels restent au registre. Les recettes couvrent l'existant et ne remplacent pas la parité UI/native ni les décisions humaines de stock.
