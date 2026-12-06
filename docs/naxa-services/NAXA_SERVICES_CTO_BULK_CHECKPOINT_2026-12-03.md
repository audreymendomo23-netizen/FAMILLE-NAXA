# NAXA SERVICES — Reprise CTO, 03/12/2026

Périmètre exclusif NAXA SERVICES. Référence applicative contrôlée : ab29e110e49ee7939ae0928244a80fe167a285f5, branche work/naxa-services-completion-20261120. Mandat de correction bulk B1–B6, maintien des 43 critères et des décisions de gel V1.0. Pas de nouvelle recette ni de modification d'autres produits.

## Avant / après
Matrice historique 8/43 PASS_SCOPED sur 0a6af9d, répartition B1 2/7, B2 1/5, B3 2/8, B4 2/7, B5 1/9, B6 0/7. Sur ab29e110 : 6/9 workflows terminaux réussis, gate 13/13, matrice en échec. Les 8 jobs de critères réussis observés dans la première page du run 46227531847 concordent avec les 8 historiques ; page limitée, ne pas inventer de preuve sur les jobs non retournés. Aucun nouveau PASS_SCOPED, gain net non établi. Passe non clôturée. Aucun calcul de construction globale (registre coverageComplete=false).

Preuves :
- https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227531847
- https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227531861
- https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227531951
- https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227531864

## Diagnostic live (lecture seule, 03/12)
Supabase FAMILLE-NAXA : 98 tables public ns_* ; RLS activée sur 98/98. Ceci ne prouve ni exhaustivité, ni isolation effective par rôle, ni une certification. 11 RPC de pointage préfixées ns_ observées. public.ns_attendance_scope_rules absent ; famille_core.support_messages absent ; public.sec_media_grants présent (présence seule, pas de droit ni de média réel).
Les cinq fonctions Edge actives ont leur index.ts différent du candidat Git exact, même après normalisation CRLF et fin de fichier. Comparaison de contenu, pas comparaison d'archives :
| Fonction | Version live | Blob Git index.ts |
|---|---:|---|
| naxa-services-auth | 49 | 68e8dcf7af53997f1d6a2b7e60b5d355f3081151 |
| naxa-services-accounting | 42 | 845db2a1502c327b18433cc789db52b395efdc4a |
| naxa-services-referrals | 40 | 1a79a8a8cc52bc8040a12c84464e96b0b0db028a |
| naxa-services-customer-promotions | 41 | 1f5a179a573bef1ca93ec5ab1f6ed26129d02a17 |
| naxa-services-notifications | 60 | 31957ae132ca8fcd01244a9c8f231948b29e70bb |

Ne pas redéployer les cinq fonctions sans analyser les dépendances SQL et les fichiers importés, préparer rollback, contrôler les autorisations et exécuter les recettes existantes. Aucune source de secret ni donnée métier collectée.

Cloudflare : TinyFish n'a pas démarré (solde insuffisant). Aucune modification, aucun paiement. Le preflight existant attend exactement le check 'Cloudflare Pages: famille-naxa' sur le SHA et le stable alias famille-naxa.pages.dev. Le candidat ab29e110 a [CF-Pages-Skip] dans son message. Distinguer absence de déploiement et échec de build : build et OPTIONS Edge réussis, correspondance live échouée. Vérifier projet, branche, alias, configuration et isolation avant publication ; ne pas redéployer le monorepo entier.

## Ordre de reprise, sans collision
B1 : B1-01 matrice 10 rôles/sites/postes/DAO ; B1-03 reprise temps/session fiable après reboot ; B1-04 coupure longue et révocation ; B1-06 nettoyage cible (politique et worker) ; B1-07 capteurs physiques. Logs PARTIAL_PROOF vérifiés : jobs 141238049376, 141238049347, 141238049415. Préserver B1-02 et B1-05 isolés.
B2 : B2-01 agenda/rappels ; B2-03/04 transport et exclusion effective ; B2-05 parité et réseau réel. Respecter report des réunions internes V1.1, garder les critères. Ne pas activer le média sans preuves.
B3 : B3-02/03 enregistrement consenti et stockage ; B3-04 traduction, B3-05 résumé sourcé, B3-07 bilans et archives, B3-08 voix physiques. Dépendances média/ledger/ACL à traiter ensemble, pas de faux résultat IA.
B4 : B4-03 logs job 141238049406 PARTIAL_PROOF malgré tests moteur verts, config promoteur native à rapprocher des preuves SQL et Chromium ; B4-04 allocation/extournes ; B4-05 parité ; B4-06 matériel ; B4-07 visa réglementaire. Ne pas inventer une commission par défaut.
B5 : B5-01 divergence des cinq sources confirmée, job 141238049570 BLOCKED_DEVELOPMENT ; B5-02 auth cible ; B5-03 abonnement par rapprochement selon arbitrages sans API de collecte ; B5-04 FCM ; B5-05 support/SECURITY ; B5-07 restauration distincte ; B5-08 Cloudflare ; B5-09 parrainage. Prioriser la chaîne SQL -> Edge -> Web/PWA -> Android, et ne pas dégrader B5-06.
B6 : B6-01 langues ; B6-02 juridique ; B6-03 accessibilité ; B6-04 charge/sécurité ; B6-05 acceptation APK ; B6-06 empreinte approuvée (échec confirmé) ; B6-07 release. Pas de signature ni approbation simulée.

## Statut
Actions réalisées : diagnostic live, comparaison des 5 entrées Edge, analyse de logs exacts et documentation. Aucune correction de code, migration, publication ou relance CI dans cette passe. Aucune dépense. Aucun nouveau vert. Les corrections restent ouvertes. Reprendre depuis les preuves et les registres existants, éviter les inventaires répétitifs. Pas de promesse de poursuite asynchrone.


## Deuxième passe — correction de la collecte native B4-03
Révision de code CI f4f0254052f695489857beefdbcfc35636b026a6. Le run historique 46227531861, job Android 141235835016, constate 33 tests terminés sur émulateur mais le log agrégé n'identifie pas les deux méthodes de CommissionSettingsUiInstrumentedTest. Correction du gate existant : lecture des résultats JUnit XML, vérification de chacune des deux méthodes attendues exactement une fois, refus absence, doublon, échec ou skip. Les deux marqueurs sont émis seulement après les vérifications correspondantes ; le transport de test reste un double, non preuve hébergée ni RPC réel. Aucun changement du classement B4-03, aucun abaissement de critère, aucune nouvelle recette métier.

Campagnes lancées par push sur f4f02540 : gate 47125229500, replay 47125229537, matrice 47125229665, backup 47125229673, APK 47125229573, reboot/PWA 47125229631, readiness 47125229640, preflight 47125229549. Au relevé, queued/in_progress, aucun verdict terminal nouveau.

### B5-01 — analyse des divergences effectives
Comparaison des lignes d'index.ts des cinq gateways : Auth candidat refuse le mode organisation invalide et le compte à changement de mot de passe obligatoire, et ajoute une preuve de scope offline ; Accounting ajoute inventory_count_snapshot avec vérification de la portée ; Referrals et Customer Promotions ajoutent le contrôle password_change_required=false ; Notifications ajoute le même contrôle, refuse les redirects et exige une référence FCM valide plutôt que de fabriquer fcm-accepted. Ces écarts ne sont pas simplement du formatage. Vérification métadonnées hébergées : ns_accounts.password_change_required booléen NOT NULL ; ns_can_manage_site(uuid,uuid) présent ; cinq colonnes attendues du snapshot inventaire présentes. ns_automatic_commission_settings, ns_attendance_scope_rules et famille_core.support_messages absents. Les prérequis présents ne prouvent pas les droits ni la compatibilité des bundles complets. Ne pas publier en bloc sur le projet partagé : analyser imports, rollback et recettes authentifiées ; aucune migration hébergée ni déploiement sans autorisation explicite distincte selon AGENTS.md.

TinyFish : nouveau relevé négatif -0,008 USD ; pas de nouvelle tentative payante. GitHub et Supabase directs utilisés. Aucun changement de données hébergées, pas de publication ni de dépense. Référence 8/43, aucun nouveau vert terminal. La passe n'est pas clôturée.


## 06/12/2026 — Mandat exclusif B1-02 à B1-07
Périmètre B1-02..07 uniquement ; B1-01 et B2–B6 exclus. Rôle : Principal Security & Identity Architect / Lead QA E2E Web/PWA et Android. Obligation nouvelle : recette E2E directement dans l'application à chaque bulk, avec preuves expurgées et distinction environnement/appareil/SHA ; aucun PASS_SCOPED sans critères historiques satisfaits. Source : matrice 47125229665 sur f4f0254052f695489857beefdbcfc35636b026a6. B1-02 et B1-05 PASS_SCOPED ; B1-03 PARTIAL_PROOF (reprise après nouvelle preuve temps/session fiable), B1-04 PARTIAL_PROOF (coupure longue/cache subordonné), B1-06 BLOCKED_EXTERNAL (staging jetable, cron et objets orphelins), B1-07 BLOCKED_EXTERNAL (deux téléphones physiques). Baseline 2/6 sur ce périmètre, objectif 6/6. Logs exacts : 144325689020, 144325688763, 144325688955, 144325688910, 144325689107, 144325688904.
Lecture de l'onglet Web ouvert : session connectée et module Pressing visibles ; interface indique brouillons locaux. Cela ne constitue pas une recette interactive E2E ni une preuve de persistance serveur. Ne pas manipuler les données réelles. Variables proposées pour futur runner E2E authentifié (pas encore câblées) : NS_E2E_BASE_URL, NS_E2E_ENVIRONMENT, NS_E2E_PROMOTER_LOGIN/PASSWORD, NS_E2E_STAFF_LOGIN/PASSWORD, NS_E2E_OTHER_TENANT_LOGIN/PASSWORD ; uniquement comptes dédiés et isolés, mots de passe dans GitHub Actions Secrets, jamais dans le dépôt. B1-06 requiert environnement jetable et autorisation distincte de nettoyage ; B1-07 requiert deux téléphones autorisés et preuves physiques. Aucun déploiement, migration, modification de code, recette E2E interactive, ni nouveau vert dans ce relevé. Passe ouverte.


### 06/12 — Audit de réutilisation des comptes LOYABLE pour B1
Lecture seule FAMILLE-NAXA, agrégats uniquement : 6 comptes LOYABLE actifs (4 owner, 2 tenant), 2 comptes NAXA SERVICES actifs (2 promoter, rotation initiale effectuée), 2 organisations NS, 0 collaborateur NS, 0 identité auth_user_id commune et 0 login_id commun entre les registres. Les deux identités NS portent app_metadata.app_code=naxa-services. Contrat candidat naxa-services-auth/index.ts : format NS- suivi de 4 à 12 caractères alphanumériques majuscules, recherche ns_accounts puis authentification par alias ; app_code obligatoire ; action provision_member existante. Ne pas réutiliser les identités LOYABLE en positif : les réserver au contrôle négatif inter-applications, sans modification ni accès aux données. Réutiliser les deux promoteurs NS après confirmation de leur statut de comptes de test et disponibilité des secrets ; vérifier leur rattachement à des organisations distinctes ; prévoir un collaborateur de test via le parcours natif. Aucun identifiant personnel, secret, modification d'identité ou test de connexion effectué. Aucun nouveau PASS_SCOPED ; B1-02..07 reste 2/6.


### 06/12 — Recette B1 avec un seul compte promoteur existant
Entrées minimales proposées : NS_E2E_BASE_URL (https://famille-naxa.pages.dev/ pour la cible actuellement connue), NS_E2E_ENVIRONMENT (cible de test expressément autorisée et établissement de recette), NS_E2E_PROMOTER_LOGIN et NS_E2E_PROMOTER_PASSWORD (GitHub Actions Secrets ; jamais de valeurs dans le dépôt ou les logs). Le runner E2E reste à raccorder à ces variables ; présence des secrets non vérifiée. Réutiliser un promoteur existant dédié aux tests. Audit du candidat supabase/functions/naxa-services-auth/index.ts, lignes 872–998 : action provision_member autorise le promoteur à créer neuf rôles subordonnés, exige nom et affectation site/poste dans sa propre organisation, vérifie NS_AUTH_ALIAS_DOMAIN côté serveur, génère identifiant NS et mot de passe temporaire à usage initial avec rotation obligatoire, écrit les scopes et journalise la création. Il est donc possible en principe de créer un collaborateur de recette depuis un promoteur habilité, sans demander ses identifiants à l'utilisateur ; preuve positive hébergée et parcours UI restent à exécuter. Utiliser des données synthétiques, ne pas journaliser les secrets, vérifier accès et révocation, désactiver le compte de recette via le parcours autorisé après test lorsque pertinent. Un sous-compte n'est pas un second établissement : le contrôle inter-organisations requiert un autre promoteur de test existant (NS_E2E_OTHER_TENANT_LOGIN/PASSWORD si nécessaire). B1-06 exige une cible jetable autorisée, B1-07 deux appareils physiques. Aucun compte créé, aucun test E2E interactif exécuté, aucun déploiement ni migration, aucun nouveau vert. Périmètre B1-02..07 inchangé (2/6).
