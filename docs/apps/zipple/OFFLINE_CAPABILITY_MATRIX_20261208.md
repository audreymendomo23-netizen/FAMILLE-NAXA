# ZIPPLE — Matrice de couverture hors connexion, BULK 5 P1
Date 2026-12-08. Périmètre Web/PWA + Android natif, Restaurant et Snack-Bar, profils professionnels et QR client. Objectif : chaque parcours localement réalisable doit rester utilisable après coupure et redémarrage, et les intentions doivent être persistées et rapprochées sans perte ni double effet. Les décisions d'un serveur distant ne peuvent pas être confirmées hors connexion.

## Niveaux
- L : opération locale sans effet serveur.
- I : intention persistante, jamais une confirmation métier avant reçu.
- C : lecture de données déjà reçues, datées, non autoritaires.
- R : opération à rapprocher après connexion (décision distante).
- X : écart de développement ou preuve manquante ; ne pas compter comme couvert.
Les statuts ci-dessous sont issus du code observé, non d'une recette exhaustive.

| Domaine | Web/PWA actuel | Android actuel | Cible et passe |
|---|---|---|---|
| Ouverture shell, logo, navigation | L, précache build | L, APK installé | P2/P3 : redémarrage et versionnement |
| Session active, changement d'établissement | C, session mémoire et permitsSite | C, session et permits | P2/P3 : expiration et verrouillage ; aucun accès inter-site |
| Connexion initiale, réactivation, révocation | R | R | Jamais authentifier un nouvel accès sans preuve ; préparer écran d'attente |
| Tableau de bord, catalogue professionnel | C, snapshot en mémoire pour manager/promoteur | C partiel, état Compose | P2/P3 : stockage minimal chiffré sous autorisation et datation ; preuve de révocation |
| Carte QR, photo, composition Chef/Grill/Snack/Salad/Bar | L/C, catalogue en mémoire + ressources statiques | X, parité native non démontrée | P2/P3 : cache scindé public/privé, compositions et médias |
| Panier et notes | L en mémoire ; X redémarrage | X persistance démontrée | P2/P3 : brouillon durable, sans données sensibles inutiles |
| Création commande, modification, service, préparation | R ; X intention durable | R ; X intention durable | P2/P3 : draft/intent, version, idempotence et stock serveur |
| Tables, réservations, livraison, QR collaboratif | R ; X brouillons hors ligne | R ; X brouillons hors ligne | P2/P3 : préparer intent, jamais annoncer disponibilité/partage distant sans réponse |
| Production | I : produce | I : erp_produce | P1 contrat, P2/P3 preuve persistante et version recette |
| Réception lot | I : lot_receive | I : erp_lot_receive | P1 contrat, P2/P3 stock serveur |
| Comptage lot | I : count_lot (baisse ou égalité) | I : erp_count_lot | P1 contrat, P2/P3 conflit si stock changé |
| Dépenses et soumission pour approbation | I : expense_record / expense_submit | I : idem | P1 contrat, P2/P3 aucune écriture comptable confirmée sans reçu |
| Achats, conversions, transferts, consignes, recettes, péremption | R ; X couverture d'intentions | R ; X couverture d'intentions | P2/P3 : inventaire des RPC et préconditions ; pas d'extension aveugle |
| Caisse, clôture, paiements, remboursements, abonnement | R ; X brouillons ciblés | R ; X brouillons ciblés | P2/P3 : préparation/trace locale ; débit, reçu officiel, rapprochement et clôture restent serveur |
| CRM, fidélité, équipe, RH, planning, objectifs, sécurité, notifications | R/C partiel ; X couverture | R/C partiel ; X couverture | P2/P3 : données minimales et intentions si serveur compatible ; vérifier profils |
| Justificatifs/PDF | X preuve hors connexion complète | X preuve hors connexion complète | P2/P3 : brouillon clairement identifié, documents officiels déjà confirmés seulement |
| File persistante et revue des conflits | I, IndexedDB et revue | I, Room/WorkManager et revue | P2/P3 : isolation, expiration, relecture, pas de purge silencieuse |
| Reconnexion, perte réponse, panne et double soumission | I partiel, reçu contrôlé | I partiel, reçu contrôlé | P4 : tests coupure/reboot/duplicate/revocation/conflict, preuve serveur et appareil |

## Contrat P1
Les cinq actions existantes sont validées en Web offline-policy.ts et Android ZippleOfflinePolicy.kt. Champs exacts, sans identifiants secrets, objets imbriqués ni champs d'autorisation injectés. Production 1..10000 portions, version positive, réception quantité positive/coût non négatif, comptage non supérieur au stock de référence, dépense montant positif et date valide. Identifiants de référence non vides. Les validations locales ne garantissent ni stock, ni droits distants, ni comptabilité. Autorisation de mise en attente réservée promoteur/manager avec session valide et site autorisé, session courante, pas de conflit bloquant. Web n'accepte les nouvelles intentions que hors connexion ; Android permet déjà une mise en attente explicite même connecté, comportement conservé. Aucun token dans payload d'intention. Pas de changement du backend ni des permissions.

## Gates de clôture
P2 : Web/PWA — persistance brouillons et lecture autorisée, isolation org/membre/site/session, stockage minimal/protégé, retour réseau avec idempotence, tests IndexedDB et Service Worker réels. P3 : Android — Room/WorkManager, parité des intentions et migration sans perte, tests API26/35 et appareils. P4 : coupures réseau avant/après envoi, redémarrage, expiration/révocation, multi-sites, conflits, double requête, stockage plein, reçus valides, sécurité et preuves E2E. Refuser toute confirmation fictive. Une fonctionnalité distante indisponible doit offrir une préparation locale utile lorsque possible, sans promettre son exécution. Aucun objectif 100 % validé sans preuves.


## Actualisation de clôture P4 (08/12/2026)
Les quatre passes ont livré du code ; la certification reste ouverte. Ne pas convertir les statuts de développement en taux de conformité.
| Domaine | État après P4 | Preuve résiduelle |
|---|---|---|
| QR Web/PWA carte et panier | Brouillon public 24h, options et quantités, séparation QR hashé, journal incertain | CI Chromium réelle en attente ; notes non persistées |
| Panier professionnel Android | Chiffrement Keystore, quantité et canal, journal incertain, restauration après session autorisée | CI API26/35 en attente ; table à resélectionner, parité groupes Web non démontrée |
| ERP cinq intentions | Garde transactionnelle IndexedDB et Room, contrôles session/rôle/reçu, file retenue | Recette transport réel, idempotence serveur et WorkManager sur appareil non démontrées |
| Perte de réponse, concurrence, conflits | Même ID pour retry ERP, verrou inter-onglets Web Locks, blocage d'ordre QR/native incertain | Scénarios simulés écrits, CI en attente ; rapprochement réel des commandes incertaines reste manuel |
| Migration Room | Migration 1->2 conservée, quarantaine historique non scoppée | Test synthétique V1 ajouté ; aucune base réelle migrée ou preuve sur APK physique |
| Stockage plein | Test de quota simulé, refus de réservation non enregistrée | Tests de saturation réels Web/Android non démontrés |
| Session et lecture privée après redémarrage offline | Non couvert intégralement ; réauthentification réseau exigée, snapshots privés en mémoire | Concevoir déverrouillage local protégé et fenêtre d'autorisation limitée ; pas de contournement de révocation |
| Autres intentions métier (commandes, caisse, tables, achats, CRM, RH, etc.) | Non étendues au-delà des cinq ERP ; brouillons limités | Inventaire RPC, préconditions, idempotence et réalisation par domaine |
| Paiement, reçus officiels, confirmation distante | Reste serveur, aucune confirmation fictive | Recette avec environnement autorisé, jamais de paiement réel implicite |
CI Web dédiée 48118201736 ; CI standard 48118257993 ; ALPHA 48118302200 (4 tests offline + 3 navigation par API26/35). Toutes en attente au contrôle. Les preuves antérieures ne qualifient pas le code actuel. Blocages distincts Bulk2 photos, Bulk3 émulateurs, Bulk4 rendu. Aucun déploiement.
