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
