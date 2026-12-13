# BOOTIK — réserves résiduelles, périmètre et critères
Référence : commit 816f1c14244a8bc4dc27d502ea0a6e1e94e55515, CI 49102040045 (6/6). Ce résultat porte sur une base de qualification jetable. La passerelle de production v7 ne comprend pas les fonctions candidates B2B.

| Réserve | Preuve déjà acquise | Preuve attendue avant clôture |
| --- | --- | --- |
| Caisse Android espèces | Deux recettes Room/émulateur, réponse perdue simulée, reçu hors périmètre refusé | Écriture réelle dans PostgreSQL derrière la passerelle de test, coupure HTTP après validation, nouvel envoi du même identifiant, un mouvement de stock et un reçu ; deuxième vente volontaire indépendante. Ni crédit ni paiement mixte ne sont rejoués automatiquement. |
| Distribution B2B | Contrat métier isolé : tournée ordonnée, réception intégrale, preuve nominative, pièce interne immuable | Appliquer le candidat sur le schéma complet jetable ; passer par le catalogue fixe avec sessions synthétiques, vérifier refus hors rôle/hors organisation. L’UI Android et la preuve terrain ne se déduisent pas de l’API. |
| Rapprochement | Compte PostgreSQL marchand limité à capture/rapprochement, sans droits directs sur le registre ni remboursement, confirmation unique | Preuve depuis le point d’entrée HTTP du worker, preuves concordantes et recoupement métier ; raccordement opérateur central et configuration hébergée autorisée restent séparés. |
| Facturation fiscale | La pièce interne déclare explicitement `fiscal=false` | Hors périmètre d’émission tant qu’un référentiel métier/fiscal applicable et une recette d’acceptation ne sont pas validés. Base documentaire : [CGI 2026 publié par la DGI du Cameroun](https://impots.cm/fr/document/code-general-des-impots-mis-jour-au-1er-janvier-2026). Ne pas supposer un régime, une TVA, une autorisation ou un statut. |

Candidat uniquement : aucune écriture de production, aucun paiement réel, aucune publication ni modification de l’UI/UX. Le dernier essai physique se prépare après qualification.
