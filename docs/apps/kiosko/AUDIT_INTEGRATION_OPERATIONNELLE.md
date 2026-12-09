# War room B23–B28 — 09/12/2026
Analyse multidisciplinaire de code et CI, pas réunion externe ni validation par des experts humains. SMS différés; aucune migration/déploiement production.

## Contradictions / décisions
| Expertise | Hypothèse contredite | Action | Preuve / limite |
|---|---|---|---|
| ERP/architecture | Moteurs verts => produit intégré | 0009 gateway SECURITY INVOKER, 26 opérations + contexte | 48296180964 SUCCESS, HTTP loopback/PG réel, Auth synthétique |
| IAM | Copier GRILLAD suffit | Contrôle session active, setup refusé, acteur attendu avant toute opération | 48296577521 SUCCESS ; Identity V2 KIOSKO absent du handler central inspecté |
| Sécurité | Vérifier le reçu après écriture suffit | p_actor lié auth.uid avant SQL, clés publiques et token mémoire | 48296577506 SUCCESS ; pas de JWT hébergé |
| Web | UI démo peut devenir opérationnelle sans session | Mode connecté explicite, React trésorerie/abonnement/budget, aucun fallback démo | 48296385003 SUCCESS build/tests ; broker same-origin et test navigateur non livrés |
| Android | Queue chiffrée implique synchronisation effective | NativeTreasuryGateway HTTPS, Compose connecté injectable | Commit 6ca86708 ; MainActivity toujours démo ; preuve appareil/Room/Keystore et auth absentes |
| QA | Tests privés isolés suffisent | HTTP loopback réel vers PostgreSQL, refus app/site/session/acteur/anon, rejouement et concurrence | 48296180964 / 148276067054 SUCCESS, 48296577521 SUCCESS ; non équivalent PostgREST hébergé |

## Matrice CDC hors SMS
| Module | Périmètre | Acquis | Critère de fermeture restant | État |
|---|---|---|---|---|
| M01 | Organisation, identité, droits | workspace_context, session active, auteur attendu | Provisionnement KIOSKO Identity V2, rotation réelle, session broker, mode expiré | PARTIEL |
| M02 | Réseaux / wallets | OM/MTN isolés dans trésorerie | Wallets multiples, paramétrage, connecteurs autorisés | PARTIEL |
| M03 | Transactions hors SMS | Dépôts/retraits/approvisionnements HTTP-SQL, rejeu | C2C/déstockage, rapprochement manuel complet et preuves | PARTIEL |
| M04 | Caisse et floats | Moteur et parcours React/Compose candidats | Session réelle, parcours UI automatisé, journal unifié | PARTIEL |
| M05 | Commerce et prestations | HTTP SQL création article, réception, vente | Écran connecté, paiement commercial, prestations | PARTIEL |
| M06 | Stock et fournisseurs | HTTP SQL réception/vente; import CSV candidat | Inventaire, achats complets, import persistant, UI connectée | PARTIEL |
| M07 | CRM, crédit, fidélité | HTTP SQL crédit, règles consentement | Échéances/relances, récompense éligible et intégration LOYABLE, UI | PARTIEL |
| M08 | RH, planning et rémunération | HTTP présence, SQL planning/approbation | Absences, feuilles de temps, paie, interface | PARTIEL |
| M09 | Finance et comptabilité | HTTP synthèse/FIFO, SQL budgets/consolidation | Règlements, grand livre, plan de comptes, bilan, UI | PARTIEL |
| M10 | Logistique float | SQL transfert double contrôle | Parcours demande/livraison/validation et journal unifié | PARTIEL |
| M11 | Multisite | Contexte site et consolidation conservatrice | Configuration réseau réelle, droits délégués, couverture multisite UI | PARTIEL |
| M12 | Alertes | Calculs démo float bas | Règles et alertes serveur, destinataires, preuve livraison | PARTIEL |
| M13 | Assistance | Brouillon support et capacité | Transmission centrale et suivi du ticket réel | PARTIEL |
| M14 | NAXA SECURITY | Contrat de capacité uniquement | Canal authentifié canonique, droits et appareil | PARTIEL |
| M15 | Parrainage | Référence opaque et règles documentées | Attribution après paiement confirmé, preuve et anti-abus | PARTIEL |
| M16 | Assistant/BI | Calculs déclaratifs, contrôles humains | Assistant relié aux agrégats autorisés, alertes et tests | PARTIEL |
| M17 | Abonnements | HTTP snapshot central + SQL expiration | Provisionnement, paiement non-SMS autorisé, confirmation centrale, accès expiré UI | PARTIEL |
| M18 | Rapports | PDF/XLSX fictifs, SQL agrégats | Export données serveur, tests contenu et accès | PARTIEL |

## Portes de clôture
B23 PARTIEL : SQL/transport local qualifiés ; émission/rotation Identity V2, broker et configuration REST hébergée non prouvés. B24 PARTIEL : HTTP moteur qualifié et écrans trésorerie candidats ; 18 parcours UI non raccordés. B25 PARTIEL : chiffrement tests unitaires acquis, navigateur/appareil/lease durable et reprise après redémarrage non prouvés. B26 PARTIEL : billing lecture, autres connecteurs indisponibles. B27 PARTIEL : aucune validation visuelle multi-écrans, aucune refonte générale attestée. B28 PARTIEL : audit documentaire et recette traversante locale ; aucune clôture intégrale du CDC. Aucune raison de compter le report SMS comme défaut de construction hors SMS.

## Preuves
- 48294481262 SQL SUCCESS ; 48294480979 Web SUCCESS ; 48294481046 8/8 SUCCESS.
- 48295672862 gateway initial SQL SUCCESS ; 48296062473 transport Web SUCCESS.
- 48296180964 / job 148276067054 SUCCESS : log PASS HTTP / PostgreSQL et PASS concurrent writers.
- 48296577521 SQL SUCCESS (acteur attendu) ; 48296577506 Web SUCCESS ; 48296384935 matrice 8/8 SUCCESS avant nouvelle livraison native.
- 48296817849 matrice après native : en cours au checkpoint. 48296577574 en cours au checkpoint.
- Famille 48295672876 FAILURE, aucun verdict global monorepo.

**Verdict : socle transactionnel local intégré en partie ; fermeture métier opérationnelle NON ATTEINTE.** Aucun taux de couverture globale inventé.

## 09/12/2026 — Passe intégration : lectures et interfaces métier
Acquis 48296577574 et 48296817849 : 8/8 SUCCESS chacun. 14ffda19 : 0010 read models 11 sections, plafond 100 et indication troncature, droits site/owner, découverte organisations billing même expirées. Recette 48300508071 FAILURE job 148291229731 : o.name absent du schéma commun ; correction 62836ea6 vers o.legal_name, aucune réduction des droits. 467a7507 : Web connecté 11 sections, formulaires création catalogue/fournisseur/client/staff, réception/vente, crédit/remboursement, pointage, charges/commissions ; sélection références et versions serveur, reçus stricts et retry stable en mémoire. Planning/paie/fidélité/transferts en lecture ; UI budget/abonnement déjà présente, accès billing sans site actif. Tests bridge, E2E HTTP/PG étendu. Preuves 48300945735 SQL SUCCESS et 48300945423 Web SUCCESS après correction ; 48300945398 matrice en cours au contrôle. 894a2a37 : MainActivity branchée sur ConnectedHostScreen, sélection site via contexte validé, interface KioskoSessionHost ; démonstration uniquement -PkioskoDemo=true, sinon refus sans host. Aucun fournisseur Application central réel livré ; tests JVM et compilation 48301133050 en file. Choix sécurité : pas d'identifiant/token dans Intent, pas de fallback demo natif, données UI limitées et owner pour dossiers sensibles. Web broker central et provisionnement Identity V2 restent ouverts ; reprise durable/lease, interface native hors trésorerie, écriture planning/paie/fidélité/transferts, alertes, connecteurs, UI/recettes navigateur et appareil restent non attestés. SQL local avec claims synthétiques, pas de migration ni production ; SMS différés. Fermeture métier intégrale NON ATTEINTE.
