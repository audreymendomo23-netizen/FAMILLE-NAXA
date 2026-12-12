# LOYABLE Android V2 — registre de couverture par écran

Ce registre ne confond pas une page native existante, une page visuellement reprise et une page qualifiée sur appareil. La référence est la maquette LOYABLE V2 approuvée comme direction (8/10), pas une validation d'APK. Android uniquement ; aucune modification Web/PWA/backend.

**États :** À reprendre · Codé/non qualifié · Qualifié émulateur · Qualifié appareil. Une ligne regroupée n'est verte que si chaque parcours et son rôle ont leur propre preuve. Enregistrer SHA, séquence, taille de viewport et mode réduit ; conserver tests des droits et confirmations.

| Espace / profils existants | Écrans et états à qualifier individuellement | État de ce lot |
|---|---|---|
| Avant connexion · tous profils | Splash, connexion et langue, récupération, première connexion, validation légale, onboarding/découverte, création PIN, verrouillage, biométrie et accès expiré, accès par lien | À reprendre / ne pas régresser |
| Accueil · bailleur | Synthèse encaissements, raccourcis quittance/bien/dépense, assistant, absence de données et reprises | V2 codée, recette dédiée |
| Accueil · locataire | Loyer contractuel et baux multiples/absents, déclaration, dernière quittance, logement, signalement et assistance | V2 codée, recette dédiée |
| Patrimoine · bailleur | Liste des biens, filtres et sélection, immeubles, détail/édition de logement et photo, locataires/contacts/comptes, baux et historique, annonces | Écrans séparés à reprendre |
| Logement · locataire | Dossiers et bail, logements multiples, dossiers désactivés, accès bailleurs, brouillons et annonces autorisées | À reprendre |
| Finances · bailleur et fonctions déléguées | Locataires/baux, échéances, encaissements et confirmation, loyers impayés, dépenses, charges, avances, cautions, déclarations, relances, bilans/calendrier, situation hors connexion | Sélecteur codé ; formulaires, données, états et motion individuels à reprendre |
| Loyers · locataire | Quittances et filtrage/pagination, détail, PDF, PNG, partage, déclaration, confirmation/restauration de l'état | Carte/détail et sélecteur codés ; formulaires et états à reprendre |
| Services B5 · profils autorisés | Marketplace publique/privée et détail, annonces propres, publications assistées, prestataires et géolocalisation, maintenance, missions, messagerie, caméras, règlements externes | Sélecteur et présentation codés ; chaque corps d'écran reste à reprendre et qualifier |
| Compte · bailleur/locataire | Profil/photo, réglages, sécurité PIN, biométrie, thèmes et traduction, déconnexion, affichage des droits | À reprendre |
| Destinations du tiroir | Notifications, archives, assistance, FAQ, sauvegarde/Drive, vidéosurveillance, abonnement/renouvellement, collaborateurs | Navigation V2 codée ; contenu à reprendre séparément |
| Responsable · manager | Supervision, sites et permissions, finance déléguée, documents, services et actions autorisées | À reprendre par profil |
| Associé · associate | Participation au patrimoine, reporting, périodes, droits et actions autorisées | À reprendre par profil |
| Concierge · concierge | Tâches, constats, interventions, assistance et suivi autorisé | À reprendre par profil |
| Publication · publisher | Annonces, brouillons, preuves et actions de publication sous autorisation | À reprendre par profil |
| Support · support | Dossiers de récupération, assistance, publications assistées, configuration et statuts autorisés | À reprendre par profil |

## Critères de recette par écran

1. Action principale visible et libellé spécifique au métier ; navigation secondaire dans le tiroir et actions locales dans les trois points quand elles existent. Ne pas mélanger navigation et paiement/publication.
2. Contrôler petit écran, paysage/tablette si applicable, police agrandie, clair/sombre, langues autorisées et TalkBack. Les actions restent atteignables sans être recouvertes.
3. Tester l'état vide, le chargement lisible, les refus d'accès, l'erreur et la reprise. Pas de donnée inventée ou de perte de filtres, saisies et position au retour.
4. Appliquer mouvement et haptique uniquement quand ils donnent un retour utile ; qualifier geste interrompu/annulé, retour prédictif, mode animations réduites et défilement sur téléphone, pas uniquement en capture.
5. Vérifier droits par rôle, mutations sensibles et résultats métier. Ne pas lancer de paiement, envoi, publication ni mutation hors recette autorisée.


### Contrôle du premier candidat V2
- Tentative 2 du run 48918254037 : compilation et unitaires réussis ; 8/10 parcours instrumentés passent. Les deux accueils s’arrêtent sur la taille mesurée des commandes d'en-tête (48 dp exigés). Les captures d’accueil n’ont pas été produites ; ne pas considérer le design V2 comme accepté visuellement.
- Correction : dimension explicite 48 dp pour les trois commandes tactiles, assertion inchangée avec diagnostic par bouton. Recette groupée avec Services, Finances, Patrimoine et modules transverses à exécuter ensuite.

### Corps d’écran : déclaration de loyer
- Refonte du formulaire locataire et des cartes de suivi : clavier numérique, libellés des canaux, état vide, montant et statut séparés de la référence. Bailleur : motif et confirmation de l’encaissement toujours requis. Pièces jointes et mutations inchangées. Preuves émulateur et appareil à obtenir.

### Recette du candidat 07946d90
- Run 48921919308 : compilation et unitaires verts, 9/10 parcours émulateur, aucun ignoré. Les deux accueils passent le contrôle de la taille tactile. Le seul écart est l’assertion sur l’onglet Quittances au retour dans Loyers, après ouverture explicite des Déclarations depuis l’accueil.
- Sélection locale explicite et limitée à la session autorisée. Le test distingue arrivée initiale sur Quittances, ouverture depuis le raccourci et conservation du sous-onglet au retour, puis exige de pouvoir basculer vers Quittances. Recette de cette correction à exécuter.

### Recette du candidat 2440ed62 et chargement locataire
- Run 48923295710 : 10/10 parcours instrumentés, aucun ignoré. La tâche CI de compilation/unitaires séparée a échoué ; cause non encore confirmée. La capture Déclarations affiche l'ancien bouton d'actualisation initial, pas le formulaire chargé.
- Nouveau chargement à l'ouverture visible de Déclarations via la lecture existante ; aucune modification de données. Progression et reprise manuelle ; preuve attendue par formulaire visible sans actualisation et bouton d'envoi initialement désactivé. Recette du nouveau candidat à exécuter.
- Contrats privés : cartes par document, libellés PDF/PNG/JPEG, date et état vide. Dépôt, téléchargement et révocation restent soumis aux règles existantes. Recette du nouveau candidat à exécuter.

### Demandes de bail
- Locataire : formulation par type, bail éligible, date et motif. Bailleur : cartes distinctes, statut lisible, actions séparées et motif toujours obligatoire. Preuve attendue : les deux actions sont inactives sans motif ; une décision acceptée apparaît pour le locataire sans renouveler réellement le bail. Vérification émulateur spécifique à exécuter.

### Calendrier de bail
- Filtres date et période réunis ; choix mois/jour sur deux colonnes ou empilés suivant la place et la taille des caractères. Chaque événement sépare type, date et détail. La recette conserve le contrôle qu'un préavis enregistré apparaît avec la bonne date puis que clôture et renouvellement suivent la procédure existante. Pas de changement de calcul, dates ou droits. À qualifier sur le nouveau candidat.

### Reprise visuelle après rejet de la capture
- Sans échéance, carte d’état seule, pas de formulaire ni bouton d’envoi. Avec échéance, carte claire, montant, choix du moyen dans un seul contrôle, action de déclaration distincte ; historique et justificatifs conservés. Le test de l’état vide exige l’absence de champs. Il reste à qualifier en images le cas avec une échéance autorisée, plus grands caractères et défilement sur appareil.

- Vérification du placement initial : carte d’état visible sans défilement et bord bas proche du milieu de la hauteur disponible, sur le téléphone de recette à taille de texte normale. La grande police reste traitée séparément.

- Logo réduit dans le bandeau connecté et le tiroir, même fichier officiel. Connexion inchangée ; commandes à 48 dp conservées. Taille et alignement à contrôler sur les captures suivantes.

- Preuve avec échéance préparée dans la recette existante : locataire synthétique avec un solde autorisé, choix MTN MoMo, référence, contrôle du CTA, capture et enregistrement en attente côté serveur de test. Pas de règlement réel ; capture de composant native à distinguer du plein écran connecté.

- Recette 48928176845 (relance) : 8/10. Les deux accueils échouent avant les captures sur le repère existant de 36 dp de hauteur. Le mot-symbole garde sa largeur réduite, mais son cadre reprend les 36 dp exigés, sans desserrer le test ni les cibles tactiles de 48 dp. Nouvelle recette nécessaire.

### Signalement locataire
- Premier niveau : logement autorisé, titre, description et envoi. Nature/urgence/constat/disponibilités et recherche de similaires dans les détails facultatifs, sans changer leurs valeurs ni règles. L’historique se distingue de l’envoi. La recette visuelle et le test de non-régression du parcours restent à exécuter.

### Recette du 12 décembre : parcours locataire
- Run 48939809704, commit `ca2c778c` : compilation et tests unitaires verts ; dix scénarios sur émulateur, aucun ignoré. Capture du panneau Déclarations sans échéance à 320 px de large : bloc principal dans la moitié haute, aucun champ ni bouton d’envoi. La déclaration d’une échéance fictive avec MTN MoMo est enregistrée en attente, sans paiement.
- Captures produites pour Mon logement en état vide et pour le détail d’une quittance du compte de test. Les deux actions PDF sont accessibles au premier écran ; les options PNG, l’ouverture et le retour à la carte sont vérifiés. Le test ne confirme pas un export via l’interface système, l’ensemble des états de logement, ni l’usage sur appareil physique. Ce candidat d’émulateur ne vaut pas signature ou validation commerciale.

### Patrimoine et finances du bailleur
- Candidat `1285b39e`, run 48952512653 : compilation et tests unitaires réussis ; 10 scénarios instrumentés exécutés, aucun ignoré. Le raccourci de l’accueil connecté ouvre l’ajout ; le choix du site, le brouillon et le retour à la même position sont vérifiés. La recette bailleur contrôle l’inventaire vide, la création d’un bien, son renommage, les baux, les échéances et l’encaissement fictif avec quittance. Aucun règlement réel ni validation sur téléphone physique.
- Lot suivant codé, à qualifier : immeubles regroupés, adresse et quartier en premier, informations complémentaires, historique et photos privées ouverts à la demande. Les recettes doivent vérifier les données affichées, les éléments repliés et la fermeture de la photo. La visibilité d’une section ne suffit pas à qualifier toutes ses actions.

### Détail du patrimoine, puis Compte et Collaborateurs
- `1aaa123a`, run 48954073581 : compilation et unitaires réussis, 10/10 scénarios exécutés sur émulateur, aucun ignoré. La recette ouvre le détail réel de la fiche, distingue l’adresse enregistrée, les champs repliés, l’historique et une photo privée de test, puis ferme la photo. L’accès de l’autre rôle à cette photo reste refusé dans la recette serveur locale. L’ouverture de l’éditeur ne suffit pas à valider toutes ses mutations ni les gestes sur appareil.
- Lot Compte et Collaborateurs à qualifier : bloc photo compact, accès caméra/actualisation/suppression regroupé sous les options ; préférence de langue maintenue sans explication technique. La création de collaborateur et la récupération ouvrent des sections distinctes ; autorisations et protection des identifiants temporaires maintenues. Aucun changement du Web, du backend, de la signature ou de la distribution.

### Critère de contre-audit : un écran Android conçu pour le téléphone
- Mode clair : fond de page blanc pur, indépendant du fond d’écran du téléphone. Sont colorés les actions et repères utiles, pas le fond général : ambre pour l’action prioritaire ou la tâche, bleu pour orientation et accès, jade pour les éléments liés au bail ou au suivi, corail pour alertes. Le mode nuit demeure séparé.
- À 320–360 dp, l’action principale doit être visible au premier écran et les informations qui la justifient doivent tenir près d’elle. Densité utile : chiffres issus des données autorisées, statut court et raccourcis ; pas de tuiles de remplissage, d’illustration dans les finances ni de double titre. Zones tactiles d’au moins 48 dp et police agrandie préservées.
- Candidat préparé : thème clair blanc, marges et espacements du shell et des panneaux réduits, raccourcis colorés, nombre réel de logements côté bailleur et indication de bail actif côté locataire. Le contraste des paires principales est vérifié sur les valeurs du thème ; rendu, agrandissement et couverture des pages à vérifier sur émulateur, puis sur appareil.

### Contrôle de densité du vrai écran Android

- a4afedc : compilation et recette photo/menu réussies, mais formulaire bailleur hors de la moitié haute ; 9 recettes sur 10.
- Mini-formulaire : titre court, site et nom côte à côte à largeur et police normales, validation et fermeture 48 dp sur la même rangée. Pas d’espace vertical vide au-dessus du titre de la route Logements. En police agrandie, les champs restent empilés.
- La recette conserve les seuils du viewport et de la moitié physique, avec capture issue de l’émulateur même si le seuil échoue. Le brouillon et le scroll restent testés.
- Locataire : « Mes loyers » devient l’action principale au-dessus de la barre, ouverte sur les quittances ; « Déclarer un paiement » est une action séparée. Les deux destinations sont vérifiées par la recette native.
- La validation du nouveau lot, la recette téléphone physique et la signature ne sont pas acquises.

### Preuve native et parcours locataire actif

- a6f8e81 / run 48964498568 : compilation et 10 scénarios isolés validés. Formulaire **Nouveau logement** au-dessus de la moitié du petit écran 320 × 640 ; brouillon, retour et cibles conservés. Accueil locataire : **Mes loyers** visible avant le scroll, quittances et déclarations distinctes.
- Prochain contrôle : dans l’accueil, la date et le solde proviennent de l’échéance future non soldée du seul bail actif identifiable. Sans échéance confirmée, afficher uniquement le loyer du bail ; sans bail, ne pas afficher de somme. Le scénario existant avec session locataire et véritables pièces synthétiques vérifie le solde partiel et la date au format local ; la fixture sans bail reste séparée. À qualifier sur le nouveau build.
- Vérification téléphone physique avant présentation Go Live : installer uniquement un candidat de test autorisé, relever le build et la taille d’écran ; vérifier formulaire sans scroll à police normale puis lecture et clavier à police agrandie ; tester ouverture/repli du tiroir, retour prédictif et restauration du scroll ; vérifier que les icônes réelles restent lisibles au-dessus d’une fiche publique avec une photo valide. Ne pas contourner la protection de capture des fenêtres sensibles. Sur bailleur et locataire, parcourir les actions critiques et les états chargement, vide et hors connexion. Poursuivre la couverture des rôles secondaires ; la réussite de dix scénarios ne vaut pas couverture de tous les écrans.

- aa5f7ed / run 48965753472 : dix scénarios exécutés et réussis. Le locataire de test voit 45 000 FCFA et la date du 31 janvier 2027 ; la fixture sans bail voit le message de repli sans montant.
- Responsable et associé : espace métier visible en premier, Quittances réservé au responsable et Services séparé. Les composants et leurs contrôles d’accès existants sont conservés ; l’UI n’affiche qu’un espace à la fois. Le scénario authentifié contrôle la navigation et la séparation lecture/écriture. Nouveau lot à qualifier, pas de validation téléphone physique.

### Parcours d’exploration native : qualification en cours

- 4246a56 / 48967393518 : compilation et scénarios responsable/associé verts. L’ensemble des parcours commerciaux, les rôles secondaires et le test smartphone physique ne sont pas clôturés.
- L’accueil ouvre « Explorer les biens » des deux côtés. L’écran montre d’abord la recherche courte et les annonces en cartes réellement cliquables avec photo publique autorisée. Les filtres restent à la demande et la même photo est transmise à la fiche. Retour vers la liste et le point d’origine ; aucune exposition des photos privées.
- Patrimoine bailleur : cartes cliquables vers une fiche à part, photo privée obtenue par la lecture propriétaire déjà autorisée (fenêtre protégée), retour et lien vers les baux du logement. Les baux enregistrés précèdent l’action Nouveau bail. Trois onglets de haut niveau sur une rangée et actualisation accessible. La création d’un logement garde son contrôle de compacité. Scénarios sur profils de test, sans publication et sans promesse de Go Live.


### Bulk Marketplace public — candidat de clôture
- Lecture publique canonique pour la recherche, même dans Explorer connecté. Photos autorisées chargées pour toutes les cartes de la page (et non seulement les trois premières), sans substitution fictive ; état de chargement et absence de photo distincts. Les cartes et la liste restent en place si la fiche ne peut être ouverte.
- Fiche native : appel via composeur, WhatsApp de contact, demande de visite explicite vers WhatsApp avec annonce et lieu. La demande n’est pas un rendez-vous confirmé ; aucun envoi automatique ni nouveau contrat serveur. Les coordonnées non publiées ne sont pas inventées.
- Nouvelle recette instrumentée sans compte : recherche vide/positive, filtres ville et loyer, vraie image reçue du service isolé au-delà des trois premières annonces, refus de photo non publiée, fiche, destinations des trois intents interceptés sans envoi, retour bouton et système avec position conservée. Trois annonces supplémentaires exclusivement dans la fixture jetable. Campagne attendue : onze scénarios, aucun ignoré.
- État : codé, non qualifié sur ce SHA. Vérifier CI, photos de véritables annonces hébergées et retour depuis l’application WhatsApp réelle sur téléphone avant vert commercial. Web/PWA/backend inchangés.


### Contre-audit Marketplace — 12 décembre 2026
- `6f2916dd` / [48970231850](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48970231850) : compilation et unitaires réussis ; 8/11 scénarios instrumentés réussis, 3 échecs, aucun scénario manquant. `publicMarketplaceSearchPhotoContactAndReturn` réussi : recherche, filtres, photo publique au-delà du troisième résultat, refus photo non publiée, intents appel/WhatsApp/visite interceptés sans envoi, retour exact.
- Échec `b5OwnerPagesRealJourneys` à la ligne 92 : assertion visibilité/texte du prix, après les assertions photo bord à bord et cible retour de 48 dp ; le journal expurgé ne distingue pas visibilité et texte. Hypothèse de densité corrigée par hauteur photo adaptative sur petit écran et priorité du prix avant la localisation. Assertions conservées sans défilement correctif.
- Échecs `livingOwnerDashboardCapture` et `livingTenantDashboardCapture` à l'attente de la photo (ligne 652, `readyTag` ligne 49). Déjà présents sur `ac97d817` / run 48969975934. Hypothèse de fusion de sémantique de l'image dans la carte cliquable : inspection de l'arbre non fusionné comme dans le scénario public réussi, avec assertion de visibilité de la photo ET de la carte sans défilement. Aucun affaiblissement de la preuve ni délai ajouté.
- `3972a86` / [48971392842](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48971392842) : compilation réussie, émulateur en cours au relevé ; le diff de ce commit concerne les quittances, pas les trois écarts Marketplace. Ne pas lui attribuer de correction non réalisée.
- Nouveau correctif à qualifier intégralement. Réserve hébergée et téléphone physique maintenue. [Annexe confidentialité Marketplace](../legal/CONFIDENTIALITE_MARKETPLACE_ANDROID_2026-12-12.md) non publiée. Aucun changement Web/PWA/backend, aucune donnée réelle transmise.


### Consolidation ciblée — 12 décembre 2026
- Campagnes 48973139246 (`f263a34`) et 48974617389 (`31ab0e3`) : 9/11 scénarios réussis, 2 échecs, aucun manquant. Quittance/gestion et accueil locataire désormais verts sur ces candidats ; ne pas reconstruire ces parcours. Prix (ligne 92) et navigation bailleur (ligne 720) seuls restent rouges.
- Prix : identité de la fiche contrôlée à la réception serveur, ouverture ciblée par identifiant, montant entier canonique sans inventer une valeur absente ; test indépendant de l'identité, présence, texte et visibilité sans défilement correctif. Diagnostics fixes expurgés. Cause exacte de l'ancien échec à confirmer.
- Navigation : remise en haut du tiroir lors de sa réouverture ; contrôle de visibilité et activation avant clic. Diagnostics de destination, racines et sélection introduits dans e2c481e conservés. Hypothèse de position héritée à confirmer ; aucune modification des permissions ou du reducer.
- Qualification consolidée. Statut JAUNE jusqu'à 11/11, validation hébergée et physique. Aucun changement backend/Web/PWA.


### Correctif après diagnostics contradictoires — 12 décembre 2026
- 48976002386 (`e2c481e`) : 9/11. Preuve expurgée `role=owner target=4 selected=3 roots=3 heading=1` : compte demandé, Services toujours actif. Le test ne démontre pas un défaut du reducer ; le tiroir et la livraison du toucher sont désormais ciblés.
- 48976128430 (`78c16ad`) : build vert, qualification interrompue (6 réussis, 2 échecs, 3 non exécutés). `MARKET_PRICE identity=false` après les assertions photo et retour ; absence du noeud titre attendu dans la recette, pas preuve d'une mauvaise annonce ni d'un montant erroné. Le scénario public échoue également sans frame exploitable. Ne pas revendiquer 9/11 sur ce run.
- Correctifs : titre et prix canoniques dans une bande lisible intégrée à la photo immersive, avec repli sans photo ; compte et avatar fixes en tête du tiroir, attente explicite de son état ouvert stabilisé avant toucher. Permissions inchangées. Les onze recettes sont exécutées individuellement sur les mêmes APK, sans relance automatique ni omission, pour éviter qu'une interruption instrumentée empêche les suivantes. Gate strict individuel et global, logs expurgés. Qualification sur nouveau SHA requise ; causes internes non certifiées avant preuve.


### Qualification et fermeture du dernier écart — 12 décembre 2026
- Run [48977779711](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48977779711), `99bf7e4` : compilation verte, 10/11 instrumentés réussis, tous exécutés, aucun ignoré ; accueil bailleur, accueil locataire, quittances, Marketplace public, hors-ligne et autres recettes verts. Seul `b5OwnerPagesRealJourneys` échoue ligne 93 (`MARKET_PRICE identity=false`) ; cause exacte de l'absence du noeud non démontrée. Ne pas attribuer cet échec au serveur, au montant ou à la photo sans preuve.
- Suppression de la divergence de présentation du Marketplace B5 connecté : réutilisation du composant de cartes featured déjà qualifié en public et en accueil, hors animation de révélation propre aux formulaires métier. Les autres pages B5 ne changent pas. La qualification B5 vérifie la réponse autoritative par identifiant et loyer, clique la carte exacte, vérifie titre exact dans la fenêtre de détail, présence/valeur/visibilité du prix, bord à bord, actions, et retour à la carte. Maintien des 11 recettes et de l'isolation des scénarios. Pas d'assouplissement ni de nouvelle dépendance. Nouveau candidat à qualifier ; réserve commerciale maintenue.


## Qualification automatisée intégrale — 12 décembre 2026
- Candidat `51ea588113dc2df3e41f0349f4881411ea6ecbe7`, [run 48979511878](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48979511878) : jobs `android` et `native-real-auth` réussis ; 11/11 scénarios, aucun échec, aucun ignoré. Journal `MARKET_PRICE identity=true expectedAmount=true visible=true` et `LOYABLE_NATIVE_REAL_JOURNEYS_PASS: all eleven scenarios ran, none skipped`.
- APK debug isolé : [artefact 16619406137](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48979511878/artifacts/16619406137). Preuves visuelles : artefact 16618394251. Les preuves s'appliquent au SHA testé et à la fixture isolée, pas à une signature commerciale ni à la production hébergée. Les vérifications physiques, photos réelles hébergées et retour depuis WhatsApp réel restent à qualifier. Aucune modification fonctionnelle ni relance redondante après succès.
