# BOOTIK — Document de continuité V1.1

## POLITIQUE ANDROID — CANAL RC — Préversion finale — BOOTIK

**Mandat fondateur — 07/12/2026 — lecture obligatoire par toute IA avant toute action.**

Périmètre : expérience Android native, de l'ouverture à la déconnexion, reprise des modules existants ; couleurs dynamiques Material You prioritaires (palette de secours sur anciens Android), Edge-to-Edge, quatre onglets métier adaptés au produit + tiroir pour compte/destinations secondaires, gestes natifs et internes sans conflit, retour prédictif, Navigation 3, Bento UI, Plus Jakarta Sans / Inter (police arabe adaptée), Material Symbols Rounded 400, transitions partagées, ressorts, micro-interactions, skeleton shimmer et accessibilité. Ne pas copier les écrans métier de LOYABLE tels quels : adapter à la solution et à son cahier gelé. Aucun changement Web/PWA/backend, breakpoints ou autre application par ce mandat.

Le canal choisi concerne les bibliothèques Android d'expérience/navigation, pas le statut de livraison commerciale ni le niveau de sécurité. Authentification, droits, finances, paiements et stockage restent sur socles stables et qualifiés. Versions exactes épinglées, compatibilité SDK/AGP/Kotlin/Compose vérifiée, branche isolée si nécessaire, CI et recettes par SHA, aucun contournement de tests ou fusion forcée. En l'absence de version du canal demandé pour une bibliothèque, consigner le manque et conserver le stable compatible jusqu'à disponibilité ; ne pas inventer de version ni rétrograder vers un ancien prérelease uniquement pour l'étiquette. Aucun passage automatique en production, aucun APK commercial sans preuves et mandat applicable.

**Décision spécifique :** Privilégier les Release Candidates compatibles pour l'expérience Android, fonctionnalités quasi figées ; adapter la navigation aux parcours commerce, stock et vente. Pas de promotion d'Alpha ou Beta non autorisée ; si RC absente, stable compatible.

**Rôle de pilotage :** Principal Android Portfolio Architecture & Release Governance Architect ; reprendre les décisions métier et le dernier état CI de cette branche avant exécution.

---


## Mandat complémentaire — 04/12/2026
Lead Backend & Supabase Architect autorisé pour aligner BOOTIK sur Supabase Edge Functions, Cloudflare Pages et MY NAXA ; réutiliser le code métier et les rôles natifs, aucun nouvel hébergeur ni dépense. Mandats précédents maintenus. Auditer chaque réponse et préserver toutes recettes.


## Gouvernance permanente du chantier de raccordement MY NAXA / BOOTIK — 04/12/2026
Le fondateur autorise le Cloud Infrastructure & Platform Engineering Lead — SRE sur BOOTIK en complément du Chief Integration Architect & Senior Full-Stack Engineering Lead transverse. Règle de clôture obligatoire pour toute IA : auditer le point traité, identifier le rôle le plus expert, comparer le périmètre des actions nécessaires au mandat actif, indiquer couverture intégrale/partielle/hors mandat et décision de maintien ou demande explicite d'autorisation. Ne pas redemander un accord déjà donné ; aucune dépense, nouvelle souscription payante, modification DNS, migration de production non validée ni extension métier sans accord spécifique. Référence normative : [MY NAXA — gouvernance d'exécution](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/work/naxa-control-20261203/docs/naxa-control/CONTINUITE.md). Tests existants et preuves avant vert.

> **Date de référence :** 21 novembre 2026  
> **Statut :** décisions métier structurantes validées ; spécification V1.1 figée pour la conception ; implémentation non attestée par ce document.  
> **Document associé :** [Cahier des charges BOOTIK V1.1](BOOTIK_CAHIER_DES_CHARGES_V1.1.md)  
> **Historique :** le cahier historique `7 famille naxa/01-cahiers-des-charges/02-bootik.md` (V1.0 du 31 octobre 2026) est conservé comme source historique. La présente V1.1 le complète et le remplace pour les arbitrages contradictoires ; elle n'autorise aucune suppression de fonctionnalité métier déjà validée sans décision expresse.

## 1. Règle de continuité et priorité des sources

BOOTIK est une application de la Famille NAXA. Pour toute reprise :

1. Le présent document fixe les décisions de continuité BOOTIK.
2. Le cahier BOOTIK V1.1 fixe le périmètre fonctionnel et les critères d'acceptation.
3. Les décisions explicites prises par le propriétaire du projet le 21 novembre 2026 prévalent sur les anciennes hypothèses divergentes.
4. Le cahier historique V1.0, les prompts historiques et les autres documents Famille NAXA restent consultables pour identifier les fonctionnalités à préserver ; ils ne réactivent pas un tarif ou un profil supprimé par une décision récente.
5. Une capacité décrite comme cible, exigence ou critère n'est pas réputée codée, testée, déployée ou opérationnelle sans preuve technique.

Les statuts documentaires sont : **[V] validé**, **[P] proposition**, **[O] ouvert**, **[C] constaté**, **[B] bloqué**. Les fonctionnalités métier approuvées ne sont pas renégociées implicitement pendant le développement.

## 2. Décisions figées au 21 novembre 2026

### 2.1 Deux univers métier

- **Détaillants :** première priorité de construction.
- **Distributeurs :** deuxième phase, mais le modèle de données, les contrats, les identifiants, les catalogues, les stocks, les tiers, la facturation, les droits et les APIs doivent être compatibles dès la conception initiale.
- Un même produit BOOTIK présente deux univers séparés. Les parcours, menus, règles commerciales, tableaux de bord, rôles et droits ne sont pas fusionnés.
- Le socle technique partagé ne justifie jamais de fusionner les caisses, stocks, dettes, marges, journaux ou comptes entre activités, sites ou organisations.

### 2.2 Les 14 profils Détaillants

1. Boutique
2. Supérette
3. Poissonnerie
4. Boulangerie
5. Shopping — vêtements, chaussures, sacs, bijoux et accessoires de mode
6. Alimentation
7. Cave
8. Quincaillerie
9. Parfumerie
10. Boucherie
11. Ferme
12. Dépôt de gaz
13. Supermarché
14. Brocante

La Brocante est un profil validé. Elle gère les articles uniques ou d'occasion, leur état, provenance, photos, estimation, prix négociable, historique et vente. Un article unique ne peut pas être vendu en quantité supérieure à son stock disponible.

Le profil historique « petite pharmacie informelle » n'est pas un 15e profil V1.1 : il reste un élément historique [O], non activé dans le catalogue V1.1 sans décision et validation de conformité distinctes. BOOTIK ne remplace pas NAXA Pharmacie.

### 2.3 Profils Distributeurs

Huit profils sont retenus :
1. Boissons et brasseries.
2. Gaz et énergie domestique.
3. Produits alimentaires de grande consommation.
4. Produits frais, réfrigérés et surgelés.
5. Hygiène et entretien domestique.
6. Beauté et soins personnels.
7. Importateurs et distributeurs de marques.
8. Agro-intrants et alimentation animale.

Un distributeur peut exercer plusieurs activités, mais chaque activité garde son catalogue, ses lots, unités, règles de stockage, autorisations documentaires, tarifs, marges et indicateurs.

### 2.4 Tarifs confirmés — mensuels et annuels

| Univers | ACCÈS | PREMIUM |
|---|---:|---:|
| Détaillants | 4 000 FCFA/mois | 10 000 FCFA/mois |
| Distributeurs | 10 000 FCFA/mois | 25 000 FCFA/mois |

- Seules les périodicités mensuelle et annuelle sont autorisées (décision du 26 novembre 2026).
- Le palier Pro générique est supprimé et ne doit pas réapparaître dans les écrans, données de référence, rapports, tests ou textes commerciaux BOOTIK.
- ACCÈS conserve l'ensemble des fonctions métier essentielles, dont l'ERP et le CRM complet pour les Distributeurs.
- PREMIUM ajoute des capacités avancées de dimensionnement, d'organisation multiniveau, de consolidation, de contrôle et d'automatisation ; il ne déverrouille pas artificiellement les opérations fondamentales.
- Une souscription Promoteur couvre l'organisation et son réseau de sites du même univers ; ne pas facturer mécaniquement chaque caisse, dépôt ou boutique comme un abonnement indépendant.
- Essai initial : 72 heures d'utilisation gratuite sans paiement préalable, à compter de l'activation serveur, pour la formule choisie ; non réinitialisable par réinstallation ou recréation locale du compte. À expiration, paiement confirmé requis pour poursuivre les opérations payantes ; données conservées.
- Annuel : 12 mois au prix de 10, soit 16,67 % de ristourne. Durées 3 et 6 mois supprimées et refusées par le contrat BOOTIK.
- L'IA opérationnelle est incluse dans l'abonnement ; pas de facturation par requête.
- La confirmation, l'activation des droits et la réconciliation passent par le circuit canonique de paiement NAXA/KIOSKO après qualification réelle de son état. Un écran ou une référence saisie ne vaut pas confirmation de paiement.

### 2.5 Grille tarifaire applicable

| Univers / formule | Mensuel | Annuel |
|---|---:|---:|
| Détaillants ACCÈS | 4 000 | 40 000 |
| Détaillants PREMIUM | 10 000 | 100 000 |
| Distributeurs ACCÈS | 10 000 | 100 000 |
| Distributeurs PREMIUM | 25 000 | 250 000 |

Montants en FCFA. Le contrat BOOTIK valide exclusivement 1 ou 12 mois avant appel au moteur commun ; les autres solutions restent inchangées.

## 3. Interconnexion Détaillants ↔ Distributeurs : décision structurante

L'extension de l'écosystème par activité est une exigence V1.1, pas un simple lien WhatsApp.

- BOOTIK maintient un référentiel de métiers/secteurs et une matrice de compatibilité entre chaque profil Détaillant, les familles d'articles qu'il achète et les profils Distributeurs capables de le servir.
- Le rapprochement prend aussi en compte la zone desservie, la gamme réellement disponible, les conditions commerciales, la capacité logistique, le statut du distributeur et les éventuelles restrictions.
- Le détaillant peut demander une connexion, accepter une invitation ou utiliser un annuaire de partenaires qualifiés. Le distributeur accepte ou refuse la relation. Aucun partage de portefeuille client n'est implicite.
- Un détaillant peut travailler avec plusieurs distributeurs compatibles ; il peut désigner un distributeur préféré par famille de produits. Aucune exclusivité commerciale n'est imposée par BOOTIK.
- Une connexion active permet un catalogue B2B autorisé, des prix contractuels visibles par le seul détaillant concerné, des disponibilités, des commandes, des confirmations, des factures, des livraisons, des retours et un historique.
- Les données du détaillant restent dans son tenant ; le distributeur ne voit que les données partagées nécessaires à la relation, à ses commandes et à son recouvrement.
- Les références d'un même produit peuvent être rapprochées par GTIN/code-barres ou par correspondance contrôlée. Ne jamais fusionner automatiquement deux fiches qui se ressemblent.

### 3.1 Réapprovisionnement et validation humaine

Le comportement cible est le suivant :

1. Un seuil, une prévision ou une rupture imminente déclenche une alerte de stock.
2. Le moteur propose une quantité fondée sur les ventes, le stock disponible, les réservations, les commandes ouvertes, le délai fournisseur, le stock de sécurité, les unités/conditionnements et le minimum de commande.
3. Selon une règle activée par le Promoteur, BOOTIK crée soit un brouillon à valider par le détaillant, soit une demande/commande préremplie transmise automatiquement au distributeur préféré dans l'état **En attente de validation du distributeur**.
4. **La validation humaine du distributeur est obligatoire** avant acceptation commerciale définitive, réservation ferme et préparation.
5. Toute modification de prix, quantité, substitution, frais ou date par le distributeur exige l'acceptation du détaillant avant de devenir définitive.
6. L'acceptation, le refus, la proposition alternative, la réception partielle, la réception complète et le litige sont journalisés.
7. Une clé d'idempotence empêche une même alerte de créer plusieurs commandes identiques.
8. Les paramètres d'automatisation sont bornés : produits admissibles, distributeur cible, quantités maximales, montant maximum, fréquence, créneau, plafond de crédit et règles d'arrêt.
9. Sans connexion réseau, l'application prépare la demande localement et la met en file ; elle ne prétend pas qu'elle a été transmise ou acceptée.

Ce mécanisme automatise la préparation et, sur opt-in explicite, la transmission d'une demande soumise à validation humaine ; il n'autorise jamais une IA ou un seuil de stock à engager seul un achat ferme.

## 4. Fonctionnalités à préserver sans régression

Tous les éléments ci-dessous restent dans le périmètre BOOTIK ; leur présence dans V1.0 impose de les couvrir dans la nouvelle recette.

### Détaillants
- Caisse multi-caisses et multi-sites, sessions, fonds initiaux, entrées/sorties, clôtures, écarts, annulations et remboursements tracés.
- Ventes espèces, Mobile Money, carte/TPE, virement, crédit client et paiement mixte ; acomptes, retours, avoirs, devis, factures, reçus, impression Bluetooth et partage préparé WhatsApp.
- Prix détail/gros, listes de prix, remises conditionnelles et validations.
- Catalogue, catégories, marques, SKU, codes-barres, variantes, unités et conversions, coût d'achat, coût moyen pondéré, lots et péremptions.
- Import Excel/CSV, export, modèles par profil, inventaires par scan, pertes/casse, ajustements, transferts entre sites et traçabilité des mouvements.
- Emplacements physiques hiérarchiques, recherche d'emplacement.
- Ardoise, plafonds, acomptes, paiements partiels, échéances, relances ; registre séparé des dettes fournisseurs.
- CRM, historique, fidélité, points, QR client, parrainage client et roue promotionnelle plafonnée et auditée.
- Fournisseurs, comparatifs, commandes, réception partielle/complète, facture fournisseur par photo/OCR si disponible, dette et paiements partiels.
- Dépenses, charges récurrentes, justificatifs, trésorerie, résultat de gestion, journaux et exports.
- Personnel, rôles, commissions, salaires/avances/primes si activés, présence, objectifs et audit.
- Multi-boutiques, stock consolidé et transferts acceptés par le site receveur.
- Dépôt de gaz : pleines/vides, marque, capacité, consigne, caution, retours, défauts, livraison, détenteur et propriétaire.
- Mobile Money accessoire séparé de la caisse de marchandises.
- Fonctionnement hors connexion, synchronisation idempotente, notifications et messages WhatsApp préparés.
- Assistance IA explicable, qui propose sans réaliser d'action sensible à la place d'un humain.

### Distributeurs
- ERP complet : achats, fournisseurs, importations, entrepôts, inventaires, lots, coût de revient, ventes B2B, prix, factures, encaissements, crédit, retours, livraisons, véhicules, commerciaux, territoires et comptabilité de gestion.
- CRM B2B complet : comptes détaillants, contacts, qualification, segmentation, interactions, visites, prospects, opportunités, portefeuille commercial, relances, réclamations, contrats, historique des commandes et recouvrement.
- Réseau de détaillants connectés et commandes issues des alertes de stock.
- Traçabilité de bouteilles consignées, emballages, palettes, fûts, produits frais, produits importés et produits soumis à des justificatifs.

## 5. Socle technique et règles d'architecture

- Conserver l'isolation par application, organisation, activité, site, dépôt, caisse, utilisateur et relation B2B.
- Une fonction partagée est un service technique ; elle ne doit pas fusionner les règles métier.
- Prévoir la structure Distributeur dès la première modélisation Détaillant : références d'organisation, profils, unités, catalogue, lots, sites, tiers, listes de prix, mouvements de stock, commandes et événements auditables doivent être extensibles.
- Architecture Android native Kotlin + Jetpack Compose pour l'application Android ; les expériences Web/PWA, si retenues, sont séparées et reposent sur des APIs/contrats partagés, pas sur une conversion automatique du code Kotlin.
- Le développement doit respecter l'architecture et les conventions réelles du monorepo après inspection ; ne pas inventer de packages ou tables réputés existants.
- Base locale persistante pour les opérations hors connexion ; synchronisation par événements avec identifiants stables, idempotence, reprise et gestion explicite des conflits.
- Les commandes B2B nécessitant une réponse du distributeur sont des opérations réseau : un brouillon local peut être créé hors ligne, mais aucun statut « transmis », « accepté » ou « livré » n'est affiché sans accusé réel.
- RLS, contrôles serveur, moindre privilège, validation des permissions à chaque opération sensible et tests d'isolation inter-tenant obligatoires.
- Aucun secret, OTP, PIN, mot de passe, clé privée, identifiant client réel ou donnée personnelle réelle dans le dépôt public.
- Aucune clé service_role dans le client.
- Les SMS entrants existants, lorsqu'ils sont autorisés et pertinents, ne constituent qu'une source de rapprochement contrôlée. Un message contenant un OTP ou un PIN est ignoré ; aucun PIN/OTP n'est lu, conservé, transmis ou affiché. Les alternatives manuelles et le circuit de paiement canonique restent disponibles.
- NAXA SECURITY est le module/service propriétaire de la vidéosurveillance et des alertes ; BOOTIK ne fournit ni caméra, ni matériel, ni service humain de surveillance.
- KIOSKO demeure le produit spécialisé Mobile Money. Le module Mobile Money accessoire de BOOTIK est un registre de suivi et de rapprochement ; il ne devient pas un opérateur de paiement ni un détenteur de fonds de tiers.
- Les sauvegardes doivent être chiffrées, indépendantes de la base opérationnelle, vérifiées et restaurables sur un environnement isolé. Ne pas revendiquer la continuité de service avant preuve de restauration.

## 6. UX, langues et charte

- Charte BOOTIK : bleu nuit **#052163**, orange **#FC7820** ; les thèmes clair/sombre et la programmation horaire sont prévus.
- Français, anglais et Fulfulde (locale **ff-CM**) ; les textes réglementaires et traductions sensibles doivent être vérifiés humainement.
- Mobile-first, lisible sur téléphones d'entrée de gamme, écrans clés atteignables en trois actions au plus lorsque possible, boutons lisibles et contrastes d'accessibilité.
- États toujours exprimés par un libellé et un repère visuel, pas par une couleur seule.
- Montants FCFA formatés de manière cohérente ; calculs exacts au franc, arrondis explicités pour la facturation.
- Aucun libellé métier important n'est codé en dur ; les ressources de langue sont centralisées.

## 7. Ordre de construction retenu

1. **Fondations Détaillants et modèle extensible Distributeurs** : tenant, activités, sites, profils, identités, rôles, catalogue de référence, audit, offline/sync, sauvegarde, billing/entitlements.
2. **Catalogue, stock et caisse Détaillants** : import contrôlé, localisation, unités, variantes, ventes, moyens de paiement, sessions, clôtures, reçus, retours.
3. **Achats, fournisseurs, clients, CRM et finances** : ardoise, dettes, commandes, dépenses, fidélité, rapports.
4. **Spécificités des 14 profils** : tests dédiés à chaque métier ; ne pas afficher un formulaire universel.
5. **Pilotage, IA, notifications et intégrations** : tableaux de bord, exports, FCM, WhatsApp préparé, support, NAXA SECURITY, Mobile Money accessoire.
6. **Univers Distributeurs complet** : ERP, CRM, achats/import, entrepôts, commerciaux, commandes B2B, livraison, recouvrement et pilotage.
7. **Réseau métier et commandes intelligentes** : compatibilité, annuaire, demandes de connexion, tarifs, alertes, auto-préparation, validation distributeur, livraison et rapprochement.
8. **Qualification globale** : tests métier, multi-sites, multi-caisses, offline, sécurité/RLS, sauvegarde-restauration, billing, paiement, matériels compatibles et migration de données.

## 8. Méthode de travail et définition du statut VERT

Chaque étape doit suivre strictement : **audit → contradictions → cause racine → correction → tests/preuves → documentation → état**.

Une étape n'est VERT que si :
- les parcours nominaux et les cas d'erreur passent ;
- les permissions et RLS sont démontrées ;
- l'isolation inter-organisation et inter-activité est testée ;
- les opérations hors connexion et la synchronisation sont vérifiées ;
- les conflits, doublons et reprises après échec sont testés ;
- les calculs financiers et les états de caisse sont rapprochés ;
- les exports et pièces jointes sont contrôlés ;
- la sauvegarde et la restauration ont été exécutées avec preuve ;
- la documentation correspond au code livré.

**État documentaire au 21 novembre 2026 :** périmètre fonctionnel et arbitrages de prix/profils validés dans cette V1.1. Ce document et le cahier associé ne prouvent pas que les modules BOOTIK sont implémentés. Les migrations, écrans, APIs, tests et services réels restent à auditer et à construire selon le plan de livraison.

## 9. Points à traiter sans bloquer le périmètre métier

- Construire et valider la matrice de compatibilité détaillant ↔ distributeur, en particulier pour les profils sans équivalent direct évident (Brocante, Quincaillerie, Ferme, Boulangerie).
- Finaliser les seuils par défaut, limites d'auto-soumission et stratégies de demande selon les paramètres du client ; les valeurs sont configurables et ne sont pas hardcodées.
- Valider par un professionnel les états SYSCOHADA, la TVA et les obligations propres aux secteurs concernés avant de les qualifier de déclaratifs/certifiés.
- Vérifier les règles, autorisations, certificats et contraintes de conservation par produit et territoire ; BOOTIK conserve les pièces et les échéances mais ne remplace pas les autorisations des autorités.
- Qualifier la disponibilité effective des paiements, webhooks et entitlements du socle partagé avant d'annoncer une activation automatique opérationnelle.
- Définir le traitement commercial d'une organisation qui exploiterait simultanément les deux univers sous un même compte de facturation ; ne pas inventer un tarif combiné.

## 10. Instruction de reprise

À chaque nouvelle session de travail BOOTIK :

1. Lire ce document et le cahier V1.1 en entier.
2. Auditer les fichiers et l'état du dépôt, sans supposer que les exigences sont déjà réalisées.
3. Consulter les tests et preuves de l'étape précédente.
4. Reprendre au premier point non terminé, sans recommencer un contrôle déjà vert sauf si une modification l'invalide.
5. Ne pas réduire le périmètre validé pour accélérer une livraison.
6. Ne pas modifier la branche principale, ne pas déployer, ne pas appliquer de migration à un environnement partagé et ne pas publier d'APK sans autorisation explicite du propriétaire du projet.


## 11. Compléments de non-régression intégrés au cahier V1.1

Les exigences historiques suivantes ont été conservées ou adaptées au nouveau périmètre :
- Registre des appareils autorisés par organisation/site/caisse, notification au Promoteur lors d'un nouvel appareil et révocation/déconnexion à distance ; le plafond doit rester configurable pour ne pas bloquer les scénarios multi-caisses.
- Rapprochement distinct des espèces et des encaissements Mobile Money marchand.
- Mini-catalogue partageable, avec sélection explicite des articles et des informations publiables ; aucune donnée de coût, marge ou client n'est exposée.
- Recherche locale fluide sur au moins 5 000 fiches et scan code-barres hors connexion dans la recette de référence.
- Les autres fonctionnalités historiques identifiées dans la section 4 du présent document restent couvertes par les critères de non-régression du cahier des charges.


## 12. État d'implantation — première tranche (22 novembre 2026)

La première tranche du socle Détaillants a été préparée dans la branche :

`feat/bootik-retail-foundation-mainline-2026-11-22`

Elle comprend :
- le namespace Android autonome `cm.naxa.bootik` ;
- l'écran initial BOOTIK Détaillants, avec nom d'organisation, premier site et sélection des 14 profils ;
- les identifiants métier stables des 14 profils Détaillants et des 8 profils Distributeurs réservés à la phase suivante ;
- le stockage local Room `bootik-local.db` et les brouillons organisation/activité/site, non synchronisés ;
- une outbox locale dédiée `bk_offline_events` ;
- les ressources de langue françaises et anglaises ;
- un contrat de domaine qui interdit la confirmation d'une commande B2B sans validation humaine du distributeur, et exige l'accord du détaillant si le distributeur a modifié les conditions ;
- un draft SQL isolé sous le schéma `bootik`, objets `bk_*`, avec RLS activé/forcé et aucun grant/policy client ;
- un contrat de recette anti-collision et un audit dédié.

**Limites à conserver explicitement :** aucun compte ou abonnement serveur n'est créé par l'écran initial ; aucune synchronisation distante, caisse, vente, import Excel, CRM complet, achat, paiement, reporting ni vertical métier n'est déclaré livré dans cette tranche. Le draft SQL n'est appliqué ni à Replay ni à Production. Les tests JUnit/Compose/PostgreSQL sont écrits mais leur exécution n'est pas encore prouvée.

Rapports de tranche :
- [Audit anti-collision BOOTIK / NAXA SERVICES / NAXA](audits/AUDIT_ANTI_COLLISION_BOOTIK_NAXA_SERVICES_NAXA_2026-11-22.md)
- [État d'implantation tranche 1](audits/BOOTIK_IMPLANTATION_TRANCHE_1_2026-11-22.md)

La branche de travail a été créée depuis le HEAD courant de `main` observé pendant cette passe, afin d'intégrer la continuité NAXA SERVICES la plus récente sans écrire dans ses fichiers. La branche n'est pas fusionnée dans `main`.


## N0 — 26 novembre 2026
Branche de reprise work/bootik-n0-20261126. Voir [audit N0](audits/BOOTIK_N0_20261126.md). Backend Famille vérifié en lecture seule, aucun objet BOOTIK hébergé. Ancien draft non applicable en l'état. Audit PARTIEL : JOBLY inaccessible et qualification runtime en attente. Aucun déploiement, aucune modification NAXA/NS/ZIPPLE.

### Reprise N0 — qualification
Draft BOOTIK autonome sans famille_core, recette PostgreSQL éphémère, CI Android/Web et inventaire JOBLY par ZIP en lecture seule ajoutés. Politique 1/12 mois testée par contrat candidat. Aucun résultat CI revendiqué avant lecture des runs. Aucun déploiement.

### Recette N0 — correction Android
Run 45834117940 : contrats 6/6 et PostgreSQL 17 PASS, Web build SUCCESS, JOBLY inventaire 788 fichiers SUCCESS. Android échec mergeDebugResources : six ressources FR contenant des apostrophes ASCII non échappées. Correction systématique des valeurs de chaînes FR, EN vérifié sans apostrophes non échappées. Relance CI ; aucune validation Android revendiquée avant résultat. JOBLY inventaire distinct de qualification du code. Aucun déploiement.

### N0 — correction résolution Compose tests
Run 45835804979 : ressources XML désormais compilées, contrats/PostgreSQL, Web et inventaire JOBLY SUCCESS. Job Android échoue sur checkDebugAndroidTestAarMetadata : Could not find androidx.compose.ui:ui-test-junit4:. Cause : BOM Compose absent de la configuration androidTestImplementation. Correction locale BOOTIK alignée sur ZIPPLE (BOM 2024.10.01), sans changer les versions ni les packages communs. Nouvelle CI requise ; pas de statut vert avant résultat.

### Lot transverse N0–N10 — 26 novembre
CI N0 45837071003 SUCCESS 4/4 ; tests instrumentés compilés, pas exécutés sur émulateur ; JOBLY inventaire 788 fichiers, qualification code ouverte. Commits 8f9b810a et 0a5ec47b : coffre Keystore et PIN ZIPPLE adaptés, session Web et IndexedDB isolés, référentiel 22 profils et 14 espaces, devis Kotlin/Web, interface responsive connexion et offres, SW isolé, contrat candidat accès Security/support. Aucune API BOOTIK configurée par défaut ; aucun accès métier ni droit payant simulé. Les modules restent en construction. Vidéosurveillance et support RTC séparés ; vidéo bidirectionnelle à implémenter et tester, consentement explicite. Aucun déploiement.

### Bulk opérations serveur — 26 novembre
Run 45840646356 4/4 SUCCESS. Ajout candidat SQL isolé : adhésions et droits par site, registre essai par organisation/univers, devis, vente unitaire atomique avec déduction stock et mouvement idempotent, demande support avec consentement. Recette rollback stock, répétition, survente, site étranger, consentement, tarifs. Fonctions invoker sans droits clients ; appel réservé à un futur adaptateur serveur authentifié, prix fourni encore non canonique et droits abonnement non raccordés. Aucun paiement, flux RTC, migration hébergée ni parcours client opérationnel revendiqué. CI requise.

### Bulk droits et prix — 26 novembre
Run 45841440818 4/4 SUCCESS. Contrats SQL renforcés : essai unique 72 h par organisation/univers sans reset, registre périodes payées et idempotence référence prestataire, contrôle des droits et prix canonique avant vente, annulation demande média. Tests négatifs et positifs dans operations.sql. Fonction paiement réservée au serveur de confiance après confirmation prestataire (aucune intégration prestataire effective). Pas de déploiement ni de droit client direct. CI à vérifier.

### Correction CI contrats 45843955223
Erreur SQL ligne 63 : délimiteurs dollar-quote réduits à un seul dollar par remplacement JavaScript. Correction des huit délimiteurs et cohérence temporelle de l'activation d'essai dans la transaction PostgreSQL (now()). Web et inventaire réussis, Android encore en cours au constat. Nouvelle recette requise.


## Point de reprise consolidé — 26 novembre 2026

**Ce point prévaut sur les anciens statuts contradictoires.** Dernier commit de code qualifié : `9808152678676462357b538579242061715d2529`. Branche exclusive : `work/bootik-n0-20261126`. [Recette 45844215281](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/45844215281) terminée SUCCESS, 4/4 jobs (android, contracts, web, jobly-inventory). Journaux : 8 tests JavaScript réussis, 0 échec ; PostgreSQL 17 : BOOTIK_N0_DRAFT_ISOLATION_PASS et BOOTIK_BULK_OPERATIONS_PASS, transaction de test annulée (ROLLBACK). APK debug et APK de tests instrumentés compilés ; tests unitaires Android exécutés ; **pas d'exécution instrumentée sur émulateur attestée**. Web : build réussi, pas de recette navigateur E2E attestée. JOBLY : inventaire 788 fichiers, pas d'audit exhaustif du contenu. Correction des huit délimiteurs SQL et horloge transactionnelle de l'essai validées. Aucun déploiement ni application du draft au Supabase hébergé.

### Tableau de vérité N0–N12

| Niveau | Réalisé et prouvé | Reste à terminer | Statut |
|---|---|---|---|
| N0 | CI isolée, schéma BOOTIK privé, inventaire JOBLY, identité visuelle | audit approfondi JOBLY et qualification runtime | CI verte, qualification partielle |
| N1 | Session Web, coffre Keystore/PIN Android, membres et droits site SQL, interfaces initiales | serveur d'authentification, login Android/Web réel, récupération, révocation, biométrie, navigation, synchronisation | jaune |
| N2 | Tarifs 1/12 mois, essai 72 h non réinitialisable par organisation/univers, périodes payées idempotentes et droit SQL testé | API prestataire paiement réelle, admin central, activation et contrôle des droits sur toutes les opérations | jaune |
| N3 | Schéma catalogue, unités, lots, stock ; contrôles SQL lors de vente | CRUD, import Excel, codes-barres, inventaire, transferts, réapprovisionnement et UI | jaune |
| N4 | Vente SQL unitaire atomique, prix canonique, déduction et journal stock, idempotence | panier multiligne, caisse multi-opérateurs, encaissements saisis, reçus, annulations/retours, clôtures, API et UI | jaune |
| N5 | Modèles clients, fournisseurs et journal stock | achats, dettes, crédit client, fidélité, dépenses, comptabilité, rapprochements, relances | jaune |
| N6 | Référentiel 14 profils Détaillants, brouillons locaux Android | parcours spécifiques et recettes complètes des 14 profils en parallèle | jaune |
| N7 | Espaces équipe et IA référencés | RH, pointage, objectifs, rapports, IA opérationnelle | jaune |
| N8 | Référentiel 8 profils Distributeurs, modèles métiers | dépôts, commerciaux/livreurs, territoires, commandes, recouvrement, parcours complets | jaune |
| N9 | Modèles liens B2B, compatibilité et approbation | accès et conditions privées, zone/gamme, approbations serveur, commandes, réapprovisionnement opt-in, tests E2E | jaune |
| N10 | Contrats demande média, contrôle site, consentement et annulation SQL | NAXA SECURITY réel (vidéosurveillance, caméras, alertes, incidents, journal, pointage, multisite), support distinct (tickets, livechat, audio, visioconférence bidirectionnelle, partage écran consentement révocable), flux et notifications réels | jaune |
| N11 | CI 4/4, tests contrats et PostgreSQL | émulateur Android, E2E navigateur, tests API réels, offline/reprise/conflits, sécurité intertenant et parcours 22 profils | jaune |
| N12 | Pas de livraison production revendiquée | qualification complète, APK release, PWA, déploiement et recette finale selon autorisations | non clôturé |

### Prochain lot obligatoire : Android et Web intégralement en bulk

Dernière demande du propriétaire : terminer Android et Web entièrement, pas seulement compiler. Les interventions postérieures au commit de correction n'ont produit aucun nouveau commit : reprendre exactement au code qualifié ci-dessus, ne pas considérer les annonces de travaux comme des implémentations. Android MainActivity affiche encore le parcours de brouillon local ; Web main.tsx présente l'interface initiale, devis et connexion conditionnée à VITE_BOOTIK_API_URL. Les clients ne sont pas raccordés aux opérations métier réelles. Les contrats SQL privés SECURITY INVOKER n'ont aucun droit direct anon/authenticated ; construire un adaptateur serveur authentifié qui dérive l'identité du jeton vérifié, contrôle organisation/site/activité/rôle et droits, ne fait jamais confiance aux identifiants fournis par le client, et ne transmet aucun secret privilégié aux clients. Pas de simulation de réussite ni de paiement.

- Traiter en parallèle authentification, autorisations, abonnement, navigation, ERP, les 22 profils, offline avec idempotence et reçus validés, NAXA SECURITY et support, FR/EN et langues validées par le cahier des charges. Réutiliser après audit les composants ZIPPLE, NAXA SERVICES, NAXA et JOBLY ; ne jamais modifier leurs domaines ou données. Vidéosurveillance et visioconférence distinctes : aucune activation implicite de caméra, micro ou écran ; droits, consentement, révocation et expiration des sessions.
- Conserver les règles métier V1.1 : ACCÈS/PREMIUM seuls, mensualité et annuel 12 pour 10, essai 72 h sans prépaiement ; encaissements métier hors API prestataire, confirmation réelle requise pour abonnement ; priorité Détaillants, architecture Distributeurs compatible, pas de réactivation pharmacie.
- Méthode imposée : traiter les N en bulk, corriger les causes racines des échecs simultanément, lancer recettes et lire les journaux, enregistrer les preuves et mettre ce document à jour. Fractionnement technique des écritures Git permis uniquement pour contourner les limites du connecteur, pas de découpage fonctionnel imposé. Ne pas s'arrêter à un audit lorsque des modifications réalisables restent ouvertes. Vert uniquement pour une capacité réellement implémentée et testée ; distinguer CI verte de vert fonctionnel global.
- Garde-fous : branche BOOTIK exclusive, pas de fusion main ni déploiement BOOTIK non autorisé ; aucun changement NAXA/NS/ZIPPLE/JOBLY, aucun changement de données réelles ; drafts PostgreSQL en CI isolée avant qualification des migrations hébergées. 

### BULK 01 — raccordements clients et service candidat
Commits 37ba37f6 (Android login/récupération, site, droits/essai, demandes média), 4fcb3c12 (Web mêmes contrats + annulation demande), 63081e7f (serveur Node, identifiants scrypt, jetons hachés expirables, droits dérivés de session, accès PostgreSQL dédié, adaptateur catalogue/vente/droits/support). Nouveau test réel PostgreSQL avec rôle runtime distinct, refus accès tiers, prix/stock, expiration/révocation, consentement ; recette Android émulateur ajoutée. Serveur HTTP local derrière futur proxy TLS, aucun endpoint hébergé configuré. Paiement réel, création/récupération complète comptes, biométrie/PIN branchés, offline intégral, administration et flux Security réels restent ouverts. Aucun déploiement. CI nouvelle à confirmer.


## BULK 01 — consolidation de la passe de développement

Branche BOOTIK exclusive : work/bootik-n0-20261126. Dernier code de qualification : 0d5344bdbff0e99a6108e7999feecb4b862c65d0. Les composants suivants ont été réellement enregistrés :
- Android et Web : écrans de connexion, récupération (enregistrement de la demande), sélection site, consultation droits, essai 72 h, demandes Security/support et révocation. Serveur Node privé : authentification interne scrypt, jetons opaques hachés, expiration, contrôle de portée, opérations catalogue/vente et abonnements. Tests PostgreSQL sur rôle runtime dédié.
- Android : PIN personnel avec Keystore, verrouillage local, biométrie optionnelle, renouvellement des jetons de reprise avec rotation, coffre session ; Web session en mémoire.
- Paiement abonnement : adaptation du modèle NAXA, intention canonique MTN/Orange, preuve déclarée débit, preuve crédit indépendante par appareil marchand enrôlé, réconciliation via rôle PostgreSQL séparé, contrôle de référence/montant/destination/fenêtre temporelle, idempotence. Interfaces Android/Web, aucun PIN ni OTP financier demandé, SMS brut non persisté ni transmis ; preuve client structurée, pas une validation financière autonome. Test de rapprochement simulé sur PostgreSQL réel. Les téléphones marchands, destinations officielles et captures SMS réelles ne sont pas configurés.
- Offline : cache catalogue par organisation/membre/site, file ventes Room v2 (migration conservant les tables historiques) et IndexedDB v2, accusé serveur contrôlé par application/organisation/membre/site/événement, conflit bloquant et abandon explicite. Stock et vente confirmés seulement après accusé. Les autres opérations et la connexion totalement hors ligne restent ouvertes.
- CI : 45848402511 et 45848888347 SUCCESS 5/5 (dont émulateur). 45849759060 SUCCESS 5/5 avec backend paiement et interfaces ventes/paiement, contrats PostgreSQL et tests instrumentés. Un échec transitoire Maven 429 a motivé le passage aux APK compilés en amont (2b23fbda), sans réduction des tests. Dernière recette étendue 45850316735 ajoute Chromium avec API/HTTPS de test et PostgreSQL réel, persistance de file, paiement, support et test IndexedDB. Ne pas assimiler un job en cours à un résultat vert.
- Administration centrale : la console existante ZIPPLE a été auditée ; la tentative d'enregistrement du raccordement BOOTIK a été bloquée par le contrôle de sécurité du connecteur. Aucun commit d'administration n'a été enregistré. Provisionnement de comptes, résolution des demandes et intégration centrale restent ouverts. Ne pas contourner le contrôle.
- Aucun déploiement, aucune migration Supabase hébergée, aucune configuration réelle d'API/compte marchand, aucun changement des autres applications. Les flux vidéo/RTC réels relèvent du BULK 04 ; les demandes et consentements sont raccordés, pas le média en direct.

Point de vérité : socle testé en environnement isolé, mais BULK 01 fonctionnel intégral non clôturé. Prochaines preuves nécessaires : terminer la recette Chromium/émulateur sur le dernier code, qualifier l'administration centrale via un canal autorisé, intégration avec l'environnement hébergé BOOTIK isolé et réception des preuves opérateur sur téléphones autorisés, puis recettes positives/négatives Android et Web réelles. Ne pas relancer les travaux déjà prouvés sans régression constatée.


## Directive permanente de construction — validée le 26 novembre 2026

Le cahier des charges BOOTIK V1.1 est la source de vérité fonctionnelle. Avant chaque lot, auditer les modules effectivement codés de NAXA SERVICES, NAXA, JOBLY et ZIPPLE, et les packages communs. Ne pas réimplémenter un module compatible ; réutiliser directement un composant générique ou adapter le composant métier dans le périmètre BOOTIK. Le cahier prévaut en cas de divergence ; aucune réduction de périmètre implicite.

| Référence | Modules à auditer et réutiliser | Contraintes |
|---|---|---|
| NAXA SERVICES | Multi-activité, multisite, équipes, PIN, caisse, facturation, stock, fournisseurs, CRM, objectifs, notifications, IA | Adapter les droits aux univers détaillant/distributeur ; aucun accès ns_* |
| NAXA | Catalogue, lots, stock, caisse, comptabilité, paiement abonnement à double preuve, support RTC, caméras | Pas de pharmacie BOOTIK, pas de partage de données historiques ; distinguer vidéosurveillance et assistance |
| JOBLY | Administration, gestion des comptes, abonnements, assistance, onboarding, UX | Inventaire de l'archive effectué, audit détaillé à poursuivre ; ne pas revendiquer une réutilisation sans preuve source |
| ZIPPLE | Authentification, Keystore, reprise de session, file offline, reçus, WorkManager, PWA, recette navigateur, administration centrale | Adapter noms d'application, scopes et identifiants ; ne jamais écrire dans les tables zp_* |
| Packages communs | core-android, core-kotlin, contracts, core-web, offline-web, billing-core, design-system, assistant | Réutiliser sans modifier les autres consommateurs ; ne pas reprendre les durées offline 7/14 jours sans validation |

Références auditées : NAXA SERVICES branche work/naxa-services-completion-20261120 commit 86e0948509008dc12429983c3cbf9155c4860220 ; NAXA main 4acbab129b403ef87e879c87e99793fb9d35e98f (architecture paiement et composants cités plus haut) ; ZIPPLE et packages présents dans l'arbre BOOTIK cb812e83 ; JOBLY inventaire 788 fichiers, non audit exhaustif. Composants vérifiés : ZippleSyncWorker.kt, NotificationChannels.kt, BriefingScheduler.kt, NotificationContract.kt, SyncContract.kt. Le scheduler commun ne suffit pas à garantir la confidentialité du briefing après déconnexion : n'utiliser que des messages génériques ou un contrôle de session. 

Procédure obligatoire de chaque passe bulk : matrice exigence V1.1 → référence source et commit → adaptation BOOTIK Android/Web/backend → tests positifs/négatifs et intertenant → correction des logs → mise à jour de continuité. Les 14 profils Détaillants sont prioritaires, les 8 Distributeurs restent prévus. Ne pas fusionner les activités, les sites, les caisses ni les stocks. Tarifs et essais validés inchangés. Ne pas confondre CI verte et disponibilité réelle ; aucun accès ou paiement simulé ne doit être affiché confirmé.

### Point de reprise vérifié

Commit cb812e83a971ff56ad3a81ee87e3a3a11ada4101 : recette 45852191947 SUCCESS (5/5). B01-01 recette Chromium corrigée et validée, B01-04 PIN/Keystore testé sur émulateur (biométrie physique non attestée), B01-09 affichage équipe et expiration session implémentés, renouvellement des intentions de paiement corrigé sur Android/Web. Les tests isolés ne prouvent pas la réception opérateur ni les flux en production. B01-02/03 administration centrale et cycle complet de création/récupération restent ouverts (précédente tentative bloquée par contrôle de sécurité, à traiter uniquement par canal autorisé), B01-05/06 paiements réels nécessitent environnement marchand, B01-07 backend hébergé non raccordé, B01-08 offline au-delà des ventes, B01-09 droits fins par activité/poste et gestion multisite complète, B01-10 recette de livraison. Aucune modification des autres applications, aucune fusion main, aucun déploiement BOOTIK non autorisé. Continuer en adaptant d'abord les briques éprouvées au lieu de redévelopper le socle.


### Application de la directive : reprise réseau et synchronisation

Commits 78c44f29 et 079497a2 : adaptation de ZippleSyncWorker au DAO Room et aux reçus BOOTIK existants, sans modifier ZIPPLE ni les packages communs. WorkManager avec contrainte réseau, backoff, UUID de liaison de session uniquement dans les données de tâche, jetons en mémoire ; activation automatique facultative par utilisateur, arrêt au verrouillage/déconnexion/changement de portée/expiration et refus d'une tâche issue d'une ancienne session. Mutex partagé par synchronisations manuelle et automatique, conflits conservés, état Room observable. Web : reprise réseau opt-in et relance périodique si file en attente, contrôle de portée et verrou de synchronisation, arrêt sur conflit. Recettes ajoutées : changement de portée/opt-out sur émulateur et scénario Chromium de remise en réseau avec contrôle du stock réel de la base de test. Dernier code 079497a22a06518cbe83b714eb62b3c003fe28d2 ; recette étendue à vérifier. B01-08 reste ouvert pour les mouvements, réceptions et inventaires et la politique d'expiration offline configurable. Aucun changement d'environnement hébergé.


### BULK 01 — extension offline aux stocks (B01-08)

Le run 45853065895 sur 079497a2 est SUCCESS 5/5, y compris Chromium et émulateur ; ne pas reconstruire le worker ni la vente offline validés. Reprise NAXA : migrations historiques 192 (réception atomique), 194 (inventaire transactionnel), 206 (ajustement contrôlé) auditées, adaptées au périmètre BOOTIK par 861a5fec. Les événements réception physique d'un stock existant, perte et comptage utilisent un identifiant stable, un motif, la version serveur du stock et un reçu immuable. Transaction : contrôle rôle promoteur/manager, site, activité, abonnement, verrou stock, quantités réservées/endommagées, état du lot à la réception ; doublon exact idempotent, modification concurrente refusée. Les articles sérialisés sont refusés tant que leur parcours individuel n'est pas disponible. Le comptage sans écart produit un reçu sans mouvement nul. Aucun lien fictif vers commande fournisseur ni clôture d'inventaire multi-lignes : ces parcours relèvent du BULK 02.

ec7aec6a : mêmes événements en file Room/IndexedDB existante, réutilisation du transport et des workers, reçus typés stock/vente et isolés, formulaire motif, lecture du stock physique et conflits sans écrasement. Recette Chromium ajoutée en réseau coupé puis reprise, test SQL sur vrais stocks de fixture, tests négatifs rôle, portée et reçu. Aucun nouveau système de file, aucune réécriture des parcours verts, aucune migration hébergée. CI nouvelle en cours au moment de l'enregistrement ; résultat à confirmer.

B01-08 reste partiel : réception et comptage par référence réalisés en candidat ; réception adossée à commande, inventaires groupés/validation, autres mouvements, politique offline configurable, autorisations fines restent ouverts. B01-02/03 blocage de sécurité du connecteur antérieur non contourné ; B01-05/06/07 environnements réels toujours non qualifiés.


### B01-09 — restriction par activité (candidat, 26 novembre)
Source auditée : NAXA SERVICES, `supabase/functions/naxa-services-auth/scope_contract.ts` et `docs/naxa-services/hosted-migrations/20261126080317_naxa_services_strict_site_management_scope.sql`. Adaptation du principe non-élargissement : une affectation site restreinte exige une activité explicitement attribuée ; absence d'attribution = aucun catalogue ni mouvement. Les anciennes affectations site entier conservent leur portée. Contrôles SQL avant lecture de reçus de vente/stock, filtrage catalogue serveur, rejet des mutations hors portée, révocation effective côté serveur. Rôle runtime lecture seule des affectations ; aucun accès client direct. Recette PostgreSQL étendue : restriction vide, autorisation explicite, révocation, rejeu idempotent et stock inchangé. CI à confirmer. Restent : administration des affectations, droits poste/caisse, portée des autres modules, invalidation des caches offline et environnement hébergé. Aucun changement NAXA/NS, aucune migration hébergée ni fusion.


### BULK 02 — catalogue et tiers, premier raccordement (26 novembre)
B01-09 : run 45859721051 SUCCESS. Reprise NAXA SERVICES : `apps/web/naxa-services/src/erp/inventory.ts` (normalisation nom/SKU/unité), `shared-operations.tsx` (fiche fournisseur et état confirmé), `supabase/functions/naxa-services-accounting/accounting_contract.ts` (seules ventes confirmées dans le CA). Adaptation BOOTIK : activités autorisées, création atomique d'article standard à stock nul (article/unité/solde/prix), création client/fournisseur et consultation par activité, reçu de création idempotent et audité, indicateur serveur ventes unitaires du jour Africa/Douala, interfaces Android/Web avec reçu serveur. Aucun paiement ni mouvement de stock inventé. Tests API étendus : doublon identique, conflit, stock nul, restriction activité, staff interdit, CA réel. CI à confirmer. Restent notamment profils spécialisés/lots/sérialisation, édition/import Excel, caisses/sessions/panier, achats/réceptions/dettes, CRM avancé, comptabilité, autres gates B01 et déploiement. Aucun changement des autres produits ou de Supabase hébergé.


### BULK STOCK — catalogue, lots initiaux, emplacements et capacité (candidat)
Run 45861608160 5/5 SUCCESS avant cette passe. Références effectivement lues : NAXA `src/lib/importStock.ts`, migrations 057 FEFO, 191 emplacements, 194 inventaires, 207 transferts ; NAXA SERVICES `erp/inventory.ts`, `accounting_contract.ts`. Adaptation de la normalisation de recherche, lot initial avec contrôle de date, emplacement initial, seuil et cible en table existante, quantité initiale nulle. Catalogue BOOTIK paginé par UUID, cache complet uniquement après toutes pages, recherche accent-insensible par nom/SKU/barcode/lot/emplacement/activité et pages de 100 sur Android/Web ; les 100 premières ne constituent plus une limite de données. Disponibilité exclut les lots bloqués/périmés et les articles sérialisés non qualifiés ; vente/mouvement fractionnaire d'unités discrètes refusés. Test SQL 5103 références et test JS 5100, lot et emplacement, droits et fraction. CI nouvelle à vérifier. Limites explicites : pagination non transactionnelle entre appels, lecture code-barres saisie mais scanner caméra non raccordé, seuils sans notifications, lot initial seulement, FEFO automatique multi-lots, import Excel, inventaire collectif, transferts, coûts, achats, WMS et verticales 22 profils non clôturés. Aucun déploiement ni migration hébergée ; aucune modification des sources NAXA/NS.


### BULK STOCK — inventaires groupés et transferts (candidat)
Adaptation NAXA migrations 194 et 207 : comptage par lot de 1–30 lignes même activité/site, atomique, validation des versions et quantités via le moteur BOOTIK existant, rejet d'un événement réutilisé, reçu de groupe et rollback si une seule ligne est invalide. Transfert expédition et réception distinctes, stock en transit = quantité expédiée moins reçue ; destination créditée seulement par réception autorisée, partielle ou complète, lot identique, pas de mélange de site/activité/organisation, reçus idempotents, écritures stock séparées. UI Android et Web branchées au serveur, aucune confirmation hors réseau de ces opérations. Tests PostgreSQL : rollback, rejeu, droits réceptionnaire, réception partielle, dépassement interdit, conservation quantité. Limites : inventaires de grande taille/sessions durables et scanner, litige/annulation, valorisation transfert et emplacement destination avancé, opérations groupées hors ligne, autres profils métier et WMS encore ouverts. CI à confirmer ; aucune modification des autres solutions ni environnement hébergé.


### BULK STOCK — import de démarrage CSV par 22 profils (candidat)
Réutilisation du principe de normalisation de NAXA `src/lib/importStock.ts`, sans rapprochement flou ni ambiguïté des nombres. Modèles CSV par activité, colonnes spécifiques 14+8, analyse stricte et aperçu par ligne, doublons fichier/base, confirmation atomique de 1–30 créations, reçu de groupe idempotent, stock initial par mouvement opening (jamais écrasement), données spécifiques stockées dans attributes, articles uniques Brocante bloqués pour l'entrée de stock tant que parcours dédié absent. Web téléchargement/upload et Android document picker/éditeur, serveur partagé. Aucun prétendu import XLSX natif ni mise à jour/annulation compensatoire. Le CSV est ouvrable dans Excel ; fichier limité à 10 000 caractères. Tests 22 modèles, parseur et API PostgreSQL. Corrections du comptage : ambiguïté SQL x corrigée par 1dbcb477, recette à vérifier. Restent XLSX multi-feuilles, imports volumineux, édition, sérialisation complète, conversions, FEFO automatique, achats et coût, notifications, métiers 22 profils et WMS.


### BULK STOCK — FEFO et unités de vente (candidat)
Adaptation du moteur NAXA migration 057 sans dupliquer la mutation de vente BOOTIK : allocation automatique multi-lots par péremption, lignes verrouillées, stock débité atomiquement, refus d'une vente directe sur un lot plus tardif, reçu de groupe idempotent, annulation transactionnelle si insuffisant. Configuration de lots supplémentaires avec métadonnées et solde initial nul ; unité de vente immuable et facteur vers unité de base, configuration globale seulement si périmètre tous sites de l'activité. Android/Web : sélection unité et file offline existante pour vente groupée, reçu typé sync-item-sale. Tests PostgreSQL de FEFO, rollback, rejeu, facteur et refus inter-site. Limites : conversions achat/stock, exceptions FEFO autorisées, coût historique, sérialisation, scanner, workflows métiers spécifiques et production encore ouverts. CI à confirmer.


### BULK STOCK — coût moyen et état des alertes (candidat)
Adaptation NAXA 217 (coût historique figé), NAXA SERVICES accounting_contract.ts (coût moyen pondéré). Coût de réception déclaré facultatif, calcul par solde au serveur, valeurs inconnues explicitement nulles, mouvement sans coût entrant rend la valorisation indéterminée ; coût de vente et marge figés, transfert conserve coût source et pondère réception. Interface manager Android/Web, pas de fuite coût catalogue staff. Indicateurs agrégés par article/site, seuil minimum, quantité de réassort, lots à échéance 30 jours ou bloqués, valeur si tous soldes connus. Tests reçus coût, rejeu, changement coût, coût figé et permissions. Ce n'est pas encore un journal comptable achat/dette ni notification push, politique de coût global et export final restent à qualifier. CI à vérifier.


### BULK STOCK — recette élargie des parcours réels
Les runs 45862449979 (catalogue) et 45862708785 (inventaire/transfert corrigé) et 45862991550 (CSV) sont SUCCESS 5/5. Correction SQL alias x validée, ne pas relancer l'ancien échec. Ajout d'un scénario Chromium de création CSV, recherche offline, création deuxième lot, réception valorisée, vente FEFO offline, inventaire groupé, indicateurs, changement de site et réception de transfert. Ajout Room instrumenté cache 5100 fiches, recherche code-barres et contrôle reçu de groupe. CI du code final à confirmer. Aucun test caméra ni parcours physique réel revendiqué.


### Reprise après recette consolidée
Valorisation 45863520967 et FEFO 45863295045 : SUCCESS 5/5. Recette 45863709732 : 4/5, échec Chromium à la sélection de l'activité par libellé accessible. Correction des noms accessibles explicites des listes métier et nouvelle recette ; ne pas masquer le test.


### BULK ACHATS — raccordement NAXA SERVICES (candidat)
Réutilisation des parcours StockOperationsPage (commande, réception, règlement) et du contrat de valorisation comptable déjà adapté ; aucune réécriture du moteur stock. Commande mono-référence en unité de base, fournisseur de même activité, solde de site autorisé, réception partielle atomique avec mouvement et frais attribuables, coût pondéré, dette créée seulement à réception (hors frais de tiers), règlement externe partiel journalisé, sur-réception/sur-paiement refusés, reçus idempotents, aucun transfert financier. UI Android/Web et tests API réels. Reste commandes multi-lignes, avances, avoirs, litiges, échéances, pièces jointes, WhatsApp, B2B et journaux comptables complets. CI à confirmer. Aucun déploiement ni modification d'autres solutions.


### Achats — recette UI et durcissement
La réception fournisseur crée un UUID de mouvement serveur distinct, afin de ne jamais rattacher un événement manuel préexistant. Le reçu de mutation reste confirmé même si le rafraîchissement de la liste échoue. Extension Chromium : fournisseur, commande, réception partielle avec frais, dette et règlement. CI à confirmer.


### BULK CAISSE — reprise des contrats NAXA SERVICES (candidat)
Sources auditées : CashOperationsPage et ns_open_cash_session/ns_close_cash_session/ns_record_expense de naxa_services_v4_supplier_accounting_forecast.sql. Caisses par activité/site, une session ouverte par caisse, ouverture avec fonds, panier jusqu'à 20 références (unité de base), réutilisation bk_sell_item/FEFO sans moteur parallèle, transaction atomique avec espèces et monnaie rendue, entrées/sorties/dépenses justifiées, clôture manager avec écart et motif, reçus idempotents, droits et RLS privés. Web/Android raccordés, tests API sur reprise, stock, montant insuffisant, solde, écart et session close. Vente stock historique non rattachée conservée mais ne doit pas être comptée en espèces. Restent caisse offline, modes non espèces et mixte, postes, clients/crédit, retours, documents PDF/thermique et migration des anciens flux, journaux comptables complets. Pas de production ni changement autres apps. CI à confirmer.


### Caisse — durcissement et recette UI
Verrou d'ouverture par caisse (sans élargir les droits d'UPDATE sur les registres), validation stricte des identifiants de reçus côté Android/Web, tests de panier avec seconde ligne invalide et doublon (rollback total), recette Chromium de caisse, panier deux articles, espèces, mouvement, clôture et écart. Les runs stock 45864871421 5/5 et achats 45865240235 contrats PostgreSQL/Chromium et compilations réussis à la dernière vérification ; CI caisse finale à confirmer.


### Audit contradictoire et plan de clôture — 26 novembre 2026
Baseline 2c22759a173e01555dd148b0e434561630982fc7, run 45865644483 SUCCESS 5/5, achats 45865240235 SUCCESS 5/5. La CI verte ne signifie pas conformité intégrale. Référentiel de finalisation : [BOOTIK_AUDIT_CONFORMITE_6_BULK.md](BOOTIK_AUDIT_CONFORMITE_6_BULK.md). Six lots restants maximum : B01 fondations/administration/entitlements ; B02 stock/14 profils ; B03 ERP Détaillants ; B04 ERP Distributeurs/WMS/logistique ; B05 CRM B2B/réseau/réapprovisionnement ; B06 pilotage/intégrations/recette finale. Aucun changement du cahier V1.1 ni du code métier dans cette passe d'audit. Recettes progressives obligatoires, aucun vert sans preuve.


### BULK 01 — premier lot sécurité/entitlements (candidat)
Sources réellement lues : NAXA SERVICES scope_contract.ts, naxa-services-device-session.ts et subscription_credit_contract.ts. Adaptation aux jetons opaques BOOTIK : identifiant de session stable au refresh, plafond configurable de sessions par membre (2 par défaut, distinct du plafond physique par point), révocation distante et audit append-only, restrictions d'activités et désactivation par promoteur, révocation des sessions après changement. Essai unique organisation/app (aucune double activation inter-univers), grille serveur capabilities Access/Premium ; pas de forfait mixte inventé. Recettes API ajoutées, CI à confirmer. Administration centrale/provisionnement, rôles/postes, terminaux physiques et notification FCM non clôturés ; aucun contournement ni écriture auth.users par runtime, pas de migration hébergée.


### BULK 01 — délégations et sécurité UI (candidat)
Rôles métier restrictifs superposés aux rôles SQL historiques, refus par défaut pour opérations non prévues des profils spécialisés, contrôles serveur avant mutation, affectation d'activités (vide = aucun accès), désactivation et révocation de sessions après modification. Audit avant/après, raison, acteur/site ; pas d'UPDATE/DELETE sur audit pour runtime. Interfaces Web/Android et tests API (comptable lecture seulement, interdiction vente, scope vide, faux ID, ancienne session refusée, désactivation) et vérification navigateur. Les profils liés à des modules futurs n'ouvrent que catalogue/activités jusqu'à livraison. Le provisionnement central, périmètres poste/caisse/dépôt/territoire, notification physique et preuves hébergées restent ouverts. CI à vérifier.


### BULK 01 — séparation des privilèges administratifs
Run 45867656640 : le test historique de refus d'écriture directe sur scopes a détecté une régression de grants. Correction sans affaiblir le test : connexion serveur BOOTIK_SECURITY_DATABASE_URL dédiée, rôle bootik_security_runtime isolé, aucune lecture des credentials, aucun droit de modification des ventes/stock, pas d'UPDATE/DELETE audit ; runtime ERP ne peut ni écrire les scopes ni invoquer bk_admin_action. En l'absence de connexion admin, réponse 503. CI nouvelle à vérifier. Ce contrat de runtime ne constitue pas une connexion effective à l'administration centrale hébergée.


### BULK 01 — récupération interne et rotation (candidat)
Adaptation du contrat NAXA SERVICES Auth provision/complete_recovery/change_password : demande générique anti-énumération, liste uniquement Promoteur autorisé sur toutes affectations de la cible, vérification humaine hors bande, mot de passe aléatoire temporaire affiché une seule fois (pas dans reçu persistant/audit), changement obligatoire, rotation avec version de credentials et verrou commun à l'émission de session, révocation des sessions, absence OTP/email/SMS. Android/Web raccordés. Tests réels sur compte délégué, récupération inconnue, rejeu, refus des opérations avant rotation, révocation et nouveau secret. Réserves : identité centrale et reset Promoteur par support central non raccordés, politique physique appareils à compléter. CI à vérifier.


### BULK 01 — installations et parc par site (candidat)
Contrat NAXA SERVICES device installation_id repris : UUID non secret persisté Android/Web, lié au refresh, ré-enrôlement après vérification du mot de passe révoque précédente session de même installation. Plafond distinct par membre et par site (2 par défaut, configurable sous autorité du Promoteur) ; inscription au premier usage du site avec verrou transactionnel, journal unique new-site-device, inventaire et révocation des sessions depuis UI. Identifiant d'installation n'est pas une attestation matérielle. Tests wrong-install refresh, droits, liste et extension parc. FCM/attestation physique et politique de tolérance offline restent à qualifier. CI à vérifier.


### BULK 01 — adaptation provisionnement Famille (candidat)
Référence NAXA SERVICES contrat provision_member : demande employé par Promoteur, périmètre site/activités/fonction vérifié, état pending explicite ; central crée l'identité Auth puis transmet un événement BOOTIK via adaptateur dédié (family-pending/family-provision, authentification serveur et rôle SQL séparé). Création organisation+site+activité+promoteur ou employé selon demande, FK identité existante, secret temporaire émis une fois, changement obligatoire, audit sans secret et idempotence. Tests isolés (identité manquante, transaction annulée, mauvais jeton, faux tenant, rejeu et demande approuvée) ; UI demande/état Android/Web. Aucune connexion réelle au service central ni modification de l'admin central ; l'adaptateur est une proposition de contrat à valider et raccorder par canal autorisé. Configuration BOOTIK_PROVISION_DATABASE_URL et BOOTIK_FAMILY_PROVISION_TOKEN côté serveur uniquement. Ne pas déclarer B01-01 vert hébergé.


### BULK 01 — bail offline et invalidation cache (candidat)
Durée configurable 1–15 minutes, bornée à la session serveur actuelle (15 min), aucun 7/14 jours inventé. Bail avec heure serveur et ancre monotone Android/Web, contrôle recul d'horloge, expiration de la lecture cache et de la mise en file ; synchronisation serveur conserve son contrôle de droits. Empreinte déterministe du périmètre effectif (rôle, fonction, sites, activités) ; cache Room/IndexedDB partitionné par empreinte et anciennes versions purgées au login sans effacer les événements historiques en attente. Tests serveur, JS et Room. Changement de durée à la prochaine connexion/rotation ; révocation distante offline ne peut être instantanée, garantie limitée au bail ; droits vérifiés côté serveur à reconnexion. CI à confirmer.


### BULK 01 — affectations de ressources (candidat)
Postes et territoires de référence, liaison caisse/poste, affectation explicite caisse/poste/zone de stock/territoire par site à un membre, intersection activité + fonction + ressource, catalogue/état caisse filtrés, mouvement stock et action caisse vérifiés SQL avant rejeu. Périmètre restreint sans ressource = refus, ventes directes hors caisse interdites pour un poste/caisse restreint. Empreinte cache comprend la règle ressource ; sessions révoquées. Territoires préparés, opérations B2B restent fermées jusqu'à B05 ; une catégorie de ressource par site, plusieurs IDs, pas de fusion implicite de catégories. UI Android/Web et tests de caisse liée/refus autre caisse et révocation. Recette à vérifier.

### BULK 01 — lecture ressources et remboursement confirmé
Correction du paramètre de lecture ressources et restriction au Promoteur non restreint; test API lecture réelle. Remboursement intégral déjà confirmé par intégration de facturation autorisée : rôle SQL séparé, référence et montant exacts, reçu immuable, rejeu idempotent, révocation de la période, statut Android/Web. Aucun transfert d'argent initié. `/confirm-refund` exige une intégration externe vérifiant la preuve opérateur et un secret serveur distinct, non configuré en production. Les remboursements partiels et la preuve opérateur réelle restent à qualifier. CI à vérifier.

### BULK 01 — seuils et validation financière (candidat)
Politiques optionnelles par activité/site pour règlement fournisseur et sortie/dépense de caisse ; Promoteur configure, délégataire au-delà du seuil soumet, mutation bloquée en SQL jusqu'à décision d'un Promoteur distinct, exactitude du payload, décision auditée, rejeu sûr. Interface Web/Android et registre de demandes. La décision n'exécute pas le paiement externe. Le seuil s'applique aux opérations implémentées seulement, les autres opérations sensibles et circuits multiniveaux restent à compléter avec leurs modules. Tests de non-écriture avant approbation, refus écriture directe et rejeu. CI à confirmer.

Reprise des approbations après redémarrage : liste serveur des demandes propres, finalisation avec UUID et payload d'origine, nouvelle vérification de la session/rôle/ressource via opération métier et reçu original, aucune duplication. Android/Web. Recette API ajoutée.

### B01 — extension de dossier central et récupération Promoteur
Adaptation du contrat site/activité de NAXA SERVICES : événements centraux idempotents site, activity, member-site, promoter-recovery. Extension sans second compte ni abonnement, vérification tenant/profil/activité, nouvel accès employé explicitement limité, ancien jeton employé révoqué, récupération Promoteur par événement central avec preuve humaine et secret provisoire unique. Tests PostgreSQL/API ajoutés. Aucun accès ni modification du service central réel ; preuve de transport hébergé encore nécessaire.

### B01 — affectations cumulatives
La clé des règles inclut la catégorie de ressource. Les règles caisse et poste sont maintenant intersectées (aucun écrasement implicite), fingerprint cache inclut toutes les règles ; lecture activité et catalogue intersectées. Les zones de stock associées à un poste/caisse restent fermées à la vente FEFO tant que B02/B03 ne garantit pas l'allocation de lot par zone ; territoire interdit aux opérations non encore raccordées B05. Test combiné caisse A+B et poste A : seule caisse A autorisée. Aucune permission élargie.

### B01 — notifications de sécurité
Réutilisation du principe inbox par destinataire et états lu/non lu de NAXA SERVICES (notification_contract.ts, v6 SQL et NotificationInboxContent.kt). Inbox BOOTIK dérivée des événements immuables, identifiants stables, reçu de lecture unique, accès selon site et identité, préférence d'approbation désactivable, sécurité non désactivable, aucun contenu secret ou motif brut. Android/Web raccordés. Tests réel PostgreSQL de lecture, rejeu, autre tenant et préférence. Pas de prétention de livraison push FCM : configuration BOOTIK dédiée et appareil réels non vérifiés.

### B01 — matrice et clôture contrôlée
Version explicite de la grille serveur ACCÈS/PREMIUM (16 capacités), sans changer les prix ni la formule mixte non arbitrée. Seuil configurable de clôture sur écart absolu, capture du solde théorique dans la demande ; si le solde ou le comptage change, le payload ne correspond plus et l'ancienne approbation ne s'applique pas. Reprise idempotente par demande serveur. Tests de sortie caisse, écart, aucune clôture avant approbation, rejeu. Seuils des futures mutations (remises, avoirs, crédit, B2B) à intégrer dans leur module, pas de succès fictif.

### B01 — périodes d’affectation
Début/fin optionnels par employé/site, validation temporelle ISO avec fuseau, révocation des anciennes sessions après modification, contrôle SQL avant opérations et filtre login, bail offline plafonné par la première échéance d’affectation. Aucun effet sur les autres sites actifs. UI Android/Web, journal et recette réelle (période active, expiration et rejet site expiré).

### B01 — recette UI et défense SQL
Recette navigateur réelle sur notifications : nouvel appareil, reçu de lecture, préférence et persistance après reconnexion. Contrôles croisés caisse/zone appliqués aussi dans les fonctions de mutation SQL, pas seulement dans le routeur API. CI à confirmer.

### B01 — parcours de première connexion NAXA SERVICES
Sources exactes : MainActivity.kt routeAfterAuthentication/LoginScreen, ExperienceScreens.kt DiscoveryScreen/FirstUseTourContent, auth/session.ts (jetons Web jamais persistés), LoginScreenUiInstrumentedTest.kt, commit NS 5e039635. BOOTIK conserve profil central, mot de passe initial à changer et PIN/biométrie Android. Présentation en 4 cartes et visite en 5 étapes, progression serveur par organisation/membre, skip explicite, rejeu, changement de compte isolé. Android/Web raccordés et test navigateur progression/reconnexion + test Compose validation formulaire. Acceptation explicite version/hash du texte BOOTIK si fourni par administration (BOOTIK_LEGAL_DOCUMENTS_JSON), contrôlée serveur, aucune acceptation inventée ; pas de documents juridiques BOOTIK approuvés dans le dépôt, configuration à valider. Pas de persistance navigateur de jetons. Traductions complètes et parcours visuel identique restent à qualifier. CI à vérifier.

### B01 — recette première connexion renforcée
Recette Chromium de toutes les cartes et cinq étapes avec persistance SQL ; correction du test de préférence de notification (contrôle asynchrone : clic puis attente de la valeur effectivement confirmée, vérification SQL conservée). Recette API documents fictifs de test : refus avant acceptation, hash incorrect refusé, idempotence. Les textes fictifs ne sont pas des CGU de production.

### B01 — entrée Android et langue de connexion
Android ouvre désormais directement la connexion (brouillons accessibles par action explicite), comme NAXA SERVICES. Libellés FR/EN/Fulfulde repris des strings de connexion NAXA SERVICES ; sélection locale et mot de passe masquable. Tests Compose de bascule de langue et formulaire ; Web mêmes libellés à la connexion. Cette adaptation ne couvre pas encore la traduction intégrale des écrans ERP et du tutoriel.

### B01 — navigation après découverte
Cinq raccourcis fonctionnels vers les sections réellement disponibles, Web/PWA et Android natif, présentation adaptée au rôle staff. Tests navigateur de présence des cinq cibles. Les modules non livrés ne sont pas présentés comme opérationnels.

### B01 — recette instrumentée du tutoriel
La présentation Compose utilisée par le client réel reçoit les fonctions de lecture/confirmation de l'API, sans changer le contrat. Tests instrumentés sur réponses simulées : quatre cartes, cinq étapes, exactement deux confirmations, compte déjà formé sans rejeu. La persistance et l'isolation serveur sont testées séparément en PostgreSQL/Chromium ; ceci n'est pas une recette Android contre un serveur hébergé.

### B01 — textes juridiques candidats BOOTIK
Adaptation des projets NAXA SERVICES à la V1.1 BOOTIK (univers détaillants/distributeurs, multi-activité, stocks, consignes, B2B, distinction abonnements/encaissements). Documents FR `docs/bootik/legal/` explicitement non approuvés ; ne pas injecter en production dans BOOTIK_LEGAL_DOCUMENTS_JSON. Validation de l'éditeur/conseil, coordonnées, bases, conservation, fournisseurs réellement actifs et traductions contractuelles requises. Le parcours d'acceptation est testé séparément avec documents fictifs.

### B01 — caisse/poste/zone de stock combinés
FEFO limité aux zones autorisées, contrôle de la zone dans la fonction SQL de vente et garde session de caisse ouverte/propre/autorisé pour tout délégataire restreint. Une caisse + poste + zone autorise la vente de lots de cette zone uniquement, même si un lot plus proche de péremption existe ailleurs. Tests transactionnels (catalogue, vente, quantité insuffisante, appel direct et zone refusés). Les opérations B2B par territoire restent réservées aux modules B04/B05. CI à vérifier.

Contrôle supplémentaire : une session de caisse ne peut jamais autoriser une mutation de vente dans une autre activité, même pour un membre multi-activité. Test SQL négatif ajouté.

### Passe métier transversale Détaillants / Distributeurs — 27 novembre 2026
Baseline 32cad945d43d77c4e0dcb0b3b2f6098eb061bde4 : run 45891154929 SUCCESS 5/5 vérifié. Audit fonctionnel : les briques stocks, achats, tiers et ventes unitaires existent dans les deux univers, sans preuve de parcours complets des 22 métiers. Priorité B02/B03/B04/B05/B06 : pilotage isolé par activité/site (ventes enregistrées 1/7/30 jours, marge brute inconnue si coût absent, commandes ouvertes, dette fournisseur), réapprovisionnement indicatif sur stock vendable et quantités commandées non reçues, agenda CRM clients/fournisseurs avec échéance, historique append-only et clôture idempotente. API PostgreSQL, Android natif et Web/PWA raccordés aux contrats existants. Tests PostgreSQL/API et Chromium étendus, CI de cette révision à vérifier. Règles: aucun accès sans formule active, pas de fusion d'univers, aucun achat/relance externe/paiement automatique ; comptes spécialisés et périmètres de ressources restreints non élargis. Restent commandes multi-lignes, ventes B2B, retours/crédits, journal comptable, CRM commercial complet, WMS, RH, fidélité, intégrations et qualification physique/hébergée. Suggestion de stock simple, non prévisionnelle, sans transit intersites ni saisonnalité. Pas de migration hébergée, déploiement ou fusion main.

### Passe métier transversale — commandes fournisseur multi-articles
Commande de 2 à 20 lignes, en-tête immuable, même fournisseur/activité/site, validation et transaction atomique utilisant bk_purchase_create ; aucune mutation de stock ou dette à la création. Références de lignes dérivées, reçus idempotents et lecture des montants agrégés sans double comptage. Réception et paiement restent les opérations canoniques par ligne. Android/Web : panier achat, retrait ligne, envoi confirmé, liste groupée. Recettes API rollback sur seconde ligne hors activité, rejeu, conflit, isolation et privilèges ; Chromium panier multi-articles. Restent réception groupée, avoirs, avances, litiges et échéances. Qualification CI à confirmer.

### Correction de qualification transversale
Run 46066641443 : échec PostgreSQL de syntaxe sur délimiteurs dollar des fonctions ajoutées (substitution JavaScript). Correction des quatorze délimiteurs des sept fonctions ajoutées, aucune réduction des tests. Nouvelle CI requise.

### 28 novembre — stratégie de reprise de la Famille NAXA
Correction du motif de date SQL constaté dans la CI 46066809522 (aucun changement des droits ni des tests). Reprise de l'export natif NAXA SERVICES (360ed090f7a72648581c8ea068a07977dde357b1, NativeReportExport.kt et son test XLSX), et des moteurs PDF/OOXML Web GRILLAD (d4a0ecdf2f01a3a14a4aa476229837c9966ac101, pdf-export.mjs et xlsx-export.mjs), sans importer leurs règles métier. Adaptateur BOOTIK : activité/site/univers, période, instant serveur, ventes, coûts inconnus, dettes fournisseurs, suggestions. Exports PDF/Excel accessibles dans le pilotage après nouvelle lecture authentifiée ; stockage choisi par l'utilisateur Android, local Web, aucune transmission externe. Tests unitaires moteur et adapter ajoutés, CI à confirmer. Ne constitue pas une comptabilité certifiée, un export global ou la validation des autres modules. Priorités de reprise : comptabilité NAXA SERVICES/ZIPPLE, caisse ZIPPLE, pointage NAXA SERVICES/GRILLAD, fidélité NAXA SERVICES, support Famille. Aucun changement aux applications donneuses, main ou hébergement.

### 28 novembre — comptabilité et comptes multisites, B03/B04/B06
Adaptation du moteur d'écritures équilibrées NAXA/ZIPPLE (accounting/calculs.ts) et du contrat NAXA SERVICES, dans un draft SQL isolé : plan de comptes paramétrable par activité, catégories caisse/banque/mobile/tiers/stocks/produits/charges, création Promoteur, journal manuel ou pièce source explicitement imputée, débit/crédit exacts, écritures immuables et idempotence, unicité pièce par type, contrôles de portée par site, activité, rôle et formule. Balance période et grand livre des 200 écritures affichées ; consolidation explicite des sites autorisés sous PREMIUM sans fusion d'univers. Sources vente, coût connu, réception hors fret, règlement fournisseur, mouvements caisse. Aucune écriture ne paie ni ne déclenche un flux réel. Android/Web : quatre rubriques fonctionnelles, comptes, journal, balance/grand livre, consolidation. Tests PostgreSQL API et Chromium ajoutés. Pas de solde bancaire certifié, TVA, clôture, extournes, créances clients ou plan fiscal prévalidé ; mappings à valider et sources restantes à raccorder. Pas de migration hébergée ni déploiement.

### 28 novembre — objectifs et charges récurrentes (B03/B04/B06)
Reprise du modèle versionné de ns_performance_objectives et du principe d'événements de gestion NAXA SERVICES 360ed090f7a72648581c8ea068a07977dde357b1 (v4 supplier/accounting/forecast, accounting_contract.ts). Objectifs journalier/mensuel/annuel par activité/site, versions append-only, motif, progression sur ventes enregistrées ; projection linéaire PREMIUM sur jours complets, écart et effort supplémentaire, pas une prévision IA ni un encaissement. Charges ponctuelles/mensuelles/annuelles (fin bornée), échéances calculées depuis la date initiale, montant prévu distinct du montant réel confirmé, centre de coût et référence justificative, retards, paiements partiels via rattachement explicite à une écriture équilibrée existante débit charges/dettes et crédit caisse/banque/mobile. Unicité écriture, dépassement refusé, pas de double comptabilisation ni paiement exécuté, pas de preuve bancaire implicite. Android/Web et API raccordés, draft SQL isolé, tests API/Chromium inscrits. Restent documents photo/PDF, modification/arrêt de plan, rappels push, rapprochement opérateur, objectifs individuels, rapports consolidés et recettes physiques/hébergées. Les deux CI précédentes étaient encore en file d'attente ; aucune déclaration verte ni migration de production.

### 28 novembre — présence RH et CRM segmenté (B03/B04/B05/B06)
Reprise NAXA SERVICES b3f48e4306673af3a56a3fb006ef47f632c0f429 : moteur de capture GPS Android AttendanceEvidenceCard.kt (capture fraîche ponctuelle, précision et refus mock Android), principes v21/v33 présence et consentement CRM. BOOTIK : pointage personnel arrivée/pause/reprise/départ, verrou transactionnel par employé tous sites, GPS frais obligatoire aux bornes, historique immuable, rejeu même preuve et contrôle droits/activité/site ; journal équipe réservé aux responsables autorisés, aucune coordonnée brute dans la lecture client. Android/Web raccordés aux comptes staff et managers. GPS navigateur déclaré, pas de preuve matérielle. CRM : segmentation manuelle, état de consentement, canal autorisé, notes et motif, origine site et auteur, historique append-only, retrait bloque choix de canal, lecture par activité ; aucune communication automatique. Tests API/Chromium prévus. Restent pointage QR, politiques par poste et justificatifs, planning, retards/heures, commissions et rémunération, fidélité/parrainage/roue (nécessitent rattachement client aux ventes et preuve d'achat), historique UI CRM complet. Pas de changement des applications donneuses ou production. CI précédentes encore queued au contrôle.

### Qualification — correction commune aux quatre campagnes
Les runs 46186084610, 46186571168, 46187344994, 46187770629 ont chacun 4/5 jobs réussis (Android, Web, appareil émulé, inventaire). Installation PostgreSQL et isolation passent ; le test API ne démarrait pas (SyntaxError Identifier 'group' has already been declared). Renommage du payload achat groupé, assertions conservées, précontrôle node --check ajouté avant installation. Chromium non exécuté dans les campagnes en échec. Nouvelle recette requise.

### 28 novembre — caisse : paiements déclarés mixtes, client et reçu (priorités 2,3, socle 1/5)
Adaptation des calculs entiers caisse NAXA repris dans ZIPPLE f412b831a8635839cdc07784119f515107e2313c et moteurs PDF déjà repris GRILLAD/NS. Vente atomique inchangée pour stock et prix : ventilation exacte cash + OM/MoMo/carte/virement déclarés (API jusqu'à 5 moyens, UI cash + un moyen), référence unique par org/app/moyen, rejet somme incorrecte et client hors activité, snapshot reçu numéroté et PDF local Android/Web, anciens appels cash compatibles. Solde espèces et préflight clôture calculés uniquement sur part cash ; fonds externes non rapprochés, aucun paiement exécuté et aucun crédit/fidélité attribué automatiquement. Clients actifs listés sans coordonnées sur caisse autorisée. Tests API rollback/rejeu/doublon/référence/solde et Chromium export ajoutés. Restent rapprochement réel des autres moyens, historique/relecture reçus et facture fiscale, crédit et recouvrement, retours/avoirs, fidélité, RH avancées, support et IA. Ne pas déclarer vert sans recette. Draft uniquement, aucune production.

### Qualification — contrôle des droits de consolidation
Run 46190240467 : précontrôle syntaxe et PostgreSQL passent ; échec API à la ligne 301 (403 au lieu de 200). Le scénario avait activé l'essai ACCÈS (non transformable en PREMIUM par un second essai), alors que la consolidation requiert PREMIUM. Recette corrigée : refus en ACCÈS sur sites autorisés, période PREMIUM de fixture isolée, succès attendu sur deux sites, refus PREMIUM après retrait du site, nettoyage strict de la fixture puis retour ACCÈS. Aucune règle d'autorisation de production affaiblie. Nouvelle CI intégrale.

### Crédit client et recouvrement — priorité 1
Adaptation du modèle créances NAXA SERVICES et balance âgée ZIPPLE. Plafond par client/site/activité, historique immuable Promoteur, refus sans plafond ou dépassement, vente crédit/acompte atomique liée au checkout, échéance max 365 jours (borne technique candidate), part crédit exclue du tiroir et des encaissements. Règlement déclaré rattaché à écriture existante débit fonds/crédit créance ; verrou par client/site, unicité écriture et refus dépassement, balance âgée et encours par site. Android/Web caisse et ardoise raccordés. Réserves : limites globales multi-sites, approbation hors plafond, recouvrement avec caisse physique et rapprochement opérateur, relevé PDF, notifications, annulation/retours et avoirs, historique détaillé. Tests API ajoutés, qualification non confirmée, aucun déploiement.

### Qualification navigateur — correction des libellés accessibles
Run 46190504533 : API PostgreSQL et outbox passent, Chromium atteint la comptabilité mais le sélecteur exact Pièce source n'est pas trouvé (label implicite incluant les options). Ajout d'aria-label explicite aux sélecteurs des formulaires récents (finance, management, présence, CRM, crédit, caisse) sans supprimer les assertions. Recette de lecture des créances ajoutée. Relance sur HEAD cumulatif.

### Reçus et historique client — priorité 3 et fondation fidélité (5)
Historique des reçus réimprimables 7/30/90 jours, 100 premiers, par organisation/site/activité/caisse autorisée et opérateur (responsable autorisé : caisse dans son périmètre). Snapshot d'origine, aucun recalcul du prix ni paiement. Dossier CRM : achats réellement enregistrés en caisse, panier moyen, espèces vs autre moyen déclaré vs crédit initial, 100 derniers, totaux complets du site. Aucune fidélité automatique en l'absence de retours et rapprochements qualifiés. Android/Web, API, tests d'isolement et Chromium étendus. Pas de production.

### Retours physiques, avoirs de gestion et remboursement — priorité 4
Adaptation du parcours ZIPPLE SupplierReturns.tsx. Périmètre candidat : ventes réglées entièrement en espèces, lien obligatoire au checkout et à l'allocation d'origine, quantité maximale résiduelle, stock disponible ou bloqué, coût original conservé si connu, mouvement sale_return append-only. Avoir de gestion calculé au prix historique, proposé comme pièce du journal, PDF Android/Web. Remboursement rattaché à une sortie espèces existante et autorisée avec motif de l'avoir, aucune sortie automatique ni seconde écriture ; contrôles doublon et dépassement. Validation Promoteur. Restent retours des ventes mixtes/crédit, retour fournisseur et avoir fournisseur, annulation complète, libération/destruction du stock bloqué, intégration CA net/CMV, fiscalité et seuils avancés. Tests API/Chromium ajoutés. Pas de production.

### Fidélité et parrainage client — priorité 5
Reprise du pattern v5 NAXA SERVICES (customer_referrals_promotions.sql) : programme configuré/activé explicitement par Promoteur, seuil, points, récompense parrain, durée, conditions versionnées, inscription avec référence accord, code opaque, contrôle auto-parrainage et téléphone, premier achat éligible. Attribution humaine sur vente espèces postérieure à inscription/règle, identifiant unique achat/type, points calculés exactement ; consommation tracée sans remise automatique, expiration et ajustement en lecture sur retours originaux, excédent utilisé à compenser avant nouvelle consommation. Android/Web, API, tests API/Chromium. Réserves : concurrence retour/consommation à qualifier, révocation QR/code et consentement, historique détaillé, récompense réelle raccordée au panier et retours mixtes/crédit, campagne roue juridiquement validée. Aucune valeur monétaire automatique, pas de production.

### RH — priorité 6 (candidat)
Reprise du principe NAXA SERVICES v24/v25 : registre planning, taux de commission versionnés/activation explicite, attribution manuelle à l'opérateur d'une vente espèces réellement enregistrée (règle antérieure à la vente), recalcul net des retours, primes et avances déclaratives. Promoteur seul, contrôles activité/site/membre, idempotence et doublon vente bloqués. Android/Web, API et recette PostgreSQL. Pas de paiement ou paie automatique ; restent approbation multi-niveau, rapprochement paie, planning multi-sites sans chevauchement et heures supplémentaires.

### Engagement — priorités 7/8/9 (fondations)
Reprise des principes NAXA SERVICES v5 promotions et pont support : brouillon de campagne/poids de lots/règlement, activation interdite (aucun tirage ni récompense), FAQ et historique des tickets/messages du demandeur, idempotence et isolement. Pas de faux livechat, pas de transmission centrale attestée. Conseils de gestion déterministes à partir du pilotage réel (pattern PerformanceEngine), pas de modèle IA ni d'exécution autonome. À compléter : validation juridique et tirage sécurisé, pont central avec réponses opérateur, passerelle IA réelle et tests dédiés.

Qualification fonctionnelle cumulée : assertions API et navigateur étendues au conseil de gestion, aux campagnes inactives (manager sans création), au suivi de ticket. Derniers résultats acquis : 46191289845 (retours) et 46191858226 (fidélité corrigée), 5/5. RH/engagement : consulter les runs de leurs HEAD ; aucun déploiement ni migration hébergée.

### 28 novembre 2026 — Qualification métier cumulée et fiabilité du build Android

Le candidat d8e4367 a validé les cinq jobs du run 46192471511, dont PostgreSQL/API/Chromium et Android instrumenté. Le run 46192386163 avait échoué avant les tests Android sur HTTP 429 de Maven Central. Le workflow réutilise le point d’accès Maven de secours déjà pratiqué dans WideMeet, seulement sur ce diagnostic, et conserve les tâches Gradle complètes. Les fondations FAQ/tickets, brouillons promotionnels et conseils déterministes qualifiées restent limitées à leurs scénarios. Le support central et les validations physiques et commerciales restent ouverts.

### 28 novembre 2026 — Candidat Android et qualification métier terminale

Le candidat 1a455291 réussit les cinq jobs du [run 46193377285](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46193377285), dont le banc Android instrumenté, Chromium, l’API/PostgreSQL et l’isolation métier. Les limites de couverture des 22 profils, du support central, des fonctions conditionnées à validation externe et de la production hébergée restent décrites dans les sections précédentes.


## 04/12/2026 — Raccordement transverse MY NAXA
Audit branche be45900d : /family-provision, /family-pending, rotation et garde légale disponibles en candidat. Le transport central exige BOOTIK_PROVISION_ORIGIN (origine HTTPS du serveur natif), BOOTIK_FAMILY_PROVISION_TOKEN, et connexion BOOTIK_PROVISION_DATABASE_URL du serveur avec droits restreints. Aucune preuve de serveur hébergé ni de configuration des secrets ; pas de création de client ou de déploiement fictif. ROUGE transport hébergé, JAUNE contrat candidat ; poursuivre qualification serveur et première connexion sans altérer le métier ERP. Aucun code BOOTIK modifié dans cette passe.


## 04/12/2026 — Audit SRE initial autorisé
Lecture effective de apps/server/bootik/index.mjs, package.json, apps/web/bootik/src/main.tsx et .github/workflows/bootik-n0.yml : serveur Node HTTP + pg 8.16.3, CI Node 22/PostgreSQL 17, écoute 127.0.0.1:PORT (8787 par défaut), donc nécessite un frontal/proxy HTTPS ou une adaptation explicite de l'interface d'écoute selon runtime choisi. Le frontend VITE_BOOTIK_API_URL ne prouve aucun endpoint hébergé (CI en localhost). Trois pools distincts : BOOTIK_DATABASE_URL, BOOTIK_SECURITY_DATABASE_URL, BOOTIK_PROVISION_DATABASE_URL. Le serveur doit recevoir BOOTIK_FAMILY_PROVISION_TOKEN, BOOTIK_LEGAL_DOCUMENTS_JSON et BOOTIK_WEB_ORIGIN ; vérifier configuration sans révéler valeurs, aucun secret public. Hébergement réel et configuration non attestés. Aucun changement applicatif, DNS, service ou coût engagé. Mandat SRE couvre l'audit et la préparation technique ; validation spécifique requise si dépense, changement DNS ou migration production non validée. Prochaine étape : inventaire des hébergements existants et qualification de l'origine HTTPS, choix du runtime compatible sans élargir le métier. ROUGE infrastructure native, JAUNE candidat. 


## 04/12/2026 — SRE : inventaire de la base et des hébergements
FAMILLE-NAXA : aucun schéma bootik, aucune relation bk_* / bootik_* ni rôle bootik* observé. Projet NAXA : schéma bootik absent. Inventaire Supabase des deux comptes : quatre projets, aucun BOOTIK dédié. Recherche projet bootik dans les deux comptes Vercel directs : zéro résultat, équipes non inspectées. Aucune origine serveur HTTPS qualifiée. Lecture de bootik_v1.sql et runtime-grants.sql : schéma isolé, RLS forcée ; grants test-only contiennent des identifiants de fixture et ne doivent jamais être déployés tels quels. Bloquant supplémentaire = installation native DB et rôles restreints de production, puis runtime compatible. VERT audit, ROUGE infrastructure et DB. Aucun achat, secret, DNS ou migration effectué. SRE : couverture intégrale pour préparation et qualification isolée, partielle pour actions de production non validées/dépenses. Reprise : constituer lot de migrations BOOTIK à partir des contrats CI existants, rôles sans secrets de fixture et preuve d'isolation, puis choisir/qualifier runtime. Aucun nouveau rôle nécessaire.


## 04/12/2026 — SRE : candidat d'installation PostgreSQL sans credentials de fixture
À partir de l'ordre exact des 16 contrats déjà exécutés par bootik-n0.yml, construction déterministe d'un candidat SQL transactionnel (docs/bootik-n0/build-production-candidate.mjs et production-isolation.sql). Cinq rôles techniques NOLOGIN, sans mot de passe, droits minimaux historiques conservés, RLS forcée et aucun accès direct anon/authenticated/service_role, contrôle de séparation provisionnement et interdiction de lecture du vérificateur par le provisionneur. Réutilisation des recettes d'isolation et d'opérations existantes sur une base jetable distincte, puis suppression de la base et des rôles pour exécuter la recette historique sans changement métier. Candidat à qualifier en CI avant installation ; aucune migration hébergée ni connexion de production créée. Activation de LOGIN et configuration des secrets relèvent d'une étape distincte et autorisée après preuve. SRE, couverture intégrale pour qualification ; limite installation de production non validée. Aucun nouveau mandat.


## 04/12/2026 — Qualification SRE vérifiée
Candidat 19f2021a, run [47309475167](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47309475167), contracts 144960832323 SUCCESS. Logs : BOOTIK_PRODUCTION_CANDIDATE_ISOLATION_PASS, BOOTIK_N0_DRAFT_ISOLATION_PASS, BOOTIK_BULK_OPERATIONS_PASS ; tests Node 18/18 puis trois suites 1/1, aucun échec. Web, Android compilation/unit, inventory également SUCCESS. android-device en cours au relevé. VERT candidat d'installation transactionnel avec cinq rôles fermés ; ROUGE base native hébergée, authentification des rôles, serveur HTTPS. Ne pas appliquer en production sans autorisation spécifique d'installation. SRE couvre préparation, qualification et plan de déploiement ; aucune dépense ni migration réalisée.


## 04/12/2026 — Installation native hébergée autorisée
Le fondateur accorde explicitement l'installation du schéma BOOTIK et de ses cinq rôles sécurisés sur FAMILLE-NAXA, sans compte client, activation commerciale ou dépense. CI 47309475167 terminée 5/5 SUCCESS, Android instrumenté inclus. Précontrôle PostgreSQL 17.12 : aucun schéma ni rôle en collision. Migration bootik_qualified_isolated_native_schema_v1 (20261204095451) SUCCESS, assemblage des 16 contrats du candidat 19f2021a, sans secrets de test et avec assertions de fermeture transactionnelles. Postcontrôle : 96/96 tables RLS forcée, 87 fonctions, cinq rôles NOLOGIN sans superuser ni bypass RLS. Aucun accès schéma/table/fonction pour anon/authenticated/service_role ; provision dédié autorisé, runtime métier non autorisé à bk_family_provision. Zéro organisation, membre, credential, événement de provisionnement ; une inscription technique native, zéro activation centrale. Advisor BOOTIK INFO RLS sans policy uniquement ; ne pas ouvrir une policy pour faire disparaître cette information. VERT DB hébergée et isolation. ROUGE runtime HTTPS et authentification de rôles, secrets côté serveur, recette réelle ; aucun LOGIN, secret, DNS, déploiement Node, dépense ou compte client créé. Mandat SRE maintenu pour préparation et qualification ; pas d'autorisation de dépense ni DNS. Référence MY NAXA §116.


## 04/12/2026 — SRE : candidat runtime HTTPS portable et précontrôle d'identité
Inventaire Vercel complété sur les deux équipes NAXA et PORTFOLIO : zéro projet nommé BOOTIK ; aucun runtime existant vérifié. Candidat Node : BOOTIK_BIND_HOST explicite (loopback par défaut), port validé, TLS PostgreSQL avec vérification de certificat et refus des options DSN susceptibles d'écraser la configuration, trois pools distincts et vérification de l'identité réelle de chaque rôle avant écoute en production. Origine Web HTTPS, secret serveur et deux documents métier requis en production, endpoint /healthz générique de vie, arrêt gracieux. Aucun secret, rôle LOGIN, DNS ou hébergement créé. Recette runtime ajoutée à la campagne existante. Ne pas confondre healthz avec qualification réelle de la connexion client. Les documents BOOTIK doivent provenir du propriétaire approuvé, et les connexions requièrent des secrets gérés par l'hébergeur. Rôle SRE, couverture intégrale de préparation ; aucun coût autorisé. Prochaine étape : CI et choix d'un runtime compatible à coût validé.


## 04/12/2026 — CI du candidat runtime
Révision 9aa07c58, run [47311861281](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47311861281) lancé, inventory SUCCESS et contracts/Web/Android en cours au dernier relevé. Aucune publication de runtime ni configuration de secret. La base hébergée reste verte et les cinq rôles fermés. Prochaine étape : qualification puis sélection d'un hébergement Node compatible et approuvé, identité réelle des pools et transport HTTPS. Mandat SRE maintenu ; aucune dépense autorisée.


## 04/12/2026 — Qualification runtime terminée
9aa07c58 / CI [47311861281](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47311861281) : 5/5 jobs SUCCESS, Android instrumenté inclus. Contrats 144968958129 : lecture des logs confirme 3/3 tests runtime, 0 échec (TLS vérifié, séparation des pools et refus de configuration/identité privilégiée). VERT candidat serveur, VERT DB hébergée ; ROUGE hébergement HTTPS et connexions réelles. Ne pas activer les rôles ni ouvrir création centrale sans runtime sécurisé et secrets gérés. Aucun changement de production, aucun achat. Mandat SRE maintenu.


## 04/12/2026 — Choix de qualification runtime et dépendance d'accès
Render identifié comme option compatible avec le serveur Node préparé ; connecteur disponible, non installé/connecté au relevé. Plan gratuit destiné à une qualification sans frais, pas à la production (https://render.com/docs/free : veille après 15 minutes, redémarrage). Installation/connexion explicite nécessaire pour intervenir ; offre de production payante seulement après autorisation séparée. Aucun hébergement, secret, LOGIN, DNS ou client créé. SRE maintenu ; VERT DB et candidat runtime, ROUGE hébergement effectif. Reprise après accès disponible : inventaire du compte, sélection d'une instance compatible et gestion sécurisée des variables, tests sans ouverture commerciale.


## 04/12/2026 — Candidat Edge BOOTIK (mandat autorisé)
Piste Render abandonnée. Construction du gateway bootik-gateway derrière BOOTIK_EDGE_ENABLED (fermé par défaut), réutilisation du service natif et pg 8.16.3 avec trois pools restreints, max 1 par pool/isolate, TLS et contrôle des identités, vérificateur scrypt inchangé. Les fichiers service.mjs, runtime-config.mjs, stock-import.mjs sont à assembler depuis apps/server/bootik lors de la publication. Pas d'utilisation du service_role DB ni SUPABASE_DB_URL privilégiée. Throttle durable à 4096 buckets, SQL candidat avec RLS/ACL, tests isolés ; l'ancien throttle Node reste en place hors Edge. Vérifier compatibilité réelle Deno/scrypt et consommation CPU, connexion pooler et CA, limite de connexions, test du bundle réel avant ouverture. Paiement worker périodique distinct : cadence et reprise à qualifier, pas de remplacement implicite par un timer Edge. Aucun secret, LOGIN, migration ni déploiement effectué. CI étendue aux tests du gateway et SQL. JAUNE candidat ; VERT base existante. Limites : preuves de Deno, secrets et documents approuvés, transport central et Android/Web. Mandat intégral pour préparation, qualification, publication ciblée après preuves ; aucun coût supplémentaire.


## 04/12/2026 — Assemblage déterministe du gateway et préqualification Deno
Assemblage des cinq fichiers exacts depuis les sources canoniques (aucune duplication du moteur métier), contrôle Deno du bundle et sonde scrypt/fermeture du gateway ajoutés à la campagne existante. Ces preuves ne substituent pas une recette Supabase Edge hébergée et une connexion réelle aux trois rôles. Aucun déploiement ni secret configuré.


## 04/12/2026 — Correction du banc de qualification
Run 47316737728, étape Isolated PostgreSQL draft qualification : erreur vérifiée « role service_role does not exist » dans edge-throttle.sql. Le banc supprimait ce rôle de fixture après la recette transactionnelle avant les assertions du nouveau lot. Correction limitée au workflow : conserver service_role NOLOGIN de fixture jusqu'à destruction de la base jetable ; aucune modification des ACL SQL, aucun changement hébergé. Relance de la campagne avec assemblage Deno et throttle.


## 04/12/2026 — Correction du typage Deno
Run 47316949804 : deno check a refusé l'inférence JS de authThrottle=null et de getService sans défaut (TS2322/TS2353). Annotations JSDoc explicites du contrat, fallback getService fermé, aucune désactivation du contrôle de types. Relance conjointe avec correction du rôle de fixture ; aucune modification hébergée.


## 04/12/2026 — Relance CI du candidat Edge
Dernière révision 1f1a04a3, campagne 47317183241 in_progress. Deux défauts de qualification corrigés (fixture service_role et typage Deno explicite) ; aucune preuve globale verte encore obtenue pour le dernier candidat. Transport central e1289010 Web SUCCESS ; aucun changement du gateway central hébergé. Base actuelle 96 tables/87 fonctions et cinq rôles NOLOGIN inchangés ; pas de publication Edge ni secret configuré. Rôle Lead Backend & Supabase Architect confirmé, pas de nouveau mandat nécessaire.

## 04/12/2026 — Reprise du raccordement du premier client My NAXA
Campagne 47317183241 : candidate Edge, SQL et HTTP isolés passent. Deux échecs identiques surviennent à l'installation npm depuis la racine après l'installation autonome serveur. a182091a place le build Web avant celle-ci pour conserver la recette navigateur et PWA dans le même job. Après relance, le build Android a réussi. En production : zéro événement de provisionnement natif, rôle connecté et gateway BOOTIK. Aucun compte créé. La recette attend l'ouverture du tableau de bord par le premier client autorisé, après remise du secret et rotation.

## 04/12/2026 — Publication Edge autorisée

FAMILLE-NAXA : migration `bootik_edge_auth_throttle_v1` installée avec RLS forcée et droit runtime seul ; zéro état dans les buckets au relevé. Gateway bootik-gateway v1 publié. Son contrôle HTTP renvoie 503 « closed » et une route inconnue renvoie 404. Les rôles de connexion restent fermés : configurer les trois connexions et la liaison centrale avant d'ouvrir la recette « NAXA Recette BOOTIK ». Aucune création client.


### 06/12/2026 — Raccordement autorisé : correction ZIPPLE et prérequis BOOTIK
ZIPPLE : serveur v42 et My NAXA v6 précédemment déployés ; 4 textes courants 2026-12-06-v1. Audit Web : OwnerOnboarding refusait encore les mots de passe de 8 à 11 caractères ; alignement sur 8–64 caractères, maximum 72 octets, majuscule/minuscule/chiffre et confirmation distincte du provisoire ; commits 812fae30 (branche CI) et 49d0564c (branche production). Le flag de première connexion reste soumis à HTTPS, valeur explicite false conservée ; si absent, activation par défaut limitée à un build production pointant exactement sur la passerelle officielle zipple-n1. Commits 636bb83b et 19d49132. [CI métier 47668374080](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47668374080), [CI build Pages 47668382114](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47668382114), N1 47668382251, Pages live 47668382209, PWA 47668382137 en file au relevé ; commits CF-Pages-Skip, aucune nouvelle publication Web déclenchée. Raccordement réel, login, acceptation des versions et APK non attestés. BOOTIK : lecture de pg_roles confirme bootik_runtime, bootik_security_runtime et bootik_provision_runtime NOLOGIN, sans superuser/BYPASSRLS/CREATEROLE/CREATEDB ; v3 déployée, healthz historique 503 closed. Nécessité d'une configuration coordonnée des trois identités DB (LOGIN avec secrets distincts dans gestionnaire), origine HTTPS, BOOTIK_FAMILY_PROVISION_TOKEN partagé côté serveur, BOOTIK_PROVISION_ORIGIN et allowlist centrale ; connecter les trois pools avec TLS et vérifier leurs rôles exacts avant BOOTIK_EDGE_ENABLED=true. Connecteur actuel ne propose aucune gestion des secrets ; pas de modification LOGIN isolée, de secret en Git/chat, ni de rôle privilégié de substitution. Textes intégrés au bundle BOOTIK v3, aucune acceptation client simulée. Aucun compte de test créé, aucune donnée d'auth réelle modifiée. CI My NAXA 47666482072/readiness 47666481945 encore en file. Documents et publication conditionnelle suivis sans déclarer un vert prématuré. Mandat Principal Integration & IAM Engineer / SRE maintenu.

### 06/12/2026 — Publication Web BOOTIK du correctif direct confirmée
Production https://bootik-d7k.pages.dev : ancien asset index-Drh1sY5M.js remplacé par index-BKcLh2Io.js. Sonde 169 HTTP 200 : expression compilée sélectionne exclusivement l'origine officielle et l'endpoint Edge bootik-gateway, aucune occurrence /bootik-api, règle 8–64 présente. Sonde 170 HTTP 200 ready fixed-rpc-v1 avec CORS exact BOOTIK. Correction source 2ba9ecfe ; proxy CI 47685454175 SUCCESS. Workflow de publication explicite gardé par contrôle compte/projet/branche/repo créé 14b76d04, correction historique Git 270825f8 ; runs 47685850631 et 47685868994 queued/pending au relevé, non utilisés comme preuve de publication : celle-ci est démontrée directement par le bundle public. Aucun changement de compte/secret ; 0 demande centrale BOOTIK et 0 membre au relevé. Première création et connexion réelle restent à constater. Ne pas prétendre recette utilisateur verte sur base du seul HTTP 200. Rôle Senior Cloudflare Workers & API Integration Engineer, mandat incident BOOTIK ; correctif transport publié, pas de changement My NAXA v8.


## 07/12/2026 — Mandat de clôture autonome et contre-audit CTO
Mandat : traiter toutes les actions techniques autonomes, sans extension fonctionnelle, dépense ni attente d'une intervention du fondateur. Distinguer candidat, disponibilité hébergée, recette et ouverture commerciale. Lecture directe Supabase FAMILLE-NAXA : 97/97 tables BOOTIK avec RLS forcée, 88 fonctions ; cinq rôles BOOTIK NOLOGIN sans superuser ni bypass RLS. Gateway bootik-gateway v6 ACTIVE : lecture du bundle hébergé confirme transport fixed-rpc-v1, origine BOOTIK exacte, authentification interne, initialisation par RPC fixes, routes historiques family-provision/pending/readiness fermées explicitement (création initiale par RPC central distincte). Ne pas activer les anciens rôles LOGIN ni remplacer le transport déployé par le candidat Node/Deno historique. Vérification agrégée sans PII : 1 organisation, 1 membre actif, 1 credential, 1 événement de provisionnement, 0 changement de mot de passe requis, 2 sessions historiques (0 valide au relevé), 2 acceptations juridiques et 1 onboarding découverte+tutoriel terminé. Ces données attestent un parcours enregistré, sans prétendre à une nouvelle recette interactive ni à la couverture métier intégrale. Pas de création de compte ni modification de données hébergées.
CI 47685868943 : 4/5 SUCCESS (web, android, android-device, jobly-inventory) ; contracts échoue au npm install après qualification Deno : Cannot read properties of null (reading 'matches'). Correctif 4c7b166a7ea642641144f41bec5b158925dcf70f : qualification Deno déplacée après recettes Node/Chromium et exécutée dans son répertoire temporaire ; aucun test supprimé, hypothèse de contamination npm à confirmer. Run 47808712821 lancé, résultat non acquis au relevé. Publication explicite 47685868994 : HTTP 403 BOOTIK_PAGES_PROJECT_LOOKUP_HTTP_403. Ne pas contourner le contrôle projet/compte/token ; publication du correctif précédent documentée le 06/12 mais nouvelle sonde publique non accessible depuis l'outil de cette passe. Aucun déploiement supplémentaire revendiqué. Restent qualification cumulative, couverture des 22 profils et fonctions non closes dans les sections précédentes, qualification des opérations de production et des routes centrales non portées si requises, publication automatisée via autorisation Cloudflare correcte. Aucun blocage artificiel lié à une acceptation utilisateur ; statut : candidat hébergé avec parcours initial constaté, GO commercial intégral non certifié. Rôle Chief Technology Officer & Principal ERP Delivery Architect, sous-rôles QA/SRE et IAM ; mandat autonome intégral pour corrections et vérifications, limité par droits disponibles pour publication. Aucune dépense ni modification de secrets.


## 07/12/2026 — Seconde passe CTO : disponibilité publique et correction du banc Chromium
Run 47808712821 : le correctif 4c7b166 a levé l'échec npm ; 6 tests de précontrôle, 18 tests de contrats, recette PostgreSQL/API et outbox (1/1 chacune) passent. Le job contracts échoue ensuite dans Chromium sur le premier écran de découverte. Cause identifiée dans main.tsx : le build Vite production ne sélectionne l'API que sur l'origine BOOTIK officielle ; la recette localhost ne pouvait donc pas atteindre son serveur HTTPS. Correctif 391a6b8650a8475e6428b82458d77a8ab164453c : mode Vite qualification explicite, origine exacte http://127.0.0.1:4173 et API exacte https://127.0.0.1:8787, aucune ouverture des origines de production ni transmission de secrets. Workflow dacc23e77174f58cba199e28a7b6406f054f8805 : build de recette --mode qualification seulement dans contracts ; job web conserve le build normal. Nouvelle CI 47809733420 en file au relevé ; pas de vert revendiqué avant succès. Sonde publique TinyFish en lecture seule : https://bootik-d7k.pages.dev/ restitue la page de connexion et les quatre langues ; https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/bootik-gateway/healthz retourne {"status":"ready","transport":"fixed-rpc-v1"}. VERT disponibilité publique et readiness, pas de preuve de nouvelle session ni de couverture complète. HTTP 403 du workflow de publication explicite demeure un problème d'habilitation, n'interrompt pas la recette isolée et ne signifie pas indisponibilité du site déjà publié. Aucun changement de données clients, aucune ouverture commerciale ni nouveau déploiement revendiqué. Mandat de clôture autonome maintenu ; aucune action immédiate du fondateur sollicitée. Restent résultats CI, qualification des fonctions métier non attestées, portage/qualification des opérations centrales requises et habilitation de publication si nouvelle mise en production nécessaire. Statut : application hébergée accessible, candidate à qualification opérationnelle ; GO commercial intégral non certifié. Rôle Principal ERP & Production Release Architect, couverture intégrale des corrections CI, partielle des opérations nécessitant des droits externes.


## 07/12/2026 — Décision fondateur figée : NAXA Identity V2
Mandat transversal toutes les applications, clients, comptes créés par les clients habilités, et STAFF selon habilitations existantes. Identifiant initial = préfixe application + tiret + nom de famille vérifié normalisé ; homonymie suffixe numérique incrémental (LY-MENDOMO, LY-MENDOMO2). Plus de limite à quatre lettres. Préfixe fixe ; personnalisation facultative du suffixe à la première connexion. Unicité insensible à la casse garantie par contrainte base et réservation atomique, ancien alias personnalisé retiré et réservé ; préserver UUID, organisations, droits, abonnements et anciens identifiants historiques pendant transition qualifiée. Préfixes natifs existants conservés (NX/NSEC plutôt que renommer les espaces historiques sans audit ; MN pour My NAXA).
Code provisoire = exactement six chiffres aléatoires, zéros initiaux possibles, usage unique et remise privée ; validité 10 min, invitation 72 h renouvelable, cinq essais maximum avec limite cumulative par compte et protection anti-automatisation. Jamais un mot de passe permanent Auth à six chiffres ; secret d'activation distinct, HMAC serveur avec clé protégée et expiration/consommation atomiques. Première connexion : identifiant + code une seule fois ; échange contre autorisation de configuration courte (5 min), limitée au compte/application/opération, sans droits métier et sans conserver le code en navigateur. Écran suivant contient EXCLUSIVEMENT nouvel identifiant (prérempli, modifiable), nouveau mot de passe, confirmation ; aucun ancien mot de passe/code redemandé, envoyé ou persisté. Autorisation serveur à usage unique avec verrou transactionnel, anti-rejeu et récupération sûre si résultat natif incertain. Nouveau mot de passe 8 caractères minimum, sans catégorie obligatoire, 64 caractères/72 octets maximum pour compatibilité moteurs existants, refus des secrets notoirement compromis, sans réinitialisation des mots de passe historiques. Pas de MFA client obligatoire ; ne pas modifier les politiques STAFF sensibles par extrapolation. Accès métier fermé jusqu'à activation réussie, droits et abonnement conservés.
Remplace les clauses précédentes incompatibles. Réutiliser registre d'alias et flux first-use/récupération natifs ; adapter Web/Android/PWA, API, fournisseur et contraintes, qualifier collisions/concurrence, expiration/rejeu/limitation, trois champs, absence du provisoire au second appel, anciens comptes, isolation et révocation. Candidat commun identity-v2.mjs commit 3632bdbafc7279c5248c7ca1c999ac96030fbc64, tests ca93f4049e365e135ccd251d46fe4893155df825, sur branche My NAXA. Ces composants ne prouvent pas une intégration native ni une livraison. Implémentation transversale partielle en cours ; pas de migration/déploiement, aucun compte réel modifié. Rôle Principal Enterprise IAM & Cross-Platform Integration Architect.


## 07/12/2026 — Clôture responsive Web/PWA/Android et offline-first (mandat fondateur)
Rôle Principal Cross-Platform & Offline-First Architect, avec QA/SRE et IAM. Révision dacc23e7 : CI 47809733420 SUCCESS 5/5 (Web, contrats SQL/API/Chromium, Android build, émulateur, inventaire). Ce vert couvre le périmètre historique et non toutes les fonctions métier. Aucun changement des autres applications, aucune dépense, aucun compte créé.

**Correctifs cumulés publiés sur la branche BOOTIK (pas de publication Cloudflare revendiquée)** :
- a19f23cb / a1480ba3 : ancien SW remplacé par manifeste statique généré à chaque build, adressé par empreinte de contenu ; pré-cache atomique index, JS/CSS compilés et assets publics, suppression des anciennes versions BOOTIK, aucune mise en cache de réponses API ou de credentials, navigation hors ligne de la coque même après rechargement. 525d0b23 : contrôles adaptatifs 320px, largeur intrinsèque des tableaux, champs, textes, navigation, contraste et taille des cibles ; tests de 12 rubriques à 320/390/768/1024/1440 px.
- cf9893b9/c8bff01d/2f3e9d6c/1b30efea : Android insets et clavier, choix adaptatifs, politique mot de passe 8–64 points de code et 72 octets maximum, majuscule/minuscule/chiffre, URL HTTPS officielle par défaut au lieu de vide, test de la politique.
- a7339be8/a3edc571 : ordre déterministe des événements IndexedDB, validation du type de reçu et de l'identifiant serveur, test coupure/reprise sans perte ou double confirmation. 2c6fd877/bf4c622b/d520e973/1f5c503e : bandeau état réseau Web/Android, choix groupés adaptés, permission ACCESS_NETWORK_STATE. ad030e08/b8662592/5dc8b321 : contrôles Android d'accès aux champs à 320dp et 800dp, nouvelle recette Chromium de l'état hors réseau, cache et rechargement sans session fictive.

**Preuves acquises** : 47813460931 = web, android, contracts et inventory SUCCESS, device en cours au relevé ; 47813594456 = web, android, contracts et inventory SUCCESS, device en file ; logs contracts 146609983338 confirment 18/18 contrats, PostgreSQL/isolation, API 1/1, IndexedDB 2/2 dont rejeu après perte réseau, Chromium 1/1 incluant matrice responsive et coque PWA hors ligne, Deno/scrypt PASS. Dernier candidat 5dc8b321, run 47813870881 : Web et inventaire SUCCESS, contracts et Android en cours au relevé. Ne pas attribuer au dernier candidat les résultats des précédentes révisions ni déclarer réussite des deux nouvelles tailles Android avant leurs logs.

**Matrice hors connexion et limites non transférables au fondateur** : cache catalogue/recherche et vente simple/FEFO, mouvements unitaires réception/perte/comptage = file durable Web/Room et synchronisation contrôlée dans le bail actuel (1–15 min, plafonné à la session serveur). Rechargement hors réseau = coque statique, pas de nouvelle authentification ni session inventée ; les événements sont conservés et resynchronisables après réauthentification. Caisse connectée complète/panier, achats/commandes groupées, transferts/inventaire groupé, CRM, finances, retours, RH et fidélité restent partiellement ou entièrement réseau selon parcours ; pas de revendication de 100% offline. Premier login, réauthentification/renouvellement après bail, confirmations externes de paiement, B2B distant, livechat et média nécessitent réseau ; maintenir la distinction brouillon/en attente/confirmé. Le mandat 100% offline concerne la continuité locale des opérations admissibles et la reprise, non la fabrication d'accusés distants. La limite de durée de bail existante n'est pas modifiée sans qualification de sécurité. Restent chantiers techniques : cache/drafts et outbox typée pour chaque opération métier admissible, extension contrôlée de session locale, tests concurrence/révocation et Android terrain, couverture intégrale des profils, publication réelle. Aucun blocage artificiel du fondateur ; ancienne publication explicite HTTP 403 conservée comme limite de droit, pas comme preuve d'indisponibilité. GO intégral non certifié, candidat historique vert et nouveau lot en qualification.


### 07/12/2026 — Identity V2 : persistance pilote et préparation des abonnements Orange Money / MTN MoMo
Mandat fondateur : finaliser Identity V2 puis implémenter les abonnements ; deux destinations marchandes, chacune avec code marchand, téléphone et bénéficiaire explicitement fournis. Ne pas recopier leurs coordonnées dans le dépôt public (visibilité vérifiée). Données enregistrées dans les registres protégés du projet FAMILLE-NAXA. Préserver les offres, prix et règles BA déjà validés, ne pas inventer de tarifs ni de transfert. 
Identity V2 : campagne 47814663016 précédemment vérifiée Web/SQL 2/2 SUCCESS, noyau commun et compilation formulaire ; pas une recette native intégrale. Candidat GR durable ac02b976 puis 96f33009 et 329dde31 : tables privées RLS forcée, aucun accès direct ni RPC/service grants, code/ticket HMAC seulement, 10/5 min, invitation 72 h, 5 essais et délai de 30 min, réémission contrôlée, réservation alias sous verrou historique, retrait et réservation définitive ancien alias, refus concurrence/legacy/reset, native first_use_begin avec opération exacte, garde accès natif jusqu'au commit V2. Répétition DDL exacte du dernier blob a7fa66a32b63f051b33e4619113fa58ab99de194 dans transaction annulée sur schéma réel SUCCESS, pas de migration ni donnée Auth réelle ; empreinte baseline first_use_ready 0b709034e380af77fb596f81dd56b424. Tests isolés 4033f257 et raccordement CI existante 48b963ea, run non visible au premier relevé ; test simule marqueur Auth, ne prouve pas rotation Auth réelle. Reste implémenter l'adaptateur Edge durable et autorisé, HMAC runtime secret, limite par appareil/IP, émission depuis provisionnement, renouvellement invitation, compatibilité comptes réinitialisés, allocation suffixe numérique accolée et recette Auth réelle avant toute activation ; pas de déclaration 14/14 native, 0/14 intégrations V2 complètes attestées.
Abonnements : audit hébergé des registres grillad_private.subscription_destinations, bootik.bk_payment_destinations et public.ns_subscription_destinations : vides initialement, RLS true et SELECT anon/authenticated false. Circuit natif existant pour les trois : devis serveur et destination figée, contrôle montant/référence/bénéficiaire/destination et preuve crédit indépendante ; NS destination_reference doit correspondre au téléphone dans les SMS. Transaction atomique de préparation réalisée avec verrou et refus d'écraser des lignes existantes ; 2 destinations par produit, 6/6 enregistrées, toutes désactivées (postlecture 2/0 chaque produit). NS conserve les trois champs, BOOTIK conserve téléphone/référence, bénéficiaire et code dans instructions, GR conserve téléphone/référence et bénéficiaire (code à exposer via extension compatible du snapshot natif avant ouverture). Le téléphone est une référence de rapprochement candidate à qualifier avec SMS réel ; ne pas confondre code marchand et référence transactionnelle. Avant ouverture, 0 appareil actif de réception GR/BOOTIK/NS relevé ; aucun paiement, compte, transfert, commission ou abonnement effectif créé. Les coordonnées marchandes ne sont pas des identifiants API. Activation fermée tant que bénéficiaires et preuve de crédit indépendante/receveur autorisé ne sont pas vérifiés ; pas de faux crédit, pas de simple déclaration client qui active les droits. Raccordements autres produits et catalogue canonique restent à auditer. Rôles Principal Enterprise IAM Architect, Database Security Engineer, Payments Integration Architect et QA/DevSecOps ; couverture partielle, aucune publication d'application. KIOSKO pause historique autres travaux inchangée. 


## 07/12/2026 — Extension offline métier Web/Android, reprise de transactions
Mandat : terminer le hors connexion, sans intervention immédiate du fondateur, sans élargir les droits ni simuler un paiement. Rôle Principal Offline-First ERP & Distributed Systems Architect. CI précédente 47813870881 : 4/5, Android-device a exécuté 14 tests SUCCESS mais le runner découpe le bloc shell for/done et échoue ensuite ; correction dfafeb4d en commandes indépendantes pour 320dp/800dp, aucun test retiré.

Implémentation candidate cumulée 74b2a3ab860a8ce7afd73c176b5bcb6f237ea4af : 12 contrats idempotents, par liste fermée, sur Web IndexedDB et Android Room : cash-action checkout espèces uniquement, purchase-create, purchase-group-create, purchase-receive, count-batch, transfer-ship, transfer-receive, finance-account-create, finance-post, objective-create, followup-action, return-action receive uniquement. Utilise les identifiants d'idempotence existants de chaque opération, sérialisation du payload et empreinte de portée, aucun jeton ni mot de passe dans la file. Déduplication des brouillons identiques en attente, blocage de leur soumission réseau concurrente via formulaire, synchronisation réutilisant la route operation existante, reçu serveur validé par application/organisation/membre/site/action et identifiant exact ; pas de validation si approbation en attente. Les opérations déjà existantes (vente simple et groupée, mouvements stock unitaires) restent inchangées. Mise en cache des réponses métier sélectionnées par organisation/membre/empreinte/site/action/paramètres, autorisation de lecture et écriture bornée au bail actuel ; pas de cache de jetons. L'état brouillon est explicite, aucune confirmation fictive. Le stock/solde serveur n'est modifié qu'à la synchronisation ; un état local ne représente pas une comptabilité finalisée. L'extension s'appuie sur les droits et transactions serveur existants ; aucune migration ou modification du gateway hébergé.

Preuves CI 47820072739, révision 74b2a3ab : web SUCCESS, Android build SUCCESS, inventaire SUCCESS, contracts SUCCESS. Logs 146632008826 : 6/6 précontrôles, 18/18 contrats, recette PostgreSQL/API 1/1, outbox 3/3 (dont déduplication, coupure, reçu exact), Chromium 1/1 (vente espèces offline, stock inchangé avant sync, débit unique après sync, rejeu idempotent), Deno/scrypt PASS. Android-device encore en cours au relevé ; nouveau test Room et deux tailles ajoutés. Tests end-to-end exhaustifs des 12 types, concurrence multi-appareils et stockage local des données sensibles à qualifier ; ne pas confondre code avec qualification métier complète.

Restes techniques non imputables au fondateur : le bail 1–15 min est toujours la règle serveur ; une journée entière hors ligne nécessite un bail local distinct du jeton réseau, autorisé et borné par le serveur, verrou local et restauration contrôlée Web/Android, contrôle de l'horloge, droits et abonnement. Les parcours RH/pointage GPS (fenêtre serveur de 120 secondes), CRM/consentements, fidélité, caisse ouverture/clôture/mouvements, paiements externes, autres écritures, brouillons B2B et support doivent être qualifiés individuellement. Les données métier en cache et file ne sont pas encore chiffrées applicativement sur disque ; ne pas déclarer de protection cryptographique non implémentée. La synchronisation d'un brouillon dont la portée a changé ou dont le serveur refuse le traitement reste à compléter pour une résolution UX explicite. Première authentification, paiements externes et réponses distantes restent dépendants du réseau, sans faux succès. Aucun élargissement de bail, aucune publication Cloudflare (ancien 403 non résolu), aucune mutation de données réelles ni action exigée immédiatement du fondateur. GO 100% offline non certifié ; lot candidat codé et recette Web réussie.


## 08/12/2026 — D4 : mandat fondateur de refonte structurelle par profil et rôle
Rôle Principal ERP UX Architect & Lead Cross-Platform Engineer. Base 9cc0bda9, branche BOOTIK existante (main ne contient qu'un prototype). Constat : Web possède 12 routes à hash mais menu et accueil largement communs ; MasterPanel mélange des éléments par site et par activité ; SalesPanel contient vente, stock et outbox ; Android BootikConnectedScreen conserve cinq ancres de défilement et BootikMasterPanel agrège tous les modules. Le contrat session n'expose que promoteur/manager/staff et les sites ; les activités autorisées sont récupérables via operation activities (id, display_name, profile_code, universe_code), et les fonctions fines ne sont pas encore attestées dans le contrat client. Ne pas inventer de droits. Le dashboard historique est agrégé par site, pas par activité. Lot Web candidat : politique de navigation centralisée, ordre et accueil par rôle, groupes de menus distincts, libellé Mes droits pour staff sans supprimer la consultation existante, aperçu des activités retournées par le serveur classées par univers (14/8), intitulé explicite de l'indicateur agrégé. Conservation des routes, panels montés, contrats d'écriture et clés offline. Tests unitaires ajoutés au banc client. Ne pas déclarer CI ou déploiement réussi avant preuve. Aucun changement Android ni backend dans ce lot ; le signalement de photo dans abonnement n'est pas reproduit dans les fichiers lus. Reste D4B : fonction fine et permissions réelles, sélection activité active commune à tous les panels (ne pas afficher des KPI agrégés comme spécifiques), dashboards des 22 profils, séparer vente offline/stock/synchronisation sans casser la file, compte/photo, abonnement et sécurité, Android RC : navigation native 4 destinations + tiroir, conserver brouillons, paniers et opérations en cours ; tests multi-rôles, activités, retour/refresh, accès directs, hors ligne, responsive, production distincte. Aucun changement de tarifs, droits serveur, données réelles, Identity V2 ou autre application. CF-Pages-Skip, aucune demande explicite de publication dans ce mandat. Statut PARTIEL, refonte ouverte.


### 08/12/2026 — D4 Android : séparation des destinations (candidat)
Reprise de la passe Web 20bfa486, campagne isolée 48034655549 en cours, contrôle de frontière same-origin 48034655626 SUCCESS. Android : politique de destinations par rôle, quatre accès principaux et menu secondaire, retour vers accueil, écran compte/verrouillage distinct de l'abonnement, pointage/équipe, caisse, stock, sécurité et assistance distincts ; BootikMasterPanel réparti par destination. Composants conservés en composition pour préserver les états remember, sections inactives non mesurées/non placées et sémantique effacée ; recette instrumentation de conservation de brouillon et test politique ajoutés, non exécutés au relevé. Pas encore de Navigation 3, tiroir définitif, charte RC complète, permissions fonctionnelles fines ni dashboard des 22 profils ; agrégats site explicités et univers indiqué dans le sélecteur d'activité existant. Vente offline et synchronisation encore présentes dans stock : chantier D4B non clos. Aucun changement de backend, sessions, Identity V2, stockage, tarifs, ni déploiement volontaire. Ne pas utiliser ce candidat comme APK commercial sans CI et test physique.


## 08/12/2026 — Mandat fondateur : réseau de distribution connecté et stocks métier
Rôle Chief ERP & B2B Distribution Network Architect, Supply Chain/Logistics, Integration & IAM et UX cross-platform. Les 22 espaces métier doivent conserver et personnaliser catalogue, stock, mouvements, inventaire, alertes, achats et ventes (aucune fusion entre activités/sites). Réutiliser bk_profile_compatibility_rules, bk_trade_links, bk_trade_catalog_exposure, bk_reorder_events, bk_trade_orders et bk_trade_order_lines (bootik_v1.sql) ; ils existent dans le draft et ne disposent pas encore de parcours API/UI B2B attesté. Conserver la décision V1.1 §§18–20 : chaque distributeur invite/qualifie boutiques et commerces par lien/QR opaque ou demande ; chaque commerce peut rejoindre plusieurs réseaux compatibles. Double consentement et révocation, catalogue/prix/disponibilité contractuels, pas de visibilité globale des stocks/ventes/marges/clients du détaillant ; partage volontaire des besoins et signaux par produit/site. Précommande manuelle ou sur alerte opt-in ; prévisions explicables (historique, unités, disponible, réservé, arrivages confirmés, délai, sécurité, cible ; données périmées ou absentes = pas de prévision), plafonds et anti-doublons. Validation humaine distributeur obligatoire, accord détaillant si termes changés. Réservation atomique uniquement après validation ; préparation, expédition, livraison partielle/complète, preuve et réception idempotente, rapprochement des stocks distincts, facturation/retours/recouvrement séparés. Stock en temps réel = disponible confirmé horodaté, mise à jour par événements ou polling autorisé, fraîcheur signalée ; hors ligne dernier état connu, brouillon durable, aucun faux accusé ni stock distant inventé. Aucun paiement automatique.
Gaz : depot_gaz (détaillant) et gaz_energie (distributeur) existent dans domain.mjs, enums Android, stock-import.mjs, compatibilité SQL gas_cylinders. Import attributs marque/capacité/état/propriétaire existant mais ne prouve pas registre bouteille, consignes, pleines/vides, quarantaine, retour, tournée ni parcours E2E. Tester tous ces états et responsabilités, notamment dépôt/entrepôt/véhicule, compatibilité marque et capacité, consignes comptables, sans prétendre certifier sécurité physique. Boissons/brasseries : proposition fondateur de servir bars/snack-bars via ZIPPLE (Restaurant-Bar distinct), distributeurs type SABC dans BOOTIK, pas de vente BOOTIK supplémentaire pour le seul métier bar. SABC est un exemple de prospect, aucun partenariat attesté. Ne pas supprimer cave/boutique/supérette ni comptes historiques. Préparer un pont cross-app explicitement consenti avec identités natives, mapping SKU/GTIN/unités contrôlé, API dédiée et journal partagé minimal, aucune écriture directe dans zp_* ; le schéma trade BOOTIK actuel présuppose app_id BOOTIK, ne jamais y injecter de faux détaillants ZIPPLE. Qualifier ZIPPLE sur sa branche métier avant raccordement réel, conserver identité Alpha et données. La proposition d'arbitrage commercial ne constitue pas preuve de partenariat ou activation technique.
Candidat code : distribution-policy.mjs + assertions du banc client, fonctions pures non raccordées à l'API, estimateur linéaire explicite avec contrôle de fraîcheur et garde approbations ; ZIPPLE et gaz bornés, autres profils délégués à la matrice existante. Ne pas présenter le moteur comme déjà branché aux données ni les réseaux comme disponibles. Reste RPC sécurisées et transactions/réservations, lecture disponibilité et fraîcheur, API/UI Web/Android, dossier livreur, pont ZIPPLE et recette deux tenants + deux apps. Aucun élargissement des droits, nouveau tarif, migration ni publication.


## 08/12/2026 — D5 : démarrage BOOTIK aligné LOYABLE et ZIPPLE
Références : ZIPPLE dc7ab01a / naxa-startup.ts et CSS (blobs identiques à LOYABLE), LOYABLE stable 5cc4c88d / LoyableStartup.kt. Web : reprise directe du contrat portable (une fois au chargement, fondu NAXA puis BOOTIK, watchdog 2400 ms, limite décodage 400 ms, alpha vérifié, réduction mouvement, aucun blocage d'interaction). Logo NAXA original existant et BOOTIK PNG dérivé du JPEG officiel par prebuild existant. Android : adaptation timeline 2000 ms de LOYABLE, NAXA PNG identique et matte blanc du JPEG BOOTIK supprimé localement selon script Web ; écran de connexion monté sous le splash, absence/erreur/animations désactivées = sortie. Conserver photo, page connexion distincte de récupération/offres, langues FR/EN/FF/AR Web, identité graphique BOOTIK, RC Android, et exigences Identity V2 sans réécrire l'authentification ici. Reste qualification de l'animation et fidélité visuelle des deux logos, interactions Android, reprise du design de connexion Android, traductions et recette physique. Aucune publication ou modification des branches donneuses. CI précédente 48034968597 SUCCESS sur a2aa7a67, ne couvre pas ce nouveau lot.


### Contradiction ZIPPLE — 08/12/2026
Source native : branche work/zipple-refonte-experiences-metier-20261208, 149f54e5, ExperienceShell.tsx et ZIPPLE_REFONTE_EXPERIENCES_V1_0.md. Deux univers seulement : restaurant (Restaurant-Bar, module Bar activable) et snack_bar. Pas de troisième espace bar ni de code restaurant_bar inventé ; candidat de compatibilité rectifié en conséquence. La preuve de Bar activé doit être fournie côté serveur, jamais par une déclaration client. Pont non raccordé. Le chantier ZIPPLE parallèle est préservé (aucune écriture sur sa branche).


## 08/12/2026 — D6 : comptes professionnels par univers et continuité simultanée
Mandat fondateur : lister les comptes Détaillants/Distributeurs et poursuivre en parallèle refonte, stocks, B2B, pont ZIPPLE et démarrage ; rôle Principal ERP Product & Identity Architect, UX/IAM/QA. Baseline 3b8778db, CI 48038096650 SUCCESS et frontière same-origin 48038096788 SUCCESS ; le lot animation et contrat B2B précédent est donc qualifié par cette CI isolée, pas en production ni visuellement sur appareil réel. Source normative cahier V1.1 §§4.2–4.3 et 16–19 ; codes natifs contrôlés dans bootik_auth.sql et SecurityPanel. Ne pas assimiler 22 profils d'activité à des comptes ni les rôles techniques promoteur/manager/staff à la fonction fine.

### Comptes de référence Détaillants (9)
1. Promoteur / Propriétaire — promoteur — Pilotage et organisation
2. Directeur / Gérant — director — Gestion opérationnelle
3. Responsable de site — site_manager — Équipe et opérations du site
4. Responsable de stock — stock_manager — Stocks, inventaires, ruptures
5. Responsable achats — buyer — Approvisionnement et réception
6. Caissier / Vendeur — cashier — Ventes et caisse
7. Comptable — accountant — Lecture financière selon droits
8. Livreur — delivery — Missions et réception
9. Auditeur / Contrôleur — auditor — Contrôle en lecture limitée

### Comptes de référence Distributeurs (13)
1. Promoteur / Administrateur — promoteur — Pilotage de l'organisation
2. Directeur commercial — director — Objectifs et performance
3. Responsable régional / Territorial — territory_manager — Supervision des zones
4. Responsable dépôt / Entrepôt — site_manager — Opérations du dépôt
5. Approvisionneur / Acheteur — buyer — Achats et réceptions
6. Gestionnaire de stock — stock_manager — Disponibilités et inventaires
7. Responsable CRM — crm — Portefeuille et réseau de commerces
8. Commercial terrain — sales — Prospection et commandes
9. Préparateur de commandes — picker — Picking et chargement
10. Chauffeur / Livreur — delivery — Tournées et preuves de réception
11. Caissier / Agent de recouvrement — collection — Créances et encaissements autorisés
12. Comptable — accountant — Lecture financière selon droits
13. Auditeur / Contrôleur — auditor — Contrôle en lecture limitée

Caissier distinct du recouvrement possible via cashier (code existant) ; support interne dédié sans code natif : à spécifier, pas de compte fictif. Promoteur créé par administration centrale My NAXA, demandes nominatives employé par promoteur via member-request existant et affectations activité/site/ressource ; aucune inscription autonome, aucun compte réel créé. Codes conservés : 13 fonctions employé ; rôle technique manager pour director/site_manager/stock_manager/buyer/accountant/auditor/territory_manager/picker, staff pour cashier/delivery/sales/collection/crm. Les fonctions territory_manager/sales/delivery/collection/crm sont actuellement limitées à activities/catalog et opérations communes (B2B non raccordé) ; accountant/auditor sont principalement lecture ; aucun élargissement implicite ni promesse de droits complets. Le contrat session actuel ne transmet pas la fonction fine : ne pas déduire depuis l'intitulé ou choix client. Exiger claims serveur/endpoint de contexte et vérification autorisée avant les dashboards spécialisés.
Lot Web/Android : catalogue comptes par univers dans Équipe du promoteur, lien vers demande de comptes existante, noms/fonctions issus de team, libellés des 13 fonctions harmonisés, aperçu des activités autorisées et repères stock pour 22 profils (intitulés cibles et non capacités attestées). Tests unitaires Web/Kotlin ajoutés. Aucun changement des permissions SQL, données, tarifs, Identity V2, autres applications ni publication volontaire. Restent D4B/D5/D6 : dashboards selon fonction authentifiée, navigation et stock isolés par activité, compte/photo, RC et rendu réel, B2B/stock temps réel/livraison, gaz et pont ZIPPLE ; tâches ouvertes, ne pas les clôturer sur ce commit ni créer de compte fictif. CI à vérifier sur nouvelle révision ; continuer sur branche BOOTIK existante et protéger les travaux concurrents par SHA.


## 08/12/2026 — Arbitrage fondateur validé : différenciation ACCÈS / PREMIUM par comptes
Le fondateur confirme la proposition de typologies simples ACCÈS et spécialisées PREMIUM. Détaillants ACCÈS (3) : Promoteur, Gestionnaire, Vendeur/Caissier. Détaillants PREMIUM (9) : Promoteur, Directeur/Gérant, Responsable site, Responsable stock, Responsable achats, Vendeur/Caissier, Comptable, Livreur, Auditeur. Distributeurs ACCÈS (4) : Promoteur, Gestionnaire, Commercial, Livreur. Distributeurs PREMIUM (13) : Promoteur, Directeur commercial, Responsable territorial, Responsable dépôt/entrepôt, Approvisionneur, Gestionnaire stock, Responsable CRM, Commercial terrain, Préparateur, Chauffeur/Livreur, Agent de recouvrement, Comptable, Auditeur. Nombre de types de comptes et non de personnes, ni quota d'utilisateurs. Les tarifs existants sont inchangés. ACCÈS conserve les opérations essentielles, stocks, ERP/CRM, réseau B2B, commandes, livraisons, prévisions de base et pont ZIPPLE autorisé ; PREMIUM ajoute spécialisation, délégation avancée, hiérarchie, analyses/consolidations et automatisations avancées. Garde-fous d'autorisation, validations humaines, audit et isolation restent communs. Aucune élévation de droits, aucun changement de plan ni suppression de compte lors de cet arbitrage documentaire. Implémentation à qualifier côté serveur (entitlements, fonctions, contexte, provisionnement My NAXA, rétrogradation sans perte, révocations et tests). Les rôles techniques historiques ne constituent pas la grille commerciale. La liste des typologies n'est pas un quota de sites ou de collaborateurs. Le multisite est déjà couvert par abonnement Promoteur par univers (§23.3), sans abonnement automatique par établissement ; les plafonds éventuels et la configuration solo/multisite restent à arbitrer, ne pas inventer de quotas ni implémenter de restrictions supplémentaires avant validation. Les chantiers D4–D6, stock, B2B, gaz et ZIPPLE restent ouverts sans régression.


## 08/12/2026 — D7 : mode d'organisation évolutif, mandat fondateur
Orientation validée Solo / Équipe / Multisite, séparation stricte des axes univers / profil / mode / formule / fonction / site. Voir [contre-audit détaillé](BOOTIK_AUDIT_ORGANISATION_20261208.md). Candidat Web/Android : choix non bloquant au premier accès à l'accueil du Promoteur et modifiable, raccourcis filtrés par routes existantes, accès direct aux seuls sites autorisés, préférence de session sans droits nouveaux. Comparateur comptes ACCÈS/PREMIUM 3/4 vs 9/13, sans mutation d'abonnement. Baseline CI 48039612537 et 48039612113 SUCCESS. Reste contexte fonction/plan authentifié, grille serveur de provisionnement/délégation, migration de formule, qualification multisite et persistance du choix, sans suppression d'historique ni perte de droits essentiels. Plafonds 2/3 non imposés, quota à arbitrer. Travaux simultanés D4B/D5/D6, B2B, gaz, ZIPPLE et stock non interrompus ni déclarés clôturés. Pas de mutation IAM/production dans ce lot. Nouvelle CI à vérifier.


## 08/12/2026 — D8 : continuité simultanée organisation et stocks métier
Baseline dd47f305 : frontière 48042048515 SUCCESS, qualification 48042048460 en cours lors du relevé. Reprise sans fusion ni suppression : (A) préférence Solo/Équipe/Multisite mémorisée sur appareil Web/Android, strictement clé organisation+membre, valeur énumérée, révocable par changement de mode; aucun secret, rôle, plan ni droit persisté; stockage indisponible = préférence de session. (B) filtre d'activité sur catalogue et alertes stock Web/Android, choix par identifiants réellement retournés, défaut toutes activités pour préserver l'existant; changement de filtre réinitialise la sélection d'article et la pagination, sans effacer la file ou les comptages; stock-health retourne activity_id et as_of serveur, cache ancien non daté signalé. Aucun relevé ne constitue une garantie temps réel; actualisation manuelle, prévision et pont B2B encore à raccorder. Tests unitaires de préférence et isolement ajoutés; nouvelle CI obligatoire. Aucun droit serveur élargi, aucune migration de production, aucun quota ajouté. Points ouverts maintenus: fonction/plan authentifiés, habilitations par formule, consolidation, séparation caisse/stock, 22 dashboards, gaz, réseau B2B et ZIPPLE; poursuivre par contrats réels, preuves E2E, pas de faux vert. Les chantiers avancent par lots compatibles sur la même branche, sans agent asynchrone revendiqué.


## 08/12/2026 — D9 : bulk refonte caisse/stock et contexte métier authentifié
Baseline 429a16d3, frontière 48043070624 SUCCESS; campagne isolée 48043070639 en cours au précontrôle. Rôles Principal ERP UI/IAM & Regression Engineer. (A) service login/refresh étend lease avec function_code lu dans bk_member_functions pour le membre de la session (SELECT déjà autorisé au runtime); clients Web/Kotlin tolèrent absence et codes inconnus, affichent le véritable intitulé et priorisent uniquement les destinations historiques autorisées, jamais de nouvelle permission. Le plan reste vérifié via entitlement existant; attribution et migration par formule pas encore mises en vigueur. (B) déplacement vente rapide et unité de vente de Stock vers Caisse; instance unique du panel partagé entre les deux routes, conserve brouillons, filtres, file hors ligne et sync; opérations de stock, lots, réception, inventaire et transferts restent en Stock. Tests navigateur déplacés sans supprimer la recette de vente, FEFO et conflits; assertions absence vente dans Stock et mouvement dans Caisse; tests de contexte ajoutés. Les fonctions fines B2B ne sont pas encore activées: tables trade_links/orders sous RLS sans grant runtime; aucun contournement ni ouverture générale. Reste consolider multisite et plan, vrais parcours B2B, gaz, pont ZIPPLE, 22 profils et RC. Pas de mutation hébergée, pas de fusion main ni publication volontaire. Candidat à qualifier sur CI; ne pas assimiler changement UI à autorisation serveur.


## 08/12/2026 — D10 : bulk droits constatés et contrat B2B
Baseline 4607b1b4 (CI à qualifier), D8 429a16d3 campagnes 48043070639 et 48043070624 SUCCESS. Web/Android: dans Équipe, le Promoteur compare les formules et peut vérifier la formule active par univers via endpoint entitlement existant et réponse authentifiée, distincte du choix visuel. Aucun changement de plan ni création de compte automatique. Candidat serveur pur distribution-workflow.mjs : garde des transitions normales précommande/acceptation/confirmation/préparation/expédition/réception; quantités décimales exactes, reliquat et transit, approbation humaine si changement de termes, lien actif et partie autorisée. Tests ajoutés au banc client. Ce contrat ne réserve ni ne déplace du stock, ne constitue pas une API, n'authentifie personne; prochaine étape transaction SQL avec verrouillage et reçu idempotent, tables d'événements logistiques, mapping articles/unités, droits explicites et preuves négatives. Litiges/annulations/retours/finance distincts. ZIPPLE et gaz: pas de migration ni régression volontaire. Tous les lots D4–D10 restent qualifiés uniquement au niveau des preuves disponibles; prévisions sur historique, réseau réel, consolidation et grille de droits/plan restent ouverts. Aucun déploiement production volontaire.


## 08/12/2026 — D11 : pilotage multisite réel et estimation de rupture
Baseline fc439c25 : D9 48043787301/48043787386 SUCCESS, D10 48044126614/48044126669 SUCCESS. Lot candidat simultané : Web/Android mode Multisite affiche par univers et période les ventes enregistrées réelles des sites authentifiés via site-summary (Promoteur uniquement, finance active, scope/ressource et device binding existants; activité autorisée, aucun total si une lecture échoue, montant FCFA exact, pas de changement de site actif). Relevés non atomiques entre sites; pas de consolidation comptable complète ni de quota nouveau. Stock-forecast utilise ventes enregistrées en unités de base, 7/30 jours calendaires complets Africa/Douala, première vente antérieure ou égale au début et quantité positive requises; stock vendable et politiques de stock, délai 1–90 jours saisi, besoin indicatif avant arrivages. Pas de prévision si historique insuffisant; pas de saisonnalité, demande perdue ou arrivée confirmée, aucun achat automatique. Raccordé au pilotage métier Web/Android, autorisation bk_assert_business_scope dashboard (aucune nouvelle permission), non cacheable hors ligne. Tests ajoutés API et agrégation. Aucun accès B2B intertenant ajouté, aucun stock déplacé ni compte créé, pont ZIPPLE/gaz, grille plan-fonction et 22 dashboards restent ouverts. Pas de déploiement volontaire. Vérifier la nouvelle CI et compléter tests positifs multisite/forecast avec données historiques et deux sites, puis contracter SQL transactionnel B2B et qualification négative.


### D11 — Qualification positive complémentaire
Jeu de recette PostgreSQL indépendant à deux sites, Promoteur et abonnement ACCÈS, historique synthétique isolé : comparaison 7000/1500 FCFA par site, refus site tiers et univers inactif, prévision 14 unités sur 7 jours complets = 2/jour, stock 4 => 2 jours estimés, besoin avant arrivage 12 unités pour délai 3/cible 10. Pas de mutation de données réelles. Ces assertions sont ajoutées à la CI, leur succès doit être contrôlé. Relevés comptables consolidés avancés restent PREMIUM; vue ventes simple ACCÈS ne modifie pas finance-state. Les nouveaux endpoints ne sont pas encore déployés.


## 08/12/2026 — D12 : correction CI et premier parcours B2B en lecture
Baseline f8a91498, D11 48046858975 échec confirmé PostgreSQL service.test.mjs:212 (400 au lieu de 200 sur stock-forecast), Web/Android/Android-device SUCCESS sur 82decb48. D12 corrige cause probable SQL : $3 transmis mais non typé/non utilisé; réintègre contrôle bk_can_access_activity dans CTE ventes. Cause à confirmer par CI, aucun test retiré. Premier raccordement réel réseau : fonction SQL bk_network_links SECURITY DEFINER au search_path fixe, exécution uniquement bootik_runtime (pas de grant direct tables), contrôle bk_assert_business_scope('partners'), activité/site/organisation/univers/entitlement, liens actifs et compatibles uniquement. Retour minimal nom d'activité partenaire, profil, famille, identifiant du lien et activation. Pas d'inventaire distant ni d'ordres, pas de données privées, pas de répertoire public. Web/Android pilotage activité affichent relations actives. Recette isolée vérifie lien actif, suspension, activité tierce, site tiers et interdiction SELECT direct. Les migrations ne sont pas appliquées en production; vérifier la capacité du propriétaire SQL à traverser RLS FORCE en environnement cible sans affaiblir RLS; qualification positive/négative obligatoire. Restent invitations/adhésion bilatérale, catalogue partagé, commandes et transactions, gaz, pont ZIPPLE, droits par plan, 22 profils, synchronisation et RC. Aucun quota ou droit existant modifié, aucun déploiement volontaire.


## 08/12/2026 — D13 : correctif SQL et finition UI/UX contextualisée
Baseline 4571ab36. CI 48050244757 FAILURE : PostgreSQL candidat syntaxe délimiteur simple $ (job 147421849494); Android HTTP 429 Maven Central kotlinx-coroutines-android 1.9.0 (job 147421848982), web et inventaire Jobly SUCCESS, Android-device non exécuté. Frontière 48050244834 SUCCESS. Correctif SQL délimiteur nommé $bk_network$ vérifié dans le texte avant commit; aucune modification des droits, RLS ni des tests. La cause SQL de D11 reste à confirmer après CI complète. Refonte Web/Android : cartes métier réellement sélectionnables dans le pilotage, avec libellés 22 profils, groupes Détaillants/Distributeurs, indication de contexte actif et suivi stock spécifique. Les cartes reprennent le sélecteur authentifié existant, pas de nouvelle habilitation ni route fictive. Conserver select/radios historiques et tests, aucun effacement de données, pas de changement de site implicite. Mode organisation affiché en résumé modifiable après choix (moins de bruit), raccourcis conservés. Vue multisite : KPI et fiches sites, aucun total si lecture incomplète. Cible esthétique : hiérarchie, espacement, focus visible, contraste, états actifs et réduction mouvement; Android couleurs de thème, cartes Material. Pas de revendication Navigation 3/drawer/Material You complet ni recette visuelle réelle. 12 chantiers maintenus : B01/B04 correctifs, B03 lecture réseau non qualifiée, B05 pilotage, B08/B09/B10/B11 finition progressive; B02 droits par plan, B06 ZIPPLE, B07 gaz et B12 commercial restent ouverts. Pas de publication ni mutation hébergée. Reprendre B03 invitations bilatérales/transactions après correction CI; B02 grille de permissions; B06 et B07 contrats dédiés; preuve visuelle et offline par rôle/site/profil. Aucun quota nouveau.


### D13 — critères de recette UI/UX supplémentaires
Banc Chromium : sélectionner une carte métier autorisée, état sélectionné, même valeur du sélecteur métier, accès au vrai pilotage, aucune action de vente dans Accueil, contexte actif unique, absence de débordement à 320/390/768/1440 px. Test JVM : 22 libellés explicites et correspondance stricte univers/profil, code inconnu rejeté. Les tests existants restent en place. Ces nouveaux contrôles ne remplacent pas la recette visuelle et physique (animation, contraste, gestes, densité, tiroir et Navigation 3). CI du nouveau SHA à vérifier. Les 12 chantiers restent le périmètre de clôture, avec priorités B01/B04 et B03/B02; aucune production.


## 08/12/2026 — D14 : adhésion bilatérale B2B et expérience réseau
Baseline 009e6371 : 48052749942 SUCCESS, 22607cf6 : 48052592781 et 48052592829 SUCCESS. D11/D12/D13 qualifiés en environnement isolé (forecast, multisite, lecture réseau, UI responsive et profils). D14 introduit table invitations FORCE RLS sans accès direct, fonction SECURITY DEFINER au search_path fixe, scope métier partners et Promoteur actif, code aléatoire serveur 72h, famille autorisée par profil/règle non manuelle, demande du partenaire et validation explicite de l'émetteur avant création atomique du lien actif. Idempotence de création, réclamation et validation; verrouillage ligne, limite anti-abus 20 invitations ouvertes par activité, aucune nouvelle limite commerciale, refus/annulation/expiration, pas de réactivation de lien préexistant. Listes minimales et code visible à l'émetteur avant réclamation seulement; pas d'annuaire public, de prix, stock distant ou commande. Web/Android intégré au pilotage de l'activité, cartes d'invitation, états, contrôles, libellés familles, actions en ligne uniquement. Tests PostgreSQL deux organisations, activation bilatérale, refus auto-adhésion et approbation par destinataire, expiration, répétition, pas de relation avant consentement, accès table interdit. Aucune migration hébergée ni publication; nouvelle CI obligatoire. Règles nécessitant qualification manuelle non activées par cette procédure; pas de contournement. Restent catalogue partagé, transactions commandes et stocks, délégation commerciale par plan, gaz, ZIPPLE, consolidation avancée, finition Android RC, hors ligne des nouveaux parcours selon nature et qualification finale. Les 12 chantiers restent actifs; ce lot porte principalement B03 et B08/B09/B11/B12, sans prétendre clôturer les autres.


## 08/12/2026 — D15 : prévisions enrichies et navigation professionnelle
Baseline aca5b026, D14 en qualification. B04 : stock-forecast retourne les quantités ouvertes d'achats non reçues par article, dans le même scope organisation/site/activité; aucune déduction automatique tant que l'échéance/arrivage n'est pas confirmée (schéma achats sans date de livraison). Le besoin prudent et les calculs précédents restent inchangés. Web/Android présentent séparément ce reliquat réel. Test PostgreSQL attendu : 10 commandées, 4 reçues, 6 ouvertes, historique éventuel insuffisant. B09/B10 : ordre des destinations principales Web/Android adapté au code de fonction authentifié, en conservant exactement toutes les routes historiques et le contrôle serveur. Aucun élargissement de permission, aucun changement des formules, aucune suppression. Tests JS/JVM vérifient tous rôles/codes et ordre stock/achats, sans doublon; la vraie Navigation 3/tiroir, les tableaux spécifiques et droits par formule restent ouverts. B03 D14, B04 D15 et B08/B09/B10/B11 avancés sur même branche; autres chantiers maintenus, pas de statut vert sans CI ni publication. Pas d'arrivage garanti par une commande ouverte; intégrer calendrier fournisseur et validation B2B ultérieurement. Reste B02 grille de droits sans régression, B03 catalogue/commande, B05 consolidation avancée, B06 ZIPPLE, B07 gaz, B08 dashboards spécialisés, B10 Android RC, B11 offline et responsive complet, B12 commercial. Documents de continuité synchronisés, prochaine étape qualification des deux SHA puis catalogue autorisé et commandes.


## 08/12/2026 — D16 : catalogue partagé et transaction B2B standard
Baseline 72ddbbe6 : D14 48054070773/48054070752 SUCCESS; D15 48054356265 contracts/Web SUCCESS, Android Maven 429 y compris miroir alternatif, device skipped; frontière 48054356219 SUCCESS. Nouveau lot : exposition par relation active et article standard associé à un solde fournisseur; prix convenu FCFA; référence acheteur même code-barres/unité de base, sans création implicite. Réutilise trade_catalog_exposure/orders/order_lines; tables de solde publication, fulfillment, reçu d'action FORCE RLS et fonction SECURITY DEFINER au search_path fixe, seul runtime EXECUTE. Promoteur/activité/site/entitlement/ressource; aucune table intertenant ouverte. Liste minimale et publication/masquage, commande à prix figé, validation fournisseur et réservation réelle, expéditions/réceptions partielles, journal append-only, coût d'achat pondéré, verrouillage et reçus idempotents. Réception supérieure à expédition ou quantité réservée interdite. Web/Android parcours réel dans pilotage métier, états et commandes, cartes et messages. Tests isolés de deux organisations, prix changé, refus d'accès, doublon, réservation, deux expéditions et réceptions, vérification soldes et ledger, masquage. D16 est limité à un article par commande, produits standards sans lot/série, familles dry_food/hygiene_cleaning/beauty_personal_care/agricultural_inputs; pas de traitement du gaz, boissons consignées, chaîne froide, lots, conversions, commandes multi-lignes, changement conditions, annulation après réservation, litiges/retours, facturation/recouvrement ou finance. Connexion requise; pas de commande fantôme. Les engagements confirmés restent traitables même si relation suspendue pour ne pas bloquer le transit; droit local requis. Pas de migration hébergée ni publication. Nouvelle CI obligatoire; valider l'isolation et la cohérence réservations/ledger/coûts avant tout déploiement. Maintien des 12 chantiers; B03 avancée transactionnelle standard, B08/B09 interface, B06/B07 nécessitent contrats propres, B02/B05/B10/B11/B12 restent ouverts.


## 08/12/2026 — D17 : reprise D16, contre-offre et annulation avant expédition
Baseline e0cdc337 : frontière 48057159058 SUCCESS; CI 48057159075 FAILURE contracts au preflight JS (variable listed redéclarée dans même bloc), Web/Android/Android-device/Jobly SUCCESS. Encapsulation fixture D16 dans bloc dédié, aucun test retiré. Contrôle explicite du côté acheteur/vendeur 403 avant transitions. D17 : fournisseur propose quantité positive réduite ou identique et prix révisé, motif obligatoire, sans réserve avant acceptation acheteur; état waiting_buyer_confirmation, conditions initiales conservées dans line; acceptation explicite des valeurs affichées, revalidation autorisation fournisseur/solde/stock sous verrou, réserve et journal avec acteur fournisseur et reçu d'action acheteur, idempotence. Annulation motivée avant confirmation par l'une des parties; après confirmation et avant tout départ par fournisseur uniquement, libère exactement la réserve et trace release; pas d'annulation après expédition. Décisions de périmètre prudentes, à confirmer commercialement : contre-offre ne peut augmenter la quantité, annulation acheteur après confirmation requiert futur circuit de demande bilatérale; ne pas assimiler demande à annulation. Web et Android intégrés, tests positifs/négatifs de contre-offre, annulation, double action, stock et traçabilité. Nouvel SHA à qualifier; pas de migration production. Restent annulation de reliquat après expédition/retours, litiges, multiarticles, lots et conversions, gaz/boissons, finance/factures/recouvrement, pont ZIPPLE et délégations. D16/D17 code candidat, non certifié jusqu'à recette SQL complète. Continuité UI/UX maintenue, préserver tous parcours et preuves.

## 08/12/2026 — D18A : périmètre de convergence B2B figé
D17 cfdda754 : 48058436182 et 48058436377 SUCCESS. D18A : panier 2–20 références distinctes soumis atomiquement via contrats existants, identifiant panier commun, suivi par ligne; clôture du reliquat non expédié avec libération exacte et conservation du transit; retour après livraison (demande/accord/refus/expédition/réception en quarantaine), plafonné au reçu et stock disponible; montant net reçu moins retours réceptionnés, règlement fournisseur déclaré plafonné au dû, référence unique. RLS FORCE, pas de nouveaux grants directs, idempotence et mouvements. Coût fournisseur inconnu après retour (pas de valeur inventée). Tests rollback panier, deux références, retour et règlement. D18A backend candidat, UI D18B et CI restent à réaliser. Pas de facture fiscale ni journal comptable automatique, pas de remboursement implicite. Pas d'extension du périmètre; critères de sortie : CI intégrale, preuve stocks et finance, isolation, parcours Web/Android, qualification réelle. Restent facture/recouvrement comptables, lots et conditionnements, gaz/boissons/ZIPPLE, droits et release. Pas de production.


### D18B — raccordement des écrans existants
Web et Android exposent panier (2–20 références, retrait avant soumission, identifiant commun), clôture reliquat, retour demandé/approuvé/refusé/expédié/reçu en quarantaine, montant net et déclaration des règlements espèces/virement/Mobile Money. Pas de nouvelle rubrique ni nouvelle fonctionnalité hors périmètre; gestes et états existants préservés. Règlements déclaratifs, non rapprochés par opérateur; pas d'écriture fiscale ou comptable automatique. Qualification D18A/D18B obligatoire. Aucun déploiement ni modification en production.

## 08/12/2026 — Clarification fondateur : ERP autonome et reprise de données 360°
Exigence confirmée par la question du fondateur : chaque univers (Détaillants et Distributeurs) gère ses clients, prospects, fournisseurs, produits, stocks, commandes, ventes et autres données métier propres, y compris des tiers sans compte BOOTIK. Aucune obligation de rejoindre un réseau ni d'abonner les tiers, aucune création automatique de comptes externes, aucun partage implicite des données. Le réseau B2B reste facultatif, à consentement mutuel et compatible avec les droits. ACCÈS et PREMIUM conservent ces fonctions essentielles ; aucune tarification nouvelle ni extension du périmètre. Audit de la révision 625c5b8d : service.mjs master-create item/customer/supplier, partners, CRM profiles/purchases et achats locaux sont indépendants de trade_links ; StockImportPanel/BootikStockImportPanel et stock-import.mjs fournissent 22 modèles CSV, aperçu et confirmation atomique de 1–30 créations (10 000 caractères), pas de XLSX natif ni mise à jour en masse des références existantes ; aucun import générique clients/fournisseurs/commandes ne doit être déclaré livré sur cette preuve.
Proposition de spécification à valider : centre de reprise de données 360° commun aux deux univers, classeur Excel XLSX versionné adapté au profil, site et droits (guide/dictionnaire, sites/emplacements autorisés, clients, fournisseurs, articles/unités, stocks et lots, commandes et lignes, créances/dettes d'ouverture, historiques selon contrats qualifiés), et CSV par entité. Références externes stables, listes déroulantes, dates ISO, XAF, champs requis/optionnels, exemple séparé sans données importables, prévalidation, résolution des références, aperçu création/mise à jour/conflit/erreur, confirmation explicite, transaction par lot cohérent, reçu idempotent et rapport d'erreur. Jamais d'écrasement silencieux du stock, ni de comptabilisation de ventes/commandes/encaissements historiques comme opérations nouvelles : mouvements d'ouverture ou correction auditée, reprise historique distincte, aucun paiement automatique. Contrôle scope serveur, identités locales, consentements inconnus par défaut, pas de partage interentreprises. UI simple : télécharger modèle, remplir, déposer, vérifier, confirmer, consulter rapport. Import segmenté et reprise sur erreurs avec limites justifiées ; pas de plafond arbitraire à 30 lignes comme objectif commercial. Inscrire dans B02/B04/B08/B11/B12 existants, sans treizième chantier. Statut : proposition d'architecture documentée, implémentation et recettes multi-entités non réalisées dans cette passe. Ne pas confondre import de données ERP avec adhésion réseau ni commande B2B.


## 08/12/2026 — D19A : reprise contrôlée et prévalidation Import 360°
HEAD de reprise 7aee359e (documentaire), baseline de code 625c5b8d : campagnes 48062682984 et 48062682966 SUCCESS (D18A/D18B qualifiés en CI isolée, pas en production). Rôle Principal ERP Transformation & Release Assurance Architect. Maintien des 12 chantiers et du canal Android RC. D19A : contrat pur CSV clients/fournisseurs, modèles de colonnes explicites, réutilisation du parseur CSV stock et de normalizeMaster métier sans modifier les appels historiques (plafond stock inchangé). Prévalidation sans accès base ni réseau, référence externe ASCII stable normalisée majuscule, rejet de toutes les occurrences en double dans un segment, contrôle des colonnes, téléphone texte, email, délai fournisseur explicite 0–365 jours, 1–1000 enregistrements / 250000 caractères par segment de parsing (pas une limite commerciale ni une capacité API). Numéro d'enregistrement logique, statut valid/reject ne signifie ni création ni mise à jour. Trois recettes ajoutées au banc client déjà exécuté en CI. Cette brique n'est pas encore raccordée à l'API/UI ni au stockage des références externes; aucune importation réelle, aucune modification de données, aucun compte tiers, aucun droit ou plan modifié. Prochaine étape existante B02/B04/B08/B11/B12 : persistance scope org/univers/activité, résolution des références, prévisualisation de conflits, reçu idempotent et confirmation atomique, XLSX versionné, segmentation/transport borné (serveur actuel 16 KiB), reprise contrôlée et tests SQL/UI Web/Android. Les historiques/encours et mouvements d'ouverture restent à traiter séparément, sans nouvelle vente ni paiement. D19A candidat, CI nouvelle à vérifier. B01/B03/B05/B06/B07/B09/B10 demeurent au périmètre de clôture ; aucune migration hébergée, fusion main ni publication volontaire. Ne pas déclarer Import 360 livré.
