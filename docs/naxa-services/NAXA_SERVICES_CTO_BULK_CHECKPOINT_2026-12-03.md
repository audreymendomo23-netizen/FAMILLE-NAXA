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
