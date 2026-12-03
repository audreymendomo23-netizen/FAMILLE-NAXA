# M4-A — Registre des interactions transversales
Référentiel 03/12/2026. Scénarios existants réutilisés, nouveaux cas intégrés aux deux recettes existantes. Aucun test de production, aucune donnée réelle. Le niveau de preuve est distinct de l'état de construction.
| ID | Interaction | Attendu | Recette existante | État au départ |
|---|---|---|---|---|
| I01 | Auth temporaire -> CRM | refus | managed_password_real_auth | à exécuter |
| I02 | Auth prête + produit planned -> CRM | refus | managed_password_real_auth | à exécuter |
| I03 | Auth prête + produit actif + territoire -> CRM | création et lecture propres | managed_password_real_auth | à exécuter |
| I04 | Rejeu CRM identique / modifié | même ID / refus | managed_password_real_auth | à exécuter |
| I05 | Territoire hors scope | refus | managed_password_real_auth | à exécuter |
| I06 | Rapport transmis puis nouvel ajout | refus | managed_password_real_auth | à exécuter |
| I07 | Commercial sans mandat -> supervision | aucun mandat | managed_password_real_auth + managed_browser | à exécuter |
| I08 | Commercial -> registre administratif | refus | managed_password_real_auth | à exécuter |
| I09 | Responsable temporaire -> supervision | refus | managed_password_real_auth | à exécuter |
| I10 | Commercial -> configuration mandat | refus | managed_password_real_auth | à exécuter |
| I11 | Admin AAL2 -> mandat multi-régions -> RM AAL1 | agrégat déclaré limité | managed_password_real_auth | à exécuter |
| I12 | RM -> données brutes du collaborateur / soumission | aucune lecture brute / refus | managed_password_real_auth | à exécuter |
| I13 | Révocation scope RM -> supervision | aucun résultat du produit | managed_password_real_auth | à exécuter |
| I14 | Admin UI -> mandat 0/1/2 régions | bloqué/bloqué/possible | managed_browser | à exécuter |
| I15 | Commercial UI -> administration régionale | absence | managed_browser | à exécuter |
| I16 | KYC -> décision -> notifications | transition et audience | kyc/notifications_assertions | acquis candidat 23f365a0 |
| I17 | CRM -> preuve terrain -> transmission | contrôle et immutabilité | crm/field_portfolio_assertions | acquis candidat 23f365a0 |
| I18 | Client LOYABLE -> espace STAFF | refus | managed_password_real_auth | acquis local historique d1213032 |
| I19 | BA -> renouvellement -> commission | plafonds et anti-rejeu | ba_ledger_assertions | acquis candidat 23f365a0, source canonique ouverte |
| I20 | Support -> chat -> visiteur | échange et isolation | chat_browser/chat_assertions | acquis candidat 23f365a0 |
| I21 | Révocation session / reset / reprise | blocage et récupération | managed_password_real_auth | acquis local historique d1213032 |
| I22 | Interactions Finance/BA/BI avec produits réels | données canoniques, écritures atomiques | non raccordé | bloqué |
| I23 | Concurrence multi-écrivains et perte réseau en production | unicité, reprise, aucun effet double | à qualifier dans recettes existantes | ouvert |
| I24 | Parcours hébergé STAFF multi-appareil | accès et transitions réels | à qualifier après publication | bloqué |
Cette liste est un premier registre de 24 familles, pas un inventaire exhaustif de toutes les combinaisons. I01–I15 sont des familles nouvellement raccordées à la recette, non des preuves vertes anticipées. Cas critiques restants : interactions interproduits, charge/concurrence réelle, correction managériale, notification externe, cycle KYC approuvé, paiements et BI. Ne pas assimiler les résultats déclaratifs aux ventes confirmées.

## Relevé CTO
- dddd608f : SQL métier passé avant échec navigateur 47222854964 ; I14 reste rouge (ciblage accessible du responsable). Correctif UI et recette en cours de qualification. I01–I13 non promus sans verdict Auth réel 47222855005. Dry-run Supabase régional positif, annulé ; aucune activation réelle. I22–I24 inchangés.


## Preuves terminales — 04/12/2026
I01–I13 : vert local réel, dddd608f run 47222855005 job 144669375777, marqueur CONTROL_MANAGED_CRM_REGIONAL_INTERACTIONS_PASS. I14–I15 : vert Chromium fixtures, a5ffc92e run 47223316909 SUCCESS. Les précédents I16–I21 restent acquis dans leur périmètre. I22–I24 non clos. Socle régional installé hébergé, 2 tables supplémentaires RLS et 3 RPC, aucun compte ni produit activé. Pas de qualification hébergée par extrapolation ; matrice de 24 familles initiales non exhaustive.
