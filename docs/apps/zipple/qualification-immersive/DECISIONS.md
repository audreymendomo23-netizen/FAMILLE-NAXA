# ZIPPLE · Revue de conception du 18 décembre 2026

## Décision produit

Un serveur commence par une table ou une commande. Au comptoir, la saisie commence par le mode de consommation. Une personne affectée à un poste distingue ses lignes reçues, en cours et prêtes. En caisse, le montant dû reste visible avant le choix du moyen de règlement. Un client QR garde la liberté de revenir à la carte classique.

Les droits, les tarifs, la disponibilité et la composition viennent du moteur existant. Les études contiennent des tirets quand une valeur manque. Les photographies de démonstration restent des illustrations. Les tests de cette passe ne modifient aucune vente réelle.

## Périmètre établi

| Source | Constat | Conséquence |
|---|---|---|
| Android 133e00fb | Inclut 2588ed57 et les corrections de fractionnement. Une révision de test les sépare. | Point de départ des modifications Compose |
| Production 5ce5edc1 | 637 commits d'écart dans la comparaison vers le candidat initial | Ne pas promouvoir la branche entière sur ce seul constat |
| Notifications d00d1801 | 51 commits propres à cette branche et 11 au candidat initial | Réconcilier les deux versions de MainActivity avant livraison |
| Partenariat 68562e00 | 6 commits propres à la branche contre 12 au candidat initial | Reprendre seulement la demande de ticket et ses tests, préserver les contrats actuels |
| SDK 35 / API 26 | Hôte de navigation protégé et retour prédictif existants | Navigation 3 reste à valider sur l'adaptateur SDK 36 |
| Client Android | Démo identifiée dans les outils de qualification | Parité QR native en situation réelle à démontrer |

Les 33 destinations typées, 69 opérations et 24 études complémentaires constituent un registre de travail. Deux opérations sur les avoirs partagent un identifiant serveur. Le registre sépare désormais réduction et remboursement. Le relevé des fonctions dépend des sources consultées sur les branches comparées. Il reste à établir les sous-écrans, contrôles de saisie et états spécifiques de chaque profil. Les 756 variantes correspondent à six états de conception par intention et ne sont pas 756 fonctionnalités validées.

## Lecture des références du dossier VIDEOS de main, révision 2c617565

| Référence | Observation | Transposition et contrôle |
|---|---|---|
| Zee Palm Labs · 18 s | L'image passe de la sélection à la fiche et revient au même endroit. | Garder la photo publiée et la sélection. Vérifier au retour la position et le filtre. La transition partagée native reste à faire. |
| Sabir Developer · 74 s | Le sujet principal reste lisible quand les indicateurs se déploient. | Barres par poste et sélecteur de période. Ne jamais afficher une progression avec une base absente. |
| DailyFlutterUI · 20 s | Une recherche précède la carte. Le panneau de suivi reste lisible lors du déplacement. | Isoler le suivi par poste. Aucun trajet ou délai inventé. Géolocalisation sur preuve et consentement seulement. |
| Kree8 Studios · 10 s | Le sujet reste central pendant les changements de plan. | Conserver le point de vue pendant l'inspection, puis revenir à la composition. |
| Clic Droit · 44 s | La réponse de l'interface suit l'action. | Priorité au filtre, au chargement et au retour d'erreur. Les dix effets facultatifs restent des choix contextuels. |
| UX UI Brainy · 14 s | Les éléments rejoignent une composition centrale au fil des sélections. | Garder un panier unique. Ne pas interpréter l'effet de chaleur comme une cuisson réelle. |
| Wueprey · 25 s | Le scan relie lieu, carte et justificatif. | Conserver la table et la session invitée. Aucun jeton réutilisable transmis à un partenaire. |

## Scénarios de mouvement

| Intention | Départ | Mouvement | État final et alternative |
|---|---|---|---|
| Examiner un plat | Photo ou fiche | Ouverture explicite de la scène | Rotation et zoom, boutons de caméra et retour texte |
| Comparer les options | Scène assemblée | Séparation spatiale sur 320 ms, immédiate si réduction | Les choix, les quantités et le total restent inchangés |
| Vérifier le panier | Montant en bas de la carte | Panneau inférieur sur 240 ms | Quantité, options, montant de ligne, total. Fermer ou revenir à un article |
| Modifier un article | Ligne du panier | Fermeture du panneau et mise au point sur le champ | Aucun nouvel envoi, quantité conservée |
| Changer de poste | Filtres autorisés | Sélection sur 180 ms et barres sur 220 ms | Lecture textuelle des volumes, jamais de statut déduit du temps |
| Vérifier la satisfaction | Résultat réel | Jauge sur 280 ms si taux et échantillon suffisants | Valeur lisible. Aucun classement du personnel |
| Connexion interrompue | Envoi ou consultation | Sortie du chargement, maintien du brouillon autorisé | Aucune validation locale implicitement assimilée à une réception |

Le cœur liquide n'est pertinent qu'en présence d'un favori persistant. Les animations magnétiques demandent un pointeur. Une barre financière reste indéterminée si le serveur ne fournit aucune mesure. Un appui prolongé doit conserver une alternative accessible et les confirmations financières obligatoires.

## Moteurs de rendu

Le rendu QR reste WebGL. Les scènes réutilisent les buffers et les protections contre la perte du contexte. Le catalogue contient 83 références illustratives. Les quatre noms autorisés de scans observés sont croissant, pomme, mangue et citron. Le contrôle des quatre maillages et des quatre textures retrouve les huit empreintes SHA-256 du manifeste. Les textures font 768 × 768 pixels. Ce sont des références génériques ambientCG sous CC0, sans correspondance commerciale certifiée. Le chemin de repli doit laisser la commande possible.

Pour Android, OpenGL ES 2 sur GLSurfaceView évite une dépendance supplémentaire et utilise les mêmes coordonnées et couleurs de la bibliothèque procédurale interne. Le maillage est indexé, compressé sans nouvelle compression photographique et chargé à la demande. Le contrôle SHA-256 précède le décodage. La caméra utilise une matrice de perspective. Les objets ne déclenchent aucune transaction. Le plafond est de 60 000 indices par fichier. Les appareils signalés à faible mémoire conservent la saisie classique.

Filament aurait un intérêt pour les matériaux physiques et les modèles texturés. Vulkan imposerait une gestion explicite plus importante et une qualification GPU distincte. TextureView faciliterait certaines transformations de conteneur. Aucun essai comparatif d'énergie ou de mémoire physique ne permet encore de trancher pour le mode Ultra. Le rendu actuel constitue un aperçu local illustratif. Il ne démontre pas le Snack Builder multicouche, les six environnements complets ni une fidélité à des portions réelles.

## Contrôles visuels et réserves

La première revue de connexion a montré deux photographies identiques et a motivé le retrait du doublon. La première capture du panier a montré que le libellé Détail pouvait être lu à la place du montant par le test. Le contrôle vérifie désormais le total dans son propre élément, la ligne et le pied de panier. Sur une assiette de démonstration sans modèle principal, seules les options disposant d'une ressource apparaissent. L'interface précise les éléments sans visuel associé.

Les rapports de contraste calculés sont de 15,50 pour le blanc sur bleu nuit, 5,60 pour le texte #101828 sur orange et 13,40 pour le bleu nuit sur glacier. Les variantes du registre sont des cibles de conception. Les mesures de contraste sur photographie, TalkBack, les changements de police, les petits téléphones et le mode sombre exigent encore des vérifications en situation.

La matrice de 222 recettes croise six univers et 37 contrôles. Une preuve de démo ne valide aucune vente réelle. La recette partenaire exige deux établissements, au moins deux vendeurs, les refus et l'expiration du ticket, le contrôle Premium, la séparation des montants, les annulations et une reprise sans doublon. Le serveur déployé et sa fonction de délivrance de ticket n'ont pas été modifiés.


## Revue des modèles

Le [registre des scans](scans.csv) distingue les 2 996 triangles des quatre scans de la bibliothèque de modèles procéduraux. Les coordonnées, indices et empreintes ont été contrôlés. La vérification numérique de la caméra est reproduite avec `python3 docs/apps/zipple/qualification-immersive/volumes.py`. Elle ne certifie pas la finition visuelle.

Pour les transferts, les quatre étapes de demande, décision, expédition et réception avaient initialement les mêmes intitulés sur les matières et les préparations. L'index les distingue à présent. Le contrôle de quantité sur Android s'effectue dans un composant isolé. La rotation du ndolé illustre une transformation géométrique. La texture et le relief du véritable plat restent à acquérir et à faire valider par l'établissement.
