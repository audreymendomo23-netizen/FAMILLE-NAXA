# BOOTIK — Matrice de reprise des modules existants
Sources inspectées le 28 novembre : NAXA SERVICES 360ed090f7a72648581c8ea068a07977dde357b1, ZIPPLE f412b831a8635839cdc07784119f515107e2313c, GRILLAD d4a0ecdf2f01a3a14a4aa476229837c9966ac101.
| Domaine | Source de reprise identifiée | Adaptation obligatoire |
|---|---|---|
| Comptabilité | NAXA SERVICES supabase/functions/naxa-services-accounting/accounting_contract.ts ; ZIPPLE business/accounting/calculs.ts | ventes produits, coûts lots, journal équilibré, dettes et créances par activité/site, décimales quantités |
| Caisse | ZIPPLE business/cash-calculations.ts, CashDeskWorkspace.tsx, CashOutflows.tsx | unités fractionnaires et crédit, paiements mixtes, stock FEFO, reçu et permissions |
| Retours fournisseurs | ZIPPLE business/SupplierReturns.tsx et bulk3-supplier-returns.sql | lot, quantité, avoir, stock et solde BOOTIK |
| RH | NAXA SERVICES AttendanceProofJournal.kt, AttendanceEvidenceCard.kt, StaffRosterCard.kt, v21/v33 SQL ; GRILLAD AttendancePolicy | site, métier, rôle, GPS ponctuel, pas de suivi permanent |
| CRM et fidélité | ZIPPLE CrmWorkspace.tsx ; NAXA SERVICES v5_customer_referrals_promotions.sql et referral_contract.ts | crédit, consentement, fidélité et parrainage selon V1.1 |
| Notifications | NAXA SERVICES notification_contract.ts et v6 SQL | événements BOOTIK, destinataire, canal, idempotence |
| Support | GRILLAD SupportCenter.tsx / SupportThread.tsx ; NAXA SERVICES bridge | isolation BOOTIK, consentement, admin central réel |
| Rapports | GRILLAD PDF/XLSX web ; NAXA SERVICES NativeReportExport.kt | repris dans cette passe : données BOOTIK et garde serveur, formats locaux, pas de faux chiffres |
| Distributeurs | Réutiliser les moteurs communs BOOTIK et contrats B2B existants | WMS, lots/palettes, coût rendu, tarifs privés, tournée, livraison, double approbation |
Les sources ci-dessus existent ; leur présence ne signifie pas que leur qualification est complète. Les autres lignes que rapports restent à implémenter/qualifier. Règle : reprendre code et tests avec provenance, ne pas fusionner les bases, préserver les données et contrats BOOTIK, adapter Android/Web/API, valider CI et tests négatifs.