# Instructions agents — Famille NAXA

## Gouvernance
- Travailler sur `main` uniquement ; pas de branche ni PR sans demande explicite.
- Aucun déploiement, migration Supabase Production ou publication APK sans autorisation explicite distincte.
- Ce dépôt `FAMILLE-NAXA` est le monorepo ; le dépôt historique `NAXA` reste une source documentaire historique.
- Dépôt public : aucun secret, token, mot de passe, OTP, dump ou donnée personnelle réelle.

## Méthode obligatoire
**audit → contradiction → cause racine → correction → test/preuve → documentation → état**.
- Séparer décisions validées, propositions et points ouverts.
- Ne jamais inventer un test, une preuve ou une validation.
- Ne pas déclarer VERT sur la seule base d'un build.
- Marquer PARTIEL ou BLOQUÉ si les critères ne sont pas prouvés.
- Préserver les ressources existantes ; préférer les changements additifs et réversibles.

## Ordre permanent des passes — NAXA SERVICES (décision 29 novembre 2026)
Sur la branche explicitement autorisée `work/naxa-services-completion-20261120`, traiter en bulk les exigences non vertes du CDC figé, objectif de 20 nouvelles clôtures PASS_SCOPED distinctes par passe, sans extension du périmètre. Si moins de 20 critères effectivement accessibles restent, viser tous ceux accessibles et documenter l'écart, sans inventer une preuve externe.

1. **Avant** : relever HEAD, SHA testé, matrice 43 et marqueurs terminaux de chaque critère ; établir B1–B6, total, cible et dépendances. Conserver les acquis par SHA.
2. **Contradiction** : pour chaque candidat vert, chercher le contre-exemple (droits, autre tenant, rôle/site/poste, concurrence, idempotence, reprise hors ligne, client natif/Web, preuve réelle vs simulation). Une réussite de build ou un test partiel ne vaut pas PASS_SCOPED.
3. **Action bulk** : réutiliser les composants qualifiés compatibles de la famille, corriger la cause racine, raccorder de bout en bout, lancer les recettes indépendantes en parallèle. Ne jamais abaisser les conditions d'acceptation ou reclasser un critère sur la seule base d'un test partiel.
4. **Boucle d'impact** : une action sans gain terminal mesurable ne constitue pas un motif de fin de passe. Examiner contradictoirement l'absence de gain, corriger ou changer d'approche et poursuivre sur un autre critère accessible. Une passe n'est réussie que si elle produit un gain net terminal positif ; objectif 20. Toute limite d'exécution, réserve externe, autorisation ou absence de preuve doit être explicitement consignée comme passe non clôturée, jamais comme succès. Ne pas boucler inutilement sur une dépendance inaccessible.
5. **Après** : vérifier les marqueurs PASS_SCOPED et les liens des runs du SHA exact, calculer nouveaux verts, verts perdus, gain net et points de pourcentage, comparer chaque bulk avant/après. Ne pas cumuler des révisions pour annoncer le vert global. Les jaunes et traitements partiels restent hors du compteur.
6. **Continuité** : mettre à jour registre, preuves, documents et ordre de reprise ; distinguer les blocages produit, infrastructure, autorisation et preuve externe. Aucun main, déploiement, migration hébergée, signature commerciale, paiement ni frais sans autorisation distincte. Respecter les limites effectives de la session ; aucune promesse d'exécution asynchrone non programmée.

## Architecture
- Dix applications autonomes, identités, parcours et permissions indépendants.
- Packages communs uniquement après audit de compatibilité.
- Isolation inter-applications et inter-organisations contrôlée côté serveur/RLS.
- Aucune clé `service_role` côté client.
- Android par APK depuis le site officiel NAXA, sans Play Store.
