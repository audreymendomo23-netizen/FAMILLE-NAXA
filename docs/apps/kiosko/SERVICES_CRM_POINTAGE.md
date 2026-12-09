# Services déclaratifs, CRM et pointage KIOSKO

## Règle métier
- Catalogue par établissement configurable : fournisseur, libellé, récurrent/ponctuel, anticipation 0–30 jours et taux estimatif de commission. Aucun barème fournisseur présumé.
- Client CRM relié à un ou plusieurs comptes de services. ENEO facture et recharge prépayée distinctes. CANAL+ échéance réelle selon période souscrite. CAMWATER, télécom, Internet et autres via même catalogue, sans prétendre à intégration opérateur.
- Déclaration : compte, montant, référence éventuelle, canal, date, prochaine échéance réelle, version. Référence absente = brouillon sans mouvement. Déclaration cohérente selon seuil ou revue distincte = enregistrement interne, jamais paiement fournisseur confirmé. Commission réelle déclarée par responsable distincte de l'estimation. 
- Relance : compte récurrent avec consentement, anticipation configurable, rappel personnel et échéance en retard, marquage contacté, retrait et rétablissement auditables. Une nouvelle échéance fait disparaître le rappel de l'ancienne période. Pas d'envoi client automatique ni push lorsque l'application est fermée.
- Pointage : lien compte actif/profil RH configuré par propriétaire ; arrivée/départ individuel, historique administratif, horodatage serveur, idempotence et contrôle de version ; aucune collecte GPS ni paie automatique. 

## Recettes et limites

## 09/12/2026 — Services déclaratifs, CRM échéances et pointage, bilan
Commits 0b722ad3, 4f2b346c, 5075c2db, b3e939f1, 0b891832, c058be42, 2881e755. Catalogue paramétrable, comptes CRM par service et client, échéance réelle connue (pas de cycle mensuel imposé), rappels personnels dédupliqués par échéance, état contacté, retrait audité du consentement, commission estimée et réelle séparées. CANAL+ et ENEO facture qualifiés, recharge prépayée sans rappel ; autres services configurables, pas de test externe par fournisseur. Déclaration seule ne déclenche ni règlement ni activation fournisseur ni mouvement cash/float. Seuils et politique déclarative repris ; brouillon sans référence sans mouvement, rattachement ultérieur de preuve et résolution des conflits non terminés. Notifications internes Web et Android quand écran ouvert, 60 s et au chargement ; pas de push en arrière-plan, pas d'envoi client, pas de coordonnées de relance intégrées. Pointage administratif + Mon pointage sur profil lié, contrôle app/org/site/session, arrivée/départ, horodatage serveur et version, refus d'autrui/rejeu/retrait droit ; aucune surveillance GPS, pas de paie automatique ; réassociation RH et qualification appareil restent ouvertes. 34 types de journal durable Web, 17 sections natives. 48327654740 SQL SUCCESS (PASS CANAL+/ENEO/reminders/consent/attendance), 48328384226 SUCCESS (PASS self attendance linked account, own profile only, sequence, replay, role revocation). 48327916470 8/8 SUCCESS après correction de cardinalité du test natif, 48327916661 Web et 48327916592 Chromium SUCCESS. Dernières campagnes :
- 48328384226 : 1/1 SUCCESS
- 48328384154 : 1/1 SUCCESS
- 48328384181 : 1/1 SUCCESS
- 48328384329 : 18/19 SUCCESS; Functional closure register (not a runtime test) completed failure
- 48328581475 : 7/8 SUCCESS; B08 Android native build and unit tests in_progress 
- 48328581149 : 0/1 SUCCESS; KIOSKO Room and Keystore API 35 in_progress 
- 48327916470 : 8/8 SUCCESS
- 48327654740 : 1/1 SUCCESS
Registre historique {"S":8,"P":37,"L":15,"N":3} ; 40 actifs ouverts. Extension suivie séparément, pas de changement de dénominateur. Aucune clôture globale, aucun SMS, migration hébergée, APK publié ou paiement réel.
