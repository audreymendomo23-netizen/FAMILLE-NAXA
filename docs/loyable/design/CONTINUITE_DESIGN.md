# LOYABLE — Continuité design UI/UX
Date : 02/12/2026 — base ad27de6f8cc6b1dd44c453b7b498df2cd1203993.
## Décisions approuvées
- Exclusivement LOYABLE ; marketplace, client/locataire et parcours bailleur Web/Android. Aucun changement métier, backend ou contrat.
- Logo architectural bleu/orange fourni par le porteur, blob 45aefbbdf8816f635f9138c0955ef61a737ec0bc. Logo graphique en header/footer, pas de signature by NAXA. Copyright exact : Copyright © 2026 NAXA, All rights reserved.
- Manrope embarquée pour latin et Fulfulde, Noto Sans Arabic pour arabe ; titres 800 Web, gras natif personnalisé. OFL conservées. Couleurs bleu profond, jaune canari #FFD400. CTA Web jaune et texte blanc avec contour bleu foncé ; mode contraste renforcé bleu/blanc bord jaune. Les liens de navigation et actions textuelles explicites utilisent le même traitement jaune et blanc ; les listes de biens et liens de marque restent éditoriaux. Le contraste du blanc sur jaune seul est insuffisant : ne pas le considérer conforme sans mesure.
- Hero marketplace pleine largeur, image éditoriale existante en arrière-plan avec voile uniforme et texte lisible. Section Trouver plus facilement avant footer ; bouton relié à l'assistant existant. Widget flottant messagerie sans modification des API/consentements.
- Motion adaptée du système NAXA portal V4 (work/naxa-portal-motion-20261129, motion.mjs et motion.css) : IntersectionObserver .08, marge -5%, 180/440/760 ms, courbe .18,.72,.24,1, réduction mouvement. Pas de preuve de correspondance exacte au déploiement public. Contenu jamais masqué en attente JS.
## État de livraison
Code Web transversal et marketplace, polices et logo Web/Android et thème natif intégrés dans cette révision. Android conserve les couleurs d'action Material à contraste élevé bleu/blanc et accent canari, pas de remplacement global par blanc sur jaune. Pas de nouvelle fonctionnalité ni de recette. La qualification doit utiliser les workflows existants : build Web/Android, captures mobile/desktop, client/bailleur, FR/EN/FF/AR, RTL, clair/sombre, clavier et reduced motion, contraste CTA, navigation et assistant réel. Aucun résultat de CI ni déploiement certifié à la rédaction. Ne pas convertir en vert sans preuves.

### Correctif de cohérence visuelle
Uniformisation des liens de navigation, états actifs, actions secondaires et ordre du footer mobile ; correction de la spécificité du bouton de messagerie. Vérification de contraste et rendu sur appareils toujours à faire.

## 02/12/2026 — correctif Marketplace uniquement
- Le porteur demande de revenir au bleu et orange doux sur le Marketplace (bleu #082A5D / #153A96, orange #E89A67) : ce choix remplace localement le jaune canari. Les parcours authentifiés Web et Android ne sont pas modifiés. Texte bleu profond sur orange doux pour le contraste ; pas de contour de texte.
- Motion V4 : la première version désobservait les éléments après la première apparition. Le Marketplace reste observé ; la classe est retirée à la sortie complète et rejouée au retour (seuil 8 %, hystérésis 0/8 %). Les autres espaces conservent leur logique précédente. Respect de la réduction du mouvement.
- Diaporama : 12 JPEG d'origine du dossier design-assets/photos, réutilisés sans recompression et sous noms publics stables. Première image : façade existante. Alternance toutes les 6 s, fondu de 1,25 s, contrôles précédent/suivant/pause, pause automatique si onglet caché ou préférence mouvement réduit. Visuels éditoriaux, non annonces. Aucun filtre de flou ni voile sombre global : panneau bleu derrière le texte uniquement. Les fichiers sources vont de 228×183 à 595×477 ; pas d'upscale 16K prétendu, pas de détails fictifs. Pour un rendu authentiquement HD, récupérer les originaux HD.
- Logo Marketplace : original intact ; masquage CSS local précis de la seule signature « by NAXA » sur header et footer, sans redessiner le monogramme ou le mot LOYABLE. Le fichier source et les autres espaces restent inchangés.
- Footer resserré, copyright centré. Mention inchangée. Section Trouver plus facilement conservée avant footer ; assistant existant préservé.
- Recette restante : contrôle du rendu de chaque slide (desktop/mobile, RTL), contraste, rejouabilité scroll aller-retour, pause et réduction de mouvement, contrôle de l'image logo et des liens. Pas de résultat de build, CI ou production déclaré à l'écriture.

## 02/12/2026 — prochain correctif Marketplace, périmètre strict (en attente de validation des accroches)
Base images : commit 0d80b159242dd9318a4096a13a36b6b448e05a68 ; 15 nouveaux fichiers dans apps/web/loyable/design-assets/photos (12 AVIF, 3 JPEG). Utiliser ces nouvelles images en remplacement des petites images du diaporama, après contrôle des dimensions, décodage et droits d'usage ; conserver l'architecture, les proportions et le mouvement existants. Pas de 4K déclarée sans mesure. Aucun changement au client, bailleur, Android, logo, footer ou aux autres zones hors demande.
- Ordre exact des catégories visibles : Tous, Chambres, Studios, Appartements, Maisons, Duplex, Villas, Meublés, Hôtel, Emplacement, Boutique, Local, Terrain. Conserver les clés métier existantes ; vérifier les valeurs acceptées et les résultats réels des nouveaux filtres ; ne pas inventer de correspondance ni modifier le backend sans arbitrage.
- Bulle de conversation jaune ; petit bouton vert « Trouve rapidement ici » sous la bulle flottante (interprétation de « en vers »). Retirer l'ancien grand bouton de la section avant footer, conserver le reste. Fermeture sur clic/toucher hors widget, sans empêcher l'action de page, et conserver les commandes accessibles.
- Sélecteur de langue en pastilles FR / EN / FF / AR, interprétation de « Pastiches » ; conserver les quatre langues et leurs comportements (RTL inclus).
- Supprimer l'affichage du quota technique « 20 messages par IP et par jour », ne pas changer la limite effective. Avertissement de prudence à rendre compact, par ex. « Protégez vos données. Vérifiez le bien avant de payer. » ; maintenir l'information de consentement requise et les contrôles de sécurité, sans jargon dans les textes commerciaux.
- Retirer les libellés visibles « Photographies d’illustration » et les contrôles visibles précédent/suivant/pause du header. Garder une possibilité de pause accessible hors du header et respecter prefers-reduced-motion ; ne jamais présenter les visuels éditoriaux comme des annonces disponibles.
- Accroches proposées pour le header, non validées : « Trouvez votre prochain logement. » ; « Votre prochain chez-vous commence ici. » ; « Le bon espace pour chaque projet. » ; « Un nouveau lieu. De nouvelles possibilités. » ; « Votre espace idéal, à portée de main. » ; « Louez autrement, vivez mieux. »
- Accroches proposées avant footer, non validées : « Et si votre recherche devenait plus simple ? » ; « Dites-nous ce que vous recherchez. » ; « Le bon espace commence par une conversation. » ; « Votre recherche, à votre rythme. » ; « Parlons de votre prochain logement. »
- Proposition de rythme : 6 s, fondu doux, header synchronisé avec les photos ; respecter la réduction du mouvement et la stabilité de la mise en page. Localiser les accroches dans les quatre langues après validation.
Statut : spécification enregistrée, nouvelles images repérées. Aucun changement du code applicatif dans ce checkpoint ; attendre l'arbitrage des phrases avant la passe de refonte demandée. Recette et déploiement non réalisés. Aucun autre changement autorisé.

## 02/12/2026 — validation du porteur et intégration ciblée
Le porteur valide les six titres et textes secondaires du header proposés dans la passe suivante, avec « logement » à la place de « bien ». Aucune signature commerciale. Titre et sous-texte changent ensemble toutes les 2 s ; images toutes les 4 s, indépendamment ; aucune modification des tailles, couleurs ou proportions du header. Les phrases du bloc avant footer ne sont pas explicitement validées : titre et paragraphe inchangés. 
Nouvelles photos : 15 références du commit 0d80b159, 12 AVIF de 845–1397 px de large et 3 JPEG de 5440×3520, 5376×3584 et 6592×2880. Copie de blobs d'origine sans recompression. Première image AVIF 1397×739, JPEG haute résolution dans le cycle ; chargement progressif, conservation de l'image précédente jusqu'au chargement, respect de reduced-motion. Pas de promesse 4K pour les AVIF. Droits Vecteezy/Unsplash à confirmer avant publication commerciale. Aucune modification des autres photos ou sections.
Catégories dans l'ordre demandé ; le filtre SQL N5 accepte le type texte libre et compare sans casse. Clés existantes conservées, notamment commercial pour Local ; nouvelles clés duplex, meuble, hotel, emplacement, boutique, terrain. Les annonces déjà saisies avec d'autres orthographes ne sont pas remappées ; vérifier la correspondance des données en recette. Aucun changement SQL, API ni assistant IA métier.
Bulle jaune, bouton vert compact « Trouve rapidement ici » sous la bulle ; fermeture sur clic/toucher extérieur, sans annuler le clic de page. Langues en pastilles, quatre locales conservées. Quota IP retiré de l'interface, limite effective inchangée, prudence condensée et consentement maintenu. Suppression des mentions visibles de photo d'illustration et commandes du header ; pause accessible au clavier dans le footer, réduction de mouvement respectée. Aucun changement visuel hors éléments expressément demandés. Code intégré, compilation et recette visuelle non attestées.

## 02/12/2026 — décisions finales de design Marketplace (collecte en cours, exécution suspendue)

**Statut : trois décisions validées par le porteur, non appliquées au code. Liste non exhaustive : arbitrages complémentaires en cours. Ne pas commencer les corrections, lancer de recette ni déployer avant ordre explicite du porteur.** Ce bloc remplace les cadences et le comportement des textes décrits dans les décisions antérieures pour la prochaine passe uniquement ; l'historique ci-dessus décrit les états précédents. Base applicative de référence : f166638e2ab1c0a46d1f90b7e55be6f126ae987f.

### Décision n°1 — Textes du header
- Seules les phrases écrites en grand (les accroches actuellement intégrées) alternent toutes les **3 secondes**.
- La phrase écrite en petit reste fixe : « Près de chez vous et selon votre budget. »
- Conservation des tailles, polices, couleurs et positionnements d'origine.
- Aucune signature commerciale.

### Décision n°2 — Images et stabilité du header
- Alternance des images toutes les **5 secondes**.
- Dimensions du header constantes à largeur d'écran donnée, indépendamment des dimensions des photographies.
- Les images s'adaptent à l'espace réservé, et non l'inverse.
- Aucune déformation des images.
- Transition fluide, sans clignotement ni écran blanc.
- Aucun déplacement des textes, boutons ou autres éléments de la page.
- Application sur ordinateur et mobile.

### Décision n°3 — Bloc au-dessus du footer
Le titre alterne toutes les **3 secondes**, dans le cycle suivant :
1. Trouver plus facilement.
2. Recherchez gratuitement, sans engagement.
3. Des annonces accessibles selon votre budget.
4. Ne versez aucun paiement avant d’avoir visité le logement.
5. Consultez les informations du logement avant de vous engager.
6. Entrez directement en contact avec les bailleurs.
7. Vérifiez le logement et l’identité de votre interlocuteur.

Le texte secondaire reste fixe : « Décrivez le logement que vous recherchez et votre budget. »
Conserver les tailles, polices, couleurs et positionnements existants.

### Périmètre et état du checkpoint
- Marketplace public LOYABLE uniquement. Aucune autre modification graphique non explicitement demandée ; aucun changement métier, backend, espace authentifié, Android natif ou autre application.
- Conserver la liste ouverte pour les prochaines décisions du porteur. Exécution groupée seulement après son ordre explicite.
- Décisions validées : 3 ; décisions de cette nouvelle passe appliquées : 0 ; aucune recette ni aucun déploiement lancé pour cette passe.
- Ce checkpoint modifie uniquement ce document de continuité.

## 02/12/2026 — complément à la décision n°3 et décision n°5 (collecte toujours ouverte)
**Exécution suspendue.** Les instructions explicites suivantes sont enregistrées, non appliquées. La numérotation du porteur est conservée ; le complément à la décision n°3 n'est pas renuméroté en n°4. Aucune décision n°4 distincte n'a été communiquée.

### Complément à la décision n°3 — Second emplacement photographique
- Le bloc éditorial situé après les annonces et avant « Trouver plus facilement » (image fixe actuelle : salon-matieres.jpg) doit diffuser la série des 12 anciennes photographies précédemment utilisées au header (images/editorial/slides/).
- Même cadence que le header : 5 secondes entre les changements d'image ; même comportement de transition douce, adaptation au cadre réservé, stabilité des dimensions sur mobile et desktop, sans déformation ni écran blanc.
- Le header conserve exclusivement les 15 nouvelles photographies. Ne pas mélanger les deux séries. Les textes existants du bloc photographique restent inchangés.
- Le titre animé de la section « Trouver plus facilement » et son sous-texte fixe restent régis par la décision n°3 déjà enregistrée.

### Décision n°5 — FAQ, footer, recherche et fluidité
Instructions du porteur :
- Remplacer l'onglet de navigation « Aide » par « FAQ ». Créer et enrichir une page FAQ dédiée dans la même direction graphique que le Marketplace. Maintenir les fonctionnalités métier existantes.
- Supprimer le titre « Aide » du footer et centrer la phrase exacte « Consultez les annonces, contactez le bailleur et vérifiez le logement avant tout engagement. » Ne pas modifier les autres éléments du footer.
- Mettre des exemples indicatifs dans les champs de recherche pour guider la saisie, sans préremplir les valeurs ni modifier les critères métier.
- Les apparitions des photos et textes des décisions n°1 et n°3 doivent être douces. Seuls les titres alternés restent en mouvement très lent jusqu'à leur prochaine alternance. Sous-textes fixes conservés. Cadence des titres : 3 s ; cadence des photos : 5 s. Les mouvements ne doivent pas modifier les dimensions des blocs ni déplacer les éléments voisins.
- Rendre le scroll animé deux fois plus doux, doubler les durées d'apparition au scroll ; conserver la maîtrise du défilement manuel et les préférences de réduction des animations.

### Propositions de conception — à valider par le porteur avant exécution
- FAQ éditoriale : questions/réponses dépliables, séparateurs fins, aucune grille de cartes ; thèmes proposés : gratuité, recherche, visites, sécurité, caution, proposition de loyer, contact bailleur, signalement, rôle de mise en relation. Ne pas promettre de vérification ou service non attesté.
- Animation des champs de recherche : fondu et léger déplacement vertical progressifs, décalage de 120 ms entre champs, soulignement orange animé lors de la sélection, légère accentuation de bordure au survol, retour doux au blur ; aucun rebond, zoom ni déplacement du formulaire. Conserver tailles, polices, positions et libellés actuels.
- Exemples proposés : Mot-clé « Ex. Studio meublé » ; Ville « Ex. Douala » ; Quartier « Ex. Bonamoussadi » ; Loyer mensuel max. « Ex. 100 000 FCFA » ; Caution max. « Ex. 300 000 FCFA ». Utiliser des placeholders, pas des valeurs. Traduire dans les langues existantes ; pour les champs numériques, conserver une saisie numérique et utiliser un exemple compatible.
- Mouvement des titres : translation de quelques pixels continue et très lente jusqu'à l'alternance, sans changement de mise en page ; fondus photographiques sans mouvement imposé aux images.
- Durées de référence du motion 180/440/760 ms : cibles proposées 360/880/1520 ms ; confirmer les durées effectives dans le code lors de l'exécution, les doubler seulement pour les apparitions au scroll.

**État du checkpoint :** décisions n°1, n°2, n°3 (avec complément photographique) et instructions n°5 enregistrées ; propositions graphiques et paramètres fins non validés. Aucune modification applicative, aucune recette, aucun déploiement. Collecte des décisions non terminée. Attendre l'ordre explicite d'exécution.

## 02/12/2026 — Décision n°6 : navigation « À propos » et texte du footer
- L'onglet « À propos » de la navigation du Marketplace doit conduire directement à la phrase centrée dans le footer, et non à une autre page ou à un autre bloc. Utiliser une ancre ciblant ce texte et respecter le défilement doux prévu à la décision n°5.
- Remplacer la phrase du footer prévue à la décision n°5 par le texte exact : « Recherchez et consultez gratuitement les annonces, contactez le bailleur et vérifiez le logement avant tout engagement. »
- Cette formulation remplace la précédente (« Consultez les annonces, contactez le bailleur et vérifiez le logement avant tout engagement. »). Conserver le centrage, la suppression du titre « Aide » et les autres éléments graphiques existants.
- Statut : décision enregistrée, non appliquée. La collecte des décisions demeure ouverte ; aucune modification applicative, aucune recette, aucun déploiement avant ordre explicite du porteur.

## 02/12/2026 — Décisions n°7 et n°8 : restauration du CTA et support client FAQ

### Décision n°7 — Restauration exacte du bouton de conversation
- Supprimer le petit bouton vert « Trouve rapidement ici » actuellement placé sous la bulle de conversation jaune.
- Restaurer le bouton original « Démarrer la conversation » sous le texte fixe « Décrivez le logement que vous recherchez et votre budget. », dans la section « Trouver plus facilement » régie par la décision n°3.
- Restaurer exactement son ancien emplacement, ses dimensions, sa police, sa couleur, son style et son comportement, en prenant pour référence le code antérieur au commit f166638e2ab1c0a46d1f90b7e55be6f126ae987f. Ne pas réinventer son design.
- Le bouton ouvre l'assistant conversationnel immobilier existant. Conserver la bulle jaune et son fonctionnement ; ne supprimer ni l'assistant ni ses contrôles existants.
- Cette décision annule uniquement le déplacement et le changement de libellé du bouton décidés précédemment.

### Décision n°8 — Livechat du support client NAXA sur la page FAQ
- Créer exclusivement sur la page FAQ un widget de messagerie vert, cohérent avec la direction graphique du Marketplace, doté d'une animation élégante et douce.
- Afficher sous le widget, successivement et toutes les 5 secondes, les trois phrases : « Besoin d’assistance ? », « NAXA est ici ! », « Parler à un conseiller… ». Orthographe et typographie normalisées conformément à la reformulation présentée au porteur.
- Reprendre le principe d'animation du header : apparition douce des textes puis mouvement continu très lent jusqu'à la prochaine alternance ; préserver la stabilité de la mise en page et les préférences de réduction du mouvement. Une légère pulsation non agressive de la bulle verte est une proposition graphique, non une exigence distincte.
- Connecter le livechat au véritable support client NAXA pour permettre de parler à un conseiller humain. Identifier et vérifier le dispositif de support existant, ses accès et sa disponibilité avant intégration. Ne pas simuler une connexion, inventer un service actif ou utiliser l'assistant immobilier comme substitut.
- Distinction obligatoire : bulle jaune du Marketplace = assistant immobilier existant ; widget vert de la FAQ = assistance clientèle NAXA. Aucun changement des autres applications ni du métier immobilier. Si la connexion nécessite une configuration externe ou une intervention hors périmètre, documenter le blocage avant d'agir au-delà du mandat.

**État du checkpoint :** décisions n°1, n°2, n°3 (complément photographique inclus), n°5, n°6, n°7 et n°8 consignées ; aucune décision n°4 distincte communiquée. Les propositions graphiques non expressément approuvées restent identifiées comme telles. Aucun code applicatif modifié, aucune recette lancée, aucun déploiement initié. Collecte ouverte ; attendre l'ordre explicite d'exécution.

## 02/12/2026 — Décision n°9 : libellés de l'assistant immobilier ; projet de décision n°10

### Décision n°9 — Instructions du porteur, enregistrées, non appliquées
Dans la conversation avec l'IA du Marketplace (bulle jaune) :
- Remplacer « Autoriser l’envoi des messages complexes à Gemini. Ne saisissez aucune donnée personnelle » par « Recherche avancée ».
- Remplacer « Protégez vos données. Visitez le logement avant de payer. » par le texte demandé exact : « Les offres et les propriétaires sont vérifiés, aucun agent immobilier, visitez toujours le logement avant de payer ».
- Ne changer ni les fonctionnalités de recherche, ni le mécanisme d'activation de Gemini, ni les contrôles de sécurité, ni le design hors libellés demandés.
- Réserves à lever avant publication : confirmer que la vérification des offres ET des propriétaires et l'exclusion des agents immobiliers sont effectivement garanties par les règles et données du Marketplace ; ne pas publier une affirmation non étayée. Le raccourcissement du libellé ne doit pas rendre le consentement à l'envoi de données vers Gemini opaque : préserver une information claire et accessible avant activation (destinataire, finalité et recommandation de ne pas saisir de données personnelles). Soumettre au porteur toute modification supplémentaire de présentation nécessaire, sans l'appliquer d'office.

### Projet de décision n°10 — « Nous contacter » (non figée)
- Demande du porteur : ajouter un onglet « Nous contacter » dans la navigation, centré dans l'espace entre « À propos » et la pastille FR (groupe des langues), et créer une page dédiée.
- Propositions à arbitrer : (A) page institutionnelle en deux colonnes, informations de contact NAXA et formulaire ; (B) parcours orienté assistance, choix du motif et accès aux canaux vérifiés, lien vers FAQ et son livechat ; (C) page éditoriale avec photographie architecturale et section de contact structurée. Les trois pistes conservent l'identité bleu profond/orange doux, la typographie existante, l'absence de cartes répétitives et la fluidité demandée.
- Champs proposés pour un formulaire éventuel : nom et prénom, adresse e-mail, téléphone facultatif, objet ou motif, message ; information de confidentialité, envoi et confirmation réels seulement après vérification de la destination et du mécanisme de transmission.
- Contacts envisageables à confirmer : contact@naxa.cm (demandes générales) et support@naxa.cm (assistance). Ne pas inventer de numéro, adresse physique, horaires ou délai de réponse. Le widget vert reste exclusivement dans la FAQ selon la décision n°8, sauf nouvel arbitrage.
- La composition, les canaux, les champs et le contenu final de la page restent à valider. Ne pas figer la décision n°10 ni commencer son implémentation avant validation explicite.

**État :** décision n°9 consignée ; décision n°10 en discussion. Exécution de l'ensemble toujours suspendue. Seul ce document est modifié ; aucune recette ni aucun déploiement lancé.

## 02/12/2026 — Décision n°10 figée : page « Nous contacter » (direction A)

- Direction A institutionnelle en deux colonnes, sans photographie supplémentaire ni refonte des autres zones. Bandeau bleu profond, titre exact « Nous sommes ici ! », sous-texte exact « Publier une annonce, Signaler une annonce, Partenariats, Assistance technique, Feedback ». Conserver l'identité graphique actuelle (bleu/orange doux, typographie).
- Navigation : « Nous contacter » est géométriquement centré dans l'espace entre le bord droit de l'onglet FAQ et le bord gauche de la pastille FR ; il ne doit pas être accolé à FR. Ne déplacer aucun autre onglet, bouton, logo ou pastille. Même traitement graphique que les autres onglets, sans couleur ni style distinctif supplémentaire. Vérifier la faisabilité responsive ; signaler les contraintes sans changer les autres positions d'office.
- Colonne gauche : informations NAXA, contact général et support (contact@naxa.cm et support@naxa.cm, usage public à confirmer), accès FAQ, canal WhatsApp avec le vrai logo officiel WhatsApp Messenger (asset officiel, non générique).
- WhatsApp : bouton libellé exactement « Ecrire », lien vers le numéro communiqué par le porteur (https://wa.me/237681972237). Ne jamais afficher le numéro dans le texte, les légendes ni les attributs accessibles destinés au visiteur ; le destinataire demeure techniquement déductible du lien WhatsApp et visible dans WhatsApp. Ne pas le présenter comme un numéro secret.
- Colonne droite : formulaire direction A, nom et prénom, adresse e-mail, téléphone facultatif, motif (Publier une annonce, Signaler une annonce, Partenariats, Assistance technique, Feedback), message, bouton « Envoyer le message ». Vérifier la destination réelle, la sécurité, la confidentialité et l'envoi effectif avant de promettre un fonctionnement. Aucun succès simulé.
- Widget vert du support réservé à la FAQ (décision n°8). Aucun changement des autres éléments ou fonctionnalités en dehors des décisions expressément données.
- Décision n°10 validée ; l'ancien projet non figé ci-dessus est supersédé. Le porteur demande désormais un audit préliminaire de faisabilité en lecture seule sur l'ensemble des décisions, puis son accord explicite avant toute correction applicative, recette ou déploiement. Ce checkpoint est exclusivement documentaire.

## 02/12/2026 — Exécution séquentielle autorisée, production verrouillée
- Le porteur remplace expressément le mode bulk par un traitement décision par décision. Pas de fusion vers la branche de production ni déploiement en production avant son accord final explicite.
- Branche isolée : review/loyable-marketplace-decisions-20261202, créée depuis le checkpoint 45c295cc1a1dc56306477ce8180ad4367f047e53. Aucun changement sur work/loyable-capitalisation-20261129.
- Décision n°1 : implémentation ciblée dans marketplace.tsx, commit 95141e7d7a39cdff70087483dbefa2cb7532dcf1. Les six titres restent identiques, cadence 3000 ms ; sous-titre fixe original restauré avec ses traductions d'origine (FR/EN/AR, comportement de repli FR existant en FF). Les anciens sous-textes restent dans les données de copie pour la décision n°3. Deux substitutions exactes contrôlées ; aucun changement CSS, de photos, de boutons, de navigation ou de logique métier. Le fondu/mouvement lent et la stabilité géométrique seront traités dans leurs décisions respectives n°2 et n°5.
- État n°1 : code enregistré sur branche isolée, vérification statique réussie ; build et recette navigateur non exécutés, qualification visuelle à compléter. Les workflows inspectés sont déclenchés sur la branche historique, pas automatiquement sur cette branche de revue.
- Décisions restantes n°2, n°3, n°5, n°6, n°7, n°8, n°9, n°10 : non appliquées à ce checkpoint. Prochaine étape : n°2. Réserves support, allégations de vérification, consentement IA et transmission du formulaire non levées. Aucun déploiement de production demandé.

## 02/12/2026 — Décision n°2 : stabilité du header et diaporama à 5 secondes
- Correction applicative enregistrée sur la branche de revue au commit f067792a037d3fe0b2bf9de3d7335cedfaab90dd. Trois fichiers exclusivement : marketplace.tsx, market-hero-slideshow.tsx, direction-2026.css.
- Cadence des 15 nouvelles photos : 5000 ms, indépendamment du cycle des titres à 3000 ms. Ordre et fichiers d'origine conservés. En cas de chargement/décodage lent ou d'échec d'une image suivante, conserver la dernière image affichée plutôt que présenter un cadre vide ; la cadence nominale peut donc être retardée pour protéger le rendu.
- Cadre photo absolu, dimensionné par le header, isolé du flux et rogné ; object-fit:cover sans étirement, centrage existant conservé. Fondu existant de 1,25 s maintenu ; image précédente conservée jusqu'au décodage de la suivante. Préférences reduced-motion, pause et onglet masqué préservées.
- Réservation intrinsèque de la hauteur du titre le plus encombrant de chaque langue : six mesures invisibles superposées dans la même cellule grid, aria-hidden, avec un seul titre visible. Évite les variations de hauteur liées à la longueur des accroches tout en conservant les tailles, polices, couleurs et alignements existants. Le cadre reste responsive ; le recadrage des photos est possible selon le ratio de l'écran. Une hauteur fixe arbitraire aurait risqué de tronquer les textes sur mobile.
- Contrôles statiques sur la révision publiée : 9/9 assertions réussies (périmètre des fichiers, cadence photo, nombre de photos, décodage, cadence titre, sous-titre fixe, réservation du titre, cadre photo, reduced-motion). Pas de build ni de recette Chromium exécutés : les workflows existants inspectés ciblent la branche historique ; ne pas déclarer la validation visuelle acquise.
- État : décisions n°1 et n°2 intégrées (2/9), qualification navigateur restante ; décision suivante n°3. Aucun changement des autres décisions ni du backend, aucun déploiement production ni fusion vers la branche historique. Accord final du porteur obligatoire avant production.

## 02/12/2026 — Décision n°3 intégrée ; qualification responsive finale obligatoire
- Instruction complémentaire du porteur : l'ensemble du Marketplace et ses nouvelles pages doivent être responsive. Traiter la qualification et les corrections responsive globales à la fin des décisions, avant de solliciter son accord de mise en production. Maintenir un code adaptatif dès chaque décision. Contrôler ordinateur, tablette, mobile, portrait/paysage, FR/EN/FF/AR et RTL, modes clair/sombre, absence de débordement horizontal, stabilité des blocs, lisibilité, navigation et cibles tactiles. Vérifier le centrage demandé de « Nous contacter » sans déplacer les autres contrôles ; remonter toute contradiction matérielle plutôt que changer les règles sans accord.
- Décision n°3 : commit 9de567917fb17918db23607a13f6756edccc58e2. Le second emplacement photographique utilise exclusivement les 12 fichiers historiques photo-01.jpg à photo-12.jpg, vérifiés présents dans public/images/editorial/slides. Le cadre conserve son ratio 486:391, sans étirement, avec recadrage possible. Réutilisation du même mécanisme de fondu 1,25 s, cycle nominal 5000 ms, décodage avant remplacement, préchargement, pause et reduced-motion que le header. Le header conserve exclusivement ses 15 nouvelles photos.
- Section « Trouver plus facilement » : sept titres (titre initial puis les six sous-textes historiques du header dans leur ordre), alternance 3000 ms ; sous-texte « Décrivez le logement que vous recherchez et votre budget. » maintenu fixe. Réservation de l'espace du titre le plus long par langue ; aucune modification de typographie, ni des textes et bouton du bloc photographique. Les animations douces des titres et leur mouvement lent sont à intégrer au titre de la décision n°5.
- Contrôles statiques sur le commit relu : 12/12 réussis (périmètre, série header, série ancienne et fichiers présents, cadence des photos, décodage, titres/cadence, sous-texte fixe, texte éditorial inchangé, cadre, réservation de l'espace, pause, conservation des décisions header). Aucun build ni test navigateur exécuté ; ne pas confondre intégration et validation réelle.
- État : 3/9 décisions intégrées ; prochaine n°5 (aucune décision n°4 distincte). Qualification responsive globale finale et recettes réelles à réaliser avant accord de production. Seuls trois fichiers applicatifs LOYABLE concernés. Aucun déploiement production, aucune fusion vers la branche historique, aucune modification des autres applications.

## 02/12/2026 — Décision n°5 intégrée : FAQ publique, footer, champs et mouvement
- Commit applicatif dc55be797634701de192b748aed3a7053b811733. Cinq fichiers exclusivement dans apps/web/loyable/src : marketplace.tsx, main.tsx, direction-2026.css, market-public-faq.tsx, market-scroll.ts. Les décisions restent exécutées séquentiellement sur la branche isolée.
- Remplacement du lien Aide par FAQ au même emplacement. Route dédiée /marketplace/faq, en conservant le header, les langues, le thème et le footer du Marketplace ; pas de chargement des annonces ni d'assistant immobilier sur la FAQ. Ne pas confondre cette FAQ avec la FAQ de l'espace de gestion existante, inchangée.
- FAQ : neuf questions/réponses en FR/EN/FF/AR, recherche textuelle, accordéons natifs, séparateurs fins, sans cartes. Thèmes : gratuité de la recherche, budget, contact bailleur, visites, caution et frais, proposition, signalement, protection des données, rôle de mise en relation. Pas de promesse de vérification systématique non attestée. Traductions FF à relire par locuteur natif. Livechat réservé à la décision n°8 ; aucune connexion support créée ici.
- Footer : retrait du titre Aide et centrage de la phrase existante ; le changement de formulation et de cible de l'ancre À propos restent exclusivement à la décision n°6.
- Champs : placeholders localisés sur mot-clé, ville et quartier, exemples numériques 100000 et 300000 pour les loyers/cautions (sans unité dans le placeholder pour compatibilité des champs number), 10 pour le rayon lorsqu'il est visible. Aucune valeur saisie automatiquement ni changement des filtres. Animation des champs au scroll par léger fondu et translation, délais de 120 ms, accent orange discret au focus ; mise en page existante préservée. Ces détails reprennent la proposition antérieure ; ils restent ajustables lors de la recette visuelle.
- Mouvement : seules les accroches alternées bénéficient d'une apparition douce puis d'une dérive verticale très lente de quelques pixels sur 3000 ms ; espace de mesure réservé et sous-textes fixes conservés. Fondus photo et cadences des deux séries préservés. Apparitions au scroll : 440 → 880 ms et 760 → 1520 ms exclusivement dans le Marketplace ; transitions des champs à 360 ms. Défilement programmatique des ancres locales et détails : 700 ms, sur une référence nominale choisie de 350 ms, car le navigateur ne fournit pas la durée du smooth-scroll natif ; ne pas prétendre avoir mesuré un rapport de 2 avec l'ancienne version. Interruption par interaction manuelle, pause et préférence reduced-motion prises en compte. Aucun ralentissement forcé de la molette ou du geste tactile.
- 14/14 assertions statiques sur la révision relue réussies. Build, rendu réel, liens directs en environnement de revue, cadence mesurée, interaction clavier/tactile et qualification responsive globale restent à vérifier. Les choix fins de rédaction et de motion sont des propositions intégrées, à présenter au porteur si une correction est nécessaire. Aucune recette CI exécutée ni déploiement de production.
- État : 4/9 décisions intégrées, prochaine n°6. Réserves support, consentement IA, vérification des annonces/propriétaires et transmission du formulaire non levées. Production verrouillée jusqu'à l'accord explicite final du porteur.

## 02/12/2026 — FAQ portée à 20 questions ; bulk explicitement autorisé n°6, n°7, n°8
- Le porteur autorise exceptionnellement le traitement groupé des décisions n°6, n°7, n°8 après enrichissement de la FAQ à 20 questions. Ne pas étendre ce bulk aux décisions n°9 et n°10. Révision applicative cee2c0d8e8bb22b1765b57d5adbb849de043af66, quatre fichiers exclusivement dans apps/web/loyable/src : marketplace.tsx, market-public-faq.tsx, direction-2026.css, market-faq-support.tsx.
- FAQ : 20 questions/réponses dans chacune des quatre langues FR/EN/FF/AR (80 paires localisées). Les neuf questions initiales sont conservées. Onze thèmes ajoutés : catégories, proximité/GPS facultatif, partage, absence de résultats, disponibilité, assistant immobilier, commerces/terrains, préparation de la visite, précautions avant signature, publication et difficultés techniques. Recherche et accordéons conservés ; relecture linguistique FF à prévoir. Aucune promesse de vérification généralisée des annonces.
- Décision n°6 intégrée : « À propos » pointe vers #market-footer-guidance, directement sur le texte exact « Recherchez et consultez gratuitement les annonces, contactez le bailleur et vérifiez le logement avant tout engagement. ». Centrage existant préservé, défilement local de la décision n°5, autres éléments du footer inchangés.
- Décision n°7 intégrée : restauration textuellement identique du bouton JSX historique de la révision 01493203ae8abf29708ddce382f8c7e298167590, sous le sous-texte fixe de « Trouver plus facilement ». Le bouton vert flottant « Trouve rapidement ici » a été supprimé ; la bulle jaune et son fonctionnement existants restent présents. Validation de la fidélité visuelle à effectuer en navigateur.
- Décision n°8 PARTIELLEMENT intégrée : widget vert de messagerie, exclusivement dans la FAQ, trois phrases convenues alternées toutes les 5000 ms, animation douce et dérive lente, pulsation légère, espace des textes réservé, réduction/arrêt des animations. Panneau de messagerie utilisant les actions réelles n6_support_list/create/messages/reply via property_workspace, avec identifiant idempotent, filtre des notes internes, interrogation à 6 s lorsqu'ouvert, statut d'accusé de réception central fondé sur central_ref. Ne jamais annoncer « reçu par NAXA » sans preuve du champ. Aucune demande réelle envoyée pendant cette intervention.
- RÉSERVE BLOQUANTE n°8 : l'API property_workspace exige le cookie de session LOYABLE et le schéma central exige un profil NAXA actif associé à un compte LOYABLE et à son organisation. Le récepteur central retrouvé dans docs/loyable/qualification/n6/naxa-central-receiver.sql n'autorise pas un visiteur anonyme. Les routes NAXA inspectées ne fournissent pas d'API publique de chat anonyme attestée. En l'état, widget accessible à tous mais échanges conditionnés à l'authentification ; demande de connexion en cas de 401/403. Aucun contournement ACL, aucune création de comptes partagés, aucune mutation de NAXA, aucune configuration de secrets. Raccordement opérationnel central et traitement des visiteurs non authentifiés non démontrés ; réserver une passerelle visiteur sécurisée, autorisée et effectivement raccordée, avant de clôturer n°8. Ne pas comptabiliser le livechat comme opérationnel ni la décision n°8 comme entièrement livrée.
- Contrôles statiques : 18/18 réussis sur la révision relue, dont décompte JSON exact des 20 questions par langue, périmètre des quatre fichiers, texte/ancre exacts, restauration originale du bouton, suppression du bouton flottant, séparation FAQ/assistant, cadence du widget, branchement actions support, absence d'accusé simulé, gestion refus d'accès, notes internes et identifiants d'envoi. Ni compilation ni test navigateur ni test d'échange réel central effectués. Qualification responsive et tests de fonctionnement à prévoir.
- État : six décisions intégrées (1,2,3,5,6,7), une partielle (8), deux non entamées (9,10). Prochaine décision n°9 ; la réserve n°8 doit être levée avant validation finale. Production toujours verrouillée jusqu'à l'accord explicite final du porteur. Aucun déploiement et aucune modification hors LOYABLE.
