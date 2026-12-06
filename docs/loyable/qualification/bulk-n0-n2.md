# Registre de recettes bulk N0/N1/N2 — 29 novembre 2026
Un changement de ce fichier déclenche les sept workflows sur la même révision, sans déploiement. Les jobs sont indépendants, aucune assertion supprimée, succès/skipped/cancelled distingués.

| Niveau | Workflow | Recettes couvertes |
|---|---|---|
| N0 | loyable-n0-qualification.yml | intégrité archives, inventaire source, policy tarifs/accès/parrainage/quittances, RLS PostgreSQL 17, SLA horaires et réponse humaine |
| N1 | loyable-n1.yml | session Web, bridge, Chromium simulé, build PWA et assets, tests unitaires Android, APK |
| N1 | loyable-n1-auth.yml | GoTrue/REST réel local, connexion, changement mot de passe, récupération, révocation, CGU/PC, rôles/MFA, Chromium réel, QR, parrainage et rapprochement SMS synthétique N2 |
| N1 | loyable-n1-device.yml | instrumentation Android 15, PIN, verrouillage et tests appareil; les scénarios connectés nécessitent fixture dédiée |
| N1 | loyable-n1-native-journeys.yml | fixture GoTrue HTTPS, opérateur MFA, provisionnement, récupération, revue parrainage, QR universel et bailleur, rattachements, sticker natif |
| N2 | loyable-n2.yml | parser SMS (MTN/Orange, montants, OTP/PIN, destination), PostgreSQL 17 : tarifs, quantité, devis, accès, rappels, suspension, rejeu, parrainage, remboursement et ACL |
| N1/N2 | loyable-sticker.yml | hash visuel et logos officiels, Chromium, pixels, financement conditionnel, QR distincts, PNG/PDF et décodage |

## Recettes complémentaires non démontrées par les workflows
N0 : compatibilité du schéma hébergé et isolation réelle entre applications. N1 : accès sur domaine réel et App Links, contrôle appareil physique. N2 : enrôlement et capture indépendante sur téléphone bénéficiaire réel, authenticité opérateur, livraison FCM H-72 et planification, quantité issue du patrimoine N4, garde des futurs écrans métier, revue/compensation administrative selon arbitrage, publication Marketplace réelle. Ne pas confondre les tests synthétiques avec ces preuves. Aucun paiement, frais ou mutation distante autorisé dans ce bulk.

## Extension fonctionnelle prioritaire
Chromium réel : presse-papier parrainage et bailleur, accusé de lecture H−72, choix Orange Money, déclaration invalide bloquée, invitation locataire existant et refus, annulation rotation QR, rotation et révocation. Android connecté : consultation, préparation, déclaration incomplète refusée, déclaration en attente, QR de parrainage, lecture rappel. Les sept workflows sont relancés par ce registre. Les preuves physiques/hébergées restent séparées.

## N3 simultané
Le bulk déclenche aussi la qualification N3 isolée (rejeu des accusés de lecture H−72, collision, accès et révocation, refus des écritures directes). Le périmètre est CAP-07/39 ; notifications distantes et briefings complets restent N6 selon §33 du cahier.

N3 Web : interaction réelle de lecture de rappel hors connexion, état local explicite, retour réseau, retry et accusé serveur. Le fixture Chromium active désormais les trois chambres effectivement payées avant le devis Orange ; le refus de renouvellement avec quantité divergente n'est pas supprimé.

N3 Android : Room à scope org/membre/appareil, reprise manuelle, validation stricte du reçu, refus de collision et test instrumenté de déduplication/isolation/panne. Parcours natif connecté utilise désormais le même RPC et vérifie la disparition de l'événement après reçu.

N3 brouillons privés : sauvegarde et réouverture de texte et pièce PDF/image locale, suppression, isolation par identité et appareil, chiffrement AES-GCM et refus de données invalides. Pas d'envoi métier avant N5. CI Web isolée du workspace global (Rollup indisponible), fixture facturation Android distincte, trois parcours natifs obligatoires.

Recettes N3 additionnelles : brouillon Chromium hors ligne, restauration, vérification du ciphertext et clé non exportable, retrait de pièce et suppression ; instrumentation Android stockage chiffré, autre membre, rôle interdit, type invalide, réouverture et suppression. Reprise Web sur événement online ; Android une tentative différée en écran actif, sans travail de fond permanent.

Contrôle natif : chaque parcours indépendant utilise une installation de fixture distincte ; limite serveur cinq connexions/15 minutes conservée ; message d'échec diagnostic HTTP sans identifiant ni secret.

N3 stockage serveur privé : contrat staging locataire lié au rattachement actif, upload immuable, lecture et suppression, refus des accès directs/publics et des rôles tiers, vérification des octets réels dans Supabase local. Pas de transmission métier ni partage avec bailleur avant les modules logement/maintenance. Reprise auto Web sans clic, Android retry périodique en écran actif. 

N3 natif réel : interruption du transport injectée uniquement dans fixture, clic lecture, attente visible, aucun Lu, retour réseau et reprise automatique sans clic, disparition de la file. Brouillon locataire UI Compose sauvegardé, restauration après changement d'espace, suppression. XML exige les deux tests de stockage N3 effectivement exécutés, pas de skipped. Contrat stockage : rattachement terminé refuse lecture et écriture.

N4 ouvert : CAP-10 à CAP-22. Première chaîne opérationnelle patrimoine/logement/bail/échéance/confirmation manuelle, backend transactionnel et vues Web/Android. Recettes N4 dédiées PostgreSQL + interactions connectées à ajouter au même bulk ; aucun vert sur CAP entier avant preuve. N3 natif renforcé 46243836574 a échoué sur un timeout locataire : attente UI et diagnostics améliorés sans retirer le scénario.

N4 : recette PostgreSQL dédiée (scope, garde abonnement, idempotence, collision, quantité inventaire, chevauchement, échéance unique mensuelle, encaissement partiel et refus dépassement) et parcours Chromium réel (logement, bail, échéance, encaissement, persistance). Les pages Android et Web sont raccordées au même RPC. Pas de diminution implicite de quantité antérieure : rapprochement préalable si inventaire historique divergent.

N4 Compose connecté : 4e parcours obligatoire, création logement, bail, échéance, confirmation explicite encaissement et solde réel. Correction immédiate de l'ambiguïté PL/pgSQL label/channel dans les projections de lecture (46245250861 FAILURE). Recette relancée.

N4 reçu officiel : PNG/PDF partageables, QR opaque durable, archive immuable transactionnelle, accès authentifié propriétaire ou locataire historique y compris après suspension/fin rattachement. Reprise du moteur sticker PNG/PDF. Arriérés calculés à partir des soldes échus, sans double report. N3 : coroutine Compose stable pendant reprise ; pas d'écriture d'état en annulation. Recettes de stockage et export à confirmer.

N4 : reprise d'arriérés historiques justifiés par période avant bail, refus doublons, archive antérieure immuable. Reçu Web/Android : PNG/PDF, partage système (Web fallback téléchargement), QR URL stable sans données nominatives, recettes Chromium téléchargement et lecture après navigation. Android FileProvider privé et export SAF. Aucun faux paiement ni quittance prématurée.

N4 recettes supplémentaires : paiement final avec arriérés distincts, archive historique inchangée, projection arriérés 80 000, import historique UI Web, lecture QR natif ZXing, PNG décodé, PDF A4 ouvert par PdfRenderer, contrôles boutons téléchargement/partage. Lancement simultané.

N4 CAP-13 échéancier mensuel transactionnel borné au bail, jour 31 rabattu au dernier jour du mois, rejeu stable et absence de doublons. CAP-15 quittance indépendante du reçu, uniquement période de loyer soldée, QR et lecture historique, rendu A4 PNG/PDF distinct. N3 baseline 587d5a2a 9/9 SUCCESS.

Recettes N4 ajoutées : calendrier jour 31 et février, absence de quittance avant solde, encaissement final, quittance distincte et téléchargement PDF Chromium, parcours Compose et QR ZXing. Ne pas confondre quittance du mois avec dette totale.

N4 CAP-17/18 tranches : registre devis/dépenses par logement, dépenses réelles séparées des devis, lien optionnel au devis même logement, caution reçue/restituée/retenue avec justification, contrôle solde et chronologie. UI Web/Compose, synthèse mensuelle de trésorerie hors caution et liste calendrier des échéances. Pas de refacturation, pièces privées, compte propriétaire/commission ou comptabilité complète prétendus terminés.

N4 E2E finances : création devis, dépense réelle associée, caution reçue, restitution, synthèse séparée (montants réels) sur Chromium et Compose connecté. Contradictions SQL : accès étranger, doublon, solde négatif, retenue justifiée. Aucun test retiré.

Correction Chromium finance : labels explicites sur les contrôles de formulaire, notamment Bail. Export artefact CI limité aux quatre fichiers PNG/PDF synthétiques des recettes. Aucun fichier de session ou donnée réelle.

Correction recette Android : remplacement explicite du texte des champs préremplis au lieu d'ajouter au jour 5, aux dates et montants existants ; diagnostics de sélection et stack XML même en échec, sans secrets de fixture.

Quittance : présentation non ambiguë des arriérés hors période (non couverts), solde limité à la période. Parité de libellés Web/Android. Nouvelle non-régression globale.

CAP-18 reçu de versement caution uniquement après enregistrement reçu ; archive append-only et QR historique, documents PNG/PDF, noms lisibles LOYABLE_Caution/Recu/Quittance, référence entière, date Douala/période. Tests SQL replay, ACL, restitution sans altération et fin abonnement, Chromium export, Android QR. Correction N3 callbacks Compose sur Main et drapeau fenêtre protégé ; relance globale.

Contrôle contradictoire reçu de caution : invariants séparés du loyer (montant reçu, dépôt avant/après, zéro dette locative) et assertion des trois préfixes fichiers réels, sans fausse échéance. Relance bulk.

Historique des justificatifs owner/tenant, pagination 50, consultation après expiration/fin bail, projection minimale et contrôles d'identité serveur, aucune recherche publique. Recettes SQL/Web/Android. Ne pas exiger QR pour accéder aux propres documents.

CAP-18 : affichage du solde de caution du bail sélectionné et filtrage de ses opérations sur Web/Android ; restitution/retenue au-delà de ce solde désactivée côté interface (contrôle SQL transactionnel inchangé). Recettes réelles renforcées sur 100000 puis 60000 FCFA et refus UI Web du dépassement ; relance des neuf workflows par ce registre.

CAP-19/22 : synthèse par site et mois, solde actuel des loyers du mois, arriérés du périmètre, logements sous bail pendant le mois (nombre distinct), fins de bail. Recettes SQL projection des jointures, Chromium/Compose changement mois/site. Natif 8658b590 échec facturation CalledFromWrongThreadException : callbacks et effets BillingPanel explicitement Main.immediate, IO réseau/Room conservé, aucun test supprimé. Nouvelle campagne globale.

CAP-10 : renommer un logement existant sans changer son identité, son site, son abonnement, ses baux ni ses justificatifs historiques. RPC propriétaire, idempotence, validation, droits SQL colonne label uniquement, Web/Compose et tests. CAP-19/22 : ajout fixture site vide et vérification absence de contamination d'agrégats. Nouvelle relance.

Correction recette Chromium CAP-10 : distinction exacte des champs de création « Nom du logement » et de modification « Nouveau nom du logement » après strict mode violation 46255609042. Aucun scénario ni assertion supprimés. Relance intégrale.

CAP-11 annuaire privé et historique des baux, recherche, téléphone et personne à joindre, édition/effacement des coordonnées, format contrôlé, refus hors périmètre et masquage après fin adhésion, idempotence et journal sans données de contact en clair. Recettes PostgreSQL, Chromium et Compose réelles. Aucun partage public ni CNI.

Corrections : recette Chromium cible l'article de patrimoine visible et non l'option cachée ; recette SQL CAP-11 reconstruction littérale depuis version saine après corruption de chaîne par interpolation JS $' (vérification taille/unicité DDL). Android device : 429 Maven, reprise bornée uniquement pour 429, autres erreurs restent bloquantes. Relance des neuf workflows.

N4 bulk six axes : CAP-12 métadonnées de contrats immuables/révocation ; CAP-14 déclaration et décision explicite ; CAP-13 allocations atomiques multi-échéances y compris échéances futures ; CAP-16 brouillons gradués et décision ; CAP-17 créance de refacturation autorisée ; CAP-20 journal de trésorerie séparant cautions/devis. Recettes SQL positives et négatives ; interface/transport en tranche suivante ; pas de clôture prématurée.

Bulk six axes : raccordement du RPC via passerelle réelle, Storage privé N3 réutilisé sous chemin contractuel distinct, vérification SHA-256 et ACL avant/après lecture, taille MIME, version non écrasable. Correction PostgreSQL journal_date (alias day réservé). Relance.

Six axes : écran Web bailleur/locataire, contrat upload/download/révocation, déclaration et décision, affectations 2–24, brouillon de relance, créance de refacturation et CSV. Recette SQL déclaration séparée de l'assertion de persistance afin d'isoler l'échec. ACL restrictive Storage ajoutée au fixture natif.

Bulk six axes : écran Compose natif bailleur/locataire, sélecteur système des contrats PDF/photo, téléchargement, déclarations, ventilation, relances, refacturation, CSV. E2E Chromium UI positif contrats/déclarations/allocations/relances/export, refus refacturation sans autorisation ; client natif HTTPS positif sur 5 modules, en complément des assertions SQL. Parcours natif UI avancé et refacturation positive restent à compléter.

Bulk six axes : refacturation positive Web et Compose avec bail historique de fixture, refus sans autorisation, parcours Compose décision déclaration/relance/ventilation/refacturation/journal via vrai HTTPS, contrôle réimport contrat révoqué, montants CSV numériques. Relance sans retrait des tests.

Correction fixture native avancée : création de l'arriéré historique de 80 000 FCFA avant test déclaration/relance/ventilation, après contrôles des archives précédentes ; aucune assertion retirée.

Natif : précompilation avec reprises bornées uniquement Maven HTTP 429, jamais rejeu automatique des parcours avec mutations. Tag stable expense indépendant de locale et attente explicite du rafraîchissement avant sélection dépense/bail, assertions conservées.

CAP-16 publication explicite relance approuvée dans espace locataire, accusé de lecture, droits et solde frais ; CAP-17 règlement partiel/total distinct du loyer, anti-double référence et journal ; CAP-20 projection débit/crédit interne versionnée, pas SYSCOHADA certifié. Recettes SQL négatives/positives, transport réutilisé.

CAP-16/17/20 : Web et Compose publication/lecture, règlement partiel et solde propriétaire/locataire, projection débit/crédit exportée ; E2E navigateur et natif étendus. Relance globale.

Correction Compose : bouton règlement de charge identifié par tag unique, distinct du texte de la case de confirmation ; assertions activation et solde maintenues. Relance complète.

CAP-13 avance non affectée, affectation atomique au bail, protection des références, reçu d'affectation explicite et trésorerie sans double comptage. Tests SQL et transport. Relance globale.

CAP-13 : écran avances Web/Compose bailleur, réception confirmée, affectation au bail, solde visible locataire, E2E 15000 reçu/5000 affecté/10000 restant. Relance globale.

CAP-14 justificatif privé lié à déclaration locative, upload locataire, lecture propriétaire autorisé, SHA-256, immuable, absence de validation automatique, motif de décision et tests SQL/Chromium/HTTPS natif. Relance globale.

CAP-14 Chromium : isoler le résumé de déclaration dans un paragraphe visible pour conserver l'assertion exacte malgré les nouveaux contrôles justificatifs ; vérifier aussi l'état pending par session authentifiée. Relance des neuf workflows.

CAP-13/22 : préavis consigné, clôture à expiration effective et renouvellement explicite à loyer inchangé, nouveaux baux sans chevauchement, maintien historique et blocage nouvelles échéances après clôture. SQL et transport ; UI en tranche suivante.

CAP-13/22 : calendrier jour/mois Web et Compose, début/fin/échéance/préavis, inscription préavis, clôture et renouvellement à loyer inchangé ; tests E2E bail historique et lecture locataire. Relance globale.

Natif : rafraîchissement et navigation avancés synchronisés sur état enabled via tags stables, erreur de chargement explicitement contrôlée, diagnostics individuels des choix ; vérification de persistance du préavis et événement calendrier. Relance complète.

CAP-17 règlement final après partiel, refus surpaiement, solde 0 bailleur et locataire ; CAP-13/22 conflit de renouvellement avec rollback atomique. Recettes SQL/Chromium/Compose étendues, relance globale.

CAP-13/20 remboursement manuel d'avance non affectée : registre immuable, même verrou transactionnel que l'affectation, plafonds, référence unique, confirmation humaine, visibilité locataire et journal débit dette avance/crédit trésorerie. Recettes PostgreSQL, Chromium et Compose positives/négatives, relance des neuf workflows. Pas de remboursement automatique, de règlement externe, ni de certification comptable.

CAP-13/15/17/18 : trois types de reçus privés immuables (avance, remboursement d'avance, règlement de charge), archives et QR authentifiés existants, PNG/PDF Web, rendu/QR Android, contrôles de portée et non-régression. Correction du doublon inverse remboursement → nouvelle avance, recette SQL négative. Relance des neuf workflows.

CAP-22 demandes locataires de renouvellement, préavis et résiliation : soumission, arbitrage motivé du bailleur, rejouabilité, refus hors périmètre et absence de mutation contractuelle automatique. Recettes SQL, Chromium bailleur/locataire, Compose décision bailleur + API locataire. Relance neuf workflows.

CAP-12 accès contrat actif conservé malgré suspension commerciale, contrôle de révocation/rattachement ; CAP-17 preuve de dépense privée (PDF/JPEG/PNG, 2 MiB, empreinte SHA256, accès bailleur, registre immuable), sans nouvelle écriture financière. Recettes SQL, Chromium et Compose/API.

CAP-22 correction du garde client natif LoyableAuth.property : autoriser exclusivement submit_lease_request pour locataire, sans ajouter decide_lease_request ni expense_proof_* ; replay complet.

Correction structurelle SQL CAP-17 : suppression du suffixe accidentel dupliqué par expansion de remplacement JavaScript, validation structurelle d'une seule fonction bulk et d'un seul COMMIT ; aucune suppression de recette. Rejeu complet incluant CAP-22 natif et Maven.

<!-- Rejeu technique intégral ARC/RES/ASC : sélecteurs Chromium h2 explicites avant/après restauration (c2da6a39), assertions métier conservées. Déclenchement simultané des workflows existants sur un SHA commun, sans déploiement. -->

<!-- Rejeu complet Firebase + ARC/RES/ASC : compatibilité SDK candidate, vérification APK configuré, 8 combinaisons SQL et 5 parcours natifs obligatoires. Toutes les qualifications sur la même révision. -->


## Campagne B4/N4 — rejeu intégral simultané (29 novembre 2026)
Demande explicite : rejouer toutes les recettes disponibles des fonctionnalités CAP-10 à CAP-22 et du complément ARC/RES/ASC, ainsi que leurs interactions et non-régressions N0 à N4. Déclenchement commun des dix workflows existants (PostgreSQL, Auth/HTTPS/Chromium réel, Compose connecté, émulateur, Web/PWA, synchronisation, facturation, PDF/mail isolé, stickers/QR, Firebase configuré). Aucun scénario ni garde supprimé. Vérifier résultats terminaux, cinq parcours natifs obligatoires sans skipped, et marqueurs de preuve. Cas positifs et négatifs, rôles, périmètres, idempotence, documents, rapprochements, refus et révocations selon les assertions existantes. Ne pas assimiler ce rejeu à la couverture exhaustive des interactions non encore codifiées, notamment concurrence, totalité des routes/exports et langues; maintenir ces écarts ouverts. Aucun déploiement, migration hébergée, envoi réel ou frais supplémentaires autorisés.


## Extension B1–B4 : matrice exhaustive des routes recensées et privilèges SQL
Rejouer dix workflows sur un SHA commun. 38 actions protégées et 82 opérations recensées, 1364 cas HTTP planifiés (application étrangère, installation invalide, autre appareil, absence de jeton, refus associé et identité falsifiée, trois projections autorisées et présence des documents approuvés). L'ACL PostgreSQL teste chaque table et RPC LOYABLE installé, RLS et privilèges effectifs anon/authenticated. Les anciens scénarios positifs métier restent obligatoires. Le nombre d'assertions ne vaut pas autant de fonctionnalités distinctes. Les cas non couverts (concurrence réelle, variantes métier positives non recensées, i18n visuelle et production) restent explicitement ouverts.

Deux recettes concurrentes PostgreSQL indépendantes ajoutées sur B4 : parts incompatibles 60%/60% (un seul succès), et double création idempotente de logement (même résultat, une ligne). Rejeu commun de toutes les suites avec la matrice HTTP et ACL.


B1–B4 : correction du sélecteur de catalogue ACL après preuve du run 46297348420 / job 141454215697 (`invalid escape string`). Préfixe exact via left(...,3)='ly_' au lieu de LIKE ESCAPE à deux caractères. Toutes assertions RLS/grants conservées. Rejeu des dix workflows sur le même SHA.


B5/N5 première tranche CAP-23/27 : socle SQL de dossiers locataires par relation et signalement maintenance y compris suspension bailleur. Nouveau job PostgreSQL indépendant et replay commun des dix workflows existants. Aucun statut de réussite avant preuve.


B5 CAP-23/27 : raccordement du socle locataire N5 à la passerelle authentifiée et aux écrans Web/Compose ; fixture réelle GoTrue, refus appareil/identifiant étranger, rejeu et parcours Chromium. Replay global, preuves terminales à contrôler.

<!-- B5 qualification replay: shared candidate, SQL assertion delimiter correction and role/device interaction matrix; preserve all existing recipes. -->

<!-- B5 expanded seven roles, real positive API journeys and exact replay authorization regression. -->

<!-- B5 remaining UI mutations, conversation history and independent video rights. -->

<!-- B5 proximity from public locality centroids, no address/GPS persistence. -->

<!-- B5 manual external settlement review, two-calendar-month publication, expanded interaction matrix. -->


### Veille centrale — extension B1–B4 des frontières de session
Base `5360b796039c104f15326cac440b5c6fc117d745`. Matrice HTTP étendue de 3 à 7 rôles authentifiés (locataire, éditeur, concierge, support en plus du titulaire, responsable, associé) pour refus application étrangère, installation invalide et appareil non lié ; contrôle documents AR ajouté, 503 demeure réserve juridique et non preuve de traduction. Exécution déplacée après provisionnement des fixtures B5 et MFA support. 120 cibles environ, 12 refus supplémentaires par cible ; compteur exact à lire dans le journal. Aucun changement de droits métier. Gate B1–B7 ouvert, preuve du nouveau SHA attendue ; campagne automatique à contrôler sans doublon. Échec Web historique 46364351749/job 141666466216 à suivre par propriétaire B5/B6, pas de correction spéculative. Aucun déploiement.


### Veille centrale — contrôle 718146b8 et correction de fixture
9/11 workflows success, 2 failures. HTTP B1–B4 2805/2805 (avant 1364, +1441), documents approuvés EN/FF/AR absents. B5 2148/2148 HTTP. Job 141671001821/run 46365770979 : architecture_members fixture ne fournit pas associate_scopes, proofs, proof_access exigés par le validateur; compléter fixture sans affaiblir validation. Job 141671001858/run 46365770940 : GoTrue /auth/v1/user 500 puis timeout découverte; ajouter assertion de réponse HTTP et contenu de l'accusé pour distinguer panne upstream et état UI, sans retry aveugle ni prétendre correction serveur. Gate ouvert; nouveau SHA à qualifier. Agents B5/B6 : conserver réserves externes; B7 : vérifier non-régression et juridique. Aucun déploiement.


B7 replay commun N0–N6 — 30/11/2026 ; manifeste docs/loyable/qualification/b7/campaign.json, sans déploiement.

B7 replay CAP35/36 — correction ordre restauration et prérequis, qualification numérique et JVM assistant.

B7 replay — CAP35 snapshot coherence and restart, CAP36 numeric report integrity.


04/12/2026 — relance B7 des recettes existantes bailleur sur work/loyable-web-kanban-20261204, après correction du parcours première souscription et création du patrimoine. Déclencheurs étendus à la branche actuelle sans modifier les tests. Données isolées; publication et vérification authentifiée hébergée restent distinctes.

### Requalification de publication LOYABLE — 06/12/2026
Rejouer ensemble le socle, les parcours natifs, Chromium, N2, la preview et les contrôles publics hébergés après publication Edge v19. Aucun changement de code métier ou de recette, aucune publication de production Web par ce registre. La recette photo authentifiée hébergée reste distincte et non attestée.

### Requalification P0 refus métier FREE — 06/12/2026
Correction limitée au bridge Web : conservation HTTP 409 pour property_workspace et tenant_create, corps générique sans données internes, autres statuts et garde authentification inchangés. Rejouer toutes les campagnes sur le nouveau SHA exact. La recette hébergée doit cibler la prochaine preview immuable et distinguer un vrai refus d'une panne 503 ; ne jamais accepter 503 comme preuve quota.
