# BOOTIK — contre-audit organisation Solo / Équipe / Multisite — 08/12/2026

Baseline c4890ef36b7a3f6ef103b9996b6e3e4f726f170f; comptes précédents e2500b62 : CI 48039612537 SUCCESS, frontière 48039612113 SUCCESS. Mandat : refonte continue sans régression, en parallèle des lots stock, B2B, gaz, ZIPPLE et Android RC.

| Axe | Preuve dans l'existant | Écart / garde-fou |
|---|---|---|
| Promoteur unique | bootik_auth.sql bk_family_provision organisation crée identité, premier site et activité ; pas de fonction employé obligatoire | Mode Solo n'exige aucune création de compte; conserver opérations autorisées |
| Multi-sites | bk_family_provision site, activity, member-site; service.mjs sites() retourne affectations actives; clients valident permitsSite | Création centrale; session actualisée pour nouveaux sites; pas de faux site local |
| Habilitations | bk_assert_scope, bk_permits_operation, bk_resource_gate; scope_stamp; révocation member-site | Fonction fine absente des réponses login/refresh; certains rôles restreints; bk_permits_operation retourne true en absence de fonction (compatibilité historique à auditer avant durcissement); ne jamais déduire rôle depuis mode |
| Entitlements | service entitlement / bk_effective_plan / bk_has_capability par univers, matrice 16 capacités | Codes de fonction non limités par plan dans provision et member-role; ne pas activer une restriction UI seule; gestionnaire ACCÈS doit avoir droits opérationnels qualifiés, pas simple renommage |
| Sites et stocks | opérations scope org/app/member/site + activité; transfert expédition/réception et outbox isolée | Consolidation multi-sites et hiérarchie avancée à construire, aucun agrégat inventé; éviter double compte transit |
| Offline | cache clé org/membre/scope_stamp/site/action, durée de bail et reçus | Choix de présentation ne prolonge pas le bail; pas de confirmation distante hors réseau |
| Tarifs | §23.3 et politique JSON, abonnement par organisation/univers | Plafonds 2/3 proposés non explicitement confirmés; ne pas appliquer de quota nouveau. Organisation mixte reste arbitrage facturation ouvert. |

## Décision fondatrice et lot livré
Le choix Solo / Équipe / Multisite est confirmé comme orientation UX. Les axes univers, activité, mode, plan, fonction et affectations sont indépendants; Solo peut travailler sur plusieurs sites, aucun mode ne modifie un compte, abonnement, droits, données, stock ou partenaire. Changement réversible. Le Promoteur conserve les accès existants; les salariés ne choisissent pas un mode pour s'attribuer des droits. Les modes ne sont ni rôles IAM ni types de comptes supplémentaires. Première proposition à l'accueil authentifié, choix non bloquant et préférence de session; persistance serveur et présentation initiale de première utilisation à qualifier séparément. Pas de faux décompte d'équipe ni d'inférence d'organisation à partir du nombre de sites. Le mode multisite n'affiche que les sites authentifiés; navigation et sélection effectives vers routes/sites existants. Comparateur ACCÈS/PREMIUM dans Équipe, 3/4 contre 9/13 types; comparaison uniquement, pas attribution de plan ou de droits. Codes Gestionnaire / site_manager indicatifs dans le catalogue, pas un contrat d'habilitation. Tests Web/Kotlin candidats.
 
## Contrat cible à qualifier avant changement de droits
1. Récupérer contexte fonction/plan par univers, authentifié et actualisé; plan actif et fonctions serveur, non déduits du mode local. Compatibilité membres historiques et sessions révoquées en cas de changement de portée.
2. Implémenter grille de fonctions ACCÈS/PREMIUM côté serveur pour demandes, approbation, provisionnement, attribution et appels directs; contrôler à la fois formule, activité/site, ressources, action et plafonds; maintenir toutes les opérations essentielles ACCÈS (notamment B2B, stock, caisse, achats, réception, recouvrement) via rôle approprié. Pas de restriction avant couverture fonctionnelle.
3. Promotion/rétrogradation transactionnelles: conserver identités et historiques, planifier réaffectations, aucun effacement ni compte orphelin; droits revus, sessions et caches invalidés, reprise de brouillons vérifiée. Aucun basculement de droits avant plan serveur confirmé.
4. Multisite: site appartenant à org/univers, activités autorisées, stock local + transit, agrégats autorisés, devises/unités cohérentes, distinction vue organisation et site actif. Toute mutation reste sur un site identifié. Création et transfert testés deux tenants, deux sites, deux activités, expiration/révocation et offline.
5. Plafonds de sites proposés restent ouverts : pas de quota code ni facturation automatique. Ne pas modifier la formule historique ni autres applications. 
6. Lots parallèles ouverts: spécialisation 22 profils et fonctions; D4B caisse/stock séparation; animation RC qualification visuelle; réseau distributeur, gaz, prévision et pont ZIPPLE. Aucun chantier déclaré fini sur preuve de ce lot seul.

Aucune migration hébergée, aucun compte réel, pas de publication volontaire; audit de faisabilité et code candidat UI, pas preuve E2E de la nouvelle architecture. CI nouvelle à vérifier.
