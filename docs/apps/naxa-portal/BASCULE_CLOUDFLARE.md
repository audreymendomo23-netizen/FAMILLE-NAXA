# Bascule Cloudflare — NAXA (procédure opératoire)

État : **non exécutée**. Baseline qualifiée `219b4719775467ec215e76b45ec98d5bffaeb0e5`, preview https://3c9b60ee.naxa-portal.pages.dev/. CI 47710497139 (6/6), preuve d'intégrité 47714599585 / artefact 16014997885 (226/226), diagnostic DNS 47717975094 / artefact 16016098665. Ces résultats sont à réutiliser tant que les fichiers livrés restent inchangés. La publication reste soumise aux neuf réserves existantes; ce document ne constitue pas une autorisation de les ignorer.

## A. Contrôle administratif préalable (lecture seule)

Dans https://dash.cloudflare.com/, sélectionner le compte propriétaire du projet **naxa-portal**. Workers & Pages → naxa-portal → Deployments et Settings : noter branche de production configurée, commit/ID de déploiement courant, état et URL de la preview qualifiée, cible de retour arrière de production encore disponible. Dans Custom domains, vérifier naxa.cm et www.naxa.cm, sans les ajouter ni les supprimer à ce stade. Dans la zone naxa.cm, vérifier état Active, délégation et enregistrements web existants, conflits éventuels. Exporter les valeurs de rollback DNS via un canal privé autorisé; ne pas commiter de secrets ou de configuration mail privée. Les informations de référence ne sont pas encore observées dans le dashboard.

## B. Décision de publication

Réutiliser DOSSIER_PUBLICATION.md et collecter les preuves des sept validations manquantes, droits des visuels et versions admises. Ne pas confondre autorisation générale de déployer et preuve de droits. Si un périmètre institutionnel distinct est approuvé, le qualifier séparément sans contourner le mécanisme d'admission des applications. La garde actuelle doit rester bloquante tant que le périmètre n'est pas validé. La branche de production n'est pas présumée être main; ne pas fusionner le monorepo ni changer sa configuration sans audit du diff. Ne pas considérer une preview comme une cible de rollback de production. Avant bascule, la version livrable doit être approuvée, la configuration de publication (y compris l'intention d'indexation) validée, le rollback identifié et les changements limités au portail.

## C. Raccordement et promotion après autorisation

1. Déployer la version approuvée par le mécanisme normal du projet sur sa branche de production réellement configurée, en préservant les autres applications. Si les octets changent, requalifier uniquement les changements et les parcours concernés. Vérifier la preuve du déploiement de production (pas un check de preview).
2. Dans Workers & Pages → naxa-portal → Custom domains → Set up a custom domain, rattacher naxa.cm si non présent, puis www.naxa.cm si retenu. La zone apex doit être active avec la délégation Cloudflare correcte. Suivre le flux Pages qui crée/gère le CNAME vers naxa-portal.pages.dev; ne pas créer à l'aveugle un A vers l'IP partagée observée. Si le domaine est déjà rattaché, examiner la raison de l'échec avant mutation. Ne pas modifier MX, TXT, SPF, DKIM, DMARC, Email Routing ni les DNS des autres produits. Ne pas activer le domaine sur une ancienne version par erreur.
3. Attendre l'état actif du domaine et du certificat, puis vérifier le DNS auprès de 1.1.1.1 et 8.8.8.8. Les deux resolvers doivent donner des réponses web cohérentes; HTTPS doit réussir avec validation du certificat. Vérifier la redirection éventuelle www → apex, sans boucle, seulement si elle est souhaitée.
4. Comparer à la version approuvée les accueils FR/EN/AR, manifeste et 9 médias (13 chemins de référence), vérifier les liens et les statuts. Attester que la production correspond à l'artefact approuvé. Si une différence de politique d'indexation est volontaire, elle doit être documentée et testée sur la version de production, pas assimilée à une correspondance octet par octet de la preview. Ne notifier la réussite qu'après preuve d'accès et de qualification.

## D. Retour arrière

En cas de défaut bloquant, utiliser Deployments → Rollback to this deployment sur le déploiement de production réussi, conservé et préalablement identifié. Si le défaut vient du raccordement DNS, restaurer uniquement les enregistrements web modifiés selon l'état capturé en A; conserver les enregistrements mail. Vérifier ensuite HTTPS et parcours de référence. Les déploiements supprimés et les simples previews ne sont pas des cibles de rollback de production. Aucun rollback n'a été exécuté ni vérifié dans cette passe.

## E. Preuves manquantes à reporter

- Compte/zone, statut de zone, branche de production, ID déploiement courant, ID rollback et disponibilité : à relever.
- Custom domains apex/www : état à relever.
- Décision et références de publication : 7 approbations nulles + droits médias + registre commercial.
- Déploiement et vérification DNS/TLS/origines : non exécutés.

Documentation officielle consultée : https://developers.cloudflare.com/pages/configuration/custom-domains/ ; https://developers.cloudflare.com/pages/configuration/rollbacks/ ; https://developers.cloudflare.com/pages/configuration/branch-build-controls/. Aucun accès dashboard acquis par cette passe; l'API de listing des secrets/variables GitHub n'a pas fourni d'inventaire exploitable et la session navigateur connectée est indisponible. Ne pas tenter d'extraire ni de transmettre des secrets pour compenser cette limite.
