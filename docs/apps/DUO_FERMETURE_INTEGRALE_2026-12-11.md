# DUO — Registre exécutoire de fermeture intégrale (11/12/2026)

Périmètre HOTEL et CAMPUS237 uniquement. Baseline 258 lignes : 107 vert laboratoire, 58 partiel, 93 à qualifier. Les 151 lignes non vertes sont affectées exactement une fois à un lot primaire ; les dépendances transverses ne sont pas comptées deux fois. La stratégie ne remplace pas les preuves du registre P04. Aucun vert hébergé ni physique déduit d'un test laboratoire. Pas de déploiement partiel.

| Lot | Domaine | Réserves assignées |
|---|---|---:|
| B01 | Infrastructure, restauration, coûts et capacité | 2 |
| B02 | Invariants et transactions métier : qualification individuelle | 8 |
| B03 | Raccordements, identités, autorisations et isolation | 31 |
| B04 | Parcours Web/Android et parité fonctionnelle | 30 |
| B05 | UI/UX, visibilité des états, accessibilité et bilinguisme | 17 |
| B06 | Sécurité, abonnements, notifications, connecteurs et obligations externes | 57 |
| B07 | Offline, résilience, CI, endurance et terrain | 6 |
| B08 | Contre-audit intégral (toutes les 258 exigences et V01–V09) | 258 à contre-auditer |

B01 et B06 : aucune ressource payante ; quota Supabase confirmé, fournisseur et environnement dédiés requis. B07 : 72h physiques non substituables. B08 : revue de provenance des 18 preuves V01–V09 et qualification individuelle des 258 critères, aucune promotion automatique.

## B01 — Infrastructure, restauration, coûts et capacité

| ID | Exigence exacte | État et écart restant du registre source |
|---|---|---|
| C32-77 | Les sauvegardes peuvent être restaurées. | PARTIEL — [48735542979](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48735542979) restauration PostgreSQL 17 isolée, cinq tables DUO, empreintes identiques et RLS conservée ; autres données et sauvegardes distantes Campus, RPO/RTO et exercice hébergé à qualifier |
| C32-80 | Les coûts et limites d'hébergement sont mesurés avant montée en charge. | À QUALIFIER — Identity V2, parent-access, P02 ; sauvegarde/restauration, exploitation et couverture permissions à prouver |

## B02 — Invariants et transactions métier : qualification individuelle

| ID | Exigence exacte | État et écart restant du registre source |
|---|---|---|
| H14-01 | Une chambre ne peut pas être vendue deux fois pour les mêmes dates ; une réservation hors connexion en conflit devient « à replacer » avec alerte au manager. | PARTIEL — P04 11,21,41 : deux workers exclusifs, groupes atomiques sur même registre des nuitées, conflit offline et alerte persistée ; livraison manager non prouvée |
| C32-04 | Un bordereau contient les bonnes rubriques et montants. | À QUALIFIER — enrolment-transition, enrolment-exception, payment-audit, payment-transaction, sibling-session ; identité, circuit officiel et pièces à prouver |
| C32-08 | Une transaction incertaine est mise en file humaine. | À QUALIFIER — enrolment-transition, enrolment-exception, payment-audit, payment-transaction, sibling-session ; identité, circuit officiel et pièces à prouver |
| C32-09 | Un reçu officiel n'est jamais remplacé par un reçu interne. | À QUALIFIER — enrolment-transition, enrolment-exception, payment-audit, payment-transaction, sibling-session ; identité, circuit officiel et pièces à prouver |
| C43-12 | Une résolution peut générer des actions, responsables et échéances. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver ; nouvelle construction : association-p04-lab : résolutions, responsables et échéances persistées, test 53 en attente |
| C43-35 | Chaque offre possède une date de validité et un historique. | À QUALIFIER — school-finder ; publication, conversation et historique à prouver |
| C47-36 | Learning Recovery propose une remédiation sans diagnostic ni décision automatique. | À QUALIFIER — revision-plan, school-intelligence, family-assistant, portfolio-append ; Skill Passport et transparence complète à prouver |
| C47-37 | Skill Passport conserve la provenance et le statut de chaque compétence. | À QUALIFIER — revision-plan, school-intelligence, family-assistant, portfolio-append ; Skill Passport et transparence complète à prouver |

## B03 — Raccordements, identités, autorisations et isolation

| ID | Exigence exacte | État et écart restant du registre source |
|---|---|---|
| H14-07 | Un manager ne voit que son hôtel ; la direction voit tous les hôtels du groupe ; le client fidèle d'un hôtel est reconnu dans un autre hôtel du groupe. | PARTIEL — P04 45 : compte fidélité par organisation, crédit séjour réglé unique, récompense stock/points atomique ; reconnaissance client multi-hôtels et permissions direction réelles à prouver |
| H14-11 | Un accès créé par l'administration n'ouvre que les applications et les modules du palier choisi ; aucune inscription n'est possible depuis l'application. | À QUALIFIER — Socle identité/abonnement/SMS ; preuve application dédiée nécessaire |
| C32-12 | Les pièces et données sensibles ne sont visibles que par les rôles autorisés. | À QUALIFIER — enrolment-transition, enrolment-exception, payment-audit, payment-transaction, sibling-session ; identité, circuit officiel et pièces à prouver |
| C32-13 | Chaque professeur dispose d'un compte personnel. | À QUALIFIER — teacher-session, learning-plan, curriculum-configuration, capsule-publication ; parcours enseignant/parent complet à prouver |
| C32-14 | Le chef d'établissement affecte les classes, matières et périodes. | À QUALIFIER — teacher-session, learning-plan, curriculum-configuration, capsule-publication ; parcours enseignant/parent complet à prouver |
| C32-15 | Le professeur ne voit que ses affectations. | À QUALIFIER — teacher-session, learning-plan, curriculum-configuration, capsule-publication ; parcours enseignant/parent complet à prouver |
| C32-21 | Le censeur peut confirmer et affecter un remplaçant ou une activité de substitution. | PARTIEL — Campus 244–250 : remplacement/report persistant et vérification ; parcours complet et notification à prouver |
| C32-56 | Un parent accède seulement à la communauté d'une école où son lien est vérifié. | À QUALIFIER — community-moderation, parent-access ; recours, contenu et cloisonnement de bout en bout à prouver |
| C32-57 | Les communautés d'établissements distincts sont cloisonnées. | PARTIEL — P04 37–38 : accès auteur/modérateur limité école/groupe, audit et notices persistés ; isolation de toutes vues et canaux COMMUNITY non qualifiée |
| C32-72 | Un professeur ne peut pas consulter finance ou santé sans habilitation spécifique. | À QUALIFIER — Identity V2, parent-access, P02 ; sauvegarde/restauration, exploitation et couverture permissions à prouver |
| C32-73 | Un directeur ne voit que son école. | PARTIEL — [48733674900](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48733674900) E2E HTTPS identité signée et SQL réel : direction limitée à son établissement sur parcours tâches, site étranger refusé ; toutes fonctions et identité distante à qualifier |
| C32-74 | Un promoteur ne voit que ses établissements et droits autorisés. | À QUALIFIER — Identity V2, parent-access, P02 ; sauvegarde/restauration, exploitation et couverture permissions à prouver |
| C32-78 | Les permissions sont testées positivement et négativement. | PARTIEL — Campus 230–232, P02 et P03 : refus scope et droit testés ; matrice complète à qualifier |
| C32-87 | Un parent ne voit les données du système tiers qu'après authentification, association vérifiée et contrôle des droits de garde. | PARTIEL — [P04 17–18 et 35](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48737324084) : lien d'identité en conflit refusé à l'ingestion, accès autre enfant refusé ; authentification et droits de garde réels à qualifier |
| C32-88 | Un parent ne peut consulter que les catégories partagées par l'établissement et autorisées pour son lien avec l'enfant. | PARTIEL — P04 17/18/86 : refus catégories non autorisées, projection limitée, lien enfant et absence de grant refusés ; contrôle établissement et matrice distante restant [preuve](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843941) |
| C32-89 | Les données d'un autre élève, d'une autre famille ou d'un autre établissement ne sont jamais accessibles par changement d'identifiant ou manipulation d'API. | PARTIEL — [P04 17–18 et 35](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48737324084) : lecture sur enfant étranger refusée et source multi-école incohérente rejetée ; endpoints réels, famille et tenants complets à qualifier |
| C43-01 | Une association APE possède un compte institutionnel rattaché à une école. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver |
| C43-13 | Un parent ne voit aucune convocation individuelle d'une autre famille. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver |
| C43-14 | L'APE ne consulte pas les dossiers individuels d'élèves par défaut. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver |
| C43-15 | Une convocation est adressée uniquement au tuteur habilité. | PARTIEL — P04 57/84 : destinataire et contexte parent liés, autre identité et absence de grant refusées ; émission autoritative et livraison réelle restant [preuve](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843941) |
| C43-20 | Le compte rendu reste visible seulement aux personnes autorisées. | À QUALIFIER — summons-workflow, school-notification, meeting-access ; rappels et transport à prouver |
| C43-22 | L'élève conserve le même identifiant transversal CAMPUS237 au fil de son cursus, si son attribution et son usage sont légalement validés. | À QUALIFIER — portfolio-append, school-transfer, transfer-repair ; signature réelle, QR et droits légaux à prouver |
| C43-23 | Le matricule national et les références locales restent séparés. | À QUALIFIER — portfolio-append, school-transfer, transfer-repair ; signature réelle, QR et droits légaux à prouver |
| C43-24 | Une école ne peut pas écraser ou supprimer l'événement scolaire émis par une autre école. | PARTIEL — P04 46 : stockage append-only, signatures par émetteur et aucun effacement dans le transfert ; droit légal et tests explicites mutation étrangère à qualifier |
| C43-48 | Le transfert du livret exige une démarche distincte et autorisée. | À QUALIFIER — admission-visit, visit-reschedule, p04-school-lab, school-transfer ; créneau transactionnel, rappels, préinscription et autorisation transfert à prouver |
| C47-24 | Un parent ne voit que le bus affecté à son enfant et les trajets autorisés. | PARTIEL — P04 13–14 : périmètre enfant et véhicule autorisés ; source autoritaire non montée |
| C47-40 | Les réponses de l'assistant ne dépassent jamais les droits de l'utilisateur. | PARTIEL — P04 85 : assistant structuré vérifie droits source publiée/enfant/site, refuse expiration et extrait champs autorisés ; tous intents et intégration distante restant [preuve](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843941) |
| C49-05 | Le lien parent-enfant provenant d'un système tiers doit être vérifié avant l'ouverture des données. | PARTIEL — P04 17–18 : résolution de confiance et conflit refusé ; identité réelle non montée |
| C49-06 | Les restrictions de garde et les habilitations de chaque tuteur s'appliquent également aux données tierces. | PARTIEL — P04 86 : projection de catégorie autorisée et lien enfant, absence de grant refusée ; restrictions de garde autoritatives et API réelle à qualifier [preuve](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843941) |
| C49-14 | Un parent ou un établissement ne peut pas accéder aux données d'un autre tenant en modifiant une référence d'API. | PARTIEL — P04 17 : lecture enfant/catégorie refusée ; API réelle non qualifiée |
| C50-03 | l'école garde le contrôle des catégories de données qu'elle autorise à partager ; | PARTIEL — P04 86 et 17/18 : filtrage catégories et périmètre du grant en laboratoire ; configuration établissement, contrats et exploitation réelle à prouver [preuve](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843941) |

## B04 — Parcours Web/Android et parité fonctionnelle

| ID | Exigence exacte | État et écart restant du registre source |
|---|---|---|
| C32-05 | Le parent peut charger une preuve et suivre son statut. | À QUALIFIER — enrolment-transition, enrolment-exception, payment-audit, payment-transaction, sibling-session ; identité, circuit officiel et pièces à prouver |
| C32-16 | Le programme applicable est visible par niveau et matière. | À QUALIFIER — teacher-session, learning-plan, curriculum-configuration, capsule-publication ; parcours enseignant/parent complet à prouver |
| C32-17 | Le professeur prépare le cours dans l'application. | À QUALIFIER — teacher-session, learning-plan, curriculum-configuration, capsule-publication ; parcours enseignant/parent complet à prouver |
| C32-18 | Le professeur peut enregistrer une capsule de préparation sans filmer les élèves. | PARTIEL — Campus 29–31 : capsule approuvée, refus élèves dans vidéo et taille ; capture et contrôle média réels non qualifiés |
| C32-19 | Le parent voit le programme prévu du jour. | À QUALIFIER — teacher-session, learning-plan, curriculum-configuration, capsule-publication ; parcours enseignant/parent complet à prouver |
| C32-22 | Le parent voit le cours réellement en cours, le statut de l'enseignant et l'heure de mise à jour. | PARTIEL — P04 39,42 : vue parent contrôlée par enfant/classe, état et horodatage, durée manquante ; vue temps réel enseignant/remplaçant complète non qualifiée |
| C32-24 | Une copie scannée est associée au bon élève et à la bonne évaluation. | À QUALIFIER — scan-review, evaluation-publication, living-report, report-closure, school-notification ; OCR/UI, publication officielle et notification à prouver |
| C32-25 | Une page manquante ou un doublon est détecté. | PARTIEL — Campus 197 et 72 : page manquante et doublon résultats ; double page OCR à vérifier |
| C32-26 | Une note illisible ou hors barème est bloquée pour vérification. | PARTIEL — Campus 198,72 : confiance basse et notes invalides rejetées ; OCR réel non qualifié |
| C32-27 | Le professeur visualise la copie et la note extraite. | À QUALIFIER — scan-review, evaluation-publication, living-report, report-closure, school-notification ; OCR/UI, publication officielle et notification à prouver |
| C32-29 | Le bulletin provisoire se met à jour après validation. | PARTIEL — P04 27 et historique Campus 129–132 : notes publiées et recalcul rang persistés ; bulletin provisoire recalculé via moteur existant mais non monté dans nouvel adaptateur |
| C32-30 | Le bouton DIFFUSER est bloqué tant que les éléments requis ne sont pas traités. | PARTIEL — P04 28 : effectif incomplet bloque transaction publication, rollback outbox ; bouton DIFFUSER et UI réelle non montés |
| C32-34 | Un bulletin officiel peut être clôturé par la direction selon le circuit défini. | PARTIEL — Campus 185–188 : conseil/direction, calcul bulletin candidat ; publication officielle à prouver |
| C32-37 | La photo est présentée à l'agent pour contrôle visuel. | À QUALIFIER — gate-event, pickup-code-p04-lab, parent-access, P02 ; badge signé, scan et notification réelle à prouver |
| C43-04 | Le président ou membre autorisé crée une réunion physique, vidéo ou hybride. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver ; nouvelle construction : association-p04-lab : cycle réunion avec mandat, test 53 en attente |
| C43-06 | Un parent peut confirmer, décliner ou demander un autre créneau. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver |
| C43-08 | La salle d'attente et le contrôle d'accès sont opérationnels. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver ; nouvelle construction : association-p04-lab + widemeet-p03 : vérification de salle persistée, test 58 en attente |
| C43-09 | La feuille de présence conserve la distinction entre connexion technique et présence confirmée. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver |
| C43-16 | Elle peut être présentielle, vidéo ou hybride. | À QUALIFIER — summons-workflow, school-notification, meeting-access ; rappels et transport à prouver |
| C43-17 | Le parent reçoit les informations d'accès et peut confirmer ou demander un report. | À QUALIFIER — summons-workflow, school-notification, meeting-access ; rappels et transport à prouver |
| C43-21 | L'école suit les convocations en attente, tenues, reportées et clôturées. | À QUALIFIER — summons-workflow, school-notification, meeting-access ; rappels et transport à prouver ; nouvelle construction : association-p04-lab : transitions de convocation persistées, test 57 en attente |
| C43-34 | Une école partenaire publie son profil et une campagne de rentrée. | À QUALIFIER — school-finder ; publication, conversation et historique à prouver |
| C43-37 | Le parent recherche selon ses critères et peut poser une question conversationnelle. | À QUALIFIER — school-finder ; publication, conversation et historique à prouver |
| C43-41 | Le parent peut comparer plusieurs écoles. | À QUALIFIER — school-finder ; publication, conversation et historique à prouver |
| C43-42 | Il peut réserver une visite présentielle. | À QUALIFIER — admission-visit, visit-reschedule, p04-school-lab, school-transfer ; créneau transactionnel, rappels, préinscription et autorisation transfert à prouver |
| C43-44 | La visite est enregistrée et peut être suivie d'une préinscription. | À QUALIFIER — admission-visit, visit-reschedule, p04-school-lab, school-transfer ; créneau transactionnel, rappels, préinscription et autorisation transfert à prouver |
| C47-21 | Le parent voit cours prévu, cours réel, remplacement confirmé et heure de mise à jour. | PARTIEL — P04 39,42 : projection état de séance et rattrapage pour parent autorisé, confidentialité du motif ; affichage complet emploi du temps/remplacement à prouver |
| C47-22 | Le calendrier familial regroupe les enfants de plusieurs écoles. | PARTIEL — Campus 80–83 : calendrier multi-écoles et droits ; UI consolidée à prouver |
| C47-23 | Les conflits sont détectés sans déplacer automatiquement les rendez-vous. | PARTIEL — Campus 80–83 : conflit détecté, droits ; absence déplacement effectif à prouver |
| C47-32 | Le menu du lendemain est publié la veille sur le fil officiel COMMUNITY. | PARTIEL — P04 7–8, 10 : menu daté/versionné et persisté ; fil officiel UI non monté |

## B05 — UI/UX, visibilité des états, accessibilité et bilinguisme

| ID | Exigence exacte | État et écart restant du registre source |
|---|---|---|
| H14-19 | Les couleurs, le logo et la police de l'application correspondent à la charte de la section 15 ; chaque état de couleur (succès, alerte, avertissement) a une icône et un libellé ; le texte courant atteint un contraste de 4,5 : 1. | À QUALIFIER — Exports, briefing, accessibilité : conformité globale à prouver |
| H21-06 | Les liens LOYABLE et pharmacie NAXA ouvrent leurs pages publiques ; aucun espace professionnel n'est accessible. | À QUALIFIER — guest-portal ; disponibilité fournisseur et navigation externe à prouver |
| H21-07 | Les QR restaurant, bar et chambre ouvrent le bon point de service et le bon menu. | À QUALIFIER — P03 ZIPPLE et folio-policy ; QR point de service, application atomique et fournisseur à prouver |
| C32-58 | Les annonces officielles sont distinctes des publications parentales. | À QUALIFIER — community-moderation, parent-access ; recours, contenu et cloisonnement de bout en bout à prouver |
| C32-64 | Une ressource affiche source et licence. | À QUALIFIER — knowledge-access, knowledge-catalogue, opportunity-publication/application ; liens, téléchargements et modération réels à prouver |
| C32-70 | Le contenu sponsorisé est clairement identifié. | À QUALIFIER — knowledge-access, knowledge-catalogue, opportunity-publication/application ; liens, téléchargements et modération réels à prouver |
| C32-90 | Les données tierces affichent leur établissement source, leur prestataire et leur dernière date de synchronisation. | À QUALIFIER — connect-projection, connector-certification, connect-revocation, connect-p04-lab ; contrat, vraie identité, API et exploitation à prouver |
| C32-91 | Une défaillance ou un retard de synchronisation est visible et n'est pas présenté comme une information en temps réel. | PARTIEL — [P04 17–18 et 35](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48737324084) : retard marqué stale et panne source distinguée en projection ; affichage de bout en bout parent/admin restant |
| C32-95 | L'accueil parent affiche clairement l'établissement et la source logicielle de chaque dossier. | PARTIEL — P04 35 : source et école explicites dans projection ; accueil UI non monté |
| C32-96 | Les vues et notifications rassemblent les informations autorisées sans mélanger les identités, les classes ou les établissements. | PARTIEL — P04 35,27 : refus mélange identités/écoles et notices de notes autorisées ; notifications multi-sources non raccordées |
| C32-98 | Les informations absentes, non transmises, non autorisées ou indisponibles sont distinguées ; l'interface n'invente jamais une valeur. | PARTIEL — P04 35 : source en panne distinguée de no_data et droits filtrés ; états absent/non transmis/non autorisé UI à préciser |
| C32-99 | Le statut de synchronisation est visible à l'endroit où une donnée périmée pourrait induire le parent en erreur. | PARTIEL — P04 35 et 18 : état de fraîcheur dans données, panne isolée ; UI non montée |
| C43-38 | L'IA ne crée aucun tarif, place, agrément ou service qui n'existe pas dans la fiche. | À QUALIFIER — school-finder ; publication, conversation et historique à prouver |
| C47-38 | School Transparency n'expose que les indicateurs et pièces autorisés. | À QUALIFIER — revision-plan, school-intelligence, family-assistant, portfolio-append ; Skill Passport et transparence complète à prouver |
| C47-39 | School Intelligence cite le périmètre, les filtres, les sources et l'heure de calcul. | À QUALIFIER — revision-plan, school-intelligence, family-assistant, portfolio-append ; Skill Passport et transparence complète à prouver |
| C49-12 | Un retard de synchronisation est signalé au parent et dans l'espace d'administration. | PARTIEL — P04 18 : fraîcheur stale en projection ; affichage parent et admin à prouver |
| C50-09 | l'expérience parentale demeure simple malgré l'hétérogénéité des sources ; | À QUALIFIER — CONNECT et parent-access ; qualification stratégique multi-fournisseurs, contractualisation, coûts et expérience utilisateur à prouver |

## B06 — Sécurité, abonnements, notifications, connecteurs et obligations externes

| ID | Exigence exacte | État et écart restant du registre source |
|---|---|---|
| H14-12 | Un même SMS reçu deux fois ne crée qu'une opération ; un SMS contenant un OTP ou un PIN n'est ni stocké ni synchronisé ; un SMS partagé n'active jamais un abonnement. | À QUALIFIER — Socle identité/abonnement/SMS ; preuve application dédiée nécessaire |
| H14-14 | Un point dont l'abonnement est échu ne peut ni lire ni écrire sur le serveur hors écran de paiement ; ses données et son export restent disponibles. | PARTIEL — P04 67 : licence expirée refuse accès serveur dans le moteur de laboratoire et présente option paiement ; intégration gateway, conservation des données locales et export après expiration à qualifier |
| H14-15 | Un APK modifié et signé avec une autre clé ne peut pas se synchroniser et l'administration est alertée ; une version inférieure à la version minimale est bloquée. | À QUALIFIER — Cycle licence, sécurité appareil, session ; accès expiré, attestation APK et troisième appareil à prouver |
| H14-16 | Un troisième appareil ferme le plus ancien et notifie le propriétaire. | À QUALIFIER — Cycle licence, sécurité appareil, session ; accès expiré, attestation APK et troisième appareil à prouver |
| H21-05 | Un service absent de l'hôtel peut être recherché dans les catalogues ZIPPLE/NAXA SERVICES ; un catalogue indisponible ou non synchronisé est présenté comme tel. | PARTIEL — P04 34 : projection catalogues ZIPPLE/SERVICES, source absente ou périmée identifiée ; recherche/interface et flux fournisseur réels à qualifier |
| H21-08 | Un hôtel possédant restaurant et bar peut recevoir deux commandes indépendantes et les router vers les bonnes équipes. | À QUALIFIER — P03 ZIPPLE et folio-policy ; QR point de service, application atomique et fournisseur à prouver |
| H21-09 | Une commande ne crée qu'un seul ticket ; les retries et scans répétés ne produisent pas de doublons. | PARTIEL — P04 25 : une seule écriture et outbox pour même commande ; ticket source ZIPPLE réel non qualifié |
| H21-12 | Stock, recettes, prix, paiements et chiffre d'affaires restent dans le domaine ZIPPLE ; le PMS ne reçoit que les références et éléments autorisés nécessaires au folio. | PARTIEL — P04 25 : registre limité à débit/références autorisés, aucune mutation du stock ZIPPLE ; contrat réel non qualifié |
| C32-32 | Les parents reçoivent une notification de publication. | PARTIEL — P04 27–28 : outbox autorisée, dédoublonnée et atomique avec notes ; livraison non prouvée |
| C32-38 | Le parent reçoit une alerte d'arrivée et de sortie lorsque le réseau permet la livraison. | PARTIEL — P04 47 : notification générique autorisée persistée après scan ; livraison non qualifiée |
| C32-43 | Le parent ne reçoit pas de flux vidéo des caméras. | À QUALIFIER — gate-event, pickup-code-p04-lab, parent-access, P02 ; badge signé, scan et notification réelle à prouver |
| C32-44 | Seules les caméras autorisées et référencées peuvent être connectées. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-45 | Chaque caméra dispose d'une finalité et d'une zone documentées. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-47 | L'IA crée un événement potentiel et non une culpabilité. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-48 | Un humain qualifie l'alerte. | PARTIEL — Campus 193,196 et P03 : revue humaine avant publication ; interface revue à qualifier |
| C32-49 | Aucun profil individuel ni score comportemental n'est produit. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-50 | Aucune reconnaissance faciale n'existe. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-51 | Aucune écoute audio discrète n'existe. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-53 | L'accès aux images et extraits est journalisé. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-54 | Les règles de conservation sont appliquées et testées. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-55 | Le parent reçoit seulement une information pertinente autorisée concernant son enfant, jamais une image d'autres enfants. | À QUALIFIER — P03 SECURITY, safety-review ; qualification caméra/rétention/accès média à prouver |
| C32-62 | Les photos et identifiants sensibles d'enfants sont interdits dans les espaces communautaires. | À QUALIFIER — community-moderation, parent-access ; recours, contenu et cloisonnement de bout en bout à prouver |
| C32-65 | Les liens morts sont détectés. | À QUALIFIER — knowledge-access, knowledge-catalogue, opportunity-publication/application ; liens, téléchargements et modération réels à prouver |
| C32-66 | Une ressource proposée par IA passe en modération. | À QUALIFIER — knowledge-access, knowledge-catalogue, opportunity-publication/application ; liens, téléchargements et modération réels à prouver |
| C32-67 | Un partenaire non vérifié ne peut pas publier. | À QUALIFIER — knowledge-access, knowledge-catalogue, opportunity-publication/application ; liens, téléchargements et modération réels à prouver |
| C32-68 | Une publication payée expire selon la durée. | PARTIEL — Campus 149–151 : campagne sept jours et paiement vérifié ; échéance effective à prouver |
| C32-79 | Les journaux et les exports respectent les règles de conservation. | À QUALIFIER — Identity V2, parent-access, P02 ; sauvegarde/restauration, exploitation et couverture permissions à prouver |
| C32-81 | Un prestataire ne peut pas activer une connexion sans vérification, contrat et autorisation explicite de l'établissement concerné. | À QUALIFIER — connect-projection, connector-certification, connect-revocation, connect-p04-lab ; contrat, vraie identité, API et exploitation à prouver |
| C32-82 | Chaque identifiant API est dédié à un prestataire et à un périmètre d'établissement ; les scopes sont testés en autorisation et en refus. | À QUALIFIER — connect-projection, connector-certification, connect-revocation, connect-p04-lab ; contrat, vraie identité, API et exploitation à prouver |
| C32-83 | Aucun secret API n'est embarqué dans l'application mobile parent ou transmis au terminal de l'élève. | À QUALIFIER — connect-projection, connector-certification, connect-revocation, connect-p04-lab ; contrat, vraie identité, API et exploitation à prouver |
| C32-85 | Une mise à jour reçue conserve la source, l'identifiant externe, la date d'émission, la date de réception et l'historique de version. | À QUALIFIER — connect-projection, connector-certification, connect-revocation, connect-p04-lab ; contrat, vraie identité, API et exploitation à prouver |
| C32-92 | La révocation d'un connecteur coupe les nouveaux accès et flux ; le traitement des données déjà reçues suit la politique de conservation et les obligations applicables. | PARTIEL — [P04 17–18 et 35](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48737324084) : révocation de grant coupe ingestion et consultation dans le laboratoire ; invalidation des clés/tokens externes et conservation approuvée restantes |
| C32-93 | La fin d'un contrat, un incident sécurité ou une demande de retrait est traçable et déclenche les procédures prévues. | À QUALIFIER — connect-projection, connector-certification, connect-revocation, connect-p04-lab ; contrat, vraie identité, API et exploitation à prouver |
| C32-100 | Un parent peut signaler une erreur et suivre son traitement ; la correction métier est faite par le système source ou l'établissement habilité. | À QUALIFIER — CONNECT, parent-access, family-calendar ; accueil multi-prestataire, traitement erreurs et deep links à prouver |
| C32-101 | Le lien profond depuis une application partenaire n'ouvre aucune donnée avant authentification et contrôle d'accès CAMPUS237. | À QUALIFIER — CONNECT, parent-access, family-calendar ; accueil multi-prestataire, traitement erreurs et deep links à prouver |
| C32-102 | Les fonctions ACCESS/PREMIUM existantes ne sont pas altérées par l'ajout d'une source externe ; aucun supplément API côté parent n'est créé sans décision tarifaire explicite. | PARTIEL — P04 35 : aucune surcharge parent dans projection et accès existant réutilisé ; facturation et régression grille complète à qualifier |
| C43-05 | Les invitations ne sont envoyées qu'aux groupes sélectionnés. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver |
| C43-10 | L'enregistrement est désactivé par défaut. | À QUALIFIER — meeting-workflow, meeting-access, ape-minutes, P03 WIDEMEET ; comptes APE et média/mandats réels à prouver ; nouvelle construction : association-p04-lab : enregistrement non autorisé, test 58 en attente |
| C43-18 | Le lien vidéo expiré ou utilisé hors droits est refusé. | À QUALIFIER — summons-workflow, school-notification, meeting-access ; rappels et transport à prouver |
| C43-19 | Les rappels et accusés sont historisés. | À QUALIFIER — summons-workflow, school-notification, meeting-access ; rappels et transport à prouver |
| C43-31 | Les informations médicales, vidéosurveillance et messages communautaires ne sont pas inclus dans le livret. | PARTIEL — P04 46 : liste de types autorisés et signature lie type ; inspection contenu officiel et politique légale à qualifier |
| C43-32 | Une demande légale de rectification, limitation ou effacement est traitée malgré le principe d'historique non modifiable en place. | À QUALIFIER — portfolio-append, school-transfer, transfer-repair ; signature réelle, QR et droits légaux à prouver |
| C43-33 | Un QR de vérification ne révèle pas les notes à un utilisateur non autorisé. | PARTIEL — P04 46 : vérification renvoie statut uniquement ; génération/lecture QR et autorisation publique réelle à qualifier |
| C47-12 | Les modules et comptes du personnel ne génèrent aucun supplément de licence par siège ou module. | À QUALIFIER — licence-pricing, licence-census, parent-access ; facturation, consolidation et droits serveur à prouver |
| C47-33 | Les parents concernés reçoivent la notification. | PARTIEL — P04 7, 10 : outbox persistée, livraison non prouvée |
| C47-35 | Les données médicales individuelles ne sont jamais publiées dans le forum. | PARTIEL — P04 8 : données médicales structurées interdites dans le menu ; modération forum complète à prouver |
| C49-01 | Un prestataire tiers vérifié peut obtenir un accès sandbox et intégrer l'API selon la documentation. | À QUALIFIER — connect-p04-lab, connector-certification, connect-revocation, parent-access ; périmètre quatre catégories, sandbox/API/contrats, intégration multi-source, audit et rétention réels à prouver |
| C49-02 | Une connexion de production exige un contrat valide et l'autorisation de l'établissement concerné. | À QUALIFIER — connect-p04-lab, connector-certification, connect-revocation, parent-access ; périmètre quatre catégories, sandbox/API/contrats, intégration multi-source, audit et rétention réels à prouver |
| C49-16 | Les accès, exportations, erreurs et révocations sont enregistrés dans le journal d'audit. | À QUALIFIER — connect-p04-lab, connector-certification, connect-revocation, parent-access ; périmètre quatre catégories, sandbox/API/contrats, intégration multi-source, audit et rétention réels à prouver |
| C49-17 | Aucune donnée médicale détaillée, discipline confidentielle, message privé ou image de surveillance n'est partagée par défaut. | PARTIEL — Campus 47 et P04 17–18 : champs inconnus et catégories non autorisées rejetés ; périmètre quatre catégories |
| C49-19 | La donnée source et la donnée affichée peuvent être rapprochées à partir de leurs identifiants et de leur historique. | PARTIEL — P04 17 : identifiant source et versions conservés ; rapprochement source réel à prouver |
| C49-20 | Les fonctions parentales essentielles restent accessibles selon la grille ACCESS/PREMIUM ; l'arrivée d'un connecteur externe ne modifie pas les droits légaux du parent ni les tarifs décidés en V3.0.3. | PARTIEL — P04 35 et Campus 153–156 : parentAccess réutilisé, absence de surcharge dans projection ; facturation réelle à qualifier |
| C50-02 | le prestataire n'a pas à céder son logiciel ni à fusionner sa base dans CAMPUS237 ; | À QUALIFIER — CONNECT et parent-access ; qualification stratégique multi-fournisseurs, contractualisation, coûts et expérience utilisateur à prouver |
| C50-04 | chaque donnée conserve sa provenance, son état de publication et sa fraîcheur ; | PARTIEL — P04 35 et 17–18 : provenance et fraîcheur conservées, ingestion exige publication ; autres catégories et UI à qualifier |
| C50-07 | un connecteur peut être suspendu ou remplacé sans casser le compte familial ni effacer les historiques qui doivent légalement être conservés ; | À QUALIFIER — CONNECT et parent-access ; qualification stratégique multi-fournisseurs, contractualisation, coûts et expérience utilisateur à prouver |
| C50-08 | les coûts, responsabilités et règles de facturation sont définis avant contrat ; | À QUALIFIER — CONNECT et parent-access ; qualification stratégique multi-fournisseurs, contractualisation, coûts et expérience utilisateur à prouver |
| C50-10 | les fonctions essentielles restent conformes au principe ACCESS et aucune évolution tarifaire n'est appliquée sans validation. | PARTIEL — P04 35 et Campus 153–156 : ACCESS conservé pour projection et pas de supplément déclaré ; aucune preuve facturation de production |

## B07 — Offline, résilience, CI, endurance et terrain

| ID | Exigence exacte | État et écart restant du registre source |
|---|---|---|
| H14-13 | Hors connexion : toutes les fonctions locales marchent ; au retour du réseau, synchronisation sans doublon ; au-delà de la tolérance, accès restreint. | À QUALIFIER — P02 IndexedDB/Room et gateway ; couverture offline intégrale non prouvée |
| H21-19 | Tester les événements fumée/incendie compatibles, l'autonomie locale du système certifié tiers et les alertes NAXA, sans prétendre remplacer le contrôleur matériel ou les secours humains. | À QUALIFIER — NAXA SECURITY : matériel certifié et autonomie à qualifier |
| C32-75 | Les opérations hors connexion se synchronisent sans doublon. | PARTIEL — P02 : IndexedDB 48/48 et Room 18/18 ; périmètre commandes qualifiées, pas toutes opérations |
| C32-76 | Les conflits sont visibles et résolus selon règles explicites. | PARTIEL — P02 et P04 11,21 : conflits retenus et réservation à replacer ; résolution manuelle UI à qualifier |
| C47-30 | Les alertes de zone et retards sont testées avec perte de réseau et GPS. | PARTIEL — P04 14 : dégradation GPS/réseau testée ; alertes zone/retard non construites |
| C49-18 | Le système fonctionne avec une synchronisation incrémentale et reprend après interruption sans perte ni doublon. | PARTIEL — P04 17 : versions ordonnées, réouverture et reprise, curseur fournisseur/charge à prouver |

## Critères de sortie
Chaque ID doit être rapproché d'une assertion précise, d'un commit et d'une campagne réussie. Une preuve négative est obligatoire pour toute exigence d'autorisation, de confidentialité ou de transaction. Le changement de statut est effectué dans P04, puis ce registre est recalculé ou annoté. Le lot B08 est interdit avant la vérification de toutes les exigences et des verrous physiques/hébergés.

11/12/2026 — C32-84 et C49-10 retirés des réserves B06 après réussite P04 83. B03 33, B06 57, total 90 réserves prioritaires. Les preuves hébergées restent obligatoires.


### 11/12/2026 — Reprise simultanée B03/B06/B04/B05 et correction des ressources CI familiales
Campagnes de reprise vérifiées : [48738736065](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48738736065) technique 5/5 SUCCESS ; [48738702044](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48738702044) Chromium 2/2 SUCCESS, marqueurs TASK_ACTIONS_UI 3/3, TASK_PAGINATION_UI et TASK_SESSION_EXPIRY sur deux viewports de chaque app ; [48738736035](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48738736035) émulateurs 2/2 SUCCESS, NATIVE_TASK_ACTION 3/3 et NATIVE_TASK_UI 3/3 par app, OFFLINE_72H_ACCELERATED et NATIVE_TASK_PROVIDER 1/1 par app. P04 83/83 acquis. [48738736088](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48738736088) famille 3/4 : job Android 149825459696 échoué sur :naxa-services:mergeDebugResources, invalid unicode escape sequence. SDK/wrapper et restauration de configuration réels ne sont plus la cause signalée. Correctif minimal hors DUO explicitement requis pour CI commune : 1d9c03a0/80fa895b échappement de 16 apostrophes ASCII FR + 1 EN dans NAXA SERVICES strings.xml, aucune modification des textes rendus ou métier. Les premières relances familiales sont annulées par concurrency, dernière [48740843921](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843921) pending au relevé ; ne pas déclarer le vert avant preuve.
B03/B06 CAMPUS : 25f136f8 limite projection familiale multi-fournisseur aux champs canoniques, élimine champs hors contrat, refuse catégories héritées/prototype, valeurs imbriquées et métadonnées temporelles négatives. 2bf531ac puis 777fb4bf contrôle APE id/mandat actif/rôle président ou secrétaire uniquement pour réunion d'association, préserve réunion institutionnelle et interdit mandat APE sur celle-ci ; 8df42fd6 lie le contexte de convocation à l'identité du parent destinataire ; bc98832c refuse asOf négatif de l'assistant. 19f0eca6 trois tests ciblent C43-02/15, C47-18/40, C32-88/C49-06/C50-03. [48740608009](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740608009) 85/86, trois nouveaux tests réussis, test 58 WIDEMEET échoué car garde APE trop large sur réunion institutionnelle. Correctif 777fb4bf et 97de167d rajoute scénario institutionnel et mandat absent, campagne [48740843941](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843941) queued au relevé. Aucune reclassification avant recette complète verte et revue de la portée. Tests reposent sur données et résolveurs de laboratoire, pas sur contrats, accès ou opérateurs réels.
B04/B05 : dd756744 enrichit les 3 tests Compose existants par assertions état/échéance FR/EN et absence de tâches après confirmation ; [48740640973](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740640973) 2 jobs en cours. e29c26d8 assertions navigateur libellés et échéance FR et état vide ; [48740673120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740673120) 2 jobs en cours. [48740843942](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48740843942) qualification technique à jour en file. Aucun nouveau statut CDC UI avant preuve spécifique. Recompte conservé 105 verts labo /54 partiels /99 à qualifier sur 258, B03 33, B06 57, B04 30, B05 17, total 153 réserves. P04 PARTIEL, BMS13L/4P inchangé, quota permanent 2/2 et terrain/physique non résolus. Pas de production ou ressource payante ; seule intervention hors DUO = 2 XML ressources NAXA SERVICES nécessaires au gate familial. Reprise : contrôler campagnes finales, qualifier individuellement uniquement preuves admissibles, poursuivre lots, corriger tout échec. Ne pas confondre succès CI dédié et autorisation de livraison intégrale.

11/12/2026 — Recompte exact 107/58/93, 151 réserves ; B03 31, B06 57, B04 30, B05 17. C43-02 et C47-18 vert laboratoire seulement.
