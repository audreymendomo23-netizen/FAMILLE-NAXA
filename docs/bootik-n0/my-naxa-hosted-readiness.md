# BOOTIK / My NAXA: contrôle hébergé sans mutation

Contrôle du 14 décembre 2026, environnement FAMILLE-NAXA. Aucun compte ni document fiscal créé.

- Passerelle BOOTIK v7 : `GET /functions/v1/bootik-gateway/healthz` répond HTTP 200, `status=ready`, `transport=fixed-rpc-v2-candidate`.
- Contrôleur central hébergé v8 : l'action de préparation BOOTIK ne reconnaît que `fixed-rpc-v1`, après avoir exigé HTTP 2xx et `status=ready`. Ce désalignement empêche le parcours central de franchir la vérification de disponibilité. Le contrat candidat doit reconnaître seulement les versions explicitement compatibles, sans changer le chemin officiel, le refus des redirections ni les contrôles d'accès.
- `GET /functions/v1/bootik-gateway/family-readiness` répond HTTP 503 `ROUTE_CLOSED`. Ce chemin historique ne remplace pas la création via le contrôleur My NAXA. Ne pas le rouvrir pour rendre cette recette verte.
- Une sonde GET publique ne valide ni la création d’un propriétaire ni le rapprochement. La recette hébergée complète exige un environnement isolé et ses comptes synthétiques autorisés : opérateur habilité, organisation BOOTIK, création unique, nouveau rejeu sans création supplémentaire et refus d’un rôle non habilité. Aucun identifiant réel ni secret ne doit être ajouté au dépôt.

Le script `my-naxa-v8-bootik-readiness-patch.mjs` génère une copie candidate d'un export exact de `handler.mjs` v8 et refuse tout écart d'empreinte. Les trois autres fichiers restent identiques. Le script ne déploie rien. Les branches historiques My NAXA ne sont pas une base équivalente au bundle v8 actuellement hébergé.
