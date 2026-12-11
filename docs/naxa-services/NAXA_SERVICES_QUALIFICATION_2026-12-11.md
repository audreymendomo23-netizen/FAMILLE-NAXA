# NAXA SERVICES — Qualification de clôture du 11 décembre 2026

Ce relevé complète le [document de continuité](NAXA_SERVICES_CONTINUITY_2026-11-21.md). La campagne de référence [48782204443](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48782204443) qualifie 10 critères sur 43. Les 33 écarts comprennent 7 développements, 10 preuves partielles, 14 dépendances externes et 2 contrôles en échec. Les résultats restent rattachés à leur SHA.

## Réunions Android

Le candidat [c91bf7482](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/c91bf74828be42a2dbc48f97d3a24e76d36bf6c0) conserve en mémoire la mutation et l’identifiant d’origine après un résultat incertain. Le bouton de reprise effectue la même action. Une nouvelle mutation reste bloquée pendant cette reprise. L’export ICS est accessible aux hôtes et invités acceptés pour une réunion programmée ou annulée. Le fichier est privé, utilise le même UID pour chaque révision et passe par le sélecteur Android. Les formulaires et les brouillons métier restent en mémoire.

Les deux tests JUnit exécutés avec Kotlin 2.0.20 vérifient l’UUID de rejeu, l’interdiction d’une mutation concurrente, la stabilité de l’UID, l’annulation et le pliage UTF-8/échappement des champs ICS. Le stockage durable du rejeu après redémarrage, la remise réelle des rappels et la recette physique du parcours restent à qualifier pour B2-01. La [campagne des 43 critères](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48785869584) et le [socle Android et Auth](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48785869496) rejouent la qualification sur ce SHA.

## Parité Edge hébergée (B5-01)

Comparaison en lecture seule des sources actives et de la branche candidate. Les cinq points d’entrée diffèrent. Le contrat d’étendue Auth et le contrat Notifications diffèrent aussi. Le module de session partagé et les interfaces de rapprochement, comptabilité, parrainage et promotions comparées correspondent.

| Passerelle | Version active | Fichiers divergents |
| --- | ---: | --- |
| Auth | 50 | index.ts, scope_contract.ts |
| Accounting | 43 | index.ts |
| Referrals | 41 | index.ts |
| Customer promotions | 42 | index.ts |
| Notifications | 61 | index.ts, notification_contract.ts |

La comparaison établit une divergence de sources. Une recette authentifiée hébergée et un déploiement autorisé restent nécessaires pour lever l’écart. Le contrôle [B5-08](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48785869521) requiert aussi l’alignement de l’URL stable Cloudflare sur le candidat exact.

## Signature Android (B6-06 et B6-07)

Le [contrôle de signature](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48785869593) trouve le certificat du coffre et bloque sur la valeur indépendante `NAXA_SERVICES_APPROVED_SIGNER_SHA256`. Une ancienne distribution commerciale signée ou le registre de remise de la clé permet d’établir cette référence. La valeur affichée par le contrôle du coffre est diagnostique. La création d’une nouvelle clé de production dépend de l’historique de distribution. Une clé destinée à une première distribution doit être approuvée et conservée avant l’émission de l’APK.

Les critères matériels, financiers et réglementaires restent ouverts dans la matrice. Aucun déploiement commercial, changement de clé, signature d’APK commercial ou migration de production n’a été effectué pendant cette passe.

## Suite de qualification B1 et signature

La matrice B1-03 exige maintenant, sur le même candidat, la persistance et le refus de l’ancien journal après reboot, puis une nouvelle session validée par le serveur et une nouvelle capture locale. Les preuves de chaque phase sont obligatoires dans le script d’instrumentation. La recette n’écrit aucune présence sur la cible hébergée.

Le propriétaire a confirmé qu’aucun APK commercial signé n’a été distribué. Il a approuvé le certificat déjà stocké comme référence initiale, empreinte publique SHA-256 `5bf74d33cb29f20540c5424b59698d02b9375f6497f7514dd01eb294f072df61`. L’empreinte correspond à celle du coffre. La variable de dépôt reste à enregistrer dans GitHub Actions avec une session administrateur. Le contrôle automatisé et le canal commercial restent bloqués tant que cette opération puis leur qualification ne sont pas effectuées.

B1-06. Le catalogue hébergé contient le job `ns-attendance-inventory-observe-b1`, actif toutes les 15 minutes. La fenêtre des sept derniers jours compte 472 exécutions réussies et aucun échec. La tâche appelle l’inventaire des orphelins. Aucune tâche planifiée de purge ni d’appel de la fonction Edge de nettoyage n’a été observée.

Le candidat de qualification B1 [`610dd9a8a`](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/610dd9a8a1ec10fa0f7e8440366f7410a825dbca) récupère un fichier de preuve privé émis par le test instrumenté après chaque phase. Le script rejette une preuve absente ou différente. La preuve est effacée par le script entre les phases et en sortie. Trois cas d’orchestration vérifiés localement avec doublure ADB. Le [run de redémarrage avec Auth](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054178) et la [matrice au SHA exact](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054090) portent le résultat terminal. L’[APK Android de recette du candidat](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054139) a été généré.

## Verdict terminal du candidat 610dd9a8

[Campagne individuelle 48788054090](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054090) : **11/43 critères PASS_SCOPED et 32 en échec**. B1-03 est le seul nouveau résultat vert par rapport au dernier candidat à 10/43. Le job indépendant a confirmé le redémarrage OS, l’intégrité du journal chiffré et le refus de l’ancienne preuve. Le job Auth hébergé a confirmé la session avant redémarrage, la nouvelle session validée par le serveur après redémarrage et la capture locale, sans écriture de pointage. Les deux jobs appartiennent à la révision exacte.

Le [socle Android/Auth](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054143) passe 13/13 jobs et le [replay isolé](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054106) est vert. Le [contrôle Cloudflare](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054130) passe le build et le précontrôle Edge, puis échoue faute de correspondance avec le déploiement exact. Le [contrôle de signature](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48788054217) reste bloqué tant que la référence approuvée n’est pas enregistrée dans la variable de dépôt. La session GitHub utilisée pour cette passe ne donnait pas accès aux paramètres de ce dépôt.
