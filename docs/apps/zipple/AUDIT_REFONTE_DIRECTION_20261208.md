# ZIPPLE — Contre-audit de direction commerciale, 08/12/2026
**Auditeur : Principal ERP Product Architecture & Independent Quality Assurance Director.**
Base auditée : d847c0c4f955e58334a64b30b2f08536219cbd45 ; branche dédiée. Références normatives : ZIPPLE_REFONTE_EXPERIENCES_V1_0.md, ZIPPLE_V2_0.md, CONTINUITE_ZIPPLE.md. Audit de code et preuves CI, pas de vérification de révision actuellement servie, ni de recette sur téléphone réel.
## Verdict
Architecture de mutualisation, profil transversal et conservation des frontières serveur alignés. Direction commerciale seulement partiellement suivie : les dernières passes ont surinvesti les fonctions de compte et support au détriment de la spécialisation des métiers, des trois modes clients, de la qualité visuelle et du parcours initial. Aucun des 20 contextes n'a de dossier complet de recette conforme à §9 ; ne pas confondre avec absence de fonctionnalités. Recentrer sur R02/R03 et R05/R06, avec R04 et R07/R08 en parallèle. Aucun statut commercial vert.
## Matrice d'écarts
| Domaine | Preuve/constat | Verdict |
|---|---|---|
| R01 inventaire | code branche et CI 48005218005 vérifiés, SHA prod/APK servi non inspecté | partiel |
| R02 identité et activité | rôles N1 promoteur/manager/staff ; bulk2-operational-roles.sql server/floor/cashier ; station/substation et courier indépendants ; choix activité avant login, sélection multi-affectations et rotation Identity V2 non prouvés | P0 ouvert |
| R03 accueil métier | ExperienceShell et ZippleBusinessWorkspace ; Web accueil listait toutes cartes autorisées ; livreur pur sans snapshot commandes ne pouvait ouvrir missions ; stock/plonge/sécurité/multi-sites non spécialisés | P0 partiel, correction ci-dessous |
| R04 design | lampe/démarrage/connexion candidats, aucun contrôle vidéo comparatif ; hero HD non intégré, image 512x288 ; dashboards génériques, pas de preuve des 4 onglets natifs/tiroir ALPHA, Bento et animation complète | P1 partiel |
| R05 QR | GuestStudio : options réelles et aperçu schématique, pas de Comptoir Virtuel, média produit ou température publiée ; M1/M2/M3 non démontrés | P0 ouvert |
| R06 règlement | bulk2-group-pay.sql et fractionnement réutilisables, pas d'orchestration participant/mode et preuve multi-téléphones | P0 ouvert |
| R07 parité/offline | compilation et tests techniques, aucun dossier de recette 20 contextes / offline / responsive de cette refonte | P0 partiel |
| R08 qualité | 9 tests de contrat/rendu, tests Android unitaires, API/SQL profil ; aucune preuve E2E complète ; vieux tests navigateur local utilisent labels précédents et doivent être réconciliés | P0 ouvert |
| R09 release | branche isolée, continuité actualisée, aucune publication de cette refonte | partiel |
| Transversal profil | photo, historique de profil et préférences candidats Web/Android, tests SQL isolés ; mot de passe non raccordé, pas de recette caméra, pas d'activation hébergée | partiel |
| Support / sécurité | formulaire et outbox existants, pas de transport central bidirectionnel qualifié ni flux NAXA SECURITY ; accès support dépend du plan métier | P0 ouvert |
## Matrice de couverture (références, pas 18 applications)
| Profil | R | S | Constat actuel |
|---|---|---|---|
| Serveur | partiel | partiel | shell et droits service/floor ; affectation table individuelle à prouver |
| Livreur | partiel | hors périmètre | défaut de découverte corrigé ; service réel non activé, rehearsal existant |
| Cuisinière | partiel | hors profil autonome | poste cuisine, pas de dashboard spécialisé qualifié |
| Responsable | partiel | partiel | shell manager |
| Promoteur | partiel | partiel | shell promoteur |
| Multi-architecture | ouvert | consolidation seulement | pas de vue consolidée qualifiée |
| Plongeur | ouvert | hors périmètre | pas de contrat métier dédié constaté |
| Barmaid | partiel si bar | partiel | station bar/snack, mapping boissons Snack à qualifier |
| Caissière | partiel | partiel | caisse et commandes selon grants |
| Agent sécurité | ouvert | ouvert | pas de flux ni habilitations caméra qualifiés |
| Gestionnaire stock | ouvert | ouvert | accès stock actuellement manager/promoteur, ne pas élargir par UI |
| Client QR | partiel | partiel | menu/composition candidat ; modes collectifs non implémentés/qualifiés |
## Correctifs exécutés
- P0 : zp_business_snapshot exige zp_can_operate(order), alors que zp_connection_snapshot(page=missions) confirme restaurant et can_courier indépendamment. Web 2563ff8/fa14f92, Android 6b0830e : interroger endpoint missions lorsque le mode est inconnu ou restaurant, autoriser seulement si preuve positive pour staff, refuser Snack, ne pas attribuer commandes/caisse au livreur. Mode Restaurant sans Bar corrigé en Android. Configuration livraison réservée au promoteur conformément à zp_connection_write.
- P1 : accueil Web limité à trois actions prioritaires autorisées, profil hors raccourcis, explications de configuration réservées aux gestionnaires ; affichage état affectations au lieu de suggérer abonnement au livreur/cuisine. Android cartes d'actions et texte contextualisé, quatre essentiels maximum ; pas de photo HD ni de nouveau dashboard complet.
- df78c5d : deux tests de régression sur preuve livraison indépendante, absence de droit commande/caisse, exclusion Snack, promoteur, priorités accueil. CI 48006531762 déclenchée, résultat à vérifier.
## Ordre de clôture
1. R02/R03 : inventaire des droits stock/plonge/sécurité et multi-sites, contrat de rôle explicite et choix activité ; spécialiser les écrans sans donner les privilèges manager.
2. R05/R06 : preuve serveur des trois modes collaboratifs, isolation et règlements, puis UI QR immersive avec photos authentiques et variantes déclarées.
3. R04 : photo HD de provenance/licence vérifiée, design par métier, animation LOYABLE comparée, navigation native ALPHA conforme ; R07/R08 : recettes réelles et captures Web/Android, hors connexion, accessibilité, tests négatifs.
4. En parallèle : adaptateur Identity V2 ZIPPLE, transport support central et autorisations caméra ; ne pas qualifier les fonctions inexistantes.
5. R09 : publication uniquement après clôture des gates ; aucun déploiement ni migration hébergée dans cette passe.
