# Décisions et arbitrages — BULK 0
Date : 01/12/2026. Préparation uniquement. Les propositions ne valent ni autorisation ni qualification.

- Règles explicites de cette passe : préparation seulement, huit cibles, NAXA/JOBLY donneurs en lecture seule, aucune publication/migration de production/dépense. Source MASTER_CONTINUITE §1 et mandat du 01/12.
- AGENTS.md blob df5abeeae4200f278320d87cdc3bdb5a521c046c : main seul, aucune branche/PR sans demande explicite, preuve réelle, dépôt public.
- docs/DECISIONS.md blob a644d189fef8cd5cfce4aa87fd2164069b4702a8 : titres arbitrages paiement et Firebase COTIZ 29/11 identifiés; texte intégral à consolider.
- Priorité : décision validée la plus récente applicable au produit, puis CDC; divergence à arbitrer, pas de règle commerciale inventée. Aucun changement de gouvernance effectué.

## 01/12 — Lecture du registre central (113 lignes, blob a644d189fef8cd5cfce4aa87fd2164069b4702a8) et architecture (31 lignes, blob f14c6da9a8415420c5f1e108b6e1f85a6d082b5c)
- FAM-020 : mensualité/année seulement, annuel 10x. Exceptions GRD-014 : Access 12x, Premium 10x ; COT-020 : remise 15 %. NAXA HOTEL hors périmètre : exception FAM-025. Interdire portage de billing-core ancien acceptant 3/6 mois sans adaptation.
- FAM-003 main seulement; FAM-014–019 identité et administration dédiée, métadonnées agrégées, pas de transactions détaillées. Contradiction possible avec SSO; distinguer fédération autorisée et fusion des identités.
- COT-025 rapprochement SMS documentaire, pas d'API de paiement; COT-027 Firebase B6 seulement. COT-026 ancienne revue indépendante externe contredite par le prompt COTIZ §11–13 et complément DRAW 30/11 (blob 2db0e818738b92b6e54b97f6e68631e38829e2e7, lecture de la fin) : validation interne et P1–P6, inclusion sans téléphone/clic obligatoire, aucun passage B3 ni fermeture sans DRAW B2-16.01/02. Priorité à arbitrage ultérieur explicite; conserver historique, ne pas activer.
- ZIP-003 tarifs spécifiques; ZIP-005 entitlements détaillés ouverts. GRD-017 unique exception Connect, caisses et commandes séparées.
- Extension WideMeet B7–B12 (blob cfe96b3595d4456f0369ba64f6bf8f43f2e827e9, lignes 1–25 examinées): cadrage différé, aucun nouveau module requis pour fermer B1–B6; le fait que V2 contienne du code ne lève pas ce verrou. Vérifier addenda ultérieurs avant arbitrage.
- FAM-012 annonce Next/React19 ; les 8 manifests effectifs déclarent React18/Vite5. Ne pas imposer de migration de framework en BULK0. FAM-011 Android à vérifier dans Gradle. Aucun changement de décisions originales.
