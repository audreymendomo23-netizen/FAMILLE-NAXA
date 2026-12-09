# KIOSKO — reprise hors SMS
09/12/2026. Décision fondateur : exclure réception, lecture, permissions, parsing et corpus SMS, y compris canal admin historique, sans bloquer les autres fonctionnalités. Acquis conservés. Saisie manuelle et rapprochements déclaratifs restent en périmètre.

| Module | Incrément prototype | Reste |
|---|---|---|
| M01 | Deux sites fictifs | Identity V2, droits, configuration |
| M02 | OM/MTN | wallets multiples, barèmes, seuils |
| M03 | Journal manuel, rejet doublon | import, C2C, correction, idempotence serveur |
| M04 | Shift, caisse, float, écarts | livres durables, clôture, rapprochement |
| M05 | Article, vente | panier, services, retours |
| M06 | Fournisseur, réception, stock | achats, inventaire, import |
| M07 | Créances déclaratives | CRM, fidélité, comptabilité |
| M08 | Agent, pointage | planning, droits, paie |
| M09 | CA hors principal, marge | comptabilité, audit |
| M10 | Demande float | double validation, transit, livraison |
| M11 | Deux sites, agrégat | multi-organisation, délégation |
| M12 | Alerte locale | préférences, livraison |
| M13 | FAQ, brouillon ticket | support central |
| M14 | Indisponibilité explicite | connecteur canonique SECURITY |
| M15 | Référence en attente | programme et récompense |
| M16 | Alerte explicable | IA/BI qualifiées |
| M17 | Devis 1/12 mois | My NAXA, entitlements |
| M18 | Journal écran | export PDF/CSV/XLSX |

Tous partiels ou à construire. Prototype Web en mémoire, sans authentification, persistance, RLS, parité Android ni connecteurs réels. Sources : CDC §4.1, cash-float-preview (réutilisé), billing-core (invariant 10 mensualités), assistant (décision humaine), duo-stock-import/receipt (invariants étudiés). Donneurs BOOTIK/GRILLAD domain.mjs indisponibles sur main (404), recherche branches/dépôts nécessaire. Pas de portage déclaré sans preuve. Prochaine passe : backend transactionnel, droits, Android et offline sécurisé, sans SMS.

## Checkpoint 09/12/2026 — BULK 09–16
Preuve locale 48250937206 SUCCESS : trésorerie, révocation/concurrence, transferts, commissions et commerce (0001–0003). B12 M07 : clients/plafonds/créances/remboursements déclaratifs 0004, fidélité active restante. B13 M08 : profils et présence 0004, planning et rémunération restants. B14 M09/M18 : charges et synthèse partielle 0004, COGS/règlements/états et consolidation complets restants ; profit non calculé. B15 : contrat Web et Android, gateway/UI/auth réelle restants. B16 : file Web chiffrée et scopée, tests mémoire WebCrypto, persistance navigateur/gestion clés et Room sécurisé restants. CI nouvelle non attestée ; aucun SMS ni production. Aucun statut métier vert sur seule base de tests locaux.

## 09/12/2026 — Extension métier M07–M09
B12–16 : campagnes 48251656630, 48251828308, 48251828229 SUCCESS sur les versions testées. M07 règles fidélité et consentement 0005 ; attribution/expiration/LOYABLE à intégrer. M08 planning et rémunération préparée 0005 ; absences, feuille de temps, paie et permissions déléguées à compléter. M09 FIFO déclaratif 0006 ; règlement, plan de comptes, résultat net et consolidation restent non qualifiés. Aucun statut métier intégral vert ni traitement SMS.

## Checkpoint preuves — 09/12/2026
Campagne 48292829481: 148264468392 completed success.
Campagne 48293016116: 148265105302 in_progress sans conclusion.
Web minimisation 48251925534 SUCCESS ; matrice 48251925358 SUCCESS. Campagne familiale 48251925470 FAILURE et 48292829493 CANCELLED ; pas de verdict familial. État métier toujours PARTIEL : aucun raccordement production, fidélité active/LOYABLE, paie, comptabilité complète et offline natif non attestés. SMS différés.

## B17–B19 — checkpoint
M09 budget et consolidation 0007 ; M17 lecture centralisée 0008 ; M07/M13/M14 contrats de capacité et support brouillon, pas de connexion donneuse. PARTIEL, aucune production ou SMS.

## B20–B22 — checkpoint
Contrats Web et stockage Android chiffré candidat, tests ciblés ; UI connectée, authentification réelle, lease/rotation clés et qualification Room appareil non attestées. B17 preuve locale réussie, intégrations centrales B18/B19 en qualification. Aucun SMS ni production. PARTIEL.

## Checkpoint B17–B22 — 09/12/2026
48293997024 SQL B17 SUCCESS ; 48294157953 SQL B18 SUCCESS ; 48294157999 Web B18/B19 SUCCESS. 48294158148 matrice en cours au contrôle. 3a583965e34816886438fd90f4373af1e6c70bc5 : Web 48294368473 en cours ; preuve native nouvelle non attestée. Contre-audit : budget_report expose org/app/site, workspace bridge vérifie ces champs en plus de la période ; test de rejet site étranger ajouté. Dernier correctif déclenche une nouvelle recette, aucune conclusion encore. B17–B22 restent partiels ; pas de gateway réel, UI branchée, instrumentations Android ou validation métier intégrale. SMS différés, production inchangée.

## 09/12/2026 — War room d'intégration B23–B28, checkpoint
Audit détaillé [AUDIT_INTEGRATION_OPERATIONNELLE.md](AUDIT_INTEGRATION_OPERATIONNELLE.md). Preuves 48296180964 HTTP/PG réel SUCCESS (claims synthétiques), 48296577521 SQL acteur attendu SUCCESS, 48296577506 Web SUCCESS, 48296384935 matrice SUCCESS avant nouveau natif. Commit 6ca86708 : candidat transport HTTPS Android + écran Compose injectable, MainActivity toujours démo ; INTERNET et cleartext interdit. Nouvelle matrice 48296817849 en cours. Le Web connecté utilise configuration explicite et broker same-origin non livré ; aucun fallback démo. B23–B28 PARTIEL, pas de provisionnement Identity V2, intégration 18 UI, lease/appareil, connecteurs réels ni recette graphique attestés. Aucune migration/déploiement ni SMS. Famille 48295672876 FAILURE, verdict monorepo non validé. Socle métier fermé NON ATTEINT.

## 09/12/2026 — Passe intégration : lectures et interfaces métier
Acquis 48296577574 et 48296817849 : 8/8 SUCCESS chacun. 14ffda19 : 0010 read models 11 sections, plafond 100 et indication troncature, droits site/owner, découverte organisations billing même expirées. Recette 48300508071 FAILURE job 148291229731 : o.name absent du schéma commun ; correction 62836ea6 vers o.legal_name, aucune réduction des droits. 467a7507 : Web connecté 11 sections, formulaires création catalogue/fournisseur/client/staff, réception/vente, crédit/remboursement, pointage, charges/commissions ; sélection références et versions serveur, reçus stricts et retry stable en mémoire. Planning/paie/fidélité/transferts en lecture ; UI budget/abonnement déjà présente, accès billing sans site actif. Tests bridge, E2E HTTP/PG étendu. Preuves 48300945735 SQL SUCCESS et 48300945423 Web SUCCESS après correction ; 48300945398 matrice en cours au contrôle. 894a2a37 : MainActivity branchée sur ConnectedHostScreen, sélection site via contexte validé, interface KioskoSessionHost ; démonstration uniquement -PkioskoDemo=true, sinon refus sans host. Aucun fournisseur Application central réel livré ; tests JVM et compilation 48301133050 en file. Choix sécurité : pas d'identifiant/token dans Intent, pas de fallback demo natif, données UI limitées et owner pour dossiers sensibles. Web broker central et provisionnement Identity V2 restent ouverts ; reprise durable/lease, interface native hors trésorerie, écriture planning/paie/fidélité/transferts, alertes, connecteurs, UI/recettes navigateur et appareil restent non attestés. SQL local avec claims synthétiques, pas de migration ni production ; SMS différés. Fermeture métier intégrale NON ATTEINTE.

## 09/12/2026 — Priorité B23 : Identity V2 et session centrale
Preuves antérieures 48300945398 et 48301133050 : 8/8 SUCCESS chacune. Audit My NAXA branche work/my-naxa-loyable-identity-v2-20261208 : handler central ne prévoit pas KIOSKO ; identity-standard fixe KS-, correction du candidat KI- (aucune migration d'identifiants existants). Portage exact des trois moteurs communs identity-standard (donneur), identity-v2 (e858e751) et activation-v2 (fec14b80), runtime KIOSKO lié au compte préprovisionné et preuve de rotation. Commit e644ee65, qualification 48302217028 SUCCESS. Commit f7cdf5b1 : candidat courtier de session même origine /api/session, vérification Auth /user et contexte SQL, refus setup/acteur/app étrangers, cookie __Host HttpOnly Secure SameSite Strict max 300s et jeton mémoire, pas de refresh ni révocation centrale sur DELETE (effacement local uniquement). Qualification Web 48302426386 SUCCESS, matrice 48302426255 8/8 SUCCESS. Commit 8cd4489e : registre privé 0011, allocation KS atomique, alias réservés/retrait ancien, HMAC digest, invitation 72h, code 10 min, cinq tentatives cumulées, ticket 5 min, preuve Auth exacte, review si incertitude ; adaptateurs SQL paramétrés séparant issuer/activator, aucun grant client. SQL 48302787442 SUCCESS (fixture Auth synthétique) ; Web 48302787787 SUCCESS ; RLS famille 48302787699 SUCCESS ; 48302787460 7 jobs Web SUCCESS et Android en cours au contrôle. Commit 5e86c20c : garde identité prête dans authorized/billing/context, refus compte interne sans registre et session antérieure à la rotation ; campagne 48302931777 completed success au checkpoint. Choix conservateur : cinq échecs bloquent cette invitation ; pas de reset automatique, pas de création/rotation d'un compte réel, pas de grant aux workers avant revue. Le registre n'est pas encore alimenté par le provisionnement My NAXA, provider de rotation/connexion réelle, limites de source et mot de passe compromis à intégrer ; route Pages et KioskoSessionHost Android non déployés/configurés, pas de preuve JWT hébergé, pas de persistance de session au-delà du cookie. Ne pas déclarer B23 fermé. Les écritures UI planning/paie/fidélité/transferts et autres parcours sont hors de cette passe prioritaire. Famille groupée 48302426177 FAILURE, pas de verdict global. SMS différés ; aucune migration ni production.
