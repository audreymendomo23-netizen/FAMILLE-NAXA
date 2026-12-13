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

## Registre de qualification — 13 décembre 2026

Dernière exécution terminée à l'ouverture de cette passe :
[`bdc31bab` / 49052736739](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/49052736739).
Compilation et tâche Android réussies, 10 scénarios natifs sur 11 réussis (émulateur). Les preuves ne s'étendent pas aux écrans non parcourus ni à un téléphone physique.

| Parcours | Preuve dans cette exécution | Fermeture attendue |
| --- | --- | --- |
| Bailleur, patrimoine et quittances | Parcours bailleur, période du bail, numéro comparé à la quittance serveur, bilan sans données inventées | Qualifier aussi les erreurs d'accès et d'export, le partage et les variantes de documents |
| Abonnement | Interactions du bailleur sur le serveur de recette | Distinguer déclaration, rapprochement et activation réelle ; jamais d'activation supposée |
| Locataire | Compte, rattachement et tableau de bord | Qualifier chaque parcours, les droits et la reprise du contexte |
| Assistance | Entrée et éléments d'interface couverts, sans preuve complète de traitement central | Recette ajoutée : panne/reprise, création sans doublon, réponse et lecture serveur. Réception centrale exclue de cette preuve. |
| Signalements | Accès à Services ; preuve complète de la création et du statut à produire | Vérifier validation, création et affichage de l'état serveur, y compris réactivation du bailleur |
| Marketplace | Mouvement de la photo observé ; retour prédictif système non validé | Observer progression, annulation et retour au contexte de recherche via geste natif ; ne pas remplacer le test par un bouton Retour |
| Refonte globale | Couverture partielle, pas de preuve écran par écran | Registre des 108 planches, captures et gestes sur téléphone, accessibilité, performance et non-régression |

Ne pas présenter l'ancien APK signé comme la refonte actuelle. La signature protégée et la distribution sont des étapes distinctes, après qualification de la même révision. Aucun secret n'est nécessaire pour les tests ci-dessus.
