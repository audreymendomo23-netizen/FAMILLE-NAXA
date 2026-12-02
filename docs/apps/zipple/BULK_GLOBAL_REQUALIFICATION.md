# ZIPPLE — Bulk global B1–B6 : audit et relance sur SHA unique

Date : 02/12/2026. Base 03530421 : 15/15 jobs verts, B2 10 scénarios PARTIAL ; rapport 127 NO_INDEPENDENT_SCENARIO / 28 PARTIAL / 1 INTEGRATED_SUITE / 23 BLOCKED_EXTERNAL. B1 historique 8/8 et 23/23 sur a402f313. Les 179 critères B2–B6 sont distingués des contrôles API (186) et de la CI. Aucun statut V transféré sans preuve suffisante.

| Bulk | V historiques | P | A | D |
|---|---:|---:|---:|---:|
| B2 | 27 | 10 | 0 | 0 |
| B3 | 31 | 13 | 0 | 2 |
| B4 | 8 | 10 | 6 | 12 |
| B5 | 3 | 22 | 4 | 0 |
| B6 | 6 | 16 | 0 | 9 |

Corrections transversales : garde de confidentialité du texte WhatsApp fournisseur (B3/B4), rejet des entrées nulles de parrainage/compensation (B4/B5), refus de totaux créances incomplets ou non sûrs (B3/B5), correspondance unique entre plan QA et scénarios (B6), preuve typée Edge/local unit et ventilation par bulk. Nouveaux Edge : B3-022 transferts concurrents/partiels et coût, B4-004/006 parrainage et premier reçu, B6-018 RLS/grants et scope. Les dix tests B2 sont rejoués sans extension métier. Tests analytiques indépendants B3/B4/B5 restent PARTIAL, pas une preuve d'interface, OCR fournisseur ou IA générative.

## Matrice des réserves du registre (104)
| ID | Statut historique | Périmètre attendu | Preuve/réserve historique | Décision de cette passe |
|---|---|---|---|---|
| B2-002 | P | Administrer hiérarchie entité juridique, organisation, établissement, espace, zone, poste ; délégations fines par fonction | SQL, WEB-OP : scope et rôles opérationnels ; entité juridique et toutes fonctions à vérifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-008 | P | Libérer réservation stock sur expiration, annulation, no-show ; tous types de stocks et canaux | SQL : NO_SHOW_STATION_WINDOW ; couverture croisée à compléter | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-019 | P | Vérifier chaque transition reçue, acceptée, préparée, prête, remise, servie, clôturée et refus transitions illégales | WEB-OP : SNACK_TABLE_HANDOFF ; matrice exhaustive de transitions à établir | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-022 | P | Prolongations répétées motivées, historique initial/nouveau, horloges divergentes, zéro et retard persistant | WEB-OP : clock ; cas limites et historique complet à vérifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-023 | P | Confirmer servi avant/après délai, séparer événement personnel/client, excuse, feedback facultatif | WEB-OP : CHECKOUT_FEEDBACK, SNACK_TABLE_HANDOFF ; tous cas temporels à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-027 | P | Catalogue Bar par verre/bouteille/pack/casier, prix, ventes et indicateurs par période | SQL : conversions et coûts ; UI Bar exhaustive à qualifier avec B3 | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-032 | P | Expiration réservation, arrivée tardive, refus capacité, concurrence simultanée et reprise après incident | SQL : FLOOR_RESERVATION_CATALOG ; tests UI de tous cas limites à compléter | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-034 | P | Matrice complète des fonctions cumulées, accès caisse/stock/achats/comptabilité/livreur/support | Backend rôles génériques et grants ; rôles spécialisés à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-036 | P | Note caisse/accueil, motifs précis et modération, absence de classement sur échantillon faible | SQL : POST_FEEDBACK, SCOPED_POST_SATISFACTION ; modération et couverture caisse à vérifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B2-037 | P | Vue gérant, cuisine, Bar et caisse : données de service, priorités, délais, disponibilité et clôture | WEB-OP : PILOTAGE ; matrice visuelle et native B6 | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-003 | P | Conversion verre/bouteille/casier/pack, ouverture et reliquat ; arrondis et unités incompatibles | Moteur conversion présent ; scénarios bar complets à établir | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-008 | P | Retour lot enrichi par excédent, multi-lignes, cas de litige fournisseur | Refus conservateur documenté ; arbitrer et qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B3-010 | P | Commande fournisseur par WhatsApp, bon PDF, suivi réception et statut | Champs fournisseur existants ; preuve envoi/documents bout en bout requise | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-016 | P | FEFO, FIFO si applicable, traçabilité lots au niveau de toutes recettes et retours | Contrôles péremption présents ; matrice rotation/concurrence à compléter | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-019 | P | Inventaire négatif, pertes motifs, ajustements multi-lots, prévention double comptage | OFFLINE_RECEIPT_COUNT_EXPENSE ; cas complets à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-022 | P | Transferts multi-lignes, rejets, annulation, livraison partielle, reprise simultanée | Moteurs présents ; parcours exhaustif non démontré | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-027 | D | Stockage industriel, analyse antivirus réelle, rétention/purge et sauvegardes | Politique de stockage et moyens réels nécessaires ; revue manuelle ≠ antivirus | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B3-031 | P | Annulations, offerts, remboursements partiels sur tous moyens, cas cumulés et contrôles concurrentiels | REAL_EDGE_REFUND ; scénarios exhaustifs à compléter | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B3-033 | P | Relances créances automatiques, canaux, historique envoi et désabonnement | Suivi créance présent ; délivrance réelle B4 | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B3-039 | D | Validation comptable et fiscale Cameroun/SYSCOHADA, plan/mappings, pièces et factures réglementaires | Professionnel et règles validées requis ; ne pas inventer taux | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B3-040 | P | Consolidation multi-sites, comparatifs, filtres, export et exactitude source | REAL_BROWSER_GROUP_STATEMENT ; consolidation complète à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-043 | P | Résolution complète des conflits, reprise après extinction, autres mutations ERP admissibles ; paiement autoritatif en ligne | Outbox et revue présentes ; catalogue mutations à couvrir | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B3-044 | P | Scan code article HID, ambiguïté et accès ; scanner caméra et périphériques | REAL_CONTROLS_AND_SCAN ; matériel B6 | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B3-045 | P | Parité native des opérations ERP sur achats/production/journal/pièces/offline et autres écrans | ANDROID_REAL_ERP_LEDGER_EVIDENCE_OFFLINE_REVIEW ; toutes actions B6 | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B3-046 | P | Documents PDF devis/bon/réception/inventaire/états et exports par rôle | CSV et justificatifs prouvés ; modèles PDF et exhaustivité à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B4-004 | P | Un seul parrain par filleul et organisation, auto-parrainage/doublon ; revue anti-fraude | SQL : LOYALTY_REVERSAL_AND_CONNECTION_SETUP ; cas limites à isoler | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-006 | P | Première commande payée qualifiante, impayé/annulé/remboursement total non qualifiant ; historique complet | SQL : LOYALTY_REVERSAL_AND_CONNECTION_SETUP ; matrice première commande à compléter | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-007 | D | Barème/nature récompense client et activation commerciale après arbitrage ; aucun mois logiciel | Décision promoteur requise ; pas de montant inventé | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-008 | P | Indicateurs parrainage/qualification/conversion/coût avantages et filtres par site | Loyalty snapshot présent ; preuve consolidée exhaustive requise | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-011 | D | Quotas de sites/appareils et entitlements détaillés : validation puis contrôles positifs/négatifs | Arbitrage requis, ne pas inventer de limites | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-012 | D | Souscription et renouvellement réellement payés via NAXA, callback signé, montant/devise, refus rejoués | Contrat opérateur et environnement de test autorisés requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-013 | P | Annuel douze mois, non-repricing périodes payées, suspension et restauration droits | Tests synthétiques existants ; renouvellement réel à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B4-014 | P | Parrainage professionnel code unique, rattachement, 4/5/10 filleuls, mois/extension cadence et idempotence | referral_claim et politique famille ; preuves ZIPPLE complètes à établir | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B4-015 | D | Premier paiement réel, rejet essai/pending/renouvellement, entitlement appliqué avant crédit | Dépend du contrat paiement et preuve réelle | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-017 | P | Configurer zones et frais, état actif et permissions | REAL_BROWSER_LOYALTY_DELIVERY_CONNECTIONS ; configuration seule | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-018 | A | Générer QR livraison de zone, menu public, panier, commande sans compte et contact minimal | Construire/raccorder parcours livraison public réel | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-019 | A | Autorisation GPS et saisie manuelle si refus, validation serveur zone et refus hors zone | Raccorder NAXA, tester précision et données minimales | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-020 | A | Tarif/frais livraison visibles et comptabilisés, horodatage, annulation et historique | Raccorder devis, commande, caisse et journal B3 | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-021 | D | Paiement NAXA livraison, confirmation authentique, idempotence commande/paiement et remboursement | Contrat opérateur sandbox requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-022 | A | Assigner livreur, accepter mission, préparation, prise en charge, en route, remise et clôture | Interface livreur et cycle opérationnel à construire/qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-023 | A | Droits livreur limités à missions assignées, réaffectation/révocation et preuve de remise | Recettes négatives et bout en bout | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-024 | D | Routage/ETA réel, incidents livraison et politique rétention contact/GPS | Contrat NAXA et politique de conservation | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-025 | P | Demande raccordement NAXA SECURITY, établissements, équipements et validation | Connection workspace présent ; pas de flux réel | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B4-026 | D | Flux vidéo réel autorisé sur appareil compatible, sélection caméra et disponibilité | Contrat et caméra de test nécessaires | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-027 | D | Refus rôle/organisation, expiration/révocation jeton, absence flux QR public, journal consultation | Tester contrat vidéo réel, pas une demande de connexion | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-028 | D | NAXA HOTEL : liaison hôtel/site/folio, consentement et validation avant imputation, absence doublon | Contrat réciproque réel requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-029 | D | GRILLAD Connect : droits Premium et accord bilatéral, QR deux espaces, commandes/paiements séparés | Blocage GRILLAD V1.3 et accord technique à résoudre | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-031 | P | Ticket professionnel catégorie, priorité, pièces, historique, statut et satisfaction | Workspace ticket prouvé ; toutes options/agent central à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B4-032 | A | FAQ, guides, livechat automatisé, transfert humain avec contexte et clôture | Réutiliser support famille ; parcours central réel absent/non prouvé | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-033 | D | WhatsApp Business officiel, consentement et livraison du message | Canal officiel et identifiants requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-034 | P | Notifications internes, préférences, rappel et lecture | Workspace notifications existant ; matrice événements à couvrir | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B4-035 | D | Push FCM réel, tokens révoqués, notification arrière-plan, absence fuite intersite | Configuration/test appareil et service autorisés | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B4-036 | P | Partage reçu/bon/relance via canaux autorisés avec garde de confidentialité | PDF local prouvé ; transmission effective et historique à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-001 | P | Dossier employé, onboarding, affectation site/poste, historique et compétences | Workspace équipe/RH présent ; dossier exhaustif à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B5-003 | P | Planning shifts, chevauchements, jours fériés/retards, approbations et affectations multi-sites | Planning présent ; règles et parcours limites à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-005 | P | Absences, retards, corrections justificatifs, confidentialité et historique | HR workspace présent ; matrice complète non démontrée | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-006 | P | Objectifs individuels/équipe, suivi jour/semaine/mois et comparaison cible | Workspace objectifs existant ; preuve chiffrée exhaustive requise | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-007 | A | Primes, commissions, avances, paie et rapprochement comptable avec validations | Implémenter/raccorder modèle famille, aucun calcul réglementaire inventé | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-008 | P | Formation, compétences attendues/actuelles, progression JOBLY et validation manager | Workspace formation présent ; parcours complet à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-009 | P | Incident/feedback interne distinct de l'avis public, action corrective, responsable, échéance et clôture | Workspace incidents présent ; cycle et droits complets à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-011 | P | Satisfaction, délai, exactitude, retards et tendances ; filtres service/jour/semaine/mois/site | Indicateurs existants ; exhaustivité/échantillon faible à tester | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B5-012 | P | Modération données personnelles, rattachement individuel fiable, aucune sanction automatique | Contrôle humain exigé ; tests explicites à établir | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B5-013 | P | Compte mère, CA/marge/trésorerie/dettes/stock/retards et comparatifs sans mutation source | N7_REAL_EDGE_PILOTAGE_UI ; consolidations et toutes sources à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B5-014 | P | Vue gérant, cuisine/Bar, caisse et performance ; période/scope/source | Pilotage présent ; matrice des KPI et exactitude par rôle | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B5-015 | P | Demand Intelligence : prévisions ventes, affluence, saison, besoin par site et mesure d'erreur | Moteur analytique existant ; prévisions robustes et backtest requis | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-016 | P | Stock Intelligence : rupture, réapprovisionnement, dormant, péremption et justification | Données stocks présentes ; moteur/recommandations à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-017 | P | Recipe Intelligence : coût portion, rendement, impact variation fournisseur | Coûts réels prouvés ; simulations et explication à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-018 | P | Pricing Intelligence : prix sous coût, marge, simulation, validation humaine | Politique manuelle ; test suggestion et absence mutation automatique | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-019 | P | Waste Intelligence : invendus, pertes récurrentes et quantité à produire | Données pertes présentes ; prévision et validation à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-020 | P | Fraude/anomalies : annulation, remboursement, offert, écart caisse, surconsommation, doublon | Contrôles métier présents ; détection explicable et faux positifs à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-021 | P | Workforce Intelligence : demande personnel, périodes de pointe, suggestion planning et délai | Données RH présentes ; moteur spécifique et garde humaine | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-022 | P | Feedback Intelligence : motifs, synthèse, causes récurrentes, recommandation | Agrégats poste présents ; synthèse et traçabilité à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-023 | A | OCR facture/bon, préremplissage stock/dépense, rapprochement achat/réception et correction humaine | Implémenter OCR réel, tester document illisible et validation | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-024 | A | Business Companion écrit FR/EN, questions multi-sites, période/sources et données manquantes | Assistant conversationnel réel à intégrer | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-025 | A | Business Companion vocal FR/EN, transcription, accessibilité, confidentialité | Interface et service vocal à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B5-026 | P | Briefing matin : veille, stocks, achats, réservations, échéances et retours | Pilotage existant ; briefing complet et déclenchement à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-027 | P | Briefing soir : CA, trésorerie, écarts, coûts, pertes et actions du lendemain, consolidé | Pilotage existant ; briefing complet à qualifier | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-028 | P | IA explicable, données/hypothèses, distinction exact/estimé, absence données → indisponible | Règles CDC ; tests négatifs systématiques nécessaires | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B5-029 | P | Aucune décision sensible automatique ni fuite PII/paiement, fonctionnement métier sans IA | Garde métier existante ; tests IA dédiés et contrôle prestataire | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B6-007 | P | Inventaire exhaustif routes, pages, champs, boutons, états vides/chargement/erreur, liens et retour | Workspaces et parcours intégrés ; générer matrice route × action × rôle | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-008 | P | Parité Android/Web/PWA pour toutes actions professionnelles B2–B5, y compris dialogues et exports | Native core prouvé ; matrice exhaustive par action nécessaire | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-009 | P | Responsive mobile bas de gamme, tablette et desktop ; navigation clavier et gros boutons | Build/recettes navigateur prouvés ; tailles et accessibilité à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-010 | P | Charte #0E224D/#F56202, logo, mode clair/sombre, contraste 4,5:1 et plein soleil | Charte CDC ; mesures UI réelles et logo fourni à contrôler | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-011 | P | FR/EN : chaque texte, validation, erreur, reçu, dates et notifications | PROFILE_LANGUAGE_APPLIED ; traduction exhaustive à auditer | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-012 | P | Fulfulde/Fufuldé si exigence famille confirmée pour ZIPPLE : traductions validées, police et reçus | Décision portefeuille ; confirmer portée ZIPPLE et validation linguistique | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-013 | P | PWA installable, mise à jour service worker, cache privé, logout et reprise hors réseau | Ancienne qualification PWA verte ; requalifier candidat final | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-014 | P | Chromium/Firefox/WebKit sur matrice complète invité/pro et mobile ; navigateurs faibles débits | PWA antérieure ; E2E actuel Chromium, autres moteurs à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-015 | D | Imprimer QR physique, lecture caméra depuis téléphone bas de gamme, faible luminosité et rotation | Équipement réel requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-016 | D | Scanner fidélité/code article caméra, permissions refusées, partage et enregistrement SAF réels | Appareil physique et fichiers de test nécessaires | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-017 | P | Session, PIN, biométrie, Keystore, révocation, recovery admin/MFA, isolation token et réinstallation | SOCLE vert ; parcourir compte hébergé et appareil réel | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-018 | P | Matrice RLS/RPC complète : anon, authenticated, service-role, cross-org/site, accès QR et rôle révoqué | SQL ALL_RPC_AND_TABLE_GRANTS ; requalifier toutes nouvelles API | Recette indépendante liée au registre ; qualification partielle à contrôler |
| B6-019 | P | Audit avant/après, acteur, validateur, motif, horodatage et impossibilité suppression sur chaque mutation | Registres partiels existants ; cartographie action × audit | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-020 | D | Politique confidentialité/CGU, minimisation, rétention, purge et demandes des personnes | Politiques et obligations validées ; tests de suppression/archivage | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-021 | P | Observabilité : erreurs corrélées, alertes, redaction secrets/PII, journaux CI | Diagnostics CI présents ; monitoring hébergé à qualifier | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-022 | P | Tests de charge/concurrence : QR, dernière portion, caisse, offline, connexions simultanées et quotas techniques | Cas dernière portion prouvé ; objectifs capacité à définir et mesurer | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-023 | P | Réseau lent/coupure, redémarrage application, double clic/rejeu, conflits, horloge, persistance | Outbox et ACK perdu prouvés ; matrice tous modules et appareils | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-024 | D | Sauvegarde et restauration sur environnement de recette, objectifs RPO/RTO, reprise incident sans perte | Autorisation environnement et objectifs requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-025 | P | Analyse dépendances, verrouillage versions, signature, permissions Android, absence secrets frontend | Build et garde existants ; revue finale et SBOM à établir | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-026 | D | Provisionner backend métier hébergé isolé, appliquer migrations validées, grants, rollback testé | Autorisation explicite et environnement de recette requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-027 | D | Recette positive métier hébergée sur comptes de test, vrai navigateur + APK + PostgreSQL | Backend candidat hébergé et comptes de test requis | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-028 | D | Qualification Cloudflare Pages ZIPPLE, URL QR canonique, TLS, CSP et PWA sur candidat déployé | Déploiement recette autorisé requis ; Pages live ancien ≠ nouveau candidat | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-029 | D | APK signé de distribution, installation/upgrade physique, permissions, publication et procédure rollback | Signature et autorisation de distribution requises | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |
| B6-030 | P | Compatibilité famille NAXA, régression applications sœurs, aucune modification main implicite | Contrats partagés ; matrice non-régression inter-apps à exécuter | Audit du registre ; suite intégrée existante si applicable, lacune non levée dans cette passe |
| B6-031 | D | Recette intégrée finale multi-sites avec intégrations réelles, preuves archivées, validation utilisateur et décision de mise en production | Dépend des réserves B3–B6 ; aucun déploiement sans accord | Bloqué externe : préserver la réserve ; aucune simulation présentée comme preuve réelle |

## Exécution
13 workflows existants déclenchés par le présent marqueur, sans duplication de workflows ni déploiement : N0 audit, N1 fondation, SQL, adaptateur, local réel, admin, APK debug, smoke hébergé négatif (requêtes synthétiques), PWA, Pages live, Pages build, candidat métier SQL, métier réel. La recette positive hébergée reste manuelle et exige fixture explicitement provisionnée ; aucune création de comptes réels. Rapports sur SHA unique, en parallèle. Les preuves hébergées concernent la version déjà accessible, pas une publication de ce candidat. Aucun autre projet modifié. Aucun B2–B6 fermé sur ce seul lancement.

## Passe corrective suivante — audit contradictoire et décisions par bulk
Campagne e2247640 : sept workflows en erreur npm E404, fondation Android HTTP429 Maven et Web en erreur ; aucun signal métier de ces installations échouées. Le plan, API 1/2 et la vague 1 sont verts au dernier relevé, autres preuves non acquises. Version npm candidate 1.5.492, résolution isolée du checkout CI ; retry borné Maven uniquement sur 429. Aucun manifeste partagé enregistré.
| Bulk | Réserves | Intervention corrective et requalification |
|---|---|---|
| B1 | Requalification du socle sur SHA candidat | Correction npm/Gradle, rejouer intégration, adapter, authentification, admin, Web/Android et smoke |
| B2 | 10 P | Rejouer 10 scénarios existants et parcours UI/native ; aucun reclassement de preuves partielles |
| B3 | 13 P + 2 D | Rejouer les contrôles ERP, stock, caisse, transferts et consolidation ; confirmer les corrections de la passe précédente, pas de taux fiscal ou antivirus fictif |
| B4 | 10 P + 6 A + 12 D | Rejouer fidélité, livraison, support et notifications ; simulations distinctes des raccordements réels |
| B5 | 22 P + 4 A | Correction de projection des avis (seulement reason/count, sans commentaire/identité), test existant renforcé ; préflight analytique et RH |
| B6 | 16 P + 9 D | Rapport strict sur les sources enregistrées et type de preuve ; aucune validation complète par test unitaire seul ; Web/PWA/Android et API |
Les 104 réserves de la matrice ci-dessus restent individuellement ouvertes jusqu'à preuve suffisante. Priorité à la levée des défauts techniques communs afin de rendre les tests effectivement exécutables ; les corrections métier non encore démontrées ne sont pas déclarées terminées. Les 23 dépendances externes ne sont pas contournées. Relance globale des 13 workflows existants sur une révision unique, sans déploiement ni mutation distante.

## Passe ciblée des recettes jaunes — 02/12/2026
## 02/12/2026 — Traitement des anciens jaunes, après f96dd7b0
Résultat global : 12/13 workflows verts, seul local Supabase N1 46831246655 rouge. Fondation 46831246683 3/3, métier 46831246728 14/14, rapport 143294199787 : 51 PARTIAL, 104 NO_INDEPENDENT_SCENARIO, 1 INTEGRATED_SUITE, 23 BLOCKED_EXTERNAL ; zéro FAILED/MISSING. API 4/4, vagues 4/4, Web et Android métier verts. Le rouge N1 143288571720 vient de Maven Central HTTP429 sur la compilation instrumentée, non d'une assertion d'authentification. Le wrapper de retry borné existant est réutilisé dans les deux chemins Gradle instrumentés réels, avec init script ZIPPLE et mêmes arguments/fixtures. Aucun retry d'échec d'assertion. 
Audit individuel des 71 P dans [BULK_GLOBAL_REQUALIFICATION.md](BULK_GLOBAL_REQUALIFICATION.md). 5 nouvelles liaisons de preuve : B3-033 relances de crédit, B4-013 continuité annuelle, B5-011 satisfaction période/tenant, B6-019 preuve audit limitée aux relances crédit, B6-022 concurrence dernière portion. B5-022 correction des agrégats incohérents : doublons/motifs connus à compte invalide => données indisponibles, pas de comptage silencieux ; maintien projection reason/count. Total 56 scénarios liés, à valider. B2 dix réserves rejouées sans ajout de fonctionnalités. Aucun changement métier non justifié, aucun reclassement vert, aucune recette positive hébergée ni migration distante, aucune intervention autre application. 23 D et 10 A hors cible immédiate des jaunes. Relance groupée via marqueur commun : 13 workflows sur SHA candidat ; le vert technique doit être confirmé sur cette révision.

### Matrice des 71 réserves partielles
| ID | Périmètre métier à préserver | Décision de la passe |
|---|---|---|
| B2-002 | Administrer hiérarchie entité juridique, organisation, établissement, espace, zone, poste ; délégations fines par fonction | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-008 | Libérer réservation stock sur expiration, annulation, no-show ; tous types de stocks et canaux | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-019 | Vérifier chaque transition reçue, acceptée, préparée, prête, remise, servie, clôturée et refus transitions illégales | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-022 | Prolongations répétées motivées, historique initial/nouveau, horloges divergentes, zéro et retard persistant | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-023 | Confirmer servi avant/après délai, séparer événement personnel/client, excuse, feedback facultatif | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-027 | Catalogue Bar par verre/bouteille/pack/casier, prix, ventes et indicateurs par période | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-032 | Expiration réservation, arrivée tardive, refus capacité, concurrence simultanée et reprise après incident | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-034 | Matrice complète des fonctions cumulées, accès caisse/stock/achats/comptabilité/livreur/support | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-036 | Note caisse/accueil, motifs précis et modération, absence de classement sur échantillon faible | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B2-037 | Vue gérant, cuisine, Bar et caisse : données de service, priorités, délais, disponibilité et clôture | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-003 | Conversion verre/bouteille/casier/pack, ouverture et reliquat ; arrondis et unités incompatibles | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-008 | Retour lot enrichi par excédent, multi-lignes, cas de litige fournisseur | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-010 | Commande fournisseur par WhatsApp, bon PDF, suivi réception et statut | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-016 | FEFO, FIFO si applicable, traçabilité lots au niveau de toutes recettes et retours | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-019 | Inventaire négatif, pertes motifs, ajustements multi-lots, prévention double comptage | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-022 | Transferts multi-lignes, rejets, annulation, livraison partielle, reprise simultanée | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-031 | Annulations, offerts, remboursements partiels sur tous moyens, cas cumulés et contrôles concurrentiels | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-033 | Relances créances automatiques, canaux, historique envoi et désabonnement | Nouvelle recette réelle : 3 canaux, rejeu, isolation, refus créance soldée. |
| B3-040 | Consolidation multi-sites, comparatifs, filtres, export et exactitude source | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-043 | Résolution complète des conflits, reprise après extinction, autres mutations ERP admissibles ; paiement autoritatif en ligne | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-044 | Scan code article HID, ambiguïté et accès ; scanner caméra et périphériques | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-045 | Parité native des opérations ERP sur achats/production/journal/pièces/offline et autres écrans | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B3-046 | Documents PDF devis/bon/réception/inventaire/états et exports par rôle | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-004 | Un seul parrain par filleul et organisation, auto-parrainage/doublon ; revue anti-fraude | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-006 | Première commande payée qualifiante, impayé/annulé/remboursement total non qualifiant ; historique complet | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-008 | Indicateurs parrainage/qualification/conversion/coût avantages et filtres par site | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-013 | Annuel douze mois, non-repricing périodes payées, suspension et restauration droits | Nouvelle recette réelle : durée 12 mois et continuité sans repricing ; confirmation locale uniquement. |
| B4-014 | Parrainage professionnel code unique, rattachement, 4/5/10 filleuls, mois/extension cadence et idempotence | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-017 | Configurer zones et frais, état actif et permissions | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-025 | Demande raccordement NAXA SECURITY, établissements, équipements et validation | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-031 | Ticket professionnel catégorie, priorité, pièces, historique, statut et satisfaction | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-034 | Notifications internes, préférences, rappel et lecture | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B4-036 | Partage reçu/bon/relance via canaux autorisés avec garde de confidentialité | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-001 | Dossier employé, onboarding, affectation site/poste, historique et compétences | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-003 | Planning shifts, chevauchements, jours fériés/retards, approbations et affectations multi-sites | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-005 | Absences, retards, corrections justificatifs, confidentialité et historique | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-006 | Objectifs individuels/équipe, suivi jour/semaine/mois et comparaison cible | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-008 | Formation, compétences attendues/actuelles, progression JOBLY et validation manager | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-009 | Incident/feedback interne distinct de l'avis public, action corrective, responsable, échéance et clôture | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-011 | Satisfaction, délai, exactitude, retards et tendances ; filtres service/jour/semaine/mois/site | Nouvelle recette réelle : période, site/organisation et échantillon faible. |
| B5-012 | Modération données personnelles, rattachement individuel fiable, aucune sanction automatique | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-013 | Compte mère, CA/marge/trésorerie/dettes/stock/retards et comparatifs sans mutation source | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-014 | Vue gérant, cuisine/Bar, caisse et performance ; période/scope/source | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-015 | Demand Intelligence : prévisions ventes, affluence, saison, besoin par site et mesure d'erreur | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-016 | Stock Intelligence : rupture, réapprovisionnement, dormant, péremption et justification | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-017 | Recipe Intelligence : coût portion, rendement, impact variation fournisseur | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-018 | Pricing Intelligence : prix sous coût, marge, simulation, validation humaine | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-019 | Waste Intelligence : invendus, pertes récurrentes et quantité à produire | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-020 | Fraude/anomalies : annulation, remboursement, offert, écart caisse, surconsommation, doublon | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-021 | Workforce Intelligence : demande personnel, périodes de pointe, suggestion planning et délai | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-022 | Feedback Intelligence : motifs, synthèse, causes récurrentes, recommandation | Garde renforcée : rejeter agrégat de motifs dupliqués ou non valide. |
| B5-026 | Briefing matin : veille, stocks, achats, réservations, échéances et retours | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-027 | Briefing soir : CA, trésorerie, écarts, coûts, pertes et actions du lendemain, consolidé | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-028 | IA explicable, données/hypothèses, distinction exact/estimé, absence données → indisponible | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B5-029 | Aucune décision sensible automatique ni fuite PII/paiement, fonctionnement métier sans IA | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-007 | Inventaire exhaustif routes, pages, champs, boutons, états vides/chargement/erreur, liens et retour | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-008 | Parité Android/Web/PWA pour toutes actions professionnelles B2–B5, y compris dialogues et exports | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-009 | Responsive mobile bas de gamme, tablette et desktop ; navigation clavier et gros boutons | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-010 | Charte #0E224D/#F56202, logo, mode clair/sombre, contraste 4,5:1 et plein soleil | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-011 | FR/EN : chaque texte, validation, erreur, reçu, dates et notifications | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-012 | Fulfulde/Fufuldé si exigence famille confirmée pour ZIPPLE : traductions validées, police et reçus | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-013 | PWA installable, mise à jour service worker, cache privé, logout et reprise hors réseau | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-014 | Chromium/Firefox/WebKit sur matrice complète invité/pro et mobile ; navigateurs faibles débits | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-017 | Session, PIN, biométrie, Keystore, révocation, recovery admin/MFA, isolation token et réinstallation | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-018 | Matrice RLS/RPC complète : anon, authenticated, service-role, cross-org/site, accès QR et rôle révoqué | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-019 | Audit avant/après, acteur, validateur, motif, horodatage et impossibilité suppression sur chaque mutation | Nouvelle preuve limitée aux liens de relance de créance, acteur/scope/rejeu et refus DELETE authentifié. |
| B6-021 | Observabilité : erreurs corrélées, alertes, redaction secrets/PII, journaux CI | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-022 | Tests de charge/concurrence : QR, dernière portion, caisse, offline, connexions simultanées et quotas techniques | Nouvelle recette concurrence dernière portion et rejeu sur Edge. |
| B6-023 | Réseau lent/coupure, redémarrage application, double clic/rejeu, conflits, horloge, persistance | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-025 | Analyse dépendances, verrouillage versions, signature, permissions Android, absence secrets frontend | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |
| B6-030 | Compatibilité famille NAXA, régression applications sœurs, aucune modification main implicite | Réserve maintenue ; rejouer preuves existantes, ne pas déclarer complet sans couverture exhaustive. |

## 02/12/2026 — Audit prédictif global CTO, causes interdépendantes
Base cf304ed7 : dernier relevé 11 workflows verts, deux en cours (N1 local et métier Android), aucun rouge à ce relevé ; 12/13 jobs de la matrice métier exécutés avec succès avant Android puis rapport. Les résultats ne sont pas anticipés. Campagne f96dd7b0 : 12/13 workflows verts, rapport 51 PARTIAL, 104 NO_INDEPENDENT_SCENARIO, 1 INTEGRATED_SUITE, 23 BLOCKED_EXTERNAL. Les 104 réserves historiques (71 P,10 A,23 D) ne sont pas le même ensemble que les 104 sans scénario de ce rapport. La série de causes observées : désalignement manifeste API (6 actions), sélecteur Playwright, SQL mal délimité, Supabase démarrage 502, npm E404, Maven 429. Les retours au vert après corrections ciblées contredisent une panne générale du métier ; un workflow vert n'est pas une preuve de clôture CDC.
Références réellement lues en lecture seule : LOYABLE 2f70e993 (install-web-ci.sh, b7/evidence.mjs : isolement et même SHA) ; NAXA 740f6392 (naxa-control-real-auth.yml : stack GoTrue local jetable et nettoyage) ; COTIZ 60ebc93f (cotiz-b1-isolated-qualification.yml : outils/Android isolés) ; BOOTIK d598c9bb (bootik-n0.yml : préparation APK avant émulateur, reprise Maven ciblée) ; JOBLY dépôt kenzimayaka-glitch/Jobly, 30e8c7de branche fix/jobly-b1-freshness-20261201 (B1, B234, B5 workflows : matrices technique/métier/applicative, fail-fast false, garde de fixtures et preuves sans PASS fictif). Aucun changement de ces projets.
Axes et risque qualitatif (pas de probabilités statistiques faute d'échantillon calibré) : supply-chain/runner = élevé en récidive, preuve Maven 429 ; contrat API/SQL = élevé en rayon d'impact, déjà observé ; incohérence de données transversales = moyen à élevé, code déterministe vulnérable aux entrées nulles/dupliquées/overflow ; preuve non rattachée au runtime = élevé pour décision de clôture. Non-régression scope, paiement, stock, RH et IA : conserver SQL et droits, pas de généralisation d'un correctif sur production ; risque de régression plus faible que réécriture globale. L'absence de 23 dépendances autorisées empêche de promettre vert CDC intégral.
Correction commune sur un candidat : préflight QA vérifie liaison test/marker pour les 56 scénarios, refuse D liées, bloque la matrice coûteuse seulement si le préflight échoue ; quatre vagues et matrices restent parallèles. Deux marqueurs RH dynamiques sont explicités sans changement des assertions. B2-025 exige désormais son artefact positif même SHA (ancienne déclaration intégrée non reliée au résultat effectif). Précompilation APK avant lancement des fixtures instrumentées N1 et métier, paramètres BuildConfig identiques, retry existant strictement limité à Maven 429 ; aucune relaxation d'assertions. B5 : validation commune des snapshots stock/prévision/planning, rejet null/duplication/référence inconnue/date incohérente/overflow au lieu de métrique trompeuse. Contrat transversal de régression ajouté à la suite existante ; 56 liaisons maintenues, aucun reclassement. Le registre complet reste la référence ; les 10 A et 23 D restent distincts, les 71 P ne sont pas intégralement levés. Relance 13 workflows sur le marqueur commun ; pas de déploiement, changement partagé ou compte réel. Les campagnes précédentes restent séparées par SHA.


## 02/12/2026 — Rechute Maven transversale : correction de la résolution de classpath
Le workflow APK hébergé 46834832220 a finalement échoué (job 143300597773) après trois tentatives HTTP 429 sur :classpath, 34 groupes Maven Central observés (ASM, Kotlin, Guava, gRPC, etc.). Le PWA 46834832236 demeure en cours au dernier contrôle ; bilan b9580381 : 11 verts/1 jaune/1 rouge. Le retry seul n’est plus suffisant. Correction ZIPPLE CI : le miroir Maven Central Google déjà utilisé pour ZXing est ajouté avant évaluation settings aux repositories de pluginManagement et dependencyResolutionManagement pour les seuls groupes observés et kotlinx historiquement affecté ; versions inchangées, repositories originaux conservés, aucune modification du settings partagé, aucune désactivation d’assertion. Le workflow APK reprend le wrapper commun strict de retry HTTP429 (pas de retry des échecs de test). Le correctif doit être validé par les workflows existants sur le nouveau SHA ; aucune réussite présumée. Relance globale des campagnes ZIPPLE par marqueur existant, sans nouvelle recette, sans déploiement et sans intervention sur les applications sœurs. Le verrou de classification des preuves du commit 42e8faf1 est inclus. Les 23 dépendances externes et les réserves métier ne sont pas automatiquement levées.


## 02/12/2026 — BULK unique de clôture interne, passe CTO 1
Base vérifiée 897fa9e4 : 13/13 workflows, métier réel 14/14 ; rapport 143314953106 : 56 PARTIAL, 1 INTEGRATED_SUITE, 99 NO_INDEPENDENT_SCENARIO, 23 BLOCKED_EXTERNAL, aucun FAILED/MISSING. Cible 81 réserves (71 P, 10 A), registre historique non modifié. Inventaire code : pilotes livraison QR/géofence/mission/frais et droits livreur déjà raccordés localement mais non expédition réelle ; support FAQ et transfert site existants ; rémunérations variables sans paie réglementaire ; OCR local JPG/PNG avec contrôle humain ; assistant déterministe FR/EN et dictée locale sans fournisseur génératif. Ne pas dupliquer ces briques ni déclarer leurs réserves closes sur leur simple présence. Réemploi des adaptations déjà intégrées NAXA, BOOTIK, NAXA SERVICES, LOYABLE et garde humaine du package assistant ; pas de modification des applications sœurs. Contradictions corrigées : snapshots recette et pertes incohérents/dupliqués ou overflow, doublons rémunération, données OCR ambiguës ou précédent document encore validé, GPS tardif lors d'une soumission, parité Android assistant (montants exacts, refus données incohérentes, exclusion dictée simultanée). Scénarios indépendants complémentaires B4-031, B5-001, B5-012, B5-025 dans les suites existantes, jamais PASS complet. Les 60 liaisons (dont 59/81 cibles internes) sont à exécuter. Rattachement de 14 critères à des marqueurs réels complémentaires des suites navigateur existantes, même SHA, capture uniquement après succès du test ; pas de promotion, portée de couverture partielle projetée 66/81 avec liaisons et intégrations. Rapport interne distinct par critère. 23 D maintenus hors périmètre ; pas de paiement API, aucun déploiement, aucune mutation production. Requalification globale par déclencheur existant, résultat à vérifier. Les constructions complètes (notamment livraison réelle, paie, OCR rapprochement achat/réception, assistant génératif/vocal complet) restent à qualifier ou compléter selon CDC, et les critères restants ne sont pas fermés.

### Matrice de reprise des 81 réserves internes
| ID | Statut historique | Preuve candidate (à vérifier) | Réserve restant à qualifier |
|---|---|---|---|
| B2-002 | P | Scénario individuel partiel | SQL, WEB-OP : scope et rôles opérationnels ; entité juridique et toutes fonctions à vérifier |
| B2-008 | P | Scénario individuel partiel | SQL : NO_SHOW_STATION_WINDOW ; couverture croisée à compléter |
| B2-019 | P | Scénario individuel partiel | WEB-OP : SNACK_TABLE_HANDOFF ; matrice exhaustive de transitions à établir |
| B2-022 | P | Scénario individuel partiel | WEB-OP : clock ; cas limites et historique complet à vérifier |
| B2-023 | P | Scénario individuel partiel | WEB-OP : CHECKOUT_FEEDBACK, SNACK_TABLE_HANDOFF ; tous cas temporels à qualifier |
| B2-027 | P | Scénario individuel partiel | SQL : conversions et coûts ; UI Bar exhaustive à qualifier avec B3 |
| B2-032 | P | Scénario individuel partiel + Marqueur navigateur partiel | SQL : FLOOR_RESERVATION_CATALOG ; tests UI de tous cas limites à compléter |
| B2-034 | P | Scénario individuel partiel | Backend rôles génériques et grants ; rôles spécialisés à qualifier |
| B2-036 | P | Scénario individuel partiel + Marqueur navigateur partiel | SQL : POST_FEEDBACK, SCOPED_POST_SATISFACTION ; modération et couverture caisse à vérifier |
| B2-037 | P | Scénario individuel partiel | WEB-OP : PILOTAGE ; matrice visuelle et native B6 |
| B3-003 | P | Scénario individuel partiel | Moteur conversion présent ; scénarios bar complets à établir |
| B3-008 | P | À individualiser | Refus conservateur documenté ; arbitrer et qualifier |
| B3-010 | P | Scénario individuel partiel | Champs fournisseur existants ; preuve envoi/documents bout en bout requise |
| B3-016 | P | Scénario individuel partiel | Contrôles péremption présents ; matrice rotation/concurrence à compléter |
| B3-019 | P | Scénario individuel partiel | OFFLINE_RECEIPT_COUNT_EXPENSE ; cas complets à qualifier |
| B3-022 | P | Scénario individuel partiel | Moteurs présents ; parcours exhaustif non démontré |
| B3-031 | P | Marqueur navigateur partiel | REAL_EDGE_REFUND ; scénarios exhaustifs à compléter |
| B3-033 | P | Scénario individuel partiel | Suivi créance présent ; délivrance réelle B4 |
| B3-040 | P | Scénario individuel partiel + Marqueur navigateur partiel | REAL_BROWSER_GROUP_STATEMENT ; consolidation complète à qualifier |
| B3-043 | P | Marqueur navigateur partiel | Outbox et revue présentes ; catalogue mutations à couvrir |
| B3-044 | P | Scénario individuel partiel + Marqueur navigateur partiel | REAL_CONTROLS_AND_SCAN ; matériel B6 |
| B3-045 | P | À individualiser | ANDROID_REAL_ERP_LEDGER_EVIDENCE_OFFLINE_REVIEW ; toutes actions B6 |
| B3-046 | P | À individualiser | CSV et justificatifs prouvés ; modèles PDF et exhaustivité à qualifier |
| B4-004 | P | Scénario individuel partiel | SQL : LOYALTY_REVERSAL_AND_CONNECTION_SETUP ; cas limites à isoler |
| B4-006 | P | Scénario individuel partiel | SQL : LOYALTY_REVERSAL_AND_CONNECTION_SETUP ; matrice première commande à compléter |
| B4-008 | P | Scénario individuel partiel | Loyalty snapshot présent ; preuve consolidée exhaustive requise |
| B4-013 | P | Scénario individuel partiel | Tests synthétiques existants ; renouvellement réel à qualifier |
| B4-014 | P | À individualiser | referral_claim et politique famille ; preuves ZIPPLE complètes à établir |
| B4-017 | P | Scénario individuel partiel + Marqueur navigateur partiel | REAL_BROWSER_LOYALTY_DELIVERY_CONNECTIONS ; configuration seule |
| B4-018 | A | Scénario individuel partiel | Construire/raccorder parcours livraison public réel |
| B4-019 | A | Scénario individuel partiel | Raccorder NAXA, tester précision et données minimales |
| B4-020 | A | Scénario individuel partiel | Raccorder devis, commande, caisse et journal B3 |
| B4-022 | A | Scénario individuel partiel | Interface livreur et cycle opérationnel à construire/qualifier |
| B4-023 | A | Scénario individuel partiel | Recettes négatives et bout en bout |
| B4-025 | P | À individualiser | Connection workspace présent ; pas de flux réel |
| B4-031 | P | Scénario individuel partiel | Workspace ticket prouvé ; toutes options/agent central à qualifier |
| B4-032 | A | Scénario individuel partiel | Réutiliser support famille ; parcours central réel absent/non prouvé |
| B4-034 | P | Scénario individuel partiel | Workspace notifications existant ; matrice événements à couvrir |
| B4-036 | P | Scénario individuel partiel | PDF local prouvé ; transmission effective et historique à qualifier |
| B5-001 | P | Scénario individuel partiel | Workspace équipe/RH présent ; dossier exhaustif à qualifier |
| B5-003 | P | Scénario individuel partiel | Planning présent ; règles et parcours limites à qualifier |
| B5-005 | P | Scénario individuel partiel + Marqueur navigateur partiel | HR workspace présent ; matrice complète non démontrée |
| B5-006 | P | Scénario individuel partiel | Workspace objectifs existant ; preuve chiffrée exhaustive requise |
| B5-007 | A | Scénario individuel partiel + Marqueur navigateur partiel | Implémenter/raccorder modèle famille, aucun calcul réglementaire inventé |
| B5-008 | P | Scénario individuel partiel | Workspace formation présent ; parcours complet à qualifier |
| B5-009 | P | Scénario individuel partiel | Workspace incidents présent ; cycle et droits complets à qualifier |
| B5-011 | P | Scénario individuel partiel | Indicateurs existants ; exhaustivité/échantillon faible à tester |
| B5-012 | P | Scénario individuel partiel | Contrôle humain exigé ; tests explicites à établir |
| B5-013 | P | Marqueur navigateur partiel | N7_REAL_EDGE_PILOTAGE_UI ; consolidations et toutes sources à qualifier |
| B5-014 | P | Marqueur navigateur partiel | Pilotage présent ; matrice des KPI et exactitude par rôle |
| B5-015 | P | Scénario individuel partiel | Moteur analytique existant ; prévisions robustes et backtest requis |
| B5-016 | P | Scénario individuel partiel | Données stocks présentes ; moteur/recommandations à qualifier |
| B5-017 | P | Scénario individuel partiel | Coûts réels prouvés ; simulations et explication à qualifier |
| B5-018 | P | Scénario individuel partiel | Politique manuelle ; test suggestion et absence mutation automatique |
| B5-019 | P | Scénario individuel partiel | Données pertes présentes ; prévision et validation à qualifier |
| B5-020 | P | Scénario individuel partiel | Contrôles métier présents ; détection explicable et faux positifs à qualifier |
| B5-021 | P | Scénario individuel partiel | Données RH présentes ; moteur spécifique et garde humaine |
| B5-022 | P | Scénario individuel partiel | Agrégats poste présents ; synthèse et traçabilité à qualifier |
| B5-023 | A | Scénario individuel partiel | Implémenter OCR réel, tester document illisible et validation |
| B5-024 | A | Scénario individuel partiel | Assistant conversationnel réel à intégrer |
| B5-025 | A | Scénario individuel partiel | Interface et service vocal à qualifier |
| B5-026 | P | Scénario individuel partiel | Pilotage existant ; briefing complet et déclenchement à qualifier |
| B5-027 | P | Scénario individuel partiel | Pilotage existant ; briefing complet à qualifier |
| B5-028 | P | Scénario individuel partiel | Règles CDC ; tests négatifs systématiques nécessaires |
| B5-029 | P | Scénario individuel partiel | Garde métier existante ; tests IA dédiés et contrôle prestataire |
| B6-007 | P | Marqueur navigateur partiel | Workspaces et parcours intégrés ; générer matrice route × action × rôle |
| B6-008 | P | À individualiser | Native core prouvé ; matrice exhaustive par action nécessaire |
| B6-009 | P | À individualiser | Build/recettes navigateur prouvés ; tailles et accessibilité à qualifier |
| B6-010 | P | À individualiser | Charte CDC ; mesures UI réelles et logo fourni à contrôler |
| B6-011 | P | Marqueur navigateur partiel | PROFILE_LANGUAGE_APPLIED ; traduction exhaustive à auditer |
| B6-012 | P | À individualiser | Décision portefeuille ; confirmer portée ZIPPLE et validation linguistique |
| B6-013 | P | À individualiser | Ancienne qualification PWA verte ; requalifier candidat final |
| B6-014 | P | À individualiser | PWA antérieure ; E2E actuel Chromium, autres moteurs à qualifier |
| B6-017 | P | À individualiser | SOCLE vert ; parcourir compte hébergé et appareil réel |
| B6-018 | P | Scénario individuel partiel | SQL ALL_RPC_AND_TABLE_GRANTS ; requalifier toutes nouvelles API |
| B6-019 | P | Scénario individuel partiel | Registres partiels existants ; cartographie action × audit |
| B6-021 | P | À individualiser | Diagnostics CI présents ; monitoring hébergé à qualifier |
| B6-022 | P | Scénario individuel partiel | Cas dernière portion prouvé ; objectifs capacité à définir et mesurer |
| B6-023 | P | Marqueur navigateur partiel | Outbox et ACK perdu prouvés ; matrice tous modules et appareils |
| B6-025 | P | À individualiser | Build et garde existants ; revue finale et SBOM à établir |
| B6-030 | P | À individualiser | Contrats partagés ; matrice non-régression inter-apps à exécuter |
