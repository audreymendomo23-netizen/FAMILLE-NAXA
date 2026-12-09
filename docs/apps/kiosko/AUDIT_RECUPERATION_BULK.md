# Audit de récupération BULK — 09/12/2026
Baseline 03f9aca18928a60db71e50a95be5207d89e3aeb9. SMS exclus. Donneurs en lecture seule.

| Fichier récupéré | Branche | Source | Blob |
|---|---|---|---|
| pdf-export.mjs | work/bootik-n0-20261126 | apps/web/bootik/src/pdf-export.mjs | `4399f8dd05aa75773aa45abd3795cf706575f19f` |
| xlsx-export.mjs | work/bootik-n0-20261126 | apps/web/bootik/src/xlsx-export.mjs | `aee4a8df9b6a788bb933186fd2dfe2844bb32084` |
| organization-mode.mjs | work/bootik-n0-20261126 | apps/web/bootik/src/organization-mode.mjs | `4b48d367a0ba03650202106bd78376ad177f52e2` |
| stock-import.mjs | main | packages/core-web/src/inventory/duo-stock-import.mjs | `534d397de7a4657900a87c2f2548792e1fb754d1` |
| business-advisor.mjs | work/bootik-n0-20261126 | apps/web/bootik/src/business-advisor.mjs | `856e18fd6dde691d9b0da89480ee1aa9ca3488d5` |

Raccordements Web : mode d'exploitation et choix site (préférence, pas autorisation), prévisualisation CSV profils callbox, exporteurs PDF/XLSX du rapport fictif scoped site, conseil déterministe. Quatre scénarios Node ajoutés, CI non attestée.

| Module | Donneur retrouvé | Reste |
|---|---|---|
| M01 | BOOTIK OrganizationMode, NAXA SERVICES StaffRoster, My NAXA | IAM et configuration serveur |
| M02 | BOOTIK PaymentPanel | comptes agent et barèmes spécifiques |
| M03 | ZIPPLE CashDeskWorkspace, BOOTIK operations | journal manuel, idempotence serveur |
| M04 | ZIPPLE cash-calculations, GRILLAD CashRecount | portage calculs, ledger |
| M05 | BOOTIK SalesPanel, ZIPPLE DirectSaleWorkspace | RPC vente |
| M06 | BOOTIK StockImportPanel/PurchasePanel | CSV récupéré, achats et réception serveur |
| M07 | BOOTIK CreditPanel/CrmProfilesPanel/LoyaltyPanel | crédit, fidélité et droits |
| M08 | NAXA SERVICES StaffRoster, BOOTIK AttendancePanel | planning, paie et droits |
| M09 | BOOTIK FinancePanel, ZIPPLE FinancialStatements | comptabilité |
| M10 | ZIPPLE TransferWorkspace, BOOTIK achats | double validation float |
| M11 | BOOTIK organization-mode/multisite-summary | préférence récupérée, agrégats serveur |
| M12 | BOOTIK operations notifications | raccordement |
| M13 | ZIPPLE central-support-request, GRILLAD SupportCenter | support central |
| M14 | NAXA SECURITY security-api/EvidenceSitePolicy | connecteur autorisé |
| M15 | GRILLAD referral-link | attribution et récompense |
| M16 | BOOTIK business-advisor, GRILLAD activity-series | conseil récupéré, BI |
| M17 | billing-core/My NAXA | entitlements et identité |
| M18 | BOOTIK PDF/XLSX | exporteurs raccordés, recette réelle |

Sources repérées sur work/bootik-n0-20261126, work/grillad-foundation-20261127, work/zipple-refonte-experiences-metier-20261208, work/naxa-services-completion-20261120, work/naxa-security-completion-20261128. Ne pas importer les RPC donneurs : BOOTIK operations contrôle app_id BOOTIK ; GRILLAD offline est spécifique aux actions et scopes ; support ZIPPLE requiert workspace_write authentifié. Aucune preuve de portage complet, de backend ou de parité Android. Pas de déploiement.

## 09/12/2026 — War room d'intégration B23–B28, checkpoint
Audit détaillé [AUDIT_INTEGRATION_OPERATIONNELLE.md](AUDIT_INTEGRATION_OPERATIONNELLE.md). Preuves 48296180964 HTTP/PG réel SUCCESS (claims synthétiques), 48296577521 SQL acteur attendu SUCCESS, 48296577506 Web SUCCESS, 48296384935 matrice SUCCESS avant nouveau natif. Commit 6ca86708 : candidat transport HTTPS Android + écran Compose injectable, MainActivity toujours démo ; INTERNET et cleartext interdit. Nouvelle matrice 48296817849 en cours. Le Web connecté utilise configuration explicite et broker same-origin non livré ; aucun fallback démo. B23–B28 PARTIEL, pas de provisionnement Identity V2, intégration 18 UI, lease/appareil, connecteurs réels ni recette graphique attestés. Aucune migration/déploiement ni SMS. Famille 48295672876 FAILURE, verdict monorepo non validé. Socle métier fermé NON ATTEINT.

## 09/12/2026 — Arbitrage validé et exécution des sept lots
Décisions utilisateur : indépendant direct, référence absente brouillon, validation exceptions, commissions mixtes, offline sécurisé. Commits b7aad4c0, 4d735b5d, 2dafd327, 255faaba, 7e7a034d, 27f4d28d, 4b05ade1, ae25468f. A : politique versionnée, contrôle solo une adhésion/site, seuil par site, estimation en points de base sans revenu, brouillon sans référence, ancien post_manual bloqué pour nouvelles opérations dès politique ; ancien historique sans référence et complément brouillon non résolus, nature C2C/déstockage/autres classée sans mouvement. B : délégation manager canonique limitée au site, 7j max, audit grant/revoke et expiration effective attestée ; autres rôles/appareils/signature APK restants. C : lease capture 8h lié session, un brouillon chiffré Web AES-GCM/IndexedDB, capture sans réseau tant que session ouverte, recul horloge détecté, reprise après reconnexion et reçu exact ; test Node store mémoire réussi, pas de démarrage offline complet ni nouvel appareil, Android offline restant. D : consommation interne points après consentement et verrou, sans avantage monétaire ni LOYABLE ; UI/restant achats multi-lignes, prestations/rapports. E : clôture ticket résolu demandeur, consentement distant 15min sans finance/audio/transport ; retrait consentement, accès distant, matériel et IA complète restent ouverts. F : déclaration paiement séparée intention centrale, montant ambigu en revue, référence unique, correspondance canonique lecture seule ; activation et consommation réelle NON livrées. G : 5 SHA historiques revérifiés (4399f8dd, aee4a8df, 4b48d367, 856e18fd, 534d397d), aucun import externe direct, pas de licence explicite racine branche BOOTIK ; autres portages à auditer. Defaults provisoires 7j/8h/15min, référence alphanumérique 10–64 sans purement numérique ; aucun barème réel présumé. Android 9 natures et journal durable portés, pas de revue native ni capture offline native. 48325372329 / 148378883073 SUCCESS : seuil, brouillon, estimation, garde ancien parcours, délégation auditée, lease, points, support, paiement ambigu. Corrections SQL 48324523523 (quote), 48324804582 (fragment dupliqué), Web 48326321952 (ordre JSON), SQL 48326321940 (variable sr doublon) sans assouplissement. Derniers résultats vérifiés : 48326713074 SQL SUCCESS, logs PASS RF23 RF24 actual permission expiry/revocation and audited role change, PASS capture-only lease reauthorization and draft replay without balance mutation, PASS approved independent direct mode with one authorized member and site. Web 48326582457 SUCCESS ; matrice 48326582369 8/8 SUCCESS ; Chromium 48326582543 SUCCESS ; 48326582444 18/18 jobs exécutables SUCCESS, porte documentaire FAILURE ; instrumenté 48325898955 SUCCESS (ancien périmètre Room/Keystore et build, pas de test capture offline native). Registre {"S":8,"P":37,"L":15,"N":3} ; statut L uniquement preuves locales, aucun taux de production. 8 SMS originaux suspendus, 6 substituts déclaratifs suivis séparément. Pas de migration, transaction réelle ou APK publié. Fermeture intégrale NON ATTEINTE.

## 09/12/2026 — G, contrôle de provenance des portages
Sources et cibles relues via GitHub, toutes les empreintes donneurs concordent avec l'audit initial. Les cibles sont des adaptations, pas des copies identiques. Aucune instruction import/export-from directe repérée dans les cinq cibles.
| Cible | Blob KIOSKO vérifié |
|---|---|
| pdf-export.mjs | c15fdd8db6f77a187e69e8a642c59b0c0b8a8f49 |
| xlsx-export.mjs | 7d307e962808f40db72cdc68439c65cee492a304 |
| organization-mode.mjs | 96d7a14de9231ebde95ae7c8910a96a25349ed33 |
| business-advisor.mjs | 29bb43449c0d426cb734fbf49e605f7696e978cc |
| stock-import.mjs | c7ec5d5ccc5bad51f51e09029083055f51ec5131 |
Commit eed7e0af : test de non-dérive SHA Git des cinq blobs. Réaudit obligatoire lors d'une modification légitime. Cela ne constitue pas un audit de licence complet ni une preuve de compatibilité des autres donneurs. REUSE-01 reste P.
