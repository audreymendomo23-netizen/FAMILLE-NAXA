# NAXA RH — Document de continuité
**15 décembre 2026 — Initialisation documentaire**
Branche dédiée work/naxa-rh créée depuis main sur demande explicite du propriétaire. Aucun merge ni modification intentionnelle de main. Aucun déploiement, migration, changement de production ou modification de JOBLY. 
## Références canoniques de cette branche
- [Cahier maître V1.1](NAXA_RH_CAHIER_DES_CHARGES_V1.md) — 60 modules/12 univers, 21 recommandations, contrats JOBLY, 12 bulks, sécurité et paie. Commit 28469df8e6fd26f86676dfb3591586a3965a8b3a ; 60 modules conservés.
- [Matrice de qualification](NAXA_RH_MATRICE_RECETTES.md) — 60 recettes minimales + 16 campagnes transversales, toutes NON EXÉCUTÉES. Dernier commit : 0985822b9e6a231834eea5a0afd4c4fe14c431b5.
- Règles groupe : ../../AGENTS.md, ../ARCHITECTURE_CIBLE.md, ../CONTINUITE.md. La demande explicite de branche déroge à la règle main uniquement pour NAXA RH. Le périmètre historique des autres applications n'est pas modifié.
## Tableau de vérité
| Périmètre | État | Preuve / réserve | Prochaine action |
|---|---|---|---|
| Branche | 🟢 | création GitHub confirmée | maintenir isolation |
| Cahier maître | 🟢 documentaire | 60 modules relus, commit ci-dessus | revue contradictions et arbitrages |
| Matrice initiale | 🟢 documentaire | commit ci-dessus ; recettes NON EXÉCUTÉES | compléter liens route/test/CI |
| B00 audit patrimoine | 🟡 | 20 donneurs, 6 arbres Git, 6 catalogues Supabase (1769 tables), ACL ciblés et parité 2 RPC JOBLY, 4 runs historiques Jobly | dépendances/licences, branches restantes, contraintes et façades famille_core, Replay Famille, Storage, tests d'isolation et non-régression |
| B01 IAM/architecture | ⚪ | conception seulement | qualifier famille_core et NAXA Identity, isolation et Replay Famille |
| B02 dossiers/contrats | ⚪ | non construit | implémenter après IAM |
| B03 temps/planning | ⚪ | non construit | récupérer mécanismes GRILLAD/HOTEL/BOOTIK/SERVICES |
| B04 paie/commissions | ⚪ | barèmes non certifiés, aucun moteur | revue expert local et jeux d'or |
| B05 performance/finance | ⚪ | non construit | définir preuves et attribution |
| B06 JOBLY Connect | 🟡 conception | routes et 2 RPC réelles, parité de définition PROD/E2E ; passerelle inter-tenant non construite | audit code recruteur et habilitations, contrat bilatéral |
| B07 formation/carrière | ⚪ | non construit | cartographie compétences et JOBLY |
| B08 conformité/HSE | 🟡 cadrage | sources officielles repérées ; analyse juridique non achevée | expert droit social, DGI, CNPS et privacy |
| B09 connecteurs ERP | ⚪ | mapping documentaire seulement | vérifier composants, contrats et source de vérité |
| B10 Android/IA/notifications | ⚪ | non construit | design, routes, socle et tests |
| B11 qualification intégrale | ⚪ | aucune campagne, aucun APK | exécuter sur SHA cible |
| Publication/migration Production | ⚪ | non autorisées pour cette passe | autorisation distincte après qualification |
🟢 signifie ici uniquement preuve documentaire ou opération Git, jamais produit livré. 🟡 = ouvert/partiel, 🔴 = blocage ou échec établi, ⚪ = non exécuté. Aucun rouge technique n'est déclaré sans test, ce qui ne signifie pas absence de risque. 
## Reprise impérative
1. Ne pas recréer le cadrage. Lire les deux documents, les décisions groupe, puis inspecter le HEAD courant de work/naxa-rh et le patrimoine des branches des applications.
2. B00 : reprendre le registre technique versionné ; compléter branches restantes, dépendances/licences, tests et schémas en lecture seule ; ne pas refaire l'inventaire initial.
3. Contrôler le vrai code JOBLY recruteur sur branche active : API, organisation, candidature, offre et décision ; aucun changement JOBLY sans mandat de branche/écriture approprié.
4. En parallèle, préparer ADR IAM, design system, modèle tenant et contrats d'événements, plan de qualification paie camerounaise et privacy ; ne pas appliquer de migration Production.
5. Pour chaque bulk, enregistrer décision, fichiers et SHA, test ID, lien CI, résultat réel, réserve, dépendance, prochain geste. Reprendre uniquement les réserves ouvertes. Ne pas inventer de preuves ou qualifier une maquette.
## Décisions et risques
Le produit autonome et le lien JOBLY sont demandés. Android natif initial, marque vert pétrole/jaune, modèle Accès/Premium par effectifs, SLO et architecture proposés à valider. Pas de tarifs définitifs, barèmes ou règles de paie certifiés. Le dépôt est public selon le contrôle initial : aucune donnée personnelle, aucun secret. Les schémas/flux décrits sont conceptuels, non constatés. Le dépôt JOBLY est séparé ; l'accès en écriture n'a pas été qualifié dans cette passe. Règle FAM-020 mensuel/annuel 12 pour 10 préservée. 

## BULK00 — passe 1 et décision de périmètre (15/12/2026)
R22, R23, R24 retirées sur décision du propriétaire ; 60 modules et JOBLY Connect intacts, 21 recommandations restantes. [Rapport technique BULK00](NAXA_RH_BULK00_AUDIT_PATRIMOINE.md), commit 9eee442fc965878358a13a09d7f928fb070fdc42. 15 732 entrées Git sur les trois main, 20 composants donneurs inspectés, trois arbres de branches complémentaires. Contradictions prioritaires : moteur de paie historique = prévisualisation, billing-core autorise 3/6 mois (incompatible FAM-020), whitelists app/tenant historiques, lecture JOBLY peut muter état candidature, API recruteur non qualifiée pour intégration machine-to-machine, sauvegarde Drive non qualifiée RH. Aucun test CI ni migration exécuté ; B00 demeure jaune. Ne modifier aucun donneur, aucun main, aucune production. 

## BULK00 — passe 2 (15/12/2026)
Rapport technique complété §7 : commit de69ecda6bc0c521145882e7be652fe0ab02c100. 6 projets Supabase interrogés en lecture seule (1769 tables, 1752 RLS). 17 tables sec_private sans RLS mais sans DML direct anon/authenticated : réserve défense en profondeur, pas fuite prouvée. famille_core organizations/memberships/applications/organization_apps existent, candidat au socle IAM. Deux NAXA distincts ; pointage individuel et rapports présents en Replay historique, non constatés en Prod historique. JOBLY PROD/E2E : mêmes définitions des deux RPC lot6, service_role uniquement parmi rôles testés ; ACCEPT entraîne HIRED et clôture vivier, pas de transfert RH. Ne jamais rejouer ACCEPT pour synchroniser. 4 runs historiques Jobly success au SHA natif inspecté, pas de recette RH. Prochain geste : qualification contraintes, RPC, Storage et dépendances, stratégie Replay Famille et tests donneurs ; B00 reste JAUNE. Aucune migration, aucun changement des donneurs ou de production.
