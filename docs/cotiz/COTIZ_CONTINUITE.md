# COTIZ 360° — Document de continuité du projet
**Initialisation : 29 novembre 2026 (Africa/Douala).** Dépôt `audreymendomo23-netizen/FAMILLE-NAXA`, branche `main` conformément à AGENTS.md. Révision de départ `d2b2d6e955a8d349f25109cbfc8637217d2cb446`. Chantier exclusivement COTIZ.

## 1. Référentiel intangible
- [Cahier des charges COTIZ 360° V2.1](../cahiers-des-charges/COTIZ_360_V2_1.md), blob `2bf5f142ec887f99e6bd3e318555370bdf683e3b`, sections 1–41 : seule référence de périmètre.
- [Audit contradictoire V2.1](../audits/COTIZ_AUDIT_CONTRADICTIONS_V2_1.md) : 50 contradictions documentées.
- [Audit de capitalisation](../audits/COTIZ_AUDIT_CAPITALISATION_FAMILLE_2026-11-29.md), blob `5fc09108e3eaaf394aa87e6d90cdf65d6d571dc2` : 48 lots, six bulks, sources et deltas.
- [Décisions](../DECISIONS.md) COT-001–024, FAM-014/017/018/019 ; [continuité Famille](../CONTINUITE_FAMILLE_NAXA.md).
- La V1 et les prompts historiques restent archivés. En cas de contradiction, V2.1 et décisions explicites priment. Aucun élargissement fonctionnel, commercial ou technique gratuit du périmètre.

## 2. État réel au point de départ
Le contrôle de l'arbre main et les lectures antérieures de sources montrent les coquilles Android Compose et React/PWA, non un TMS opérationnel. `apps/android/cotiz/src/main/java/cm/naxa/cotiz/MainActivity.kt` : écran de socle ; `OfflineQueue.kt` : DAO Room minimal sans cloisonnement complet ni synchronisation métier ; `apps/web/cotiz/src/main.tsx` : shell ; `public/sw.js` : cache statique générique. Des artefacts historiques de build Android sont présents dans le dépôt ; ni leur présence ni un build seul ne prouvent une recette métier actuelle. Aucune branche COTIZ spécifique identifiée dans la liste consultée. Aucune nouvelle CI, migration, recette ou livraison APK n'est effectuée par la présente création documentaire.

**Convention de statut :** 🟢 VERT = parcours COTIZ intégralement construit, réellement testé et prouvé pour son périmètre ; 🟡 JAUNE = candidat/partiel/non qualifié ; 🔴 ROUGE = non construit ou preuve absente ; [B] = activation bloquée par décision/avis juridique ou dépendance, à distinguer d'un échec. Une preuve documentaire n'est pas une preuve fonctionnelle. Les statuts de départ ci-dessous reflètent uniquement les preuves disponibles, et sont révisables sur preuve nouvelle.

| Niveau | Vert | Jaune | Rouge | Total |
|---|---:|---:|---:|---:|
| Documentation de cadrage (CDC, contradiction, capitalisation) | 3 | 0 | 0 | 3 |
| Lots fonctionnels de construction | 0 | 2 | 46 | 48 |
| Bulk 1 (sous-ensemble) | 0 | 2 | 12 | 14 |

Indicateur strict de conformité fonctionnelle : **0/48 lots prouvés verts**, soit 0 % sur ce registre ; ce n'est pas une estimation de lignes de code. Les deux jaunes correspondent aux coquilles et à la file minimale, pas à une intégration achevée. La documentation a avancé sans modification de la jauge métier.

## 3. Registre des 48 lots
Les identifiants sont repris sans création d'exigence. Sources et deltas détaillés dans l'audit de capitalisation. Le champ preuve est à compléter par SHA, URL de run et assertion/scénario réellement observé.
| Lot | Bulk | Sections CDC | Fonction | Donneur indicatif | État | Preuve COTIZ |
|---|---|---|---|---|---|---|
| 01 | B1 | 3, 27 | Inscription, connexion, récupération et CGU/PC | NAXA SERVICES + NAXA + WideMeet | 🔴 | Non fournie |
| 02 | B1 | 3, 29 | Session persistante, PIN local, biométrie et appareils | Socle commun + NAXA SERVICES | 🔴 | Non fournie |
| 03 | B1 | 3, 27 | Profil, avatar privé et préférences | NAXA SERVICES + GRILLAD + WideMeet | 🔴 | Non fournie |
| 04 | B1 | 3, 29 | Dossier KYC, documents, vérification et coche bleue | NAXA SERVICES + NAXA SECURITY + JOBLY | 🔴 | Non fournie |
| 05 | B1 | 3, 8, 15 | QR COTIZ ID et partage sélectif révocable | JOBLY + GRILLAD | 🔴 | Non fournie |
| 06 | B1 | 4, 5 | Organisations, affiliations et sélecteur multi-tontines | NAXA + ZIPPLE + BOOTIK | 🔴 | Non fournie |
| 07 | B1 | 4, 5 | Invitations, adhésions, nominations et mandats | NAXA + NAXA SERVICES + WideMeet | 🔴 | Non fournie |
| 08 | B1 | 4, 5, 28 | Approbation NAXA des tontines et partenaires | NAXA + LOYABLE | 🔴 | Non fournie |
| 09 | B1 | 4, 13, 28 | RBAC, permissions, séparation des tâches et audit | NAXA + ZIPPLE + socle + NAXA SECURITY | 🔴 | Non fournie |
| 10 | B2 | 6, 9 | Obligations et échéances, retards, relances | LOYABLE + CAMPUS237 (référence secondaire) | 🔴 | Non fournie |
| 11 | B2 | 6, 9 | Déclaration, justificatif et validation manuelle | LOYABLE + NAXA + NAXA SERVICES | 🔴 | Non fournie |
| 12 | B2 | 6, 9 | Rapprochement Mobile Money et déduplication | NAXA + BOOTIK + KIOSKO | 🔴 | Non fournie |
| 13 | B2 | 6, 24 | Reçu PDF et export privé par membre | GRILLAD + BOOTIK + NAXA | 🔴 | Non fournie |
| 14 | B2 | 4, 6, 7 | Cycles, parts multiples et obligations par part | COTIZ historique + V2.1 | 🔴 | Non fournie |
| 15 | B2 | 7 | Ordre fixe, négocié, conditionnel et attribution de tours | COTIZ historique + WideMeet (vote seulement) | 🔴 | Non fournie |
| 16 | B2 | 7 | Tirage aléatoire vérifiable et certificat | COTIZ ; WideMeet pour le rendu de PV | 🔴 | Non fournie |
| 17 | B3 | 8 | Discipline, pénalités et recours | LOYABLE + WideMeet + NAXA SECURITY | 🔴 | Non fournie |
| 18 | B3 | 8 | Score personnel Trust, score interne et partage | JOBLY + NAXA SECURITY (modèles seulement) | 🔴 | Non fournie |
| 19 | B3 | 8, 24 | Certificats de cycle et de participation | WideMeet + GRILLAD + CAMPUS237 (référence secondaire) | 🔴 | Non fournie |
| 20 | B2 | 9, 24 | Ledger, contrepassation et allocations | ZIPPLE + NAXA comptable | 🔴 | Non fournie |
| 21 | B2 | 9 | Trésorerie, écarts, rapprochement et clôture | ZIPPLE + GRILLAD + NAXA | 🔴 | Non fournie |
| 22 | B2 | 10 | Objectifs d'épargne documentaires | NAXA SERVICES + GRILLAD | 🔴 | Non fournie |
| 23 | B2 | 11 | Dossiers de prêts, échéanciers et garanties | LOYABLE + BOOTIK + ZIPPLE | 🔴 | Non fournie |
| 24 | B2 | 12 | Solidarité et aide confidentielle | COTIZ + LOYABLE (workflow dossier) | 🔴 | Non fournie |
| 25 | B3 | 13, 20 | Agenda, réunions, convocations, récurrence, présences | WideMeet + NAXA SERVICES | 🔴 | Non fournie |
| 26 | B3 | 13 | Vote, quorum, élections et résolutions | WideMeet | 🔴 | Non fournie |
| 27 | B3 | 13, 22, 24 | Compte rendu, procès-verbal, synthèse assistée | WideMeet + NAXA SERVICES | 🔴 | Non fournie |
| 28 | B3 | 14, 29 | Litiges, dossiers, médiation, signalement et appels | NAXA Support + NAXA SECURITY + LOYABLE | 🔴 | Non fournie |
| 29 | B4 | 15 | Annuaire public et filtres géographiques | NAXA + LOYABLE + JOBLY | 🔴 | Non fournie |
| 30 | B4 | 15 | Candidature, admission et Match | JOBLY + NAXA + BOOTIK | 🔴 | Non fournie |
| 31 | B4 | 5, 15, 25 | Fédération et consolidation multi-groupes | ZIPPLE + BOOTIK + NAXA HOTEL + NAXA | 🔴 | Non fournie |
| 32 | B4 | 19 | Chat privé, chat de groupe, réponses et mentions | WideMeet | 🔴 | Non fournie |
| 33 | B4 | 19, 16 | Médias privés, fichiers et messages vocaux | WideMeet + NAXA SERVICES | 🔴 | Non fournie |
| 34 | B4 | 16 | Statuts institutionnels 24 h | WideMeet + LOYABLE | 🔴 | Non fournie |
| 35 | B4 | 16, 17 | Vues qualifiées, visiteurs uniques et carrousel animé | JOBLY + LOYABLE + design-system | 🔴 | Non fournie |
| 36 | B4 | 18 | COTIZ Boost et campagnes sponsorisées | JOBLY + LOYABLE | 🔴 | Non fournie |
| 37 | B5 | 20 | Audio/vidéo groupe, salle d'attente, modération et partage écran | WideMeet + NAXA + NAXA SERVICES | 🔴 | Non fournie |
| 38 | B5 | 20, 22 | Enregistrement consenti et transcription | WideMeet + NAXA SERVICES | 🔴 | Non fournie |
| 39 | B5 | 21 | Notifications, centre interne, planification et rappels | Socle commun + NAXA SERVICES + NAXA | 🔴 | Non fournie |
| 40 | B5 | 21 | WhatsApp préparé et briefings | Socle commun | 🔴 | Non fournie |
| 41 | B5 | 22, 34 | IA assistive, anomalies, tableaux de bord et rapports | Socle assistant + NAXA + GRILLAD + BOOTIK | 🔴 | Non fournie |
| 42 | B1 | 23, 27 | FR/EN, thème, accessibilité, Fulfulde et voix | Socle commun + NAXA SERVICES + WideMeet + GRILLAD | 🔴 | Non fournie |
| 43 | B6 | 25 | Abonnements, droits, facturation, renouvellement | Socle billing-core + NAXA + ZIPPLE + NAXA SERVICES | 🔴 | Non fournie |
| 44 | B6 | 26 | Parrainage QR, code, lien, ledger de récompenses | GRILLAD + NAXA SERVICES + JOBLY + LOYABLE | 🔴 | Non fournie |
| 45 | B1 | 28 | Administration centrale, FAQ, support et livechat | NAXA + NAXA SERVICES + GRILLAD + NAXA SECURITY | 🔴 | Non fournie |
| 46 | B1 | 29, 30 | Stockage privé, audit, RLS, sauvegarde et restauration | NAXA + socle commun + NAXA SECURITY | 🔴 | Non fournie |
| 47 | B1 | 30.4 | Offline Android/Web, idempotence et conflits | COTIZ existant + socle + NAXA SERVICES + BOOTIK | 🟡 | DAO Room minimal ; aucun E2E |
| 48 | B1 | 27, 30–33 | Coquilles Android/PWA, design, tests et CI | COTIZ existant + socle + ZIPPLE + NAXA SERVICES + WideMeet | 🟡 | Coquilles Android/PWA ; aucun E2E |

## 4. Reprise prioritaire B1 — 14 lots
Audit documentaire précédent : parcours des 14 lots rapprochés des cahiers et continuités accessibles, y compris Campus237 V3.0 et le pack JOBLY de 135 pages (texte récupéré jusqu'à la dernière ligne). Les recherches ont couvert les principales versions et continuités retrouvées ; elles ne prouvent pas l'audit exhaustif de toute archive ou de tout historique. Les ZIP JOBLY ont été matérialisés, mais leur revue complète et l'identification vérifiée de toutes leurs continuités ne sont pas démontrées par les résultats disponibles. Ne pas inventer de preuve JOBLY de code. Les documents KIOSKO, NAXA HOTEL et CAMPUS237 sans continuité dédiée identifiée dans main sont complétés par les continuités communes.

| Donneur | Révision et référence | Brique / écart |
|---|---|---|
| NAXA SERVICES | [ab29e110 — NAXA_SERVICES_CONTINUITY_2026-11-21.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/ab29e110e49ee7939ae0928244a80fe167a285f5/docs/naxa-services/NAXA_SERVICES_CONTINUITY_2026-11-21.md) | Auth, coffre, photo privée, GPS ponctuel, offline ; preuve laboratoire ≠ KYC. |
| LOYABLE | [f8cce665 — LOYABLE_CONTINUITE.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/f8cce6655144c65ab0a87aeb92eb98703c52d0ee/docs/loyable/LOYABLE_CONTINUITE.md) | §27 : identité personnelle et memberships indépendants ; prioritaire pour 06/07, pas de création par bailleur dans COTIZ. |
| BOOTIK | [bd14ed67 — BOOTIK_CONTINUITE.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/bd14ed67fd18d5593b5a30903af548ad26f0dc1b/docs/BOOTIK_CONTINUITE.md) | Bulk 01 : cache par organisation/membre/site, accusé serveur, conflits et abandon explicite. |
| ZIPPLE | [e27e9e5a — CONTINUITE_ZIPPLE.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/e27e9e5a9b56fe507f1daa900e750daf8a1dc8fe/docs/apps/zipple/CONTINUITE_ZIPPLE.md) | N1 : Keystore/PIN et file scoped ; biométrie matérielle non démontrée dans cette recette historique. |
| NAXA SECURITY | [59badbe4 — NAXA_SECURITY_CONTINUITE_2026-11-22.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/59badbe48f9d125db3d8e130cc881546b5f25bd5/docs/naxa-security/NAXA_SECURITY_CONTINUITE_2026-11-22.md) | NS-29/30/31 : révocation, journal et fichiers privés ; aucun transfert de matériel de sécurité. |
| GRILLAD | [71dd4a1d — GRILLAD_CONTINUITE.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/71dd4a1d41a6578810a99ef6965b260df7125fdb/docs/grillad/GRILLAD_CONTINUITE.md) | Provisionnement et récupération ; ne pas importer OAuth/SSO ou essai étranger sans décision COTIZ. |
| WideMeet | [c426ecda — CONTINUITE_WIDEMEET.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/c426ecda12f4eef13e3043969fedea990296275e/docs/widemeet/CONTINUITE_WIDEMEET.md) | Inscription autonome et conditions ; organisation auto-créée incompatible avec approbation COTIZ. B5/B6 support et restauration, réserves média. |
| CAMPUS237 | [d2b2d6e9 — Cahier_des_charges_08_Campus237_V3.0.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/d2b2d6e955a8d349f25109cbfc8637217d2cb446/7%20famille%20naxa/Cahiers%20de%20charge/Cahier_des_charges_08_Campus237_V3.0.md) | §51 : RBAC, invitations et délégations, sync et tests ; référence documentaire, pas de preuve de portage. |
| KIOSKO | [d2b2d6e9 — 01-kiosko-360.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/d2b2d6e955a8d349f25109cbfc8637217d2cb446/7%20famille%20naxa/01-cahiers-des-charges/01-kiosko-360.md) | Isolation, hors ligne, support ; règles historiques d'inscription et SMS écartées. |
| NAXA HOTEL | [d2b2d6e9 — 07-naxa-hotel.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/d2b2d6e955a8d349f25109cbfc8637217d2cb446/7%20famille%20naxa/01-cahiers-des-charges/07-naxa-hotel.md) | Hiérarchie, QR et rôles ; aucun héritage automatique de droits parent. |
| NAXA historique | [Identité et cumul](https://github.com/audreymendomo23-netizen/NAXA/blob/main/docs/IDENTITE_UNIQUE_CUMUL_ESPACES_SPEC_E2E.md), [assistance](https://github.com/audreymendomo23-netizen/NAXA/blob/main/docs/ASSISTANCE_CLIENT_NAXA.md), [sauvegardes](https://github.com/audreymendomo23-netizen/NAXA/blob/main/docs/SAUVEGARDES_INDEPENDANTES.md), [E2E](https://github.com/audreymendomo23-netizen/NAXA/blob/main/docs/E2E_CONTINUITE.md) | Approbations d'affectations, contexte actif, cloisonnement, support et sauvegarde. Auth B00 comporte des réserves historiques ; dump SQL seul exclut Auth/Storage. |
| JOBLY | Pack_Documentaire_JOBLY_2026.pdf, 135 pages, document maître, dossier technique, cahier investisseur, documents spécialisés | ID/QR opaque et révocable, partage sélectif, KYC partenaire et journal ; aucun barème, portefeuille ou permission carrière importés. |

### 4.1 Critères discriminants B1
| Lot | Recettes minimales à rattacher au §33, sans élargir le CDC |
|---|---|
| 01 | Inscription gratuite sans CNI, vérification séparée, login/recovery et CGU/PC ; compte non vérifié limité aux surfaces publiques ; refus direct API des actions privées (KYC-01–03). |
| 02 | Session persistante selon choix, verrou local distinct de l'Auth, biométrie système, nouvel appareil, révocation et limitation de tentatives ; seuils historiques non figés (SEC-11/12). |
| 03 | Profil et préférences, séparation avatar public facultatif et portrait de vérification, permissions de modification, aucune fuite de justificatif. |
| 04 | Dossier privé CNI recto/verso, photo, adresse, plan, GPS ponctuel avec alternative ; décision humaine, complément, refus, recours, expiration, audit d'accès ; activation réelle conditionnée à O-01 et aux procédures approuvées (KYC-04–10). |
| 05 | QR opaque, portée/expiration/révocation et consentement ; aucune CNI, adresse ou position exacte dans le QR ou les réponses publiques. |
| 06 | Identité unique au sein de COTIZ, deux tontines et deux rôles distincts, changement de contexte, révocation indépendante, refus croisé (GRP-07, ORG-03/04). |
| 07 | Invitation nouveau/existant, vérification obligatoire, acceptation règlement/adhésion/mandat distincte, rejet replay/doublon, nomination/révocation historisée (GRP-05/06/08/10). |
| 08 | Organisateur vérifié et habilité, dossier de création, contrôle NAXA explicite, partenaire intégré par NAXA uniquement, états et motifs distincts, aucune publication avant approbation (GRP-01–04, ORG-01/02/05/06). |
| 09 | Rôles personnalisés selon CDC, moindre privilège, incompatibilités, séparation des tâches, contrôle serveur et audit, refus direct RLS/API même en falsifiant le contexte (SEC-01/03/04/09/10). |
| 42 | FR/EN interface selon §23 et §27 ; thème, accessibilité, réduction des animations. Fulfulde prioritaire pour la voix, sans annoncer de couverture ASR/TTS avant qualification B5. |
| 45 | FAQ, support/Livechat et console centrale selon habilitation ; agent non affecté refusé, accès limité, mutations auditées ; aucun accès global aux conversations, KYC ou opérations financières. |
| 46 | Stockage privé isolé, URL temporaires, audit append-only, secrets serveur, backup/restore réellement vérifié, refus inter-app/inter-groupe et révocation ; pas de dump SQL présenté comme sauvegarde complète (SEC-01–08). |
| 47 | File persistante scoped compte/groupe/appareil, rejeu idempotent, réponse perdue, conflit, droits réévalués et séparation caches après logout ; aucune confirmation financière offline (FIN-05). |
| 48 | Android Kotlin/Compose et Web/PWA distincts, parcours réels, routes privées gardées, adaptation responsive, installation et cache sans fuite, CI exact SHA ; supprimer les textes de démonstration des surfaces commerciales. |
 
## 5. Ordre des bulks et portes
| Bulk | Lots | Porte de sortie | État initial |
|---|---|---|---|
| B1 identité, fondations | 01–09,42,45–48 | Auth/KYC/permissions/stockage/offline/navigation qualifiés | 🟡 |
| B2 TMS, finance documentaire | 10–16,20–24 | Cycle complet, registre, tirage reproductible, clôture, aucune garde de fonds | 🔴 |
| B3 gouvernance et réputation | 17–19,25–28 | Quorum, votes, PV, litiges, score explicable et recours | 🔴 |
| B4 réseau et social | 29–36 | Annuaire, fédération, chat, statuts 24h, vues/Boost distincts | 🔴 |
| B5 réunion, IA, communication | 37–41 | Média réel, consentement, notifications, IA assistive, langues qualifiées | 🔴 |
| B6 commercial et qualification | 43–44 + requalification globale | Abonnements groupe/effectif, parrainage, tests intégrés et go/no-go | 🔴 |

Préparer les lots indépendants et lancer leurs recettes en parallèle lorsque les prérequis sont disponibles. Ne pas activer les dépendances d'une porte non qualifiée. Les portes ne modifient ni J0–J8 ni les critères §33. Les cinq moteurs spécifiques restent cycles/parts, tours, tirage vérifiable, Trust et solidarité.

## 6. Contraintes permanentes et contradictions à préserver
- Périmètre V2.1 strict. Réutiliser par adaptateur/extraction ciblée, ne jamais modifier les donneurs ou fusionner leurs branches en masse.
- Compte individuel gratuit ; non vérifié = consultation publique, aucune adhésion/candidature/cotisation/chat privé/création. Coche bleue gratuite, distincte de l'habilitation organisateur et de l'approbation de chaque tontine. Partenariat institutionnel intégré par NAXA.
- Compte unique dans COTIZ uniquement. Administration dédiée, MFA pour agents habilités, cloisonnement serveur/RLS et droits révocables. Pas de secrets en clair, données personnelles réelles ou clé privilégiée dans APK/PWA/dépôt.
- GPS de domicile et CNI privés, aucune réutilisation pour Discover ; position de recherche distincte. O-01 à O-24 restent ouverts. Aucune activation réelle KYC disproportionnée ni traitement financier réglementé avant validation requise.
- Paiements métier documentaires : déclaration ≠ confirmation, pas de garde/transfert de fonds par COTIZ, pas de PIN/OTP Mobile Money ni lecture SMS automatique. Les paiements d'abonnements restent distincts.
- Barème §25 groupe/effectif, mensuel/annuel et 15 % annuel ; ne pas importer 3/6 mois, tarifs ou récompenses d'autres apps. Seuils offline 7/14 jours et plafonds historiques d'appareils à ne pas figer sans validation.
- Statuts uniquement institutionnels, 24h, visibles aux utilisateurs inscrits ; popularité organique, Boost sponsorisé et Trust séparés. Aucune décision sensible autonome de l'IA.
- Sans migration Production, publication APK ni déploiement sans autorisation explicite distincte ; sans frais non approuvés.

## 7. Méthode obligatoire de chaque passe
1. Lire AGENTS, CDC, continuité et HEAD ; inventorier les écarts et préserver les preuves antérieures.
2. Pour chaque échec : collecter résultat/log exact, hypothèses et probabilités qualitatives motivées, chercher une observation qui les réfute, isoler la cause racine avant correction. Ne jamais affaiblir une assertion pour obtenir le vert.
3. Développer en bulk les exigences non vertes indépendantes ; réutiliser l'existant après revue de dépendances. Lancer simultanément les recettes techniques, métier, interactions, négatifs et non-régression applicables ; corriger puis relancer les échecs sur le SHA corrigé dans les limites de la session et des autorisations.
4. Qualifier le backend de test isolé, SQL/RLS et Storage, API avec vrais comptes synthétiques, Android natif instrumenté et Web/PWA Playwright/Chromium. Tester concurrence, rejouabilité, perte réseau, révocation et changement de groupe. Les tests simulés ne prouvent pas un fournisseur externe ou un appareil physique.
5. Actualiser cette continuité après chaque passe : avant/après en nombres de lots V/J/R, pourcentage strict V/48 et V/bulk, SHA exact, tests exécutés et résultats, écarts, corrections, décisions ouvertes et prochain objectif. Aucun changement de statut sans preuve. Une passe de développement vise un impact mesurable ; un blocage réel doit être nommé, sans faux vert.

## 8. Registre initial des preuves et blocages
| Objet | Résultat |
|---|---|
| Audit documentaire V1/V2.1 et capitalisation | Documents de référence présents sur main |
| Audit B1 précédent | Correspondances documentaires sur les 14 lots ; exhaustivité de toutes archives/historiques non démontrée |
| État Android/Web | Coquilles et DAO repérés/lus ; aucun parcours B1 complet prouvé |
| CI COTIZ | Aucun run COTIZ vérifié dans cette passe ; aucun résultat inventé |
| RLS, stockage, restauration, KYC | Non qualifiés sur COTIZ ; réserves O-01–24 |
| Production | Aucun changement, migration ou déploiement dans cette passe |

### Journal — 29 novembre 2026
Création du document de continuité, initialisation des 48 lots, des 14 critères B1, du registre de preuves et des contraintes de reprise. Base fonctionnelle inchangée (0 lot vert). Prochaine action de construction : vérifier les dépendances donneuses exactes et créer les contrats B1 isolés, puis qualifier les parcours selon §33. Aucun code ni donnée métier modifiés par cette opération documentaire.

## 9. Reprise officielle et protocole maître — 29 novembre 2026
**Références de reprise obligatoires :**
- [Prompt maître COTIZ](COTIZ_PROMPT_MAITRE_EXECUTION.md), commit a9644ce48bf10f9caf830a0c7d3bc7f7a02e2676 ; [AGENTS.md](../../AGENTS.md), c8ba0a0d811fbb386bac268764e5be75af3f931c.
- [Historique cumulatif des passes B1](COTIZ_CONTINUITE_B1_HISTORIQUE_2026-11-29.md), commit a1c989c02b110a6019a3ca59a79ac46e04f186f9. Les mentions « dépôt inchangé » décrivent les passes historiques, non la présente reprise.
- [Candidat versionné B1](b1/candidat-2026-11-29/), commit 89e97a66a4a1c121c2cbb0e01bf40c7239335cd3 : 30 fichiers Android, Web/PWA, SQL, gateway, recette et preuve. Empreintes Git des 30 contenus locaux contrôlées avant création de l'arbre ; diff du commit limité au répertoire candidat, ref main vérifiée après mise à jour. Ce répertoire conserve un overlay, pas une intégration active aux chemins apps/ ; les composants communs restent aux chemins monorepo existants. Pas de remplacement des coquilles actives ni de déploiement implicite autorisé ; avant promotion, réconcilier les fichiers, vérifier les déclencheurs CI/Cloudflare et qualifier le banc isolé. Ne jamais exécuter automatiquement les SQL archivés sur la production.

### 9.1 Avancement mesuré
Départ : 0/14 lots B1 strictement verts, 14 partiels sur l'overlay local ; 0/48 strictement verts au global. Avant cette passe, 59/59 interactions HTTP simulées et 14/14 tests SQL correctifs historiques. Après : 30 fichiers candidats versionnés (contre zéro fichier de cet overlay versionné au départ), 69/69 interactions HTTP simulées, dont 10 cas supplémentaires ; 12/12 scénarios SQL de non-régression rejoués sur le backend hébergé. Les résultats historiques et les relances ne sont pas additionnés comme scénarios uniques.
- Corrections transverses de la présente passe : la passerelle expose exclusivement des erreurs SQL allowlistées conflict/capacity_exceeded/invalid_capacity en HTTP 409, sans détails internes ; contrôle du sujet et de l'UUID de session, validation appareil avant Auth, rejet des payloads non objets ; les clients candidats interprètent le conflit, Android marque l'événement conflict, Web utilise la gestion existante ; cohérence action/groupe du brouillon à l'enqueue et au replay, garde de rafraîchissement Web après déconnexion. Ces corrections sont dans l'overlay versionné, non déployées. Syntaxe TSX et typage strict des modules autonomes/gateway contrôlés localement, pas de build complet.
- Preuves : [campagne HTTP élargie](b1/candidat-2026-11-29/preuves/gateway-expanded-results.json), [script](b1/candidat-2026-11-29/preuves/gateway-expanded.cjs), [typage autonome](b1/candidat-2026-11-29/preuves/strict-typecheck.log). Les 69 contrôles HTTP utilisent le code candidat et un fournisseur simulé, pas la chaîne UI/Auth/SQL réelle.
- Base FAMILLE-NAXA : quatre migrations confirmées (20261129135912 cotiz_b1_foundation ; 20261129140036 cotiz_b1_extension ; 20261129140045 cotiz_b1_private_storage ; 20261129143320 cotiz_b1_capacity_and_suspended_history), 20/20 tables RLS, trigger capacité actif, aucune Edge Function COTIZ identifiée. Aucun nouveau DDL ni déploiement.
- Rejeu SQL groupé avec identités/sessions fictives et sous-transactions annulées : R01 profil, R02 appareils/révocation, R03 QR sélectif/révocation, R04 brouillon KYC vide/refus, R05 invitation/mandat, R06 candidature, R07 habilitation/AAL déclaré, R08 approbation/activation, R09 assistance, R10 idempotence/audit, R11 affiliation/isolation, R12 plafond/suspension. Marqueurs R01_PASS_ROLLED_BACK à R12_PASS_ROLLED_BACK observés, 12/12. Aucun vrai jeton Auth, challenge MFA ni pièce KYC ; fixtures non conservées. Postvol : zéro profil, groupe, membership, appareil, agent, KYC, audit, reçu et fichier Storage. Les scénarios SQL ne sont pas les mêmes appels que les interactions HTTP simulées.

### 9.2 Registre B1 courant (distinct du registre initial §3)
| Lot | Qualification stricte | Acquis actuels / manque discriminant |
|---|---|---|
| 01 | JAUNE | HTTP simulé ; vraie inscription/phone vérifié/récupération de bout en bout et consentements réels non prouvés. |
| 02 | JAUNE | RPC révocation et erreurs de session vérifiées ; PIN, biométrie, verrou et vraie session multi-appareils non qualifiés. |
| 03 | JAUNE | R01 préférences et nom ; avatar privé et UI intégrée non qualifiés. |
| 04 | JAUNE/BLOQUÉ | R04 dossier vide et refus ; KYC réel interdit, décision humaine complète, pièces synthétiques isolées, rétention et GPS/alternative à qualifier. |
| 05 | JAUNE | R03 partage/révocation ; rendu/scan réel et expiration à qualifier. |
| 06 | JAUNE | R11/R12 appartenance, affiliation et séparation historique ; UI multi-groupe et portée de l'historique suspendu à confirmer. |
| 07 | JAUNE | R05/R06/R12 adhésion/mandat/plafond ; liens/QR invitation, rôles personnalisés, délégations, vraie concurrence à terminer/qualifier. |
| 08 | JAUNE | R07/R08 approbation distincte ; dossier partenaire et véritables preuves MFA/compléments à terminer. |
| 09 | JAUNE | SQL séparation partielle et audit ; matrice exhaustive permissions et incompatibilités non fermée. |
| 42 | JAUNE | FR/EN, préférences et réduction d'animation candidates ; couverture UI/accessibilité non démontrée ; voix selon B5. |
| 45 | JAUNE | R09 assistance ; FAQ et Livechat/support central intégré à terminer/qualifier. |
| 46 | JAUNE | RLS/stockage privé et quatre migrations ; vrais liens temporaires et restauration complète non prouvés. |
| 47 | JAUNE | R10 et M15 historiques, conflits HTTP corrigés ; file client/Room/IndexedDB, reprise réseau et conflits réels non qualifiés. |
| 48 | JAUNE | Overlay Android/PWA versionné ; intégration active, compilation, navigation Chromium/Android et CI exact SHA non démontrées. |

### 9.3 Portes et blockers
Construction : partielle, 14 lots candidats sur 14, 0 intégralement qualifié ; migrations existantes : 4/4 vert sur cible hébergée autorisée antérieurement ; E2E applicatif : bloqué ; E2E technique : partiel ; E2E métier : partiel (HTTP simulé + RPC réels non reliés) ; non-régression ciblée : verte dans ses périmètres, CI complète non prouvée. Dénominateurs inchangés : B1 0/14 strictement verts, global 0/48. Pas de B2.
Le réseau du conteneur ne résout pas github.com et npm cache incomplet ; Gradle/SDK Android absents, restriction Chromium historique inchangée et pas de véritable gateway/GoTrue/Storage intégrés ni banc de restauration. Aucune tentative de contournement. Les sources sont désormais récupérables depuis GitHub et le prompt impose de reprendre sans refaire les acquis. Pour fermer B1 : obtenir un environnement isolé autorisé avec dépendances et SDK ; intégrer l'overlay avec garde anti-déploiement, terminer les exigences manquantes (priorités 01/04/07/09/46/47), lancer P3/P4/P5 en bulk, corriger et prouver les six portes. Aucun déploiement applicatif, collecte KYC, nouvelle migration, coût ou autre bulk engagé par la présente passe ; commits documentaires/candidats marqués skip ci, aucune CI déclenchée manuellement ni succès CI revendiqué.


## 10. Passe de fermeture B1 — qualification intégrée et restauration (29 novembre 2026)
### 10.1 Exécution, corrections et preuves
Périmètre exclusivement B1 ; aucun déploiement, nouvelle migration hébergée, publication APK, collecte réelle KYC ou engagement B2. Les applications actives sous apps/ ne sont pas remplacées : le candidat versionné est copié dans un runner jetable par qualification/prepare.sh. Les résultats ci-dessous remplacent les anciens blocages d'environnement de §9.3 dans leur périmètre précis.
- [ea04870](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/ea048700a8c60452aaba8bd046453b57bcbcfeea) : protections hors ligne Web/Android (enveloppe membre/groupe/action/version, AES-GCM, refus des portées invalides, conflit bloquant et abandon contrôlé, cache statique), commandes invitations/mandats Android, verrou/session native, recettes. 69/69 HTTP simulés, 23/23 contrôles Web/cache avec WebCrypto réel mais IndexedDB/cache simulés, 12/12 assertions Kotlin JVM de politique de portée (preuve locale historique, distincte du build Android).
- CI dédiée COTIZ : [.github/workflows/cotiz-b1-isolated-qualification.yml](../../.github/workflows/cotiz-b1-isolated-qualification.yml). Trois jobs indépendants, aucun déploiement. [Run 46276698181](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46276698181) : contrats verts, build Web vert, 10/10 E2E Web/GoTrue/Edge/PostgREST/PostgreSQL/Chromium local réel. Android échec avant compilation (sdkmanager absent). [e30940f](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/e30940f3e3dd5a4159f36011b45afa433cd12286) / run 46276800282 : action setup-android demande le package obsolète tools ; échec d'installation. [3ae95cd](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/3ae95cdd536f90d9f92a4a9b7e19ad6b58a02b11) / run 46276973923 : SDK préinstallé détecté, compilation atteint MainActivity, défaut de contexte Compose (ColumnScope au lieu de Context/FragmentActivity). Correction par this@MainActivity et extension des recettes navigateur dans [673f67f](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/673f67fc2a68f4a2bfb5bb6f624faff7e8112d19).
- **[Run 46277636449](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46277636449), SHA 673f67fc2a68f4a2bfb5bb6f624faff7e8112d19 : les trois jobs sont SUCCESS.** Contrats [141392383176](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46277636449/job/141392383176) : 69/69 HTTP simulés + 23/23 Web/cache, typage strict autonome ; artefact 15316398860. Web [141392383438](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46277636449/job/141392383438) : build Vite, quatre migrations sur Supabase local, 17/17 scénarios intégrés réels, artefact 15316773443. Android [141392383509](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46277636449/job/141392383509) : assembleDebug/testDebugUnitTest, compilation instrumentation, 1 test de navigation Compose (connexion, inscription, langue) sur émulateur API 35, SUCCESS, artefact 15316818243. Pas de preuve d'authentification native par cette campagne ; pas de publication.
- Scénarios Web réels E01–E17 : inscription UI, profil persistant, verrou KYC, TOTP administratif, approbation/activation, concurrence admission (1 succès/1 refus 409), révocation QR, reconnexion et groupe UI, refus REST direct, zéro objet KYC, QR rendu/décodé/révoqué, coffre navigateur et refresh, IndexedDB réel et ACK après perte réseau, conflit/version/abandon, mandat et cloisonnement, assistance et clôture, cache/PWA shell hors ligne. Certains parcours sont appels API dans le même banc, pas tous des interactions UI. Identité bleue et téléphone vérifié injectés dans des fixtures, CGU synthétiques, collecte KYC verrouillée ; ne pas déclarer procédures réelles qualifiées.
- Lot 46 : [147f406](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/147f40680d37cd7fc018f74dd6ecca0bb8c9a6c7) ajout de [la recette de restauration SQL isolée](b1/qualification-restore/restore.sh) et chiffrement [AES-GCM/manifest](b1/qualification-restore/restore.sh.cjs). Run 46277892604 : client 17 indisponible apt, pas de défaut de restauration prouvé. [2b685f5](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/2b685f54e595ef6610ebf570bc1637c93e18414f) : réemploi du client dans l'image PostgreSQL 17 et garde locale adaptée à Docker. **[Run 46278016760](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278016760), job 141393584139 SUCCESS** : marqueurs COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS et COTIZ_SQL_RESTORE_PASS_20_TABLES. Vingt tables exportées uniquement COTIZ, copie chiffrée avec clé de laboratoire éphémère, rejet altération manifeste/archive, restauration avec FK actives avant trigger capacité, digest identique 20/20 avant révocation, historique suspendu/audit conservés, accès et QR anciens invalidés, RLS et ACL revérifiées ; aucun dump publié. Auth fixture minimal et configuration Storage reconstituée, pas de sauvegarde/restauration des véritables identités GoTrue ou octets Storage ; procédure opérationnelle, rétention, gestion des clés hors laboratoire restent à traiter.
- [eb64152](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/eb64152d6553a01fec96992431534aee73182c3a) ajout d'un [banc Android–Supabase local réel](b1/qualification-native-live/) ; réutilisation du SDK, du bootstrap Supabase et de la TLS debug uniquement de la famille/CI COTIZ. [Run 46278239740](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278239740) lancé, en cours au contrôle. Recette native inscription, profil, KYC brouillon vide, reconnexion et révocation ; assertions DB post-test. Aucun succès anticipé.

### 10.2 Registre B1 différentiel (strict, 14 lots)
| Lot | Acquis nouveaux | Écart restant / état strict |
|---|---|---|
| 01 | inscription/reconnexion Web avec vrai GoTrue local | récupération complète, preuve téléphone, CGU officielles, native réelle en cours — JAUNE |
| 02 | coffre Web réel/refresh, révocation backend, build Android | biométrie matérielle/PIN natif et multi-appareils de bout en bout — JAUNE |
| 03 | UI profil Web persisté | avatar privé et profil natif intégré en cours — JAUNE |
| 04 | verrou KYC testé et brouillon vide | dossier natif, scanner, procédure humaine, rétention et arbitrages légaux — JAUNE/BLOQUÉ |
| 05 | QR Web réellement décodé, résolu et révoqué | Android rendu/scan, expiration et attributs complets — JAUNE |
| 06 | groupe UI et appartenance cloisonnée | espace partenaire complet, historique suspendu définitif — JAUNE |
| 07 | concurrence réelle, mandats et cloisonnement | lien/QR d'invitation, rôles personnalisés et délégation — JAUNE |
| 08 | approbation réelle et MFA TOTP | dossier partenaire, complément et parcours administratifs complets — JAUNE |
| 09 | refus REST réel, RLS, mandat isolé | matrice RBAC exhaustive et séparation des tâches — JAUNE |
| 42 | navigation FR/EN native | couverture intégrale FR/EN, thème et accessibilité — JAUNE |
| 45 | thread support réel | raccordement central NAXA et FAQ complètes — JAUNE |
| 46 | quatre migrations rejouées, restauration SQL chiffrée 20/20 | restauration Auth/Storage octets, liens privés temporaires et clés opérationnelles — JAUNE |
| 47 | IndexedDB réel, perte réseau/rejeu/conflit/cache | Room et reprise native réelles, cas UI restants — JAUNE |
| 48 | build Web et debug Android, Chromium et Compose réels, CI 3/3 | intégration aux chemins actifs et navigation exhaustive, build release — JAUNE |

### 10.3 Portes et prochain objectif
P1 partiel ; P2 4/4 acquises et rejouées en local ; P3 partiel (builds et navigation prouvés, mais couverture incomplète) ; P4 partiel (HTTP, SQL/RLS, E2E Web et restauration SQL prouvés) ; P5 partiel (17/17 dans leur périmètre) ; P6 CI dédiée 3/3 sur SHA 673f67f et restauration 1/1 sur SHA 2b685f5, mais non-régression exhaustive non prouvée. Avant/après : 10→17 scénarios Web intégrés verts, compilation Android échec→succès, navigation native 0→1, restauration SQL non exécutée→20/20 tables ; 0/14→0/14 lots strictement verts, 0/48 global. Ne pas déduire le vert B1 d'une CI verte. Priorités : résultat native-live et corrections par contradiction ; récupération/identité, invitation/RBAC, KYC candidat sous verrou, restauration Auth/Storage et intégration active sans déploiement implicite ; relancer les suites affectées en bulk. Aucun B2.


## 11. Poursuite de la fermeture B1 — invitations et authentification native
- Construction complémentaire du lot 07 : [afc18fb](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/afc18fb4dc04438a6a23ba0f76ef293168ec1ede) puis [ecbf543](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/ecbf5430e40480b88523fa3bb79ea852acb65bac), sources Web/Android et passerelle dans l'overlay. Nouvelle migration candidate [invitation-links.sql](b1/candidat-2026-11-29/docs/cotiz/b1/invitation-links.sql) : liens/QR à usage unique, jeton 256 bits généré localement, seul son hash transmis au RPC et stocké, consentement explicite au règlement versionné, vérification COTIZ préalable, rôle de l'émetteur, capacité transactionnelle, expiration, révocation, idempotence et audit. Pas de réutilisation d'un lien consommé. QR et lien Web encodés localement ; fragment retiré de l'URL, code conservé en mémoire. Android génère QR/code ; URL officielle configurable, app link/scan intégré non qualifiés. Durée candidate 1 heure dans les clients (maximum serveur 24 h) réutilisant le modèle QR existant, non décision commerciale définitive. 5e migration exclusivement candidate/local CI, aucune application au Supabase hébergé ; quatre migrations historiques restent appliquées.
- [Run 46278743959](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278743959) sur ecbf543 : contrats verts, job Web élargi à E18/E19 (concurrence, idempotence, droits, consentement, révocation, expiry et lien Web QR décodé/accepté), Android en cours au dernier contrôle. Ne pas considérer ces deux nouveaux scénarios acquis avant conclusion.
- Native-live run 46278239740 (eb64152) : **échec** du test instrumenté. Rapport XML artefact 15317440693, B1NativeLiveTest.kt:19, attente de "Connexion" après inscription/profil/brouillon puis déconnexion. Contradiction : le test a franchi l'inscription réelle et les écrans précédents, le transport et la compilation ne sont donc pas la cause de cet échec précis ; MainActivity conserve registering=true après inscription et logout. [b19af3f](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/b19af3fd0ab4f14aa5b3003136cd9fff8d08cb90) réinitialise registering/acceptedTerms/fullName à la connexion et à la déconnexion, enrichit les messages d'assertion, attend la révocation asynchrone côté DB avant assertion. Native-live applique les cinq migrations dans le banc jetable, aucune migration hébergée.
- Relances parallèles sur SHA b19af3fd0ab4f14aa5b3003136cd9fff8d08cb90 : [46278875400 Android réel](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278875400) et [46278875520 qualification isolée](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278875520), en cours au contrôle. Les résultats 3/3 CI sur 673f67f, 17/17 E2E Web et restauration 20/20 sur 2b685f5 sont des acquis historiques exacts, pas une qualification anticipée du nouveau SHA.
- B1 strict 0/14 lots, tous partiels ; progression mesurable sur la couverture et les chaînes réelles, pas de pourcentage métier déduit des tests. Restent notamment récupération et preuve téléphone, dossier KYC natif sous verrou, permissions fines/mandats personnalisés, dossiers partenaires, avatars et restauration Auth/Storage, navigation exhaustive et intégration active sans déploiement implicite. Aucun B2, aucune collecte réelle KYC ni déploiement. 


## 12. Résultats terminaux des relances B1 — 29 novembre 2026
Contrôle des trois campagnes précédemment en cours : 7/7 jobs SUCCESS, aucun échec ni attente. [46278743959](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278743959) sur ecbf543 : 3/3, Web job 141395889561, 19/19 (artefact 15316464184). [46278875520](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278875520) sur b19af3f : 3/3, contrats 69/69 HTTP simulés + 23/23 Web/cache (job 141396271806, artefact 15317241116), Web intégré 19/19 (job 141396271477, artefact 15317138515), Android build et 1/1 navigation native (job 141396271655, artefact 15317525610). [46278875400](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46278875400) sur b19af3f : 1/1 job SUCCESS, test instrumenté natif 1/1, marqueur COTIZ_NATIVE_REAL_AUTH_PROFILE_DRAFT_RELOGIN_PASS dans journal 141396271071, artefact 15317406901. Les assertions post-test DB ont confirmé persistance du profil, brouillon KYC vide unique, sessions révoquées et absence de fichiers KYC/avatar. Les cinq migrations candidates ont été exécutées dans le banc local, quatre seulement restent appliquées sur le Supabase hébergé selon le dernier contrôle historique (pas de nouveau contrôle distant ni DDL durant cette passe). E18/E19 prouvent liens à usage unique, confidentialité du jeton côté stockage/registre RPC, vérification préalable, consentement/version, concurrence, révocation, rejet d'une échéance invalide, QR Web décodé et acceptation depuis navigateur. Le défaut de navigation après logout natif est corrigé et qualifié. Ne pas additionner les relances des mêmes scénarios comme recettes uniques.
Progression : E2E Web 17→19, E2E natif connecté échec→succès, campagnes en cours→7/7 vertes. La restauration SQL 20/20 demeure acquise sur 2b685f5, sans prétendre couvrir la nouvelle 21e table candidate, Auth et objets Storage. B1 strict reste 0/14 lots entièrement qualifiés ; récupération sécurisée et preuve téléphone, PIN/biométrie native et synchronisation Room réelle, KYC légal sous verrou, avatars, permissions fines et rôles personnalisés, dossiers partenaires, intégration support central, couverture UI/accessibilité exhaustive, restauration intégrale et promotion vers apps/ restent ouverts. Contrôle uniquement et mise à jour documentaire ; aucun développement, nouvelle recette, déploiement ni B2 dans cette passe.


## 13. Application du prompt maître — sécurité native, restauration, KYC candidat et préférences
Périmètre B1 exclusivement, état initial strict 0/14 lots. Relecture AGENTS.md, CDC V2.1, prompt maître et continuité §12. Réutilisation du modèle ZIPPLE LocalAccessPin.kt (HMAC membre et refus biométrique pendant verrouillage) et ScopedDraftVault (Keystore AES-GCM) ; conservation des politiques PIN configurables, pas de décision définitive sur la longueur/tentatives. Écart discriminant identifié : rememberedAfterGate testait seulement le lockout et l'appartenance de la session, sans preuve de déverrouillage fraîche. Correction à la source, et non simple garde UI.
- [023cb5b](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/023cb5bd37941567677f74cba5c5dab1e4d78542) : permis mémoire unique, lié au membre et à une fenêtre technique de 15 secondes (choix candidat), consommé à toute tentative de lecture et invalidé sur échec/changement/oubli ; preuve biométrique par CryptoObject et opération Keystore avec authentification par usage, refus si lockout, aucun stockage biométrique. Refus de preuve absente/réutilisée/autre membre, persistance du verrouillage testés. Pas de preuve d'une empreinte matérielle réussie. DraftSync : instance Room injectable par nom pour test isolé, sender injectable uniquement au niveau interne, chemin produit CotizApi inchangé, ACK contrôlé avant effacement.
- [Run 46282866544](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46282866544), SHA 023cb5b : 3/3 SUCCESS. Job contrats 141408780889, 69/69 HTTP simulés et 23/23 Web/cache (artefact 15318218944). Job Web 141408780746, 19/19 intégrés (artefact 15318504393). Job Android 141408780912 : build SUCCESS et 4/4 tests instrumentés API 35 (contre 1/1 avant), artefact 15318449614 : navigation, PIN/permission à usage unique et lockout, coffre AES-GCM réel avec rejet de scope étranger et altération, Room réel persistant après réouverture, reprise/refus/conflit/ACK avec fournisseur simulé. Les tests de politique utilisent des PIN synthétiques et des valeurs de laboratoire, pas un arbitrage de politique produit.
- Restauration lot 46 : [run 46282866527](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46282866527), job 141408780448 SUCCESS sur 023cb5b. Marqueurs COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS et COTIZ_SQL_RESTORE_PASS_21_TABLES ; 20→21 tables candidates, toutes les relations COTIZ restaurées, digests comparés, liens non utilisés révoqués, audit/historique/RLS préservés. Pas de sauvegarde d'objets Storage ni de véritables identités GoTrue. Aucun dump réel ni clé exportés.
- [2bc2429](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/2bc242989f7ac0300d95a396e0927c5d6e6ebb23) : adaptation native du KycEditor Web, consultation et décisions administratives sous contrôle du motif, édition adresse/repère/consentement, choix des pièces borné à 5 MiB et MIME prévu, soumission/recours. Deux flags build false par défaut (collecte et upload) en plus des verrous et scanner côté serveur ; aucune autorisation réglementaire ni réelle collecte. Ajout des préférences thème système/clair/sombre, locale et réduction de mouvement (persistance via RPC existant, couverture accessibilité incomplète) ; clôture du Livechat Android par support_close. [Run 46283037546](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46283037546) lancé, contrats SUCCESS ; Web et Android en cours lors du premier contrôle. Le test B1KycLockTest exige absence de commande de collecte/revue lorsque désactivé ; chemin KYC actif non qualifié et non autorisé.
- [3b4e2a9](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/3b4e2a953970198c544b5e1319f432d231fc7e11) : B1NativeRoomLiveTest dans le banc isolé Android/TLS/GoTrue/Edge/Postgres ; fixture phone/identité vérifiés synthétiquement uniquement en CI, persistance Room, port local indisponible, rejeu ACK réel, conflit 409 version, abandon et état serveur vérifié, reçu unique et révocation logout. [Run 46283180958](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46283180958) lancé, en cours ; ne pas anticiper son résultat.

### 13.1 Progression et portes
Restauration SQL 20/20 historique→21/21 candidat ; Android instrumenté 1→4 tests verts ; contrat Web 19/19 sans régression sur 023cb5b. Les changements suivants sont candidats, leurs recettes sont lancées mais non toutes terminées. B1 strict 0/14 lots complets ; aucun lot déclaré intégralement vert sur une preuve partielle. P1 partiel ; P2 cinq migrations candidates local CI, quatre historiques hébergées (pas de mutation distante) ; P3/P4/P5 partiels ; P6 3/3 sur 023cb5b + restauration séparée 1/1, campagne 2bc2429 et native-live 3b4e2a9 encore à consolider. Restent notamment récupération complète et preuve téléphone, succès biométrique matériel, KYC réglementaire/scan/stockage réel, avatar privé, permissions fines/délégations, partenaires, support central, couverture UI/FR/EN/accessibilité, Auth/Storage restauration intégrale, intégration active. Le candidat est toujours isolé dans docs/cotiz/b1/candidat-2026-11-29 et ne constitue pas une promotion vers apps/. Aucune migration Supabase hébergée, déploiement, publication APK, collecte KYC réelle ni B2.
