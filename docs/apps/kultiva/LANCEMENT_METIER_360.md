# AGRICOLTE — Matrice de lancement métier et couverture CDC V0.5
Date : 09/12/2026. Référence code cbf7c0e8. Démarrage = premier comportement métier ou dossier typé persistant; ne vaut pas fonctionnalité achevée. Couverture de chantier ≠ couverture complète des exigences. Les dossiers locaux ne confèrent aucun effet externe, droit, paiement ou résultat scientifique. Les composantes purement techniques et scientifiques encore absentes sont explicitement signalées. Les extensions ACA/COACH/LAB/EXP sont des plages d'exigences, les libellés détaillés restent ceux du CDC et extensions; la correspondance ci-dessous est un repère de travail, pas une recette de chaque ID.

## 48 nouveaux dossiers typés
| Domaine | Onglet | IDs associés |
|---|---|---|
| Foncier et sites | farm | FARM-01, COACH-03 |
| Variétés et semences | farm | FARM-02, FARM-03, FARM-05 |
| Rotation et agroforesterie | farm | FARM-08, FARM-10 |
| Individus et reproduction | farm | ANI-01, ANI-02 |
| Ponte et lait | farm | ANI-03, ANI-04 |
| Pêche et captures | farm | AQUA-02 |
| Météo et observations | farm | GEO-04, GEO-06 |
| Sol et fertilité | farm | GEO-05, FARM-07 |
| Satellite et télédétection | farm | GEO-02, GEO-03, BIO-04 |
| Capteurs et télémétrie | farm | GEO-08 |
| Prévisions et incertitude | assistant | GEO-07, MKT-10, AI-05, AI-06 |
| Besoins et appels d’offres | market | MKT-01, MKT-02, MKT-08 |
| Devis et contre-offres | market | MKT-03, MKT-05 |
| Observatoire des prix | market | MKT-06 |
| Litiges et médiation | market | MKT-07, EQP-02 |
| Export et conformité | market | MKT-09, TRACE-04 |
| Collecte et transport | market | LOG-01, LOG-02 |
| Entrepôts et conservation | farm | LOG-03 |
| Rappel et traçabilité | market | TRACE-01, TRACE-02, TRACE-03 |
| Impact environnemental | farm | ENV-01 |
| Finance et budget | market | FIN-01, FIN-02 |
| Intention de paiement | market | FIN-03 |
| Abonnement et droits | assistant | FIN-04 |
| Gouvernance coopérative | farm | FIN-05, FIN-06 |
| Achats mutualisés | farm | FIN-07 |
| Financement et assurance | market | FIN-08, FIN-09 |
| Équipes et sécurité du travail | farm | JOB-02, JOB-03 |
| Services et interventions | assistant | SRV-01, SRV-02, EXP-04 |
| Communauté et modération | assistant | COM-01 |
| Signalement et recours | assistant | COM-01 |
| Registre IA et corpus | assistant | AI-01, AI-02, AI-08, AI-09, BIO-10 |
| Assistant vocal et Digital Human | assistant | AI-03, AI-07, UX-04, UX-07 |
| Profil et préférences | assistant | UX-01, UX-02, UX-05, SEC-02, SEC-05 |
| Recherche de terrain sans exploitation | assistant | COACH-03, COACH-04, FARM-01 |
| Fournisseurs et approvisionnement | farm | FARM-05 |
| Qualité et pertes de récolte | farm | FARM-06, FACT-02 |
| Carburant et amortissement | farm | FARM-09, EQP-01 |
| Traitement animal et délai d’attente déclaré | farm | ANI-01, ANI-02 |
| Mesures de qualité d’eau | farm | AQUA-01 |
| Foyers sanitaires et prévention | farm | BIO-03, BIO-09, BIO-15 |
| Étiquette et identifiant de lot | market | TRACE-01, TRACE-02 |
| Livraison partielle et substitution | market | MKT-05, LOG-01 |
| Bulletin coopératif local | farm | FIN-05 |
| Évaluation et mentorat | assistant | ACA-02, ACA-03, ACA-12 |
| Préférences de mise en relation | assistant | JOB-03, EXP-01, EXP-03 |
| Compte rendu d’intervention | assistant | SRV-01, EXP-05, EXP-07, EXP-10, EXP-11 |
| Préférences d’alerte et contact | assistant | UX-07, EXP-08 |
| Export et effacement — demande locale | assistant | SEC-03, SEC-05, EXP-09 |

## Matrice de couverture initiale
| Exigence | Base et limites à développer |
|---|---|
| UX-01 | launch/profile; shell local |
| UX-02 | profil déclaratif, aucun RBAC |
| UX-03 | app.mjs; MainActivity |
| UX-04 | photo admission/voice draft; FR/EN et accessibilité à qualifier |
| UX-05 | profil/organisation locale, isolation serveur ouverte |
| UX-06 | IndexedDB CAS/Room/outbox, sync ouverte |
| UX-07 | launch notification/voice; messagerie, cartes offline et Digital Human à construire |
| UX-08 | shell adaptatif, filtres; exports partiels |
| FARM-01 | farm/geo/launch land+landSearch |
| FARM-02 | launch variety |
| FARM-03 | farm/operations plans; variété |
| FARM-04 | farm event journal; photo metadata |
| FARM-05 | operations inputs + launch supplier |
| FARM-06 | market lot + launch harvestGrade |
| FARM-07 | lab bilan eau + launch soil |
| FARM-08 | launch rotation |
| FARM-09 | supply equipment + launch assetCost |
| FARM-10 | lab scenario + coach |
| BIO-01 | studio case + photo admission, modèle absent |
| BIO-02 | care plans + treatmentGate sans traitement |
| BIO-03 | launch focus + studio expert |
| BIO-04 | launch remote observations, modèle absent |
| BIO-05 | studio photoCheck; voix brouillon |
| BIO-06 | advanced photoAdmission abstention; aucun diagnostic réel |
| BIO-07 | treatmentGate; corpus à qualifier |
| BIO-08 | care.plan / care.complete |
| BIO-09 | launch focus |
| BIO-10 | launch model registre brouillon; évaluation scientifique absente |
| BIO-11 | studio case |
| BIO-12 | studio modes et grant; changement mode à développer |
| BIO-13 | care plan; prescription indisponible |
| BIO-14 | care events/alerts; photos non conservées |
| BIO-15 | case.close; prévention launch focus |
| ANI-01 | sectors herd + launch animal |
| ANI-02 | launch animalCare/animal; blocage sanitaire réel à construire |
| ANI-03 | launch animalProduct + herd feed |
| ANI-04 | launch animalProduct/cold |
| AQUA-01 | sectors fish + launch pondWater |
| AQUA-02 | launch fishing |
| GEO-01 | geo boundary manuel; GPS/PostGIS/cache cartographique à construire |
| GEO-02 | launch remote; connecteur absent |
| GEO-03 | lab vegetationIndex + launch remote; autres indices à construire |
| GEO-04 | launch weather; flux absent |
| GEO-05 | launch soil; flux absent |
| GEO-06 | lab water + launch weather/rotation |
| GEO-07 | launch forecast; aucun modèle validé |
| GEO-08 | launch sensor; IoT réel absent |
| MKT-01 | market offer + launch demand |
| MKT-02 | launch demand |
| MKT-03 | launch quote; contrats réels à construire |
| MKT-04 | market order |
| MKT-05 | market allocation + launch partialDelivery, pas de mouvement partiel réel |
| MKT-06 | launch prices |
| MKT-07 | launch dispute |
| MKT-08 | launch purchase/demand |
| MKT-09 | launch export |
| MKT-10 | launch forecast |
| LOG-01 | market delivery + launch transport/partialDelivery |
| LOG-02 | launch transport |
| LOG-03 | supply cold + launch warehouse |
| FACT-01 | supply batch |
| FACT-02 | supply batch.review + launch harvestGrade |
| TRACE-01 | supply passport + launch traceLabel; QR rendu/signature non construits |
| TRACE-02 | supply passport JSON non signé |
| TRACE-03 | launch recall; pas de blocage réel |
| TRACE-04 | launch export; EPCIS non implémenté |
| ENV-01 | launch environment/rotation; pas certification |
| FIN-01 | launch journal + financialDraftSummary, non comptabilisé |
| FIN-02 | cycleEconomics + launch journal |
| FIN-03 | launch payment non vérifié |
| FIN-04 | launch subscription; pas entitlement |
| FIN-05 | launch vote/ballot + tally non officiel |
| FIN-06 | sectors pledge + launch vote; pas fonds |
| FIN-07 | launch purchase |
| FIN-08 | launch funding brouillon |
| FIN-09 | lab scenario + launch funding; aucun crédit automatisé |
| JOB-01 | sectors jobs/applications |
| JOB-02 | launch team |
| JOB-03 | launch matching + local shortlist |
| ACA-01 | studio catalogue/knowledge; droits et packs offline ouverts |
| ACA-02 | sectors learning + launch assessment |
| ACA-03 | studio catalogue + launch assessment |
| ACA-04 | studio resource.add + canonical URL |
| ACA-05 | knowledge search + catalogue |
| ACA-06 | studio study.complete |
| ACA-07 | catalogue liens uniquement; licences à vérifier |
| ACA-08 | catalogue 1 vidéo référencée; 1500 non atteint |
| ACA-09 | revue éditoriale pending_review; automatisation ouverte |
| ACA-10 | cache local de métadonnées; aucun téléchargement vidéo |
| ACA-11 | coachNext liens pédagogiques; personnalisation avancée ouverte |
| ACA-12 | launch assessment + study |
| EQP-01 | supply equipment/booking/hold + assetCost |
| EQP-02 | launch dispute/transport + supply booking |
| SRV-01 | studio expert/consult + launch service/intervention |
| SRV-02 | launch service video brouillon; RTC absent |
| COM-01 | launch community/report, locaux |
| AI-01 | lab agronomicAdvice + knowledge + launch model; RAG absent |
| AI-02 | photoAdmission + launch model; vision absente |
| AI-03 | launch voice transcription déclarée; STT/TTS absents |
| AI-04 | farmTwin |
| AI-05 | launch forecast; backtest absent |
| AI-06 | lab scenario + coachNext; optimisation avancée absente |
| AI-07 | launch voice intention; Digital Human non intégré |
| AI-08 | launch model |
| AI-09 | launch model; entraînement/consentement dataset non opérationnels |
| SEC-01 | expertReadPolicy candidat + scope local; RLS absent |
| SEC-02 | launch profile; auth réelle absente |
| SEC-03 | launch privacy demande; chiffrement/export complet/effacement à construire |
| SEC-04 | outbox + version; audit serveur/SBOM à qualifier |
| SEC-05 | consentement local + launch privacy; juridique à vérifier |
| SEC-06 | Room import/fixtures; restore et incident à qualifier |
| COST-01 | règles CDC, pas achat; quotas/licences à qualifier |
| COST-02 | connecteurs et licences ouverts |
| COST-03 | architecture locale; packs/APK signé non qualifiés |
| COACH-01 | studio coach.create |
| COACH-02 | coachNext marché + launch demand |
| COACH-03 | launch landSearch |
| COACH-04 | garde foncière déclarée + launch land |
| COACH-05 | coachNext sol/eau + launch soil |
| COACH-06 | coachNext choix |
| COACH-07 | coach budget + launch journal |
| COACH-08 | coachNext préparation |
| COACH-09 | coachNext installation + farm |
| COACH-10 | coachNext suivi + doctor |
| COACH-11 | coachNext récolte/market |
| COACH-12 | coachNext commercialisation/bilan |
| LAB-01 | studio UI progression ZIPPLE |
| LAB-02 | experiment.create |
| LAB-03 | experiment.start témoin/variante |
| LAB-04 | pause/resume/close |
| LAB-05 | scenario + physicalScenario; modèles scientifiques absents |
| LAB-06 | experiment.measure hypothèses; mesures réelles à intégrer |
| LAB-07 | trialComparison |
| LAB-08 | simulation isolée; promotion à construire |
| LAB-09 | cycle link; autres liens à étendre |
| LAB-10 | grant/consult draft; collaboration lab absente |
| LAB-11 | cache/IndexedDB + Room partiel |
| LAB-12 | tests logiciels, terrain absent |
| EXP-01 | studio expert fictif + launch matching |
| EXP-02 | expertReadPolicy candidat; vérification réelle absente |
| EXP-03 | nearbyExperts + matching |
| EXP-04 | launch service mode; aucun contact réel |
| EXP-05 | consult draft + launch intervention |
| EXP-06 | grant/revoke local + expertReadPolicy candidat |
| EXP-07 | caseSummary + intervention; espace expert distant absent |
| EXP-08 | launch notification; transport réel absent |
| EXP-09 | launch privacy + grant; journal serveur absent |
| EXP-10 | careAlerts + intervention |
| EXP-11 | launch intervention/service; labo partagé à construire |
| EXP-12 | tests unitaires candidats; deux comptes réels absents |

150 IDs suivis (y compris UX/SEC/COST et extensions). Aucun ID déclaré vert; aucune preuve de couverture intégrale des sous-exigences. Les 48 dossiers sont une première transaction métier; le moteur, les interfaces, les règles et les tests sont dans launch.mjs, launch-ui.mjs, test/launch.test.mjs. Les domaines Farm/Market/Studio/Sectors/Supply préexistants restent canoniques. Ne pas confondre un dossier avec un connecteur, une réservation, un traitement, un QR rendu, une autorisation ni un encaissement.

## Portes restantes
- Vision IA réelle, corpus validé, modèles et prédictions scientifiques; sources météo/satellite/sol/IoT réelles; voix/Digital Human; bibliothèque 1500+ vidéos vérifiées.
- Auth/RLS, paiements et entitlement My NAXA, notifications/RTC/accès expert, JOBLY; contrats, export, logistique et rappels avec effet réel.
- Android parité, sync, recettes physiques, sécurité, conformité, qualification scientifique, production. B14/B15 : qualification logicielle engagée, portes finales non atteintes.

## Incrément d'approfondissement transversal — af8256be (09/12/2026)
| Exigences impactées | Incrément réel Web local | Limites |
|---|---|---|
| MKT-03, MKT-05, MKT-04, LOG-01, TRACE-02 | acceptation devis bornée par demande; livraison partielle, clôture offre, conservation stock livré | pas contrat opposable, reliquat partiel, substitution ou serveur |
| TRACE-03, FACT-02, FARM-06 | rappel revu bloque allocations, livraisons, transformation et libération lot | aucun rappel externe ni levée automatisée |
| FIN-01, FIN-02, AI-04 | gel déclaration, valeur partielle intégrée cycleEconomics/Farm Twin | pas comptabilité postée ni paiement vérifié |
| FIN-05, FIN-07 | clôture locale scrutin/quorum/capacité; approbation projet d'achat | pas scrutin officiel, acquisition ni réception |
| BIO-12, BIO-15, EXP-06, EXP-09 | changement mode et clôture révoquent les brouillons de partage | aucune autorisation serveur |
| COACH-03, COACH-04 | présélection terrain par confirmation | aucun titre vérifié ni acquisition |
| COM-01, SRV-01, EXP-05, EXP-07 | décisions masquage et clôture conditionnées à preuve locale revue | aucun canal public ou expert distant |
| AI-04, UX-03, UX-08 | Pilotage 360, 17 rubriques projetées depuis état canonique | aucune preuve d'approfondissement individuel de toutes les 150 exigences |
Autres lignes de la matrice inchangées. Aucun ID intégralement qualifié. 71 tests directs V8 réussis sur 7 suites sélectionnées ; nouvelle recette navigateur écrite, pas encore exécutée au checkpoint.

## Passe 2 — a7785c17
| Exigences | Incrément | Limite |
|---|---|---|
| FARM-02/03/04/07 | pépinière et transfert de plants, irrigation rattachée au cycle | fertilisation avancée et rapprochement des intrants ouverts |
| ANI-01/02 | identité du sujet, observations et reproduction/quarantaine déclarées | sortie/mortalité individuelle et traitement vétérinaire non reliés |
| AQUA-01 | mesures bassin pH/température/oxygène | aucun seuil biologique validé |
| BIO-01/05/06/07/11 | triage documenté avec abstention et références | aucun diagnostic, modèle photo ni prescription |
| ACA-04/05/06/07/08/09 | 2 liens vidéo supplémentaires et revue locale | 3 vidéos directes sur objectif 1500; droits non certifiés |
| COACH-01/03/07/10, AI-01/06 | dialogue guidé et historique, orientation budget/terrain/santé/formation | sans LLM ni action externe |
| GEO-04/06 | import historique format NASA POWER, provenance déclarée | pas flux live, satellite ni sol |
| LAB-06/07/09 | mesures terrain par bras, échantillon et surface; synthèse | pas validation scientifique ni clôture mesurée dédiée |
| EXP-06/07/09 | avis expert fictif limité au partage local | pas RLS, identité réelle ni notification |
| UX-06, SEC-04 | irrigation native Room, préflight file sync | aucune synchronisation ni parité complète |
| AI-04 | projection nouveaux indicateurs terrain | déclaratif local |
Aucun ID déclaré intégralement qualifié. Les autres lignes restent inchangées.

## Passe 3 — fcea7604 + durcissement RLS candidat
| Exigences | Incrément | Limite |
|---|---|---|
| FARM-03/05/07 | fertilisation liée au stock canonique et au cycle, sortie versionnée | pas recommandation de dose ni validation agronomique |
| ANI-01/02 | sortie individuelle et effectif réconcilié | pas cycle reproductif complet |
| BIO-01/06/07, AI-02 | état vision fail-closed, source Nuru et observation native | aucun artefact ni modèle actif |
| AI-01/04/06, COACH-01/03 | Farm Brain priorités locales et sources, contexte projet | pas LLM/RAG, pas action automatique |
| ACA-04/05/08/09 | batch 200, anti-doublon, 5 vidéos directes et 13 références | pas 1500, pas import externe autonome |
| GEO-04/06 | lien NASA historique consenti, coordonnées arrondies | pas flux live ni satellite/sol |
| LAB-06/07/12 | clôture mesures déclarées avec deux répétitions/bras | non validé scientifiquement |
| EXP-06/07/09, SEC-01/02 | projection locale des champs, RLS read-only candidat séparé | vrai Auth et backend non déployés |
| UX-06, SEC-04 | observation native Room, audit journal local | pas transport ni parité |
Aucun ID intégralement qualifié. Les autres exigences restent suivies selon la matrice antérieure.
