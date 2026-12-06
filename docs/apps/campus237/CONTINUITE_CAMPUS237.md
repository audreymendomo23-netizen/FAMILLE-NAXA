# CAMPUS237 — Continuité de reprise
Date : 06 décembre 2026 — Africa/Douala. Mandat : reprise simultanée des trois produits. Baseline main : a7fd940877405ce42dde496c0fe0930fcec4761a. Statut PARTIEL / NON VERT. Aucun déploiement, changement de données réelles ou publication APK.

## Faits vérifiés
Web : apps/web/campus237/src/main.tsx est un écran de socle sans parcours métier. Android : MainActivity.kt (blob efc015f8fe40ac4ff7a9dcf3362c12a37a056ef9) est un écran Compose minimal ; OfflineQueue.kt existe. Aucun vert métier attesté. Pas de branche dédiée trouvée.
## Référentiel normatif
Dépôt historique NAXA, racine : Cahier_des_charges_08_Campus237.pdf (blob 48962047b9fb6c49ae522e7f9f48a1c4c2506bec), Prompts_12_Campus237.pdf (blob 569837e567495cac0087600b7b15947d92ba522f). Localisés mais contenu intégral non lu ; aucun Markdown correspondant trouvé aux chemins testés. Recherche bibliothèque non concluante. Ne pas inventer de périmètre ni de tarifs.
## Reprise
C0 récupérer/lire intégralement les deux PDF et décisions, établir exigences atomiques V/P/O et couverture W/E/R. C1 inventaire des ressources Auth/RBAC, organisation, invitations, abonnement, offline, interface et notifications ; isoler les données des mineurs, contrôles serveur et relation représentant légal selon CDC. C2 construire domaines et parcours uniquement après validation de la matrice. C3 tests Web/Android, RLS inter-établissements et refus d'accès, régression, preuve par SHA. C0 et C1 peuvent avancer en parallèle ; C2 métier bloqué par source normative.
Donneurs candidats : LOYABLE invitations/dossiers/espaces séparés ; NAXA SERVICES auth et locale ; My NAXA métadonnées de comptes ; packages communs. Aucun module déclaré transféré ou qualifié dans cette passe.
