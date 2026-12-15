# NAXA RH — Matrice de qualification V1.1
Date : 15/12/2026. Référence : [cahier maître](NAXA_RH_CAHIER_DES_CHARGES_V1.md), commit 28469df8e6fd26f86676dfb3591586a3965a8b3a. 
État initial : NON EXÉCUTÉ. Les critères ci-dessous sont des exigences et non des tests réussis. Chaque scénario doit recevoir route, handler, API/table, rôle, environnement, SHA, identifiant CI, résultat et preuve. Toute preuve doit être reproductible. Ne jamais écrire de données personnelles réelles dans ce dépôt.
| ID recette | Module | Critère de réception minimal | Statut |
|---|---|---|---|
| T-RH01-01 | Organisations, filiales et établissements | deux organisations et trois sites ; consolidation autorisée seulement, historique conservé après fermeture. | NON EXÉCUTÉ |
| T-RH02-01 | Organigramme dynamique | mutation future sans altérer ancien organigramme ; cycle refusé. | NON EXÉCUTÉ |
| T-RH03-01 | Dossiers individuels | fusion de doublon assistée sans confusion de salariés d'entreprises distinctes ; salarié voit son dossier seulement. | NON EXÉCUTÉ |
| T-RH04-01 | Postes, métiers, grades et catégories | reclassification prospective ; anciennes paies intactes. | NON EXÉCUTÉ |
| T-RH05-01 | Identités, rôles et délégations | manager régional hors périmètre refusé, session révoquée, délégation expirée. | NON EXÉCUTÉ |
| T-RH06-01 | Planification des besoins | simulation n'engage aucune dépense ni offre. | NON EXÉCUTÉ |
| T-RH07-01 | Demandes d'ouverture | aucun recruteur ne publie une demande non approuvée. | NON EXÉCUTÉ |
| T-RH08-01 | Publication et synchronisation JOBLY | deux envois identiques donnent une offre ; retrait reflété ; panne JOBLY non assimilée à un succès. | NON EXÉCUTÉ |
| T-RH09-01 | Sélection, entretiens et évaluation | recruteur non autorisé refusé, candidature retirée actualisée, décision humaine requise. | NON EXÉCUTÉ |
| T-RH10-01 | Offres et conversion salarié | un candidat accepté donne un seul dossier brouillon, refus/retrait ne crée pas de compte actif. | NON EXÉCUTÉ |
| T-RH11-01 | Contrats et avenants | avenant futur ne change pas paie historique ; document signé non éditable. | NON EXÉCUTÉ |
| T-RH12-01 | Onboarding et période d'essai | onboarding incomplet signale manque ; décision d'essai non automatique. | NON EXÉCUTÉ |
| T-RH13-01 | Documents et coffre-fort | URL expirée et accès autre tenant refusés ; restauration vérifiée. | NON EXÉCUTÉ |
| T-RH14-01 | Mobilité, mutations et promotions | aucune réécriture des événements antérieurs ; droits anciens révoqués à date. | NON EXÉCUTÉ |
| T-RH15-01 | Offboarding et solde de tout compte | départ planifié et immédiat, réembauche distincte sans réactivation abusive, paie finale contrôlée. | NON EXÉCUTÉ |
| T-RH16-01 | Prise et fin de service | service nuit franchit minuit, absence réseau synchronisée, double prise refusée, notification vérifiée. | NON EXÉCUTÉ |
| T-RH17-01 | Pointage QR, PIN, NFC et terminaux | code expiré, rejeu, GPS indisponible, offline et correction approuvée ; compte individuel. | NON EXÉCUTÉ |
| T-RH18-01 | Plannings et rotations | chevauchement bloqué ou dérogation justifiée, modification avec historique. | NON EXÉCUTÉ |
| T-RH19-01 | Congés, absences et permissions | solde cohérent, chevauchement/refus expliqué, annulation restaure droits selon règle. | NON EXÉCUTÉ |
| T-RH20-01 | Heures supplémentaires et feuilles de temps | calcul par plage et période, corrections avec audit, doublons refusés. | NON EXÉCUTÉ |
| T-RH21-01 | Structures salariales | contrôle du minimum et nouveau barème sans changer bulletin clos. | NON EXÉCUTÉ |
| T-RH22-01 | Primes, commissions et variable | ventes remboursées traitées selon contrat sans reprise arbitraire de salaire, double événement non doublé, ventilation attribution partagée. | NON EXÉCUTÉ |
| T-RH23-01 | Avances, prêts et retenues autorisées | retenue non autorisée ou dépassant limite bloquée ; solde recalculé après remboursement. | NON EXÉCUTÉ |
| T-RH24-01 | Calcul et validation paie | jeux d'or expert paie, rétroactivité/rappel, entrée/sortie mois, changement taux, échec paiement, zéro variable, congé, multi-sites. | NON EXÉCUTÉ |
| T-RH25-01 | Bulletins, versements et rapprochements | somme lots = net approuvé ; rejet relançable sans double paiement ; salarié ne lit que son bulletin. | NON EXÉCUTÉ |
| T-RH26-01 | Objectifs individuels et collectifs | objectif futur ne pénalise pas une période passée. | NON EXÉCUTÉ |
| T-RH27-01 | KPI, OKR et dashboards | agrégat cohérent avec détail, aucun chiffre inventé lorsque source absente. | NON EXÉCUTÉ |
| T-RH28-01 | Preuves de réalisation et attribution | replays et remboursement, contestation, preuve hors périmètre refusée. | NON EXÉCUTÉ |
| T-RH29-01 | Évaluations et entretiens | employé peut contester, aucune sanction ou réduction fixe automatique. | NON EXÉCUTÉ |
| T-RH30-01 | Reconnaissance et challenges | égalité de score, exclusion de données sensibles, retrait du classement sans perte des droits. | NON EXÉCUTÉ |
| T-RH31-01 | Compétences | compétence non vérifiée distinguée d'une certification valide. | NON EXÉCUTÉ |
| T-RH32-01 | Plans de formation et budget | dépassement budgétaire signalé, annulation libère réservation. | NON EXÉCUTÉ |
| T-RH33-01 | E-learning et certifications | progression reprise, attestation émise uniquement après validation. | NON EXÉCUTÉ |
| T-RH34-01 | Carrière et mobilité interne | candidature interne confidentielle selon règle, changement de poste validé. | NON EXÉCUTÉ |
| T-RH35-01 | Succession et développement | aucune décision d'embauche/licenciement automatique. | NON EXÉCUTÉ |
| T-RH36-01 | Réclamations et médiation | manager mis en cause ne lit pas dossier sans autorisation. | NON EXÉCUTÉ |
| T-RH37-01 | Discipline contradictoire | aucune sanction sans workflow et motif, accès cloisonné. | NON EXÉCUTÉ |
| T-RH38-01 | Santé et sécurité au travail | déclaration et échéance vérifiables, diagnostic interdit aux managers. | NON EXÉCUTÉ |
| T-RH39-01 | CNPS, DGI et obligations sociales | fichier conforme au format validé, réception réelle distincte de génération, correction historisée. | NON EXÉCUTÉ |
| T-RH40-01 | Registres, inspection et audits | export sans données non nécessaires, vérification d'intégrité et révocation. | NON EXÉCUTÉ |
| T-RH41-01 | Portail personnel | changement bancaire exige vérification renforcée ; salarié ne lit pas ses pairs. | NON EXÉCUTÉ |
| T-RH42-01 | Communication interne | annonce site A invisible site B. | NON EXÉCUTÉ |
| T-RH43-01 | Demandes, attestations et assistance | attestation authentique vérifiée, token expiré révoqué. | NON EXÉCUTÉ |
| T-RH44-01 | Engagement, sondages et bien-être | petite équipe masquée, refus sans pénalité. | NON EXÉCUTÉ |
| T-RH45-01 | Notes de frais et avantages | reçu dupliqué et dépassement signalés, approbateur distinct. | NON EXÉCUTÉ |
| T-RH46-01 | Budget et masse salariale | rapprochement paie, variation d'effectifs et taux. | NON EXÉCUTÉ |
| T-RH47-01 | Prévision des effectifs | changement scénario sans altérer effectif réel. | NON EXÉCUTÉ |
| T-RH48-01 | Rentabilité et coût par collaborateur | division zéro gérée, CA non attribuable distingué, commissions et marge cohérentes. | NON EXÉCUTÉ |
| T-RH49-01 | Contrôle de gestion sociale | écarts explicables et traçables aux sources, pas d'indicateur sur petits groupes. | NON EXÉCUTÉ |
| T-RH50-01 | Reporting stratégique multisite | somme périmètre autorisé, rapport historique reproductible. | NON EXÉCUTÉ |
| T-RH51-01 | Assistant conversationnel | injection dans document et demande inter-tenant refusées ; pas d'invention de droit. | NON EXÉCUTÉ |
| T-RH52-01 | Intelligence effectifs/plannings | recommandation ne crée pas de shift et respecte contraintes. | NON EXÉCUTÉ |
| T-RH53-01 | Performances/anomalies | faux positif clôturable, aucun retrait de rémunération automatique. | NON EXÉCUTÉ |
| T-RH54-01 | Formation recommandée | suggestion explicable et assignation validée séparément. | NON EXÉCUTÉ |
| T-RH55-01 | Simulation et aide à décision | reproduction chiffres et approbation humaine avant mutation. | NON EXÉCUTÉ |
| T-RH56-01 | API/connecteurs | rejeu, panne, ordre inversé, tenant mismatch, rollback du connecteur. | NON EXÉCUTÉ |
| T-RH57-01 | Hors connexion | mode avion, horloge modifiée, conflit, logout purge ; aucune paie/embauche définitive offline. | NON EXÉCUTÉ |
| T-RH58-01 | Notifications/workflows | livraison distincte de lecture et de décision, événement dupliqué unique. | NON EXÉCUTÉ |
| T-RH59-01 | Sécurité, confidentialité et audit | matrice complète positive/négative et OWASP MASVS ; aucun accès croisé. | NON EXÉCUTÉ |
| T-RH60-01 | Abonnements/SaaS | expiration, remboursement, réactivation, idempotence, quota et accès documents obligatoires. | NON EXÉCUTÉ |

## Campagnes transversales obligatoires
| ID | Contrôle | Critère | État |
|---|---|---|---|
| X01 | IAM et RLS | deux tenants, deux sites, accès croisés systématiquement refusés, rôles et délégations datés | NON EXÉCUTÉ |
| X02 | Paie | jeux d'or expert local, déterminisme, aucune divergence, double validation | NON EXÉCUTÉ |
| X03 | JOBLY Connect | liaison, publication, candidature, acceptation, import unique, retrait/révocation, panne/reprise | NON EXÉCUTÉ |
| X04 | Non-régression | parcours historiques ERP et JOBLY inchangés, flags off, pas d'impact abonnement | NON EXÉCUTÉ |
| X05 | Offline | mode avion, conflit, redémarrage, rejeu, logout, synchronisation | NON EXÉCUTÉ |
| X06 | Paiements | webhook signé, échec partiel, rapprochement, aucun doublon | NON EXÉCUTÉ |
| X07 | Sécurité | MASVS + API/Storage, SAST/SCA, secrets, session, deep link, aucune fuite | NON EXÉCUTÉ |
| X08 | Privacy | minimisation, export, effacement selon obligations, rétention, health/paie séparées | NON EXÉCUTÉ |
| X09 | IA | injection, cross-tenant, données sensibles, biais, hallucination, intervention humaine | NON EXÉCUTÉ |
| X10 | UX | FR/EN, TalkBack, grande police, petits écrans, CGU, états erreur/offline | NON EXÉCUTÉ |
| X11 | Performance | charge synthétique 10/100/1000/10000 salariés, pics, SLO mesurés | NON EXÉCUTÉ |
| X12 | Continuité | backup chiffré, restauration, RPO/RTO mesurés, rollback | NON EXÉCUTÉ |
| X13 | APK | signature, upgrade, version, téléchargement, compatibilité, physique | NON EXÉCUTÉ |
| X14 | Fiscal/social | barèmes à date, DIPE format, CNPS/DGI, contrôle juriste/paie | NON EXÉCUTÉ |
| X15 | Connecteurs ERP | mapping, preuves, doublons, cloisonnement, déconnexion | NON EXÉCUTÉ |
| X16 | Billing | mensuel/annuel 12 pour 10, entitlements, renouvellement, export | NON EXÉCUTÉ |

## Registre des preuves
Pour chaque recette : date UTC, SHA, environnement, fixture synthétique, préconditions, étapes, assertions, résultat attendu/observé, lien CI/artefact, sévérité, correction, rerun, validateur. Les 21 recommandations complémentaires R01–R21 doivent être tracées vers une recette ou arbitrage explicite avant réception. 

Décision propriétaire 15/12/2026 : R22, R23 et R24 retirées des extensions ; aucun test des 60 modules initiaux supprimé. BULK00 : voir [registre technique](NAXA_RH_BULK00_AUDIT_PATRIMOINE.md). Les tests des donneurs identifiés restent à exécuter.
