# NAXA CONTROL — Cahier des charges : réabonnement et commissions BA
Version 2.0 — 03/12/2026. Annexe normative B4/B6 du cahier d'architecture 360°. Périmètre : NAXA CONTROL seulement.

## 1. Politique générale approuvée par le porteur
Cette décision remplace la règle uniforme non plafonnée et toutes les anciennes variantes de remise BA. Applicable à chaque réabonnement éligible d'un client existant, y compris changement de pack et réactivation. Le tarif normal est celui du produit, pour la formule et la période achetées. Le prix et la catégorie ACCESS/PREMIUM sont des données canoniques du catalogue, jamais des paramètres choisis par l'agent. Aucun classement automatique selon le montant ; les noms de packs propres aux solutions doivent être mappés explicitement. Catégorie non mappée : devis BA bloqué. 
| Catégorie | Réduction maximale | Plafond remise (FCFA) | Commission maximale sur encaissé | Plafond commission (FCFA) |
|---|---:|---:|---:|---:|
| ACCESS | 15 % | 500 | 10 % | 300 |
| PREMIUM | 15 % | 1 000 | 10 % | 600 |

Pour P = prix normal du réabonnement, D = min(0,15 × P, plafond remise), E = P − D, C = min(0,10 × E réellement encaissé, plafond commission), N = E − C avant charges. Taux effectifs : D/P et C/E. Pas de cumul de remises présumé, pas de commission première souscription, pas de commission sur paiements non confirmés. Le client paie NAXA. Le BA n'encaisse pas pour son compte. Une commission ne devient acquise qu'après rapprochement exact et renouvellement canonique confirmé. Historique non rétroactif. Traitement des fractions de FCFA à arrêter avant production ; aucune méthode implicite. Les méthodes floor/half_up candidates ne remplacent pas une décision d'arrondi ; plafonds jamais dépassés.

| Exemple de prix | Catégorie | Remise | Encaissement | Commission | Part NAXA avant charges |
|---:|---|---:|---:|---:|---:|
| 2 000 | ACCESS | 300 | 1 700 | 170 | 1 530 |
| 4 000 | ACCESS | 500 | 3 500 | 300 | 3 200 |
| 5 000 | PREMIUM | 750 | 4 250 | 425 | 3 825 |
| 10 000 | PREMIUM | 1 000 | 9 000 | 600 | 8 400 |
| 100 000 | PREMIUM | 1 000 | 99 000 | 600 | 98 400 |
Exemples arithmétiques non constitutifs d'un tarif par produit. CAMPUS237 : uniquement abonnement versé à NAXA, jamais frais scolaires.

## 2. Exception NAXA pharmacie — PROPOSITION À VALIDER, NON ACTIVE
Base communiquée par le porteur : 50 000 FCFA. Régime proposé distinct de ACCESS/PREMIUM, réservé à la catégorie canonique pharmacie de NAXA historique : remise de 5 % plafonnée à 2 500 FCFA ; commission de 5 % de l'encaissé plafonnée à 2 500 FCFA. À 50 000 FCFA : remise 2 500, client paie 47 500, commission 2 375, NAXA 45 125 avant charges (90,25 % du prix initial). Coût commercial 4 875, soit 9,75 %. Ce régime ne s'applique pas à NAXA+ ou à d'autres packs du même prix par analogie. La périodicité est celle du produit ; plafonds par réabonnement éligible, non par mois présumé. Aucun code de tarification pharmacie activé ; si le produit remonte une catégorie pharmacie non approuvée, bloquer le devis BA. Activation seulement après arbitrage explicite du porteur et audit du catalogue et du contrat de paiement NAXA historique.

## 3. Exigences de livraison
Version serveur ba-renewal-caps-20261203-v2 pour ACCESS/PREMIUM ; montant de base, produit, pack, période, catégorie, remise, commission, référence/version du devis, BA, éligibilité au paiement et arrondi résolus et figés côté serveur. Référence de paiement unique, lien à l'intention et à la confirmation canonique, commission unique transactionnelle. Refus si catégorie manquante, discordante, règle obsolète, prix incohérent ou BA non éligible ; les anciennes commissions confirmées ne sont pas recalculées. Remboursement/annulation et écriture compensatrice à définir avant production. Aucun nouveau paiement API. Les tarifs directs restent inchangés. 
Recettes : seuils de plafonnement indépendants, base élevée et faible, changement de catégorie de pack, tiers inconnu, devis obsolète, montant incohérent, non-cumul, rejeu et remboursement. Le calcul candidat et le rapprochement pur sont alignés ; mapping complet des packs, devis persistants, ledger, adaptateurs et tests E2E réels restent ouverts. Aucun déploiement ou changement tarifaire réel.
