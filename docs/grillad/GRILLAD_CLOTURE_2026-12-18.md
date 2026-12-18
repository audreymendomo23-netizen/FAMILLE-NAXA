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
