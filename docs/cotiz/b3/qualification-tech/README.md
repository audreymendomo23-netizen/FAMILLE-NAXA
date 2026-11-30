# B3 — recettes techniques isolées
Gateway HTTP: routage exhaustif de la liste autorisée, authentification, verrou désactivé, session révoquée et entrées invalides, service amont simulé.
SQL identité: démarrage Supabase local, sept scripts de dépendance B1/B2 uniquement pour installer les tables requises, puis tous les scripts candidats B3 hors collecteur; droits, RLS, sessions, isolation, idempotence, parcours de scrutin nominatif et Trust sans formule.
Collecteur: PostgreSQL distinct sans tables d'identité, RLS et colonnes, unicité/rejeu, refus de dépouillement anticipé.
Crypto: compilation Deno et primitives signature aveugle, chiffrement et décompte, tests de refus.
La campagne ne prouve pas encore les parcours métier exhaustifs, l'intégration réelle du scanner, la non-corrélation face aux opérateurs ni la passation des droits historiques B1; aucune publication ni activation officielle. Aucun test B1/B2 intentionnel.