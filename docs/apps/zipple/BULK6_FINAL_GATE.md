# ZIPPLE — Bulk 6 P3 : gate de clôture du candidat ALPHA (08/12/2026)

Mandat : dernière passe, aucun nouveau bulk, aucune publication automatique. Cible normative confirmée par le dernier addendum V1.0 : 13 professionnels Restaurant-Bar + 8 professionnels Snack-Bar + 2 clients QR = 23 expériences.

## Candidat unique et preuves exigées

La modification de ce document déclenche ensemble les cinq workflows ci-dessous sur la branche de refonte. Le SHA candidat est le head_sha commun retourné par GitHub Actions pour ce push, pas le HEAD d'un commit documentaire ultérieur. Ne jamais combiner des résultats de SHA différents pour décider d'une qualification.

| Workflow | Preuve minimale attendue |
|---|---|
| zipple-bulk6-authenticated.yml | 21 marqueurs API contextes, 2 ouvertures QR, 6 scénarios nommés M1/M2/M3 x deux activités, logs + provenance source SHA, succès de tous les jobs |
| zipple-business-local.yml | 12 suites réelles + plan QA et agrégation, rapports de régression et écarts individuels, aucun job ignoré compté comme vert |
| zipple-refonte-guest-studio.yml | 3 jobs, Web/SQL/Android, preuves de photo et responsive, aucun échec/skip dissimulé |
| zipple-offline-web-qualification.yml | contrats, Chromium/IndexedDB/SW et rapports, distinction simulation / preuve serveur |
| zipple-alpha-toolchain-qualification.yml | build candidat isolé SDK36/Nav3, APK debug + APK instrumenté signés et SHA256, provenance, API26/35 (4 tests offline + 3 navigation par API) ; empreintes vérifiées avant installation |

Le succès CI ne suffit pas à la clôture commerciale. Vérifier les logs/artefacts téléchargés, leur SHA, les décomptes réellement exécutés et les critères normatifs. Le candidat ALPHA utilise une adaptation isolée du build, pas un APK signé release de production.

## Gates résiduels non substituables par une CI verte

- 23 expériences navigateur réellement authentifiées, actions positives et refus par rôle/site/organisation/abonnement, six tailles et appareil physique ; accessibilité et parité native QR/collaboration.
- Offline professionnel après redémarrage avec stockage privé protégé, révocation, rapprochement réel et idempotence serveur ; ne jamais confirmer une décision distante hors connexion.
- Collaboration : annulation/remboursement et comptabilité détaillée, concurrence et reprise réseau réelles, absence de double effet ; aucun paiement réel implicitement autorisé.
- Médiathèque : droits, exactitude et libellés restants, scènes et performances GPU sur appareil réel.
- GRILLAD : transmission du QR brut supprimée côté ZIPPLE ; le pont est suspendu même si l'ancien flag est activé. Ne pas restaurer sans ticket serveur dédié, limité, expirant, révocable, consentement et autorisation partenaire prouvés. Aucun changement GRILLAD.

Décision initiale : NO GO commercial jusqu'à vérification de chaque gate. Si runner indisponible, résultat inconnu ou artefact manquant, conserver NON CERTIFIÉ et ne pas déployer, fusionner ou migrer. Traiter uniquement les écarts existants dans cette passe finale.

## Levée des réserves P3 — contre-audit complémentaire
- Le RPC historique group_pay pouvait contourner une intention de caisse durable en appelant directement zp_record_group_sale. Deux triggers candidats protègent les insertions de groupes : refus d'une intention concurrente/libérée ou mutée ; contrôle différé du lien de règlement au commit, pour qu'un ancien RPC ne puisse pas enregistrer les fonds sans journal. Recettes SQL et Edge renforcées, dont même ID et autre ID, aucun reçu sur refus. À valider sur stack réelle ; aucune migration hébergée.

## Correction groupée des défauts observés le 08/12/2026
- B6-013 : le SW v8 supprime v5/v6/v7. Fixture actualisée sans relâcher la sécurité : version active lue dans le source, plancher v8, anciens caches exacts, conservation du cache courant et autre application, ouverture du cache courant uniquement, zéro écriture runtime et refus cache privé.
- Studio : assertions Android alignées sur le véritable découplage canOrderDraft / canOrderWrite (scope/session/draft incertain, online et snapshotVerified) ; QR exige désormais aussi une session guest effective et menu confirmé. Assertions de sécurité renforcées, pas retirées.
- ALPHA Room 2.8 : remplacement des trois RoomDatabase.use par fermeture explicite try/finally via helper suspend typé Unit, aucune suppression de test ; SQLite/Cursor.use conservés. Les tests de durabilité et migration devront compiler et tourner en émulateur.
- Aucun changement de comportement produit : corrections des tests et protocole seulement. Nouveau candidat exact déclenche les cinq workflows ensemble, aucun déploiement.


## 10/12/2026 — P01 : correction du registre et du contexte serveur
- Candidat P01 : registre exact 227 actions (210 professionnelles / 17 publiques) contre 187 ; 5 vagues API (50/50/50/50/27), 13 suites métier au lieu de 12. Les 179 critères et 23 dépendances externes restent inchangés. Le récepteur SMS suit son contrat séparé. Activation des flags candidat uniquement dans les stacks API jetables de la branche refonte, même modèle que P1/P2. Aucune activation hébergée.
- Un 403 d'un module optionnel ne doit pas effacer un snapshot commandes confirmé séparément ; 401 et refus snapshot restent fail-closed, cache mémoire effacé pour tout 401/403, erreur relancée. Recette navigateur renforcée : refus des endpoints poste/livraison pour serveur, destination Commandes et ouverture effective, refus caisse, révocation snapshot conservée. Cause à confirmer par exécution.
- Rapport 179 : absence de preuve navigateur est explicitement publiée comme manquante et conserve un exit 1 ; duplicat/SHA erroné toujours rejeté. Aucun résultat partiel converti en PASS.
- Cinq campagnes à qualifier sur le SHA commun de cette passe ; P01 reste OUVERT avant preuve. NO GO commercial ; aucun Bulk 7.


## 10/12/2026 — P01 passe 2 : cohérence interversions
- f987729e : 4/5 campagnes vertes, 9/13 suites métier vertes, quatre suites rouges (3 Web et Android). Rapport 179 effectivement produit mais gate rouge. Aucun réemploi de SHA ancien comme preuve du nouveau.
- Reprendre uniquement recettes historiques : shell Web par profil, destinations dans détails, accès profil via en-tête, titres FR/EN ; ouvrir explicitement commandes/postes au lieu de supposer une page initiale. Contrôles négatifs sur le DOM même replié ; pas de click forcé ni injection de navigation. Hors connexion : texte courant et revalidation menu réel avant reprise. Android : navigation drawer réelle, vérification paneTitle, nouvelle nomenclature ERP, revue et profil, contrôle réel préalable du split_snapshot (caisse et trois commandes), trace HTTP sans données personnelles. Aucun changement au moteur métier ni droits.
- Les assertions SQL, montants, unicité, révocation, stock, idempotence, assertions de paiement, markers historiques restent. Qualification intégrale sur SHA commun requise ; aucun GO commercial avant fermeture complète.


## 18/12/2026 — Requalification métier simultanée

Relance des recettes existantes sur le même SHA, sur des environnements de test isolés : matrice complète 13 suites, rapport 179, RH Android, fraîcheur hors ligne du poste, panier Snack Builder et contrôles associés. Ne compter aucun job ignoré dans les réussites. Aucun déploiement, notification ou test physique dans cette passe. Verdict à relever dans les résultats du SHA de ce déclenchement.


## 18/12/2026 — Relance globale demandée en parallèle

Lancer les 13 suites et la synthèse des 179 critères avec les quatre campagnes associées sur ce même candidat ; aucun mode ciblé. Le poste Web a passé sa recette ciblée ; le dernier Android a validé la revue Room, puis a échoué sur « profile edit », avant la création de zone. Conserver les preuves par scénario, sans transformer ce blocage d'exécution en verdict sur les étapes non atteintes. Aucun déploiement ni test physique dans cette campagne.
