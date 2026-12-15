# NAXA RH — Document de continuité
**15 décembre 2026 — Initialisation documentaire**
Branche dédiée work/naxa-rh créée depuis main sur demande explicite du propriétaire. Aucun merge ni modification intentionnelle de main. Aucun déploiement, migration, changement de production ou modification de JOBLY. 
## Références canoniques de cette branche
- [Cahier maître V1.0](NAXA_RH_CAHIER_DES_CHARGES_V1.md) — 60 modules/12 univers, 24 recommandations, contrats JOBLY, 12 bulks, sécurité et paie. Commit 78de85eaf2c5bb140d747d3204d2b43e98b317b6 ; relecture GitHub : 60 modules de RH01 à RH60, 60823 caractères.
- [Matrice de qualification](NAXA_RH_MATRICE_RECETTES.md) — 60 recettes minimales + 16 campagnes transversales, toutes NON EXÉCUTÉES. Commit d76264bc873fb24bd7241dc829fa24ff57c63b91.
- Règles groupe : ../../AGENTS.md, ../ARCHITECTURE_CIBLE.md, ../CONTINUITE.md. La demande explicite de branche déroge à la règle main uniquement pour NAXA RH. Le périmètre historique des autres applications n'est pas modifié.
## Tableau de vérité
| Périmètre | État | Preuve / réserve | Prochaine action |
|---|---|---|---|
| Branche | 🟢 | création GitHub confirmée | maintenir isolation |
| Cahier maître | 🟢 documentaire | 60 modules relus, commit ci-dessus | revue contradictions et arbitrages |
| Matrice initiale | 🟢 documentaire | commit ci-dessus ; recettes NON EXÉCUTÉES | compléter liens route/test/CI |
| B00 audit patrimoine | 🟡 | documents historiques lus ; code exhaustif non vérifié, recherche sans résultat | inventaire branches, arbres, composants, migrations, versions, licences |
| B01 IAM/architecture | ⚪ | conception seulement | auditer NAXA Identity, isolation et backend Replay |
| B02 dossiers/contrats | ⚪ | non construit | implémenter après IAM |
| B03 temps/planning | ⚪ | non construit | récupérer mécanismes GRILLAD/HOTEL/BOOTIK/SERVICES |
| B04 paie/commissions | ⚪ | barèmes non certifiés, aucun moteur | revue expert local et jeux d'or |
| B05 performance/finance | ⚪ | non construit | définir preuves et attribution |
| B06 JOBLY Connect | 🟡 conception | contrat cible défini ; API réelle et écriture JOBLY non vérifiées | audit code recruteur et habilitations, contrat bilatéral |
| B07 formation/carrière | ⚪ | non construit | cartographie compétences et JOBLY |
| B08 conformité/HSE | 🟡 cadrage | sources officielles repérées ; analyse juridique non achevée | expert droit social, DGI, CNPS et privacy |
| B09 connecteurs ERP | ⚪ | mapping documentaire seulement | vérifier composants, contrats et source de vérité |
| B10 Android/IA/notifications | ⚪ | non construit | design, routes, socle et tests |
| B11 qualification intégrale | ⚪ | aucune campagne, aucun APK | exécuter sur SHA cible |
| Publication/migration Production | ⚪ | non autorisées pour cette passe | autorisation distincte après qualification |
🟢 signifie ici uniquement preuve documentaire ou opération Git, jamais produit livré. 🟡 = ouvert/partiel, 🔴 = blocage ou échec établi, ⚪ = non exécuté. Aucun rouge technique n'est déclaré sans test, ce qui ne signifie pas absence de risque. 
## Reprise impérative
1. Ne pas recréer le cadrage. Lire les deux documents, les décisions groupe, puis inspecter le HEAD courant de work/naxa-rh et le patrimoine des branches des applications.
2. B00 : établir l'inventaire par SHA et le registre réutiliser/adapter/créer/écarter avec preuve de compatibilité, identifier sources canoniques et non-régression.
3. Contrôler le vrai code JOBLY recruteur sur branche active : API, organisation, candidature, offre et décision ; aucun changement JOBLY sans mandat de branche/écriture approprié.
4. En parallèle, préparer ADR IAM, design system, modèle tenant et contrats d'événements, plan de qualification paie camerounaise et privacy ; ne pas appliquer de migration Production.
5. Pour chaque bulk, enregistrer décision, fichiers et SHA, test ID, lien CI, résultat réel, réserve, dépendance, prochain geste. Reprendre uniquement les réserves ouvertes. Ne pas inventer de preuves ou qualifier une maquette.
## Décisions et risques
Le produit autonome et le lien JOBLY sont demandés. Android natif initial, marque vert pétrole/jaune, modèle Accès/Premium par effectifs, SLO et architecture proposés à valider. Pas de tarifs définitifs, barèmes ou règles de paie certifiés. Le dépôt est public selon le contrôle initial : aucune donnée personnelle, aucun secret. Les schémas/flux décrits sont conceptuels, non constatés. Le dépôt JOBLY est séparé ; l'accès en écriture n'a pas été qualifié dans cette passe. Règle FAM-020 mensuel/annuel 12 pour 10 préservée. 
