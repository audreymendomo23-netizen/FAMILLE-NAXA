# NAXA SERVICES — Réserves B1-06/07 : recette et passage de main
06/12/2026 — Périmètre B1 uniquement. Ne pas déployer ni supprimer sur cible partagée sans mandat distinct.

## B1-06 — Nettoyage
Acquis : run 47661869289 / job 146120989100 : suppression réelle des octets Storage d'un orphelin, objet frais conservé, désactivation et rejeu idempotent. Run 47663915804 : pg_cron/pg_net sur pile jetable, preuve terminale à contrôler.
Audit live lecture seule : RPC purge staging présent ; RPC inventaire orphelins absent ; table staging, bucket privé, catalogue cron et pg_net présents ; aucun job de nettoyage correspondant identifié ; fonction Edge naxa-services-attendance-cleanup absente de la liste. Aucun changement live.
Ordre obligatoire : (1) preuve locale cron verte ; (2) autorisation cible hébergée isolée ; (3) revue des dépendances et migration inventaire, avec rollback ; (4) Edge désactivée par défaut, secret serveur distinct et authentification scheduler ; (5) inventaire lecture seule des objets synthétiques autorisés et contrôle concurrence avant activation ; (6) exécution planifiée et vérification réelle HTTP 200, octets supprimés uniquement dans périmètre autorisé, objet frais et références conservés, retry sans effet ; (7) désactivation/rollback si écart. Ne pas lancer le worker global sur FAMILLE-NAXA sans vérification du périmètre réel. Ne jamais exposer clé service_role ou secret dans le client, logs, cron visible ou rapport. Ne pas modifier le seuil de 24h en production.

## B1-07 — Deux téléphones réels, protocole unique
APK debug candidat signé : run 47660334988, artifact naxa-services-hosted-test-apk ; contrôler SHA256SUMS et SOURCE_COMMIT. Ce build est destiné à la recette, pas à la commercialisation. Utiliser le candidat le plus récent après validation des correctifs. Ne pas installer sur appareil personnel sans consentement. Deux téléphones Android distincts, établissements de test certifiés, deux comptes autorisés. Ne pas enregistrer coordonnées précises, selfies, mots de passe, jetons, identifiants, numéros de série, ni captures de données métier dans les preuves.
| ID | Action depuis l'application | Attendu sur chacun des deux appareils |
|---|---|---|
| P01 | Refuser permission de localisation, tenter pointage sur site de test | Aucun pointage confirmé ; message d'accès refusé |
| P02 | Autoriser localisation puis utiliser fournisseur mock de test, si autorisé | Preuve simulée rejetée ; aucune validation rétroactive |
| P03 | Désactiver mock, obtenir position réelle, refuser caméra si selfie requis | Aucun reçu ; refus explicite |
| P04 | Autoriser caméra, ouvrir caméra avant et capturer uniquement avec consentement | Caméra avant effective ; aucun micro inutile ; preuve liée au site |
| P05 | Mettre app en arrière-plan pendant capture, puis revenir | Capture obsolète non réutilisable ; réacquisition si nécessaire |
| P06 | Couper réseau puis le rétablir ; effectuer nouvelle capture autorisée | Pas de faux reçu offline ; confirmation seulement après réponse serveur |
| P07 | Révoquer uniquement session de recette depuis compte promoteur autorisé sur autre appareil | Refus serveur à la reconnexion ; retour login sécurisé ; pas de cache hors droits |
| P08 | Connexion explicite après révocation (si politique le permet) | Nouvelle session indépendante ; anciennes preuves restent rejetées |
Pour P04/P06, pointage durable uniquement si endpoint et politique réelle du candidat sont déjà autorisés sur établissement test ; sinon BLOCKED_TARGET, aucune mutation. Si le GPS mock n'est pas réalisable sur un appareil, marquer BLOCKED et ne pas remplacer par une simple simulation d'émulateur. Le second téléphone n'est pas substituable par Chromium.
Preuves par étape : appareil A/B (alias), modèle non unique, Android version, SHA candidat, UTC, test_id, résultat PASS/FAIL/BLOCKED, code HTTP si visible, observation non sensible, preuve durable vérifiée par opérateur autorisé. Expurger tout payload, visage, coordonnées, jeton. Deux rapports distincts nécessaires ; aucune déclaration PASS_SCOPED sur protocole seul.
