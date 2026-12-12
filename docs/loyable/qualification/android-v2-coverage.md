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


### 12 décembre 2026 — Gestion et Services (branche isolée)
Base verte 4246a56c143b62872fc3ef7c080eaf44345a54fc, run 48967393518. La révision parallèle a2e6bbe a échoué (run 48968833771) ; ne pas écraser le chantier exploration/Marketplace. Android natif uniquement. Objectif : clôture intégrale avec preuves par rôle et SHA exact, sans livraison partielle.

| Parcours | Preuve déjà disponible / écart | Porte de clôture |
|---|---|---|
| Recherche et annonces privées | B5Pages et MarketOwnerPanel existants ; recette B5 isolée | Recherche/filtres, création/modification, publication/retrait, retour, restrictions par rôle ; preuve hébergée et visuelle |
| Encaissement | propertyRealOwnerJourney : confirmation, encaissement fictif, quittance, déclaration et solde | Contrôler doublon/reprise/partiel et vrai export, sans transfert réel |
| Abonnement et confirmation | BillingPanel et billingRealOwnerInteractions : déclaration fictive non confirmée ; chargement automatique ajouté | Offre/durée/canal, montant, attente, rapprochement autoritatif My NAXA, activation/rejet/expiration ; aucune activation sur déclaration seule |
| QR téléchargeable | Sticker bailleur déjà exportable ; QR universel locataire PNG/PDF ajouté, revalidation bailleur avant partage et export, recette étendue | Décoder le QR exporté, fichiers réels via sélecteur Android, désactivation/expiration, anciens liens refusés, nom et logo |
| Signalement et assistance | Composants natifs et accès existants, preuve de navigation et dépôt à distinguer | Envoi, suivi, réponse et clôture, pièces autorisées, hors ligne/reprise et séparation des rôles |

Statut : code correctif candidat, CI à exécuter ; aucun passage au vert commercial anticipé. Aucune mutation de production, aucun paiement réel, aucun déploiement ni signature. Recettes appareil physique et environnement hébergé restent indispensables.


### 12 décembre — résultat et lancement du bulk résiduel Gestion et Services
- Run 48970202800 sur 4e16b666 : 2/2 jobs, dix scénarios natifs exécutés sans omission, 34 fichiers de preuve récupérés. Compilation et recette isolée réussies ; export via sélecteur système et preuve hébergée restent ouverts.
- Campagne résiduelle : [registre du bulk](gestion-services-bulk.md). Qualification SQL/transport parallèle et extension de la recette native QR ; aucun changement du produit Web/PWA, aucune mise en production. Clôture commerciale non acquise.


### 12 décembre — bulk correctif contradictoire Gestion et Services
- 357346d5 : campagne métier 48972001422, 22/22 succès ; campagne Android 48972001303, compilation verte, 9/10 scénarios ; échec propertyRealOwnerJourney ligne 216 (assertion immédiate). Quatre captures manquantes en cascade. Les exports QR ont réussi. La comparaison des SHA confirme que le produit n'avait pas été modifié lors de ce dernier échec.
- C01–C04 : confirmation de l'écriture distincte de la lecture, journal de mutation partagé par workspace/session, UUID identique en cas de résultat incertain, reprise explicite, aucune réémission après acquittement, contrôle de la projection par UUID. Test du logement/bail/échéance par identité et état sauvegardé plutôt que texte du formulaire ou premier résultat.
- C05–C07 : fixture indépendante de reprise, latence injectée, réponse 503 après écriture commise, rejeu de même UUID, deux échecs de lecture, reprise sans nouvelle mutation, contrôle strict d'un seul logement ; onze scénarios obligatoires et statuts individuels expurgés. Le parcours locatif complet est conservé et les quatre captures restent obligatoires. Pas de relance des 22 jobs métier inchangés.
- Limites : journal en mémoire de la session, pas de garantie de reprise après destruction du processus ; aucune transaction réelle, aucun déploiement, aucune qualification commerciale ou téléphone physique anticipée. Attendre les preuves du nouveau SHA pour clôturer.

- Run 48976141429 sur 340e9413 : compilation instrumentation échouée sur trois références obsolètes à PropertyWorkspaceDraft.retry dans photoDetailNativeWindow. Aucun test natif exécuté. Correction : le contrôle de cloisonnement vérifie désormais le journal partagé dans PropertyWorkspaceState, son origine de brouillon, et l'absence de journal/données/activité dans une nouvelle session. Les assertions de séparation des brouillons et les autres contrôles sont conservés ; aucune suppression de recette ni contournement de compilation.

- Résultat vérifié : run 48976832943 sur e2d5a69d (2026-12-12 13:11:37 UTC), 2/2 jobs Android réussis, 11/11 scénarios exécutés sans omission ; propertyRealOwnerJourney et propertyMutationRecovery réussis. Journaux : réponse 503 après commit, rejeu du même événement, deux lectures 503, puis succès sans doublon. 34 fichiers de preuve récupérés, 0 ignoré ; artefact 16618143669. APK debug 16618255662. Les 22 jobs métier verts de 357346d5 restent des preuves antérieures, non réexécutées. C01–C07 validés dans le périmètre CI isolé. Réserves : reprise après destruction du processus non démontrée, rapprochement réel My NAXA, appareil physique, réception esthétique individuelle, signature commerciale et intégration avec le chantier parallèle. Aucun déploiement ni paiement réel.


### 12 décembre — périmètre strict Gestion et Services, trois réserves
- Paiement My NAXA : audit hébergé en lecture seule FAMILLE-NAXA : 0 bénéficiaire actif, 0 appareil bénéficiaire autorisé, 0 crédit SMS, 0 rapprochement, 0 paiement. Le socle SQL N2 est validé ; preuve réelle bloquée par l'absence de récepteur bénéficiaire enregistré. Ne pas créer de crédit artificiel ni modifier les comptes réels. Aucun paiement effectué.
- Signalement : protection contre la remise à zéro du brouillon en changeant de dossier pendant une reprise ; verrou de lancement ; historique chargé automatiquement ; recette indépendante locataire Android -> qualification/affectation/intervention/clôture via API des rôles réels isolés -> projection Android de chaque statut. Les transitions côté bailleur/concierge sont exercées via API, pas prétendument via tous leurs écrans.
- Assistance : champs création/réponse séparés, mêmes UUID sur rejeu identique pendant la session, ouverture/prise en charge/réponse/résolution/clôture locale via les écrans Compose et l'API autoritative ; scénario indépendant, opérateur de test avec authentification existante. La clôture d'un ticket central reste hors preuve tant que le raccordement My NAXA n'est pas attesté.
- Une seule campagne Android, treize scénarios obligatoires (onze acquis en non-régression, deux nouveaux). Aucun changement Marketplace, QR, gestion locative, Web/PWA ni production. Les résultats restent à vérifier avant passage au vert.

- Résultat vérifié du run 48979105375 sur 75dfe4a0, terminé le 12/12/2026 à 13:33:48 UTC : 2/2 jobs réussis, 13/13 scénarios natifs sans omission (maintenanceNativeLifecycle et supportNativeLifecycle [1,0], onze non-régressions [1,0]), 34 fichiers de preuve récupérés sans omission. APK debug 16618477577 ; preuves 16619595081. Signalement : création et projection des états côté locataire démontrées, transitions authentifiées bailleur/concierge via API ; couverture exhaustive de leurs écrans non revendiquée. Assistance : cycle local natif jusqu'à clôture démontré ; routage central réel non prouvé. Paiement : récepteur bénéficiaire réel absent lors du dernier audit, confirmation hébergée non acquise. Aucune relance inutile des recettes réussies, aucune extension du périmètre.


### 12 décembre — dernières réserves strictement Gestion et Services
- Signalement : extension de la recette existante aux véritables écrans Compose bailleur et concierge, qualification, affectation, démarrage, fin, reprise, clôture, interdiction de clôture concierge et projection finale locataire. Les lectures API ne servent qu'aux assertions autoritatives. Balises de qualification limitées à la page maintenance ; aucune modification Marketplace.
- Assistance : correction du bouton de clôture qui excluait à tort les tickets centraux résolus alors que le contrat serveur l'autorise ; attente de confirmation centrale distincte de la clôture réelle, pas de confirmation artificielle. Audit hébergé : projet Naxa eouwtuusnsuxaejsxknf contient tickets_support/messages_support, mais ni ly_bridge_naxa_profile, ni ly_bridge_naxa_ticket, ni ly_bridge_naxa_receive. Projet NAXA ykgjfindlgseegmznaog ne contient pas ces tables. FAMILLE-NAXA : outbox naxa_support vide. Déploiement du pont et correspondances d'identité non prouvés ; ne pas installer dans un projet non confirmé ni inventer des identités.
- Paiement : branche My NAXA work/my-naxa-loyable-identity-v2-20261208 (8b0887cc) contient CollectionReceiverPanel.tsx et CollectionCreditPanel.tsx (proposition des coordonnées puis vérification indépendante d'un crédit), mais main.tsx ne les référence pas directement. Accessibilité en production non démontrée. Le rapprochement du portail marchand, le transfert natif et l'autorisation d'appareil restent à qualifier ; pas de paiement ni modification des comptes.
- Qualification unique Android, mêmes treize scénarios dont le cycle maintenance renforcé. Statut non acquis avant CI ; aucune relance métier déjà verte, aucune intervention hors périmètre.


### 12 décembre — contre-audit de version obligatoire avant toute qualification hébergée
- Discipline : identifier candidat fonctionnel, SHA réellement servi, profil de build et preuves CI ; comparer les blobs et les points de montage avant de diagnostiquer un défaut ou reconstruire. Une ancienne preuve de publication échouée ne remplace pas une preuve publique récente.
- Preuve directe HTTP 200 du 12/12 sur https://naxa-control.pages.dev/control-release.json : commit 471501eb9c8cc729b7bcc161678d40894781390a, profil loyable-staff, staff_default=true, financial_reads=true, password_only=true, native_clients=true. Le workflow publication 47954019056 avait échoué mais cette révision est bien servie à la date du contrôle ; le marqueur ne démontre pas la session administrateur réelle. Dernière branche identité 8b0887cc (142 commits après 471501eb9), dernier code 8364fd84 ; qualification identité 48584233546 SUCCESS, contrôle alias 48584233525 FAILURE Edge type-check. Ne pas promouvoir ce candidat sans qualification. Ancienne production e9ed43d9 dépassée de 266 commits jusqu'à 471501eb9.
- Comparaison blob identique entre 471501eb9 et 8b0887cc : BillingPanel.tsx c94a00fe, CollectionReceiverPanel.tsx a7aa86d1, CollectionCreditPanel.tsx 33f93270. Chaîne réelle main.tsx -> BillingPanel (administrateur) -> CollectionReceiverPanel -> CollectionPilotPanel et CollectionCreditPanel ; profil staff workspace active financial reads. Menu administrateur « Diagnostic abonnements ». CI 47954019129 web/sql 2/2 SUCCESS ; 47952928297 Auth réelle locale SUCCESS sur 658be167. Aucun besoin de reconstruire ces écrans. Accès en session réelle administrateur reste à vérifier.
- Audit agrégé hébergé FAMILLE-NAXA : 1 rattachement receveur central, 2 versions bénéficiaires abonnement, 0 bénéficiaire actif, 0 compte LOYABLE pilote en cours de validité, 0 intention LOYABLE inscrite au registre central, 0 claim LOYABLE, 0 appareil bénéficiaire LOYABLE actif, 0 paiement natif confirmé. Les coordonnées proposées existent déjà ; prérequis réel : contrôle indépendant du titulaire et coordonnées via espace marchand/relevé/contrat, référence justificatif, activation centrale par administrateur, compte pilote LOYABLE autorisé, puis qualification du raccordement natif et crédit réel. La confirmation manuelle centralisée avec preuve indépendante est distincte de la capture SMS ; ne pas imposer un appareil SMS pour la seule revue manuelle. Ne pas activer sans attestation de l'opérateur autorisé. Aucune mutation hébergée ni paiement dans cette passe.
- Campagne LOYABLE 48981547696 sur ebc08bfc en cours lors du contrôle. Aucun nouveau lancement ni extension du périmètre.
