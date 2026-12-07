# LOYABLE — Dossier opérationnel de réception O04–O09
Date de préparation : 06/12/2026. Référentiel : ../LOYABLE_CDC_EXCELLENCE_UIUX.md (UX01–UX15). Mandat de clôture inchangé, sans extension du périmètre. Ce dossier est une grille d'exécution, non une déclaration de réussite. Toutes les observations à collecter restent NON MESURÉES jusqu'à une preuve.

## 1. Identité des candidats et preuves déjà acquises
- Prévisualisation hébergée a29dd057 (9e86423a348bb326e39790a455a54d3055555f6c), audit authentifié 47692648565 : 2838 contrôles, zéro échec, zéro désactivé, zéro opération bloquée ; FREE 47694137225 SUCCESS, sans création/remplacement réel.
- Prévisualisation b5460d13 (9cd989c061ce02d84b9a47d5183b893d17cde434), 47694431257 : 23/23 public, 64 clics mobiles directs locaux, 704 shells simulés ; ne pas attribuer ces résultats à un parcours hébergé authentifié différent.
- Auth locale 47698991745 (af5eb9e18fd7c166d45cdd7d86dae42f0340c3d0) : deux jobs SUCCESS, 4975/4975 matrices, O08c local et stabilité post-bulk PASS. Ce SHA est celui du workflow de qualification, pas d'une nouvelle version applicative.
- Candidat final bc830f8054a6f410678a1ca1642a4a1b55fead79, preview immuable https://0fa8c179.loyable-r0g.pages.dev : 47702838565 preview SUCCESS, 47702838507 Auth SUCCESS, 47702838638 Chromium SUCCESS 6808/6808, 47703774972 audit hébergé 3343/3343. L'archive 16010229240 contient 44 captures mais 40 sont intégralement grises et les quatre autres ont au moins 85,6 % de pixels proches du gris de masquage ; aucune ne constitue une preuve visuelle exploitable. Cause identifiée : canvas décoratif plein écran inclus dans masque global. Correctif de recette 8e19c1b64775f1208199e0ee01dc7234aac4cc7b (masquage des autres canvas et champs sensibles maintenu, contrôle qualité des pixels) ; audit 47714077811 SUCCESS 2/2 (3343/3343 et 44 captures corrigées), N0 47714077850 SUCCESS 4/4 et preview complémentaire 47714077787 SUCCESS 23/23. Comparaison Git bc830f80...8e19c1b6 : 8 fichiers de documentation/qualification/workflows seulement, aucun fichier applicatif modifié ; conserver comme référence le candidat bc830f80, sans confondre les URL de preview. O05 reste ouvert jusqu'à revue de captures réellement exploitables ; ne pas relancer comparaison des deux vidéos.
- O08c hébergé 47713605562 SUCCESS sur recette 90a8bb9780e48b40ffc9e1c3f2c6ff14f4a714c9 et candidat final bc830f80. Marqueur LOYABLE_HOSTED_O08C_REPLACEMENT_PASS ; contrôle SQL après recette : 1 site synthétique, 0 unité, 0 rattachement actif/en attente, 3 historiques terminés, 0 période payante. O08c local et hébergé fermés ; fixture consommée, ne pas relancer la recette vierge sur elle ni supprimer l'historique.
- Avant tout essai : noter révision/URL immuable, environnement, date UTC, navigateur/appareil, rôle, langue, thème, données synthétiques et référence du scénario ; aucun mot de passe, jeton, coordonnées réelles, reçu nominatif ou image privée dans les preuves. Aucune promotion ni changement de droits.

## 2. Panel O07 — protocole prêt à exécuter
Population contractuelle : 5 bailleurs novices (N01–N05) et 5 gestionnaires expérimentés (E01–E05), personnes réelles distinctes. Sessions séparées, jeu de données synthétique équivalent et compte autorisé par personne ; pour actions payantes utiliser simulation autorisée/fixture appropriée, aucun transfert réel. Le modérateur donne le but, pas les étapes ; chronométrer et noter les demandes d'aide, erreurs et récupération. Ne pas suggérer les réponses. Les observateurs n'utilisent aucun compte client. Les participants ne sont pas recrutés ni testés par ce document.

| ID | Tâche (objectif utilisateur) | Réussite observable | Critique |
|---|---|---|---|
| T01 | Ajouter un logement dans le site de test | Un seul logement créé, visible au bon site après actualisation | Oui |
| T02 | Rattacher un locataire de test | Invitation correcte, statut et permissions vérifiés, pas d'autre site touché | Oui |
| T03 | Enregistrer un paiement fictif sur l'échéance désignée | Montant/solde exacts, confirmation explicite, aucun doublon | Oui |
| T04 | Télécharger le reçu associé | Document ouvre, correspond exactement au paiement et ne révèle pas d'autre dossier | Oui |
| T05 | Retrouver un impayé à partir du tableau de bord | Bon logement, échéance et montant, contexte conservé | Oui |
| T06 | Modifier sa photo de profil | Confirmation, avatar correct et persistance après actualisation | Non |
| T07 | Accéder au panneau caméras depuis dashboard | Une activation, inventaire réel ou état vide explicite, aucun flux non autorisé | Oui |
| T08 | Consulter l'abonnement | Offre et restrictions exactes, sans achat involontaire | Oui |

Feuille par participant : ID anonyme ; groupe ; SHA/URL ; appareil ; locale ; tâche ; réussite sans aide O/N ; durée en secondes ; nombre d'activations ; aide O/N ; erreur dommageable O/N ; anomalie/référence de preuve ; commentaire. Répéter T01–T08 pour les dix participants (80 observations). Aucun score prérempli. Taux de réussite sans assistance = réussites autonomes / 80, cible >=95% (76/80 minimum), toutes tâches critiques réussies sans erreur dommageable. Reporter séparément abandon/non exécuté (ne pas retirer du dénominateur). Une erreur critique ouvre P0/P1 selon impact et interdit la réception.

SUS : après la session, dix affirmations évaluées de 1 (pas du tout d'accord) à 5 (tout à fait d'accord) : 1 j'aimerais utiliser régulièrement ; 2 inutilement complexe ; 3 facile à utiliser ; 4 besoin d'aide technique ; 5 fonctions bien intégrées ; 6 trop d'incohérences ; 7 apprentissage rapide pour la plupart ; 8 laborieux à utiliser ; 9 à l'aise et confiant ; 10 beaucoup à apprendre avant de commencer. Score par personne = 2,5 x [somme des réponses impaires moins 1 chacune + somme de 5 moins les réponses paires chacune]. Médiane des dix scores >=85. Pas de score estimé ni substitut IA.

## 3. O07 — recette physique distincte
Le porteur a déclaré historiquement « Tout fonctionne normalement » après un essai initial interrompu à 1/9 (ouverture frontale). Conserver cette déclaration positive, mais ne pas transformer en neuf résultats instrumentés. Sur appareil et compte de test autorisés, vérifier individuellement :
| ID | Contrôle profil/caméra | Critère |
|---|---|---|
| P01 | Ouverture frontale | Caméra frontale ouverte, aucun audio |
| P02 | Netteté | Image nette, proportions non déformées |
| P03 | Capture | Capture produit un aperçu sans envoi automatique |
| P04 | Confirmation | Enregistrement seulement après confirmation |
| P05 | Header | Avatar enregistré visible |
| P06 | Reconnexion | Photo persistante après logout/login |
| P07 | Suppression | Retour au fallback neutre, suppression persistante |
| P08 | Fermeture | Pistes caméra arrêtées à la sortie et après refus/annulation |
| P09 | Permission refusée | Message compréhensible, aucune capture, retour possible |

Autres périphériques applicables : inventaire réel NAXA SECURITY autorisé, connexion live/replay seulement sur matériel et zone commune autorisés, absence de flux automatique, arrêt lecteur à la sortie, hors ligne et reprise, expiration/révocation et refus inter-organisation. État vide si équipement absent ; aucun faux direct. Vérifier téléchargement/ouverture PDF sur appareil, partage natif vers destination de test, caméra/galerie Android et retour permissions ; conserver seulement preuve non privée. Résultat par cas PASS/FAIL/BLOCKED/NON TESTÉ, date/appareil/OS/révision et observation. Aucun test physique exécuté par la CI ni déduit de captures simulées.

## 4. O06 — accessibilité et localisation

Preuves réutilisables sur le candidat bc830f80 : Auth locale réelle 47702838507, job browser 146250572080 SUCCESS. Marqueur CAP36_MARKET_CHAT_CHROMIUM_PASS (real-browser.mjs lignes 56–57 : Escape, fermeture, aria-expanded=false, focus rendu au lanceur, géométrie mobile) ; CAP36_OWNER_FLOATING_BROWSER_PASS (ligne 143 : dialogue nommé et fermeture Escape ; ne pas déduire retour du focus propriétaire) ; TENANT_FOCUS_LOCALES_PASS (ligne 205 : affichage des libellés attendus FR/EN/FF/AR). Audit hébergé 47703774972 : 44/44 couples lang/dir, fermeture Escape de dialogues et raccourci mobile vers le centre de décisions avec focus constaté. Ces preuves automatisées partielles sont réutilisées sans rejouer les mêmes scénarios sur un code inchangé. Elles ne certifient ni WCAG complet ni justesse linguistique native, ni lecteur d'écran. Rester sur les écarts non couverts de la feuille FEUILLE_COLLECTE_O06_O07.md. Les recettes N4 profil, paiement fictif, quittance PDF, partage et accès ont des marqueurs browser verts, mais ne remplacent pas l'essai physique ni le panel O07.

À exécuter sur 11 routes, avec priorisation des tâches T01–T08, quatre langues FR/EN/FF/AR, thèmes clair/sombre, tailles prévues au CDC. Distinguer test automatique, revue manuelle et relecture native. Vérifier clavier Tab/Maj+Tab/Entrée/Espace/Escape, ordre de focus, focus visible et restauré après dialogue, nom/état accessible, absence de piège clavier hors modale, lecteur d'écran (annonces d'erreur/chargement et changements d'état), zoom 200%, contraste normal 4,5:1, grand texte/composant 3:1, RTL réel, reduced motion. FF et AR : relecture humaine compétente des libellés métier, erreurs, confirmations, dates/nombres, reçus/PDF et états vides ; distinguer chaînes générées de contenu libre. Aucun verdict WCAG complet sur la seule matrice lang/dir ou les cinq contrastes historiques. Zéro critique/sérieux ouvert.

## 5. O04/O05 — revue de preuves
Décision du porteur du 06/12/2026 : comparaison et recherche des deux vidéos Divan Raj/Ilias Miah abandonnées, sans réserve de réception correspondante. La revue de la charte et des critères UX existants reste exigée. Les traces de motion restent des preuves fonctionnelles, non des comparaisons aux références historiques.
Pour chacune des onze routes : état initial, vide, chargé, erreur, récupération et action métier autorisée ; marquer N/A uniquement si justifié par le contrat. Exiger absence de donnée obsolète actionnable lors d'une erreur ; action réelle positive et négative avec persistance ; capture avant/après sur même configuration. Réception O05 : comparer les captures du candidat exact à la charte LOYABLE, aux exigences UX01–UX15 et aux tâches comparables du benchmark AppFolio/Buildium/Rentila/Odoo. Noter grille/hiérarchie, densité, respiration, typographie, logos, contrastes, glossy, adaptation desktop/tablette/mobile, motion (vidéo/trace et non image fixe), état riche et vide. Écart par route et configuration avec preuve, priorité et correction ; pas de score actuel sans captures inspectées.

### Revue contradictoire des 44 captures corrigées — candidat bc830f80
Archive réelle 16016087103 / run 47714077811 / recette 8e19c1b6 : 3343 PASS, 0 FAIL, 0 opération bloquée, 44 JPEG décodés, masque de 0,5755 % à 10,6645 %, 121 à 264 classes de couleur. 176/176 géométries de navigation sans titre sous le header (tolérance 2 px), aucun débordement >2 px. Les quatre planches ont été inspectées, revue interne (pas de panel indépendant). Grille/hiérarchie de la charte globalement cohérentes, navigation active, contraste apparent et RTL observables, pas de verdict WCAG sur images.
| Route | Observation sur les quatre configurations | Réserve |
|---|---|---|
| Tableau de bord | Logo, accès rapides, filtres, caméra/abonnement, graphiques et décisions visibles selon configuration | Capture mobile FR commence plus bas ; zones KPI vides sur certains clichés : vérifier état stabilisé, pas de diagnostic produit sur image seule |
| Patrimoine | Registres logements/baux, filtres, actions, adaptation liste mobile | Capture FR mobile prise en cours de défilement ; état riche/détail à compléter |
| Locataires | Accès rapides, gestion immobilière, dossier et recherche | Formulaires masqués ; O08c réel acquis, pas de déduction de l'état métier d'une image |
| Finances | Sections loyers, actions, filtres et modes de registre | Reçus/confirmation et exactitude non déductibles des captures |
| Maintenance | Groupe de services et navigation métiers, footer sur tablette/desktop | Contenu riche/erreur non représenté |
| Annonces | Navigation annonce/marketplace et états publication | QR et opérations payantes à qualifier par preuves existantes |
| Documents | Sections avancées, outils et reçu | Masque des champs conservé ; lisibilité PDF à établir |
| Collaborateurs | Formulaire de création, rôle et sites | Identité masquée ; droits et soumission non prouvés par image |
| Services | Navigation prestataires/missions/messages/caméras, adaptation mobile | Matériel réel distinct |
| Assistance | FAQ et entrées de l'assistant, recherche | Langue native et annonces lecteur d'écran non établies |
| Profil | Avatar neutre et commandes de photo, accès compte | Persistance matérielle à établir |
Décision : qualité de décodage et confidentialité des 44 images validées ; revue statique partielle exploitable, pas de réception visuelle totale. Le script capturait immédiatement après navigation et uniquement window.scrollTo ; le code motion maintient une file séquentielle de reveals. Correctif de preuve d77bd6a7378fffe56644d8ff7dbe893a5276ba34 : préférence native reduced-motion pour les clichés statiques, remise en haut des ancêtres scrollables, titre réellement visible sous header, dimensions/masque/diversité conservés, restauration no-preference ensuite. Pas de changement produit, pas d'affirmation de défaut applicatif, pas de suppression de tests. Nouvelle campagne déclenchée par push selon déclencheurs existants ; preuve à recevoir. Les captures normales précédentes et preuves motion restent distinctes. O05 reste à compléter par état stabilisé, états riches/vides/erreurs, revue de charte et benchmark existant ; O06/O07/O09 inchangés.
 
### Requalification finale O04 et réception statique O05 — 07/12/2026
Run 47720566979, job 146307623746 SUCCESS ; qualification 7cd489991ad9f9c01922454c0d3b1405f4e99c59, produit bc830f8054a6f410678a1ca1642a4a1b55fead79, URL immuable https://0fa8c179.loyable-r0g.pages.dev. Rapport téléchargé/décodé (artefact 16018262405) : 3347 PASS, aucun FAIL/blocked/disabled, blockedOperations vide. Marqueur MOBILE_QUICK_ACCESS_PASS 4/4 : FAQ et Sécurité, pointeur et Entrée, focus destination ; 64/64 direct mobile, 44/44 lang/dir, 352/352 index, récupération 503 PASS, 44/44 captures JPEG décodées, titre dans viewport et reduced-motion sur toutes, masque 0,6154–10,6883 %, 180–304 bins. N0 47720567062 4/4 et preview 47720567056 1/1 SUCCESS. Comparaison bc830f80...7cd48999 : neuf fichiers de qualification/docs/workflows, aucun fichier applicatif. O04 automatisé refermé ; pas de répétition des scénarios verts.
Revue interne des quatre planches : les 11 titres et débuts de route sont présents, organisation desktop/tablette/mobile et RTL démontrée, hiérarchie et commandes cohérentes sur les états observés. Les défauts de prise de vue antérieurs sont levés. Deux observations de finition restent à instruire : libellé « Outils documentaires » sur 360 px FR coupé sur plusieurs lignes avec dernier caractère isolé ; visibilité du logo sombre sur AR mobile à vérifier sur original. Ne pas confondre avec défaut métier ni prononcer conformité WCAG à partir des JPEG. Le profil laisse apparaître un nom de compte dans le texte de l'identité malgré le masque du header ; ne pas redistribuer les planches brutes, renforcer le masque de la ligne d'identité lors de la prochaine capture nécessaire, vérifier le périmètre des preuves, aucune identité recopiée ici. O05 revue statique initiale effectuée ; états riches/vides/erreurs et benchmark de tâches non totalement reçus. O06 focus direct propriétaire partiellement prouvé par les deux tests Entrée ; lecteur d'écran, clavier exhaustif, zoom, contraste et relecture native restent ouverts.

### Registre de consolidation UX01–UX15 (preuves réutilisables, pas une certification)
| UX | Éléments acquis du candidat | Réserve de réception |
|---|---|---|
| UX01 | Dashboard visible, récupération 503 et données non actionnables durant erreur | T05 panel, états riches, mesures terrain |
| UX02 | 3347/3347 audit ; 4 raccourcis directs, 64 directs mobile et navigation | Clavier exhaustif, lecteur d'écran |
| UX03 | Raccourci caméra visible, audit navigation, parcours vers services | Matériel et droits en conditions réelles |
| UX04 | Profil visible, tests navigateur historiques import/persistance | P01–P09, identité masquée dans preuve |
| UX05 | Matrice Chromium, registres et filtres hébergés | T01 réel et réception des états |
| UX06 | O08c local/hébergé fermé 47713605562 | T02 panel, ne pas rejouer la fixture consommée |
| UX07 | Contrats finance et recettes locales existantes, capture registre | T03/T04/T05, ouverture PDF physique |
| UX08 | Captures maintenance et annonces, contrôle de routes | États peuplés et publication selon droits |
| UX09 | Captures documents, recettes PDF locales existantes | PDF physique, revue des états |
| UX10 | Navigation collaborateurs/services/assistance, dialogue et FAQ | Qualification matériel, relecture et panel |
| UX11 | 44 captures stabilisées et revue des quatre configurations | Coupure de libellé mobile, logo sombre, revue charte/benchmark |
| UX12 | 6808/6808 Chromium, 44/44 lang/dir hébergés | Zoom, accessibilité et Android physique |
| UX13 | Recettes motion existantes et capture reduced-motion | Revue motion réelle et focus |
| UX14 | Centre de décisions, récupération 503, journal authentifié | Réception opérateur et tâches |
| UX15 | Navigation, raccourcis, états et erreurs automatisés | Panel autonome, cohérence native |
Aucun score d'axe attribué sans données suffisantes. Les preuves détaillées sont référencées dans la continuité et la feuille O06/O07. O09 reste ouvert. Priorité : réaliser les contrôles humains/physiques et réutiliser les preuves plutôt que répéter des audits globaux.
 
### Réconciliation du candidat e02d2a68 — 07/12/2026
Sept campagnes sur huit SUCCESS sur e02d2a685e2b9873dc86943223a50a4d9d273d24. Preview 47775118467/job 146480439486, URL https://5a50ee9c.loyable-r0g.pages.dev, IMMUTABLE_PREVIEW_READY et public 23/23 avec assets identiques. Auth 47775118572 (2/2) : LOYABLE_DOCUMENT_SHORTCUT_WORD_PASS (360 px FR, mot entier, contenu bouton, hauteur >=44, overflow <=2). Chromium 47775118412 (4/4) : 1938+1722+1842+1306 = 6808/6808 ; foundation 47775118499, N0 47775118794, marketplace 47775118503, natif 47775118404 tous SUCCESS. Natif : six parcours instrumentés avec émulateur et authentification réelle locale, aucun skipped/failure parmi ces six ; pas un téléphone physique. Audit 47775118475 FAILURE à mobile quick access loyable-assistance keyboard sur ancien candidat bc830f80, ne pas attribuer au CSS e02d2a68 ni conclure cause racine. Commit bf394ce83660e4f80cb2f30d219ad13520b2dc72 : résolveur dédié audit actuel reprenant garde stricte (run, branche, SHA, job, readiness, 23/23, URL unique), pin du script à e02d2a68, diagnostics activation/destination/focus sans relâcher assertions. Garde O08c historique inchangée. Run audit 47778143789 lancé, résultat attendu non acquis. Masque renforcé du profil doit être vérifié sur nouvelle archive ; ne pas republier anciens clichés avec nom visible.
 
### Benchmark fonctionnel documentaire — 07/12/2026
Revue publique datée, sans inscription ni démo privée. Périmètre strict : fonctions documentées, pas chronométrage ni comparatif de succès autonome. Aucun classement ou score UX déduit. 
| Solution / source publique | Parcours comparables documentés | Conséquence pour LOYABLE |
|---|---|---|
| [AppFolio — portail](https://www.appfolio.com/property-manager/communication-service), [comptabilité](https://www.appfolio.com/property-manager/accounting-reporting) | Paiements en ligne, consultation de bail, demandes de maintenance, suivi financier | Réutiliser preuves paiement/quittance, documents et suivi ; distinguer enregistrement de paiement et encaissement en ligne |
| [Buildium — Resident Center](https://www.buildium.com/features/resident-center/) | Paiements, documents de bail, demande et suivi maintenance, notifications | Vérifier accès locataire aux informations utiles et suivi des demandes ; aucun ajout hors mandat |
| [Rentila — loyers et quittances](https://www.rentila.com/support/rents-receipts-notices-invoices), [fonctionnalités](https://www.rentila.com/tour) | Gestion des loyers et export PDF des quittances/avis | Reprendre N4 et T03–T05, vérifier PDF sur appareil ; aucune conclusion juridique ou tarifaire |
| [Odoo — Property Management](https://www.odoo.com/industries/property-management) | Contrats avec client, bien et conditions ; suivi maintenance et inspections | Réutiliser patrimoine, bail, état des lieux, suivi ; distinguer modèle Odoo configuré et produit immobilier dédié |
Sources éditeurs, non audits indépendants. Le benchmark de disponibilité documentaire est effectué ; la comparaison empirique de clarté, nombre de clics, temps, erreurs et récupération sur tâches équivalentes reste NON MESURÉE. Ne pas promouvoir LOYABLE sur une supériorité non démontrée. Référencer les observations T01–T08 existantes plutôt que créer un second panel. 
O05 : word PASS local et preview exacte, audit aligné en cours ; O06 : preuves automatiques réutilisées, revue manuelle/native non exécutée ; O07 : sous-lot natif émulateur VERT, matériel/panel non exécutés ; O09 : NON MESURÉ, pas de score certifié. Aucune modification des critères.
 
## 6. O09 — porte de réception B09
| Axe CDC | Poids | Note actuelle |
|---|---:|---|
| Clarté et compréhension | 15 | NON MESURÉE |
| Efficacité et réussite des tâches | 20 | NON MESURÉE |
| Identité visuelle LOYABLE | 10 | NON MESURÉE |
| Navigation, responsive, accessibilité | 15 | NON MESURÉE |
| Richesse métier et décisions | 10 | NON MESURÉE |
| Fiabilité, erreurs, performance | 15 | NON MESURÉE |
| Sécurité et confidentialité | 10 | NON MESURÉE |
| Compétitivité comparée | 5 | NON MESURÉE |

Note pondérée = somme(note d'axe x poids)/100 lorsque tous les axes sont mesurés sur preuves. Ne pas inventer de note et ne pas substituer le taux CI. Exiger >=95/100 et chaque axe >=90, 100% des exigences UX01–UX15 applicables acceptées, zéro P0/P1, zéro régression, CI exacte, qualification hébergée, revue visuelle et panel. Performance p75 terrain LCP <=2,5 s, INP <=200 ms, CLS <=0,1 ; laboratoire distinct et données terrain absentes = NON MESURÉ. Recette sur production distincte et soumise au mandat de promotion. Registre final : UX ID / preuve et SHA / statut / écart / priorité / décision / responsable de revue. Pas de fermeture O09 tant que les réserves O04–O08 ne sont pas levées ou explicitement traitées selon CDC.
