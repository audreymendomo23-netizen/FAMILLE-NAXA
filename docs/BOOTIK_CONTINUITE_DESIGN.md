# BOOTIK — Document de continuité Design UI/UX
Version : D0.5 — 3 décembre 2026 (Africa/Douala)
Statut : accueil public Web/PWA refondu et publié dans GitHub sur mandat propriétaire ; qualification et validation visuelle/production à distinguer (voir dernier checkpoint §8).
Périmètre exclusif : BOOTIK Web/PWA et Android natif. Référence métier : [BOOTIK_CONTINUITE.md](BOOTIK_CONTINUITE.md), cahier V1.1 et arbitrages postérieurs, notamment BK-PAY-20261201. Ce document ne modifie aucun arbitrage métier.

## 1. Baseline technique et visuelle
- Branche : work/bootik-n0-20261126 ; baseline de code observée : d598c9bb2d05c2ab959de90b6799937e7434fd59 (restauration du patch paiement, non requalifiée).
- Dernière qualification positive documentée : 1a455291, run 46193377285, 5/5, 28 novembre ; ne vaut ni qualification du HEAD ni validation du design ou du déploiement.
- Web : React 18 / Vite 5, apps/web/bootik/src/main.tsx, bootik.css ; composants métier séparés. Logo actuel : apps/web/bootik/public/bootik-logo.jpg. PWA : public/manifest.webmanifest, public/sw.js.
- Palette existante constatée dans bootik.css : bleu #052163, orange #FC7820, fond #F4F6FB. Ce constat n'est pas un arbitrage de nouvelle identité visuelle. Logo JPEG à auditer avant proposition PNG transparent.
- UI actuelle : conteneur max 1100 px, header logo et texte, articles arrondis, navigation par ancres Mon espace / Caisse et ventes / Stock et achats / Sécurité et abonnement / Assistance, règles mobiles à 480 px. Ne pas confondre description CSS et audit visuel exécuté.
- Android : apps/android/bootik, natif Kotlin/Compose. Audit écran par écran restant.
- Deux univers distincts, 14 profils détaillants et 8 distributeurs ; accès, données, rôles et offres inchangés.

## 2. Configuration Cloudflare Pages — proposition à saisir
Sources : package.json à la racine (workspaces), apps/web/bootik/package.json, vite.config.ts et .github/workflows/bootik-n0.yml.
| Champ | Valeur |
|---|---|
| Project name | bootik (proposé, disponibilité à vérifier) |
| Repository | audreymendomo23-netizen/FAMILLE-NAXA |
| Production branch | work/bootik-n0-20261126 (proposé, ne pas fusionner main) |
| Framework preset | None (choix confirmé par le propriétaire ; build Vite via commande personnalisée) |
| Root directory | racine du dépôt / (laisser vide si l'interface Cloudflare le demande) |
| Build command | npm run build --workspace @famille/bootik-web |
| Build output directory | apps/web/bootik/dist |
| Node | NODE_VERSION=22 |
| Public API URL | VITE_BOOTIK_API_URL = URL HTTPS réelle du backend BOOTIK, non attestée |
| Domaine Pages | bootik.pages.dev, sous réserve de disponibilité |
| Domaine personnalisé | bootik.naxa.cm, proposé ; DNS et rattachement à vérifier |

La CI utilise npm install --workspace @famille/bootik-web --include-workspace-root=false --ignore-scripts avant npm run build --workspace @famille/bootik-web. Si l'installation automatique Cloudflare échoue, vérifier d'abord la racine et la résolution des workspaces, puis reproduire explicitement cette commande d'installation en préfixe du build. Ne pas placer de secrets dans VITE_* ; le backend Node/PostgreSQL n'est pas hébergé par le seul build statique Pages. VITE_BOOTIK_API_URL vide initialise une chaîne vide dans main.tsx ; session.mjs refuse la connexion et les requêtes autorisées sans URL HTTPS explicite. Aucun routage API de production n'est attesté. Pas d'URL fictive, pas de migration Supabase, pas de déploiement ni de changement DNS réalisés sur cette passe. Contrôler accessibilité et protection de l'environnement de prévisualisation avant mise en public.

## 3. Règles du chantier design
- Priorité mobile et usage opérationnel (boutique, caisse, stock, réseau commercial), lisibilité sur petit écran et interactions tactiles.
- Identité professionnelle, cohérente avec la famille NAXA mais spécifique à BOOTIK. Direction graphique, slogan, photos, typographie, logo, animations et footer soumis à validation propriétaire ; ne pas importer implicitement le design d'une autre application.
- Préserver les 22 profils, les rôles, toutes les actions et règles métier, l'isolation des univers, les parcours auth, essai, abonnement, paiements, stocks et offline. Pas de suppression de fonctionnalités sous prétexte de refonte.
- Accessibilité : contraste, focus clavier, taille tactile, labels explicites, états de chargement/erreur/vide, scroll et responsive ; FR/EN/Fulfulde selon périmètre approuvé. Réduire les animations si préférence système.
- Réutiliser composants et assets existants après audit ; aucune modification des packages partagés ni des autres applications sans mandat distinct. Pas d'ajout payant sans accord.
- Qualifier les modifications sur les parcours existants (pas de nouveaux dénominateurs de recette). Preuves visuelles sur mobile et desktop et non-régression des contrôles métier. Pas de vert global déduit d'un build.
- Chaque décision validée : date, écran, demande, état avant/après, fichiers, commit, preuve, réserves. Ne pas déployer sur main ou production sans autorisation explicite.

## 4. Ordre de travail proposé, non encore validé
| ID | Chantier | Statut |
|---|---|---|
| D0 | Créer continuité design ; relever configuration Pages | Documenté ; console et déploiement non vérifiés |
| D1 | Audit visuel page d'accueil/connexion, deux univers, logo, assets | Audit statique de séparation réalisé ; rendu Cloudflare, assets et Android à vérifier |
| D2 | Proposition direction artistique (logo, couleurs, typographie, photos, footer) | Photo fournie et inspiration LOYABLE appliquées ; validation visuelle finale ouverte |
| D3 | Refonte accueil/connexion et onboarding Web/PWA | Accueil, connexion, récupération et offres implémentés ; onboarding existant préservé ; qualification §8 |
| D4 | Refonte navigation et tableau de bord selon profil | À arbitrer |
| D5 | Refonte écrans métier et états UI, Android et Web | À arbitrer |
| D6 | Vérification responsive, accessibilité, cohérence et non-régression | À exécuter après modifications |

## 5. Journal des décisions
- 03/12/2026 : propriétaire demande un document de continuité design indépendant et ouvre le chantier BOOTIK exclusivement. Commencer par les informations de configuration Cloudflare. Aucun nouveau design validé. Cette création documentaire n'autorise pas de déploiement ou de changement de code.

## 6. Audit D1 — séparation des interfaces Web (03/12/2026)
Signalement propriétaire : des éléments de plusieurs pages apparaissent sur la page d'accueil. Constat confirmé par lecture de apps/web/bootik/src/main.tsx (L3–12), domain.mjs, FirstUse.tsx, SecurityPanel.tsx, MasterPanel.tsx, CashPanel.tsx, SalesPanel.tsx, PaymentPanel.tsx, EngagementPanel.tsx.
- Sans session : le même main rend le formulaire Connexion (langues FR/EN/Fulfulde, identifiant, mot de passe, récupération), Offres BOOTIK (univers, plan, durée, prix, essai), Profils métier (14 ou 8 selon le sélecteur) et Modules en construction (14 intitulés). Les deux dernières sections ne sont conditionnées ni par la session ni par un écran. Aucune exposition de données privées authentifiées constatée sur cette seule lecture ; incohérence de navigation et présentation publique de capacités non intégralement qualifiées.
- Avec session, après première connexion : la rubrique Connexion contient désormais le site actif, la déconnexion, le changement de mot de passe ; Offres reste présent y compris pour staff (activation d'essai désactivée, PaymentPanel retourne null pour staff). Équipe du site hors staff ; sécurité, présence, caisse, stocks/ventes et paiement sont montés sur le même écran avec assistance. MasterPanel agrège catalogue/tiers, achats, finance, pilotage, CRM, crédit, retours, fidélité, RH et engagement. SalesPanel mêle vente, synchronisation et stocks ; ne pas dupliquer les écritures ni supprimer la vente offline.
- Les 5 liens #overview, #cash, #stock, #security, #assistance sont des ancres, pas des pages ; ils déplacent le scroll mais ne séparent pas les composants. La première connexion et le changement obligatoire de mot de passe ont déjà des retours conditionnels séparés : préserver ces barrières.
- Recommandation à valider : accueil public focalisé (logo, message, connexion/accès, langues, liens vers offres et aide), récupération dédiée, offres publiques séparées si souhaitées, espaces authentifiés avec écran par rubrique selon univers/rôle/site, abonnement et paiement réservés aux rôles autorisés, profil et sécurité distincts. Retirer seulement le catalogue interne 'Modules en construction' de l'accueil, conserver ses références et composants. Ne pas décider de nouveau branding, de nouveaux tarifs ou de fonctionnalité non approuvée.
- Préserver le contexte session/site, le panier, la file offline et ses conflits, les intentions de paiement et l'identifiant de demande lors des changements d'écran ; ne jamais contourner les autorisations serveur, ne pas transformer un brouillon ou une preuve déclarée en opération confirmée. La CI browser.test.mjs attend actuellement cinq liens et ancres : adapter la vérification à la navigation réelle sans supprimer les assertions métier ni créer de nouveau dénominateur de recettes. Prévoir contrôle direct/rechargement de page, retour navigateur, déconnexion et rôles.
- Cloudflare : propriétaire indique preset None et URL HTTPS serveur inconnue ; ne pas inventer de valeur VITE_BOOTIK_API_URL. Accueil statique possible après build ; authentification non testable sur production sans backend.
Statut : audit statique réalisé, aucun changement de code UI/métier, aucun test ni rendu distant exécuté, aucune validation de design ou de déploiement. Refonte en attente d'arbitrage.

## 7. D1/D3 — refonte accueil public, 03/12/2026
Mandat : appliquer les corrections puis déployer sur Cloudflare. Photo ajoutée par propriétaire au commit 9806435dd798e6cb62c66220abe9d46d9b13bbd2 : apps/web/bootik/public/vecteezy_cctv-security-camera_1384453.jpg, utilisée sans réencodage. Références lues en lecture seule : LOYABLE main.tsx, tenant-workspace.css, owner-login.css et marketplace.css (branche work/loyable-capitalisation-20261129). Reprise des principes : photo pleine page, panneau central carré et translucide, langues, footer tripartite et séparation connexion/récupération/offres. Palette BOOTIK préservée. Logo BOOTIK JPEG existant conservé ; logo NAXA PNG repris du blob 35bcabde901a60c7e92f44e9003fb22a1e722007 sans modifier LOYABLE. Slogan proposé : Votre commerce, en toute maîtrise. Le détail tarifs/profils est accessible via l'écran Offres ; la liste interne des modules n'est plus rendue. Les actions métier, tarifs, session, onboarding, droits et panneaux authentifiés restent inchangés ; séparation des rubriques authentifiées à poursuivre D4. Les assertions de séparation publique, récupération, offres et chargement photo complètent la recette Chromium existante ; aucune recette exécutée à la rédaction de ce point. Publication par push sur la branche Pages désignée ; console et résultat Cloudflare à vérifier, aucune URL backend inventée. Le visuel CCTV est celui explicitement déposé, sans validation visuelle de son contenu. Pas de changement Android ni des autres apps.

## 8. Checkpoint de livraison design — 03/12/2026
Révision applicative : [288e3e0](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/288e3e0f4b3e7712bcf29672d0919e6c3a9601f7), branche exclusive work/bootik-n0-20261126. Le présent checkpoint prévaut sur les constats historiques contradictoires des §1, 4, 6 et 7. Aucun changement métier ni Android. 

### État attesté
- Refonte publique committée : fond photographique fourni, panneau carré translucide, logo BOOTIK JPEG conservé, footer BOOTIK/copyright/NAXA PNG, sélecteur FR/EN/Fulfulde, responsive CSS, écrans publics connexion/récupération/offres séparés ; liste technique des modules retirée du rendu. Slogan choisi en proposition : « Votre commerce, en toute maîtrise. » ; aucun nouveau tarif.
- [Cloudflare Pages BOOTIK](https://dash.cloudflare.com/?to=/d36bf94078c26b43b0a70df395b601b6/pages/view/bootik/8b444d22-a5d1-4622-b8a4-a71a6a123779) : in_progress pour la révision 288e3e0. URL de prévisualisation non attestée par ce contrôle. Adresse cible https://bootik.pages.dev ; rendu réel non inspecté, ne pas déclarer validation visuelle ni disponibilité production par simple push.
- [Recette GitHub](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47057070308) : 4/5 jobs au vert au contrôle.
- android-device : in_progress
- contracts : success
- android : success
- jobly-inventory : success
- web : success
- Effet du monorepo : checks Cloudflare de projets tiers également déclenchés par ce push : loyable (failure), naxa-portal (failure), widemeet (failure), grillad (failure), famille-naxa (failure), naxa-zipple (success). Aucun fichier de ces projets modifié ; ne pas intervenir sur eux. Recommander un filtrage des branches/chemins de prévisualisation dans la console Cloudflare pour éviter ces builds parasites ; configuration non modifiée ici.

### Réserves et reprise
- Vérifier le résultat final Cloudflare et la CI restante sur la révision applicative, puis contrôler le rendu desktop/mobile (image, lisibilité, centrage, scroll, footer, langues). Pas de capture/rendu distant vérifié ; ne pas déclarer D3 totalement vert.
- Le logo BOOTIK reste JPEG ; version PNG transparente à arbitrer. Traductions intégrales des offres et statuts non attestées. L'URL HTTPS du backend reste inconnue ; ne pas renseigner une valeur fictive ni déclarer authentification réelle opérationnelle.
- D4 : séparation des rubriques authentifiées et navigation réelle, préserver droits, site, session, états de caisse et file offline. D5/D6 : interfaces métier, Android natif et qualification visuelle cumulative. Ne pas élargir le mandat sans décision propriétaire.
- Cette passe ne modifie que ce document, pas le code. Le statut enregistré concerne le commit applicatif référencé, pas une éventuelle reconstruction Cloudflare liée à la mise à jour documentaire.

## 9. D4 — séparation des rubriques authentifiées (03/12/2026)
Mandat CTO : BOOTIK exclusivement. Baseline b3de9f2ece47c0fd1554c074d43a96e2e45bf5f5. D3 : déploiement Cloudflare SUCCESS pour 288e3e0, aperçu attesté https://8b444d22.bootik-d7k.pages.dev ; validation visuelle humaine encore ouverte.
- Navigation par fragment avec historique et retour navigateur, route inconnue ou non autorisée ramenée au tableau de bord. Barre latérale desktop, navigation horizontale mobile, site actif dans l'en-tête. Douze rubriques responsables : tableau de bord, caisse, stock, catalogue, achats, clients, finances, équipe, abonnement, sécurité, assistance, profil. Staff : pas de catalogue/achats/clients/finance administratifs ni activation ou paiement d'abonnement ; vérification des droits conservée. Autorisations serveur inchangées.
- Panneaux conservés montés, masqués hors rubrique ; MasterPanel conserve l'état d'activité et sépare ses sous-panneaux. Panier, intentions et file offline ne sont pas recréés par navigation. Clés de périmètre existantes conservées. Écrans publics, récupération, première connexion, API, règles métier, Android et autres applications inchangés.
- Recette Chromium existante adaptée : navigation explicite, visibilité exclusive, retour navigateur avec panier conservé, intention conservée après navigation, rechargement et file offline ; assertions métier maintenues. Résultat CI/Cloudflare à vérifier sur le commit applicatif. Pas de nouvelle recette autonome.
- Limites : panneaux d'une même rubrique peuvent cohabiter (ex. caisse/retours) ; D5 traitera formulaires et traductions. URL API non attestée. Prévisualisations parasites du monorepo possibles ; aucune intervention sur projets tiers. Pas de validation visuelle ou opérationnelle présumée.

## 10. D4 qualifié et D3.1 — harmonisation accueil avec LOYABLE (03/12/2026)
- D4 : révision b29f2a80ef1913439d0e3dbadc5725f3b04ea1f1 ; [run 47058504506](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47058504506) 5/5 SUCCESS (contracts, web, android, android-device, jobly-inventory). Cloudflare Pages BOOTIK SUCCESS, aperçu attesté https://3d2cd313.bootik-d7k.pages.dev. Ce statut ne garantit pas la qualification du prochain commit ni l'authentification hébergée.
- Audit comparatif code LOYABLE : marketplace éditorial/annonces, propriétaire et locataire sur fond photographique, panneau carré à 70 % d'opacité / flou 36 px, champs avec pictogrammes, bascule thème, textes flottants et footer sans bande blanche. BOOTIK auparavant : voile 24 %, panneau 89 % / flou 10 px, mot de passe à bouton séparé, footer opaque, pas de bascule thème ni textes mobiles.
- D3.1 applique la direction des espaces d'accès : suppression du voile global, conservation exacte de la photo utilisateur, panneau 70 % clair / 82 % sombre avec flou limité au panneau, champs 54 px, pictogrammes, visibilité du mot de passe dans le champ, bascule thème local public, footer transparent. Textes éditoriaux FR/EN toutes les 6 s, alternance de côté sans chevauchement ; sur mobile sous le panneau, arrêt rotation si préférence de mouvement réduit ou onglet masqué. Fulfulde : textes flottants omis en attente de traduction vérifiée ; accès et langues existants préservés. Logo BOOTIK JPEG conservé, PNG non fourni ; aucun ajout arabe, marketplace, annonces, mémorisation d'accès, FAQ publique ni API fictive. Aucun changement d'espace authentifié, de tarifs, de droits, de backend ou Android.
- Recette existante Chromium enrichie des assertions thème, bascule visibilité mot de passe et largeur mobile ; résultat de la nouvelle révision à vérifier. D5 et validation visuelle du rendu restent ouverts. Publication sur branche exclusive BOOTIK ; préviews parasites monorepo possibles, sans modification des projets tiers.

## 11. D3.2 — identité, densité et langues de l'accueil (03/12/2026)
- Baseline 83122149ca9ef7bcdde5820448c37448baa05814 : 5/5 CI SUCCESS, Cloudflare SUCCESS ; aperçu https://8b0e458c.bootik-d7k.pages.dev.
- Mandat propriétaire : compléter « Prenez la … sur votre activité », supprimer le fond du logo BOOTIK, PNG, corriger langues avec arabe, resserrer panneau, transparence 80 %. Choix retenu : « Prenez la main sur votre activité. » ; 340 px maximum desktop (320 mobile), fond alpha .20 en clair et sombre, textes/champs non affectés, flou limité au panneau conservé. Photo inchangée. Accessibilité : fallback opaque si transparence réduite ou flou non supporté.
- Logo : génération déterministe locale au build/dev à partir du JPEG original conservé, PNG RGBA détourage du blanc et recadrage, aucune modification artistique du symbole. Dépendances de développement limitées au workspace BOOTIK (jpeg-js 0.4.4/pngjs 7.0.0) ; pas de service externe ni dépense. Le fichier PNG est généré dans public puis livré dans dist, non stocké initialement dans Git ; page publique et footer l'utilisent, SW v3 le met en cache. Les références historiques JPEG des écrans internes sont conservées hors périmètre. Contrôle alpha ajouté à la recette existante.
- FR/EN/Fulfulde/arabe de l'accueil, offres, profils, récupération, messages publics et textes rotatifs ; direction RTL en arabe, direction footer stable, option de langue arabe conservée dans profil. Traduction des écrans internes non incluse ; validation linguistique Fulfulde par locuteur requise. Recette navigateur enrichie : quatre langues, RTL, PNG alpha, thème et parcours existants conservés. Nouvelle révision à qualifier ; aucune validation de production ou backend présumée.


## 08/12/2026 — D4 : mandat fondateur de refonte structurelle par profil et rôle
Rôle Principal ERP UX Architect & Lead Cross-Platform Engineer. Base 9cc0bda9, branche BOOTIK existante (main ne contient qu'un prototype). Constat : Web possède 12 routes à hash mais menu et accueil largement communs ; MasterPanel mélange des éléments par site et par activité ; SalesPanel contient vente, stock et outbox ; Android BootikConnectedScreen conserve cinq ancres de défilement et BootikMasterPanel agrège tous les modules. Le contrat session n'expose que promoteur/manager/staff et les sites ; les activités autorisées sont récupérables via operation activities (id, display_name, profile_code, universe_code), et les fonctions fines ne sont pas encore attestées dans le contrat client. Ne pas inventer de droits. Le dashboard historique est agrégé par site, pas par activité. Lot Web candidat : politique de navigation centralisée, ordre et accueil par rôle, groupes de menus distincts, libellé Mes droits pour staff sans supprimer la consultation existante, aperçu des activités retournées par le serveur classées par univers (14/8), intitulé explicite de l'indicateur agrégé. Conservation des routes, panels montés, contrats d'écriture et clés offline. Tests unitaires ajoutés au banc client. Ne pas déclarer CI ou déploiement réussi avant preuve. Aucun changement Android ni backend dans ce lot ; le signalement de photo dans abonnement n'est pas reproduit dans les fichiers lus. Reste D4B : fonction fine et permissions réelles, sélection activité active commune à tous les panels (ne pas afficher des KPI agrégés comme spécifiques), dashboards des 22 profils, séparer vente offline/stock/synchronisation sans casser la file, compte/photo, abonnement et sécurité, Android RC : navigation native 4 destinations + tiroir, conserver brouillons, paniers et opérations en cours ; tests multi-rôles, activités, retour/refresh, accès directs, hors ligne, responsive, production distincte. Aucun changement de tarifs, droits serveur, données réelles, Identity V2 ou autre application. CF-Pages-Skip, aucune demande explicite de publication dans ce mandat. Statut PARTIEL, refonte ouverte.
