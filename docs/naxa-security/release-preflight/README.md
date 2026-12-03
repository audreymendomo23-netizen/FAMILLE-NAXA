# Préparation livraison SECURITY — 3 décembre 2026
Candidat de référence 3ec62894f84801bbb7ce10608515ceece3105fb1. Ne pas confondre l'artefact publié par GitHub avec un déploiement Cloudflare.
## Constat vérifié
Projet FAMILLE-NAXA actif, migration SECURITY 20261127224320 (core_and_operations), 7 tables, 9 politiques, RLS sur les 7, aucun SELECT anon, aucun RPC public sec_, schéma sec_private absent. Le Web appelle 43 relations (5 présentes, 38 absentes) et 45 noms RPC (0 présent). Les noms des colonnes et des politiques du socle correspondent à backend/operations ; les définitions et droits complets ne sont pas encore attestés équivalents.
## Chantiers parallèles sans collision
- Le laboratoire 3ec62894f84801bbb7ce10608515ceece3105fb1 poursuit API26/API35 ; EDGE et caméra verts ; ne pas annuler ni déclencher de recette supplémentaire pour cette documentation.
- Paquet Pages run 47101166150, artefact 15716700955, 126995 octets, SHA256 4b3ffb0fedbeba724c44d912348032cbd3a85173db2d3c4353de7390ab837f19. ZIP inspecté : index, JS/CSS, icône, manifeste, service worker, release.json exact. Job hosted skipped : aucune origine configurée. Publication distincte Pages Direct Upload possible ; aucune preuve de publication. Pas d'authentification réelle dans ce paquet.
- Reprise SQL : manifest.json extrait de l'ordre du workflow DB vert et des allowlists client. Les 2 premiers candidats correspondent au socle déjà présent, 38 candidats suivants à examiner et rejouer dans cet ordre en environnement isolé. Ne jamais réappliquer le socle à l'aveugle. Aucun fichier fixture/assertion ni compte de test synthétique ne doit être envoyé en production.
## Gate d'intégration backend
1. Exécuter preflight.sql en lecture seule ; établir définitions de colonnes, contraintes, fonctions, politiques et droits du socle ; vérifier les dépendances des 38 candidats et leur compatibilité Supabase réel (auth, extensions, propriétaires).
2. Rejouer la séquence sur une copie isolée du socle, avec les assertions existantes, sans toucher aux autres solutions ; vérifier les écarts SQL et RLS, permissions anon, isolation org/site, idempotence, contraintes et absence d'écriture transverse.
3. Préparer le plan de migration versionné, restauration/retour arrière et preuve de récupération ; pas de migration de production depuis ces fichiers. Après décision de livraison sur preuves, appliquer seulement le delta SECURITY approuvé, vérifier chaque lot.
4. Après publication statique et configuration authentifiée légitime : recetter l'origine exacte (SHA), authentification, droits, refus et parcours métier distants. Matériel physique toujours à part.
Ce dossier est hors des filtres CI existants et n'étend pas le cahier des charges. La requête metadata n'est pas une recette métier supplémentaire.

### Répétition atomique du delta
`assemble-delta.py` vérifie les 38 fichiers contre le commit qualifié et assemble une seule transaction, protégée par un contrôle du socle exact. La CI `naxa-security-release-rehearsal.yml` recrée le socle dans PostgreSQL jetable et vérifie la couverture des relations/RPC et les accès anonymes. Les assertions métier existantes restent la référence. Le paquet est marqué REHEARSAL_ONLY ; pas de migration de production ni équivalence complète du socle distant démontrée.
