# BOOTIK Android — pilote Firebase Messaging

Le pilote est désactivé par défaut. Il utilise les variables `BOOTIK_FIREBASE_PROJECT`, `BOOTIK_FIREBASE_SENDER`, `BOOTIK_FIREBASE_APP_ID` et `BOOTIK_FIREBASE_API_KEY`. N’inclure ni fichier de compte de service ni jeton de téléphone dans Git, les journaux ou un pipeline public. Nom de package : `cm.naxa.bootik`.

## Vérification manuelle isolée, sans production

- Fournir les quatre valeurs à l’environnement de Gradle et compiler la variante debug de cette branche avec `:bootik:assembleDebug -PbootikFirebasePilot=true`, JDK 17 et le SDK de l’application. Le build refuse une liaison à un autre projet ou App ID pour ce pilote. Utiliser un canal privé pour l’APK. Ce n’est pas l’APK commercial.
- Sur un téléphone de test sans données BootiK à préserver, ouvrir l’app, autoriser les notifications et sélectionner « Autoriser / copier le jeton de test ». Au besoin, sélectionner une deuxième fois après acceptation de la permission.
- Dans Firebase Messaging du projet BootiK, envoyer un message de test au seul jeton de cet appareil, d’abord en arrière-plan puis au premier plan. Vérifier réception, notification unique par message, ouverture de l’application et absence de notification système si la permission est refusée. Ne pas cibler un topic public.
- Ne jamais prendre le succès de compilation, la génération du jeton ou l’affichage de l’écran pour une preuve de réception physique.

## Raccordement métier à poursuivre

Le pilote ne sauvegarde pas de jeton dans la base métier et ne transmet aucun événement de commande. Le serveur porte déjà l’opération authentifiée `network-trade` (validation des périmètres et rôles); ne pas déclencher FCM à partir d’un geste Android ni du résultat d’un composant UI.

Le plan de mise en service doit ajouter un registre privé des installations associé à une session et au compte actifs, rotation/désactivation des jetons et retrait à la révocation. Enregistrer les événements de commande validés par le serveur dans la transaction de changement d’état, avec déduplication, et expédier après commit vers les seuls destinataires autorisés. Ne pas inclure d’identité de client ni de détails de commande dans le message sur écran verrouillé. À l’ouverture, vérifier la session, le site, le droit d’accès à la commande et le statut réel côté serveur. Valider l’envoi FCM HTTP v1 en environnement de recette, puis vérifier par un test physique de deux comptes (distributeur/détaillant). La clé d’envoi ne quitte pas le coffre serveur.

État initial : code du pilote seulement ; compilation, APK privé et réception physique non attestés. Aucun déploiement ou envoi aux utilisateurs.
