# Réinitialisation des accès clients — contrat transversal NAXA

## Invariants
Le compte, l'identifiant interne, l'organisation, les sites, les droits et les données métier restent inchangés. Seul un administrateur authentifié et éligible peut agir après vérification de l'identité et de la demande du client. Aucun mot de passe historique récupérable. Pas de secret dans Git, les journaux, la base de suivi, le stockage local du navigateur ni un canal public. Les opérations ambiguës nécessitent rapprochement, pas de répétition automatique. Une réémission exige une preuve native de validité, révocation de toutes les sessions de preuve et contrôle de la rotation obligatoire. Un abonnement n'est jamais accordé ou renouvelé par une réinitialisation.

## Contrat commun
- Catalogue UI de toutes les solutions ; seules les capacités annoncées par le serveur sont sélectionnables. 
- Entrée: action reset_access, application, identifiant, UUID d'opération, motif, identité vérifiée et consentement confirmé.
- Réserve atomique et audit (acteur, session, cible, application, motif, état). Les écritures privilégiées requièrent une validation serveur d'administrateur, pas une simple valeur UI.
- Adaptateur natif: recherche exacte et rattachement du compte ; interdiction d'écraser une identité partagée ; procédure de réémission adaptée à son moteur Auth ; preuve ; révocation ; remise privée unique ; obligation de changement du provisoire avant accès métier.
- États: reserved, issued, review. Une réponse incertaine n'autorise ni nouvelle création ni répétition.
- Les mots de passe des comptes déjà actifs exigent une recette de révocation et un flux de récupération adapté ; ne pas appliquer par extrapolation l'adaptateur d'un compte jamais activé.

## Couverture
| Solution | Adaptateur | État |
|---|---|---|
| GrillaD | Identité centrale alias, réémission de compte jamais activé, verrou de génération | Candidat SQL/Edge/UI, CI requise |
| NAXA SERVICES | Identifiant NS et onboarding promoteur | Contrat commun, adaptateur à qualifier |
| LOYABLE | Parcours de récupération natif ly_auth_recovery_begin/finish | Contrat commun, raccordement et tests à réaliser |
| ZIPPLE | Récupération zp_admin_recovery et propriétaire staged | Contrat commun, raccordement et tests à réaliser |
| BOOTIK | Transport de provisionnement natif distinct | Contrat commun, vérifier fournisseur de mot de passe et cycle de vie |
| WIDEMEET | Récupération de clés et changements de mot de passe wm_* | Contrat commun, préserver récupération chiffrée et clés ; aucune réinitialisation aveugle |
| NAXA+, NAXA SECURITY, NAXA HOTEL, COTIZ, KIOSKO, JOBLY, CAMPUS237 | Inventaire du contrat d'identité réel de chaque produit | Contrat commun, adaptateurs à construire et qualifier |

## Ordre de livraison
Qualification SQL et fournisseur en CI, comparaison des empreintes du serveur et rollback, installation SQL puis passerelle GrillaD compatible génération, puis passerelle de création My NAXA, puis publication UI prouvée. Test réel par administrateur connecté sur le compte existant, sans exposer le secret ni créer de doublon. Extension application par application en bulk lorsque les invariants sont prouvés. Pas de mise en production globale par défaut.
