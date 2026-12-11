# Recette terrain DUO P04 — NAXA HOTEL / CAMPUS237
Date de création : 2026-12-11. Statut : protocole prêt, exécution physique NON réalisée.
Périmètre : exclusivement les deux applications, environnement de recette autorisé, données de test et aucune notification à un tiers réel sans autorisation explicite.
## Préconditions bloquantes
- Un établissement hôtel et un établissement scolaire de test, organisations distinctes, identifiants de comptes de test et appareils enregistrés via Identity V2.
- Hôte HTTPS autorisé avec taskPool, allowNativeTaskActions, pools à privilèges minimaux, schéma candidat appliqué dans un environnement isolé et approuvé, sauvegarde/reprise validée.
- Origines TLS et jetons fournis par le flux de connexion familial existant à DuoTaskApplication.installFamilyTaskSession ; clearFamilyTaskSession lors du logout. Aucun jeton en clair dans les preuves.
- Les huit lecteurs de sources autoritatives, les lecteurs personnel/preuve, les SLA configurés, le service de planification et le fournisseur de notification doivent être opérationnels ; deux récepteurs de test autorisés, secret de signature conservé côté serveur.
- Deux appareils Android physiques distincts, un par application, plus navigateur desktop et mobile ; enregistrer modèle, OS, version APK/commit, réseau, fuseau, horloge UTC.
## Matrice physique
| ID | Périmètre | Action et preuve exigée | Statut |
|---|---|---|---|
| F01 | Hôtel | Checkout confirmé -> tâche nettoyage -> affectation housekeeping -> début -> preuve nettoyage -> clôture ; journal source/version + reçu | NON EXÉCUTÉ |
| F02 | Hôtel | Maintenance : mise hors service autorisée, tâche et preuve réparation ; absence de fausse disponibilité | NON EXÉCUTÉ |
| F03 | Hôtel | Réservation conflictuelle -> tâche manager -> remplacement validé sans double réservation | NON EXÉCUTÉ |
| F04 | Hôtel | Écart de caisse -> revue comptable -> justificatif -> état exact | NON EXÉCUTÉ |
| F05 | Campus | Cours non délivré -> rattrapage -> preuve de durée réellement délivrée ; aucun double comptage | NON EXÉCUTÉ |
| F06 | Campus | Conflit de visite/admission -> nouvelle proposition -> résultat sans admission implicite | NON EXÉCUTÉ |
| F07 | Campus | Prêt bibliothèque -> retour -> preuve et conservation de l'épisode de prêt | NON EXÉCUTÉ |
| F08 | Campus | Dossier retourné -> suivi administratif -> preuve et nouvelle autorisation si requise | NON EXÉCUTÉ |
| F09 | DUO | Auth réelle, changement de site, appareil tiers, révocation pendant action, refus du jeton expiré, absence d'affichage résiduel | NON EXÉCUTÉ |
| F10 | DUO | Livraison signée sur récepteur de test, retry, déduplication, révocation et absence de données privées sur écran verrouillé | NON EXÉCUTÉ |
| F11 | DUO | Pagination réelle au-delà de 200 tâches, contrôle des temps de réponse et charge cible fixée avant essai | NON EXÉCUTÉ |
| F12 | DUO | 72 heures réelles hors connexion sur appareil physique, redémarrages, expiration de session, absence de fausse confirmation, reconnexion et rapprochement | NON EXÉCUTÉ |
## Endurance physique 72 h
T0 : synchroniser avec le serveur de recette et saisir l'heure UTC réelle, les références opaques de commandes et les états/versions attendus. Couper Wi-Fi et données mobiles. Tester les parcours hors connexion autorisés et vérifier que les tâches exigeant autorité serveur ne peuvent pas être faussement confirmées.
T+24 h et T+48 h : redémarrer appareil et application, contrôler intégrité, absence de doublons, confidentialité après expiration de session. Conserver preuve datée.
T+72 h au minimum : enregistrer heure UTC réelle, rétablir réseau, vérifier réauthentification et rapprochement, conflits, confirmation serveur exacte et nouvelle tentative sans duplication. Mesurer la durée réelle ; une horloge accélérée ne satisfait pas F12.
## Registre de preuves
Pour chaque ID et application : commit, build APK, environnement, appareil/OS, organisation/site pseudonymisés, UTC début/fin, identité de test pseudonymisée, source/version/commande/reçu, résultat observé et attendu, référence à journal/capture expurgée, anomalie et correctif, relecture contradictoire. Ne jamais stocker de mot de passe, de jeton ou d'identifiant personnel brut.
Aucune case ne devient verte sur un résultat simulé ou une promesse. Arrêt immédiat si données réelles, notification non consentie, accès inter-sites, faux succès, double effet ou altération de production.
