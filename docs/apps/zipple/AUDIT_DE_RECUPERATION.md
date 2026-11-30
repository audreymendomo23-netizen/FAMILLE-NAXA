# Audit de récupération — ZIPPLE
Date : 30/11/2026. Statut : audit partiel probant, bulk unique ouvert, aucune clôture présumée.
## 1. Périmètre et registre de lecture
Écriture ZIPPLE uniquement dans work/zipple-completion-20261126. Sources en lecture seule, références immuables:
| Source | Révision constatée | Contrôle effectué |
|---|---|---|
| ZIPPLE | e27e9e5a9b56fe507f1daa900e750daf8a1dc8fe | arbre 9074 entrées non tronqué; 221 blobs .md/.pdf/.docx/.txt/.rst, incluant fichiers générés; CDC V2.0, continuité, registre, audit conformité et matrice N0 récupérés; sections et derniers états analysés |
| LOYABLE | 0b51ec602037fc4943ae340b533c4420477a1428 | arbre 9164 entrées non tronqué; 225 documents/extensions; continuité récupérée, dernières sections analysées; code gate et manifeste lus |
| NAXA SERVICES | ab29e110e49ee7939ae0928244a80fe167a285f5 | inventaire ciblé, PerformanceEngine récupéré, lecture des sections projection et finance |
| NAXA SERVICES pont LOYABLE | 13bdd4e686998d0b6f4c659a52e42c3a97d2ab6b | tête vérifiée, pas d'audit intégral |
| BOOTIK | bd14ed67fd18d5593b5a30903af548ad26f0dc1b | inventaire ciblé, stock-import.mjs lu |
| NAXA SECURITY | 59badbe48f9d125db3d8e130cc881546b5f25bd5 | inventaire ciblé |
| GRILLAD | 71dd4a1d41a6578810a99ef6965b260df7125fdb | inventaire ciblé |
| WideMeet central | dc46e6cbda1fdee4c3893d1168f41a5f4162dbb5 | inventaire ciblé, autres branches à comparer |
| COTIZ | dfa6404faf1b732b1a8567c7ccd5e1b5aa5301d3 | inventaire ciblé |
| FAMILLE main | arbre 0796ae6f633cbe373bb2b72709a7b9ea1438ef44 | 9184 entrées; 241 documents filtrés; inventaire |
| NAXA main | arbre c340b905fbb29ba412ad95b132cf91371f79605f | 3003 entrées; 191 documents filtrés; inventaire |
| JOBLY | ZIPPLE base ci-dessus | jobly/README.md lu intégralement (6 lignes); jobly/Jobly-source-minimal (1).zip repéré, contenu non accessible par connecteur texte |
Branches listées (première page 45 visibles FAMILLE, 80 NAXA; pagination à vérifier), les anciennes branches, autres versions, PDF et ZIP binaires restent à lire et dédupliquer par SHA. Le clone local a échoué (résolution DNS github.com). Le connecteur a fourni des contenus complets pour plusieurs Markdown mais l'analyse n'a pas parcouru toutes leurs sections ligne à ligne; sorties volumineuses tronquées lors de la restitution. Inventaire n'est pas lecture; ne jamais déclarer audit intégral à ce stade. Les documents non encore lus restent à traiter. Pas de preuve de vert déduite du nom de fichier.
### Références ZIPPLE récupérées
- docs/cahiers-des-charges/ZIPPLE_V2_0.md, blob 6d4437940555dc9a3bcf747955db649bdc3a08a5, 2114 lignes.
- docs/apps/zipple/CONTINUITE_ZIPPLE.md, blob 1d0b9703e0b493a71550e50b8298db1cdebf5ed6, 905 lignes.
- docs/apps/zipple/REGISTRE_RECETTES_B2_B6.md, blob cf5e294e37b54e632795904f8e58337154e3a5fa, 430 lignes; tous les IDs résiduels extraits.
- docs/apps/zipple/AUDIT_CONFORMITE_BULKS.md, blob 9caf3542ba850320e184c080699223c2748b5e8b; MATRICE_N0_ZIPPLE.md, blob e2c88d375aed4394bacf59c727e2a563fad39f7b.
- docs/apps/zipple/n2-n5/acceptance-wave.py et qa-plan.py lus; une vague réussie n'est pas une recette individuelle complète.
### LOYABLE
docs/loyable/LOYABLE_CONTINUITE.md, blob 4dbb4b42395affa10b7e4e7f440339be857c2b21; dernière révision documentée c899766b7360fcd4d1aed457e085261c7b82080e. Contrôle direct API Actions : 16/16 workflows SUCCESS, dont gate B7 46484205323, natif 46484205378, interconnexions/arabe 46484205374, pont NS 46484205704, SQL B5–B6 46484205646, Auth 46484205305, device 46484205281, N3 sync 46484205317, notification 46484205736. Réserves CAP35/CAP36, exhaustivité, preuves externes et B8 non effacées. Réutilisation de la qualification locale, pas certification universelle.
## 2. État ZIPPLE
Run 46193375755, SHA ffa0dc67fd1e5e510f9bbe2f34e61637b06dbf10 : SUCCESS vérifié API; continuité déclare 13/13 jobs. Registre historique : B2 27/37, B3 31/46, B4 8/36, B5 3/29, B6 6/31; 75 V, 71 P, 10 A, 23 D = 179; 104 non clos. Jauge documentaire 41,9 %, pas mesure du code. Pas de B7 ZIPPLE formel prouvé dans le plan à six bulks. Le point ouvert est fermeture simultanée des résidus B2–B6. Nouvelle exécution unique nommée Récupération, sans renumérotation des recettes ni suppression des acquis.
## 3. Comparatif de récupération (candidats, non attestés verts dans leur intégralité)
| CDC ZIPPLE / IDs | Donneur et chemin identifié | Preuve disponible et adaptation obligatoire |
|---|---|---|
| §2,13,17; B2-002/034, B6-017/018 | LOYABLE LoyableAuth.kt, qualification/n1-auth; NS auth/AuthApi.kt, SessionVault.kt | Auth LOYABLE 46484205305, native 46484205378 verts. Portage de contrôles de session, rôle et révocation; namespaces zp, scope site/poste et QR anonyme, pas comptes locataires. |
| §3–6; B2-008/019/022/023/027/032/036/037 | ZIPPLE propre, NS caisse, GRILLAD ZIPPLE_CONNECT_CONTRACT.md | Spécifique restauration : ne pas remplacer les commandes et tickets; préserver stock et horloge serveur, traiter concurrence, feedback et QR. Contrat GRILLAD à lire et vérifier. |
| §9–12; B3-003/008/010/016/019/022/027/031/033/039/040/043/044/045/046 | BOOTIK apps/server/bootik/stock-import.mjs; NS web erp/inventory.ts, PerformanceEngine.kt; NAXA audits caisse/compta; LOYABLE N4 et N3 | N4 46484205555 et N3 46484205317 verts; BOOTIK/NS preuve par cas à rechercher. Parser strict et quantités, lots FEFO, conversions et écritures équilibrées propres ZIPPLE; jamais importer des lignes métiers d'autrui; pas de validation fiscale fictive. |
| §3.6,17.6/8; B4-004/006/007/008/011–015 | NS ReferralScreen.kt; LOYABLE ReferralEntry.kt et N2 commercial; NAXA rapprochement | N2 LOYABLE 46484205722 vert local; pas de copie de montants. Client anonyme distinct de parrainage professionnel, Accès 5000/50000, Premium 18000/180000 FCFA, annuel 10 mois payés/12 servis; barème client et quotas à valider. |
| §7; B4-017–024 | NAXA src/lib/delivery-pricing.ts et geolocation.ts (références déjà présentes dans continuité ZIPPLE); ZIPPLE DeliveryPublic.tsx | Livraison pilote déjà existante, aucune commande/paiement réel garanti. Adapter contact minimal, géofence, prix figé, mission et preuve de remise, rapprochement autoritatif; Restaurant uniquement. |
| §14,24; B4-025–029 | NAXA SECURITY gateway-contract.mjs, presence-qr; LOYABLE pont NS; GRILLAD ZIPPLE_CONNECT_CONTRACT.md; NAXA HOTEL à inventorier | Pont LOYABLE 46484205704 vert; preuve indépendante sécurité/GRILLAD/hôtel et accord réciproque restent requis. Aucun flux QR public, aucune écriture donneur; pas de réutilisation directe de données. |
| §16,17.4/5; B4-031–036 | LOYABLE SupportAccounts.kt, support-accounts.tsx, LoyableSupportMedia.kt, N6; NS NotificationInboxContent.kt; WideMeet support-media-policy.mjs | LOYABLE N6 46484205736 et interconnexions 46484205374 verts; portage de routing, permissions, ticket, FAQ, pièces et notifications; central/FCM/WhatsApp réel à prouver. |
| §13,18; B5-001/003/005–009/011–014 | NS PerformanceEngine.kt, ManagementModules et tests; JOBLY archive non lue | Code NS partiellement analysé: ventes confirmées, distinction stocks/charges/règlements fournisseurs, comparaison périodes; adapter aux snapshots ZIPPLE sans fabriquer données. JOBLY inspiration uniquement tant que code non audité. |
| §15; B5-015–029 | NS PerformanceEngine.kt; LOYABLE CAP36/assistant (B5–B6 46484205646 vert technique); WideMeet B3 IA | ZIPPLE intelligence.mjs existe; garder calcul local, compléter prévisions, analyse, OCR, voix, assistant contextualisé et contrôle humain; Gemini réel et coûts non prouvés. Ne jamais autoriser une écriture IA sensible. |
| §17,19,20; B6-007–031 | LOYABLE gate/evidence, config-contract, backup et interconnexions; NS offline; BOOTIK ScopedOffline.kt; GRILLAD backup.mjs; WideMeet restore-guard | Gate 46484205323, auth, interconnexions et sync verts localement; adaptation ZIPPLE, pas de déclaration de restauration/Drive/FCM/physique réelle sur preuve de fixture. Langues FR/EN, Fulfulde selon décision famille; aucune extension de périmètre sans arbitrage. |
COTIZ, KIOSKO, CAMPUS237, NAXA HOTEL, NAXA CONTROL, portail et branches historiques : preuves et dossiers à lire; aucun vert source attribué sans run exact. KIOSKO/COTIZ utiles pour rapprochement SMS et idempotence, Campus pour QR, Hôtel pour folio, sous réserve de code et preuves.
## 4. Bulk unique — exécution intégrée
Périmètre = registre CSV 179 IDs, priorisation des 104 résiduels; toutes les tâches simultanées au sein d'un même bulk et d'une seule branche, pas de sous-bulks. Chaque ID reçoit source CDC, SHA donneur, blob et test source, différence de modèle, patch ZIPPLE, tests négatifs/positifs Web/Android/API/SQL, résultat réel et réserves. Ne recopier que fonctions testées et dépendances nécessaires; réutiliser code ZIPPLE déjà présent; pas de cherry-pick aveugle ni branche soeur modifiée.
Ordre de dépendance interne (pas des bulks): isolation et contrats d'abord; ensuite portage de toutes les lignes de §3 en parallèle lorsque indépendant, puis raccordement aux vrais écrans et contrôles serveur; tests unitaires, métier, intégration et toutes interactions sur SHA commun. Conservation des 75 preuves et rejeu des 179 IDs, 180 actions API séparées; chaque scénario doit être individuel ou explicitement lié à une preuve réelle. Les 23 D peuvent nécessiter configuration, matériel, validation commerciale/juridique ou services externes; pas de contournement ni faux vert. Aucun déploiement public, frais, migration distante, accès secret ni modification des donneurs. Régression par comparaison des chemins et tests familiaux sans écrire les branches autres.
Faisabilité: portage local en une passe de construction possible sur un environnement disposant d'un checkout complet et d'exécution; fermeture à 100% en une seule passe non garantie en raison des dépendances externes, des réserves d'exhaustivité et du besoin de résultats CI. Ne pas confondre gate vert avec fermeture. État initial de lancement: audit et construction de garde de preuve; intégration métier exhaustive non effectuée, audit intégral non effectué.

## 5. Première adaptation effective dans le bulk unique
- B5-011/015 et 18 : adaptation du principe de périodes comparables de NAXA SERVICES PerformanceEngine.kt (blob f125b2f310987b037e1ba489a858a781d1e1a2f2) dans intelligence.mjs, IntelligenceWorkspace.tsx et ZippleIntelligenceWorkspace.kt. Comparaison 7 jours clos vs 7 jours précédents; absence ou doublon de jour => indisponible, baseline zéro => pourcentage indisponible, aucune mutation. Le SQL ZIPPLE pilotage.sql (blob b0dbb91230210989506a3b8b891c614d6790d667) omet les jours non observés; pas de zéro inventé. Tests Node ajoutés; parité Compose construite, recette réelle en attente. NAXA SERVICES source non encore qualifiée par un run exact dans cet audit; adaptation candidate, pas vert.
- Portage du principe LOYABLE B7 evidence.mjs (blob 27bf1b363a9391629d500a1b48016bdb9025afd4; gate vert 46484205323) dans recovery-evidence.py, raccordé au workflow ZIPPLE local : collecte quatre artefacts, vérification SHA et ID, refus doublon / mauvais périmètre / PASS sans exit code 0, décompte des 179 issues. Statut report-only, bulk_closed=false même avec succès du job. Aucun scénario reclassé sans preuve. CI déclenchée par push de cette adaptation ; aucun résultat encore acquis.
- Les autres lignes du comparatif et les lectures intégrales restent ouvertes. Aucun autre produit, fichier commun, environnement hébergé ou publication modifié.

## 6. Actualisation des preuves donneurs et du lancement
Lectures complémentaires récupérées : NAXA SERVICES continuité 2f9db4349c7aa079859bf52e31e2ab08fdc0390e (2090 lignes, fin analysée); BOOTIK a01a08c6012fca50ce4d2d9381f72a669948230e (564); NAXA SECURITY 038474825b1f00c7b5a885cc0283f2f8f99a19c3 (730); GRILLAD 07a8f00ad43258969bec19819e379fc544e8231e (886); WideMeet 315155ea78027b304c57335f3215551071722c3f (495); COTIZ d2d70da1b725d73eae96fabb46d9b1d669dbb212 (852). Derniers chapitres analysés, pas lecture intégrale déclarée. NAXA main : src/lib/geolocation.ts blob 8015c53c349c5c4815b8227a4b9b4f58abd56c0f (55 lignes), src/lib/delivery-pricing.ts a235f75446d9e0defdb2556305fb756500aaccb9 (127), audit livreur 7caa86992720695629b1082d6be3a0873263f4eb, registre clôture 226426dfaa0e94743ae74a3d85d3276ffae80e8f. SQL Replay livraison PASS sur 20261115140000, 20261115160000 et 20261115161000 selon audit; terrain reste partiel, tarif NAXA ne doit pas écraser le tarif ZIPPLE. Rapprochement SMS NAXA documenté jaune (téléphone/SIM/protection/anti-spoofing et preuve complète manquants). JOBLY archive blob 002e1ce0fe6639af0df14ed9da0d8597efe3e850, 1787758 octets : deux lectures directes échouent UTF-8/UnicodeDecodeError; pas d'analyse interne.
| Donneur | Run API contrôlé directement | Résultat et limite |
|---|---|---|
| BOOTIK | 46193377285, 1a455291 | SUCCESS, qualification N0 isolée cinq jobs selon continuité; 22 profils et support central non exhaustifs |
| NAXA SECURITY | 46195331537, d240bc09 | SUCCESS PostgreSQL/Chromium QR |
| NAXA SECURITY | 46195417708, 6695cd10 | FAILURE laboratoire virtuel; ne pas importer comme vert physique |
| GRILLAD | 46194133701, 46194133627, 08d282f9 | SUCCESS Android connecté et construction locale |
| GRILLAD | 46196534047, a8e562c8 | SUCCESS Auth E2E corrigé, pas preuve commerciale |
| COTIZ | 46429253936, 153bfad0 | SUCCESS B1 global local; 14 lots stricts non tous clos |
| NAXA SERVICES | 46226979613, 969bc555 | FAILURE gate 43 critères; pas de certification générale de PerformanceEngine |
| WideMeet | 46118896268, 4e822790 | FAILURE administration centrale; contrat candidat, pas vert |
| ZIPPLE | 46490158612, 672297be076afbf596ba212eb79c0117034eeca0 | IN_PROGRESS au dernier contrôle, job qa-plan 142100285921 SUCCESS (calculs et index); 12 autres jobs démarrés, job de collecte dépendant non terminal |
Les six autres workflows ZIPPLE du SHA : 46490158550, 46490159109, 46490158886, 46490158607, 46490158564, 46490158831, non terminaux au premier contrôle. Pas de reclassement du registre sur un test unitaire. Preuve du journal qa-plan :
```text
2026-11-30T18:58:53.2062794Z # Subtest: ZIPPLE comparable weeks: missing days, duplicates, scope dates and zero baseline
2026-11-30T18:58:53.2063187Z ok 12 - ZIPPLE comparable weeks: missing days, duplicates, scope dates and zero baseline
2026-11-30T18:58:53.2499156Z QA_CASES 179
```

## 7. File de récupération individuelle — un seul bulk
104 IDs résiduels recopiés du registre gelé; chaque ligne reste ouverte. Les donneurs ci-dessous sont des candidats à inspecter, non des attestations de vert. P = partiel, A = à compléter, D = dépendance. Preuve de fermeture par ID : scénario indépendant, résultat positif et négatif, UI/API/SQL selon exigence; pour D obtenir preuve externe réelle. Pas de requalification par agrégat.
| ID | CDC | Exigence | État | Candidat / source à adapter |
|---|---|---|---|---|
| B2-002 | 2.1,13.1 | Administrer hiérarchie entité juridique, organisation, établissement, espace, zone, poste ; délégations fines par fonction | P | LOYABLE/NS Auth et délégations |
| B2-008 | 3.3,23.3 | Libérer réservation stock sur expiration, annulation, no-show ; tous types de stocks et canaux | P | ZIPPLE existant + NS opérations; GRILLAD contrat si QR |
| B2-019 | 4.2 | Vérifier chaque transition reçue, acceptée, préparée, prête, remise, servie, clôturée et refus transitions illégales | P | ZIPPLE existant + NS opérations; GRILLAD contrat si QR |
| B2-022 | 4.3,4.4 | Prolongations répétées motivées, historique initial/nouveau, horloges divergentes, zéro et retard persistant | P | ZIPPLE existant + NS opérations; GRILLAD contrat si QR |
| B2-023 | 4.5,4.6 | Confirmer servi avant/après délai, séparer événement personnel/client, excuse, feedback facultatif | P | ZIPPLE existant + NS opérations; GRILLAD contrat si QR |
| B2-027 | 5.1,5.4 | Catalogue Bar par verre/bouteille/pack/casier, prix, ventes et indicateurs par période | P | ZIPPLE existant + NS opérations; GRILLAD contrat si QR |
| B2-032 | 2.1 | Expiration réservation, arrivée tardive, refus capacité, concurrence simultanée et reprise après incident | P | ZIPPLE existant + NS opérations; GRILLAD contrat si QR |
| B2-034 | 13.1 | Matrice complète des fonctions cumulées, accès caisse/stock/achats/comptabilité/livreur/support | P | LOYABLE/NS Auth et délégations |
| B2-036 | 13.3 | Note caisse/accueil, motifs précis et modération, absence de classement sur échantillon faible | P | NS PerformanceEngine et ZIPPLE feedback |
| B2-037 | 18.2,18.3,18.4 | Vue gérant, cuisine, Bar et caisse : données de service, priorités, délais, disponibilité et clôture | P | ZIPPLE existant + NS opérations; GRILLAD contrat si QR |
| B3-003 | 9.2,5.2 | Conversion verre/bouteille/casier/pack, ouverture et reliquat ; arrondis et unités incompatibles | P | BOOTIK stock/NS inventaires + ZIPPLE |
| B3-008 | 9.9 | Retour lot enrichi par excédent, multi-lignes, cas de litige fournisseur | P | BOOTIK stock/NS inventaires + ZIPPLE |
| B3-010 | 9.9,17.4 | Commande fournisseur par WhatsApp, bon PDF, suivi réception et statut | P | BOOTIK stock/NS inventaires + ZIPPLE |
| B3-016 | 9.4 | FEFO, FIFO si applicable, traçabilité lots au niveau de toutes recettes et retours | P | BOOTIK stock/NS inventaires + ZIPPLE |
| B3-019 | 9.8 | Inventaire négatif, pertes motifs, ajustements multi-lots, prévention double comptage | P | BOOTIK stock/NS inventaires + ZIPPLE |
| B3-022 | 2.4 | Transferts multi-lignes, rejets, annulation, livraison partielle, reprise simultanée | P | BOOTIK stock/NS inventaires + ZIPPLE |
| B3-027 | 17.5,19.4 | Stockage industriel, analyse antivirus réelle, rétention/purge et sauvegardes | D | LOYABLE N3/BOOTIK offline + ZIPPLE |
| B3-031 | 11.3 | Annulations, offerts, remboursements partiels sur tous moyens, cas cumulés et contrôles concurrentiels | P | NAXA caisse/compta + LOYABLE N4 + NS |
| B3-033 | 11.4,17.4 | Relances créances automatiques, canaux, historique envoi et désabonnement | P | NAXA caisse/compta + LOYABLE N4 + NS |
| B3-039 | 11.5,12.2,24.2 | Validation comptable et fiscale Cameroun/SYSCOHADA, plan/mappings, pièces et factures réglementaires | D | NAXA caisse/compta + LOYABLE N4 + NS |
| B3-040 | 12.4,18.5 | Consolidation multi-sites, comparatifs, filtres, export et exactitude source | P | NAXA caisse/compta + LOYABLE N4 + NS |
| B3-043 | 17.3 | Résolution complète des conflits, reprise après extinction, autres mutations ERP admissibles ; paiement autoritatif en ligne | P | LOYABLE N3/BOOTIK offline + ZIPPLE |
| B3-044 | 9–12 | Scan code article HID, ambiguïté et accès ; scanner caméra et périphériques | P | LOYABLE N3/BOOTIK offline + ZIPPLE |
| B3-045 | 9–12 | Parité native des opérations ERP sur achats/production/journal/pièces/offline et autres écrans | P | LOYABLE N3/BOOTIK offline + ZIPPLE |
| B3-046 | 12.2 | Documents PDF devis/bon/réception/inventaire/états et exports par rôle | P | NAXA caisse/compta + LOYABLE N4 + NS |
| B4-004 | 3.6 | Un seul parrain par filleul et organisation, auto-parrainage/doublon ; revue anti-fraude | P | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-006 | 3.6,23.11 | Première commande payée qualifiante, impayé/annulé/remboursement total non qualifiant ; historique complet | P | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-007 | 3.6,25 | Barème/nature récompense client et activation commerciale après arbitrage ; aucun mois logiciel | D | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-008 | 3.6,18.1 | Indicateurs parrainage/qualification/conversion/coût avantages et filtres par site | P | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-011 | 17.6,24.2 | Quotas de sites/appareils et entitlements détaillés : validation puis contrôles positifs/négatifs | D | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-012 | 17.6,21 | Souscription et renouvellement réellement payés via NAXA, callback signé, montant/devise, refus rejoués | D | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-013 | 17.6 | Annuel douze mois, non-repricing périodes payées, suspension et restauration droits | P | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-014 | 17.8 | Parrainage professionnel code unique, rattachement, 4/5/10 filleuls, mois/extension cadence et idempotence | P | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-015 | 17.8 | Premier paiement réel, rejet essai/pending/renouvellement, entitlement appliqué avant crédit | D | LOYABLE N2/NS parrainage/NAXA rapprochement |
| B4-017 | 7.1,7.3 | Configurer zones et frais, état actif et permissions | P | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-018 | 7.2,7.4 | Générer QR livraison de zone, menu public, panier, commande sans compte et contact minimal | A | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-019 | 7.3 | Autorisation GPS et saisie manuelle si refus, validation serveur zone et refus hors zone | A | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-020 | 7.3,7.5 | Tarif/frais livraison visibles et comptabilisés, horodatage, annulation et historique | A | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-021 | 7.7 | Paiement NAXA livraison, confirmation authentique, idempotence commande/paiement et remboursement | D | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-022 | 7.5,7.6 | Assigner livreur, accepter mission, préparation, prise en charge, en route, remise et clôture | A | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-023 | 7.6 | Droits livreur limités à missions assignées, réaffectation/révocation et preuve de remise | A | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-024 | 7.3,7.5 | Routage/ETA réel, incidents livraison et politique rétention contact/GPS | D | NAXA livraison/geolocation + ZIPPLE pilote |
| B4-025 | 14.1–14.3 | Demande raccordement NAXA SECURITY, établissements, équipements et validation | P | NAXA SECURITY contrat et QR |
| B4-026 | 14.2,23.9 | Flux vidéo réel autorisé sur appareil compatible, sélection caméra et disponibilité | D | NAXA SECURITY contrat et QR |
| B4-027 | 14.4,23.9 | Refus rôle/organisation, expiration/révocation jeton, absence flux QR public, journal consultation | D | NAXA SECURITY contrat et QR |
| B4-028 | 24.2,FAM-023 | NAXA HOTEL : liaison hôtel/site/folio, consentement et validation avant imputation, absence doublon | D | NAXA HOTEL folio (source non qualifiée) |
| B4-029 | 24.2 | GRILLAD Connect : droits Premium et accord bilatéral, QR deux espaces, commandes/paiements séparés | D | GRILLAD ZIPPLE_CONNECT_CONTRACT |
| B4-031 | 16.1 | Ticket professionnel catégorie, priorité, pièces, historique, statut et satisfaction | P | LOYABLE N6/support + NS/WideMeet |
| B4-032 | 16.1,16.2 | FAQ, guides, livechat automatisé, transfert humain avec contexte et clôture | A | LOYABLE N6/support + NS/WideMeet |
| B4-033 | 16.2,17.4 | WhatsApp Business officiel, consentement et livraison du message | D | LOYABLE N6/support + NS/WideMeet |
| B4-034 | 17.4 | Notifications internes, préférences, rappel et lecture | P | LOYABLE N6/support + NS/WideMeet |
| B4-035 | 17.4 | Push FCM réel, tokens révoqués, notification arrière-plan, absence fuite intersite | D | LOYABLE N6/support + NS/WideMeet |
| B4-036 | 17.4,17.5 | Partage reçu/bon/relance via canaux autorisés avec garde de confidentialité | P | LOYABLE N6/support + NS/WideMeet |
| B5-001 | 13.2 | Dossier employé, onboarding, affectation site/poste, historique et compétences | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-003 | 13.2 | Planning shifts, chevauchements, jours fériés/retards, approbations et affectations multi-sites | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-005 | 13.2 | Absences, retards, corrections justificatifs, confidentialité et historique | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-006 | 13.2 | Objectifs individuels/équipe, suivi jour/semaine/mois et comparaison cible | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-007 | 13.2 | Primes, commissions, avances, paie et rapprochement comptable avec validations | A | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-008 | 13.6 | Formation, compétences attendues/actuelles, progression JOBLY et validation manager | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-009 | 13.4 | Incident/feedback interne distinct de l'avis public, action corrective, responsable, échéance et clôture | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-011 | 13.5 | Satisfaction, délai, exactitude, retards et tendances ; filtres service/jour/semaine/mois/site | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-012 | 13.5 | Modération données personnelles, rattachement individuel fiable, aucune sanction automatique | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-013 | 2.3,18.1,18.5 | Compte mère, CA/marge/trésorerie/dettes/stock/retards et comparatifs sans mutation source | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-014 | 18.2–18.4 | Vue gérant, cuisine/Bar, caisse et performance ; période/scope/source | P | NS RH/PerformanceEngine, JOBLY non accessible pour formation |
| B5-015 | 15.1 | Demand Intelligence : prévisions ventes, affluence, saison, besoin par site et mesure d'erreur | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-016 | 15.1 | Stock Intelligence : rupture, réapprovisionnement, dormant, péremption et justification | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-017 | 15.1 | Recipe Intelligence : coût portion, rendement, impact variation fournisseur | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-018 | 15.1 | Pricing Intelligence : prix sous coût, marge, simulation, validation humaine | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-019 | 15.1 | Waste Intelligence : invendus, pertes récurrentes et quantité à produire | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-020 | 15.1 | Fraude/anomalies : annulation, remboursement, offert, écart caisse, surconsommation, doublon | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-021 | 15.1 | Workforce Intelligence : demande personnel, périodes de pointe, suggestion planning et délai | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-022 | 15.1 | Feedback Intelligence : motifs, synthèse, causes récurrentes, recommandation | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-023 | 15.1 | OCR facture/bon, préremplissage stock/dépense, rapprochement achat/réception et correction humaine | A | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-024 | 15.1 | Business Companion écrit FR/EN, questions multi-sites, période/sources et données manquantes | A | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-025 | 15.1 | Business Companion vocal FR/EN, transcription, accessibilité, confidentialité | A | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-026 | 15.2 | Briefing matin : veille, stocks, achats, réservations, échéances et retours | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-027 | 15.2 | Briefing soir : CA, trésorerie, écarts, coûts, pertes et actions du lendemain, consolidé | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-028 | 15.3 | IA explicable, données/hypothèses, distinction exact/estimé, absence données → indisponible | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B5-029 | 15.3 | Aucune décision sensible automatique ni fuite PII/paiement, fonctionnement métier sans IA | P | NS PerformanceEngine + ZIPPLE Intelligence/LOYABLE CAP36/WideMeet |
| B6-007 | 1.2,20 | Inventaire exhaustif routes, pages, champs, boutons, états vides/chargement/erreur, liens et retour | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-008 | 1.2,20 | Parité Android/Web/PWA pour toutes actions professionnelles B2–B5, y compris dialogues et exports | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-009 | 20 | Responsive mobile bas de gamme, tablette et desktop ; navigation clavier et gros boutons | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-010 | 20 | Charte #0E224D/#F56202, logo, mode clair/sombre, contraste 4,5:1 et plein soleil | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-011 | 20 | FR/EN : chaque texte, validation, erreur, reçu, dates et notifications | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-012 | 20 | Fulfulde/Fufuldé si exigence famille confirmée pour ZIPPLE : traductions validées, police et reçus | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-013 | 1.2,17.3 | PWA installable, mise à jour service worker, cache privé, logout et reprise hors réseau | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-014 | 1.2,20 | Chromium/Firefox/WebKit sur matrice complète invité/pro et mobile ; navigateurs faibles débits | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-015 | 3.1,20 | Imprimer QR physique, lecture caméra depuis téléphone bas de gamme, faible luminosité et rotation | D | NAXA SECURITY QR/GRILLAD + matériel |
| B6-016 | 3.6,20 | Scanner fidélité/code article caméra, permissions refusées, partage et enregistrement SAF réels | D | NAXA SECURITY QR/GRILLAD + matériel |
| B6-017 | 17.1,17.7 | Session, PIN, biométrie, Keystore, révocation, recovery admin/MFA, isolation token et réinstallation | P | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-018 | 19.2 | Matrice RLS/RPC complète : anon, authenticated, service-role, cross-org/site, accès QR et rôle révoqué | P | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-019 | 19.3 | Audit avant/après, acteur, validateur, motif, horodatage et impossibilité suppression sur chaque mutation | P | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-020 | 19.4 | Politique confidentialité/CGU, minimisation, rétention, purge et demandes des personnes | D | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-021 | 17.7 | Observabilité : erreurs corrélées, alertes, redaction secrets/PII, journaux CI | P | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-022 | 17.7 | Tests de charge/concurrence : QR, dernière portion, caisse, offline, connexions simultanées et quotas techniques | P | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-023 | 17.3 | Réseau lent/coupure, redémarrage application, double clic/rejeu, conflits, horloge, persistance | P | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-024 | 17.7 | Sauvegarde et restauration sur environnement de recette, objectifs RPO/RTO, reprise incident sans perte | D | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-025 | 17.7 | Analyse dépendances, verrouillage versions, signature, permissions Android, absence secrets frontend | P | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-026 | 19.3,24.2 | Provisionner backend métier hébergé isolé, appliquer migrations validées, grants, rollback testé | D | LOYABLE Auth/N3/B7, COTIZ restauration, NS offline |
| B6-027 | 1.2,23 | Recette positive métier hébergée sur comptes de test, vrai navigateur + APK + PostgreSQL | D | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-028 | 1.2,20 | Qualification Cloudflare Pages ZIPPLE, URL QR canonique, TLS, CSP et PWA sur candidat déployé | D | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-029 | 1.2,20 | APK signé de distribution, installation/upgrade physique, permissions, publication et procédure rollback | D | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-030 | 25 | Compatibilité famille NAXA, régression applications sœurs, aucune modification main implicite | P | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
| B6-031 | 23,25 | Recette intégrée finale multi-sites avec intégrations réelles, preuves archivées, validation utilisateur et décision de mise en production | D | LOYABLE B7 / ZIPPLE existant; preuve propre par plateforme |
## 8. Inventaire des références de branches (API GitHub)
127 branches recensées (47 FAMILLE-NAXA + 80 NAXA); inventaire de têtes distinct de lecture des documents. Les arbres de toutes ces branches n'ont pas été examinés; ne pas affirmer le contraire. Références au moment du relevé, ZIPPLE inclut le commit de portage.

### FAMILLE-NAXA — 47
| Branche | HEAD |
|---|---|
| cotiz-auth-only-20261130 | 8906057598d29284fcd2e5175d02eed9f02c2905 |
| cotiz-b1-closure-20261130 | dfa6404faf1b732b1a8567c7ccd5e1b5aa5301d3 |
| docs/bootik-v1.1-2026-11-21 | 51a4f3fc0588e465c574027e723dfa774768c406 |
| docs/widemeet-ecosystem-v2-20261127 | 4b4d212ffbcdb20e45517e1d5eb3065969e3e8f0 |
| feat/bootik-retail-foundation-2026-11-22 | 24086e6b67f95844db1781a821ea6a9f42459ff3 |
| feat/bootik-retail-foundation-mainline-2026-11-22 | 8ac6277e9da35b64477f1dca705655129674f069 |
| fix/prompt-0-green-20261117 | 0d44b81524ee1359203d2d759bb6b75e71576aa6 |
| main | 0796ae6f633cbe373bb2b72709a7b9ea1438ef44 |
| test/widemeet-b4-qualification-20261127 | 08fc64e0facee125f93a3c010fb359305589674c |
| test/widemeet-b6-qualification-20261127 | 0963b9183fc13538ff5e3bfa6f37f422e9598e74 |
| test/widemeet-bulk-metier-b2-20261127 | 2c4ae7c91a169e72d5974e643fe8583f823dcadf |
| test/widemeet-bulk-metier-b3-20261127 | 3adea3c56d9bbdada523b17977d572a87eb3d814 |
| test/widemeet-bulk-metier-b4-20261127 | a7a0a54f459e78614ebf609c64dbe7244be28f6a |
| test/widemeet-bulk-metier-b5-b6-20261127 | 57f0201c4d283323982067ea3f586e75e026e69c |
| test/widemeet-parallel-20261127 | 5fc10aacec3af0d0eab8728c11ea0329c4568e90 |
| test/widemeet-product-bulk-20261128 | 28ca75671b3d8632819a286997a2a5904272752c |
| test/widemeet-qualification-20261126 | b281845d6b0975694ebd07b45b5fcdc3ec127ff7 |
| test/widemeet-wave02-20261127 | c4092395e8257a3772fc55ef08ac37423b013383 |
| test/widemeet-wave02-b3-20261127 | b208644f5eeb9c17aea01ae5c8d0ddc8e472ff0c |
| test/widemeet-wave02-b5-20261127 | 6aacda4f237c41e129629a159b5ffb3972f3d884 |
| test/widemeet-wave03-20261127 | 309e33e6f5a360ca2e126eb21d080be9d173b0a1 |
| test/widemeet-wave04-20261127 | 82640a34a4a7750234ff17076c4560a67e655ab1 |
| test/widemeet-wave05-20261127 | b6efc772555e526200a5d108cf1aaf4b415ed68c |
| test/widemeet-wave06-20261127 | a0d0432f2e4d9a4cdc440c4ad6d07f03f4f40bfb |
| test/widemeet-wave07-20261127 | 183ee2a87bf4ce0ba7c6f180b6b21d3c83f3efb9 |
| work/bootik-n0-20261126 | bd14ed67fd18d5593b5a30903af548ad26f0dc1b |
| work/grillad-foundation-20261127 | 71dd4a1d41a6578810a99ef6965b260df7125fdb |
| work/loyable-capitalisation-20261129 | 0b51ec602037fc4943ae340b533c4420477a1428 |
| work/loyable-continuity-20261121 | 877c895cf61e62d90d91e52d5606a8f136682e9b |
| work/naxa-control-20261128 | 740f63921108661b23227893535feaac029a016f |
| work/naxa-portal-motion-20261129 | ef0181ccbb144ff1583d40229ce34eb7c4de7dd0 |
| work/naxa-security-completion-20261128 | 59badbe48f9d125db3d8e130cc881546b5f25bd5 |
| work/naxa-services-completion-20261120 | ab29e110e49ee7939ae0928244a80fe167a285f5 |
| work/naxa-services-loyable-bridge-20261130 | 13bdd4e686998d0b6f4c659a52e42c3a97d2ab6b |
| work/widemeet-b1-20261127 | d37314c1b2469693fe228d394ea26291dc632910 |
| work/widemeet-b3-ia-20261127 | c6a273e38fd59eed9e55d34bc466f8f3c038592c |
| work/widemeet-b4-20261127 | 4a52d5e79be246078e3258e8a997eadc70354c68 |
| work/widemeet-b5-20261127 | 4d2d563e1081ee12074a5d2585802129503f755a |
| work/widemeet-b6-20261127 | 120667064b84dff4fdfe95ff9168d6004ce85f26 |
| work/widemeet-b6-campaign2-20261127 | 4a9b6c366f6a4e59f2cb1206d747c48ae2ab44e5 |
| work/widemeet-central-naxa-20261128 | dc46e6cbda1fdee4c3893d1168f41a5f4162dbb5 |
| work/widemeet-cloudflare-firebase-20261128 | 1b698123b31abd38a94e43bd508f04093007f27e |
| work/widemeet-integration-b1-b6-20261127 | c426ecda12f4eef13e3043969fedea990296275e |
| work/widemeet-n0-20261126 | 12faba3c749f89036d7a2bf08de95834d0c70ea4 |
| work/widemeet-v2-bulk01 | a75468bacc86a7855773cccf8a0a1811460b59af |
| work/widemeet-visual-design-20261128 | 1fd38cba60709878c59904945483f8e51fc37ffb |
| work/zipple-completion-20261126 | 672297be076afbf596ba212eb79c0117034eeca0 |

### NAXA — 80
| Branche | HEAD |
|---|---|
| Photos | 3d44dcec4bd13d3153f8943effdc92173f65ea89 |
| Test | d4bb0730822f9ae058fd566a2e526752f8c36c16 |
| Test-claude | a93de6559443ffba864888d2ae632931a5a56022 |
| audit/admin-360-20261026 | 034ad917063b8426d0e64b58b52d92b601264b32 |
| audreymendomo23-netizen-patch-1h | 8085f77823b946e13e1ae2bf922004678f8d85d2 |
| dependabot/github_actions/actions/checkout-7.0.1 | ac03a794c1619d97de0f1c651c5fc49a33d626af |
| dependabot/github_actions/actions/setup-java-6.3.0 | 89f0aa8cd53d0c5c09679e6880dba2194878a807 |
| dependabot/github_actions/actions/upload-artifact-7.0.2 | ef49f2ee6c4576f095013a4257cc40a7e2ff2685 |
| dependabot/github_actions/gradle/actions/setup-gradle-6.4.1 | 448670c521b041b340a89c549ae007eba264058c |
| dependabot/npm_and_yarn/autoprefixer-10.6.2 | a046e827f7ff5d5a1c4a1089f166a7fabf1b6f00 |
| dependabot/npm_and_yarn/eslint-config-next-16.4.5 | f7654c3323d899e5a5845c70a52bf9b9fd9dc69d |
| dependabot/npm_and_yarn/multi-75c0a8599d | bb1fa94fb229477b60c8696a969a2939cdcd3443 |
| dependabot/npm_and_yarn/postcss-8.5.33 | 1109f1963fcc9d2cc069a0d6452673bfeac82a2a |
| dependabot/npm_and_yarn/typescript-7.0.2 | afc1aaff2ab972de6a43b238841991cf7019e15e |
| dependabot/npm_and_yarn/web-push-4.0.0 | 3264b9d8bf2e82f0f273587f19b7406aa3cf72ac |
| design/mission-visuelle-compilee-preview-20261013 | 4bf132540cd3510eda684e418de2a1aea60b698c |
| docs/juridique-cgu-confidentialite-20261012 | 713b5ba48a1aff4a4478ea51723db8308f2069ee |
| docs/regle-prioritaire-ci-fin-projet-20261013 | 459622aefee84e1bc5be0e43cff74ea1e1554834 |
| feat/accueil-client-mobile-20261016 | 9000ce4389f81f47571d922d57ff6c6c3b91e2dc |
| feat/accueil-entete | 31636836ea13a58ff1a66268cfa36e4e2789b296 |
| feat/accueil-etape-a | a9244117ef1a79366f5531be3ecc79a1752b5ebe |
| feat/admin-bento-20261019 | 8586ea5f5db1a9abea75d31f0239e480ea353776 |
| feat/auth-visual-identity | 4f6179d4b9a2a2d07a989169a3e02fb459750fcf |
| feat/auth-water-bubbles | 5a04670ec52247480601bdac746ea041d688d8cc |
| feat/catalogue-medicaments-api-prototype | ce7781a1a227af261f9a036bc4c159773919f878 |
| feat/code-otp-animation-demo-20261013 | 68c4f17aaffe2138416400b9d978915821ca4cb0 |
| feat/fee-luciole-interactions-20261019 | 82a795e2c1ec2ee723859c6cb94f6bf3bc29db48 |
| feat/header-client-unifie | ebc25efb0f7b3053bdd3db7fd5a4294c767a5f2e |
| feat/legal-docs-client-account-deletion | d3b3a390cb3a8bedc5eb07b009cdb02b26e6ee4d |
| feat/login-session-limit | e8430483802ee717f75a445423f91089dcca1641 |
| feat/logo-navigation-role | 25ede92f23cb2fdf7ad05804f1cb3d3ad54489e3 |
| feat/main-ui-water-ambulance-20261013 | 952e897afb9289c3b5ccf2801d807afd942c225b |
| feat/naxa-fonctions-validation-distance | 62f435cfd88ff87ed1cab64edb1c32c8e2bcb35c |
| feat/naxa-messagerie-profil-yaounde | b0e8833e00a87fb85140eacdef7d68f23fac8528 |
| feat/session-audit | 7ab83653fd904053e990e83a06d568709c01488c |
| feat/yaounde-garde-crosscheck | 93953ed0d2dc4a39f1c4bab313b3ba27f46fc9ec |
| feat/yaounde-pharmacy-geolocation | 8cb35273cc754035a6090f0eefb6536ee773d490 |
| feat/yaounde-taxi-estimate | 4c13d2990a8172aa2edc7602286f0898feab938f |
| feature/client-immersive-marketplace | a8d1335d6e00cdd29c2375b96b4cd27a7eacccb7 |
| fix/accueil-design-valide-20261013 | 8e09a5ccb839a0e70297040cee211c4561826e19 |
| fix/accueil-footer-signature-verte | 2a326527610cd3df2408e21f639509a89e46d44a |
| fix/approved-home-login-suspend-pharmacy-offline-20261013 | 4995a66a4096c2494d61d74924f6ce65dca2532f |
| fix/auth-otp-google-recovery-20261013 | 471dc6f642c8826c322adecb9a20b5d2ba01f9ad |
| fix/auth-restore-otp-flow | 6cb69a6960d0a073679daca8a2cf45b4a96d4cea |
| fix/auth-session-limit-oauth-otp | d1637dd972540962c81ce880802bba2b8a93acfa |
| fix/auth-signup-feedback-otp | 0d4a876ee4577e528ed542af573bcc1262338dff |
| fix/auth-template-hooks-order-20261013 | d9db1c9edd9cffcf842855c2e2700169a97d2fac |
| fix/build-client-use-search-params | f9fc23abafd90b84a9c75b7b3f8ea9f5cb6b97f4 |
| fix/ci-main | a48d0e21ab21f8552dbdb2f952146dba4da36fb3 |
| fix/client-bottomnav-all-account-pages | d1fc68478bc3f9bc00e78689152f7ee4cf383d1d |
| fix/client-bottomnav-public-separation | 7230cea99268cf63f996e4d64f56a9cb78edfbd2 |
| fix/client-home-accueilclient | 9bbc6e6c63f3958c3207649d13e16fa1e9070218 |
| fix/connexion-duplicate-bulle-erreur | 79f195c7fe00c06baa5ceea60e9b01c34a55927e |
| fix/favoris-recherche-medicaments | b890048ffb50c04748d2ae09d3e8ade2ac1a1ec7 |
| fix/google-oauth-session-redirect-20261013 | 8c17f2b4395d5909fe29bda205325d5502b9a172 |
| fix/header-client-unifie | 3a91ed17597b8a4080969fc563b98fcc143a7f3a |
| fix/home-steps-i18n-type-20261013 | d9f6cc474f632c861ead949d22729546628cec58 |
| fix/login-page-layout-20261012 | a7dfee4aaa285941d3e20708dfc0791d6b3b8c37 |
| fix/luciole-compagne-realiste | 5487ca2be43ddab93662af3c77e6e83690c20c9f |
| fix/offline-fallback-refresh-loop | c9b8a264351cb7f9f06c025701c3aa7fcf601355 |
| fix/parcours-rpc-permissions-align-20261011 | 929022c940d52fad72494cf31a284508faf8267e |
| fix/pharmacy-login-pwa-network-20261013 | 44a20c131337aced67c10372b21c80e4025ead74 |
| fix/pharmacy-offline-login-identity | a09304cd27e93078e103e1e67de322b4c172d56f |
| fix/profile-onboarding-public-access-design-20261013 | fbdff9c24fba6bb5cc3498db665ea2cc660ecac5 |
| fix/public-home-client-nav-20261024 | 9a4b604bf4350f938959f928dcbf74dbbb1d72d1 |
| fix/receipt-register-profile-history | f0ea91d59485f8a32f0517c07970ab4151b5a553 |
| fix/signup-pending-trigger-guard | e21351fb0c17b111ade0b6f54ce474c61531f9eb |
| fix/signup-phone-validation | 9aea0cdee0ff6026b16ed62ba8321a031eedaef3 |
| fix/signup-trigger-production | 8def6f1d9002c9ee124193f624184064d883acae |
| fix/sql-test-032 | a5ed74481f3394d428d3d49a81eb8c594e0c03b8 |
| fix/sql-tests-green | 64171a3a911a5eb75c8b7df8f8246b4ce406a0fb |
| fix/unify-signup-otp | 5a8d48f3decbb62e3671dde7f4a010a0ef3ecd70 |
| fix/vercel-build-errors-2026-10-25 | 26e0f18b460f3c4fd9b92a7d8c97629dca8e3db6 |
| main | c340b905fbb29ba412ad95b132cf91371f79605f |
| main-2 | 0b097fa3d039586e5fc0208a65eeb1f6cc934f9f |
| qa/e2e-stabilisation-20261106 | f4edd8579971347aa090bf810e4357eca1ea26f8 |
| test/e2e-naxa | c7e7bb4ad157008467fc8863cec017a90a252acf |
| work/assets-integration-20261025 | 3d44dcec4bd13d3153f8943effdc92173f65ea89 |
| work/grillad-replay-temporary-20261128 | 365822af6f943f5e5ebbbb96611ebde34ba2d391 |
| work/widemeet-central-naxa-20261128 | 712b122746786d2ff95a39d89dbd50ad8db24722 |

## 9. Reprise de lecture — orientation confirmée par le promoteur
Récupérer en un seul bulk les composants métier compatibles (code, contrats, interfaces, tests et dépendances strictement nécessaires), puis nettoyer et mettre en conformité ZIPPLE après récupération. Ce nettoyage n'est pas un nouveau découpage en bulks de récupération. Ne pas exiger la perfection métier du code donneur avant de le capitaliser : une source partielle peut être collectée comme candidate, sans hériter d'un statut vert. Isoler les composants non conformes/incomplets, ne jamais les activer sur les données ou routes réelles avant garde de sécurité. Aucune fusion brute des branches, aucun secret, donnée, prix, identité ou migration active copié. Conserver le CDC ZIPPLE comme arbitre et les 179 IDs. Lire uniquement les sources nouvelles, dédupliquer par blob; les documents récupérés antérieurement mais non analysés intégralement conservent explicitement ce statut.
### Registre incrémental — lecture intégrale de cinq nouveaux documents
| Source (commit) | Document / blob | Lignes | Décision de récupération |
|---|---|---:|---|
| GRILLAD 71dd4a1d41a6578810a99ef6965b260df7125fdb | docs/grillad/ZIPPLE_CONNECT_CONTRACT.md / f8eb4e11e4ff334cbe0d52485ec819dda0436331 | 13 | B4-029, B2-008/019, B6-023 : connect_catalog/submit/status, connect_pair_check, connect_transition_method, UUID replay, journal IndexedDB multi-onglets par hash. QR duo avec choix Bar ZIPPLE/Grillades et deux paniers, jeton opaque SHA256, droits Premium GRILLAD + abonnement ZIPPLE actif + lien bilatéral. Réservation à acceptation atomique, règlement manuel espèces/MTN/Orange chez GRILLAD, jamais de collecte API ou caisse ZIPPLE. Quatre suites SQL déclarées vertes, QR partenaire physique, retours/remboursements et expiration à qualifier. |
| GRILLAD même commit | docs/grillad/NAXA_SECURITY_CONTRACT.md / 397bb17119d6cdc1026ce4e54f37f3ea1dcbce09 | 11 | B4-025/026/027 : grille 2x2 paginée, WHEP Web et WebRTC Android receive-only, inventaire site, ticket HTTPS court, révocation/audit, projection états anciens inconnus. Donneur NAXA 4acbab129b403ef87e879c87e99793fb9d35e98f, SecurityWhepPlayer.tsx et live-session/mediamtx auth. Run 46088846209 déclaré 14/14 compilation/tests, pas preuve flux physique. Broker non configuré; pas de RTSP ouvert, flux factice ni accès public. |
| BOOTIK bd14ed67fd18d5593b5a30903af548ad26f0dc1b | docs/BOOTIK_REPRISE_FAMILLE.md / 0e7c729e0fa66cedd394e023dd45a1a9e9361063 | 14 | B3/B4/B5 : BOOTIK a déjà récupéré ZIPPLE cash-calculations.ts, CashDeskWorkspace.tsx, CashOutflows.tsx, SupplierReturns.tsx, bulk3-supplier-returns.sql, CrmWorkspace.tsx. Éviter de réimporter notre propre code. Préférer delta d'amélioration BOOTIK, exports PDF/XLSX GRILLAD et NS NativeReportExport.kt, NS accounting_contract.ts, AttendanceProofJournal.kt/AttendanceEvidenceCard.kt/StaffRosterCard.kt, v5_customer_referrals_promotions.sql/referral_contract.ts et notification_contract.ts. Rapports déclarés repris; autres lignes pas certifiées. |
| BOOTIK même commit | docs/BOOTIK_AUDIT_TRANSVERSE_2026-11-27.md / 345644c2e6768c249975f1581d80a970f4335bfc | 19 | B3-008/010/022/040/043/044/046, B5-016 : achats atomiques 2–20 lignes avec en-tête immuable et totaux, réception/règlement par ligne; candidat à récupérer sans prétendre réception groupée/cotation/avoir. WMS, quarantaine, scan, litiges, fiscalité, relances réelles, support et IA encore partiels. Ne pas copier la verticalisation des 22 profils BOOTIK. Run 45891154929 déclaré 5/5, scope non exhaustif. |
| NS ab29e110e49ee7939ae0928244a80fe167a285f5 | docs/naxa-services/LOCAL_ACCESS_PIN_V1.md / 4c771cbbe06eb761300d90549aabd9bc341d7b71 | 32 | B6-017 : PIN 4 chiffres par member_id, verrou onStop, HMAC-SHA256 clé Keystore non exportable + sel, comparaison constante, blocage 5 erreurs 30s progressif max 1h, réauth même identité, refus coffre manquant. Réutiliser uniquement delta de l'existant ZIPPLE; pas de contournement RLS/session, variante PIN et non biométrie, appareil physique non prouvé. |
Premiers nouveaux fichiers lus sans relire les documents analysés précédemment. Les références de code citées par ces documents constituent une file de récupération, pas une preuve qu'elles ont toutes été lues ou copiées. Priorité de récupération : GRILLAD Connect et vidéo, delta des exports, RH et notification NS; éliminer les portages circulaires ZIPPLE→BOOTIK→ZIPPLE.

### Lecture incrémentale suivante — trois documents intégraux
| Source | Document / blob | Lignes | Décision et garde |
|---|---|---:|---|
| LOYABLE 0b51ec602037fc4943ae340b533c4420477a1428 | docs/loyable/LOYABLE_NOTIFICATIONS_SECURITE_SUPPORT_LANGUES.md / c0f91e7fbc39ea1355f4c2c2a900769337ce05d6 | 63 | B4-025–027,031–036, B6-011/012/018/019/021 : récupérer registre et moteur de routage notifications, résolution effective des droits, outbox transactionnelle unique org/événement/type/destinataire, révocation avant lecture/envoi/rejeu, statut FCM accepté ≠ lu, aucun PII dans push. Adapter les 40 événements locatifs en événements ZIPPLE (commande/retard, stock, caisse, créance, achats, service, support, abonnement, équipe). Ne pas copier rent/lease/tenant. Modèle caméra NAXA et widget/FAQ/NativeNotificationsRepository/NativeSupportRepository identifiés. WHEP, inventaire, alerte, permissions et état inconnu; code candidat non preuve physique. FAQ et ticket central, notes internes séparées, consentement audio/écran. Ne pas assimiler support-accounts MFA à livechat. Langues: récupérer mécanisme locale/RTL/ressources/validation API-PDF; arabe LOYABLE n'élargit pas à lui seul le CDC ZIPPLE. |
| LOYABLE même SHA | docs/loyable/LOYABLE_SIGNATURE_ANDROID.md / db6d35b735051833fe8f211616a8f319d517a7c9 | 39 | B6-024/025/029 : récupérer workflow de signature opt-in, contrôle certificat attendu, secrets d'environnement, OAuth Drive séparé de l'auth interne, archives chiffrées et consentement scope drive.file. Ne copier ni empreintes, ni client IDs, ni package, ni secrets LOYABLE; ZIPPLE identité propre. Configuration propriétaire historique ≠ preuve consentement, restauration ou APK permanent. Signature/Drive externes à qualifier au nettoyage final; Drive n'est pas automatiquement une nouvelle exigence ZIPPLE si CDC ne l'impose pas. |
| WideMeet dc46e6cbda1fdee4c3893d1168f41a5f4162dbb5 | docs/widemeet/QUALIFICATION_PARALLELE.md / 88372f2063c9c5ba321ebe3b1d8efae2850a9a83 | 8 | B6-007/008/014/022/030/031 : récupérer orchestration parallèle des tests existants, fixtures GoTrue jetables isolées, sharding borné, fail-fast false, registre exact SHA/run/job, respect dépendances internes et saturation Maven. 315 IDs WideMeet et 269 recettes ne sont pas des preuves ZIPPLE; ne pas importer des tests spécialisés réunion/audio/SFU hors CDC. |
En complément du contrôle B7 déjà portés, la récupération couvre désormais la conception précise du routage des notifications, la signature et la qualification parallèle. Huit nouveaux documents intégralement analysés depuis la reprise. Statuts donneurs mentionnés dans les documents = déclarations historiques, pas nouveaux runs vérifiés dans ce groupe. Aucun code ni autre branche modifié par cette reprise de lecture.

### Lecture incrémentale — quatre documents supplémentaires
| Source | Document / blob | Lignes | Récupération et réserves |
|---|---|---:|---|
| NS ab29e110e49ee7939ae0928244a80fe167a285f5 | docs/naxa-services/NAXA_SERVICES_AUDIT_FERMETURE_2026-11-26.md / 9c3f12040a22d5410dc5ddc099964cc5c44d44d9 | 30 | B5-001/003/005/009, B6-018/023 : v15 staging preuve privée, référence opaque liée membre/site/poste/action/horodatage, TTL 5 min, consommation atomique sync, compare-and-set politique manager, caméra avant/GPS ponctuel, outbox référence seule. Références bd322cd/53763d0/37ddd3f/4a3f21c/fd7c506. SQL rollback PASS déclaré, pas capteurs physiques; flags fermés, héritage poste/rôle et nettoyage objets orphelins ouverts. Ne pas importer visioconférence NS hors CDC. |
| NS même SHA | docs/naxa-services/NAXA_SERVICES_REGISTRE_CONTRADICTIONS_2026-11-26.md / d127788d22a1623077e2bcf31bb884cc69824149 | 34 | B3-043, B4-034/035, B5-026–029, B6-011/012/017–025 : récupérer correctifs C01–03 (CORS, RLS/révocation, restauration ACL), C06–08 (confirmation seulement après reçu, preuve scope poste), C13–20 (lifecycle, validation stricte chiffres, exclusion écritures futures, push route //, redirections, HTTP200 sans référence refusé, classification UNAVAILABLE/QUOTA_EXCEEDED/INTERNAL, JWT anon expiré, empreinte signature indépendante). Gate 787 13/13 et Replay44 déclarés verts; corrections 788/45 non terminales à la date du doc. C04/C24 traduction/navigation ≠ conformité juridique intégrale; C22 encaissement métier déclaré ≠ abonnement réel. Pas de modification des règles pour faire passer les fixtures. |
| SECURITY 59badbe48f9d125db3d8e130cc881546b5f25bd5 | docs/naxa-security/contracts/hardware-lab/README.md / 865fd0bfe0554a4729c1ecc0c86d8b397787e366 | 16 | B6-015/016/022/023/029 : récupérer banc QR bitmap ZXing, image vide/malformée, Chromium caméra Y4M synthétique et arrêt pistes, Android GPS fraîcheur/précision/refus mock, fichier privé hash/altération/limites, test file durable passerelle et anti-actuation. Émulateurs API26/35, JUnit 7 scénarios sans skip. Pas de preuve physique, pas de RFID/NFC/BLE ajouté hors CDC; pas d'injection mock sur téléphone physique. Run 46195417708 précédemment vérifié FAILURE : candidat seulement. |
| COTIZ dfa6404faf1b732b1a8567c7ccd5e1b5aa5301d3 | docs/cotiz/b3/qualification-metier/CORRECTIONS_2026-11-30.md / 13b914a21560df5bf0ccbf6b263976883a94b979 | 13 | B6-018/019/025 : récupérer principes techniques seulement : configuration synthétique exigée par garde, WebCrypto BufferSource copié dans Uint8Array neuf, alias PL/pgSQL explicites, unnest pour sélection attributs autorisés, tests refus acteur non habilité. 24/30 déclaré campagne 46449385709, corrections non prouvées. Aucun moteur élections/mandats/Trust à porter dans ZIPPLE. |
Cumul de la reprise : 12 nouveaux documents lus intégralement (sans retraitement des documents antérieurs); ajouts successifs sur la même branche. Les sources de preuves ciblées et code référencé doivent être récupérés au bulk avec provenance. Aucune promotion de statut métier. Nettoyage futur : vérifier cohérence des événements, dépendances, rôles, traductions, UX et exigences résiduelles ZIPPLE avant activation.

### Lecture incrémentale NAXA historique — quatre documents nouveaux
Référence immuable NAXA c340b905fbb29ba412ad95b132cf91371f79605f.
| Document / blob | Lignes | Récupération ciblée |
|---|---:|---|
| docs/security/PHASE2_CENTRE_SURVEILLANCE_PROMOTEUR.md / ac2e95642b4af264cff596eb727612374a8e3a95 | 57 | B4-025–027 : grille 2×2, pagination, sélection réseau/site, détail caméra, inventaire réel et journal append-only, rattachement serveur actif. Test scripts/test-promoteur-security-multiview.cjs statique; fiche registered/not_configured ≠ flux réel. Ne pas importer de secret, URI RTSP ou hôte; utiliser version GRILLAD WHEP pour couche vidéo candidate. |
| docs/audits/ETAT_IMPLEMENTATION_PAIEMENTS_MARCHANDS_USSD_NAXA.md / 2ae3bf8ab07cacb974d006dfe6a23dc6f10a4363 | 62 | B4-012/015/021 : reprendre séparation destinations MTN/Orange, contrôle serveur service_role, journal, intention active et enrôlement, normalisation/revue des candidats. Notification ou partage volontaire = revue manuelle, jamais preuve authentifiée; réception Admin dédiée et double preuve selon contrat canonique. Migrations 20261113180000/180500 ACL Replay vérifiées historiquement, Android réel et SIM partiels. Pas de collecte API métier ni PIN/OTP, pas de permissions SMS chez client ZIPPLE sans compte. Ne pas copier numéros/codes ou barèmes du donneur. |
| docs/audits/RECONCILIATION_RBAC_COMPTABLE_2026-10-30.md / fc494b85cd79d73065ca5a7374f1b544155919a3 | 45 | B2-034, B3-040/045, B6-018 : reprendre matrice privilège comptable + attribution nominative + scope; éviter cible NULL pour privilège d'action. Migrations 20261030100000 et 20261101090000; tests 264–267, dernier PASS transactionnel A autorisé/B refusé dans même réseau même compte, rollback. Recette navigateur réelle non prouvée. Ne pas copier rôles pharmacie ni privilèges auto-attribués. |
| docs/audits/VERIFICATION_RPC_SUPABASE_2026-10-26.md / 98ccb27b4451b853411cb297f1510226931b9bc8 | 47 | B6-018/019/025 : reprendre contrôle SECURITY DEFINER search_path vide, noms qualifiés, EXECUTE anon interdit sur RPC privées, contrôle auth interne et refus admin désactivé; migration 20261026190000 et test transactionnel historique 12 RPC. Vert SQL ciblé, pas toutes RPC ni navigateur. Pour ZIPPLE conserver accès QR anonyme explicitement prévu, opaque et strictement borné; ne pas appliquer mécaniquement la règle d'interdiction anon aux routes publiques légitimes. |
Cumul 16 nouveaux documents lus intégralement dans cette reprise; tous ajoutés au fil de l'eau. Les composants paiements et compta NAXA deviennent candidats de récupération ciblée, tandis que les mécanismes déjà propres à ZIPPLE restent la base.

### Lecture incrémentale — socle commun et kit historique (cinq nouveaux documents)
Source FAMILLE-NAXA 0796ae6f633cbe373bb2b72709a7b9ea1438ef44.
| Document / blob | Lignes | Récupération ciblée et contradiction |
|---|---:|---|
| docs/ARCHITECTURE_CIBLE.md / f14c6da9a8415420c5f1e108b6e1f85a6d082b5c | 31 | Réutilisation ciblée, inventaire PostgreSQL/RLS/Storage et séparation applications. Les références historiques NAXA Production/Replay ne sont pas la cible ZIPPLE actuelle; garder backend Famille et namespace ZIPPLE. Pas de nouveau package commun sans besoin et régression prouvés. |
| docs/architecture-360/NAXA_SERVICES_AUTH_API_CONTRACT.md / 1ac033ab3a6322c9f4ae552180a356997037a162 | 79 | B2-002/034, B6-017/018 : login/provision_member/complete_recovery/revoke_device, alias opaque jamais exposé, app_code imposé serveur, récupération générique sans OTP/e-mail, attribution scopes site/poste, mot de passe temporaire remis une fois, changement obligatoire, refresh hash SHA256 et rotation liés à installation/session_id; Keystore conditionnel remember. Contrat historique préparatoire; préférer implémentation actuelle LOYABLE/NS, pas de copie identité. |
| docs/architecture-360/PROMPT_0_1_CADRAGE_TECHNIQUE.md / 77f292aee31d3625f92ffc45578033737ba83bc8 | 82 | Android natif, PWA indépendante, cache privé interdit au socle, FCFA exact, UTC/présentation Douala, manifestes indépendants, tests unitaires/Compose/E2E/accessibilité. Versions Next/Gradle/SDK historiques ne doivent pas écraser les versions du ZIPPLE actuel; adapter aux dépendances réellement épinglées. Run 43557643046 ne qualifie que squelettes anciens. |
| docs/passations/PASSATION_FAMILLE_PROMPT_0_4.md / 9f6563e069925f581bfcda7b00c6a2830bf01f36 | 44 | B6-017 : LocalAppLock.kt/BiometricGate.kt, famille-account-lifecycle/index.ts et assertions SQL 0004, journal, invitation et verrouillage. Ancien plafond deux appareils et récupération e-mail/WhatsApp contredisent arbitrage des quotas ZIPPLE et Auth interne sans OTP/email : ne pas importer ces règles. État partiel ancien, source de code seulement. |
| 7 famille naxa/03-continuite-et-kit/passation-kit-de-construction.md / 45c67d08e66c82c8779046d325925dd9611df825 | 48 | B3/B4 : logique money.mjs, sms.mjs (filtre PIN/OTP, déduplication, règles), verticals.mjs (rendement, recettes, conflits hôtel), vecteurs docs/vectors.json, wallet rapprochement. 16/16 tests historiques de logique, règles SMS explicitement fictives et SQL non exécuté; aucune preuve terrain. Les anciens forfaits 3/6/12, bienvenue 48h, paliers essentiels/pro/réseau, grace/prorata non validés sont écartés; seul contrat commercial ZIPPLE fait foi. Même blob présent sous PASSATION_kit_de_construction.md : ne pas relire le doublon. |
Cumul 21 documents nouveaux intégralement analysés. Ces cinq pièces précisent la séparation entre mécanismes réutilisables et règles historiques interdites à la reprise. Aucun changement de code ou de branche autre que cet audit documentaire.

### Lecture intégrale — audit de capitalisation COTIZ (22e nouveau document)
Source dfa6404faf1b732b1a8567c7ccd5e1b5aa5301d3, docs/audits/COTIZ_AUDIT_CAPITALISATION_FAMILLE_2026-11-29.md, blob 5fc09108e3eaaf394aa87e6d90cdf65d6d571dc2, 122 lignes. Les 48 lots, les 15 contradictions et la définition de reprise ont été lus. Cartographie historique, pas un audit direct de toutes les sources qu'il cite.
- Retour de capitalisation : COTIZ a identifié ZIPPLE TreasuryReconciliation.tsx, LedgerWorkspace.tsx, LedgerAllocations.tsx, bulk3-ledger.sql, bulk3-treasury-reconciliation.sql, bulk3-offline.sql, bulk2-operational-roles.sql comme donneurs. Pour ZIPPLE, récupérer uniquement les améliorations ultérieures réellement propres à COTIZ, notamment preuve de restauration, ACL et crypto; jamais réimporter le même moteur comptable.
- Références nouvelles de code à ajouter au panier unique : NS PrivateProfilePhoto.kt, RememberedSessionRecovery.kt, BriefingScheduler.kt/BriefingWorker.kt/NotificationChannels.kt, calendar-export.ts ; GRILLAD GrilladPdfExport.kt/pdf-export.mjs, ReferralCenter.tsx/referral-link.mjs, SupportCenter.tsx, LocalInsights.kt; BOOTIK PaymentPanel, payment-worker.mjs, ScopedOffline.kt, CrmProfilesPanel.tsx; SECURITY audit-access-assertions.sql/support/attachments; socle packages/core-web/src/whatsapp/safeMessage.js, assistant/src/index.ts, core-kotlin/offline/SyncContract.kt, offline-web/src/index.ts, billing-core/src/index.js, design-system/tokens.css; NAXA NativeSupportRtcClient.kt/SupportAudioCall.tsx et SAUVEGARDES_INDEPENDANTES.md.
- KIOSKO et HOTEL repérés par cet audit essentiellement documentaires avec squelettes, CAMPUS237 et JOBLY références secondaires. Aucun vert donneur attribué sur cette base. Le modèle JOBLY ID opaque, partage révocable et formation ne vaut pas preuve du code de l'archive.
- Contradictions utiles : billing-core accepte 3/6 mois (à exclure), seuils offline historiques 7/14j non automatiquement applicables, IndexedDB générique à scoper, média WideMeet limité par type/taille et transport non certifié, helper parrainage ≠ programme commercial, assistant signal ≠ IA autonome, central admin ≠ accès global aux finances/conversations/pièces.
- Aucun découpage COTIZ en B1–B6 importé. Tous les composants pertinents rejoignent le panier unique ZIPPLE, en excluant moteurs tontine/tirage/mandats/Trust, données et paramètres COTIZ. Récupérer sources + tests + provenance, nettoyer et valider contre le CDC ZIPPLE ensuite. Aucun nouveau vert ni transfert de code dans cette lecture.

### Lecture intégrale JOBLY — document maître retrouvé en bibliothèque (23e document)
Source bibliothèque utilisateur : 00_ECOSYSTEME_JOBLY_DOCUMENT_MAITRE_V2.pdf, file_000000008a00820e955c6399557a0bfa, 8 pages, 166 lignes de texte extraites, lues du début à la fin (sections 0–25). Le pack complet Pack_Documentaire_JOBLY_2026.pdf (file_00000000d5a4820e8c77fb77aea6e2d1, 3 220 488 octets) est également retrouvé; il reste à lire par plages sans répéter les huit pages du document maître si identiques. Archive source GitHub toujours non lue; aucun SHA de code JOBLY ni preuve CI attribués.
| CDC ZIPPLE | Mécanisme documentaire JOBLY | Adaptation prévue |
|---|---|---|
| B5-008,011 | Career Companion, compétences attendues/actuelles, tâches, progression, recommandations | Dossier employé ZIPPLE et formation par poste, manager valide; pas de job board/ATS ni score de carrière importé. |
| B5-023 | Vision/OCR sur affiches, captures et PDF, champs structurés et provenance | Factures fournisseurs et bons ZIPPLE, contrôle montant/date/référence, validation humaine, aucune extraction transformée automatiquement en paiement. |
| B4-004/006/014, B6-015/018 | QR opaque révocable/régénérable, accès granulaire et journal | QR table/zone/fidélité et parrainage ZIPPLE, aucune identité professionnelle JOBLY dans les jetons. |
| B5-024–029, B6-021 | IA indépendante du modèle, prompts versionnés, sorties validées, provenance, évaluations, coûts; données inférées ≠ vérifiées | Assistant ZIPPLE lecture seule, scope site/poste, sources/période, limite de coût, recommandation et décision humaine. |
| B5-006/013/014, B4-034 | KPI owner/cible/fréquence/source/seuil/action, préférences notifications | Pilotage restauration et équipe, rappels selon droits; aucun indicateur emploi importé. |
| B4-012/014/015 | états paiement et commission idempotents, première souscription distincte du renouvellement | Réutiliser concept de transition seulement; exclure tarifs et commissions JOBLY, collecte carte/webhook non autorisée pour ventes ZIPPLE, appliquer contrat commercial ZIPPLE. |
JOBLY documente architecture NestJS/Prisma/Redis/S3, différente de ZIPPLE; ne pas porter infrastructure entière. L'objectif immédiat reste la collecte dans un seul bulk de tout code pertinent accessible, puis nettoyage selon CDC ZIPPLE. JOBLY devient une source documentaire mieux établie, non un donneur code certifié.


## 30 novembre 2026 — Bulk unique : passe 1 récupération et correction
Décision promoteur : passe 1 correction/récupération intégrale, passe 2 nettoyage global, passe 3 correction globale et qualification. Branche ZIPPLE unique. Candidat précédent 672297be : 7/7 workflows SUCCESS, métier 46490158612 14/14 jobs SUCCESS, rapport 142106082389 = 134 NO_INDEPENDENT_SCENARIO, 21 PARTIAL, 1 INTEGRATED_SUITE, 23 BLOCKED_EXTERNAL, bulk_closed=false. Registre historique 75 V, 71 P, 10 A, 23 D sur 179; aucune hausse sans preuve.
Récupération effective 168 fichiers source/tests isolés (154 Famille : NS 36, BOOTIK 16, GRILLAD 39, LOYABLE 19, SECURITY 21, WideMeet 11, COTIZ 5, socle 7 ; NAXA 14). Provenance dans recovery/pass1/family-manifest.json et naxa-manifest.json. Aucun fichier de configuration volontairement repris, aucune activation, aucune importation runtime depuis sources/. Les fichiers de Famille sont matérialisés par blobs, revue exhaustive contenu/dépendances encore requise. Les 104 résiduels sont répertoriés dans residual-coverage.json, dont huit avec correctifs ciblés candidats : GPS ponctuel frais et précision, réponses GPS tardives, frais et total exacts de mission, FAQ et recherche RH/achats accent-insensibles, rémunérations approuvées strictes Web/Compose, millièmes exacts. Tests unitaires ajoutés; CI non vérifiée à ce commit. Le pilote livraison reste sans paiement, transport réel ni comptabilisation. Le support reste interne. OCR local et assistant à règles existants ne sont pas équivalents à OCR PDF/IA générative intégrale. JOBLY archive inaccessible, KIOSKO/HOTEL/CAMPUS237 code non établi. Récupération intégrale et correction de tous les modules non achevées, 23 réserves externes non levées. Passe 1 OUVERTE, passes 2/3 NON LANCÉES. Aucun autre projet, main, migration distante, dépense ou déploiement.


### Passe 1 — prolongement de récupération et correctifs transversaux
180 sources réellement matérialisées : 154 Famille, 26 NAXA historique (dont livraison SQL, preuves de paiement, lecteur caméra, notifications/support natifs et parseur SMS/tests). Aucune erreur de copie sur les fichiers sélectionnés. Archive JOBLY retentée en base64 : 0 octet retourné malgré SHA, non lue. Arbre de référence KIOSKO/HOTEL/CAMPUS237 : squelettes Android/Web seulement; aucun moteur métier nouveau à récupérer de ces sources observées. Aucune promesse de récupération exhaustive du portefeuille non audité. Correctifs additionnels : horloge service invalide, signature/type/limite justificatif (pas antivirus), agrégat parrainage historique reçu, contrôle cible de notification, OCR groupement entier strict, isolation des réponses tardives de revue offline entre scopes. 15 critères touchés par corrections partielles candidates sur les 104; les 89 autres restent à adapter ou prouver. Les sources récupérées ne sont pas toutes intégrées. La campagne 2990c2e a déclenché 7 workflows (46495321425 métier); au contrôle 2/7 verts, 5 en cours. Ce nouveau candidat doit être requalifié. Passe 1 ouverte; passe 2 et 3 non engagées. Aucun changement de branche donneuse, déploiement ni migration distante.


### Passe 1 — point de preuve CI et de périmètre
Candidat actif `398b0b843f9e43cfd36e765ebf738c94f5b7b9f6`, six workflows observés au dernier contrôle : 46495870002 build Pages, 46495869850 candidat métier isolé, 46495869839 métier Supabase local, 46495870044 PWA multibrowser, 46495869982 Pages live, 46495869964 socle ; aucun résultat terminal encore vérifié. Candidat antérieur 2990c2e : 4 workflows SUCCESS sur 7, 3 en cours; métier 46495321425 : qa-plan et 7 autres jobs SUCCESS, cinq en cours au contrôle. Ne pas transférer la qualification d'un SHA à l'autre. Registre 104 résiduels: 15 avec correction partielle candidate, 89 à adapter/qualifier ; 23 dépendances externes restent incluses. Récupération source 180 fichiers, pas une preuve d'intégration complète. Aucune passe 2/3 engagée. Aucun déploiement ni migration distante demandé ou réalisé.


### Passe 1 — reprise corrective et qualification à vérifier
Contrôle CI préalable : 2990c2e 7/7 et 398b0b84 6/6 workflows SUCCESS ; campagne métier 46495869839 14/14 jobs SUCCESS, rapport individuel 15413968089 : 134 NO_INDEPENDENT_SCENARIO, 21 PARTIAL, 1 INTEGRATED_SUITE, 23 BLOCKED_EXTERNAL, bulk_closed=false. Reprise sur même branche. Adaptations actives Web : NAXA SERVICES comparaison jour de semaine sans imputation, estimation FEFO bornée au stock reçu, alerte chevauchement des shifts reçus, résolution SKU/lot stricte, partage WhatsApp fournisseur par champs structurés inspiré socle, protection asynchrone dictée/assistant et validation des valeurs. Six tests unitaires ciblés ajoutés. 10 critères supplémentaires candidats partiels (B3-016/044, B4-036, B5-003/015/017/024/025/028/029), soit 25/104 touchés partiellement et 79 sans correction active identifiée. Aucun nouveau vert métier attribué. Les contrôles FEFO/shift restent indicatifs, pas une mutation serveur; pas de preuve terrain ni de parité Android ajoutée. Passe 1 ouverte, 2/3 non lancées. Aucune activation externe, migration distante, dépense ou modification donneuse. JOBLY archive non résolue, 23 réserves externes non levées. Nouvelle qualification CI requise.


### Passe 1 — vérification contradictoire des contrats actifs
Correction du nom de champ FEFO : received_at est le champ renvoyé par le snapshot ERP SQL, pas created_at. Le contrôle shift côté serveur existant sérialise par membre et vérifie les chevauchements dans toute l’organisation ; alignement de la durée minimale 1 minute avec le Web et recette négative Edge ajoutée. Calcul points fidélité en bigint avant multiplication. B4-006 candidat partiel ajouté : 26/104 touchés, 78 restants. Aucune fermeture ni promotion verte ; campagnes du SHA précédent non transférables. Aucun déploiement ni migration distante.


### Passe 1 — récupération pilotage, CRM et consolidation
Adaptation de BOOTIK business-report.mjs (source confirmée, données absentes explicites), GRILLAD ReportFilters.tsx (export et comparaison), socle safeMessage.js (partage CRM volontaire sans codes), NAXA SERVICES PerformanceEngine (périodes comparables). Code Web actif ZIPPLE : comparaison de deux périodes égales via RPC pilotage existante, export PDF/CSV du périmètre courant et arrêt serveur, suppression des faux zéros/assimilation ventes à encaissements, contrôle des détails de consolidation en entiers exacts et filtre établissements autorisés, agrégat créances dues/retard sans flottants et refus des doublons, garde de confidentialité du partage WhatsApp CRM. Cinq recettes unitaires ajoutées. 6 critères supplémentaires partiellement touchés (B2-037, B3-033/040/046, B5-013/014), cumul 32/104, 72 restants. Aucune qualification intégrale, aucune parité native ajoutée, pas d'envoi automatique ni stockage de consentement. Sources donneuses déjà matérialisées : 180, inchangé. Passe 1 ouverte, 2/3 non engagées, aucun déploiement ni migration distante. CI précédente 6ab20c30 : 3/6 SUCCESS au contrôle, trois non terminés ; nouvelle recette requise sur le candidat.


### Passe 1 — consolidation des adaptations pilotage
Contrat SQL vérifié : zp_ledger_group_statement renvoie sites_included numérique et montants signés texte, cohérence des sommes groupe/détails contrôlée avant export. Export consolidation enrichi période et couverture. Comparaison satisfaction entre périodes égales, seuil de dix avis par période ; B5-011 touché partiellement. Sixième test unitaire et recette Chromium sur vraie Edge locale : comparaison et téléchargement PDF/CSV (preuves à produire). Cumul 33/104 partiellement corrigés, 71 restants. Aucun nouveau vert, aucune intégration externe activée, aucun autre projet modifié.


### Passe 1 — donneur LOYABLE exclusivement
Récupération du parcours manquant de parrainage professionnel (ReferralEntry / referral-link / billing review) : table de codes opaques ZIPPLE, génération idempotente, rattachement avant premier paiement, interdiction auto-parrainage/cycle/double rattachement, lecture des compteurs, profils Web et Android et partage du code. Le calcul existant des cinq filleuls et les paiements ne sont pas reconstruits. Recette Chromium ajoutée à la campagne existante ; qualification non encore acquise. B4-014 partiel ; aucun nouveau vert. Sauvegarde/restauration, notifications push et raccordement support central encore à reprendre ; aucune règle de location importée. 34/104 critères partiellement traités, 70 restants. Branche ZIPPLE inchangée, pas de migration distante ni déploiement.


### Passe 1 — LOYABLE : archive des justificatifs et correction SQL
Échec candidat e9b80778 (run 46502738591) : syntaxe SQL au voisinage de restaurant, substitution JS interprétant le dollar final des expressions régulières. Reconstruction depuis 100ebd7e avec remplacement littéral, une seule transaction dans chacun des deux fichiers SQL, parcours parrainage conservé. Récupération de OwnerArchive et n4-backup-storage : archive Web AES-GCM 256/PBKDF2-SHA256 600000, export serveur promoteur limité à un établissement et aux pièces non bloquées, empreintes contrôlées, prévisualisation et réparation uniquement des octets corrompus lorsque métadonnées et source métier subsistent, audit backup/restore. Pas de recréation de pièce supprimée ou de révocation ; aucune sauvegarde globale ni Drive ni parité native revendiquée. B6-024 partiellement traité, cumul 35/104; preuves CI à produire. Aucun déploiement ni migration distante.


### Passe 1 — LOYABLE : sauvegarde native et notifications persistantes
Port Android du format archive Web chiffré compatible ZIPPLE (sélection et sauvegarde SAF, contrôle d'intégrité, aperçu et réparation sous autorisation serveur). Recettes locales réelles ajoutées : pièce bloquée exclue, restauration saine sans mutation, octets corrompus réparés uniquement sur empreinte existante et audit. Reprise du principe LOYABLE événement validé : journal append-only des changements d'état des tickets, notifications conservées après clôture, lecture par membre et contrôle de la portée actuelle, labels FR/EN Web et Android. Pas de FCM ni envoi externe annoncé ; pas de sauvegarde globale ni Drive. Les scénarios CI restent à exécuter ; non-régression non acquise.
