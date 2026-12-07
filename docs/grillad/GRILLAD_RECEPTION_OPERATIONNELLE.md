# GrillaD — Réception opérationnelle progressive

Référence : CDC V1.5 §17–20 ; continuité §126.37 et suivantes.  
Cette fiche ne déroge pas aux critères de livraison commerciale et n'invente aucun consentement.

## Socle de réception
- Accès exclusivement par compte créé par My NAXA, première connexion obligatoire, aucune inscription autonome.
- Site public : https://grillad.pages.dev ; vérifier /grillad-release.json et preuve de version exacte.
- API GRILLAD V26 : huit routes étendues ouvertes, refus anonyme vérifié, aucune ouverture globale des flags.
- Recettes locales sur comptes isolés ; jamais exécuter les fixtures d'authentification ou de restauration sur la production.
- Assistant consultatif borné aux données du site ; pas de mutation ni de prétention à une conversation générative complète.

## Services périodiques
Le script scripts/grillad/configure-native-daily-cron.sql a installé les cinq jobs nommés grillad-native-*-v1. Chaque job appelle exclusivement une RPC existante service_role dans une transaction dédiée. Ne pas ajouter en parallèle le dispatcher HTTP daily. Contrôle : cron.job et cron.job_run_details, statut, durée, erreurs. Une exécution réussie sans enregistrement éligible ne prouve pas un résultat métier positif.
Arrêt ciblé : désactiver les jobs identifiés par leur nom exact ; ne jamais désactiver les jobs d'autres applications.

## Activations conditionnelles sans dépendance pour les travaux indépendants
| Service | Condition de réception | État avant preuve |
|---|---|---|
| Administration centrale | Session réelle autorisée, AAL2 et rôle My NAXA ; consultation et refus non autorisé | Route ouverte, réception réelle non attestée |
| Support média | Agent habilité national, ticket affecté, consentement, connexion audio et arrêt du partage sur deux appareils | Route fermée |
| Google Drive | OAuth configuré, consentement propriétaire, fichier chiffré, lecture retour et restauration isolée ; cron après contrôle | Worker actif, connexion fermée |
| Push FCM | Appareil inscrit, autorisation OS, transport et réception ; cron après preuve | Worker actif, livraison non attestée |
| ZIPPLE / SECURITY | Liaison autorisée de deux applications, preuve commande/vidéo réelle et révocation | Contrats locaux qualifiés |
| Abonnements | Destination officielle, preuve externe et rapprochement indépendant ; aucun débit API | Aucun faux paiement |
| Offline | Préparations/ventes bornées, brouillons chiffrés et confirmation serveur ; recette physique et décision O03 pour extension | Sous-périmètre local testé |
| Parrainage | Conversion confirmée, politique de récompense approuvée | Aucune commission automatique |
| Fédération | Éventuelle selon CDC §20 ; liaison centrale explicite à un compte existant, aucune création de compte | Fermée, hors prérequis du socle natif |

## Porte de décision
Le socle peut être soumis à une réception contrôlée sans attendre les consentements des intégrations indépendantes. Les services non réceptionnés ne doivent pas être promis comme opérationnels, ni déclarés conformes commercialement. Aucun GO commercial intégral tant que les exigences applicables du §17 ne sont pas attestées. La décision finale appartient au responsable produit ; les travaux techniques encore ouverts restent à la charge de l'équipe technique.
