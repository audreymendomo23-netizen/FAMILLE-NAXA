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


## Standard complémentaire : identifiants mémorisables et mots de passe (06/12/2026)
Demande fondateur : référence de l'application suivie du nom de la personne, exemple NS-MENDOMO. Préfixes proposés : NS NAXA SERVICES, NX NAXA+, NSEC NAXA SECURITY, NH NAXA HOTEL, GR GrillaD, LY LOYABLE, BK BOOTIK, ZP ZIPPLE, CT COTIZ, KS KIOSKO, WM WIDEMEET, JB JOBLY, CP CAMPUS237. Nom de famille vérifié, en majuscules, sans accents, segments séparés par tiret ; translittération validée si nécessaire ; suffixe -2, -3 uniquement en cas d'homonymie. Attribution transactionnelle et unique par solution requise. Recherche insensible à la casse. Identifiant public distinct du UUID interne, qui reste immuable. Ne pas remplacer les identifiants natifs historiques ni les alias Auth : introduire un registre de correspondance et une migration compatible permettant les anciens identifiants jusqu'à qualification. GrillaD existant : conserver gr-1fd12fe4aafd486baf6e tant que le nom vérifié et le registre de correspondance ne sont pas qualifiés. Ajouter le nom de la personne à la création si absent ; ne pas utiliser le nom d'organisation comme nom de personne par défaut.
Mot de passe provisoire : 16 caractères aléatoires cryptographiquement sûrs, 4 groupes de 4 séparés par tirets (19 caractères affichés), au moins une majuscule, une minuscule et un chiffre, caractères ambigus exclus. Les tirets font partie du secret. Aucun nom, date de naissance, téléphone ou identifiant utilisé comme secret. Remise privée unique, preuve native avant remise, rotation obligatoire. Mot de passe personnel : 12 à 64 caractères, maximum 72 octets UTF-8 pour compatibilité bcrypt, différent du provisoire ; phrase secrète autorisée ; qualification de chaque moteur avant enforcement. Les règles historiques restent actives avant migration. Module candidat identity-standard.mjs d31ca995/e7bc7e5c ; tests 4c527e94 ; CI d0bbb586. Aucun changement d'identité ou de mot de passe réel, aucun branchement de production à ce stade.


### 06/12/2026 — Rectification du standard mot de passe par le fondateur
Minimum personnel 8 caractères, au moins une minuscule, une majuscule et un chiffre ; maximum 64 caractères et 72 octets UTF-8, distinct du provisoire. Aucun caractère spécial obligatoire. Provisoire généré aléatoirement et inchangé (16 caractères + 3 tirets) ; ne pas confondre les politiques. Module commun 0add233d/0f276972, candidat Edge GrillaD 0e8126c5, UI Web et validation 4d7d203a/f36f0ea2, dictionnaires synchronisés 82daa4f7/6feccf13, tests 025f3e81/1c292875/8de481d3. La validation Android native et les autres adaptateurs restent à adapter ; les clés de traduction Android seules ne constituent pas une qualification fonctionnelle. Pas de mutation d'identité ou de mot de passe existant. Publication coordonnée serveur/Web après CI, sans annoncer de déploiement anticipé. La présente règle remplace l'ancien minimum de 12 dans le contrat.
