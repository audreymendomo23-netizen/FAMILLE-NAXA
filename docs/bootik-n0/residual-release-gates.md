# BOOTIK — réserves résiduelles, périmètre et critères
Référence : commit 816f1c14244a8bc4dc27d502ea0a6e1e94e55515, CI 49102040045 (6/6). Ce résultat porte sur une base de qualification jetable. La passerelle de production v7 ne comprend pas les fonctions candidates B2B.

| Réserve | Preuve déjà acquise | Preuve attendue avant clôture |
| --- | --- | --- |
| Caisse Android espèces | Deux recettes Room/émulateur, réponse perdue simulée, reçu hors périmètre refusé | Écriture réelle dans PostgreSQL derrière la passerelle de test, coupure HTTP après validation, nouvel envoi du même identifiant, un mouvement de stock et un reçu ; deuxième vente volontaire indépendante. Ni crédit ni paiement mixte ne sont rejoués automatiquement. |
| Distribution B2B | Contrat métier isolé : tournée ordonnée, réception intégrale, preuve nominative, pièce interne immuable | Appliquer le candidat sur le schéma complet jetable ; passer par le catalogue fixe avec sessions synthétiques, vérifier refus hors rôle/hors organisation. L’UI Android et la preuve terrain ne se déduisent pas de l’API. |
| Rapprochement | Compte PostgreSQL marchand limité à capture/rapprochement, sans droits directs sur le registre ni remboursement, confirmation unique | Preuve depuis le point d’entrée HTTP du worker, preuves concordantes et recoupement métier ; raccordement opérateur central et configuration hébergée autorisée restent séparés. |
| Facturation fiscale | La pièce interne déclare explicitement `fiscal=false` | Hors périmètre d’émission tant qu’un référentiel métier/fiscal applicable et une recette d’acceptation ne sont pas validés. Base documentaire : [CGI 2026 publié par la DGI du Cameroun](https://impots.cm/fr/document/code-general-des-impots-mis-jour-au-1er-janvier-2026). Ne pas supposer un régime, une TVA, une autorisation ou un statut. |

Candidat uniquement : aucune écriture de production, aucun paiement réel, aucune publication ni modification de l’UI/UX. Le dernier essai physique se prépare après qualification.

## Passe connectée isolée
- Caisse : réponse HTTPS coupée après validation du serveur, renouvellement de session et rejeu testés localement contre le véritable moteur PostgreSQL (PGlite 17.5). Le même identifiant n’ajoute ni reçu ni décrément ; un second identifiant entraîne une seconde vente. Les preuves Android et Chromium/serveur restent distinctes.
- B2B : nouveau contrat 130 testé sur PostgreSQL 17 et PostgREST 16.7 jetables avec les dépendances réelles : expédition, réception, tournée affectée, preuve nominative et document interne. Le rôle livreur est vérifié comme fonction du site et de l’activité, non comme gestionnaire ; le transport est fermé par défaut. Aucun effet sur le bundle hébergé v7.
- My NAXA : l’entrée HTTP du worker marchand est qualifiée indépendamment du provisionnement central. La passerelle v7 renvoie toujours ROUTE_CLOSED pour les routes familiales de provisionnement ; le test marchand ne rend pas cette liaison verte.

### Verrou fiscal de la pièce interne

La DGI publie le [CGI 2026](https://impots.cm/fr/document/code-general-des-impots-mis-jour-au-1er-janvier-2026) et un accès OTP / E_billing dans ses services. Cette publication ne valide pas un mode d’intégration BOOTIK. Le contrat d’acceptation doit confirmer le périmètre et le calendrier applicables, le régime et l’identité de l’émetteur, les champs et la numérotation, les avoirs, le canal autorisé et le résultat attendu en environnement d’essai. Aucun service fiscal externe n’est appelé. La table interne durcit son invariant : son instantané exige un booléen JSON `fiscal:false`, pas une chaîne ni une valeur par défaut implicite.
