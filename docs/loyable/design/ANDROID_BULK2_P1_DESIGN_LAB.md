# LOYABLE Android — BULK 2 P1, laboratoire isolé (09/12/2026)

## Mandat exceptionnel
Le porteur autorise B2 P1 sans encombrer B1 P1. Base cc305a64b5e59e8c68091503e7d7cfb15b8940fe, branche review/loyable-android-design-system-b2p1-20261209. B1 P1 conserve priorité et sa branche, aucune fusion, aucun déploiement, aucune recette lourde déclenchée volontairement. B1 P2/P3 et B2 P2/P3 restent gelés. Réintégration après clôture B1 P1, comparaison et qualification du candidat exact.

## Audit de reprise
LivingDesignSystem.kt : quatre primitives existantes (LivingSectionTitle, LivingOfferCard, LivingChoice, LivingRecord). MainActivity les utilise notamment pour en-têtes et introductions locataires ; les modules historiques restent empilés. LoyableTheme.kt fournit Material You/fallback, formes, Plus Jakarta Sans, Inter et arabe. Ne pas créer un thème concurrent. Charte : identité bleu/orange et logo officiel, surfaces continues, photo réelle, aucune mosaïque décorative. Audit initial indirect, remplacé par le contre-audit direct des deux vidéos retransmises (voir registre Android, entrée B2 P1 du 09/12).

## Livrable
Commit 0c556ad70b67da7b79a4aa28a3df7676ab2b2114 : signatures des quatre primitives préservées, tokens 4/8/12/16/24 dp et cibles 48 dp ; en-têtes éditoriaux avec séparation et sémantique heading, offres et sélections harmonisées, LivingMetricGroup adaptatif (1/2/3 colonnes selon espace et police ; valeurs absentes explicites), LivingStatePanel (chargement/vide/erreur/offline), LivingListingSummary (photo fournie par appelant, prix facultatif, action autorisée). Les nouveaux composants ne sont pas raccordés aux écrans. Pas de données inventées, pas d'API, de navigation, de dépendance, de tarif, de traduction métier ou de persistance ajoutés. Source statiquement relue mais compilation/rendu non attestés. Les quatre primitives existantes affecteraient leurs appelants sur cette branche seulement.

## Matrice de réception à exécuter après levée du gel
| Surface | Réutilisation | Preuve attendue |
|---|---|---|
| Accueil propriétaire/locataire | en-têtes, métriques réelles, états | capture données/vides/erreur ; distinction zéro/inconnu ; aucune fuite entre rôles |
| Login | thème et typographie existants | 320/360/390dp, paysage, clavier, police agrandie |
| Abonnement | offre et choix | sélection unique, tarifs et parcours existants inchangés |
| Notifications/FAQ | en-tête, états, registre | accès direct, retour, contenu lisible, recherche/état |
| Patrimoine/annonces | listing photo et action | photo autorisée ou fallback, aucun faux bien, destination réelle |
| Tous | Material You, thème de secours, FR/EN/FF-CM/AR, RTL | clair/sombre, 48dp, TalkBack, contraste, aucune troncature, navigation existante intacte |

Tester largeurs 320, 360, 390, 600, 840dp ; fontScale 1, 1.3, 2 ; états et interactions ; vérifier les 10 parcours natifs historiques et 25 PNG B1 plus vidéo et métadonnées sur le futur candidat fusionné, sans transfert de preuves d'un autre SHA. Les animations partagées, les métriques de jank et la refonte des écrans sont des travaux de passes ultérieures, pas une livraison P1. Aucune prétention de score ou réception. Les prototypes sont du code Compose isolé, non des écrans rendus.

## Contre-audit direct du 09/12 — correctifs
Booking : inspection des frames toutes les 0,8 s ; Cura toutes les 3 s. Voir chronologie détaillée dans LOYABLE_ANDROID_LIVING_CONTINUITE.md, commit 30037c90. Corrigé : progressions métriques fondées sur valeur présente et ratio qualifié, mouvement 300 ms sur changement réel seulement, réduction de mouvement, sémantique de progression à valeur confirmée, actions désactivables, heading porté par le texte. Tests unitaires ajoutés (2982f0fc, c5e8a6d). Aucun chiffre financier transitoire ni confirmation fictive. Aucun raccordement des nouveaux composants, ni capture réelle, ni exécution de tests. La qualification reste à faire et B1 P1 reste prioritaire.
