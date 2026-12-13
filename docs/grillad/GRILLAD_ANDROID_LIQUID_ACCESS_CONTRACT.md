# GrillaD — Accès liquide, contrat de conception candidat
| Écran | Intention | Action primaire | Contrôle préservé |
|---|---|---|---|
| Connexion | Entrer dans son espace professionnel | Se connecter | Identifiant, secret, session et PIN existants |
| Invitation | Activer un accès fourni | Activer mon compte | Référence et code obligatoires, confirmation |
| Récupération | Demander une vérification | Envoyer la demande | Aucune promesse d'envoi ou validation |
| Première utilisation | Renouveler le secret | Enregistrer | Fonction conditionnée par BuildConfig, validation existante |
| V2 preuve | Prouver le droit d'activation | Continuer | Transport autorisé, code temporaire |
| V2 personnalisation | Choisir ses accès | Activer | Ticket et expiration, identifiant et secret validés |
| V2 revue | Obtenir une vérification | Retour | Aucune réussite simulée |

Palette L'Atelier, Manrope existante, photo existante sur connexion ; panneau Bézier 44 dp en connexion, 76 dp ailleurs, animé 460 ms sans bloquer la saisie. Titre stable hors masque. Repli sans mouvement, pas de particules ni flou coûteux. Autres états d'accès (PIN, hors ligne, expiration, sélection de point) restent inchangés. Cette fiche est une spécification, non une maquette haute fidélité ni un rendu réel.

Tests unitaires des cibles et courbure ; instrumentée : aller-retour récupération et invitation, vérifier une seule instance des champs, captures sans secrets. À compléter : vidéo avec animations activées, modes sombre et clair, comparaison maquettes, rotation/grande police pour chaque état, branche V2 et comportement d'erreur, performance sur appareil modeste et contre-audit. Aucune livraison validée.

## Extension de clôture candidate
Le mouvement couvre le fond complet de l'accès, sans rendre le formulaire transitoire ni dupliquer les champs. Le panneau de titre reste contrasté. La vidéo de recette pré-auth distincte utilise les animations réelles, puis la recette métier s'exécute séparément. La vidéo et les captures doivent être inspectées ; existence d'un fichier ne vaut pas validation esthétique. L'obligation de maquettes individuelles et de qualification sur appareil reste entière.
