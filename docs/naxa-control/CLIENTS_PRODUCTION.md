# MY NAXA — Ordre de livraison clients production

Décision utilisateur du 03/12/2026, figée : 1 LOYABLE, 2 BOOTIK, 3 ZIPPLE, 4 GRILLAD. Pas de STAFF en priorité, pas de compte fictif présenté comme production. Le vert exige un client réel autorisé capable de se connecter à sa solution, après qualification isolée puis test hébergé. Aucun paiement artificiel ni contournement de droits.

## LOYABLE — priorité 1
- L1 : bailleur, espace natif, identifiant LY-, password_change_required, remise confidentielle, preuve de première connexion. Backend SQL et Edge v1 installés et qualifiés en laboratoire ; interface hébergée non activée, preuve de connexion réelle non acquise.
- L2 : locataire, espace personnel et rattachement au site. Contrat natif ly_auth_tenant_bootstrap exige propriétaire éligible, abonnement actif, site actif, invitation pending. Ne pas usurper l'identité du bailleur ; consentement et autorité de rattachement à qualifier.
- L3 : réinitialisation, suspension/réactivation et consultation abonnement via contrats natifs ; aucune modification du paiement ou de la politique d'abonnement par la console sans preuve.
- L4 : E2E production autorisé, traces de login et absence de fuite inter-organisation.

Architecture : ly_auth_bootstrap_owner exige support natif actif et onboarding terminé ; aucun support actif ni correspondance admin centrale sur production. Ne pas créer un support fictif. Nouveau contrat dédié My NAXA reproduit uniquement les deux insertions natives du bailleur et conserve l'onboarding obligatoire ; audit dans le registre My NAXA avec acteur réel (ly_auth_audit exige un acteur natif FK). Cette délégation est installée après qualification SQL/ACL et Auth isolée ; exercice authentifié hébergé restant. Le service génère l'identifiant et un secret provisoire uniquement remis après binding. Réservation unique ; échec intermédiaire bloque et nécessite rapprochement ; pas de retry aveugle. Aucune inscription ni abonnement en production lors de la construction.

## BOOTIK → ZIPPLE → GRILLAD
Attendre fermeture LOYABLE avant livraison suivante. Conserver candidat GrillaD et tests sans activer son interface ; le flag VITE_CONTROL_CLIENT_PROVISION sélectionne LOYABLE exclusivement en mode admin-initial. Ne pas changer le statut central des solutions pour simuler le vert. Les critères restent identiques : identité native, scope, abonnement, activation/recovery, suspension/réactivation, connexion réelle. Ne pas modifier les applications sans nécessité de raccordement et qualification spécifique.

## Verrou transversal
Admin central AAL2 requis, accès réel encore rouge. Pas de bypass. Déploiement backend/Cloudflare seulement après preuves. Les données métier et les identifiants ne doivent pas être communiqués dans le chat.

### Avancement L1 — section 61
Dry-run SQL initial sur structures hébergées et contrôles ACL/RLS réussis, rollback confirmé. Ajout d'un registre de rapprochement strict (statut sur référence, pas de secret, aucun retry automatique) et d'une recette réelle Auth Admin/PostgREST avec fixture de forme native. Cette recette n'est pas un test du gateway ou portail LOYABLE complet. Déploiement bloqué jusqu'à preuve CI du nouveau SHA, contrôle serveur et qualification du parcours natif. L2/L3/L4 non ouverts à la production.

### Avancement L1 — section 63
Candidat de livraison admin-initial + VITE_CONTROL_CLIENT_PROVISION=true uniquement, sans ouverture STAFF, finance ou CRM. Rapprochement par référence saisissable après nouvelle connexion, sans récupération de secret ni réémission automatique. Extension de la campagne existante au navigateur Chromium : consentement, garde MFA, remise/effacement du secret, réponse perdue et rapprochement après reconnexion. Publication Cloudflare non effectuée (TinyFish solde négatif ; aucun achat). CI du nouveau commit à vérifier. L2/L3/L4 restent ouverts.

### Référence courante du périmètre — section 81

Le mandat de création de comptes clients couvre LOYABLE, BOOTIK, ZIPPLE, GrillaD et NAXA Services. Le [relevé de qualification courant](CONTINUITE.md#81-03122026--reprise-cto-de-la-création-de-comptes-pour-cinq-applications) remplace les anciens états de publication de cette page. En production, le premier parcours disponible est celui du bailleur LOYABLE, avec session mot de passe et habilitation dédiée. L’enchaînement création et première connexion réelle reste à valider. Les quatre autres raccordements ont chacun un contrat natif à respecter. La création d’un membre d’une organisation existante ne vaut pas création du premier client d’une application.

### État courant du 04/12/2026

Le bailleur LOYABLE a été créé, a changé son mot de passe et a ouvert son tableau de bord. Le rapprochement de la demande est vérifié depuis la console dédiée hébergée. Le [point de reprise](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/blob/c669bd6314476cb627b92472d23e94868743413c/docs/naxa-control/CONTINUITE.md#124-04122026--livraison-par-point-reprise-cto) fixe les preuves et écarts par application pour BOOTIK, ZIPPLE et GrillaD. La livraison de chacun exige une création et une connexion réelle au tableau de bord du premier client autorisé.
