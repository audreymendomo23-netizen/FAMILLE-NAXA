# GrillaD — Reprise terminale du 18/12/2026

## Dernière preuve reçue avant correctif
SHA technique 1d8766fda740b8f62097d2e94daea96afbee2bd9, branche work/grillad-foundation-20261127. 8 campagnes terminales, 7 réussies et 1 échouée. Ce ratio ne mesure pas la finitude du produit.

| Porte | Référence GitHub Actions | Verdict limité |
|---|---|---|
| Foundation | [50085471652](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471652) | 16/16 jobs réussis |
| Native | [50085471845](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471845) | PASS recette isolée |
| Nav3 | [50085471809](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471809) | PASS recette isolée |
| Firebase | [50085471826](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471826) | PASS build et démarrage |
| Smoke | [50085471803](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471803) | PASS émulateur |
| Auth | [50085471810](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471810) | PASS isolé |
| Commercial gate | [50085471870](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471870) | hosted-contract et signing-readiness PASS ; release ignorée |
| Hosted Replay | [50085472343](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085472343) | guards PASS ; comptes réels bloqués au préflight |

Marqueurs des deux recettes Android : AUTH_ROTATION_PASS, AUTH_LIQUID_STAGES_PASS, AUTH_LARGE_FONT_PASS, NAVIGATION_PASS, A1_ORGANIZATION_PERSISTENCE_PASS, COMMERCE_SEEDED_DETAIL_PASS, BASKET_EXPRESS_BOUNDS_AND_DRAFT_PASS, REGISTERED_DEVICE_REUSE_PASS, OFFLINE_UI_SYNC_PASS. Signature GRILLAD_COMMERCIAL_SIGNER_PREFLIGHT_PASS. Restauration PostgreSQL isolée GRILLAD_COMMERCIAL_BACKUP_RESTORE_ASSERTIONS_PASS (pas une restauration Drive complète).

## Réception visuelle réelle
Artefact [17130769510](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471809/artifacts/17130769510) téléchargé et décompressé : 20 captures PNG, vidéo 720×1280 de 33,54 s, framestats, démarrage. Les 20 captures ont été inspectées en planches. V01–V06 : observables dans le référentiel commité GRILLAD_ANDROID_IMMERSIVE_VIDEO_REFERENCES.md ; les originaux vidéo ne sont pas sur l'arbre Git de cette branche (manifest privé). Ne pas prétendre les avoir relus dans cette passe. 
- Login paysage : décorations consomment la fenêtre, champs absents de la capture initiale ; action seule visible.
- Recherche avec IME : champ et résultats partiellement masqués ; la capture de recherche peu exploitable.
- Panier : attribution écrasée dans une colonne de 76 dp, lecture difficile.
- Fiche produit : titre/prix présents, illustration distincte et crédit visible ; pas une réception de chaque produit. Accueil et plusieurs écrans de pilotage visibles, pas une réception des 227 intentions.
- Performance à chaud sur émulateur : 102 frames, 90 janky (88,24 %), P50 40 ms, P90 61 ms, P95 105 ms, P99 1050 ms ; démarrages 5788/5490/5616 ms. Pas de causalité prouvée par ces agrégats ni comparaison A/B stricte. Fluidité reste JAUNE.
## Correctifs candidats de cette passe
- Réduction de l'en-tête et retrait temporaire de la barre basse durant l'IME, restitution à la fermeture ; ne change ni navigation ni autorisation.
- Login paysage court : priorité aux champs, retrait de la photo décorative dans le cas contraint, marque et texte conservés.
- Recherche : action IME Search ferme le clavier sans effacer la requête et réutilise le mécanisme existant de repositionnement. Recette instrumentée conservant la recherche puis exigeant un résultat visible, clavier masqué.
- Panier : attribution complète et indication illustrative déplacées dans la colonne de texte large ; mêmes photos, quantités, prix, garde de validation et journal transactionnel.
Périmètre exclusif Android GrillaD. Ces corrections sont candidates jusqu'à CI du nouveau SHA et inspection des captures. Aucune mise en production ou génération commerciale.
## Restes non clos
Réception individuelle 227 intentions/40 compléments B11 et toutes variantes, TalkBack, contre-audit indépendant, photos commerciales authentiques et test physique ; fluidité et couverture artistique. QR promotions/formules/gratuités, synchronisation planning/objectif complète, règlement et régularisation rémunérations, activation/délégation Identity V2 centrale, intrants/pertes/IA consolidés, restauration Drive portable complète : non bouclés, ne pas confondre tests SQL ou builds et couverture intégrale. Hosted Replay reste bloqué par les deux identifiants dédiés, l'installation fixture et configuration Edge, pas de contournement. Signature précontrôlée, APK commercial non généré. 

## Complément de contre-vérification après publication du candidat
- Archive privée GrillaD_references_video_continuite.zip retrouvée dans les fichiers du fondateur et ouverte : V01–V05, cinq SHA256 strictement égaux au manifeste, 25 frames inspectées aux repères 8/25/48/68/90 %. V01 courbe réversible, V02 continuité photo/fiches, V03 indicateurs et confirmation, V04 déroulé d'état, V05 composition photographique multiplan ; V06 reste documenté, fichier absent de cette archive. La vidéo Android produite par CI a également été échantillonnée ; elle contient le démarrage/retour launcher et les transitions de connexion/invitation, donc ne constitue pas une démonstration continue de tout le produit.
- Preuve historique Chromium [49473936719](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/49473936719/job/152300828950) relue dans les journaux : 107960/107960 assertions, failure_by_rule vide, 27440 configurations. Comparaison des arbres Git du SHA 3663729160b9296c4724ceb3b1afb60409c8889a et 1d8766fd : 53 fichiers (maquettes, SVG, script, workflow et ressources WebP) identiques par SHA de blob. Le candidat 766eb057 ne modifie aucun de ces fichiers. Ne pas refaire la recette déjà verte. Tentative locale de contrôle de géométrie non exécutée : binaire Chromium absent dans cet environnement. Aucune affirmation de nouvelle qualification locale.
- Candidat technique [766eb057](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/766eb05715f903256687a76a3bc5b6c50e86321c), huit campagnes constatées. À la date du relevé :
  - [50256643244](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643244) GRILLAD — Navigation 3 isolated Android qualification : in_progress/non conclu
  - [50256643306](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643306) GRILLAD — Android virtual device smoke : in_progress/non conclu
  - [50256643361](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643361) GRILLAD — Android native connected isolated E2E : in_progress/non conclu
  - [50256643187](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643187) GRILLAD — Firebase Android configured build : in_progress/non conclu
  - [50256643117](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643117) GRILLAD — hosted Replay E2E (dedicated fixtures only) : completed/failure
  - [50256643194](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643194) GRILLAD — construction locale et qualification : in_progress/non conclu
  - [50256643120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643120) GRILLAD — commercial release gate : completed/success
  - [50256643162](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643162) GRILLAD — isolated real Auth E2E (local, public runner) : in_progress/non conclu
- Gate : hosted-contract et signing-readiness réussies, release ignorée ; aucun APK commercial produit. Hosted Replay : échec préflight connu, ne pas réexécuter sans configuration. Les six autres campagnes du delta se poursuivent. Aucun PASS du delta déduit des résultats du parent.

## Relevé de qualification suivant du candidat technique 766eb057
- [50256643244](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643244) GRILLAD — Navigation 3 isolated Android qualification : in_progress
- [50256643361](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643361) GRILLAD — Android native connected isolated E2E : in_progress
- [50256643117](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643117) GRILLAD — hosted Replay E2E (dedicated fixtures only) : failure
- [50256643194](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643194) GRILLAD — construction locale et qualification : in_progress
- [50256643120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643120) GRILLAD — commercial release gate : success
- [50256643187](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643187) GRILLAD — Firebase Android configured build : success
- [50256643306](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643306) GRILLAD — Android virtual device smoke : success
- [50256643162](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643162) GRILLAD — isolated real Auth E2E (local, public runner) : success
Foundation : 15/16 jobs réussis au relevé, seul Android build/tests en cours. Web business-connected 35/35 (job 155004759000) ; lifecycle 155004758885 a attesté QR garnitures, Connect, journal et règlement de commissions, gel objectif, offres/planning/enveloppes et fixe/primes ; backup 155004758950 a attesté GRILLAD_COMMERCIAL_BACKUP_RESTORE_ASSERTIONS_PASS. Contrat Drive : backup_data export v3 et validateArchiveScope v1/v2/v3, donc les quatre nouvelles relations commerciales ne sont pas incluses dans le format portable ; restauration Drive complète non résolue. Ne pas présenter l'essai PostgreSQL comme preuve Drive. Aucun changement fonctionnel supplémentaire ni déploiement dans cette passe. 

## Réception Nav3 du delta
Run 50256643244/job 155004759228 SUCCESS ; trois tests instrumentés réussis, NAVIGATION_PASS, AUTH_LANDSCAPE_DOCK_REACHABLE, COMMERCE_SEARCH_IME_RESULT_PASS, BASKET_EXPRESS_BOUNDS_AND_DRAFT_PASS, OFFLINE_UI_SYNC_PASS effectivement lus. Artefact 17207854174 téléchargé : 23 fichiers. Captures ciblées inspectées : recherche résultat après IME fermé (nom, prix et action visibles, photo partiellement au-dessus du scroll) et panier (crédit complet lisible dans colonne de texte) ; paysage login reste imparfait sur la première vue, champs plus bas que décorations, la recette prouve leur accessibilité par scroll, pas leur exposition immédiate. Mesure à chaud Nav3 : 50 frames, 22 janky (44 %), p50 32ms, p90 77ms, p95 200ms, p99 400ms. Comparaison indicative à 90/102 (88,24 %) précédemment ; p95 se dégrade, échantillons différents, aucun lien causal affirmé, fluidité non close. Les captures sont des fixtures isolées et non des données commerciales. État final du relevé :
- [50256643361](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643361) GRILLAD — Android native connected isolated E2E : in_progress
- [50256643117](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643117) GRILLAD — hosted Replay E2E (dedicated fixtures only) : failure
- [50256643194](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643194) GRILLAD — construction locale et qualification : in_progress
- [50256643120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643120) GRILLAD — commercial release gate : success
- [50256643187](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643187) GRILLAD — Firebase Android configured build : success
- [50256643306](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643306) GRILLAD — Android virtual device smoke : success
- [50256643162](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643162) GRILLAD — isolated real Auth E2E (local, public runner) : success
- [50256643244](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50256643244) GRILLAD — Navigation 3 isolated Android qualification : success
