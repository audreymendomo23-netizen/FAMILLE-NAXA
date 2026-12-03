# NAXA CONTROL — Architecture 360° et registre de démarrage B0
Date : 03/12/2026. Périmètre : branche work/naxa-control-20261203, aucune mutation production ni autre produit. Source normative : CONTINUITE.md sections 8–11 et décisions ci-dessous. Les six profils sont des espaces d'une PWA privée légère ; BA freelance distinct du personnel salarié. Le présent plan est un cadrage opérationnel, pas une attestation de livraison.

## 1. Organisation fonctionnelle
| Profil | Mission | Frontière |
|---|---|---|
| Administration | STAFF et BA nominatifs, habilitations, catalogue, dossiers clients, décisions et activation | contrôle serveur MFA, pas de secret client, aucune auto-promotion |
| Commercial | acquisition, dossier/scan, suivi, objectifs et portefeuille | ne valide ni ne provisionne ni ne fixe les prix |
| Support | assistance, réclamations, récupération, escalade | aucun privilège financier ni accès systématique aux justificatifs |
| Finances | paiements NAXA, abonnements, commissions, rapprochement, rapports et remboursements autorisés | pas de modification directe du produit ou des droits |
| Technique | BI/data analyst 360°, acquisition, actifs/dormants, conversion, rétention, qualité, alertes, cohortes | lecture agrégée/minimisée ; pas de DevOps, pas d'accès aux secrets ou scans |
| Brand Ambassador | freelance, renouvellement des clients existants, proximité, jusqu'à 10 % de l'encaissé confirmé selon plafonds ACCESS/PREMIUM, objectifs, blocage après 30 jours inactifs | aucun capital, aucun fonds client détenu, aucune création de compte définitive, prix ou droit administrateur |

Les quatre profils initiaux restent sur le cadrage antérieur validé ; détailler leurs sous-fonctions avec le porteur sans bloquer les briques indépendantes. Profil BA : annuaire public professionnel minimal, recherche géographique volontaire depuis menu de renouvellement, alternative ville/quartier, WhatsApp sans secrets, BA éligible actif, retrait au blocage. Paiement directement à NAXA. Politique BA plafonnée ACCESS/PREMIUM selon le cahier des charges BA (§30 continuité), exception pharmacie proposée non active. Frais de scolarité/loyers/cotisations des clients exclus du CA NAXA.

## 2. Architecture et sources de vérité
PWA React/Vite existante : shell minimal, chargement différé par rôle, modules scan/BI à la demande, cache sans données privées, installation mobile/ordinateur, aucun Android natif dédié. Gateway contrôle identité, session et périmètre ; registre d'opérateurs privé, MFA, scopes par application/territoire ; pas de droit implicite d'un JWT NAXA/JOBLY. Les moteurs métier de chaque produit restent propriétaires des comptes, du prix de référence, de l'abonnement et de son renouvellement. CONTROL centralise catalogue/offres BA, dossier et décision, attribution, outbox, preuve du résultat, commission et agrégations BI. Adaptateurs versionnés, idempotents, authentifiés serveur à serveur et limités au produit. Ne jamais utiliser un service_role dans PWA. Aucune jointure de données sensibles interproduits par défaut.
Flux A : STAFF -> dossier et pièces privées -> décision admin -> adaptateur provisionnement -> résultat vérifié -> email officiel -> activation. Flux B : client -> BA à proximité -> demande/devis versionné -> paiement direct NAXA -> rapprochement canonique -> renouvellement unique -> commission unique -> Finances. Flux C : événements minimisés -> agrégats horodatés -> BI, séparés des mutations. Flux D : ticket/chat -> support -> résolution/escalade. États et gardes détaillés en CONTINUITE.md.

## 3. B0 — inventaire réel et écarts
HEAD de reprise e1034315, socle applicatif 740f6392. Workflow qualification candidate run 46239008942 SUCCESS ; Auth réel run 46239009082 FAILURE, job 141271353554. SQL local et démarrage GoTrue réussis ; refus pendant POST /auth/v1/factors, client.mjs:17. Cause HTTP exacte non documentée dans le journal (erreur générique) : instrumentation de la recette isolée sans affaiblir MFA ni exposer jetons. Les deux workflows surveillaient exclusivement l'ancienne branche ; correction du déclenchement dans la branche actuelle. PWA existante React18/Vite5, service worker réseau uniquement, fallback hors ligne sans données ; mesurer budget réel, pas de chiffre fictif. Backend actuel trois rôles seulement, tableau de bord limité 200 entrées, pas de scopes STAFF complets ni création Auth client, pas de BA/BI. Le contrôle de compte existant valide uniquement un préprovisionnement cohérent. Le socle billing-core contient calculs forfaits/prorata/cadeaux mais aucun canal BA. Ne pas modifier ce package partagé sans analyse.
Contrôle hébergé antérieur du 03/12 : 0 opérateur CONTROL, 10 applications dans registre, 0 active, RPC dashboard présente ; aucune activation déduite. LOYABLE 0 compte, 0/8 textes activés, porte juridique en veille ; ne pas contourner.

| Produit / révision observée | Contrat / constat | Action B0 suivante |
|---|---|---|
| LOYABLE 1b620f25 | billing-handler.mjs N2, billing_create_intent, subscription-credit | lire calcul SQL et garde juridique, devis BA et preuve |
| NAXA SERVICES ab29e110 | ns_subscription_amount/create/confirm_credit/try_match/ingest_credit | intégrer devis autorisé avant rapprochement exact |
| BOOTIK d598c9bb | bootik_payments.sql : bk_prepare_subscription, debit, capture_credit, reconcile, confirm_refund ; preuves montant/destination exacts | devis et confirmation canonique, ajustement remboursement |
| GRILLAD 590caa22 | subscription_reference_claims : unicité référence ; preuves/quote | conserver anti-rejeu, vérifier source prix et renouvellement |
| NAXA SECURITY 59badbe4 | billing-status-candidate.sql : lecture abonnements/reçus | trouver moteur de création et confirmation, pas de mutation par lecture |
| ZIPPLE 76114300 (branche livraison) | bulk2-choices-pricing.sql et sources donneuses identifiées ; moteur renouvellement non vérifié | lire moteur réel hors archives recovery |
| COTIZ 60ebc93f (B1 closure) | aucune entrée billing/payment détectée par nom ciblé dans tree de cette branche | identifier branche métier B2/B3 et contrat réel |
| WIDEMEET | plusieurs branches de qualification identifiées, référence de livraison non résolue | identifier HEAD canonique |
| KIOSKO / CAMPUS237 / NAXA HOTEL | aucune branche correspondant au nom trouvée dans FAMILLE-NAXA lors de la recherche ciblée | localiser sources et statut réel ; ne pas inventer contrat |
| NAXA historique / JOBLY | dépôts séparés, intégration non auditée dans cette passe | résoudre contrats d'identité/provisionnement/facturation, pas de migration forcée |

B0 partiel : inventaire de branches et contrats ciblés, pas audit exhaustif des onze produits. CAMPUS237 : prix canonique de l'établissement selon formule/effectif, remise sur abonnement NAXA uniquement ; exemple purement arithmétique PREMIUM 100000 -> 99000 -> commission 600 (sous réserve du mapping canonique). Compatibilité réelle non prouvée.

## 4. Construction ordonnée par dépendances
| Bulk | Lot / preuves de sortie |
|---|---|
| B0 | inventaire SHA par produit, contrats exacts, CI Auth réel diagnostiquée, catalogue des sources, risques et budget PWA mesuré |
| B1 | six espaces, STAFF/BA, fédération admin, MFA, scopes, refus interrôles et sessions révoquées ; pas d'accès produit par défaut |
| B2 | dossiers, scanner PWA à la demande, stockage privé, consentement/notice, états versionnés et reprise sécurisée, preuves d'isolation |
| B3 | acquisition et décisions admin, portefeuille/objectifs, annuaire BA et recherche/WhatsApp, inactivité et réactivation |
| B4 | adaptateurs de création, envoi officiel sécurisé, tarification BA et devis/renouvellement ; échecs réconciliables |
| B5 | support transverse et récupération contrôlée, intégration aux produits, chat réel |
| B6 | paiements NAXA, rapprochement, commission plafonnée, ajustements, validation Finances ; aucun paiement fictif |
| B7 | BI 360°, dictionnaire KPI, qualité et fraîcheur, dashboard filtré, mesures BA et coût de fidélisation |
| B8 | preuve Web/PWA, sécurité, accessibilité, performance et réseau faible, tests interproduits, portes juridiques, livraison autorisée |

Chantiers indépendants parallélisables sans collisions : shell/identité, dossiers, contrats tarifaires, catalogue KPI ; intégration à partir des contrats stabilisés, pas de migration production avant qualification. Garde de sortie : preuve CI SHA exact, tests réels isolés distincts des mocks, aucune assimilation de vert historique au vert nouveau. Pas de nouveau compte réel, envoi réel, frais ou activation de fournisseur sans mandat adapté.

## 5. Premier incrément de code
apps/server/naxa-control/ba-pricing.mjs : calcul pur candidat côté serveur, sans effet de bord, montants entiers FCFA, règle versionnée, remise fixe/pourcentage en points de base/prix préférentiel, commission 10 %, refus de tarif nul ou supérieur/égal au direct, calcul BigInt anti-overflow. Arrondi fractionnaire : aucun arrondi implicite ; floor ou half_up seulement si paramètre explicite, politique à arbitrer avant raccord. Entrée issue d'un produit canonique et règle administrée ; module NON exposé en PWA et non intégré aux paiements. Ce n'est pas un moteur transactionnel complet ; devis signé/versionné, persistance, autorisation, paiement, rapprochement, outbox et commission restent à construire. Recettes unitaires candidat dans workflow existant, preuve à constater. Aucun taux, prix réel ni configuration commerciale inséré.

## 6. Relevé BULK 03/12/2026 — 6c83283
Web et SQL 2/2 verts (47018314745), tests client 7/7 et BA pricing 7/7, Vite build 157,43 kB brut / 51,33 kB gzip pour HTML/CSS/JS annoncés ; ne pas assimiler à un chargement réseau mesuré. Auth isolée 47018314702 rouge POST factors HTTP422. Cause probable : TOTP désactivé par défaut dans configuration CLI locale. Correction du banc jetable, validation TOML et diagnostic code d'erreur sans payload ; aucune réduction de garde, aucun changement de production. Rejeu exact attendu ; B0 reste ouvert.

## 7. Révision normative BA — 03/12/2026
[Annexe cahier des charges BA](CAHIER_DES_CHARGES_BA.md) et CONTINUITE.md §30 priment sur les exemples et variantes historiques du §5. ACCESS/PREMIUM : remise jusqu'à 15 % plafonnée respectivement à 500/1000 FCFA, commission jusqu'à 10 % de l'encaissé plafonnée à 300/600 FCFA. Exception pharmacie 50 000 FCFA proposée, non active. Aucune mutation produit.
