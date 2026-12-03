# NAXA SECURITY — Cloudflare Pages (préproduction)
Le Worker existant n'est pas le projet Pages. Ne pas le supprimer ni modifier ses routes. Créer uniquement un Pages Git connecté à audreymendomo23-netizen/FAMILLE-NAXA, branche work/naxa-security-completion-20261128.
| Paramètre | Valeur |
|---|---|
| Nom | naxa-security-preproduction |
| Framework | None |
| Racine | / |
| Build command | bash docs/naxa-security/deployment/build-pages.sh |
| Output | apps/web/naxa-security/dist |
| NODE_VERSION | 22 |
| SKIP_DEPENDENCY_INSTALL | true |
Ne pas injecter de clé fictive ni activer les fonctions backend sans validation de l'environnement distant. Alternative sans changer la configuration Git globale : télécharger l'artefact naxa-security-pages-<SHA> de la CI dédiée puis publier les fichiers statiques en Pages Direct Upload sur un projet distinct autorisé. Ne pas créer un Worker par erreur.
## Preuves
Le build produit release.json à partir du commit réel. Le job package n'est pas une preuve de publication. Le job hosted n'est exécuté que si NAXA_SECURITY_HOSTED_ORIGIN (variable du dépôt) ou hosted_origin (entrée workflow_dispatch) désigne une origine HTTPS autorisée. Il vérifie le SHA exact déployé puis réexécute la recette responsive existante à 360/768/1440, sans substituer une fixture locale. Si l'origine est absente, job ignoré et hébergement non qualifié. Un SHA différent, redirection ou réponse non conforme fait échouer la recette.
Qualification publique de navigation uniquement ; authentification et RLS distantes, parcours métier avec compte dédié, médias, appareils et données de test séparées restent indispensables. Aucun déploiement ni secret depuis ce workflow.
