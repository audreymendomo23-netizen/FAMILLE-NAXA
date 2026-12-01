# Contradictions — BULK 0
Date : 01/12/2026. Préparation uniquement. Les propositions ne valent ni autorisation ni qualification.

Reprendre C01–C10 de MASTER_CONTINUITE §4 sans les dupliquer. Éléments nouveaux :
- C11 : WideMeet référence centrale vs deux descendants +13/+12 commits. Ne pas choisir selon ancienneté ou nombre; comparer les deux descendants, extraire leurs contrats/CDC, vérifier preuves exactes.
- C12 : NAXA SERVICES bridge +1 commit/7 fichiers; ne pas déclarer raccordement effectif ni importer sans qualification des droits.
- C13 : COTIZ auth-only ancêtre de B1 (-17 commits), pas de portage de cette branche entière; vérifier si régression fonctionnelle malgré ascendance.
- C14 : métadonnées GitHub push/admin positives mais lecture protection de main 403. Rulesets visibles vides ≠ branche non protégée. Autorisations effectives à confirmer.
- C15 : inventaire par nom backend nul ≠ absence; manifestes candidats incluent tous packages/supabase/workflows. Déclarations SQL et appels réels restent à cartographier.
- C16 : doc récupérée ≠ lue; distinguer index et analyse exhaustive. Tous ces points restent ouverts sauf constats factuels.

## 01/12 — Contradictions vérifiées dans le code
- C17 billing-core (blob da850b2a141f8d78eeb3a09a92c3681e2da3382f) accepte 3/6 mois et 10x annuel unique vs FAM-020 et exceptions GRD/COT. Ne pas copier brut; policy par produit et tests des périodes interdites.
- C18 contrats communs historiques (ebc8ab06bdc6cd455408368418d532efdf9db546) sans WideMeet, mais les huit manifests Web les déclarent. Vérifier versions et imports avant adoption.
- C19 offline-web historique (69aa55c246719d39538af7ab3f11f1bad7a54335) stocke eventId/payload sans tenant et put écrase; core-kotlin SyncOperation sans org/site/acteur. Aucun des deux ne prouve RLS ni idempotence serveur.
- C20 FAM-012 Next/React19 vs huit package.json Vite/React18. Pas de refonte imposée; inventorier lockfiles et CI.
- C21 COT-026 ancien vs arbitrage DRAW 30/11 dans prompt maître; respecter validation interne, P1–P6 et verrou B3; décision commerciale pas une preuve.
- C22 WideMeet V2 +40 vs baseline, divergence +29/-2 et +29/-1 avec integration/product. Extension B7–B12 différée dans son propre CDC lignes 1–25. Ne pas activer de nouveaux modules par ancienneté du commit.
- C23 87 chemins packages distincts, 8 avec blobs différents, 57 absents d'au moins une branche. Une égalité de nom n'est pas une égalité de code. Voir preuve différentielle et tests consommateurs.

## 01/12 — Contradictions complémentaires
- C24 : Android FAM-011 cible API37/BOM 2026.09.00 vs huit Gradle API35/min26/BOM 2024.10.01; conserver l'existant et vérifier résolution/tests avant migration, aucune montée de version BULK0.
- C25 : Room/Firebase/WebRTC versions différentes entre cibles; éviter un alignement aveugle, inspecter contracts et compatibilité ABI.
- C26 : l'ancien inventaire par racines omettait du SQL dans docs/apps/zipple, docs/loyable/qualification, docs/naxa-security/contracts et docs/cotiz. Voir evidence/backend-extended-paths.json; ne pas prendre les candidats locaux pour migrations déployées.
- C27 : hébergé 182/182 tables public RLS activées ≠ permissions correctes; 4 vues à auditer, fonctions SECURITY DEFINER et grants à contrôler. Absence de match lexical RLS n'est pas preuve d'absence.
- C28 : 0 routine prefix cotiz_/zipple_ malgré migrations/Edge ZIPPLE et migrations B1 COTIZ : nommage non exhaustif, qualifier signatures et schémas, pas d'inférence par préfixe.
- C29 : LOYABLE CAP-36 0/4 RPC hébergées confirmé, pas de déploiement ni appel Gemini.

## C30 — Arbitrage périmètre Work vs intégration réelle
La décision BULK0-EXT-001 lève l'obligation d'activer les consoles externes avant le 100 % Work; elle ne lève pas les obligations de construction, sécurité, qualification locale ni preuve réelle distincte. Un 100 % W avec E non terminé signifie prêt à configurer, pas livré. Les contraintes propres au CDC, notamment DRAW et Firebase COTIZ, restent applicables aux preuves maîtrisables et à la livraison réelle. Les verrous de production et absence de dépenses restent inchangés.

## C31–C34
- C31 : ancien cadrage WideMeet B7–B12 vs quatre bulks V2 validés, code déjà présent en branche V2 ≠ GO implicite; préserver B1–B6 et vérifier la continuité V2.
- C32 : Mon entreprise vs Actualités, appliquer L92–97 de l'extension; moteur unique, Annonces rubrique. Master visuel original reste intact, pas d'approximation autonome.
- C33 : NAXA SMS donneur autorise admin/pharmacie/partenaire, refuse client/promoteur; ne jamais copier ces rôles ni permissions dans les huit produits. Identifiant expéditeur allowlist ≠ preuve de paiement, contrôler double preuve et consentement.
- C34 : migration NAXA 056 historique laisse insertion client; migration 186 ultérieure retire les écritures directes et rend payload immuable. Utiliser le pattern récent après audit des migrations postérieures, pas le SQL pharmacie brut. LOYABLE GPS/WhatsApp standard ne nécessite pas d'API payante/Business par défaut.

## C35–C38 — BOOTIK
- C35 : CDC V1.1 §8.5/23.3/26.6 et continuité L294 évoquent intégrations/API/webhook; arbitrage BK-PAY-20261201 supprime API prestataire, pas API interne ni preuve indépendante.
- C36 : moteur abonnement existant (bootik_payments.sql) et paiement caisse déclaré mixte distincts; ne jamais confondre destinations NAXA et commerçant ou refaire moteur. Rapprochement client à compléter.
- C37 : panneau Android exige raw SMS pour soumission; contraire au secours manuel autonome demandé. Garder parsing facultatif et preuve crédit/contrôle habilité indépendant.
- C38 : parseur débit ne montre pas de filtre PIN/OTP explicite et retire caractères non numériques du montant; audit garde amont, formats ambigus et crédit. Absence dans fichier ≠ absence globale; ne pas déclarer vulnérabilité confirmée sans vérification.

## C39–C42 — Recettes et transverses
- C39 : 0004 assertion historique attend 10 apps; ne pas assimiler roster historique au périmètre actuel des huit cibles ni élargir admin. Vérifier registres et versions actuels.
- C40 : support pure policy/lease et preuve réelle de révocation transport distinctes; ne pas présenter un test d'état comme un appel réussi.
- C41 : GRILLAD archive vérifiée renvoie restorable=false; WideMeet guard exige registre de purge courant. Preflight/backup ne vaut pas restauration métier, ne pas ressusciter données supprimées.
- C42 : 10 runs historiques retournent 94 jobs première page (65 success/29 failure), pas de head_sha dans résultat job; NS pagination 30. Ne pas additionner jobs comme exigences ni extrapoler à la branche actuelle. COTIZ aucun fichier test Android dans racines indexées mais workflow natif présent, vérifier assertions réellement lancées. Les huit graphes déclarés sans cycle ne couvrent pas imports et services.

## C43–C47 — révisions et composants partagés
- C43 : 10 run-level SHA now verified; six match pinned product heads, four older (LOYABLE, GRILLAD, BOOTIK, SECURITY); current qualification cannot inherit older evidence without delta. NS 44 jobs 9 success/35 failure incl synthesis, not 43 criteria count.
- C44 : new billing-core catalog retains generic annual x10, automatic maturity and no BOOTIK distributor differentiation/WideMeet; latest product CDC and BK-PAY-20261201 prevail, no price change or external payment API.
- C45 : expanded contracts runtime validator still excludes WideMeet; UUID syntax ≠ authorization; do not copy blanket acceptance.
- C46 : offline-web 0.1.0 same version but different code/exports (6 vs 352 lines), protected scope and lease plus NS-specific subscription hold. Inspect dependencies, consumers and receipt scope before adaptation.
- C47 : root settings four variants; WideMeet registration only own snapshot; no exact standard lockfile/wrapper path detected, so dependency reproducibility not proven. Scheduler unique name uses channel/hour/minute not tenant/account; validate revocation and cancellation.

## C48–C53 — Journaux historiques et code exact
- C48 : NAXA SERVICES 44 jobs = 43 critères + collecte verte; 8/43 critères verts, 35 échecs. BLOCKED_EXTERNAL n'exonère pas W des sous-preuves constructibles. Voir evidence/historical-failure-diagnostics.json.
- C49 : ZIPPLE gateway 186 actions vs 180 dans qa-waves; six actions de sauvegarde absentes. Quatre shards s'arrêtent au même précontrôle; aucune preuve de 4 défauts Edge distincts. Ne pas affaiblir assertion.
- C50 : ZIPPLE API historique vérifie ticket_done/ticket_in_progress/ticket_open avant timeout UI; inspecter projection et rendu, pas de simple hausse du délai.
- C51 : ZIPPLE APK dépendances non résolues et SECURITY émulateur absent; échecs préconditions distincts du métier, pas de vert par défaut ni montée de version aveugle.
- C52 : COTIZ T06 record o sans cycle_id vs colonne déclarée dans finance.sql; residual-paths.sql alias o et variable o receipts%rowtype. Hypothèse fortement étayée, à confirmer localement après GO B3, sans migration inutile.
- C53 : prompt maître COTIZ impose 48 lots et matrice 61 critères, six portes; 5 assertions Trust vertes historiques ne lèvent ni T06 ni DRAW ni B1/B2. Aucune extension de périmètre.

## C54–C60 — Contradictions normatives, catalogue et économie du quota
- C54 : NS historique deux profils vs addendum 13 activités; ne pas limiter la cible au pressing/coiffure ni introduire hiérarchie en solo.
- C55 : LOYABLE historique paliers, état des lieux et SMS auto vs §17 plus récent; supprimer uniquement exigences remplacées, garder caution/reçu/quittance et secours documentaires. Aucun nouveau prix Premium inventé.
- C56 : LOYABLE rappel WhatsApp manuel vs email serveur automatique distinct dans L3; ne pas conclure que toute relance doit être manuelle ni que clic signifie envoi réel.
- C57 : RLS activée et aucune policy sur 114 tables public ne signifie pas automatiquement faille: peut être deny-by-default service-only. Catalogue: 4/4 vues security_invoker, 157 SECURITY DEFINER public dont 74 EXECUTE authenticated; zéro anon execute dans cinq schémas, chemin fixé pour toutes les routines definer recensées. Préserver revue droits et corps/tenant, aucun vert sécurité.
- C58 : import minifié sans espaces sous-compté par premier extracteur (ZIPPLE, WIDEMEET, BOOTIK). Fixture cinq formes puis 8 entrées corrigées; evidence/web-entrypoint-imports-corrected.json prime sur comptages imports de evidence/web-entrypoint-workflow-scan.json. Aucun test de résolution transitive.
- C59 : comparaison API plafonnée 300 fichiers vs 8 diffs exacts par arbre non tronqué; les suppressions d'anciennes branches ne sont pas une autorisation de supprimer main. Voir evidence/full-tree-diff-index.json.
- C60 : mêmes chemins ou mêmes versions ≠ même code; evidence/blob-dedup-queue.json conserve 28 chemins multiblob et toutes occurrences; même blob lu une fois mais adaptation/qualification par consommateur obligatoire. 478 refetches textuels évitables dans ce corpus, pas mesure de tokens Work.


## Checkpoint 22 — contradictions C61–C70 (préparatoires, correction non lancée)
- C61 GRILLAD [O] ancien sur existence module vs §18 validé: appliquer décision postérieure; paramètres non arbitrés restent ouverts.
- C62 GRILLAD annuel Accès 12× vs règle portefeuille 10×: exception explicite, Premium 10×; ne pas uniformiser le package billing.
- C63 GRILLAD Connect vs vente directe seule: exception partenaire bilatérale, pas de fusion caisse/stock/commande.
- C64 BOOTIK ancien API/webhook vs BK-PAY-20261201: aucun API prestataire; preuve indépendante, pas de confirmation sur déclaration seule.
- C65 BOOTIK priorité détaillants vs ERP distributeurs complet: séquencer, ne pas retirer deuxième univers; conserver contrats interconnexion.
- C66 BOOTIK automatisation de commande vs engagement humain: proposition bornée, acceptation distributeur et accord détaillant en cas de modification essentielle.
- C67 ZIPPLE ancienne absence de remise Snack-Bar vs décision 26/11: remettre sur place, sans coursier externe.
- C68 ZIPPLE session invitée expirée vs reçu après clôture: autoriser seulement lecture propre jusqu'à expiration du jeton, jamais nouvelle commande.
- C69 ZIPPLE parrainage client vs professionnel: seuil cinq exclusivement pro; consommateur aucune extension abonnement ni barème inventé.
- C70 ZIPPLE Bar option vs troisième espace: deux espaces, séparation analytique et consolidation autorisée; pas de livraison Bar autonome.
Preuves normatives evidence/semantic-cdc-review-22.json; code et tests à confronter.


## Checkpoint 23 — C71–C87
- C71 : SECURITY three plans and Essentiel annual 12x vs generic annual 10x → Use exact product policy; no fourth plan; preserve 14-day trial and explicit extension unit, never generic donor trial.
- C72 : SECURITY professional all products/services vs entire portfolio or unlimited capacities → Limit to SECURITY catalogue; no invented quotas, no free other-app entitlement.
- C73 : Device protocol support or virtual proof vs physical compatibility → Separate model/firmware/function and actual device evidence; unknown model discovery only.
- C74 : Cloud/AI/acknowledgement vs certified fire protection → Autonomous local controller remains authoritative; no downgrade, delay, ordinary reset/disable/extinction. W local code/test; E installer/physical proof.
- C75 : Command submitted vs device execution → Expire sensitive commands on offline/reconnect; separate receipt and confirmed execution, no replay, critical double approval where configured.
- C76 : SECURITY older provider/webhook vs product-specific SMS decisions → Do not generalize BOOTIK/COTIZ restrictions without SECURITY-specific decision; audit latest central policy before any payment adapter.
- C77 : COTIZ admin-only historical signup vs free public account + KYC → Separate unverified public view, free verification and group-specific approval; no admin-only import or KYC disclosure.
- C78 : COTIZ old external DRAW proof vs 30/11 meeting decision → Internal adoption/validation with P1–P6 and B2-16.01/02; archive old external candidate, no external gate required.
- C79 : COTIZ §25.7 old payment aggregator vs §42 no API → Both contribution and subscription without payment API/webhook; different beneficiaries, independent review; Firebase exclusively B6.
- C80 : COTIZ parts vs multiple ballots / hidden UI vs secret vote → One identity one final ballot per scope; optional frozen weight; no correlation through privileged exports/logs; one/two-round rule explicit.
- C81 : COTIZ ledger/certificate/Trust vs wallet/credit guarantee → No custody/financial transfer, no credit scoring; legal gated features; blue/green/violet distinct, views/Boost not trust.
- C82 : LOYABLE historical SLA pending vs §36 approved → Approval closed, operational calendar, staffed capacity and proof still pending; no 24/7.
- C83 : LOYABLE older autonomous SECURITY dependency vs 30/11 internal NAXA module → Adapt internal module scoped property/site; no compulsory autonomous app account or duplicated video engine.
- C84 : LOYABLE automatic mission diffusion vs §24 voluntary publication → Only explicit owner publish or direct invite; minimal data until assignment, quote version/approval and closure owner.
- C85 : LOYABLE archived contract/tenant QR vs revoked relation and owner suspension → Stop messages at queue/dispatch after relation ends; limited tenant archive/access and pending maintenance remain; universal QR independent, org QR shortcut only.
- C86 : LOYABLE prior complete access vs §40/41 Premium and associate read-only → Geography/options independently configured, no tariff invention, owner controls shares/ledger, no associate business mutation.
- C87 : LOYABLE 40 events and language selector vs effective notification/RTL → Recipient policy revalidated at server; delivery/read proof distinct, AR allowlist and legal docs plus bidi PDF and UI tests, no false qualification.
Contradictions normatives documentées, non corrections applicatives. Sources evidence/semantic-cdc-review-23.json, evidence/CDC_INTEGRATION_MATRIX.md.


## Checkpoint 24 — C88–C96
- C88 : V1.0 Security quatre packs/compte commun vs V1.1 trois plans et identité app-scoped : ne pas reprendre ancien billing ni ancien accès partagé.
- C89 : ancien SMS mobile-money proposé vs V1.1 webhook et règle famille : arbitrage SECURITY propre requis avant adaptateur/activation, aucune hypothèse.
- C90 : sirène confirmée en deux étapes V1.0 vs double-validation configurable V1.1 : ne pas supprimer la confirmation humaine ni la seconde étape historique sans décision explicite; aucune commande dangereuse.
- C91 : objectifs historiques 4 flux/80% utiles vs quotas/SLO non arrêtés : conserver comme hypothèses à mesurer, pas comme promesses/limites commerciales.
- C92 : identité/recommandation/score JOBLY vs KYC et Trust COTIZ : provenance et consentement seulement; aucun transfert de score ou de garantie.
- C93 : ReceiptPolicyTest ZIPPLE ≠ reçu client PDF réglé : test de sync ack non équivalent, couverture spécifique à prouver.
- C94 : RLS BOOTIK ≠ preuve rapprochement SMS : pas d'inférence, tests paiement client/abonnement séparés.
- C95 : 8/8 jobs B1 COTIZ ou 5/5 BOOTIK ≠ tous lots strictement clos; garder critères originaux, exact SHA, limites.
- C96 : simulateur EDGE/QR SECURITY ≠ matériel/centrale certifiés; aucun statut matériel sur simulation.
Sources evidence/historical-security-jobly-reconciliation-24.json, evidence/continuity-source-crosswalk-24.json; contradictions normatives/statique uniquement, non corrigées en code.


## Checkpoint 26 — C97–C102
- C97 : NAXA SMS 15:29 autorisait références différentes; migration 18:19 du 13/11 exige même ID normalisé avec deux sources distinctes. Examiner dernières versions et adapter selon CDC, pas de copie ancienne.
- C98 : test SQL 220 vérifie appareil inconnu et grants, pas synchronisation positive ni concurrence.
- C99 : test 272 inspecte texte/grants, pas révocation effective; revalidation par app/site/acteur nécessaire.
- C100 : HTTP 200 refresh sans paire de jetons ne prouve pas session, ni révocation réelle par test unitaire.
- C101 : permission agent générale ne prouve pas droit sur ticket et tenant; pas d'héritage Gmail.
- C102 : export Storage avec empreintes mais restore_tested=false ne prouve pas restauration; ne jamais exécuter export global en BULK0.
Preuves evidence/naxa-donor-audit-26.json.


## Checkpoint 27 — C103–C109
- C103 : historique BOOTIK inventaire JOBLY/anciens prérequis vs BULK0-SCOPE-20261201 : pas de ZIP obligatoire, aucune suppression d'exigence cible.
- C104 : BOOTIK offline 1–15 min vs NAXA 7j : respecter politique cible et revalidation, pas de durée donneur par défaut.
- C105 : NAXA ancien CDC contient clause de préséance mais en-tête l'abroge explicitement; ne pas importer OTP/pharmacie/exclusion livraison historique.
- C106 : trigger NAXA distinct actor parle de deux appareils; le corps contrôle les identités d'acteurs, pas identité physique; vérifier indépendance réelle dans chaîne complète, ne pas déduire preuve appareil du texte d'erreur.
- C107 : 221 et 284 fournissent des assertions mutations/effets/rejeu là où 220/272 sont surtout structurels; conserver tous sans déduire succès d'exécution.
- C108 : NAXA Replay ancien rejet refresh ancêtre sans révocation descendante vs test de paire valide/HTTP; tester famille de session et nettoyage, ne pas attribuer ancien défaut au HEAD actuel sans preuve.
- C109 : MediaMTX autorisation publication/lecture et installation approuvée ne prouvent ni éviction active ni matériel réel; adapter scopes et tests LOYABLE, pas d'activation automatique.
Références evidence/continuity-review-27.json, evidence/naxa-donor-audit-27.json.


## Checkpoint 28 — confirmation des contradictions déjà recensées
WIDEMEET marqueurs et variantes de fichiers distincts d'une qualification intégrée; COTIZ ancien protocole externe supersédé; SECURITY QR virtuel et matériel physique distincts, couverture navigation non métier. Rattachements et ancres dans evidence/continuity-review-28.json. Pas de nouveau numéro sans dédoublonnage.

## Checkpoint 33 — donneur NAXA
- C110: 270 requires fixed pharmacy profile; 271 revises delegated privilege; 274 adds view+edit, 277 selects POSTE_CAISSE. Do not copy an intermediate migration or LWW for financial records.
- C111: Notification package/source or parser success is not payment confirmation; candidate routes return review, server verifies active device and consent, distinguish SMS and notification. No raw external AI fallback, no OTP/PIN.
- C112: Legacy Auth requires confirmed email/OTP and age >=18; internal target Auth and approved per-target Google path prevail. Do not import generic age/email prerequisites or donor workspace/role.
- C113: 022500 and 024000 promoteur RPC have identical blob; deduplicate analysis, not migration history. Later delivery/partner anti-reuse patches must not be copied as text patches.
- C114: Structural SQL/regex assertions do not establish runtime; distinguish 221/284 and 260/261 runtime fixture source from actual executed proof.
- C115: Scheduled donor backup and push workflows are not authorization to schedule or activate target services; require isolated restore, current target scope, redacted payload and owner-approved external setup.
- C116: Per-user recipient corrections and dedup event+recipient cannot be replaced by multi-recipient broadcast or donor pharmacy roles.
- C117: RLS InitPlan optimization changes 31 donor policies, no direct copy or proof of target tenant isolation; verify semantics with effective target role/policy and negative tests.
Source : evidence/naxa-donor-closure-33.json. Résolution préparatoire : règles d'adaptation et exclusions; aucune correction de code ni qualification exécutée.
