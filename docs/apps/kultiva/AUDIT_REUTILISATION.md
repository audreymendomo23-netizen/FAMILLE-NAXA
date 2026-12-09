# Audit de récupération — preuve source
Source FAMILLE-NAXA : c850d202bbf1d963a2c247adcb8a1302ecb26e71. Pas de copie de secrets, pas de changement de packages communs.
| Donneur vérifié | Décision |
|---|---|
| packages/contracts/src/index.ts (ebc8ab06) | Adapter: AppId fermé sans Kultiva; enveloppe, version et conflit explicite repris conceptuellement |
| packages/offline-web/src/index.ts (69aa55c2) | Écarter en l'état: base commune et clé eventId non cloisonnée; stockage local dédié, outbox local_only |
| packages/duo-android/src/main/java/cm/naxa/duo/offline/ScopedOutboxPolicy.kt (2111c782) | Adapter ultérieurement: whitelist campus/hotel et transport authentifié requis |
| packages/core-web/src/inventory/duo-stock-movement.mjs (7704cc82) | Adapter les unités entières, contrôles de scope et idempotence; profils agricoles absents |
| packages/core-web/src/auth/duo-identity-v2.mjs (4932d228) | Adapter après audit backend; whitelist fermée; pas de faux compte |
| packages/assistant/src/index.ts (0f25d722) | Adapter: signaux explicables, décision humaine; pas un LLM |
| packages/billing-core/src/index.js (da850b2a) | Ne pas reprendre tarifs trimestriels ni accès 24h sans décision; montants XAF entiers réutilisables |
| packages/design-system/src/naxa-startup.ts (3919e0b4) | Adapter: annulation/reduced motion, animation fade différente de la demande |
| packages/design-system/src/contrast.js (b63af4c1) | Reprendre fonction de contraste isolée pour qualification |
| packages/core-android/build.gradle.kts (766ad50b) | Adapter après compatibilité AGP/Kotlin et minSdk; ne pas relever les autres apps |
NAXA/JOBLY : audit documentaire antérieur, code source métier non encore intégralement audité. B01 jaune.

## NAXA et JOBLY — vérification de code supplémentaire
- NAXA: supabase/migration_202_inventory_lock_stock_movements.sql (b586233b), tests/202_inventory_lock_stock_movements.sql (7eed3ae5). Adapter le verrou et les privilèges; modèle pharmacie non réutilisable directement. Le test est structurel, il ne démontre pas la concurrence réelle.
- JOBLY: lib/careerOs.ts (19a8b47e), lib/careerBrain.ts (d8b117f1), app/api/career-os/route.ts (87ae3ff8). Adapter la projection sur une source canonique, modules indisponibles explicites et proposition sans action autonome. Ne pas importer les entitlements, schémas ou client admin. Farm Brain n'est pas implémenté dans cette passe.
Le périmètre intégral de récupération B01 reste à inventorier module par module. Aucun donneur modifié.

## Passe commerce et transport — base 3a0954b293b7d82843d185944229efd7ac426579
- ZIPPLE apps/web/zipple/src/outbox.ts (994799a3) : reprise des principes file persistante, séquence, pause sur conflit, validation de reçu; renforcement du membre, device et agrégat. Adaptateur réseau non connecté.
- DUO packages/duo-android/src/main/java/cm/naxa/duo/offline/ScopedOutboxDb.kt (4863bde4) : adaptation prévue Room; source consultée, pas de copie du schéma Campus/Hôtel.
- packages/core-web/src/inventory/duo-purchase-order.mjs (7c5453ac) : adaptation directe de la logique de transition et BigInt XAF/quantité milli; pas de profil fournisseur scolaire/hôtel.
- packages/core-web/src/billing/duo-journal.mjs (1f75dd90) : principes d'écriture exacte et source confirmée, pas de comptabilisation fictive.
- packages/core-web/src/billing/duo-receipt.mjs (4b85cc60), duo-stock-import.mjs (534d397d) : revue provenance LOYABLE/ZIPPLE/BOOTIK; reçu vérifié et import CSV restent à adapter. 
- JOBLY Career OS (19a8b47e) : adaptation effective projection Farm Twin sur journal canonique, aucune écriture en lecture ni action externe.

## Passe intrants, planification et stockage
- packages/core-web/src/inventory/duo-stock-movement.mjs (7704cc82) : garde version, quantité entière, référence, absence de stock négatif adaptée dans operations.mjs.
- packages/core-web/src/operations/duo-maintenance.mjs (ec7fa2e0) : transitions et preuve/motif adaptés à la planification, sans réutiliser les rôles hôtel/campus.
- apps/android/campus237/build.gradle.kts (db3f0380), apps/android/naxa-hotel/build.gradle.kts (06692b8e) : Room + kapt ; adaptation versions isolées de KULTIVA. DUO ScopedOutboxDb (4863bde4) : DAO scope et CAS adaptés au snapshot du carnet local, aucun reçu réseau. Room candidat non connecté à l'UI.

## Diversification
- COTIZ apps/android/cotiz/src/main/java/cm/naxa/cotiz/Finance.kt (bdc1ed3e) et docs/cotiz/b1/candidat-2026-11-29/docs/cotiz/b1/capacity-and-suspended-history.sql (4d8d0fc2): garde capacité et séparation des engagements/paiements; adaptation locale, pas de SQL déployé.
- CAMPUS237 apps/web/campus237/src/enrolment-transition.mjs (85f827c9): transitions bornées, référence de preuve; adaptation à formation déclarative sans diplôme ni validation officielle.
- JOBLY lib/applicationEngine.ts (94a107eb) et lib/careerJourney.ts (be6a4513): distinction canal externe vérifié/indisponible et décision humaine. Candidature KULTIVA brouillon seulement; aucun adaptateur JOBLY raccordé.

## Géométrie et supply chain — 09/12/2026
- packages/core-web/src/inventory/duo-stock-movement.mjs (7704cc82432fc8b1dfc9960978c7a810ab4fb072) : adaptation du contrôle stock/version/direction au bilan matière et à l'allocation commune des récoltes. Source de vérité locale market.mjs (e88c3bd0) réutilisée et étendue.
- packages/core-web/src/operations/duo-maintenance.mjs (ec7fa2e0b87b90563227010866b39df0cb6cf2ba) : reprise des transitions maintenance, référence et blocage disponibilité; pas de faux rôle manager authentifié.
- Recherche des donneurs geo/QR/logistique sur la branche : aucun composant source pertinent confirmé dans les chemins inspectés. Géométrie locale originale et passeport JSON minimal; QR non construit. Aucun donneur modifié.

## Studio et Experts
- ZIPPLE refonte a890aa21ca4bb901265d79ebaf3fe6bf047419c5 : GuestStudio.tsx afa7b95f6feea02a534005f4902a4ebc403ead5d, guest-studio.css 62c35d3a794e4974ee97cf13681d922a848270e8 : composition par couches, choix requis/progression, animation 220ms et reduced motion adaptés. ZippleOrderDraft.kt 258bc6a959892918b0aff0d11193b908edf940bd, ZippleExperienceVisuals.kt 8216b3e6 : audit natif, adaptation future, pas copie du panier.
- NAXA+ main : src/app/api/prestations/proches/route.ts 0940a8de7c3c3662659900de696f598db00e89d3, src/app/prestations/actions.ts f673c7d3, src/app/partenaire/prestations/actions.ts 2b68592f, src/app/prestations/demande/[id]/page.tsx 8c8f5d69, src/components/prestations/PrestationsCatalogue.tsx 9ca78994 : spécialités, rayon, consentement, état demande et droits professionnels. Adaptation distance et brouillons locaux, aucune reprise service_role, médecine ou comptes. JOBLY et CAMPUS237 sources historiques réutilisées conceptuellement pour étapes du coach et formation.

## Huit axes — réutilisation
- KULTIVA RoomFarmRepository, FarmStore, Agriculture et Studio : code existant directement prolongé; import legacy dans Room, journal et version conservés, tests natifs additifs. Ne pas réécrire les autres applications.
- packages/assistant/src/index.ts (0f25d722e955acb7504c9dee8ab06354daa4d44b) : lecture de explainSignals, concept humain décide adapté aux alertes et recommandations déterministes; aucun modèle IA récupéré. Sources ZIPPLE GuestStudio/ordre brouillon, NAXA+ prestations et JOBLY Career Journey/CAMPUS237 déjà auditées lors de passes antérieures, pas nouveau portage massif.
- knowledge.mjs contient les liens publics éditoriaux identifiés le 09/12/2026 : FAO manioc/FFS/IPM/cours, IITA guide manioc/Nuru, Access Agriculture séries, vidéo CIAT/Agro-Insight JyiMD6Q0fU8. Liens uniquement; aucune licence de redistribution affirmée, aucun scraping/API YouTube.

## Couverture lancement 360
Sources relues packages/core-web/src/billing/duo-journal.mjs 1f75dd9048eb9ec44a60ab02530ba258d0696e48 (XAF entier, référence et séparation validation), packages/core-web/src/inventory/duo-purchase-order.mjs 7c5453acb900c265a746218d8c36116893db8fdc (transition/version, quantité/prix), packages/contracts/src/index.ts ebc8ab06bdc6cd455408368418d532efdf9db546 (conflit, enveloppe), market.mjs c536e1ee (lots/order), farm.mjs 8211bf64 (scope et journal). Adaptation des invariants uniquement : les packages DUO n'autorisent pas AGRICOLTE, aucun bypass ni écriture dans donneurs. Réutilisation directe du CAS, journal et état agricole AGRICOLTE.

## Approfondissement métier 360
Sources relues avant modification : market.mjs c536e1ee, supply.mjs (source de lotAvailability), operations.mjs 1e7c00cce9dbb4a1ed822a0c7f98a6afbb510d3c, twin.mjs 06aed23d618e6923f88249b793a59d074112d0bf, launch.mjs 9ae560fcd0162f122305f5bad2efb3ab6b7f779d, launch-ui.mjs 8c7920a5, lab.mjs 780ecbb7. Réemploi direct des modules et règles BOOTIK/DUO de stock, journal et version, JOBLY projection, COTIZ gouvernance, NAXA+ consentement déjà audités. Pas de nouvel import de composant donneur ni modification de donneur; aucun contournement AppId ou privilège.

## Passe 2 — reprise des fondations
Sources relues : farm.mjs (cycle/date/scope), sectors.mjs (cheptels et bassins), studio.mjs (journal et consentement), knowledge.mjs (références/coach), sync.mjs (scope ZIPPLE), NativeStudio.kt a51d230b84f71ef93234bc8d5ad81eae861a5247, NativeStudioScreen.kt cd35b8fea3d1f22bdd15b7ce33591d8db7a87a15, Agriculture.kt 689173dd23d09d2429ee8af1b8fc049d4d9f24a0, packages/assistant/src/index.ts 0f25d722e955acb7504c9dee8ab06354daa4d44b (décision humaine). Adaptation directe du socle AGRICOLTE et concepts historiques JOBLY/CAMPUS/ZIPPLE/NAXA+, pas nouvelle copie de donneur. Documentation NASA POWER Daily API : https://power.larc.nasa.gov/docs/services/api/temporal/daily/ ; 2 références YouTube publiques : https://www.youtube.com/watch?v=pPOHRpxCM7M et https://www.youtube.com/watch?v=fG433qvH1T8. Liens seuls, pas copie ni agrégation API, aucun droit commercial présumé.

## Passe 3 — audit de récupération et sources
Relecture operations.mjs 5e8f4d8a5c803530b50d68407da1c30dd446454c, field.mjs 9150620131a6c8fdb2460d8bd682815b97e77ce4, knowledge.mjs a16e6d0467aa4406d42127383d0d8a8be73a89dd, secteurs/overview/studio/sync, NativeStudio et Agriculture. Réemploi direct état, CAS, mouvements, agrégats, journal et Room. Invariants historiques NAXA+ consentement, ZIPPLE outbox, BOOTIK stocks, JOBLY coach, CAMPUS progression; aucun donneur modifié. Nuru : https://propas.iita.org/en/solutions/nuru-for-in-field-pestdisease-diagnosis/19/details/ et https://pubmed.ncbi.nlm.nih.gov/33391304/ ; étude disponible, pas licence/poids qualifiés, pas modèle intégré. NASA https://power.larc.nasa.gov/docs/services/api/temporal/daily/ ; vidéos https://www.youtube.com/watch?v=c7T-w0uZYlk et https://www.youtube.com/watch?v=pEAm68jypzg ; liens seuls. Documentation https://supabase.com/docs/guides/database/postgres/row-level-security consultée, changelog.md inaccessible, aucun projet Supabase muté. Revue RLS : privilèges minimaux, aucune écriture client, aucun SECURITY DEFINER, contrôles par tables de champs. Qualification indépendante requise.
