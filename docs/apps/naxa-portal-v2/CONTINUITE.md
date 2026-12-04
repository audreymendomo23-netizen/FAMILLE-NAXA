# NAXA.CM V2 — Continuité indépendante
Date : 4 décembre 2026.
## Mandat et protocole
Principal Design Engineer & Creative Director (Brand Experience, UI/UX, Frontend Architecture, Motion et QA). À chaque reprise, identifier le rôle le plus spécialisé pour le prochain périmètre, vérifier sa couverture et demander un nouveau mandat seulement si le mandat courant ne couvre pas la tâche. Aucun vert sans preuve. Exécution en bulk, pas de modification V1 ni d'autre application.
## Références
Base V1 : 78cf0951e5aeb5ade60b028249399b2d086fd76b (work/naxa-portal-motion-20261129). Inspiration LOYABLE : 6e7388e0dcb6026209b1944f9bc846e0b29bb257 (marketplace.css : typographie, composition éditoriale, séparateurs, mouvement progressif). Charte de travail V1 : vert #008C45 et jaune canari, fond blanc, texte noir ; HEX définitifs et répartition de la charte à confirmer. Les couleurs secondaires restent dans les marques originales, sans surfaces décoratives colorées.
## Livré
- Une seule page statique FR, ancrages internes, hero typographique, 4 univers, 13 solutions, présentation et contact. Aucun assistant, aucune carte, aucune photo nouvelle ni dépendance réseau.
- Logos originaux repris du registre V1, vérification Git blob au build. Les quatre URL du catalogue V1 sont reprises sans prétendre qu'elles constituent des releases commerciales. Pour les neuf autres : contact explicite, aucun lien fictif. Contact@naxa.cm repris comme canal documentaire.
- CSS responsive, navigation clavier, animations progressives et reduced-motion, contenu lisible sans JavaScript ; aucun stockage ni collecte. Inter si disponible avec fallback local, police distribuée non intégrée.
- Choix éditorial : GRILLAD dans ERP & gestion, WideMeet dans Business ; pas de nouvelle classification métier dans le catalogue source. Prévisualisation noindex. Build: node apps/web/naxa-portal-v2/build.mjs. Sortie apps/web/naxa-portal-v2/dist. Cloudflare Pages : projet preview indépendant, racine dépôt, même commande, sortie apps/web/naxa-portal-v2/dist ; aucun DNS ni projet V1 modifié.
## Statut
- VERT : branche indépendante créée, sources V2 déposées et V1 non modifiée par ces commits.
- JAUNE : build, recette navigateur 320/390/768/1024/1440, axe, captures, qualification des destinations, validation artistique et diffusion des logos, relecture, traduction EN et autres langues si demandées. Résultats CI à constater, aucun 100 % revendiqué.
- ROUGE livraison : preview Cloudflare non déployée ; lien hébergé absent. Aucune production autorisée ni exécutée. Le canal contact et les 4 destinations doivent faire l'objet de smoke tests réels. 
## Suite
Constater la CI du SHA exact, corriger toute anomalie, examiner les captures, déployer preview séparée, vérifier la page hébergée et solliciter validation visuelle. Le mandat courant couvre ces actions.

## Reprise Visual Quality Engineering — 04/12/2026
Preuve : run 47315249656, commit 405d48c6, job 144980509556 : build, contrat monopage, intégrité des logos vérifiée au build, upload de l'artefact statique réussis. Échec navigateur réel : débordement horizontal à 320 px ; autres tailles et axe non exécutés. Cause probable : dimensions intrinsèques des grilles et ratio du visuel. Correction 45ee9f7a : minmax(0, …), minimums intrinsèques neutralisés et visuel redimensionnable, sans overflow-x:hidden. Test renforcé 65fbf97d : capture avant assertion et journal des éléments débordants. Run 47317012849 en cours lors de la lecture ; preuve du dernier SHA à constater. VERT limité au build initial ; JAUNE responsive/accessibilité ; ROUGE preview non publiée. Cloudflare connecté via navigateur, mais déploiement conditionné par la qualification. Aucun changement V1, DNS ou production. Mandat actuel suffisant.
