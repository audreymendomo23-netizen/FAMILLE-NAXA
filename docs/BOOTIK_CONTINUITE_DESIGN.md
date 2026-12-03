# BOOTIK — Document de continuité Design UI/UX
Version : D0.1 — 3 décembre 2026 (Africa/Douala)
Statut : chantier design ouvert sur mandat propriétaire ; aucun nouveau design approuvé ni implémenté à cette date.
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
| Framework preset | Vite |
| Root directory | racine du dépôt / (laisser vide si l'interface Cloudflare le demande) |
| Build command | npm run build --workspace @famille/bootik-web |
| Build output directory | apps/web/bootik/dist |
| Node | NODE_VERSION=22 |
| Public API URL | VITE_BOOTIK_API_URL = URL HTTPS réelle du backend BOOTIK, non attestée |
| Domaine Pages | bootik.pages.dev, sous réserve de disponibilité |
| Domaine personnalisé | bootik.naxa.cm, proposé ; DNS et rattachement à vérifier |

La CI utilise npm install --workspace @famille/bootik-web --include-workspace-root=false --ignore-scripts avant npm run build --workspace @famille/bootik-web. Si l'installation automatique Cloudflare échoue, vérifier d'abord la racine et la résolution des workspaces, puis reproduire explicitement cette commande d'installation en préfixe du build. Ne pas placer de secrets dans VITE_* ; le backend Node/PostgreSQL n'est pas hébergé par le seul build statique Pages. VITE_BOOTIK_API_URL vide utilise une URL relative dans le code ; aucun routage API de production n'est attesté. Pas d'URL fictive, pas de migration Supabase, pas de déploiement ni de changement DNS réalisés sur cette passe. Contrôler accessibilité et protection de l'environnement de prévisualisation avant mise en public.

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
| D1 | Audit visuel page d'accueil/connexion, deux univers, logo, assets | Ouvert |
| D2 | Proposition direction artistique (logo, couleurs, typographie, photos, footer) | Ouvert, validation propriétaire |
| D3 | Refonte accueil/connexion et onboarding Web/PWA | À arbitrer |
| D4 | Refonte navigation et tableau de bord selon profil | À arbitrer |
| D5 | Refonte écrans métier et états UI, Android et Web | À arbitrer |
| D6 | Vérification responsive, accessibilité, cohérence et non-régression | À exécuter après modifications |

## 5. Journal des décisions
- 03/12/2026 : propriétaire demande un document de continuité design indépendant et ouvre le chantier BOOTIK exclusivement. Commencer par les informations de configuration Cloudflare. Aucun nouveau design validé. Cette création documentaire n'autorise pas de déploiement ou de changement de code.
