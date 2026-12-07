# LOYABLE — Feuille de collecte de réception O06/O07 (non exécutée)
Candidat applicatif : bc830f8054a6f410678a1ca1642a4a1b55fead79 — https://0fa8c179.loyable-r0g.pages.dev. Référentiel : RECEPTION_FINALE_UIUX.md et CDC. Ce fichier est un instrument de collecte, pas une preuve de réussite. Ne jamais utiliser la fixture O08c consommée ni la fixture d'audit hébergé pour les manipulations humaines. Comptes synthétiques dédiés et autorisés uniquement, aucun paiement réel, aucun identifiant personnel ni secret en preuve.

## Réutilisation des preuves O06 — inventaire de couverture, non-validation manuelle
Candidat bc830f8054a6f410678a1ca1642a4a1b55fead79. Sources : 47702838638 (4 jobs Chromium SUCCESS, 6808/6808 ; ne pas attribuer tous ces cas à WCAG), 47702838507 (Auth réelle locale SUCCESS), 47714077811 (audit hébergé SUCCESS, 3343/3343). Revue des sources de qualification browser-interaction-matrix.mjs, real-browser.mjs et hosted-visual-audit.mjs.
| Critère | Couverture existante à réutiliser | Complément non acquis |
|---|---|---|
| K1/K2 clavier | Navigation et activation testées par clic Playwright ; raccourci mobile focus vers vp-pilot-decisions | Ordre Tab/Maj+Tab et activation Entrée/Espace à exécuter réellement |
| K3 focus | Test local assistant marketplace : Escape restaure focus lanceur ; source owner-kanban et owner-decisions prévoit restauration | Focus propriétaire, déclencheur disparu, focus visible et non masqué sur routes |
| K4 Escape/piège | Fermeture de détails, dialogues décision et assistance en audit hébergé ; ouverture/fermeture menu mobile et aria-expanded dans matrice Chromium | Cycle Tab et Maj+Tab dans modales, absence de piège hors modale |
| K5 nom/état | Sélecteurs par rôle et nom, aria-current route, titre conforme au nom du lien, aria-pressed et aria-expanded testés | Exhaustivité noms, rôles et états sur tous contrôles |
| K6 annonces | Alerte récupération 503, aria-busy et statut vérifiés au DOM | Lecture réelle avec technologie d'assistance |
| K7 zoom | Matrice responsive et contrôle débordement <=2 px | Zoom navigateur 200 %, reflow et contenu disponible |
| K8 contraste | Charte et captures inspectées, aucune preuve exhaustive issue de cette revue | Mesures contrastes par composant/thème/état |
| K9 RTL | 44/44 lang/dir hébergés, matrice FR/EN/FF/AR, 11 routes et captures AR sombre | Relecture native FF/AR et contrôles RTL manuels |
| K10 mouvement | Code reduced-motion et preuves d'animation historiques ; capture statique stabilisée en cours | Vérifier absence d'animation non essentielle et conservation des contrôles au clavier |
Complément 07/12 : audit 47720566979 SUCCESS 3347/3347, quatre probes directes FAQ/Sécurité en FR 360 clair : pointeur et Entrée, focus exact destination, état FAQ actif. K2/K3 partiellement prouvés pour ces deux tâches, pas pour toutes les routes. 44 captures en préférence reduced-motion et titre dans viewport, K10 partiellement instrumenté. Les cellules de la grille manuelle ci-dessous restent vierges : les résultats automatisés ne remplacent pas les exigences manuelles. Aucun nouveau score WCAG, SUS ou réception globale.
 
### Complément O06 sur candidat e02d2a68 — preuves réelles et ciblage
Journal preview 47775118467/job 146480439486 : REGISTER_DEFAULT_PASS (focus restauré sur registre après Escape), CAMERA_SHORTCUT_PASS (navigation panneau existant et retour navigateur, données simulées), SEQUENTIAL_MOTION_PASS (quatre départs KPI et persistance au scroll, reduced motion), SHORTCUT_INDEX_PASS 704 shells, THEME_LAMP_PASS (état et reduced-motion), REFERENCE_LAYOUT_PASS (lecture et rail adaptatifs), DECISION_LOADING_ERROR_RECOVERY_PASS (503 simulé et reprise). Le script n1-browser.mjs inclut également cinq paires de palette texte/fond par thème à >=4,5:1 et le KPI sur toutes configurations dashboard ; exécution du workflow SUCCESS. 704 shells simulés ne constituent pas 704 recettes métier réelles. Candidat e02d2a68, preuve locale Auth WORD_PASS pour Documents 360. Natif 47775118404 six parcours instrumentés sur émulateur ; aucune validation physique déduite.
Ajout ciblé dans n1-browser.mjs commit 6959afbba911548c5b56c4cdd86d47d48b5adea3 : sur 11 routes x 2 largeurs (360/1440) x 2 thèmes FR, focus initial au premier raccourci puis clavier réel Tab et Maj+Tab, cible exacte et indicateur :focus-visible avec outline et dimensions >=44 ; 44 cas prévus, aucune réussite déclarée avant marqueur LOYABLE_O06_SHORTCUT_KEYBOARD_PASS 44/44 et CI verte. Fixture existante simulée, pas de dépendance ajoutée, pas de modification produit. Ces preuves ne remplacent ni parcours clavier exhaustif, ni lecteur écran, zoom réel 200 %, relecture native et panel physique.
 
### Preuve O06 clavier ciblée — 07/12/2026
Qualification 44377dde, Foundation run 47781891343 web job 146502582510 SUCCESS, log LOYABLE_O06_SHORTCUT_KEYBOARD_PASS 44/44 : Tab/Maj+Tab, focus visible et outline, 11 routes FR, 360/1440, clair/sombre, propriétaire synthétique. K1/K3 partiellement prouvés sur raccourcis ; ne pas remplir les cellules de recette manuelle. Le candidat applicatif e02d2a68 est la référence avant nouvelle correction visuelle ; requalifier le nouveau candidat. O07 panel/matériel non exécuté.

## O06 — Revue manuelle par route
Pour chaque cellule, enregistrer PASS/FAIL/BLOCKED/N/A motivé et identifiant de preuve. Répéter pour FR/EN/FF/AR, thèmes clair/sombre, largeurs prévues au CDC. Indiquer séparément les cas effectivement exécutés. K1 ordre Tab/Maj+Tab, K2 activation clavier Entrée/Espace, K3 focus visible et retour après fermeture, K4 Escape/piège clavier, K5 nom/état accessible, K6 annonces lecteur d'écran, K7 zoom 200 %, K8 contrastes, K9 RTL, K10 reduced motion. Une cellule vide est NON TESTÉE. N/A n'est pas un PASS.
| Route | K1 | K2 | K3 | K4 | K5 | K6 | K7 | K8 | K9 | K10 | Configuration / preuve |
|---|---|---|---|---|---|---|---|---|---|---|---|
| loyable-overview | | | | | | | | | | | |
| loyable-housing | | | | | | | | | | | |
| loyable-tenants | | | | | | | | | | | |
| loyable-finance | | | | | | | | | | | |
| loyable-maintenance | | | | | | | | | | | |
| loyable-listings | | | | | | | | | | | |
| loyable-documents | | | | | | | | | | | |
| loyable-collaborators | | | | | | | | | | | |
| loyable-services | | | | | | | | | | | |
| loyable-assistance | | | | | | | | | | | |
| loyable-profile | | | | | | | | | | | |

Points d'attention issus de l'audit source, sans verdict manuel : owner-decisions.tsx utilise showModal et retour de focus sur le déclencheur via requestAnimationFrame ; owner-kanban.tsx restaure le focus du détail et du menu Plus sur Escape. Vérifier les cas où le déclencheur disparaît après filtrage/navigation, et tester au clavier réel, pas par simple présence de code. Pour FF/AR, joindre une fiche relecteur compétent par langue : route, libellé constaté, proposition, contexte métier, verdict, référence. Ne pas valider la traduction sur le seul attribut lang/dir.

## O07 — Panel 80 observations
Chaque ligne correspond à une observation distincte. Succès autonome O/N, temps en secondes, activations, aide O/N, dommage O/N, preuve/anomalie. Les observations non réalisées restent NON TESTÉES ; aucun résultat prérempli.
| Participant | Tâche | Succès autonome | Durée s | Activations | Aide | Erreur dommageable | Preuve / remarque |
|---|---|---|---|---|---|---|---|
| N01 | T01 Logement | | | | | | |
| N01 | T02 Rattachement | | | | | | |
| N01 | T03 Paiement fictif | | | | | | |
| N01 | T04 Reçu | | | | | | |
| N01 | T05 Impayé | | | | | | |
| N01 | T06 Photo profil | | | | | | |
| N01 | T07 Caméras | | | | | | |
| N01 | T08 Abonnement | | | | | | |
| N02 | T01 Logement | | | | | | |
| N02 | T02 Rattachement | | | | | | |
| N02 | T03 Paiement fictif | | | | | | |
| N02 | T04 Reçu | | | | | | |
| N02 | T05 Impayé | | | | | | |
| N02 | T06 Photo profil | | | | | | |
| N02 | T07 Caméras | | | | | | |
| N02 | T08 Abonnement | | | | | | |
| N03 | T01 Logement | | | | | | |
| N03 | T02 Rattachement | | | | | | |
| N03 | T03 Paiement fictif | | | | | | |
| N03 | T04 Reçu | | | | | | |
| N03 | T05 Impayé | | | | | | |
| N03 | T06 Photo profil | | | | | | |
| N03 | T07 Caméras | | | | | | |
| N03 | T08 Abonnement | | | | | | |
| N04 | T01 Logement | | | | | | |
| N04 | T02 Rattachement | | | | | | |
| N04 | T03 Paiement fictif | | | | | | |
| N04 | T04 Reçu | | | | | | |
| N04 | T05 Impayé | | | | | | |
| N04 | T06 Photo profil | | | | | | |
| N04 | T07 Caméras | | | | | | |
| N04 | T08 Abonnement | | | | | | |
| N05 | T01 Logement | | | | | | |
| N05 | T02 Rattachement | | | | | | |
| N05 | T03 Paiement fictif | | | | | | |
| N05 | T04 Reçu | | | | | | |
| N05 | T05 Impayé | | | | | | |
| N05 | T06 Photo profil | | | | | | |
| N05 | T07 Caméras | | | | | | |
| N05 | T08 Abonnement | | | | | | |
| E01 | T01 Logement | | | | | | |
| E01 | T02 Rattachement | | | | | | |
| E01 | T03 Paiement fictif | | | | | | |
| E01 | T04 Reçu | | | | | | |
| E01 | T05 Impayé | | | | | | |
| E01 | T06 Photo profil | | | | | | |
| E01 | T07 Caméras | | | | | | |
| E01 | T08 Abonnement | | | | | | |
| E02 | T01 Logement | | | | | | |
| E02 | T02 Rattachement | | | | | | |
| E02 | T03 Paiement fictif | | | | | | |
| E02 | T04 Reçu | | | | | | |
| E02 | T05 Impayé | | | | | | |
| E02 | T06 Photo profil | | | | | | |
| E02 | T07 Caméras | | | | | | |
| E02 | T08 Abonnement | | | | | | |
| E03 | T01 Logement | | | | | | |
| E03 | T02 Rattachement | | | | | | |
| E03 | T03 Paiement fictif | | | | | | |
| E03 | T04 Reçu | | | | | | |
| E03 | T05 Impayé | | | | | | |
| E03 | T06 Photo profil | | | | | | |
| E03 | T07 Caméras | | | | | | |
| E03 | T08 Abonnement | | | | | | |
| E04 | T01 Logement | | | | | | |
| E04 | T02 Rattachement | | | | | | |
| E04 | T03 Paiement fictif | | | | | | |
| E04 | T04 Reçu | | | | | | |
| E04 | T05 Impayé | | | | | | |
| E04 | T06 Photo profil | | | | | | |
| E04 | T07 Caméras | | | | | | |
| E04 | T08 Abonnement | | | | | | |
| E05 | T01 Logement | | | | | | |
| E05 | T02 Rattachement | | | | | | |
| E05 | T03 Paiement fictif | | | | | | |
| E05 | T04 Reçu | | | | | | |
| E05 | T05 Impayé | | | | | | |
| E05 | T06 Photo profil | | | | | | |
| E05 | T07 Caméras | | | | | | |
| E05 | T08 Abonnement | | | | | | |
Cible >=76/80 réussites autonomes, tâches critiques sans erreur dommageable, conformément au protocole. Date UTC, appareil, OS, navigateur, langue, thème et SHA à consigner par session.

## SUS — réponses 1 à 5, dix participants
| Participant | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Score |
|---|---|---|---|---|---|---|---|---|---|---|---|
| N01 | | | | | | | | | | | |
| N02 | | | | | | | | | | | |
| N03 | | | | | | | | | | | |
| N04 | | | | | | | | | | | |
| N05 | | | | | | | | | | | |
| E01 | | | | | | | | | | | |
| E02 | | | | | | | | | | | |
| E03 | | | | | | | | | | | |
| E04 | | | | | | | | | | | |
| E05 | | | | | | | | | | | |
Calcul par participant uniquement après 10 réponses valides : 2,5 × (somme des impaires moins 1 chacune + somme de 5 moins les paires chacune). Médiane des 10 scores >=85. Aucun score si données incomplètes.

## O07 — Recette physique
| ID | Cas | Résultat | Appareil/OS | Date UTC | Preuve non privée |
|---|---|---|---|---|---|
| P01 | Ouverture frontale sans audio | NON TESTÉ | | | |
| P02 | Netteté et proportions | NON TESTÉ | | | |
| P03 | Capture avec aperçu | NON TESTÉ | | | |
| P04 | Confirmation explicite | NON TESTÉ | | | |
| P05 | Avatar header | NON TESTÉ | | | |
| P06 | Persistance après reconnexion | NON TESTÉ | | | |
| P07 | Suppression persistante | NON TESTÉ | | | |
| P08 | Arrêt des pistes à la sortie | NON TESTÉ | | | |
| P09 | Refus permission et récupération | NON TESTÉ | | | |
Autres cas requis selon protocole : caméra/galerie Android, PDF ouverture et partage, périphériques NAXA SECURITY autorisés et leurs permissions, état vide, hors ligne, révocation. Matériel non disponible = BLOCKED, jamais PASS par simulation.

## Décision
O06/O07/O09 restent non réceptionnés tant que les preuves réelles sont absentes. Le responsable réception vérifie la provenance, le candidat, les seuils et l'absence de P0/P1. Aucune promotion production.
