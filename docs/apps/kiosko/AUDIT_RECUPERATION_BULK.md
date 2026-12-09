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
