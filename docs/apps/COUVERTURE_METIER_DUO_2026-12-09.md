# Matrice de couverture métier — NAXA HOTEL / CAMPUS237
Révision antérieure vérifiée f83d753752182eb4c4e5579daa0b86a43aef1d9c. CDC Hôtel v2.1 (H1–H15 et §17–19,24), Campus V3 avec addenda §38–47 et matrice §51. Ce regroupement par domaine n'est pas la recette exhaustive de chaque exigence. A = moteur candidat existant, N = construit dans les deux passes résiduelles, O = sous-fonctions encore ouvertes. Aucune ligne ne vaut qualification opérationnelle.

| Hôtel §17 domaine | Acquis / nouveau | Reste ouvert |
|---|---|---|
| 1 Organisation | A identité, consolidation, licence | profil de droits configurable candidat construit; administration et autorisation serveur réelles |
| 2 PMS | A réservation, tarification, chambre, clé, réception, prolongation, changement, liste attente/no-show candidats | registre légal et transactions effectives |
| 3 Commercial | A groupes, salles | devis événement complet, contrats, participants |
| 4 Distribution | A calendrier normalisé, projection, suggestion tarifaire | codec iCal date-only construit; synchronisation réseau/horaires/récurrences, demande publique candidate; publication catalogue et validation réelle du tarif |
| 5 CRM | A historique, points, avis/plaintes/préférences, parrainage conditionnel | échange de points et tirage promotionnel candidats; campagnes, arbitrages et activation réelle |
| 6 Housekeeping | A linge, nettoyage, objets trouvés, affectation quotidienne | productivité et réalisation réelle |
| 7 Restauration | A folio ZIPPLE; N room service | registre petit-déjeuner par chambre construit; catalogue/menus et adaptateur ZIPPLE réel; orchestration folio avec outbox candidate |
| 8 Prestations | A portail 4 entrées, demande partenaire | API NAXA SERVICES et confirmation réelle |
| 9 Économat | A stock/import/achats/transfert, lots/péremption, inventaire, réception partielle, règlement dette | rapprochement facture/commande/réception construit; écritures réelles |
| 10 Maintenance | A intervention et maintenance préventive candidates | planification effective et coût consolidé |
| 11 RH | A congé, planning, paie aperçu | pointage, passation et cycle contrats candidats; dossiers sécurisés, paie légale, signature et persistance |
| 12 Finance | A journal candidat, mouvements grand livre, résultat par département et contrôle budget | balance ouverture/fermeture, amortissement linéaire et clôture candidats; états officiels, fiscalité, prorata, persistance |
| 13 Caisse | A folio, reçu, nuit | calcul devis/proforma/facture, avoir et entreprise construits; paiements, numérotation et émission réelle |
| 14 Audit | A versions/commandes | journal persistant, délégations et audit métier |
| 15 Sécurité | A clés, incidents partiels | coffre et cycle incident candidats; liaison NAXA SECURITY et révocation réelle |
| 16 Portail | A projection quatre entrées et résolution QR candidate | génération/stockage et accès public réel |
| 17 Énergie | N lecture compteur | coût estimé sur historique complet construit; reset et tableaux réels |
| 18 BI/IA | A occupation/BI; N briefing | prévision historique indicative et pricing candidats; modèles avancés et rapports soir/nuit |
| 19 Livechat | A contrat support et cycle chat/agents/pièces candidat | transport réel, présence, persistance |
| 20 Support | N reprise draft ZIPPLE | projection de statut central construite; service central réel, escalade et SLA |

| Campus chapitre | Acquis / nouveau | Reste ouvert |
|---|---|---|
| 2–4 Organisation/pédagogie | A droits candidats et consolidation | référentiels et profils de droits configurables candidats; calendriers, affectations et activation réelle |
| 5–6 Enrol/identité | A parcours nominal, exceptions, réinscription, fratries | carte signée, parcours transfert final et transactions |
| 7 Paiement | A allocation/reçu; N audit | intégrations opérateur, preuve OCR/SMS, corrections, reversement |
| 8 Cours | A teacher session, capsule, plans/devoirs, étude surveillée, récupération cumulative | progression complète et capture vidéo réelle |
| 9 Grading | A publication/radar/bulletin, correction, revue scan normalisé, clôture candidate | OCR réel, publication officielle et recalcul temps réel |
| 10–11 Family/Gate | A droits et scan | vrais liens familles, badge signé, révocation, notifications |
| 12 Sécurité | N revue signal normalisé | connecteur caméra, zones, protocoles et alertes réelles |
| 13 Vie scolaire | A présence, discipline, accès infirmerie par finalité et urgences | recours et mesures positives candidats construits; publication réelle et recettes |
| 14–15 Communication | A modération, messagerie et contrat appel adulte | transport, média, signalement/recours et pièces réels |
| 16 Services | A cantine, bibliothèque, transport, internat, patrimoine, vente/retour boutique, réservation bibliothèque | repas/stock candidat et cycle incident commun; transactions et intégrations réelles |
| 17 Knowledge | A droits, catalogue filtré | acquisition/licences, indexation et téléchargement réel autorisé |
| 18 Opportunities | A publication/candidature, calcul affiliation conditionnel | arbitrage et activation affiliation, catalogue et paiement réel |
| 19/40/41 Transferts, livret, Finder | A moteurs | signature, transfert réel, retour dossier, visites/replanification |
| 20 Administration | A journal/RH/achats, mouvements grand livre, budget, règlements fournisseur | cycle contrats, balance, amortissement et clôture candidats; fiscalité, paie légale, signatures et approbations réelles |
| 21–22 IA/BI | A radar et intelligence | agenda Premium et résumé factuel candidats; assistant factuel et recommandations Knowledge candidats; LLM, génération de contenu, audio et exports |
| 23–24 Économie | A licence et Premium | moteur de partage net et frais datés construit; conventions 80/20, ventilation, taux réels et reversements à arbitrer |
| 30 Connect | A projection 4 catégories | cycle de certification candidat; révocation candidate; API, mapping complet et retrait effectif |
| 38–39 APE/convocation | A PV, convocation, contribution, cycle réunion et contrôle accès | accès WIDEMEET candidat; visioconférence réelle, vote juridiquement validé, rappels |
| 47 Addenda | A bulletin, radar, transport, prix | couverture exhaustive, actualisation, services Premium |

## Portes communes
Persistance, endpoints, Identity V2 serveur, RLS, offline, Android, UI, intégrations, tests Node/E2E restent indispensables. Les règles ouvertes ne sont pas inventées. Les candidats ne peuvent être qualifiés de fonctionnalité livrée de bout en bout. Cette matrice doit être décomposée en critères atomiques des chapitres de recette avant clôture.


### BULK métier résiduel — séjours, poste, maintenance, réceptions, admissions et continuité pédagogique (09/12/2026)
Hôtel : changement/prolongation segmentaire réutilisant disponibilité et tarification existantes (recalcul folio/transaction atomique requis), liste d'attente/offre, annulation/no-show sans débit automatique, passation caisse/clés avec double acquittement et validation écart. Commun : maintenance préventive sur plan approuvé, réception partielle achats par lot/péremption (quantités milli, dette séparée). Campus : exceptions ENR-02/12/13/14 et reprise contrôle doublon (transition candidate à qualifier), réinscription nouvelle année avec historique préservé, étude surveillée/travail autonome encadré sans démarrage fictif. 24/24 cas JS isolés, 3 cas séjour avec doubles, 25 tests Node ajoutés dont intégration réelle non exécutée. Acquis conservés. Restent notamment facturation entreprise/avoirs, inventaire, CRM avis, coffre, pédagogie, infirmerie, scan, boutique, réunions, intégrations et parcours complets. Pas de migration ni déploiement, pas de relance manuelle runners. Aucun statut global vert.


### BULK métier résiduel — finance, inventaire, CRM, protection, pédagogie et réunion (09/12/2026)
Hôtel : facturation différée entreprise avec plafond/doublons (sans numéro ni fiscalité définitive), avoir append-only avec plafond cumulé, avis/plaintes/préférences consenties, coffre avec scellé et reçu. Commun : inventaire avec écarts et approbateur distinct. Campus : revue des copies multi-pages normalisées et notes extraites (pas OCR), infirmerie par finalité et référence minimale (pas accès clinique réel), boutique vente conditionnée au paiement confirmé et stock versionné, programme/devoirs liés objectifs, accès salle d'attente de réunion par invitation nominative et expiration (pas visioconférence réelle). 30/30 cas JS isolés, 30 tests Node écrits non exécutés dans Node. Cumul intervention : 54/54 cas isolés, 55 tests écrits. Les deux passes ne clôturent pas le CDC : restent sous-fonctions commerciales, comptables, pédagogiques, stock, communications et intégrations réelles. Acquis conservés; aucune migration/déploiement/relance manuelle CI. Les règles conservatrices (approbation indépendante, paiement préalable, accès infirmier) sont des candidats à confirmer.


### BULK M01–M04 — tarification, ménage, affiliation, clôture et fratries (09/12/2026)
Hôtel : proposition prix selon occupation confirmée, bandes approuvées et plafond, sans publication autonome; affectation ménage selon priorité arrivée et capacité. Commun : récompense/parrainage calculé sur conversion confirmée non remboursable, délai, plafond, anti-doublon, politique approuvée obligatoire (aucun taux commercial arbitré). Campus : clôture bulletin avec conseil/direction et moteur living-report réutilisé, dossiers fratrie séparés, alerte scolaire et audience validées. 19/19 vérifications JS isolées, dont 3 clôture sur double; 20 tests Node ajoutés dont 1 intégration living-report non exécutée. Aucun acquis supprimé, aucune migration/déploiement/relance manuelle CI. Fonctions candidates : émission réelle, règles officielles, roue de la chance, paiement des récompenses et alertes réelles restent ouverts.


### BULK M05–M08 — finance, services, réunions, Knowledge et interconnexion (09/12/2026)
Commun : mouvements de grand livre sur écritures postées équilibrées et résultat par département (pas bilan officiel), contrôle budget/engagements, rapprochement dette fournisseur sur règlement confirmé. Campus : retour boutique plafonné cumulativement, réservation bibliothèque en file, cycle réunion mandat/invitations/présence, catalogue Knowledge avec réemploi du contrôle licence. Hôtel : demande de service partenaire NAXA SERVICES sans confirmation ni imputation fictive. 24/24 cas JS isolés (3 catalogue avec double), 25 tests Node écrits dont 1 intégration réelle non exécutée. Total intervention 43/43 cas isolés, 45 tests ajoutés. Les montants commerciaux non arbitrés, états fiscaux, numérotation, clôtures, appels/visioconférence, iCal réel, support complet, connecteurs réels et parcours UI restent ouverts. Aucun acquis retiré. Aucun runner relancé manuellement, aucun déploiement/migration.


### BULK complémentaire M04/M07/M08 — documents, calendrier, support et notifications (09/12/2026)
Hôtel : calcul devis/proforma/facture avec codes fiscaux datés approuvés et arrondi explicite (choix candidat, pas émission ni numérotation); codec iCalendar réel limité VEVENT dates entières, UID opaques, import normalisé, récurrences/horaires refusés pour revue, sans fetch ni partage public. Commun : suivi ticket à partir de reçu central vérifié, conservation clés idempotence et pas de helpdesk concurrent. Campus : projection notification après commit, droit parent lié enfant/école, texte verrouillé générique. 13/13 vérifications isolées, 13 tests Node ajoutés; quatre imports relatifs de tests communs antérieurs corrigés. Cumul intervention 56/56 vérifications isolées, 58 tests Node ajoutés non exécutés dans Node. Acquis conservés. Aucune migration, aucun déploiement, aucune relance manuelle CI. Restent notamment émission définitive/fiscalité, adaptation iCal horaires/récurrence, transport notifications, chat/appels, roue, connecteurs réels et recettes complètes. Ne pas déclarer CDC terminé.


### Paramétrage métier — cycle, effectifs, partage et gouvernance (09/12/2026)
Hôtel §24 : photographie d'ouverture, chambres temporairement hors service incluses, archives exclues, restauration exclusivement point ZIPPLE actif menu/commandes/caisse, calcul via hotelLicence, devis mensuel accepté obligatoire pour groupe/50+, aucune rétroactivité. Campus A-002/A-037 : census et traitement retard/tiers exigent politique approuvée, calcul distinct via schoolLicence. A-005/006/015 : partage net de frais opérateur avec convention approuvée, ventilation par poids et plus forts restes (proposition technique configurable, non décision commerciale), 80/20 jamais activé par défaut, versement non effectué. Commun : publication de politique datée, scope, séparation auteur/approbateur, version et intervalles non superposés; validation de contenu et transaction à raccorder. 15/15 vérifications JS isolées dont 7 avec doubles tarifs; 17 tests Node écrits non exécutés ici. Aucune valeur commerciale non validée, migration ou déploiement. Acquis préservés.


### Paramétrage métier — droits, frais, référentiels, quotas et recours (09/12/2026)
Commun : contrôle candidat droits personnalisés par poste (plafond métier serveur, refus explicite, affectation, session/appareil, version), barèmes opérateurs datés et payeur configurable (aucun taux réel supposé), capacité contractuelle fondée sur preuve de coût (pas de quota fictif ni coupure d'accès essentiel automatique). Campus : référentiel pédagogique versionné et extension école distincte, recours disciplinaire et mesures positives avec validation humaine. 16/16 cas JS isolés, 16 tests Node écrits. Registre PARAMETRES_METIER_DUO_2026-12-09.md créé, couvre arbitrages §34 Campus et §22/24 Hôtel; distingue décisions validées, paramètres à approuver, dépendances externes. Cumul intervention 31/31 cas isolés (7 doubles tarifs), 33 tests Node ajoutés non exécutés. Acquis conservés, aucune activation réelle, aucun déploiement ni migration, aucune relance manuelle CI. Restent règles commerciales/légales à arbitrer, persistance, interfaces, intégrations et recettes.


### BULK métier — fidélité, distribution, continuité pédagogique, Premium et Connect (09/12/2026)
Hôtel : échange de points contre récompense avec stock/version; roue promotionnelle gratuite (aucune mise, politique et validation juridique requises, plafond, inventaire, anti-rejeu, randomInt serveur réel prévu, tirage à verrouiller et persister avant révélation); demande publique de réservation sans confirmation. Campus : récupération des cours manqués (partielle/totale/documentée), agenda Premium multi-écoles avec contrôle parent-access et conflits, certification Connect par preuves et suspension sans octroi automatique accès production. 19/19 cas JS isolés (4 tirage déterministe, 3 agenda avec double), 21 tests Node écrits dont intégrations non exécutées. Les politiques et tirages sont candidats non activés; aucune opération réelle, aucun déploiement/migration. Arbitrages restent à valider séparément. Acquis conservés.


### Questionnaire d'arbitrage métier — 09/12/2026
Le questionnaire [QUESTIONNAIRE_ARBITRAGES_DUO_2026-12-09.md](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/main/docs/apps/QUESTIONNAIRE_ARBITRAGES_DUO_2026-12-09.md) contient 20 questions à choix (H01–H06, C01–C13, T01). Toutes sont EN ATTENTE DE RÉPONSES; recommandations non activées. Les choix déjà validés ne sont pas remis en cause. Aucune réponse présumée. Les arbitrages légaux, techniques et contractuels nécessitent leurs propres preuves. Le nouveau lot 6 moteurs/19 cas isolés/21 tests écrits est conservé; l'agenda et le tirage restent à qualifier avec leurs dépendances réelles. Aucun déploiement, migration ou activation commerciale.


### BULK métier — restauration, RH, achats, énergie, incidents, Family Premium (09/12/2026)
Hôtel : registre petit-déjeuner par chambre (hypothèse matin suivant nuit jusqu'au départ, à paramétrer), coûts énergie/eau par période complète et barème approuvé, aucun reset compteur silencieux. Commun : pointage salarié sur affectation et identité vérifiées, rapprochement facture fournisseur/commande/réceptions avec quantités déjà facturées et prix exacts, cycle incident humain. Campus : résumé hebdomadaire factuel Premium, réemploi parent-access par catégorie et par enfant, aucune donnée non autorisée ni décision IA; pas de LLM ni audio. 18/18 cas JS isolés, dont 3 résumé avec double; 19 tests Node écrits, non exécutés. Recherche de donneurs par mots-clés sans résultat exploitable; réemploi direct du contrôle parental, autres règles additives adaptées aux contrats existants. Pas de transaction réelle, endpoint ou émission fiscale; aucun arbitrage du questionnaire présumé. Aucun déploiement, migration ou relance manuelle CI. Acquis conservés.


### BULK métier — communications, QR public, cantine et contre-audit (09/12/2026)
Commun : cycle Livechat avec affectation agent, participants, pièces contrôlées; appels professionnels avec accord du destinataire adulte et prestataire approuvé (aucun média/transport réel). Hôtel : résolution QR chambre opaque vers 4 entrées publiques, aucun droit séjour/folio. Campus : consommation d'ingrédients cantine conditionnée au repas et stock vérifiés. Contre-audit : correction récupération pédagogique cumulative avec séances distinctes et interdiction de dépasser minutes restantes; correction roue gratuite qui exigeait auparavant séjour clôturé, désormais entrée gratuite vérifiée indépendante d'achat, juridique et budget restent préalables. 15/15 cas JS isolés pour les cinq fonctions testées; 16 tests Node nouveaux dont 1 roue non exécuté; tests antérieurs adaptés, pas de preuve de recette réelle. Cumul intervention 33/33 contrôles isolés, 35 tests Node ajoutés. Les intégrations de communication, persistance, QR sécurisé et contrôle réel des autorisations restent à construire/raccorder. Aucun arbitrage du questionnaire présumé, pas de déploiement/migration/activation commerciale. Acquis préservés.


### BULK métier — comptabilité, immobilisations, contrats RH et prévision (09/12/2026)
Commun : balance avec ouverture/fermeture exacte et reprise ledgerSummary; clôture candidate avec rapprochements et approbateur indépendant; amortissement linéaire sur périodes complètes et politique professionnelle approuvée (prorata/autres méthodes restent ouverts); cycle contrat RH avec modèle validé juridiquement, signatures et départ. Hôtel : prévision indicative par occupation historique pondérée jour de semaine, plancher réservations confirmées, absence de résultat si historique insuffisant; pas IA causale ni tarif automatique. 15/15 cas JS isolés, dont 3 balance sur double; 16 tests Node ajoutés, intégration réelle non exécutée ici. Pas de bilan officiel, publication fiscale, signature réelle ni clôture persistée. Aucun arbitrage présumé. Acquis conservés, aucune migration ni déploiement ni relance CI manuelle.


### BULK métier — assistant familial, révision et interconnexions (09/12/2026)
Campus : assistant factuel à cinq intentions (solde, devoirs, emploi du temps, notes, rendez-vous) avec contrôle parentAccess double (Premium et catégorie), citations et fraîcheur; plan de révision sur objectifs validés enseignants et Knowledge autorisé, pas de génération LLM/audio. Connect : révocation candidate avec contrôle autorité et rétention, blocage ingestion/token à exécuter. WIDEMEET : préparation d'accès salle d'attente à partir meetingAccess + convention fournisseur; aucun token ni média réellement émis. Hôtel : orchestration ZIPPLE folio via prepareFolioCharge, lecture d'autorisation serveur et appendChargeAndOutbox atomique exigés, replay contrôlé; adaptateur réel absent. 15/15 cas JS isolés (12 avec doubles de droits, moteur ou repo), 19 tests Node ajoutés non exécutés, dont quatre avec règles réelles importées. Cumul intervention 30/30 contrôles isolés, 35 tests Node ajoutés. Pas de déploiement/migration, activation commerciale ni relance CI manuelle. Les fonctions restent candidates; LLM, audio, DB réelle, fournisseurs, transport, interfaces et recettes manquent. Aucun arbitrage présumé; acquis préservés.
