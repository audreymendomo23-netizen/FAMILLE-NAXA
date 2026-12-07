# COTIZ — Registre global CTO des 48 lots — 3 décembre 2026

Vert (V) = porte ou preuve terminale dans le périmètre indiqué ; jaune (J) = partiel, non prouvé, non raccordé ou verrou externe ; rouge (R) = manque essentiel ou échec constaté. Un lot entier est vert seulement sur P1–P6, selon le CDC. Les lignes ci-dessous sont un registre de pilotage, pas une nouvelle définition des exigences. Sources : prompt maître §6, CDC V2.1, matrices B1/B2, continuité §69–71. 48 lots fixes.

| Bulk | Lot | État strict | Réserve principale |
|---|---|---|---|
| B1 | 01 Auth | J | Récupération complète et consentements officiels, hébergé |
| B1 | 02 Sécurité locale | J | Biométrie matérielle réelle |
| B1 | 03 Profil | J | Avatar privé, parité |
| B1 | 04 KYC | J | Cycle complet et autorisation collecte |
| B1 | 05 QR ID | J | Parcours natif et consentement sélectif complet |
| B1 | 06 Multi-tontines | J | Contextes indépendants UI |
| B1 | 07 Invitations/mandats | J | Variantes natives et révocation |
| B1 | 08 Approbation | J | Partenaires et cycle complet |
| B1 | 09 RBAC | J | Permissions personnalisées et interactions |
| B1 | 42 Langue/UI | J | Accessibilité et parité |
| B1 | 45 Support | J | FAQ/conversation affectée deux UI |
| B1 | 46 Sécurité/restore | J | Cible et politique de conservation |
| B1 | 47 Offline | J | Interactions/revocations, parité |
| B1 | 48 Socle | J | Parcours hébergés, version officielle |
| B2 | 10 Obligations | J | Variantes et groupé hors ligne |
| B2 | 11 Déclarations | J | Scanner intégré et parcours natif |
| B2 | 12 Rapprochement | J | Variantes de relevés et SMS |
| B2 | 13 Reçus | J | Exports natifs et permissions |
| B2 | 14 Cycles | J | Variantes et sources calendrier |
| B2 | 15 Tours | J | Indisponibilité et votes |
| B2 | 16 DRAW | J | Qualification officielle P1–P6 et autorisation |
| B2 | 20 Ledger | J | Combinaisons des écritures |
| B2 | 21 Trésorerie/clôture | J | Variantes et rapports |
| B2 | 22 Objectifs | J | Bénéficiaires/retraits |
| B2 | 23 Prêts documentaires | J | Comité/conditions et recouvrement |
| B2 | 24 Solidarité | J | Confidentialité, quorum et recours |
| B3 | 17 Discipline | J | Intégration réelle et variantes |
| B3 | 18 Trust | J | Rejeu après régression et conditions officielles |
| B3 | 19 Certificats | J | Rejeu après régression, export/activation |
| B3 | 25 Agenda/réunions | J | Intégration UI→API→DB |
| B3 | 26 Votes/quorum | J | Secret officiel et collecteur indépendant |
| B3 | 27 PV | J | Parcours intégré et documents officiels |
| B3 | 28 Litiges/médiation | J | Pièces privées et intégration réelle |
| B4 | 29 Annuaire | J | Projection/3 filtres SQL acquis localement ; géographie, places, UI |
| B4 | 30 Admission/Match | J | B1 candidature réutilisable ; critères et Match non raccordés |
| B4 | 31 Fédération | R | Moteur cloisonné COTIZ non construit |
| B4 | 32 Chat | J | Texte groupe SQL acquis ; individuel consenti, mentions, modération, UI |
| B4 | 33 Médias | R | Coffre média, quotas, scan et voix COTIZ absents |
| B4 | 34 Statuts | J | Texte institutionnel SQL, retrait ; médias, modération et interfaces |
| B4 | 35 Popularité | J | Déduplication unique SQL ; fenêtres, classement, animation accessible |
| B4 | 36 Boost | R | Campagnes sponsorisées, facturation et modération non construites |
| B5 | 37 Meeting | J | Planification/convocation SQL ; transport audio/vidéo, admission, qualité absents |
| B5 | 38 Enregistrement/transcription | R | Fournisseur, consentement, pipeline et conservation non construits |
| B5 | 39 Notifications | J | Inbox réunion privé et lecture SQL ; autres événements, préférences et rappels |
| B5 | 40 WhatsApp/briefings | R | Donneur lu, aucun raccordement COTIZ |
| B5 | 41 IA/voix | R | Assistant autorisé, analyses et Fulfulde non construits |
| B6 | 43 Abonnement | J | Simulation SQL par effectif et grille 15% ; droits, facture, SMS, renouvellement |
| B6 | 44 Parrainage | J | Attribution SQL consentie et anti-auto ; QR/lien/UI, fraude, récompense publiée |
 
**Total strict : 0 V, 42 J, 6 R = 48 lots.** Les 15 lots B4–B6 passent de non qualifiés à une première distinction 9 J / 6 R ; pas de lot complet gagné. Firebase/FCM et requalification transversale B6 sont rouges hors dénominateur (aucune intégration COTIZ démontrée). 37/61 critères historiques B2 verts, 24 jaunes, 0/12 lots complets, ne pas mélanger avec la jauge 48.

## Portes et preuves vertes partielles

- B1 : schéma hébergé 21/21 RLS, migrations enregistrées §70 ; CI historique 8/8 (4b8ae45), nouvelle campagne en cours.
- B2 : schéma hébergé 29/29 RLS, 7 RPC, trois buckets B1+B2 ; 77/77 Web, DRAW 3/3 et Android connecté SUCCESS sur 75b5fe0. Séparation commerciale testée dans un nouveau banc mais résultat du second SHA non terminal.
- B3 : applicative 2/2 (47112505077), technique 4/4 (47113147654), métier 5/5 historique (47113147535). Régression métier Trust 47115645580, 4/5, correctif et rejeu 47118856917. Ne pas afficher 11/11 comme état actuel du code après régression.
- B4–B6 : 47118857213 SUCCESS, SHA 162d205. Marqueurs COTIZ_B4_DIRECTORY_STATUS_CHAT_PASS, COTIZ_B5_MEETING_INBOX_SCOPE_PASS, COTIZ_B6_QUOTE_REFERRAL_NO_REWARD_PASS, COTIZ_B1_B4_B5_B6_SESSION_ACL_PASS. RPC SQL sur laboratoire, pas E2E interface. Second SHA 2766280 avec minimisation des reçus, expiration, conflit et séparation B2/B6 : campagne 47119126566 non terminale.
- Cloudflare : dernière preuve rapportée §69.1, raccordement non confirmé (J). Gateway v1 ACTIVE sous garde lancement (V pour déploiement déclaré et relu, J pour runtime). Aucun nouveau déploiement volontaire, aucun DDL hébergé B3–B6.

DRAW officiel demeure une condition de fermeture : décision de réunion numérisée, gel des parts, rôles habilités, publication unique, recours, qualification P1–P6 et configuration autorisée. Aucun prestataire externe obligatoire selon l'arbitrage du 30 novembre. 


## Addendum terminal — 3 décembre 2026, 15h15

Les réserves de preuve CI signalées ci-dessus sont actualisées : B1 47118856966 et 47119126570, chacune 8/8 SUCCESS ; B3 47118856917 5/5 SUCCESS (Trust T01–T06, journal 144297160126) ; B4–B6 47118857213 et 47119126566, chacune 1/1 SUCCESS. Le dernier journal 144298086912 confirme les cinq marqueurs, y compris COTIZ_B2_B6_FINANCE_SEPARATION_PASS ; les candidats sur 2766280 ont donc une preuve SQL locale terminale. Le rouge de recette Trust sur 700f3cc est levé par 162d205. Aucune promotion de lot entier : **0 V / 42 J / 6 R**, mêmes six lots rouges, interfaces et activation non qualifiées. Voir continuité §71.1.


## Addendum — 6 décembre 2026, clôture ciblée
Périmètre inchangé : 48 lots, 0 V / 42 J / 6 R ; pas de nouveau lot. [B1 47696944689](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47696944689) 8/8 SUCCESS et [B4–B6 47696944636](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47696944636) 1/1 SUCCESS sur 3bf9798 ; contrôle du consentement booléen, cinq marqueurs SQL et séparation financière préservés. [DRAW 46419810163](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46419810163) 3/3 SUCCESS historique (Web, Android, SQL), distinct de l'autorisation et qualification officielles sur la cible. Ne pas reconstruire le moteur existant, ni activer les routes candidates par contournement. B2 37/61 critères historiques. Aucun déploiement, aucune migration, aucune nouvelle activation commerciale. Voir continuité §72.3.

## Addendum — 7 décembre 2026 : passe hiérarchisée B1–B6
B1 47777883699 terminal 8/8 SUCCESS. Les commits 1687aae2 (langue Web et AUTH03/AUTH06) puis beb5d4c (assertions DRAW B2, gouvernance B3, limites d'accès B4–B6) déclenchent quatre campagnes sur le dernier SHA : 47785536186, 47785536201, 47785536334, 47785536199, toutes non terminales au relevé. Aucun lot entier promu. B2 DRAW reste J : variante de gouvernance, preuve sur candidat courant et cible autorisée ; aucune dépendance externe obligatoire selon COT-026. Maintien des 48 lots, 0 V/42 J/6 R, portes B1 puis B2 avant activation B3–B6 ; pas de migration ni déploiement. Voir la continuité pour les détails et limites.
