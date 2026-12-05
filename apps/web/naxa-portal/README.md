# NAXA.CM — portail statique
Node 22, build sans dépendances externes. Depuis ce dossier : npm run build ; npm test. Résultat dist/. Pour un aperçu local avec en-têtes de sécurité : node preview-server.mjs (port 4173).
Cloudflare Pages : root apps/web/naxa-portal ; build npm run build ; output dist ; NODE_VERSION 22. Configuration proposée, non activée. Aucun DNS ni déploiement de production autorisé dans ce chantier. noindex et robots bloquant maintenus.
90 routes FR/EN, 13 produits, 7 univers, 11 plans sourcés. Fulfulde non publié, relecture EN/FF requise. Store : registre de releases vide, refus par défaut et signature Ed25519. Contact : préparation locale uniquement, assistance documentée NAXA historique. Academy : guides de préparation spécifiques, pas de simulation d'écran métier.
Médias : 14 ressources existantes liées aux produits, copiées avec hash Git, source/ref/path dans media.json ; droits commerciaux à confirmer, résolution native, aucun hotlink ni nouvelle génération. Ville numérique exclue. Voir RELEASE_READINESS.md et le document de continuité. CI : contrats Node, Chromium 4 viewports, axe sur toutes les routes.

Livechat candidat : Pages Functions dans functions/api/livechat.js ; root du projet inchangé. Activation uniquement après qualification et installation des RPC CONTROL : NAXA_CHAT_ENABLED=1, secrets serveur NAXA_CHAT_SERVICE_KEY et NAXA_CHAT_RATE_SECRET (32+ caractères). Ne jamais placer les secrets dans dist, Git ou variables frontend. La passerelle utilise uniquement FAMILLE-NAXA. Aucune activation effectuée.

Refonte de découverte (30/11) : 13 parcours d’usage illustratifs FR/EN, menu natif, deuxième accès depuis le hero, espace Android/Web avec 13 lignes et logos authentiques. Aucun lien de release non admis. Tests de régression ajoutés. Aucune activation du domaine officiel.

Refonte institutionnelle 30/11 : accueil en récit, vitrine de trois usages, navigation principale simplifiée, catalogue en compositions éditoriales, navigation d’ancrages sur chaque produit, 30 ressources dont 6 nouvelles copies exactes. Les 90 routes et l’admission des releases restent inchangées.

Reconstruction V3 : feuille CSS entièrement remplacée, gabarits et menu mobile refondus, méga-menu produits, sélecteur de métier, compteur et nouveau moteur de mouvement. Les images originales et fonctions métier sont préservées. Validation esthétique humaine requise.

Motion V4 : moteur dédié motion.mjs et motion.css, révélations des familles d’éléments, micro-interactions, transitions des panneaux, arrêt persistant synchronisé et reduced-motion. Contraste des légendes hero corrigé. Le contenu reste accessible sans JS.

Accueil V5 : remplacement du fond vert par un diaporama de quatre couvertures NAXA natives 1024×576, mouvement gauche vers droite de 750 ms toutes les cinq secondes, pause/manuel/reduced-motion, texte sur blanc. Les autres compositions et médias restent inchangés.

Carrière FR/EN : navigation principale et footer, mission, principes, domaines, filtres, registre d’offres approuvées (vide), lien JOBLY distinct. 92 routes. Aucun CV collecté ni offre inventée. Revue RH et canal candidature nécessaires avant publication d’offres.

14 profils de recrutement demandés : titres anglais normalisés, équivalents FR, missions et profils bilingues, recherche/filtre et détails dépliables. Statut preview-approved distinct du registre commercial approved; aucun contrat, lieu, délai ou canal de candidature inventé.

Excellence B1–B4, première passe : accueil avec titre/CTA immédiats, diaporama six visuels (quatre originaux 1024×576 et deux illustrations natives non agrandies), découverte enrichie de logos, 13 accents graphiques et 13 parcours d’usage illustratifs interactifs + FAQ contextualisées FR/EN. Typographie système améliorée, pas de police externe ni média nouveau inventé. Les parcours ne sont pas des démonstrations d’applications réelles.

Excellence phase 2 : 28 fiches de poste localisées et partageables, filtre contrat explicite, présentation institutionnelle enrichie, matrice de recettes interactive pour les 13 solutions et 14 postes en FR/EN desktop/mobile. Aucun dossier RH collecté sans activation approuvée. 120 routes attendues.

Arabic preview: 60 routes, RTL, language switch, dictionary and 14 role descriptions/missions/profiles. Coverage report arabic-coverage.local.json generated locally; incomplete translation is explicitly identified, no commercial approval implied.

The three language previews share a context-aware quote/demo/partnership request preparation flow; no backend submission is enabled. Arabic adds all 13 product narratives, preparation and usage journeys; language-review gate remains closed.

13 offline illustrative product scenarios, 14 local candidate preparation checklists per language; neither collects data nor simulates commercial release. Page transitions are progressive and pause-aware. Arabic coverage report includes remaining attributes.

Living Ecosystem : avant le build, `npm install --no-audit --no-fund` (sharp épinglé 0.34.5). Les logos orbitaux sont générés en WebP depuis les originaux vérifiés ; les autres médias restent inchangés. Le budget de transfert demeure 750 Kio.
