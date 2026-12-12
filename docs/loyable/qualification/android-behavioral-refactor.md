# LOYABLE Android — refonte comportementale

**État : intégration initiale, non commerciale.** Baseline précommerciale protégée : `b60a22128e613415b4b39d0c1f8a6e843ae21b2a`. Le dernier APK signé ne contient pas ces modifications.

## Intégration
- Barre à quatre destinations pour bailleur et locataire : Accueil, Patrimoine/Mon logement, Marketplace, Finances/Loyers. Services et Compte dans le tiroir. Le Marketplace utilise le parcours natif existant ; aucune modification de ses écritures métier.
- Accueils immersifs, photo éditoriale à 35 % sous la barre système sur les fenêtres adaptées ; connexion immersive seulement si la hauteur et la taille du texte le permettent. Ne pas sacrifier la saisie sur petits écrans.
- Fiche annonce : photo réelle, titre/loyer/caution sur une surface arrondie et défilement en profondeur modéré, repli sans mouvement.
- Manrope 800 pour les titres latins ; texte noir en clair ; vert pour l’action principale, bleu consultation, ambre contrôle, rouge erreur. Pas de changement de tarifs ni autorisations.
- Jauges du bailleur alimentées par le rapport déjà validé. Aucune jauge si le dénominateur manque ou si les données sont incohérentes. Le taux de loyers imputés n’est pas présenté comme de la trésorerie.
- Progression de signalement fondée sur les six états métier reconnus. Les demandes de précisions ou reprises restent des états distincts, sans avancement inventé. Aucun ajout de collecte GPS ni de paiement.
- Les tests de navigation suivent les quatre onglets et vérifient toujours Services dans le tiroir. Tests unitaires ajoutés pour proportions, états et ratios.

## Preuves de fermeture à produire
1. Qualification Android isolée de la révision exacte ; aucune signature ou publication automatique.
2. Captures clair/sombre, FR/EN/Fulfulde/arabe, retour prédictif, lecteur d’écran, texte agrandi et capture vidéo des gestes sur terminal.
3. Revue des parcours restants de l’atlas (108 planches de conception, non 108 écrans qualifiés). Compléter Shared Element carte–fiche–galerie, diagrammes historiques sur séries disponibles, mouvements des formulaires et états de chargement/erreur.
4. Réexécuter les tests métier par rôle et vérifier le comportement hors connexion, les permissions et la performance avant d’envisager la mise au vert.
