# Provisionnement du premier promoteur d’un établissement NAXA Services

Le script d’exploitation `bootstrap-first-promoter.sql` initialise un projet vide. Il refuse un second établissement. L’action native `provision_member` délègue la création d’un collaborateur à un responsable déjà rattaché à un établissement. Le candidat `naxa_services_control_promoter_v1.sql` reprend les insertions du bootstrap pour ouvrir chaque nouvel établissement depuis un serveur My NAXA habilité.

## Contrat serveur

Les trois RPC sont réservées au `service_role`. Le serveur My NAXA valide le jeton auprès de Supabase Auth, exige un authentique administrateur et atteste les contrôles d’identité et de consentement. Il transmet l’identité et l’UUID de session vérifiés par le serveur. La base vérifie à son tour l’opérateur, son marqueur d’application, son cycle de mot de passe et une session AAL2 active. Une autorisation LOYABLE limitée à AAL1 ne confère aucun droit NAXA Services.

| Action | RPC et paramètres | Résultat |
| --- | --- | --- |
| Réserver | `ns_control_promoter_reserve(p_request uuid,p_actor uuid,p_session uuid,p_owner_name text,p_org_name text)` | `{status:"reserved",created:true,auth_alias:"ns-<uuid>@example.invalid"}` au premier appel. Un rejeu réservé retourne `created:false` sans alias. |
| Finaliser | `ns_control_promoter_finish(p_request uuid,p_actor uuid,p_session uuid,p_user uuid)` | `{status:"onboarding_required",created:true,login_id,account_id,organization_id,member_id,site_id}`. Un rejeu identique retourne les mêmes références et `created:false`. |
| Consulter | `ns_control_promoter_status(p_request uuid,p_actor uuid,p_session uuid)` | `not_found`, `reserved`, `reconciliation_required`, ou le reçu de finalisation sans secret. La recherche est limitée à l’auteur de la réservation. |

Le serveur conserve le même UUID de demande pour toutes les tentatives liées à la même intention. Seul le résultat de réservation `created:true` autorise un unique appel Auth Admin `createUser` avec l’alias renvoyé, `email_confirm:true`, un mot de passe temporaire généré serveur et le marqueur `app_metadata: {app_code:"naxa-services",control_naxa_services_request:"<uuid>"}`. L’alias est technique et ne quitte pas le serveur. Le mode de production de l’alias nécessite un essai contrôlé via l’API Auth Admin du projet lors de la qualification hébergée.

La liaison refuse une identité dont le marqueur, la date de création ou l’alias diffère, une identité rattachée à Control ou au référentiel Famille et une identité NAXA Services existante. La finalisation dans la session réservée dispose de dix minutes. En cas de résultat inconnu après Auth Admin, tenir l’identité et la demande en rapprochement. Ne jamais créer une seconde identité ni générer un autre mot de passe automatiquement. Le mot de passe temporaire quitte le serveur une seule fois, lorsque la finalisation `created:true` est confirmée et que le serveur détient encore ce mot de passe en mémoire.

Le promoteur reçoit l’identifiant `NS-` suivi de douze caractères hexadécimaux majuscules. Cet identifiant se conforme au filtre natif `^NS-[A-Z0-9]{4,12}$`. Le serveur crée le mode `solo`, le site `SITE01`, le périmètre d’organisation, le compte promoteur actif et les journaux natif et central dans une transaction unique. La rotation initiale, l’activité, l’acceptation documentaire et la découverte restent à effectuer. Aucune activation d’abonnement et aucune acceptation juridique ne sont produites par ces RPC.

## Qualification

PostgreSQL 17.12, environnement local jetable. Le test charge le bootstrap de compatibilité Supabase ainsi que les drafts natifs NAXA Services v1 et v2. Les tables centrales et Supabase Auth complémentaires proviennent de fixtures synthétiques reprenant les colonnes vérifiées en lecture seule. Pour appliquer les drafts à cette base jetable, terminer les copies temporaires par `commit;` à la place de `rollback;`. Charger ensuite `naxa_services_control_promoter_v1_fixture.sql`, le candidat dont la copie SQL se termine par `commit;`, puis `naxa_services_control_promoter_v1_assertions.sql` avec `psql -v ON_ERROR_STOP=1`. Aucune de ces fixtures ne doit être chargée sur un projet hébergé.

Le test vérifie l’habilitation et les ACL, l’idempotence de la réservation et la finalisation, l’isolation d’un autre opérateur, le refus de changement des données, l’absence de divulgation de secrets, l’atomicité en cas d’échec d’audit, deux organisations indépendantes avec promoteurs et sites natifs, la rotation du mot de passe initial et l’absence d’acceptation présaisie. Marqueur terminal `NAXA_SERVICES_CONTROL_PROMOTER_SQL_PASS`.

Le catalogue hébergé consulté était dépourvu de RPC centrale de création de promoteur. Le raccordement du serveur My NAXA, l’essai Auth Admin et la première connexion réelle après validation de la version approuvée des documents restent à qualifier. Aucun déploiement et aucune écriture dans le projet hébergé.


## 04/12/2026 — État hébergé après mandat transverse
La migration naxa_control_naxa_services_promoter_adapter_v1 est installée sur FAMILLE-NAXA ; 3 RPC service_role uniquement, registre RLS. Recette SQL hébergée CONTROL_HOSTED_SQL_INVENTORY_AND_NS_PASS_ROLLBACK confirmée dans MY NAXA §106 : réserve, rejeu, liaison promoteur/site et rotation obligatoire, annulation intégrale. Fonction naxa-control-client-provision v1 active, NAXA SERVICES seul adaptateur autorisé côté serveur ; interface MY NAXA publiée 70682140. VERT technique SQL ; JAUNE Auth Admin et première connexion réelles, aucune identité de test durable ni abonnement activé. Ne pas confondre cette qualification avec une création effective de client.
