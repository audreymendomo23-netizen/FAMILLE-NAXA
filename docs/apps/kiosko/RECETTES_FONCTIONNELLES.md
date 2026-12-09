# KIOSKO — Registre de qualification fonctionnelle

Source : CDC 2.0 §13 et §4.1 F, baseline 029d885e1a91905a50bc2625b5e1979cd543ea15. 45 critères obligatoires et 18 complémentaires. L = preuve locale antérieure, P = partiel, N = non attesté, S = suspendu, R = relancé. Aucun L ne garantit production. Les critères détaillés des modules restent à décomposer si nécessaire.

| ID | Critère | Module | État courant | Preuve / reste |
|---|---|---|---|---|
| RF-01 | Un même SMS reçu deux fois ne génère qu'une seule transaction. | M03 | S | SMS suspendu |
| RF-02 | Un SMS reçu hors connexion est traité localement et synchronisé sans doublon. | M03 | S | SMS suspendu |
| RF-03 | Un message contenant un PIN ou un OTP n'est ni persisté ni synchronisé ni affiché. | M03 | S | SMS suspendu |
| RF-04 | Un SMS non reconnu arrive dans la file « À classer ». | M03 | S | SMS suspendu |
| RF-05 | Un SMS partagé deux fois ne crée qu'une opération. | M03 | S | SMS suspendu |
| RF-06 | Un SMS partagé n'active jamais un abonnement. | M17 | S | SMS suspendu |
| RF-07 | Une opération incohérente est marquée « à vérifier ». | M03 | P | 0019 : file needs_review persistante pour écart, historique et nature non mappée ; SQL 48322836224 PASS ; résolution complète/UI navigateur spécifique restante |
| RF-08 | Une transaction corrigée conserve l'opération initiale et ajoute une écriture compensatoire. | M03 | P | 48320498199 / 148361388277 PASS RF08 : compensation dépôt/retrait, second acteur, conservation initiale et rejeu ; autres familles et interface restantes |
| RF-09 | Un identifiant opérateur déjà utilisé ne peut pas être rapproché une seconde fois. | M03 | P | 0019 référence normalisée unique par organisation/app/réseau, replay et refus doublon ; SQL 48322836224 PASS ; rapprochement historique et multi-wallet/inter-parcours non couverts |
| RF-10 | Les opérations reçues dans le désordre ne créent pas de fausse rupture de solde. | M03 | P | 0019 historique antérieur à dernière écriture mis en revue sans mouvement ; SQL 48322836224 PASS ; reconstruction chronologique complète restante |
| RF-11 | Les soldes espèces et floats sont tenus dans des livres distincts. | M04 | L | manual treasury + gateway : espèces/OM/MTN séparés |
| RF-12 | Une clôture compare le théorique et le réel et trace le motif de tout écart. | M04 | P | Écart réel/théorique attesté, motif non enregistré |
| RF-13 | Un employé ne peut pas supprimer librement une opération financière. | M04 | L | Refus accès tables et opérations hors allowlist |
| RF-14 | Une vente d'article décrémente le stock du bon site. | M05 | L | commerce + gateway : vente et stock site |
| RF-15 | Une réception partielle d'achat ne crédite que la quantité réellement reçue. | M06 | L | 48320498199 / 148361388277 PASS RF15 : réception 4/10 puis 6/10, stock exact, rejeu, refus dépassement ; UI et achat multi-lignes distincts |
| RF-16 | Une dépense est rattachée au site et à une catégorie. | M09 | L | crm staff finance + gateway : charge catégorie/site |
| RF-17 | La marge d'une prestation et d'un produit est calculée à partir des coûts disponibles. | M09 | P | Marge FIFO produit, prestation restant |
| RF-18 | Les transferts intersites sont confirmés par l'expéditeur et le destinataire. | M10 | P | Deux acteurs et versions, identité expéditeur/destinataire et transit restant |
| RF-19 | Un responsable ne consulte pas les établissements non autorisés. | M11 | L | gateway, contexte site et refus site étranger |
| RF-20 | Le compte mère consolide correctement les établissements de son organisation. | M11 | L | budget group : total exact et données incomplètes non inventées |
| RF-21 | Une organisation ne peut jamais consulter les données d'une autre organisation. | M01 | L | SQL RLS et gateway refus org étrangère |
| RF-22 | La révocation d'un appareil bloque ses accès serveur lors de la prochaine communication. | M01 | P | Révocation session prouvée, révocation appareil spécifique restante |
| RF-23 | Une délégation expirée ne donne plus accès aux ressources. | M11 | N | Délégation expirée non intégrée |
| RF-24 | Un changement de rôle est journalisé et effectif côté serveur. | M01 | N | Changement rôle journalisé non attesté |
| RF-25 | Une panne réseau ne bloque pas les fonctions locales prévues. | M04 | N | 48321246806 / 148364047187 PASS 2 tests Room/Keystore sur émulateur ; lease offline métier non construit |
| RF-26 | Une synchronisation répétée ne crée pas de doublons. | M03 | L | replay SQL, HTTP et Chromium sans doublon |
| RF-27 | Un conflit est présenté et résolu selon la règle métier ; aucune écriture financière n'est écrasée silencieusement. | M03 | P | Conflit conservé, résolution métier finale manquante |
| RF-28 | La dernière synchronisation et le nombre d'opérations en attente sont visibles. | M04 | P | Demande en attente visible, date dernière sync et compteur global manquants |
| RF-29 | Les sauvegardes sont restaurables sur un nouvel appareil. | M01 | N | Restauration nouvel appareil non attestée |
| RF-30 | Un ticket suit son cycle complet de création à fermeture. | M13 | P | Ticket création/lecture, fermeture non raccordée |
| RF-31 | Un accès support distant n'est possible qu'après autorisation explicite et traçable. | M13 | N | Assistance distante non intégrée |
| RF-32 | Une caméra non compatible ne produit aucune fausse alerte. | M14 | P | Fail closed sans équipement, caméra réelle non testée |
| RF-33 | Les événements de sécurité ne donnent pas accès aux livres financiers. | M14 | P | Contrat sans accès finance, service canonique non raccordé |
| RF-34 | L'audio est désactivé par défaut. | M14 | N | Audio physique non attesté |
| RF-35 | L'IA ne valide pas de paiement, ne modifie pas un solde et ne change pas les droits seule. | M16 | P | Conseiller pur sans mutation, assistant connecté non attesté |
| RF-36 | Chaque recommandation importante expose son motif. | M16 | P | Motif local coût manquant, couverture recommandation incomplète |
| RF-37 | Aucun SMS brut ni PIN/OTP ne doit être envoyé au fournisseur IA. | M16 | S | Exclusion SMS/secret, envoi IA non raccordé |
| RF-38 | Un abonnement n'est activé qu'après rapprochement confirmé. | M17 | P | Lecture rapprochement et expiration, activation réelle non raccordée |
| RF-39 | Un paiement ambigu est soumis à validation manuelle. | M17 | N | Validation paiement ambigu non raccordée |
| RF-40 | Un paiement déjà utilisé ne peut pas activer un second abonnement. | M17 | N | Unicité de consommation paiement réelle non attestée |
| RF-41 | Les exports PDF et Excel portent le nom du site et la date. | M18 | L | 48319276492 independent PDF/XLSX; prior scope and read-right tests 48318822883 |
| RF-42 | Les droits d'export sont contrôlés. | M18 | L | 48319276492 independent PDF/XLSX; prior scope and read-right tests 48318822883 |
| RF-43 | Une version APK inférieure à la version minimale est bloquée après information et procédure de mise à jour. | M01 | N | Version APK minimale non raccordée |
| RF-44 | Une APK dont la signature n'est pas reconnue ne peut pas synchroniser et déclenche une alerte. | M01 | N | Signature APK vérifiée serveur/alerte non raccordée |
| RF-45 | Les contrats et consentements requis sont disponibles avant les fonctions qui les nécessitent. | M07 | P | Consentements fidélité/support, contrats complets manquants |
| REUSE-01 | Source donneur et SHA identifiés, compatibilité/licence/dépendances vérifiées, périmètre importé et exclusions documentés | M01 | P | Provenance portages documentée, licence/dépendances à vérifier |
| REUSE-02 | Calculs FCFA exacts, bornes, montants invalides, aucune fuite de principal vers le CA | M09 | L | Montants sûrs, principal exclu, tests SQL/Web |
| REUSE-03 | Auth et accès KIOSKO uniquement ; comptes d'autres apps et sites non autorisés refusés côté serveur | M01 | L | Refus autre app/site/acteur, Auth synthétique |
| REUSE-04 | Réception SMS avec consentement, permission et provenance ; message PIN/OTP rejeté sans stockage/affichage ; notification seule non vérifiante | M03 | S | SMS suspendu |
| REUSE-05 | Corpus agent OM/MoMo et réseaux compatibles : dépôt/retrait/approvisionnement/déstockage/C2C, ordre perturbé, doublon, faux SMS, contrôle du solde et file à classer | M03 | P | 0019 déclaration structurée toutes natures, trois natures écrites via revue ; C2C/déstockage/crédit/forfait/facture classés sans mouvement, mapping à arbitrer |
| REUSE-06 | Caisse commerciale, espèces et wallets séparés ; double confirmation intersite, écarts et écritures compensatoires ; pas de double consolidation | M04 | P | Livres principaux séparés, compensation et caisse commerciale complète restantes |
| REUSE-07 | POS produit/prestation, achats multi-lignes, réception partielle, inventaire, sérialisation/validité, export/import contrôlé, aucune donnée pharma/resto | M06 | P | Stock/vente/import aperçu; achats complexes restants |
| REUSE-08 | CRM, créances, crédit partiel et fidélité éligible ; dépôt/retrait brut ne crée aucun point | M07 | P | Crédit, points internes et principal exclu; rappels/consommation restants |
| REUSE-09 | Shifts, rôle, pointage facultatif et délégation ; preuve GPS soumise à politique, aucune collecte permanente | M08 | P | Planning, pointage, contrôle dual; délégation non intégrée |
| REUSE-10 | Multisite modes indépendant/centralisé/hybride, quotas propres, hors périmètre refusé, agrégats justes | M11 | P | Modes UI et agrégats; quotas persistants restants |
| REUSE-11 | Offline Android/Web : idempotence, conflit durable, redémarrage, changement de compte, recul horloge et retour réseau sans mélange | M04 | P | 48321246806 PASS stockage réel Room/Keystore ; serveur simulé, lease, recul horloge et offline complet restant |
| REUSE-12 | Support FAQ/ticket/média autorisé et journalisé ; accès financier interdit par défaut, une conversation ne s'ouvre pas au mauvais tenant | M13 | P | Ticket consenti, média et cycle complet absents |
| REUSE-13 | Connecteur NAXA SECURITY : équipements compatibles uniquement, scopes par site, aucune alerte inventée, audio off, qualification physique distincte | M14 | P | Fail closed, matériel/audio réels absents |
| REUSE-14 | Parrainage idempotent après paiement réel, aucun auto-parrainage, règles KIOSKO sans reprise de barème voisin | M15 | P | Registre et éligibilité lecture, récompense réelle absente |
| REUSE-15 | IA avec motif et données insuffisantes signalées ; refus de modifier solde, droits ou paiement sans action humaine | M16 | P | Signaux locaux, intégration assistant restante |
| REUSE-16 | Facturation quatre prix, cycle 1/12 uniquement, rejet 3/6, preuve de paiement canonique et activation après contrôle ; tests concurrence et replay | M17 | P | Prix/cycles testés, activation paiement réelle restante |
| REUSE-17 | Exports PDF/Excel réellement générés et ouverts, métadonnées, total rapprochement, accès comptable limité | M18 | P | Independent open SUCCESS 48319276492; total reconciliation and detailed accounting rights incomplete |
| REUSE-18 | Parité Android natif/Web/PWA, aucun texte technique ou donnée de démo exposé en parcours commercial, aucune régression donneur/backend partagé | M01 | P | Web et Android build, parité et appareil réel non attestés |

## Matrice d'exécution

| Module | Tests Node associés | Recettes serveur existantes | Réserve |
|---|---|---|---|
| M01 Organisation, comptes et configuration | identity-central.test.mjs, identity-client.test.mjs, identity-integration.test.mjs, session-broker.test.mjs, rpc-transport.test.mjs, bulk-contracts.test.mjs, workspace-bridge.test.mjs | identity registry, identity E2E, gateway E2E | Provisionnement central hébergé, délégations et droits réels |
| M02 Réseaux et opérateurs | cash-float-preview.test.mjs, treasury-contract.test.mjs, balance-reconciliation.test.mjs | manual treasury, float commission | Multi-wallet, barèmes et réseau externe |
| M03 Transactions hors SMS | balance-reconciliation.test.mjs, treasury-contract.test.mjs, durable-treasury.test.mjs | manual treasury, concurrency, gateway E2E | Compensation, référence opérateur persistante, C2C/déstockage |
| M04 Caisse et floats | manual-domain.test.mjs, cash-float-preview.test.mjs, treasury-contract.test.mjs, workspace-bridge.test.mjs, durable-treasury.test.mjs | manual treasury, concurrency, gateway E2E | Motif d'écart, rapprochement et comptabilité unifiée |
| M05 Catalogue et POS | manual-domain.test.mjs, business-bridge.test.mjs, business-extended.test.mjs | commerce, margin, gateway E2E | Prestations, panier, retours et règlement effectif |
| M06 Stocks, achats et fournisseurs | manual-domain.test.mjs, recovered.test.mjs, business-bridge.test.mjs, durable-business.test.mjs | commerce, margin, gateway E2E | Achats multi-lignes, réceptions partielles, inventaire et import persistant |
| M07 CRM, crédits et fidélité | manual-domain.test.mjs, business-bridge.test.mjs, business-extended.test.mjs, durable-business.test.mjs | crm staff finance, roster rewards, gateway E2E | Échéances, consommation et LOYABLE |
| M08 Équipes et RH | manual-domain.test.mjs, business-extended.test.mjs, operations-bulk.test.mjs | crm staff finance, roster rewards, gateway E2E | Absences, délégations, paie effective |
| M09 Finance et comptabilité | manual-domain.test.mjs, recovered.test.mjs, expanded-center.test.mjs, connected-report.test.mjs | margin, budget group, gateway E2E | Grand livre complet, bénéfice, certification |
| M10 Logistique float | transfer-bridge.test.mjs, operations-bulk.test.mjs, treasury-contract.test.mjs | float commission, gateway E2E | Transit/livraison et confirmation expéditeur/destinataire exhaustive |
| M11 Multisite | recovered.test.mjs, recovered-bulk.test.mjs, operations-bulk.test.mjs, rpc-transport.test.mjs | budget group, gateway E2E | Modes organisationnels persistants, quotas, délégations |
| M12 Notifications | expanded-center.test.mjs, durable-business.test.mjs | gateway E2E | FCM réel et diffusion en arrière-plan |
| M13 Assistance | central-contract.test.mjs, recovered-bulk.test.mjs, durable-business.test.mjs | gateway E2E | Cycle complet, console support et accès distant |
| M14 NAXA SECURITY | central-contract.test.mjs, expanded-center.test.mjs | gateway E2E | Transport canonique, équipement, audio et autorisations |
| M15 Parrainage et partenaires | recovered-bulk.test.mjs, expanded-center.test.mjs | gateway E2E | Récompense, plafonds et preuve de paiement réelle |
| M16 Assistant et BI | recovered.test.mjs, recovered-bulk.test.mjs | gateway E2E (agrégats uniquement) | Assistant connecté, motifs complets et contrôle des actions |
| M17 Administration et abonnements | bulk-contracts.test.mjs, central-contract.test.mjs, workspace-bridge.test.mjs, identity-integration.test.mjs, expanded-center.test.mjs | central billing, identity E2E, gateway E2E | Paiement et activation réels, administration centrale |
| M18 Rapports et documents | connected-report.test.mjs, recovered.test.mjs, expanded-center.test.mjs | gateway E2E | Ouverture indépendante PDF/XLSX, autres rapports et droits comptables détaillés |

Les jobs par module exécutent les tests associés, pas les fonctions manquantes. Le workflow SQL exécute ses fixtures dans leur ordre nécessaire, tandis que les campagnes Web, Android, Chromium et SQL démarrent en parallèle. Exclusion SMS explicite dans la matrice fonctionnelle.

## 09/12/2026 — Qualification fonctionnelle : résultats vérifiés
Référentiel CDC §13 (45 critères) et §4.1 F (18), total 63, 18 modules ; exhaustivité des identifiants explicites, non équivalente à l'exhaustivité des sous-fonctions. Registre RECETTES_FONCTIONNELLES.md et JSON (état au lancement). Commit 78692f88 : 18 modules Node et campagnes Web/SQL/Chromium/Android relancés en parallèle, fail-fast false. RF41/RF42 passent à L (preuve locale) : nom de site, date Douala, contexte acteur/app/org/site, droits lecture et refus. 48318822945 18/18, 48318822747 Web 77/77 tests (0 échec), 48318822883 SQL SUCCESS, 48318822836 Chromium SUCCESS, 48318822720 8/8 SUCCESS. M18 job 148355441616 8/8 tests. SQL job 148355440470 PASS HTTP/PG, concurrence, identité, métiers, rapprochements, alertes, fidélité et reprise. Chromium job 148355439876 PASS IndexedDB reload/replay cash/supplier et responsive. Commit 6dd8b697 : ouverture indépendante PDF Poppler et XLSX ZIP/XML SUCCESS, 48319276492 / 148357041076 (nom, date, montant, statut). Deuxième matrice 48319276446 18/18 SUCCESS et Web 48319276457 SUCCESS. REUSE-17 reste P : autres rapports, rapprochement total et droits comptables détaillés non prouvés. Recette instrumentée Room/Keystore ajoutée depuis DUO, stockage réel émulateur et transport simulé ; pas de téléphone physique. Répartition : 12 L (preuves locales), 31 P (partiel), 12 N (non construit/non attesté), 8 S (SMS suspendus) ; 55 critères actifs, 43 non clôturés intégralement. Ces états ne sont pas un taux d'avancement métier. Les 18 jobs verts attestent uniquement les tests exécutables. Les 12 N : RF08 compensation, RF15 réception partielle commande, RF23 délégation expirée, RF24 changement rôle audité, RF25 offline métier, RF29 restauration nouvel appareil, RF31 support distant, RF34 audio physique, RF39 paiement ambigu, RF40 consommation unique paiement, RF43 version APK, RF44 signature APK. Réserves partielles : multi-wallet, clôture motifs, livraison, CRM/paie, réconciliation, FCM, support cycle complet, matériel SECURITY, LOYABLE, parrainage, IA, activation hébergée. Aucun SMS, migration, production ou transaction réelle. Aucun nouveau BULK fonctionnel ouvert.
- 48319276473: 8/8 jobs SUCCESS.
- 48319276427: 1/1 jobs SUCCESS.
- 48319276665: 0/1 jobs SUCCESS; KIOSKO Room and Keystore API 35 148357041816 in_progress .
- 48319276549: 3/4 jobs SUCCESS; Prompt 0.1 — build Android natif + Web/PWA 148357116213 in_progress .
Verdict : toutes les campagnes existantes exécutables lancées ; tests locaux par module verts ; fermeture de l'ensemble des exigences fonctionnelles NON ATTEINTE. Ne pas faire passer un scénario incomplet ou non exécutable en succès.

## 09/12/2026 — Recette fonctionnelle de fermeture, contrôle complémentaire
Recensement 63 critères (45 RF, 18 REUSE), 55 actifs, état {"S":8,"P":32,"L":13,"N":10}. 48319276446 18/18 et 48319276473 8/8 SUCCESS. 5c1de462 : RF08 compensation append-only dépôt/retrait par second acteur (P pour autres familles/interface), RF15 réception partielle d'une ligne achat (L local). SQL 48320498199 / 148361388277 SUCCESS, log PASS RF08 et PASS RF15 ; concurrence générique également SUCCESS, pas de test concurrent spécifique à ces deux opérations. Modules 48320498094 SUCCESS. Ajout d'une porte de clôture du registre qui échoue explicitement si P/N/R existent (audit documentaire, pas exécution métier) ; 18 jobs indépendants restent fail-fast false. Relance de toutes les campagnes via registre, y compris émulateur et ouverture indépendante des documents. Les 10 N exigent construction/intégration ; ne pas les déclarer exécutés. Aucune preuve hébergée, aucun SMS ni production. Fermeture intégrale NON ATTEINTE.

### Contre-audit émulateur et relance simultanée
48319276665 FAILURE / 148357041816 : exit 124 avant test. Artefact 16294506667 ouvert : Unknown AVD name kiosko_ci, aucun kiosko_ci.ini dans le HOME consulté par l'émulateur. KVM utilisable. Correction : ANDROID_USER_HOME et ANDROID_AVD_HOME explicites et persistés, création -p, vérification .ini/config.ini et -list-avds, ADB/port fixes, surveillance processus et log visible sur échec. Les deux assertions instrumentées restent inchangées ; pas de succès tant que rapports XML absents. 48320498744 Chromium, 48320498188 matrice 8/8, 48320498094 modules 18/18, 48320498143 Web et 48320498199 SQL SUCCESS. Relance commune 1aad3acd : 48320895720 KIOSKO — PostgreSQL treasury local completed success; 48320895808 KIOSKO — independent PDF XLSX functional opening completed success; 48320895688 KIOSKO — Chromium recovery and responsive in_progress ; 48320895813 Famille NAXA — validation groupée 0.1/0.2 in_progress ; 48320895718 KIOSKO — 18 functional module recipes completed failure; 48320895719 KIOSKO — instrumented Room and Keystore qualification in_progress ; 48320895629 KIOSKO — B01–B08 parallel qualification in_progress ; 48320895806 KIOSKO — qualification ciblée completed success. Registre courant 13 L, 32 P, 10 N, 8 S : 42 actifs encore ouverts. Aucune production, SMS ou paiement réel.

### Verdict de la relance intégrale
48320895718 : 18/18 jobs fonctionnels exécutables SUCCESS ; porte documentaire de clôture 148362799148 FAILURE (42 critères actifs ouverts, résultat attendu du contrôle de complétude, pas un test métier échoué). 48320895629 8/8 SUCCESS, 48320895688 Chromium SUCCESS, 48320895720 SQL SUCCESS, 48320895806 Web SUCCESS, 48320895808 ouverture PDF/Excel SUCCESS. Émulateur précédent 48320895719 en cours au contrôle, correctif 91873f99 relancé en campagne 48321246806 en cours. Registre 13 L, 32 P, 10 N, 8 S. Objectif intégral non atteint. Les 42 réserves exigent des corrections/constructions et/ou une qualification opérationnelle, pas une simple relance. Aucun SMS, aucune production.

## 09/12/2026 — Proposition déclarative et contre-audit
39b4d899 enregistré : déclaration guidée, référence unique org/app/réseau, date/solde observé, file needs_review et examen indépendant, reprise durable Web (25 types), aucune preuve opérateur fabriquée. SQL 48322836224 / 148369768194 SUCCESS (PASS declarative intake), Web 48322836176 SUCCESS. Recette instrumentée précédente 48321246806 / 148364047187 SUCCESS (2 tests Room/Keystore sur émulateur, transport simulé). Aucun changement du dénominateur : 13 L, 32 P, 10 N, 8 S ; 42 actifs ouverts. Proposition PROPOSITION_DECLARATIVE.md regroupe exhaustivement les 42 réserves en 7 lots et 6 critères de substitution, en attente arbitrage du mode solo, règles C2C/déstockage, références et bascule du parcours historique. Les autres réserves ne sont pas corrigées par la simple proposition. Aucun SMS ni production.
