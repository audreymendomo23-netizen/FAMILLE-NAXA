# NAXA SECURITY — registre de fermeture globale contradictoire

9 décembre 2026. Référence de construction a00e4f20029191e44de47c3cfd890f784d9e9770. Ce registre de décision ne constitue pas une certification. Les huit modules du BULK 1, cinq du BULK 2, neuf du BULK 3 et treize du BULK 4 sont couverts. Les six axes de preuve restent ouverts tant qu'ils ne sont pas documentés sur une même révision (ou exclusion explicitement approuvée). Les preuves isolées historiques ne sont pas un vert global.

## Arbitrages de la war room (revues analytiques, pas d'experts humains mandatés)

| Hypothèse | Contradiction | Décision |
|---|---|---|
| 25/25 CI implique complétude métier | Tests de compilation/navigation ne prouvent ni fournisseurs ni matériel | Exiger résultat métier par scénario, acteur et périmètre |
| Déployer maintenant débloque tous les modules | Dernier SQL rouge et migration distante ancienne | Stabiliser laboratoire, vérifier baseline distante et autorisation de publication |
| Réutiliser ZIPPLE suffit pour la présence | QR et saisies manuelles peuvent diverger du pointeur | Converger sous verrou commun et vérifier concurrence/offline |
| Restauration précédente prouve la nouvelle version | Les contraintes/ACL et fonctions changent | Comparaison canonique complète et répétition sur révision exacte |
| Le prix d'un contrat est un budget | Recettes et coûts sont distincts | Budget explicite et engagements audités sans paiement |
| Les déclarations GPS/ack P1 prouvent la sécurité physique | Aucun matériel ni intervenant réel certifié | Aucune commande ni certification fictive, essais qualifiés séparés |
| Tout peut être bouclé par code autonome | Les fournisseurs, paramètres approuvés, matériel et personnes sont externes | Paralléliser logiciels, isoler conditions d'acceptation et dépendances |

## Inventaire par module

| Module | Bulk | Socle / preuve disponible | Conditions de sortie encore ouvertes | Dépendances |
|---|---:|---|---|---|
| NS-01 Core IAM | 3 | Organisation/site/roles et RLS existants | Identity V2 : alias unique, code initial, rotation, révocation, session Web/native et comptes QA distincts | IAM, hébergement |
| NS-02 Vidéo | 4 | Grant média scoped et révocation, pas de transport | Flux réel, enregistrement, recherche, lecture et export autorisé, expiration/retrait | Transport média, matériel |
| NS-03 Audio | 4 | Média autorisé et consentement partiels | Interphonie, écoute/parole avec consentement, interruption et audit réel | Transport média, matériel |
| NS-04 GPS | 4 | Historique actifs, zones et suspension | Consentement personnes, précision, perte signal, permission, géofence, native/offline | Matériel GPS, politique données |
| NS-05 Présence | 1 | QR, pointeur guidé, revue, overtime et bilan collectif | Convergence QR/GPS/manuels atomique, règles RH et calculs validés, badge/NFC/BLE, recette native et distante | Matériel, règles RH, hébergement |
| NS-06 Rondes | 1 | Séquence, remplacement, anomalies, revue administrative | Checkpoint QR/NFC/BLE/GPS réel, déviation/assistance, offline, preuve liée et rapport signé | Matériel, identité, stockage |
| NS-07 Accès | 4 | Registre et autorisations déclaratives | Contrôleur certifié, droit effectif révocable, preuve d'état, sortie de secours indépendante | Matériel, installateur |
| NS-08 Alarmes | 4 | Cycle incident/alarme, ack et escalade logique | Alarme locale autonome, sirène, panne réseau et sabotage, état réel sans désactivation de protection | Matériel, installateur |
| NS-09 Commandes distantes | 4 | Contrats et diagnostic autorisé | Double validation, anti-rejeu, expiration et preuve d'exécution réelle, fail-safe indépendant | Matériel, EDGE, installateur |
| NS-10 IA sécurité | 4 | Corrélation et revue humaine candidates | Modèle validé sur corpus autorisé, métriques erreurs, supervision humaine et limites | Corpus, modèle, budget IA |
| NS-11 Incendie | 4 | Accusés et données de source, pas de certification | Centrale compatible, détection réelle et autonomie locale, essais par technicien qualifié | Centrale, installateur, sécurité incendie |
| NS-12 Environnement | 4 | Seuils et instantanés | Capteurs calibrés, qualité mesure, alerte réelle, pertes de signal et historique | Capteurs, installateur |
| NS-13 Visiteurs | 1 | Passage, code unique, annulation/sortie et occupation E2E | Hôte/zone/badge, expiration, registre natif, contrôle matériel autorisé | Identité, matériel |
| NS-14 Véhicules | 1 | Entrée/sortie, annulation et reporting E2E | Flotte autorisée, parking/zone, alertes inconnus, matériel et GPS | Matériel, GPS |
| NS-15 SOS | 4 | Déclarations internes et journal | Escalade et accusés réels, homme à terre, procédure de secours et essais | Notification, matériel, protocole secours |
| NS-16 Incidents | 1 | Cycle non-P1, notes/preuves, accusé administratif P1 | Qualification/escalade P1 selon protocole approuvé, notifications et preuve de résolution, sources liées | Protocole P1, notifications |
| NS-17 Control 360 | 4 | Instantané multisite et agrégats | Flux supervisés, cohérence multi-org, fraîcheur, dégradations et charge réelle | EDGE, flux, hébergement |
| NS-18 EDGE | 4 | Spool et vérification virtuelle | Identité gateway, transport authentifié, panne/reconnexion, matériel et autonomie locale | Matériel, certificats, hébergement |
| NS-19 Compatibilité | 4 | Inventaire et provision déclarative | Matrice modèles/firmware, essais réels et preuve par configuration, aucun badge certifié sans test | Catalogue, appareils, installateurs |
| NS-20 Maintenance | 1 | Ordre, revue, coûts, catalogue, prochain entretien | Récurrence configurée, déduplication, licences/fin support, disponibilité équipements | Catalogue matériel, politique entretien |
| NS-21 ERP | 1 | Registres, planning, remplacement, affectation, lien contractuel | Recettes budgets/engagements, équipe multi-agent, coûts réels, remplacement lié atomique, droits Professional | Entitlements, My NAXA, hébergement |
| NS-22 Reporting | 1 | Site/org, CSV, occupation et bilan RH | Recette consolidation overtime, sources exhaustives, exports et native, contrôle de charge | Hébergement, sources, formats |
| NS-23 Abonnements | 3 | Plans et allocation selon reçu, rapprochement local | Quotas et droits effectifs par plan, extensions, expiration et cas de renouvellement réels | Arbitrages tarifs/quotas, My NAXA |
| NS-24 Paiements | 3 | Reçu fournisseur requis, allocation isolée | Orange/MTN/banque, rapprochement et déduplication réels, factures et litiges | Fournisseurs, comptes receveurs |
| NS-25 Livecare | 3 | Tickets, agent, pièces et FAQ E2E | Agent réel connecté, notification, audio/vidéo/écran consentis, SLA | Support, transport, hébergement |
| NS-26 Notifications | 3 | Intentions et consentement | Réception réelle push/SMS/mail/WhatsApp, désabonnement et suivi erreurs | Fournisseurs, configuration |
| NS-27 Assistant IA | 3 | Aide/FAQ et parcours partiels | Modèle et corpus autorisé, réponses fondées, refus hors périmètre, évaluation qualité | Corpus, fournisseur, budget |
| NS-28 Langues | 3 | Navigation FR/EN et Fulfulde partiel | Toutes chaînes Web/native, formulaires/erreurs, revue humaine Fulfulde | Traducteurs, corpus |
| NS-29 Administration | 2 | Administration site et délégation partielle | Configuration centrale versionnée, révocation et contrôles de séparation des tâches | IAM, My NAXA |
| NS-30 Audit | 2 | Journaux, accès, export et rétention | Traçabilité exhaustive, détection altération, rétention légale et export distant testé | Stockage, politique rétention |
| NS-31 Stockage/preuves | 2 | Intégrité, partage/retrait et legal hold E2E | Stockage privé hébergé, contrôle octets, clés, conservation/effacement et accès réel | Stockage, politique données |
| NS-32 Offline/sync | 3 | Outbox et validation de préférences, EDGE spool | Queue native/Web durable et chiffrée, conflits, dédoublonnage, sync réelle sans action physique fictive | IAM, hébergement, matériel |
| NS-33 Intégrations | 3 | Frontières et révocation candidates | API famille authentifiée, scope, révocation et preuve aller-retour My NAXA | Identité, autres apps |
| NS-34 Backup/recovery | 2 | Restauration synthétique historique PASS | Corriger dernier écart fingerprint, preuve upgrade courant, restauration hébergée isolée, RPO/RTO et stockage | Environnement QA, politique reprise |
| NS-35 Partenaires | 2 | Registre, validité et révision | Rôles tiers réels, cycle contrat/fin de droits, accès limité, preuves habilitations | IAM, partenaires, arbitrages |

## Plan de convergence (exécution autonome uniquement en laboratoire)

- A — Socle: IAM/RLS, journaux et migration, restauration, QA distincte. Gate : données/ACL/contraintes/fonctions identiques, refus non autorisé, zéro secret. NS01/29/30/31/32/33/34.
- B — Opérations: achever les parcours ERP/RH, maintenance, visiteurs/véhicules, incidents et reporting en parallèle avec A ; chaque scénario positif, négatif, reprise, concurrence, Web et Android. NS05/06/13/14/16/20/21/22.
- C — Services: quotas/entitlements et cycle paiement sans faux reçu, support réel et notifications, IA et traduction. NS23/24/25/26/27/28/35. Fournisseurs et décisions explicitement requis avant vert.
- D — Sécurité spécialisée: preuve des transports et dispositifs en environnement qualifié, alarmes/centrale locales indépendantes, vérification des états, consentement et données. NS02/03/04/07/08/09/10/11/12/15/17/18/19. Aucune intervention matérielle simulée n'est une preuve réelle.

Les ensembles A–D sont des dépendances de convergence, non une nouvelle répartition des BULK. Aucun module ne passe vert par une simple modification du registre. Chaque preuve doit désigner révision, test, acteur, contexte et résultat ; les exclusions nécessitent une décision tracée. Les paramètres CDC §31 restent soumis aux arbitrages existants. L'absence de preuve maintient un statut ouvert. Le fichier JSON est un inventaire conservateur (false = preuve finale non acquise, non absence de tout code). Le contrôle `node docs/naxa-security/contracts/closure-gate.mjs` valide la structure ; `--release` échoue tant que la clôture stricte n'est pas documentée. Ce contrôle n'exécute pas les recettes ni ne vérifie les preuves externes ; revue contradictoire requise avant changement de statut. Aucun déploiement ou migration autorisé par ce registre.
