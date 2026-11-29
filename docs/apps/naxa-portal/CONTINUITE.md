# NAXA.CM — Continuité du projet
Date : 29 novembre 2026. Branche main. Cahier de référence : [NAXA_CM_V1_0](../../cahiers-des-charges/NAXA_CM_V1_0.md).
## Décisions
- Charte NAXA : vert 30 %, jaune canari 30 %, blanc 15 %, noir 10 %, bleu 5 %, rouge canari 5 %, orange 5 %. HEX provisoires ; vert de travail #008C45.
- Ville numérique différée (P14, CTY-01, R09), aucun écran ou développement dans la passe actuelle.
- Hébergement cible Cloudflare Pages uniquement ; aucune publication ni modification DNS exécutée.
## Preuves B0
[Fichier Figma éditable](https://www.figma.com/design/sXFXjg0Pz0h9GpxtJXLf8B).
| Route / modèle | Desktop | Tablette | Mobile |
|---|---|---|---|
| P01 Accueil | 1:7 | 1:59 | 1:111 |
| P02 Catalogue | 3:44 | 6:673 | 3:124 |
| P03 Univers restauration | 6:379 | 6:406 | 6:433 |
| P04 Fiche BOOTIK | 3:204 | 6:753 | 3:233 |
| P05 Builder | 3:262 | 6:788 | 3:293 |
| P06 Experience | 5:379 | 5:410 | 5:441 |
| P07 Store | 5:130 | 5:213 | 5:296 |
| P08 Academy | 5:472 | 5:510 | 5:548 |
| P09 Groupe | 5:700 | 5:730 | 5:760 |
| P10 Assistance | 5:586 | 5:624 | 5:662 |
| P11 Contact | 6:460 | 6:491 | 6:522 |
| P12 Juridique | 6:553 | 6:580 | 6:607 |
| P13 404 | 6:634 | 6:647 | 6:660 |
Contrôle Figma : 39 frames de 1440/900/390 px ; 8 débordements textuels identifiés puis corrigés ; seconde lecture : 0 débordement parent/enfant (tolérance 1 px), famille Inter. Capture visuelle inspectée : Contact desktop (6:460). Les preuves sont des contrôles de maquettes, pas une recette logicielle ni une revue exhaustive de design.
## Statut
- VERT : couverture des 13 modèles de routes dans les trois tailles ; contrôle géométrique et police.
- PARTIEL : charte appliquée mais distribution effective/contrastes à vérifier, qualité graphique, états des parcours et prototypes, univers/fiches dynamiques spécifiques.
- BLOQUÉ pour clôture complète B0 : photos authentiques et droits, logo officiel confirmé, captures de produits vérifiées, textes juridiques et contenus commerciaux ; revue humaine et validation finale. Audit des chemins du dépôt main : logos historiques et produits repérés, aucun média documentaire officiel vérifié. Aucun contenu inventé comme preuve.
- DIFFÉRÉ : ville numérique.
- NON DÉMARRÉ : implémentation, recettes CI applicatives et Cloudflare.
## Suite
Confirmer ressources et droits ; compléter les états et contenus de référence, revoir les contrastes/espacements et compositions, obtenir validation artistique ; ensuite construire B1–B4 sur le périmètre autorisé. Ne pas intégrer la ville numérique sans nouvelle décision.

## Direction artistique complémentaire — 29/11/2026
- Zéro carte colorée, toutes routes et tous états. Fond blanc, noir typographique, couleurs dans les actions et détails. 39 maquettes contrôlées : 72 fonds de blocs de marque supprimés, 0 frame de contenu colorée résiduelle détectée par l'audit Figma (hors composants d'action). Capture Contact desktop inspectée après modification. La validation visuelle exhaustive reste ouverte.
- Photos réelles HD/UHD, provenance/licence/autorisation, fichiers durables ; aucune génération d'images, aucun Magnific, aucun hotlink. Animation discrète par CSS, arrêt avec prefers-reduced-motion, dérivés WebP/AVIF adaptatifs. 
- Candidats identifiés (non intégrés) : [Rue du marché Mboppi à Douala, Johnkekam, 5184×3456](https://commons.wikimedia.org/wiki/File:Rue_du_march%C3%A9_Mboppi_%C3%A0_Douala.jpg) ; [portrait de commerçant à Abuja, Taiye Salawu, 2624×3936](https://www.pexels.com/photo/shopkeeper-in-a-local-nigerian-convenience-store-40977565/) ; [licence Pexels](https://www.pexels.com/license/). Vérifier licence exacte, droit à l'image et adéquation éditoriale avant import ; ne jamais suggérer une approbation de NAXA par les sujets. 
- Blocage : téléchargement des binaires depuis le réseau de travail impossible (échec DNS) ; aucun fichier photo ajouté, et l'application apps/web/naxa-portal n'existe pas encore sur main. Aucun lien externe temporaire utilisé dans les maquettes ou le site. À l'implémentation : enregistrer masters, dérivés locaux et registre de droits avec SHA-256, dimensions et crédits ; vérifier les fichiers et les animations avant vert.

## B1 — socle statique (29/11/2026)
Code indépendant sous apps/web/naxa-portal, Node 22 sans dépendance : générateur statique, registre 13 produits/6 métiers, accueil éditorial, routes catalogue/fiches/univers, recherche et Builder déterministe, pages secondaires informatives, 404, navigation et styles responsive sans cartes colorées. Registre des médias avec validation des droits et SHA-256, actuellement vide (DNS réseau toujours inaccessible, aucun fichier photo ajouté). Aperçu volontairement non indexable. Configuration Cloudflare Pages documentée, non activée. Workflow NAXA Portal CI ajouté (build et tests de contrats, artefact statique ; aucun déploiement).
Statut B1 PARTIEL : code déposé, CI à vérifier ; photographies et captures, logo, contenu juridique/commercial, traductions EN/Fulfulde, vérification navigateurs/accessibilité, état des releases et parcours secondaires réels restent ouverts. Pas de ville numérique ni publication. Le catalogue ne prétend pas que les produits sont publiés. B2/B3 partiels uniquement sur les fonctions réellement construites.

### Preuve CI du socle
Commit qualifié ecee9b80768c0b660590d887b13b89511e715554 : [NAXA Portal CI, run 46221791600](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221791600), job static-contracts terminé avec conclusion success ; npm test et upload de l'artefact dist réussis. 30 routes statiques définies et testées, 13 produits, 6 métiers, absence de ville numérique et hotlinks, liens locaux, règles de recommandation et présence des protections statiques. VERT sur ces contrats uniquement. B1 demeure PARTIEL : pas de recette navigateur, contenu photo et commercial non intégré, FR seul, ni déploiement ni modification DNS. L'artefact CI n'est pas un canal officiel de distribution.

## Passe B1/B2/B3 — 29/11/2026
Construction : variantes statiques EN de travail et navigation de langue FR/EN, tarifs GRILLAD (GRD-013/014) et NAXA SECURITY (V1.1), estimation sur plans choisis avec refus de total si inconnus ou chevauchement hôtel/sécurité, préparation locale de demande sans envoi ni stockage serveur, guide d’orientation Academy, états d’accès prudents. CI Chromium 3 tailles et parcours principaux ajoutée ; résultats à constater. Fulfulde non publié faute de traduction relue ; anglais à vérifier. Aucune photo ajoutée (DNS de l’environnement de travail encore bloqué), aucune release ni démo officielle vérifiée. Aucun déploiement. Ville numérique exclue. B1/B2/B3 restent PARTIEL.

CI f625e46d : static-contracts success ; browser failure avant scénarios (Ubuntu 26.04 non supporté par Playwright 1.51.1). Correctif runner Ubuntu 24.04 ; formulaire contact masqué sans JS pour éviter une soumission GET de données personnelles ; titre anglais amélioré. Relance à constater.

## Passe suivante — 29/11/2026
Run 46222143385 : static-contracts et browser success (commit 0284758c). 60 routes FR/EN × 3 dimensions contrôlées. Ajout du choix d'inclure/exclure chaque recommandation, estimation des plans sélectionnés avec cas mensuel/annuel GRILLAD, tests Chromium renforcés. Import durable de la photo documentaire Wouri 4000×2250 préparé via workflow dédié, source Wikimedia Commons Blaizo 237 CC BY-SA 4.0, SHA-1 publié vérifié par script, stockage local et dérivés après succès uniquement. Aucun accès réseau depuis le site ; aucun déploiement. Le résultat d'import et les nouvelles recettes restent à constater. Fulfulde, photos métier et validation artistique encore ouverts.

## Qualification élargie
Runs 46222354505 (import) et 46222354527 (contrats et browser) success ; commit automatique eb78a438 contient le master Wouri et 7 dérivés, mais n'a pas déclenché CI (push GITHUB_TOKEN). Nouvelle CI sur la photo réellement présente, 4 viewports dont 320 px, décodage local, reduced motion, absence de fonds de sections colorés, navigation clavier, alt anglais. Tarifs ZIPPLE et KIOSKO ajoutés à partir des sources canoniques ; 11 offres sourcées en tout. Fil d'Ariane, OpenGraph et légendes de licence cliquables. Deuxième import documentaire CC BY-SA 3.0 préparé. Résultats à vérifier. Fulfulde : aucune ressource FF trouvée dans i18n du dépôt main ; traduction de qualité et relecture à obtenir, ne pas exposer une fausse langue. Contact réel, demos, URLs/APK vérifiés, contenus juridiques, photos métier et validation humaine restent bloquants ; Cloudflare production non autorisée. Ville numérique exclue.

### Import et parcours Academy/FAQ
Run 46222639634 success, commit 9105c498 : 2 masters locaux et 14 variantes ; droits et SHA documentés. Run 46222639651 statique success ; navigateur à constater. Ajout de 13 guides d'orientation par produit en FR/EN (86 routes au total), recherche FAQ, tests associés et vérification du second média. Les guides ne remplacent pas les formations pratiques avec captures et les démonstrations réelles. Nouvelle CI sur le commit comprenant réellement les deux médias. B0-B4 restent partiels tant que les preuves et ressources commerciales manquantes ne sont pas obtenues. Aucun déploiement ni génération d'image.

## Matrice de clôture — 29/11/2026
- Preuve confirmée : [run 46222639651](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222639651), 2/2 jobs success ; log Chromium : 240 contrôles de routes, 4 viewports, recherche, Builder, contact, image locale et reduced motion. Le code de ce run contenait le premier média. Le second média a été importé ensuite (9105c498).
- Dernier commit applicatif ee0df398720b6aa0fdd80e30381f8c67915cb749 : [run 46222746146](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222746146), états observés : browser=in_progress/sans conclusion; static-contracts=completed/success. 86 routes prévues et 344 vérifications de routes à 4 tailles, plus parcours.
| Exigence | Statut et condition de clôture |
|---|---|
| DA-01 à DA-07 | PARTIEL : deux masters HD réencodés sans métadonnées et dérivés locaux ; photos métier et captures réelles, revue humaine et charte/logo définitifs non validés. |
| ORI-01 | VERT sur recherche et navigation précédemment testées ; nouvelle recette à constater. |
| BLD-01 | PARTIEL : recommandations multi-activité, sélection de plans et calcul prouvés ; reste questions détaillées, partage et tarifs non confirmés. |
| CAT-01 à CAT-03 / STR-01 | PARTIEL : 13 fiches et 11 plans sourcés ; URLs commerciales, statut officiel, APK signés, certificats, manifestes et révocation non attestés. |
| EXP-01 | BLOQUÉ : démonstrations applicatives réelles isolées à fournir, aucun faux sandbox. |
| ID-01 | PARTIEL : aucun compte obligatoire ; accès vers applications à qualifier, pas de SSO ajouté. |
| ACA-01 / SUP-01 | PARTIEL : guides d'orientation et FAQ recherchable construits, contact local sans transmission ; tutoriels métier, support réel et routage à fournir. |
| P12 / TEC-08 | BLOQUÉ : mentions légales, CGU et politique définitives, identité juridique et contact officiels à confirmer. |
| TEC-01/04/06/07 | PARTIEL : build, navigateur, responsive et garde-fous de base prouvés ; audit axe/WCAG complet, performance réseau et revue sécurité exhaustive à faire. |
| TEC-05 | PARTIEL : FR/EN de travail, FF absent ; relecture EN/FF et référencement de production à qualifier. |
| TEC-02/03 | BLOQUÉ pour production : aucun déploiement ou modification DNS autorisé distinctement. |
| P14 / CTY-01 / R09 | DIFFÉRÉ : exclu sur décision utilisateur. |
Aucun vert commercial global déclaré. Les photos documentaires ne représentent ni clients ni sièges de NAXA. Aucun service Magnific, aucune image générée, aucun hotlink. Les résultats CI ne remplacent pas les validations de disponibilité, de droits, de contenu ou de production.

## Réalignement visuels / NAXA historique
Décision utilisateur : uniquement visuels métier, ressources des deux dépôts, NAXA autonome inclus. Inventaire main + branches GRILLAD, ZIPPLE, BOOTIK, SERVICES, SECURITY, LOYABLE, WideMeet. NAXA : cahier docs/CAHIER_DES_CHARGES.md v3.7, ERP pharmacie et marketplace ; nouveau secteur santé, 88 routes FR/EN, produit existant conservé sans doublon. 14 assets copiés byte-for-byte (logos/illustrations, provenance et hash Git dans media.json) ; logo NAXA officiel sombre, couvertures pharmacie, GRILLAD et WideMeet, logos historiques. Pas de photo ZIPPLE de branche (empreinte différente du pack approuvé). Droits de diffusion commerciale et logo final à confirmer ; images aux résolutions natives, pas UHD artificiel. Retrait des 2 paysages/institutions et de l'ancien import auto. Aucun changement du dépôt NAXA, pas de déploiement. CI relancée ; résultat à vérifier. 

## Passe de qualification suivante
Run 46223265853, f2ddbb9 : 2/2 jobs success, 352 routes/tailles contrôlées (88 × 4). Extension : synonymes et filtre métier, besoins complémentaires Builder, sites/effectif, différenciation options, récapitulatif local sans données personnelles, canonical/hreflang/sitemap préparés (noindex maintenu), serveur de recette avec les vrais headers Pages, contrôle 404 HTTP, axe sur dix routes et budget transfert. Aucune nouvelle photo, ni lien externe produit non qualifié. CI nouvelle à constater. Les données de publication (droits visuels, releases, support, juridique, FF) restent à confirmer; aucune production autorisée.

## Clôture de la passe précédente et nouvelle qualification
Run 46223587502, f5191bb : 2/2 jobs success ; 352 contrôles routes/tailles ; axe dix routes, zéro violation relevée, transfert ressources 183033 octets (sans document HTML), headers et 404 prouvés en local. Nouvelle passe : périmètres métier différenciés des 13 produits, compléments Academy, information confidentialité factuelle (pas une politique juridique approuvée), registre signé d'admission Web/APK avec refus par défaut et tests négatifs ; aucune clé/manifest commercial ni APK inscrit. 90 routes prévues ; audit axe étendu à toutes les routes, budget inclut HTML. Pas de déploiement, pas de visuel nouveau. Réserves produit, juridique, FF, démos et support restent ouvertes. CI à constater.

### Assistance du produit historique
Sources NAXA main : src/lib/contact-naxa.ts, docs/legal/CGU-NAXA.md v1.0 05/11/2026 et politique de confidentialité. Réutilisation des liens documentés naxa.home@gmail.com et WhatsApp +237681972237, exclusivement pour le produit NAXA pharmacie/santé, sans transmission automatique du formulaire ni données médicales. Ne vaut pas validation de canal support transversal, ni test de réponse humaine. Les textes juridiques NAXA pharmacie ne sont pas copiés comme CGU du portail général. CI relancée.

### Preuves vérifiées — dernière passe
[Run 46224044465](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224044465), SHA 1042cd7ee39f10e1b9c85a500af581bae558788a : 2/2 jobs success ; log Chromium 360 contrôles (90 routes × 4 viewports), axe toutes routes sans violation sur les règles activées, 194759 octets de transfert (HTML et ressources mesurés localement), headers et 404 OK. Le test axe automatisé ne vaut pas conformité WCAG exhaustive ; la mesure locale ne vaut pas mesure LCP/INP terrain. [Run 46224141383](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224141383), SHA 2523eebfbf9083f067e647c210d62a506f1ab814, après raccordement assistance NAXA : static-contracts=completed/success; browser=in_progress/sans conclusion. Restent bloquants pour publication globale : FF relu, accès Web/APK réellement approuvés et inscrits au registre, démos authentiques, support transversal qualifié, droits des images et validation artistique, identité et textes juridiques définitifs, autorisation et smoke de déploiement Cloudflare. Ville numérique exclue. Ne pas présenter les contrats de sécurité du registre comme une vérification d'APK réel.

## Passe suivante — guides et garde de publication
Run 46224141383, SHA 2523eeb : 2/2 jobs success (assistance NAXA). Ajout de 13 conseils de préparation spécifiques FR/EN, recherche Academy, sélection du produit dans le formulaire local, Builder non soumis sans JS, traduction du fil de rubrique composé. Ajout d'un contrôle explicite npm run check:publication avec registre de preuves (non renseigné volontairement, ne déploie rien). README réaligné sur 90 routes, 14 médias et restrictions actuelles. Recettes relancées. Le contrôle publication doit rester non vert tant que les preuves externes ne sont pas acquises ; aucun élargissement ni déploiement.

## Présentation institutionnelle — Qui sommes-nous ?
CI précédente 46224445570 : 2/2 jobs, 17/17 contrats, 360 contrôles Chromium, axe sur 90 routes sans violation détectée, transfert 200551 octets. L'utilisateur a créé la preview https://naxa-portal.pages.dev/ ; neuf pages consultées avec succès, pas de qualification interactive Cloudflare intégrale. À sa demande : libellé Qui sommes-nous ? et présentation institutionnelle enrichie FR/EN sur /groupe/, liens depuis accueil/header/footer, mission, vision, engagements et écosystème. Rédaction éditoriale proposée, sans identité légale ni chiffres inventés. Tests ajoutés, nouvelle CI à constater. Aucun nouveau média ni changement DNS ou publication commerciale.

## Direction hybride validée
CI 46225724740 : 2/2 verts. Ajout widget jaune pulsant, panneau assistance honnête (chat direct non connecté), FR/EN, pause persistante et reduced motion, animations page/scroll sans contenu masqué, six visuels repris byte-for-byte des deux dépôts (20 médias), galerie produit, academy et accueil. Dimensions intrinsèques dérivées des octets. Aucun écran simulé, aucune nouvelle génération, aucun hotlink ni carte colorée. Branche de qualification isolée pour respecter l'ordre CI puis mise à jour de la preview existante ; aucun changement DNS. Droits commerciaux, intégration livechat réelle et autres réserves restent ouverts.

## Support central entreprise — raccordement partiel vérifiable
Audit branche work/naxa-control-20261128 (5c7c103) : console centrale authentifiée/MFA, registre famille_core.support_tickets, provisionnement et livechat réels non qualifiés. NAXA historique : support_naxa authentifié, ne pas contourner RLS ni réutiliser le chat pharmacie. Pont Services candidat non déployé. support.naxa.cm non vérifié accessible. Canal central précédemment retenu support@naxa.cm (contact@naxa.cm pour partenariats) : formulaire de préparation et ouverture mailto explicitement déclenchée, 13 produits, aucun envoi serveur ou ticket fictif ; livraison e-mail non testée. Widget ne pointe plus vers assistance pharmacie ; celle-ci demeure uniquement sur sa fiche/assistance produit. Pas de nouvelle base ni changement RLS, aucun déploiement/migration. Correction du run 46226823762 : locator strict sur trois images GRILLAD, contrôler chaque image au lieu d'une seule. Nouvelle CI à constater. Le vrai livechat bidirectionnel reste bloqué par l'absence d'un endpoint public qualifié et d'agents centraux provisionnés.


## Correction du budget de transfert — 29/11
Run 46227216341 : static-contracts vert, browser en échec (1 674 974 octets > 750 Kio). Les logos de galerie sont désormais chargés paresseusement, avec dimensions intrinsèques, sans modifier les images originales. Recette de décodage après défilement ajoutée. Budget inchangé; nouvelle CI à constater. Livechat réel et déploiement toujours non qualifiés.

Run 46231064932 : navigateur encore rouge, transfert 1 675 397 octets. Le lazy loading natif ne suffit pas. Déclenchement explicite à 120px de la fenêtre, indépendamment des préférences de mouvement, fallback sans JavaScript et test de décodage après défilement. Budget toujours inchangé. Nouvelle CI à constater.

Run 46231268804 : contrats verts; Chromium bloqué par waitForFunction et la CSP stricte. Remplacement par attente de locators Playwright (sans unsafe-eval), budget inchangé, nouvelle CI à constater.

## Raccordement bidirectionnel — candidat
Passerelle Cloudflare Pages /api/livechat, même origine, corps limité, whitelist produits, secret serveur uniquement, empreinte HMAC d'adresse pour quota SQL atomique. Widget: disponibilité vérifiée, historique et réponse par polling 5 s, identifiants idempotents et session navigateur, jamais d'envoi annoncé sans confirmation. Email reste accessible. Tests de contrat passerelle avec transport simulé; SQL sur branche CONTROL distincte. Activation refusée par défaut. Restent intégration avec base hébergée, provisionnement agent, secrets Cloudflare, qualification E2E réelle, politique de rétention et smoke avant publication.

## Preuves de qualification du 29 novembre 2026
- Portail 815e57a9, run [46232139767](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46232139767): 2/2 jobs verts, contrats de passerelle et recettes navigateur.
- CONTROL 2cb2c436, run [46232313356](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46232313356): 2/2 jobs verts, SQL et Web. Log confirme visiteur -> PostgreSQL réel isolé -> interface agent -> réponse visiteur -> persistance après reload. Auth et transport HTTP vers SQL sont des adaptateurs de recette, non une qualification Supabase Auth/PostgREST hébergée.
- Portail précédent run 46231914266 : 360 contrôles responsive, audit axe, transfert initial 266330 octets, widget/pause/scroll/keyboard verts. Pas de baisse du budget ni des visuels.
- Inspection de FAMILLE-NAXA hébergé: tables naxa_control_private.operators et chat_threads absentes. 10 applications centrales, 0 actives à l'inspection. Aucun changement de production, aucun compte créé, aucune activation Cloudflare. Reste: qualification sur instance hébergée, agents nominatifs avec MFA, configuration des secrets et accès de déploiement, rétention/purge validée, smoke réel avant ouverture. La CI verte ne vaut pas disponibilité commerciale.

## Préparation déploiement de test — 29 novembre
Migration hébergée FAMILLE-NAXA 20261129063049 `naxa_control_support_preview_qualified` appliquée avec succès (3 drafts qualifiés: CONTROL, chat, quotas). Vérification: 6 tables privées RLS, aucune lecture directe anon/authenticated, 6 RPC publiques security invoker sans EXECUTE anon; RPC visiteur et quota réservées au service_role. Recette SQL hébergée transactionnelle HOSTED_SQL_SMOKE_PASS: création/rejeu idempotent/lecture, mauvais jeton refusé, rôle agent non provisionné refusé, quota serveur. Rollback confirmé: 0 conversation, 0 message, 0 quota, 0 opérateur. Advisor sécurité: INFO RLS sans policy sur tables privées volontairement fermées, aucune politique d'accès direct ajoutée. Ne vaut pas validation Auth/MFA agent ou appel PostgREST réel. Preview Cloudflare: accès interactif non connecté, aucune nouvelle publication confirmée; activation publique du chat non effectuée. Pas de modification DNS ni frais approuvés ou engagés. Prochain prérequis: accès Cloudflare, déploiement branche test, secrets serveur, compte agent nominatif MFA, smoke hébergé et rétention validée.

## Qualification complémentaire — 29 novembre
HOSTED_SUPPORT_ROUNDTRIP_ROLE_ISOLATION_PASS: visiteur, réponse support et retour visiteur sur la base hébergée; rejet finance/admin/non-opérateur/AAL1/session invalide, isolation entre conversations et rejeu idempotent. Données Auth et claims de test transactionnels, rollback; pas une authentification réelle. Premier enrôlement TOTP des opérateurs autorisés: campagne [46236885495](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236885495), SHA 0102e0c7, 2/2 jobs verts Web et SQL/E2E. Migration hébergée 20261129071323 `naxa_control_first_login_mfa_gate` appliquée et HOSTED_MFA_ENROLLMENT_GATE_PASS confirmé: seul opérateur actif AAL1 avec session valide autorisé à commencer le MFA, AAL1 ne donne pas accès au tableau de bord, utilisateur ordinaire refusé. Advisor sécurité sur ce périmètre: INFO RLS sans policy volontaire (tables privées fermées). Aucun compte nominatif autorisé identifié, aucun opérateur réel créé; accès Cloudflare toujours non connecté, publication non effectuée. Activation publique et smoke Auth/HTTP/Cloudflare restent à prouver; politique de conservation à valider avant publication commerciale. Aucun changement DNS ni frais engagés.

## Recette Cloudflare reprise de NAXA SERVICES — 29 novembre 2026
Le check officiel Cloudflare app id 85455 sur 815e57a9d87a6424a779cd58c0928408f5d5a8df est SUCCESS: https://a691e570.naxa-portal.pages.dev (preview immuable). Workflow de comparaison inspiré du préflight Services, commit fc89b0a, run [46238883137](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46238883137) SUCCESS: 118/118 fichiers servis strictement identiques au build, en-têtes noindex/CSP et 404 vérifiés, widget Chromium en ligne PASS. GET /api/livechat HTTP 503 available=false, repli e-mail vérifié; aucun envoi réel. Donc déploiement de test et recette du portail hébergé verts; activation du chat et recette commerciale de conversation réelle NON VERTES. Pas de modification DNS ni du déploiement stable, pas de dépenses. Console NAXA CONTROL distincte à héberger; ne pas l'exposer dans le portail public. Le premier agent nécessite Auth Admin officiel, secret de passerelle côté Cloudflare et recette réelle; aucune clé privée dans Git. NAXA SERVICES fournit un modèle de provisionnement et replay, pas un compte hébergé utilisable.

## Direction motion inspirée de Suitch — 29 novembre 2026
Inspection navigateur publique suitch.tech : grande illustration, hiérarchie simple, carrousel de logos auto-cyclant; parallaxe et reveal complexe non confirmés. Adaptation originale NAXA : galerie logos existants transformée en scroll-snap natif avec commandes FR/EN, pause locale, suspension au focus/survol/intersection/onglet masqué et reduced-motion, pas de clone ni média Suitch. Entrée texte séquencée, reveal photo, hover discret, sans carte colorée ni changement contenu/widget/API. Toutes les animations restent suspendables par le contrôle global existant. 90 routes et recettes de motion/navigation/reduced-motion à requalifier. Aucune promotion volontaire du domaine stable; intégration GitHub Pages existante peut produire une preview automatique.

Première CI 46239591692 : contrats verts, 360 contrôles responsive et axe verts, transfert 277408 octets. Recette motion échoue sur le retour à la première position du carrousel; correction des positions de snap à partir des offsets réels et de scroll-padding, test pause/reprise automatique renforcé. Nouvelle CI obligatoire.

## Direction artistique éditoriale — 29 novembre
Décision utilisateur : autoriser les interfaces colorées si utiles, conserver l'interdiction des cartes génériques façon IA. Direction retenue : deux grandes bandes continues sur accueil (vert forêt de marque dérivé pour le hero, jaune doux pour Composer), titres institutionnels Qui sommes-nous et Contact reprennent ces deux tons; catalogue, produits, tarifs, FAQ et lignes métiers restent sobres sur blanc; pied de page gris-vert très léger. Contrastes explicites, contours focus et images originales préservés. Aucun changement texte, route, API, logo, média ou widget. La CI précédente 46239737579 a réussi après correction du snap; nouvelle recette de design remplace l'interdiction devenue obsolète de tout fond coloré par des assertions précises de zones autorisées, surfaces continues sans ombre/rayon, et absence de cartes colorées dans les listes. Matrice responsive/axe/motion inchangée. Nouvelle qualification obligatoire; aucune promotion manuelle production.
