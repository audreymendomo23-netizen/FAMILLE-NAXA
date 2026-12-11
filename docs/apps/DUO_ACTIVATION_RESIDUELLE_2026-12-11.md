# DUO — Neuf verrous d'activation : état et conditions de fermeture
11 décembre 2026 — exclusivement NAXA HOTEL / CAMPUS237. Lecture seule du projet FAMILLE-NAXA idupfjbkwjcavyisxteo : PostgreSQL 17.12, projet ACTIVE_HEALTHY ; aucun schéma duo_*, seulement famille_core (22 tables) et famille_private (6 tables) parmi les schémas filtrés ; aucune branche de développement. Les applications naxa_hotel et campus237 sont planned, 0 memberships actives, 0 affectations de rôle actives, 0 appareils actifs pour chacune. Aucune écriture distante effectuée. Aucun secret/identifiant personnel collecté.
## Périmètre de fermeture
| ID | Verrou | Preuve actuelle | Condition de fermeture |
|---|---|---|---|
| V01 | Sources métier | Deux lecteurs SQL testés sur schémas candidats PostgreSQL réels, huit règles validées avec données synthétiques | Six lecteurs manquants, raccordements hébergés des huit, épisodes/version/preuves et échéances |
| V02 | Personnel, preuves et SLA | Contrats transactionnels, refus source retirée et preuve obligatoire | Annuaire autoritatif actif, lien épisode-preuve, politique SLA approuvée et fraîcheur des références |
| V03 | Identité Android | Provider et interface 2/2, bootstrap testé | Application active, adhésions, rôles, appareils et flux de connexion familial réels de test |
| V04 | Stockage et charge hébergés | PostgreSQL 7/7, 250 tâches, pagination | Schémas installés dans environnement de recette autorisé, rôles de moindre privilège, sauvegarde/restauration et charge cible |
| V05 | Ordonnancement | Cycle planifié et outbox qualifiés en laboratoire | Déclencheur périodique réel et identité de service durable autorisée ; ne pas réutiliser de jeton utilisateur expiré |
| V06 | Livraison notifications | Récepteur simulé, recette TLS locale lancée ; révocation de source testée | Provider approuvé, récepteur de test consentant, reçu signé, reprise et SLA |
| V07 | Pagination UI | Web 4/4, Android Compose 6/6, technique 5/5 | Vert laboratoire ; recette hébergée incluse dans V09 |
| V08 | 72h physiques | Accélérée 2/2 | Deux appareils physiques, mesures UTC T0/24/48/72, rapprochement réel |
| V09 | Terrain | Protocole F01–F12 déjà figé | Exécution avec comptes et établissements de test ; preuve contradictoire |
## Raccordements résiduels V01 : preuve attendue par domaine
- HOTEL maintenance : épisode de mise hors service signé/committed, version de chambre et preuve de réparation, pas d'ouverture dérivée d'une simple valeur booléenne.
- HOTEL réservation : épisode de conflit persisted, réservation/alternative, état needs_replacement, absence de confirmation implicite.
- HOTEL caisse : écart de caisse enregistré et version de registre, réconciliation et justificatif; le seul état open de night ne suffit pas.
- CAMPUS admission : conflit de visite/admission enregistré, proposition et version de créneau, aucune admission automatique.
- CAMPUS bibliothèque : épisode de prêt distinct, loanId et échéance autoritative, retour lié et preuve; ne pas recycler identifiant du livre.
- CAMPUS administratif : dossier retourné, épisode distinct, autorisation de reprise et trace de validation.
Les lecteurs checkout et cours annulé existants sont éprouvés sur schémas isolés avec données de test ; la production de preuves réelles et la synchronisation entre repositories restent obligatoires.
## Préflight en lecture seule (projet de recette autorisé)
```sql
SELECT n.nspname, count(c.oid) FILTER(WHERE c.relkind IN ('r','p')) AS tables
FROM pg_namespace n LEFT JOIN pg_class c ON c.relnamespace=n.oid
WHERE n.nspname ~ '^(duo_|famille_|naxa_hotel|campus)'
GROUP BY n.nspname ORDER BY n.nspname;
SELECT a.code,a.status,
 (SELECT count(*) FROM famille_core.memberships m WHERE m.app_id=a.id AND m.status='active') AS active_memberships,
 (SELECT count(*) FROM famille_core.role_assignments ra WHERE ra.app_id=a.id AND ra.status='active') AS active_assignments,
 (SELECT count(*) FROM famille_private.account_devices d WHERE d.app_code=a.code AND d.status='active') AS active_devices
FROM famille_core.applications a WHERE a.code IN ('naxa_hotel','campus237') ORDER BY a.code;
```
Aucun passage au vert global sur preuve simulée. Aucun changement d'état planned en active, aucune migration, aucune création payante, aucun envoi à tiers sans environnement et destinataire autorisés. P04 PARTIEL. Ne pas recommencer les recettes vertes : vérifier d'abord les campagnes et les conditions V01–V09.


### 11/12/2026 — DUO : environnement de recette isolé et activation E2E signée
Décision de reprise : projet de rejeu existant naxa-ci-replay-2 contrôlé uniquement par métadonnées en lecture seule ; public 270 tables, private 10 tables, donc non assimilable à une base vierge exclusivement DUO. Aucune écriture sur ce projet ni FAMILLE-NAXA, aucune branche payante, aucun nouveau projet, aucune activation de production. Alternative exécutée : runner GitHub Actions hébergé, PostgreSQL 17 jetable tasks_lab, schémas candidats existants command/business/tasks, certificat TLS local jetable et émetteur JWT Ed25519 de test. Environnement éphémère, non joignable depuis les appareils physiques après fin du job ; pas de Supabase Auth réel ni hébergement permanent. Coût GitHub dépend du quota/plan non visible, aucune ressource Supabase payante créée.
0826c97d : supabase/local-tests/duo_identity_activation_fixture.sql, garde tasks_lab, schéma minimal Identity V2 de recette, rôle NOLOGIN NOBYPASSRLS NOINHERIT, droits de lecture et verrouillage strictement dédiés au laboratoire, mutation refusée par politique. ee99722b : tests/duo-activation-hosted.test.mjs, véritable requête resolveIdentity SQL et adaptateur PostgreSQL par défaut, jeton signé avec vérification cryptographique Ed25519 locale (pas Supabase Auth), TLS vérifié, factories HOTEL/CAMPUS existantes et fixtures source/personnel/preuve. Pas de remplacement de l'autorisation métier par un mock ; vérificateur d'émission et données d'identité synthétiques. 956dfff2 : CI enrichie, rejoue 8 tests existants et 2 nouveaux E2E. [48733674900](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48733674900), job 149808776039, SUCCESS 10/10, zéro échec, marqueurs naxa-hotel ACTIVATION_SIGNED_IDENTITY_TLS PASS et campus237 ACTIVATION_SIGNED_IDENTITY_TLS PASS. Parcours bootstrap, refus site étranger, jeton expiré/falsifié, cycle, liste, assign/start, refus clôture sans preuve, clôture avec preuve, révocation appareil, application planned refusée. Conflits de sérialisation observés dans tests de concurrence et absorbés par retry ; campagne verte. Aucune modification du code production pendant cette passe, uniquement SQL/test/workflow.
V03 identité : E2E cryptographique et SQL réel qualifiés en laboratoire, activation Supabase Auth/compte/appareil/flux Android distant toujours ouverte. V04 environnement isolé hébergé CI validé mais stockage hébergé durable et charge cible/backup/restauration restent ouverts. V01/V02 sources/personnel/preuves : fixtures utilisées dans E2E, six lecteurs et annuaire/SLA/preuves réels non raccordés ; deux lecteurs précédemment testés en SQL restent acquis. V05/V06 scheduler durable et opérateur consentant restent ouverts ; pas de nouvel envoi externe. V07 vert labo conservé ; V08/V09 physique et terrain non exécutés. P04 PARTIEL, registres historiques inchangés. Reprise : identifier un environnement de recette permanent exclusivement DUO avec coût/quota explicitement confirmé, provisionner identités de test via flux familial, six sources restantes et preuve/SLA, scheduler/notification, puis 72h et terrain. Ne pas présenter l'émetteur local comme Supabase Auth réel, ni le runner éphémère comme URL durable.
