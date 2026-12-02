# LOYABLE — Document de continuité produit et technique

> Version : 1.5 — clôture directe et capitalisation des preuves  
> Date de mise à jour : 29 novembre 2026 — état de qualification N0–N3  
> Dépôt : `audreymendomo23-netizen/FAMILLE-NAXA`  
> Branche documentaire : `work/loyable-capitalisation-20261129`  
> Statut : N0–N2 sortis par arbitrage, non-régression active ; N3 socle local qualifié ; N4 ouvert  
> Référentiel : décisions utilisateur du 21 novembre 2026, cahier LOYABLE historique et audit de NAXA SERVICES.

## 0. POINT DE REPRISE OBLIGATOIRE — 29 novembre 2026

> **Dernier relevé vérifié — 30/11/2026 : 15/17 workflows verts, 2 rouges sur 4ea5f488 ; correction du banc GET/HEAD e015f4a8, rejeu à constater.** Les révisions 6c43e3ab et 20445079 (28/28 jobs) sont historiques. Les preuves ci-dessous restent historiques ; la capitalisation terminale en fin de document prévaut. CAP-24–30 : fonctions locales qualifiées closes, réserves séparées. Reprise CAP-35/36.

**Lire cette section avant toute reprise IA. Règle impérative validée le 29 novembre : traiter chaque point rouge directement jusqu'au VERT démontré (code, interface si applicable, persistance, droits, recettes fonctionnelles positives et négatives, CI). Le jaune est un état transitoire, jamais un objectif de passe ni un motif de demander une nouvelle relance. Pendant les CI, traiter les autres écarts ; à chaque résultat disponible, examiner les journaux, corriger et relancer sans régression. Ne pas inventer de verdict, déclarer explicitement les dépendances ou blocages externes.** Elle remplace les anciens statuts de progression (les sections historiques restent des preuves). Branche active `work/loyable-capitalisation-20261129`, référence de base intégralement verte `3f4b92c9fdf405f4e96c2d5ba00840df98d3ceb4` ; extension N3 Storage/Web qualifiée sur `4924868b2adeece21c27dae453031714b7b53caf`. Ne jamais reconstruire un point vert ; seulement rejouer la non-régression. Si un échec apparaît, lire son journal, localiser l'assertion et corriger uniquement l'écart démontré. Ne jamais convertir un test local en validation de production. Un point jaune n'est pas terminé. Un point rouge est à construire ou reste bloqué sur le périmètre indiqué.

| ID | Niveau / fonctionnalité | État | Preuve ou reprise exacte |
|---|---|---|---|
| V01 | N0 inventaire, archives, policy, SLA local | 🟢 | [46241241378](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241378) |
| V02 | N0 RLS et ACL PostgreSQL isolés | 🟢 | même run, backend-isolation.sql |
| V03 | N1 fondation Web/PWA, build Android, UI auth simulée | 🟢 | [46241241447](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241447) |
| V04 | N1 auth réelle locale, récupération, CGU, rôles, révocation, MFA | 🟢 local | f21e78ae [46241241317](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241317) |
| V05 | N1 PIN/biométrie politique et instrumentation Android | 🟢 local | f21e78ae [46241241340](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241340) ; matériel physique non testé |
| V06 | N1 opérateur natif, locataire universel et rattachement | 🟢 historique | ff806131 [46240011746](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46240011746) |
| V07 | N1 sticker, logos exacts, QR, export PNG/PDF | 🟢 | [46241241324](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241324) ; impression physique distincte |
| V08 | N2 tarifs, devis, droits, suspension et renouvellement SQL | 🟢 | [46241241363](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241363) |
| V09 | N2 SMS synthétique, validation montants, OTP/PIN, doublons | 🟢 local | même run + ff806131 Auth ; téléphone réel R02 |
| V10 | N2 parrainage, récompenses, anomalies et remboursements SQL | 🟢 local | même run ; compensation réelle R04 |
| V11 | N2 rappel H−72, invalidation et lecture serveur | 🟢 local | même run ; livraison réelle R03 |
| V12 | N3 registre transactionnel privé des reçus | 🟢 | [46241241320](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241320) |
| V13 | N3 idempotence, rejeu stable et collision | 🟢 | même run, action sync_reminder_read seulement |
| V14 | N3 scope org/membre/appareil, révocation, refus ACL | 🟢 | même run ; scope serveur de cette action |
| V15 (ex-Y01) | N1/N2 Chromium étendu, Orange, QR et refus locataire | 🟢 local | [46241241317](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241317), marqueurs LOYABLE_BILLING_ACTIONS_PASS et LOYABLE_QR_LIFECYCLE_AND_DECLINE_PASS ; ancien échec corrigé |
| V17 (ex-Y02) | N1/N2 Android facturation, opérateur et locataire connectés | 🟢 local | [46242892136](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46242892136), trois parcours sans skipped |
| Y03 | N2 revue centrale parrainage Web | 🟡 | passerelle corrigée b086062a, test unitaire projection ; parcours navigateur support à ajouter |
| V16 (ex-Y04) | N3 file Web IndexedDB, reprise hors connexion, reçu réel | 🟢 local | [46241241317](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46241241317), LOYABLE_N3_OFFLINE_READ_PASS observé : pas de faux Lu, retry, reçu |
| V18 (ex-Y05) | N3 file Android Room, reprise manuelle, reçu réel pour rappel | 🟢 local | [46242892148](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46242892148) et [46242892136](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46242892136) |
| R01 | N0/N1 compatibilité backend hébergé, domaine/App Links, appareils physiques | 🔴 non prouvé | prévoir environnement autorisé ; ne pas modifier le socle partagé à l'aveugle |
| R02 | N2 téléphone bénéficiaire SMS indépendant et enrôlement | 🔴 | réutiliser NS CapturePolicy/SmsReceiver/BeneficiaryApi ; consentement et aucun PIN/OTP |
| R03 | N2/N6 job planifié, FCM et distribution H−72 réelle | 🔴 | pas de push réel ; suivre séquencement du cahier |
| R04 | N2 compensation des récompenses et remboursement entitlement | 🔴 à arbitrer | ne pas inventer de débit automatique |
| R05 | N2 quantité issue du patrimoine et garde métier générale | 🔴 | intégrer à N4 puis routes métier, pas de quantité fictive |
| V19 (ex-Y06) | N3 brouillons locataires et pièces jointes privées locales | 🟢 local | [46242892082](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46242892082) LOYABLE_N3_PRIVATE_DRAFT_WEB_PASS ; instrumentation [46242892148](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46242892148) ; stockage distant distinct |
| V20 (partie ex-R07) | N3 stockage privé distant (Supabase local), contrat staging tenant, octets réels | 🟢 local | [46243668859](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46243668859) LOYABLE_N3_PRIVATE_STORAGE_PASS : immutabilité, collision, MIME, refus ACL et suppression ; ne pas reconstruire |
| V21 (partie ex-R07) | N3 reprise automatique Web d'une lecture de rappel | 🟢 local | même run, LOYABLE_N3_OFFLINE_READ_PASS ; recette sans clic depuis 4924868b |
| V25 (ex-Y07) | N3 reprise automatique Android et UI brouillon native | 🟢 local | [46248163459](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46248163459) SUCCESS, 4 parcours sans skip ; [46248163504](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46248163504) 13 tests SUCCESS |
| R07 | N3 généralisation des conflits aux événements métier futurs, rattachement au logement et stockage hébergé | 🔴 dépendances | N4/N5 pour objets et règles métier réels ; environnement distant autorisé pour activation Storage, aucune validation financière offline |
| V22 (partie Y08) | N4 patrimoine/logements, baux, échéances, encaissements et soldes — parcours Web | 🟢 local | SQL [46248163476](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46248163476) ; Chromium [46248007575](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46248007575) LOYABLE_N4_BROWSER_PASS |
| V23 (partie R08) | N4 arriérés cumulés, reprise historique justifiée, refus doublon et archive invariante | 🟢 SQL local | 46248163476 ; interface Web et Android à confirmer |
| V24 (partie R08) | N4 reçu confirmé, archive immuable, accès historique, téléchargement Web PNG/PDF et lien stable | 🟢 local | 46248007575 LOYABLE_N4_RECEIPT_WEB_PASS et SQL 46248163476 |
| V26 (partie Y08) | N4 parcours natif et exports PNG/PDF, décodage QR et import arriérés Web | 🟢 local | 46248163459 et 46248163525 SUCCESS ; partage externe non prouvé et parité pixel non validée |
| Y08 (reste) | N4 partage externe réel et arriérés natifs | 🟡 | fonctions présentes ; preuve physique externe à obtenir |
| V27 (ex-Y09, tranche serveur/Web) | N4 échéancier mensuel et quittance distincte | 🟢 local | SQL 46249389224 SUCCESS et Chromium [46249389298](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46249389298) LOYABLE_N4_SCHEDULE_QUITTANCE_BROWSER_PASS ; natif étendu encore en qualification |
| V28 (partie R08) | N4 devis/dépenses et caution — registre transactionnel | 🟢 SQL local | [46249582316](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46249582316) SUCCESS, reçu/restitution/retenue, solde négatif interdit, quote et dépense séparées |
| V29 (partie Y09) | N4 devis, dépenses liées, caution reçue/restituée et synthèse Web | 🟢 local | [46250213016](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46250213016) LOYABLE_N4_FINANCE_BROWSER_PASS ; aucun contournement du test |
| V30 (partie CAP-18) | N4 reçu de versement de caution, archive immuable, QR et téléchargement Web PNG/PDF ; noms des trois types | 🟢 local serveur/Web | SQL [46252816463](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46252816463), Chromium [46252816439](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46252816439) LOYABLE_N4_DEPOSIT_RECEIPT_WEB_PASS |
| V31 (partie CAP-15/18) | N4 historique des justificatifs, pagination et identité propriétaire/locataire après fin bail | 🟢 SQL local | [46253136660](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46253136660) SUCCESS ; UI et API natives à confirmer |
| V32 (ex-Y09) | N4 parcours natifs de finance, caution/archives et historique UI | 🟢 local | a6154655 9/9 SUCCESS ; Android [46253136595](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46253136595), instrumentation 46253136679, Auth/Chromium 46253136644 ; partage externe et hébergement restent distincts |
| R08 | N4 reste du cahier | 🔴 | CAP-10 bâtiments/photos et édition ; CAP-11 fiche complète ; CAP-12 contrats ; CAP-13 automatisation récurrente/avances/allocations multi-échéances ; CAP-14 déclarations locataire ; CAP-15 finition visuelle/partage externe ; CAP-16 relances ; CAP-17 refacturation/pièces ; CAP-18 justificatifs privés et parcours complets ; CAP-19 rapports détaillés/occupation/objectifs ; CAP-20 comptabilité ; CAP-21 commissions ; CAP-22 calendrier complet |
| R09 | N5 locataires métier, marketplace, maintenance | 🔴 hors socle déjà livré | CAP-23–30 ; conserver identités/QR N1 |
| R10 | N6 notifications globales, support, IA, administration transverse | 🔴 hors composants déjà livrés | CAP-08–09, 34–37 |
| R11 | N7/N8 qualification globale et livraison autorisée | 🔴 | aucune production annoncée |

**Bilan de référence :** 31 lignes vertes (dont une historique explicitement bornée), 3 jaunes, 10 rouges. Ce registre est un regroupement de travaux, pas un pourcentage du cahier complet. Baseline ff806131 : 7/7 SUCCESS. Candidat 3f4b92c9 : 8/8 SUCCESS ; trois parcours natifs connectés passés sans skip. Échec sticker b086062a (46241097406) : téléchargement Ubuntu zbar indisponible, puis SUCCESS f21e78ae, ne pas refaire le visuel. Les N0–N2 restent clos par arbitrage de pilotage, réserves et recettes de non-régression actives.

**Ordre de reprise :** 1) consulter HEAD et les 9 workflows déclenchés par `docs/loyable/qualification/bulk-n0-n2.md` ; 2) corriger uniquement les échecs nouveaux de Y03 et nouveaux écarts N3 ; 3) conserver V25 ; achever Y08 et Y09 ; poursuivre directement les CAP N4 non couverts, puis N5 ; ne pas reconstruire R06/V19/V20/V21. Chaque passe doit produire un écart avant/après mesurable, commit, recettes positives/négatives et mise à jour de cette section. Aucun autre dépôt ou application à modifier. Aucun frais non approuvé. Ne pas relancer inutilement des travaux verts.

Ce document est la référence de reprise spécifique à LOYABLE. Il distingue les décisions validées [V], les propositions d'architecture à confirmer [P], les points encore ouverts [O] et les constats vérifiés [C]. Une exigence inscrite ici n'est pas réputée développée ou testée.

---

## 1. Positionnement et périmètre

LOYABLE est une solution de gestion immobilière et locative qui réunit quatre espaces fonctionnels reposant sur un domaine métier et un backend LOYABLE communs :

1. **LOYABLE Gestion** — espace de gestion du bailleur partenaire.
2. **LOYABLE Locataire** — portail individuel accessible sur mobile sans installation.
3. **LOYABLE Immobilier** — vitrine et recherche publique de logements disponibles.
4. **LOYABLE Publication NAXA** — console interne de publication assistée pour les bailleurs non partenaires.

Le périmètre n'est pas limité à un ERP de loyers : il comprend le patrimoine immobilier, les contrats, les paiements déclarés, les services aux locataires, la maintenance, la rentabilité, la commercialisation des logements et un canal d'acquisition de bailleurs.

### 1.1 Principes structurants [V]

- Le bailleur partenaire gère son portefeuille et ses annonces dans LOYABLE.
- Le locataire accède à son espace sans devoir installer une application.
- Les annonces des bailleurs partenaires sont gratuites.
- Les annonces des bailleurs non partenaires sont publiées par le personnel NAXA, avec une déclaration interne des règlements reçus hors plateforme.
- Le paiement du loyer n'est pas collecté par LOYABLE dans le parcours validé : le locataire déclare son règlement et transmet une preuve ; le bailleur confirme humainement.
- L'IA assiste le bailleur, mais ne prend pas de décision contractuelle ou financière à sa place.
- Les états des lieux sont exclus du périmètre retenu, malgré leur présence dans le cahier historique du 31 octobre 2026.
- Le Centre de maintenance est inclus côté locataire et doit couvrir le suivi complet des interventions.

---

## 2. Les quatre espaces

### 2.1 LOYABLE Gestion — bailleur partenaire [V]

Fonctions :
- tableau de bord du patrimoine et des biens ;
- portefeuille, immeubles, sites, logements et unités ;
- fiches des locataires et historique locatif ;
- dépôt du contrat dans chaque dossier locataire par photo(s) ou PDF, avec versions et partage privé au locataire concerné ;
- contrats, échéances, renouvellements, demandes de préavis et demandes de résiliation ;
- loyers attendus, retards, paiements partiels, avances et soldes ;
- examen des déclarations et preuves de paiement ;
- génération des reçus et quittances ;
- charges, dépenses, réparations et interventions ;
- centre de maintenance et affectation des demandes au concierge ou à un prestataire ;
- pilotage de rentabilité par bien, immeuble et portefeuille ;
- calendrier immobilier ;
- assistant IA du bailleur ;
- création, modification et suivi des annonces immobilières ;
- statistiques de vues des annonces.

Les opérations contractuelles du locataire (renouvellement, préavis, résiliation) sont des demandes soumises à décision/validation du bailleur, pas des modifications irréversibles déclenchées automatiquement.

### 2.2 LOYABLE Locataire [V]

Accès et fonctions :
- accès par QR code du site et identifiant locataire ;
- accès direct par lien personnel envoyé par le bailleur via WhatsApp ;
- consultation et téléchargement du contrat téléversé par le bailleur (photo(s) ou PDF) dans le dossier locataire ;
- consultation du loyer, des échéances, des retards, des charges et de l'historique ;
- déclaration d'un paiement et dépôt d'une preuve (photo, capture ou document) ;
- téléchargement des reçus et quittances à tout moment ;
- demande de renouvellement, préavis ou résiliation, soumise au bailleur ;
- signalements et réclamations ;
- **Centre de maintenance** : déclaration d'une panne ou d'un problème, description, catégorie, urgence, photos/vidéos justificatives, suivi du traitement, échanges et consultation de la clôture.

Le locataire n'a pas besoin de créer un compte classique par inscription libre.

**Décision d'accès :** QR du site + identifiant locataire et lien personnel WhatsApp transmis par le bailleur, sans étape supplémentaire de vérification sécurisée de type OTP. Le lien devra néanmoins être opaque, non devinable, limité au locataire concerné et révocable ; cette précaution technique ne constitue pas une vérification d'identité supplémentaire.

### 2.3 LOYABLE Immobilier — vitrine publique [V]

- Accessible par QR code et lien partageable.
- Présente les logements disponibles des bailleurs partenaires.
- Recherche par ville, quartier dépendant de la ville, proximité, type de logement et prix.
- Affiche les caractéristiques, conditions, description et jusqu'à six photos par annonce.
- La géolocalisation publique est approximative ; la position exacte reste une donnée interne, sauf communication volontaire du bailleur selon le parcours retenu.
- Un logement occupé ne doit pas apparaître comme disponible.
- Le chercheur peut contacter le bailleur par WhatsApp via le numéro configuré pour l'annonce.
- Un appel marketing « Vous êtes bailleur ? Rejoignez LOYABLE » ouvre la conversation WhatsApp commerciale NAXA configurée à cet effet. Ce contact est distinct du WhatsApp du bailleur de l'annonce.

### 2.4 LOYABLE Publication — personnel NAXA [V]

- Réservé aux collaborateurs NAXA autorisés.
- Création/fiche des bailleurs non partenaires.
- Saisie des biens disponibles, caractéristiques, prix, conditions, coordonnées et photos reçues.
- Publication, renouvellement, retrait anticipé et historique.
- Déclaration des paiements reçus hors LOYABLE.
- Rapprochement des publications, renouvellements et montants déclarés.
- Identification du collaborateur ayant créé, modifié, renouvelé ou retiré une annonce.
- Conservation des justificatifs et références de paiement disponibles.

Un bailleur externe reste le propriétaire/donneur de mandat réel. Le compte ou collaborateur NAXA qui saisit l'annonce n'est jamais présenté comme propriétaire.

---

## 3. Paiements locatifs, reçus et quittances [V]

### 3.1 Cycle de confirmation

1. Le locataire effectue le règlement en dehors de LOYABLE.
2. Il déclare le paiement dans son espace et fournit une preuve.
3. La déclaration est en attente de contrôle.
4. Le bailleur vérifie et confirme ou rejette humainement.
5. Après confirmation, LOYABLE génère le reçu dans l'espace du bailleur.
6. Le bailleur transmet le reçu par WhatsApp ; le locataire peut aussi le télécharger à tout moment.

Statuts fonctionnels à utiliser : non réglé, déclaré, en vérification, confirmé, rejeté. Prévoir les paiements partiels, paiements cumulés, avances, doublons et rapprochements avec le montant exigible.

### 3.2 Documents

- Un reçu distinct pour chaque règlement confirmé, y compris partiel.
- Une quittance de loyer lorsque la totalité du montant exigible pour la période est réglée.
- Le document porte au minimum : numéro unique, bailleur, locataire, bien, période, montant reçu, date, moyen de paiement déclaré, référence disponible, montant exigible, solde restant éventuel et date de confirmation.

La preuve importée par le locataire est conservée dans un espace privé, avec contrôle des droits d'accès, limites de taille et journal de consultation. Une image de preuve ne confirme jamais automatiquement le paiement.

---

## 4. Centre de maintenance — périmètre validé et workflow cible [V]

Le Centre de maintenance est une fonctionnalité du portail locataire, pilotée depuis LOYABLE Gestion.

### 4.1 Parcours de bout en bout

1. **Signalement locataire** : choix du bien/unité, catégorie de problème, description, niveau d'urgence, photos/vidéos et disponibilité pour intervention.
2. **Qualification** : le bailleur ou le concierge examine la demande, demande des précisions si nécessaire et détermine si une intervention est requise.
3. **Affectation** : le bailleur affecte la demande au concierge, à un employé interne ou à un prestataire externe compatible.
4. **Prise en charge** : l'intervenant accepte, propose un créneau ou signale son indisponibilité.
5. **Diagnostic et devis** : description du diagnostic, pièces nécessaires, main-d'œuvre, frais de déplacement, estimation et validation préalable du bailleur lorsque nécessaire.
6. **Exécution** : étapes, horodatages, photos avant/pendant/après, commentaires, pièces utilisées et dépenses réelles.
7. **Contrôle** : le concierge ou bailleur vérifie le travail, demande une reprise si nécessaire ou valide la fin.
8. **Clôture** : compte rendu, justificatifs, montant final, responsable, date, preuve de clôture et information du locataire.

### 4.2 États proposés [P]

`new` → `qualified` → `assigned` → `accepted` → `scheduled` → `in_progress` → `awaiting_review` → `completed`

États alternatifs : `needs_information`, `quote_pending`, `quote_rejected`, `rework_requested`, `cancelled`, `rejected`.

Toute transition importante conserve auteur, date, ancien état, nouvel état et motif. Une intervention clôturée ne doit pas être modifiée silencieusement : une correction crée une nouvelle entrée d'historique.

### 4.3 Traçabilité financière [V]

Pour chaque intervention :
- devis initial et validation du bailleur ;
- coût main-d'œuvre ;
- pièces et consommables ;
- déplacement ;
- dépenses annexes ;
- justificatifs (facture, reçu, photo) ;
- montant effectivement payé et bénéficiaire ;
- part éventuellement refacturable au locataire, selon décision du bailleur et règles du bail ;
- écart devis/réel avec motif ;
- lien avec la charge du bien et le tableau de rentabilité.

LOYABLE suit les montants et justificatifs. Il ne doit pas transformer une estimation en dépense payée sans preuve ou validation humaine.

### 4.4 Rôles

- **Locataire** : signale, ajoute des éléments, suit l'avancement et consulte le compte rendu autorisé.
- **Bailleur** : qualifie, affecte, autorise les devis/dépenses, contrôle et clôture.
- **Concierge** : prend en charge les demandes que le bailleur lui délègue, suit les interventions et documente le travail.
- **Prestataire NAXA SERVICES** : reçoit uniquement les informations nécessaires à l'intervention assignée et renseigne les étapes, devis, pièces, photos, dépenses et compte rendu.
- **Personnel NAXA habilité** : administration du réseau de prestataires et support technique, sans accès général aux données locatives.

Les droits exacts du concierge et les seuils de dépense délégués restent à préciser [O].

---

## 5. Capitalisation sur le réseau de prestataires NAXA SERVICES

### 5.1 Principe d'intégration [P]

LOYABLE ne doit pas reconstruire un annuaire concurrent ni copier les comptes, équipes ou dossiers de NAXA SERVICES. NAXA SERVICES reste l'application métier dans laquelle le professionnel gère son activité et ses opérations. LOYABLE devient un canal d'origine de demandes immobilières.

Le principe proposé est :

**LOYABLE (demande de maintenance) → registre de compatibilité des prestataires → affectation/ordre d'intervention → NAXA SERVICES (prise en charge métier par le prestataire) → retour d'état et justificatifs vers LOYABLE.**

L'intégration doit s'appuyer sur des identifiants d'organisation et de prestataire, des contrats d'API et des événements idempotents. Pas de partage implicite de session ou d'identité entre les deux applications : les identités et autorisations restent séparées conformément aux principes Famille NAXA.

### 5.2 Sélection d'activité NAXA SERVICES — référence métier

Le parcours métier retenu antérieurement pour NAXA SERVICES prévoit une sélection initiale de l'activité par le Promoteur à la première connexion, puis le rattachement du profil à l'organisation. Le choix n'est pas modifiable par un simple collaborateur.

Catalogue de 13 activités/profils à conserver comme référence :
1. Pressing — blanchisserie et entretien textile.
2. Coiffure — salon et barber.
3. Couture — retouche et confection.
4. Beauté — esthétique et onglerie.
5. Parfumerie.
6. Réparation — téléphones, électronique et électroménager.
7. Menuiserie.
8. Garage — mécanique et lavage automobile.
9. Nettoyage.
10. Domicile.
11. Imprimerie.
12. Photographie.
13. Autre — activité personnalisable.

Parcours initial prévu : choix de langue → authentification et sélection d'activité → acceptation des CGU et de la politique de confidentialité en FR/EN → quatre cartes de découverte auto-défilantes → guide initial de cinq étapes, passable. L'activité est portée par l'organisation ; un collaborateur ne peut pas remplacer le choix du Promoteur. Le modèle d'organisation (PME autonome, établissement multi-postes, réseau multi-sites) reste indépendant de l'activité métier.

**Constat de code à ne pas masquer [C] :** le rapport de construction NAXA SERVICES du 20 novembre 2026 indique que l'inspection de la branche de travail n'a pas retrouvé l'écran de choix initial d'activité dans le parcours Auth inspecté ; après authentification, l'application arrivait au tableau de bord ou à l'écran de changement de mot de passe. Le catalogue de 13 activités et le parcours décrit ci-dessus sont donc à préserver comme décision produit, mais leur présence dans le code livré doit être re-vérifiée et complétée avant de les considérer opérationnels.

### 5.3 Catégories compatibles retenues pour LOYABLE [V]

La décision du 21 novembre 2026 limite les catégories du registre de prestataires LOYABLE aux deux activités suivantes du catalogue NAXA SERVICES :

- **Réparation** : la référence métier du catalogue couvre les téléphones, l'électronique et l'électroménager. Les sous-spécialités fines seront déclarées par chaque organisation et vérifiées séparément.
- **Menuiserie** : la référence métier couvre notamment les portes, fenêtres, meubles et installations. Les sous-spécialités fines seront déclarées et vérifiées séparément.

Le catalogue complet des 13 activités demeure inchangé dans NAXA SERVICES. Cette restriction concerne uniquement le filtre de compatibilité du Centre de maintenance LOYABLE. Elle ne supprime ni ne masque les autres activités dans NAXA SERVICES.

Ne sont donc pas des catégories de prestataires intégrées à LOYABLE V1 : Pressing, Coiffure, Couture, Beauté, Parfumerie, Garage, Nettoyage, Domicile, Imprimerie, Photographie et Autre. Les métiers plomberie, électricité, climatisation, serrurerie et maçonnerie ne sont pas ajoutés par déduction à la présente intégration ; ils demanderaient un arbitrage distinct.

Les sous-spécialités Réparation/Menuiserie, les pièces justificatives, l'état de vérification et les collaborateurs habilités restent à inventorier. L'activité principale sélectionnée par le Promoteur ne constitue pas à elle seule une preuve de compétence.

### 5.4 Profil professionnel enrichi dans NAXA SERVICES [P]

Pour exploiter le réseau sans construire un deuxième annuaire, chaque organisation NAXA SERVICES doit pouvoir renseigner un profil professionnel structuré comportant :

- activité principale choisie par le Promoteur ;
- catégorie LOYABLE compatible, limitée à Réparation ou Menuiserie ;
- sous-spécialités déclarées et spécialités vérifiées, distinguées ;
- prestations réellement proposées, prix indicatifs et durées éventuelles ;
- zones d'intervention ;
- horaires, disponibilités, périodes d'indisponibilité et capacité ;
- collaborateurs habilités à recevoir ou exécuter les missions ;
- moyens de contact professionnels ;
- justificatifs/qualifications lorsqu'ils existent ;
- statut actif, temporairement indisponible, suspendu ou à vérifier ;
- date et origine de la dernière mise à jour.

Le profil distingue obligatoirement activité déclarée, compétence déclarée, compétence vérifiée, collaborateur habilité et disponibilité confirmée. Un contrôle d'identité de l'organisation ne vaut pas validation technique d'une spécialité.

L'orientation fonctionnelle de ce profil est retenue pour la conception ; son ajout au modèle de données et aux écrans NAXA SERVICES demeure à spécifier et à développer. Aucun de ces champs ne doit être présenté comme déjà disponible en production.

### 5.5 Intégration du workflow entre applications [P]

- LOYABLE crée une demande et un ordre de travail référencés.
- Le bailleur choisit explicitement un concierge ou un prestataire compatible Réparation/Menuiserie.
- NAXA SERVICES reçoit un ordre externe distinct des rendez-vous clients et tickets pressing.
- Le Promoteur ou le collaborateur habilité accepte/refuse, propose un créneau, rédige le devis et met à jour les étapes dans NAXA SERVICES.
- Les décisions, devis, statuts, preuves et dépenses utiles reviennent à LOYABLE par API/événements versionnés.
- Le bailleur approuve le devis, les avenants et les dépenses selon ses droits ; il contrôle le résultat et clôture dans LOYABLE.
- Le locataire ne voit que les étapes et le compte rendu qui lui sont destinés.
- Les deux applications conservent leurs journaux d'audit et des identifiants corrélés.
- Les événements sont idempotents, signés côté serveur, rejouables et contrôlés par organisation/site/mission.
- Le partage des coordonnées du locataire et de l'adresse précise du logement est minimal, justifié et limité à la mission.
- Aucun SSO, aucune fusion de compte et aucun accès global du prestataire au portefeuille immobilier.

### 5.6 État réel des composants NAXA SERVICES et limites techniques [C]

Le rapport de construction consulté sur la branche de travail NAXA SERVICES confirme plusieurs fondations Android locales réutilisables :

- authentification interne, sessions et gestion des accès ;
- organisations avec modèles solo, multi-postes sur un site et réseau multi-sites ;
- séparation locale des données par organisation/site ;
- catalogue de prestations et prestataires ;
- agenda/rendez-vous avec contrôle local des conflits de site, poste et prestataire ;
- équipe, clients/CRM, stocks/consommables, caisse, dépenses et rapports locaux ;
- tickets pressing avec statuts et historique ;
- écrans d'organisation, accès, assistance et paramètres.

Le rapport précise aussi que l'outbox locale n'est pas à elle seule un moteur de synchronisation. Les addenda les plus récents documentent une synchronisation manuelle partielle pour certains flux fournisseur, un contrat commun plus large et des drafts de services serveur ; ils ne démontrent pas une réplication complète de tous les domaines, un workflow de maintenance LOYABLE ou une API inter-applications déjà en service.

Les workflows de devis, d'ordre de travail immobilier externe, d'approbation bailleur, de transmission de photos vers LOYABLE, d'accusés de réception inter-applications et de clôture coordonnée restent à concevoir, développer et tester. La simple présence d'un écran, d'une entité locale ou d'un contrat draft ne prouve pas que le flux est opérationnel.

Le rapport NAXA SERVICES consulté se trouve sur la branche de travail work/naxa-services-completion-20261120. Son contenu n'est pas une preuve que l'ensemble de ces évolutions a été fusionné dans main ni déployé en production.

## 6. Annonces immobilières et règles de facturation

### 6.1 Bailleurs partenaires [V]

- Publication gratuite, sans frais de mise en ligne.
- Le bailleur crée et modifie ses annonces à tout moment.
- Statistiques de vues accessibles au bailleur.
- Le système retire une annonce lorsque le bien devient occupé selon l'état fiable du bien dans LOYABLE.
- Un bien vacant peut être publié à nouveau selon la décision du bailleur.
- Les annonces ne doivent jamais présenter comme disponible un logement déjà loué/occupé.

### 6.2 Bailleurs non partenaires — publications assistées par NAXA [V]

- NAXA réalise les publications ; le bailleur externe ne dispose pas d'un espace partenaire LOYABLE dans ce parcours.
- Le paiement se fait hors plateforme ; il est déclaré par NAXA, pas collecté par LOYABLE.
- Tarif de base : **2 000 FCFA pour un quota initial de six publications**.
- À partir de la septième publication : **500 FCFA par publication supplémentaire**.
- Exemple retenu : trois chambres distinctes = trois publications.
- Les annonces assistées expirent au bout de deux mois.
- À l'échéance, elles peuvent être renouvelées sous réserve du paiement applicable.
- Elles peuvent être retirées avant terme si un audit humain établit que le logement est loué.
- Le système conserve un rapprochement contrôlable entre nombre de publications/renouvellements et montants déclarés.

**Point de calcul restant ouvert [O] :** confirmer si les six publications sont comptées cumulativement sur la période de deux mois (recommandation de contrôle) ou simultanément actives. La grille de renouvellement du quota et des annonces supplémentaires devra être confirmée avant développement de la facturation.

### 6.3 Contrôle externe [V]

Journal minimal :
- bailleur externe et coordonnées de référence ;
- bien et annonce ;
- auteur NAXA de la saisie ;
- date de création, renouvellement et retrait ;
- numéro de publication ;
- montant déclaré, date et mode de règlement déclaré ;
- référence/justificatif disponible ;
- motif de retrait anticipé ;
- rapprochement par bailleur et par période.

Le système produit un export de contrôle par période et par bailleur. Il ne certifie pas un encaissement bancaire qu'il n'a pas vérifié : il conserve une déclaration interne et les justificatifs fournis.

---

## 7. Rentabilité, calendrier et assistant IA du bailleur [V]

### 7.1 Rentabilité

- Par bien : loyers encaissés, charges, maintenance, dépenses, revenu net d'exploitation.
- Par immeuble/site : recettes, dépenses, taux d'occupation, comparaison des unités.
- Par portefeuille : revenus, retards, vacance, dépenses et performance globale.
- Prix d'acquisition, rénovations et investissements initiaux facultatifs pour calculer un rendement du capital ; sans ces données, afficher seulement des indicateurs d'exploitation et ne pas prétendre calculer le rendement total.

### 7.2 Calendrier immobilier

Inclure :
- échéances de loyers et retards ;
- fins de contrats et renouvellements ;
- rendez-vous avec les locataires ;
- visites commerciales des biens disponibles ;
- interventions de maintenance ;
- tâches, rappels et engagements du bailleur.

Les états des lieux restent exclus.

### 7.3 Assistant IA

L'assistant peut analyser les données autorisées, répondre aux questions, détecter des anomalies, produire des synthèses, préparer des messages et proposer des actions. Chaque recommandation doit expliquer les éléments qui la motivent.

L'IA ne confirme jamais un paiement, ne change pas un solde, ne modifie pas un contrat, ne valide pas un devis ou une dépense, ne supprime pas une annonce et ne clôture pas une intervention sans validation humaine explicite.

---

## 8. Architecture fonctionnelle et technique cible

### 8.1 Surfaces

- Application Android native LOYABLE Gestion en Kotlin/Jetpack Compose.
- Portail Locataire responsive, accessible sans installation.
- LOYABLE Immobilier responsive et indexable selon les règles de confidentialité.
- Console Publication NAXA, avec droits internes dédiés.
- Contrats API et domaine métier LOYABLE partagés ; les interfaces Android et Web/PWA restent des surfaces distinctes.

### 8.2 Domaines de données à concevoir

- organisations/propriétaires, utilisateurs et rôles ;
- sites, immeubles, biens, unités et équipements ;
- locataires, liens d'accès et consentements ;
- contrats, clauses, périodes et échéanciers ;
- paiements déclarés, preuves, confirmations, reçus et quittances ;
- charges, dépenses, devis, interventions et pièces justificatives ;
- ordres de maintenance, affectations, prestataires, transitions et clôtures ;
- annonces, photos, disponibilité, vues et contacts ;
- publications externes, déclarations de paiement et rapprochements ;
- calendrier, rappels et notifications ;
- indicateurs de rentabilité ;
- propositions IA, validation humaine et journal d'audit.

### 8.3 Séparation et sécurité

- Isoler les données par organisation propriétaire et périmètre autorisé.
- Le concierge n'accède qu'aux sites/biens et interventions qui lui sont affectés.
- Le prestataire NAXA SERVICES ne reçoit que les données minimales de son ordre d'intervention.
- Les preuves de paiement, contrats et pièces d'intervention sont privées ; liens de partage à portée limitée et révocables.
- La position exacte du logement n'est pas publiée par défaut.
- Les actions de personnel NAXA sont journalisées et limitées par rôle.
- Pas de SSO ni de fusion automatique des comptes LOYABLE et NAXA SERVICES.
- Aucun accès central général aux dossiers personnels ou aux données locatives.
- Synchronisation offline, outbox, idempotence, gestion des conflits et accusés de réception doivent être conçus et testés avant qualification globale.

### 8.4 Réutilisation du socle Famille NAXA

Réutiliser les composants communs uniquement après audit de compatibilité : authentification, rôles, journal d'audit, stockage privé, notifications, offline/synchronisation, observabilité et contrats API. Ne pas reprendre directement des tables métier pharmacie ou des données NAXA indépendantes sans audit.

---

## 9. Décisions validées, propositions et arbitrages encore ouverts

### Validées [V]

- Quatre espaces LOYABLE : Gestion, Locataire, Immobilier et Publication NAXA.
- Centre de maintenance dans l'espace locataire, piloté depuis l'espace bailleur.
- États des lieux exclus du périmètre retenu.
- QR du site + identifiant locataire + lien personnel transmis par WhatsApp ; pas de vérification OTP supplémentaire dans le parcours locataire retenu.
- Paiements locatifs déclarés avec preuve, confirmation humaine du bailleur, reçu par règlement confirmé et quittance lorsque la période exigible est entièrement réglée.
- Publications partenaires gratuites ; publications externes assistées par NAXA selon les règles tarifaires décrites dans la continuité.
- NAXA SERVICES constitue le réseau métier à étudier pour les interventions.
- **Seules les catégories Réparation et Menuiserie du catalogue NAXA SERVICES sont retenues comme catégories compatibles du registre LOYABLE V1.**
- Les autres activités de NAXA SERVICES restent dans son propre catalogue et ne sont pas supprimées.

### Orientation produit retenue / conception à détailler [P]

- Profil professionnel NAXA SERVICES enrichi : spécialités, prestations, zones, disponibilité, capacité, collaborateurs habilités et statut.
- Recherche des prestataires selon catégorie, spécialité, zone, disponibilité, capacité et statut.
- Ordre de travail distinct des tickets et rendez-vous habituels NAXA SERVICES.
- Acceptation/refus, planification, diagnostic, devis versionné, approbation bailleur, exécution, justificatifs, reprise et clôture.
- API événementielle idempotente, journal de transitions, accusés serveur et transmission minimale des données.
- Historique privé de qualité des interventions, visible selon les droits du bailleur.
- Utilisation des patterns JOBLY de profil/KYC/QR/attribution uniquement après adaptation ; aucune réutilisation automatique du domaine commercial Partner.

### Points ouverts [O]

1. Quelles sous-spécialités Réparation et Menuiserie sont réellement proposées et vérifiables dans le réseau existant ?
2. Quels critères et justificatifs servent à distinguer spécialité déclarée et spécialité vérifiée ?
3. Quels seuils de dépense le concierge peut-il engager sans approbation préalable ?
4. Quel délai de réponse, délai d'intervention et traitement des urgences doivent être affichés ?
5. Comment partager les coordonnées du locataire et l'adresse précise du logement, et à quel moment ?
6. Quelle durée de conservation appliquer aux photos, vidéos et pièces justificatives ?
7. Le locataire peut-il évaluer l'intervention ; cette évaluation reste-t-elle privée ?
8. Quels faits composent l'historique de qualité du prestataire ?
9. Quelles règles juridiques/contractuelles régissent une éventuelle refacturation au locataire ?
10. Quels frais d'annulation ou de déplacement sont applicables en cas d'absence ou de refus tardif ?

## 10. Plan de réalisation proposé

1. Confirmer l'inventaire des organisations prestataires NAXA SERVICES et leur éligibilité Réparation/Menuiserie.
2. Cartographier les écrans LOYABLE du locataire, bailleur, gestionnaire et concierge.
3. Finaliser la matrice de droits, les règles de confidentialité et le modèle de données.
4. Spécifier les profils prestataires et l'ordre de travail externe dans NAXA SERVICES.
5. Écrire le contrat LOYABLE ↔ NAXA SERVICES : API, événements, identifiants, idempotence, accusés, erreurs et pièces.
6. Implémenter et tester chaque application séparément avant le parcours vertical inter-applications.
7. Réaliser une recette isolée sécurité/RLS, synchronisation, conflits, multi-appareils et droits.
8. Faire un pilote limité et documenter la recette avant toute activation de production.

Le cahier détaillé de référence est désormais : **docs/loyable/LOYABLE_CAHIER_DES_CHARGES_CENTRE_MAINTENANCE_INTERCONNEXION.md**.

## 11. Références et limites documentaires

- Cahier LOYABLE historique : 7 famille naxa/01-cahiers-des-charges/06-loyable.md.
- Prompts LOYABLE historiques : 7 famille naxa/02-prompts/06-loyable.md.
- Cahier NAXA SERVICES : 7 famille naxa/01-cahiers-des-charges/04-naxa-services.md.
- Prompts NAXA SERVICES : 7 famille naxa/02-prompts/04-naxa-services.md.
- Prompts du socle commun : 7 famille naxa/02-prompts/00-socle-commun.md.
- Rapport de construction NAXA SERVICES du 20 novembre 2026 : docs/naxa-services/NAXA_SERVICES_CONSTRUCTION_STATUS_2026-11-20.md, consulté sur la branche work/naxa-services-completion-20261120.
- Références JOBLY : Pack_Documentaire_JOBLY_2026.pdf et 00_ECOSYSTEME_JOBLY_DOCUMENT_MAITRE_V2.pdf.
- Cahier détaillé du Centre de maintenance : docs/loyable/LOYABLE_CAHIER_DES_CHARGES_CENTRE_MAINTENANCE_INTERCONNEXION.md.
- Continuité générale Famille NAXA : docs/CONTINUITE.md.

Le cahier historique LOYABLE contient des éléments désormais exclus (états des lieux) et ne couvre pas toutes les décisions ultérieures. Les décisions utilisateur du 21 novembre 2026 consignées dans cette continuité et dans le cahier détaillé prévalent pour la conception LOYABLE.

Le catalogue NAXA SERVICES de 13 activités reste propre à NAXA SERVICES. Le registre LOYABLE n'en expose que Réparation et Menuiserie. Le rapport de construction consulté indique que le parcours de sélection d'activité n'était pas retrouvé dans le code inspecté ; il doit être vérifié séparément avant d'être qualifié d'opérationnel.

Les composants NAXA et JOBLY ne sont pas présumés réutilisables techniquement : le cahier détaillé impose un audit de compatibilité, des dépendances, des permissions et des tests avant portage.

## 12. Règle de reprise

À la reprise, ne pas refaire les arbitrages déjà validés. Utiliser le cahier détaillé du Centre de maintenance comme base de conception. Commencer par l'inventaire des organisations Réparation/Menuiserie, puis le parcours vertical signalement → qualification → affectation → devis → exécution → contrôle → clôture. Garder les applications autonomes et ne modifier ni déployer les environnements Supabase ou les applications sans autorisation écrite applicable.

## 13. Addendum du 21 novembre 2026 — périmètre final de l'interconnexion

### Décision de catégorie
La restriction Réparation/Menuiserie est désormais intégrée à la continuité. Elle s'applique au registre et à la recherche des prestataires LOYABLE, pas au catalogue complet NAXA SERVICES.

### Réutilisation inter-applications
- NAXA : réutiliser uniquement les composants transverses compatibles après audit ; ne pas réutiliser les tables et données propres à la pharmacie.
- NAXA SERVICES : préserver le socle organisation/site, le catalogue, l'agenda, l'équipe et les composants locaux existants ; ajouter les ordres immobiliers comme un domaine distinct.
- JOBLY : adapter les modèles de profil, KYC, QR/code révocable, provenance, états et idempotence ; ne pas réutiliser les comptes, commissions, wallets ou règles de referral Partner.
- Aucun compte utilisateur, bail, transaction locative ou dossier professionnel n'est fusionné entre les applications.

### Statut d'intégration
Le profil prestataire enrichi, le registre filtré et le contrat API sont des orientations fonctionnelles et des exigences à construire. Le rapport NAXA SERVICES de la branche de travail ne démontre ni workflow complet d'ordre immobilier externe, ni synchronisation ERP globale, ni raccordement de production à LOYABLE.

### Livrables documentaires
- Cahier des charges détaillé : docs/loyable/LOYABLE_CAHIER_DES_CHARGES_CENTRE_MAINTENANCE_INTERCONNEXION.md.
- Présente continuité mise à jour : docs/loyable/LOYABLE_CONTINUITE.md.
- Continuité générale à référencer : docs/CONTINUITE.md.

**État de fin de cette mise à jour documentaire : les catégories Réparation et Menuiserie sont intégrées au référentiel ; le cahier de conception est créé ; aucune fonctionnalité LOYABLE/NAXA SERVICES n'est déclarée intégrée, déployée ou testée par ces documents.**

## 14. Addendum du 21 novembre 2026 — abonnement, Marketplace, prestataires et services transverses

### 14.1 Abonnement bailleur — règle retenue [V]

- Une seule souscription LOYABLE par bailleur Promoteur/organisation.
- Abonnement unique à accès complet, sans paliers ACCÈS/PREMIUM.
- Modèle dynamique déjà approuvé : **1 000 FCFA × nombre de chambres actives/en gestion** du portefeuille.
- La quantité et le montant sont recalculés et historisés ; la règle de date d'effet et de prorata lors d'un changement en cours de période reste à arbitrer.
- Une alerte d'expiration est émise **72 heures avant la date/heure d'échéance**, une seule fois par échéance, avec traitement serveur idempotent.
- Si le renouvellement n'est pas payé et confirmé à l'échéance, l'espace opérationnel du bailleur est suspendu. Un paiement pending ne restaure pas l'accès.
- Un parcours restreint de renouvellement/paiement doit rester disponible en dehors du compte de gestion.
- Les données ne sont jamais supprimées du fait de l'expiration.

### 14.2 Marketplace [V]

Les annonces de bailleurs partenaires dont la visibilité dépend de la souscription sont masquées dans les recherches, pages publiques, liens directs et endpoints lorsque le bailleur est expiré/non payé. Elles restent conservées. Après confirmation serveur du réabonnement, elles sont automatiquement republiées uniquement si elles sont encore éligibles (logement vacant, annonce non retirée, non expirée et non rejetée).

Les publications assistées des bailleurs non partenaires conservent leur modèle tarifaire et leur cycle distinct ; ne pas les transformer implicitement en abonnements.

### 14.3 Accès des locataires pendant la suspension [V]

La suspension de l'abonnement bailleur ne suspend pas l'espace Locataire. Chaque locataire conserve l'accès à son propre dossier actif, au contrat et aux documents qui lui sont destinés, aux reçus/quittances déjà émis, à son historique et à la création d'un signalement de maintenance. Il ne peut ni ouvrir l'espace bailleur, ni consulter un autre logement/locataire, ni modifier le bail ou engager une dépense. Une demande de maintenance créée pendant la suspension est enregistrée avec l'état « en attente de réactivation du bailleur » ; aucun prestataire n'est affecté et aucun engagement financier n'est déclenché tant que le bailleur n'a pas réactivé son compte.

### 14.4 Parrainage LOYABLE [V]

Le seuil de trois filleuls est validé : chaque groupe de trois nouveaux bailleurs dont le premier abonnement est réellement payé et confirmé côté serveur donne au parrain un mois LOYABLE offert. Mensuel : un cycle ajouté à la prochaine échéance ; annuel : un mois calendaire ajouté en fin de période. Le crédit est non monétaire, non transférable et non retirable ; les groupes sont cumulatifs par séries de trois. Auto-parrainage, doublons, essai, paiement en attente, annulation et remboursement sont exclus ; le ledger des attributions et récompenses est idempotent et non destructif.

Le QR et le lien sont uniques et suivent l'état du bailleur : utilisables uniquement lorsque son abonnement/compte est actif ; désactivés pour toute nouvelle attribution pendant l'inactivité, l'expiration ou la suspension ; réactivés automatiquement avec le même code après réactivation confirmée. Les filleuls déjà rattachés lorsque le code était actif conservent leur attribution.

### 14.5 Missions prestataires et diffusion volontaire [V]

Le tableau de missions est conservé : les organisations actives Réparation/Menuiserie peuvent voir les missions publiées et filtrer par catégorie, ville et proximité. Le GPS reste facultatif ; la distance est approximative et les données privées du locataire restent masquées avant affectation. **Aucune mission n'est diffusée automatiquement** : le bailleur doit sélectionner explicitement « Publier aux prestataires ». Il peut aussi inviter directement un professionnel. Le prestataire manifeste son intérêt et le bailleur décide de l'affectation.

### 14.6 Messagerie bailleur ↔ prestataire [V/P]

Une conversation est intégrée aux deux applications, attachée à une demande ou à un ordre de travail. Elle permet textes, pièces autorisées, notifications et états de livraison/lecture vérifiables. Les permissions suivent la mission et sont révoquées à sa fin selon la politique de conservation. La messagerie de mission reste distincte du Support client et ne partage pas les comptes des deux applications.

### 14.7 Vidéosurveillance via le module NAXA SECURITY [V/P]

LOYABLE se raccorde au module NAXA SECURITY ; il ne crée pas un moteur caméra séparé. Le bailleur connecte son propre matériel de surveillance à LOYABLE via ce module et accède à toutes ses caméras effectivement connectées, compatibles et autorisées dans son organisation. SECURITY gère l'appairage, les identifiants techniques, la sécurisation des flux, les rôles, alertes et journaux ; LOYABLE affiche les vues accessibles dans le contexte immobilier. Le direct multi-caméras et la consultation des enregistrements dépendent des capacités du matériel et du connecteur. La liste des modèles/protocoles doit être auditée avant promesse de compatibilité universelle. Les droits caméra sont séparés des droits locatifs ; priorité aux zones communes, audio désactivé par défaut. NAXA ne fournit pas le matériel et n'opère pas de surveillance humaine.

### 14.8 Service client et proposition de SLA [P — validation utilisateur requise]

LOYABLE réutilise le support central/CSO après audit de compatibilité, sans créer un helpdesk concurrent. Tickets catégorisés, priorité, statut, SLA, conversation, pièces, responsable, historique et escalade ; accès CSO limité, justifié, temporaire et audité.

Proposition : ouverture lundi–vendredi 08 h–18 h et samedi 09 h–13 h (Africa/Douala), fermé dimanche et jours fériés ; P1 première réponse humaine ≤1 h ouvrée, confinement/contournement ≤4 h et résolution cible ≤1 jour ouvré ; P2 réponse ≤4 h ouvrées, contournement ≤1 jour et résolution cible ≤2 jours ouvrés ; P3 réponse ≤1 jour ouvré et résolution cible ≤5 jours ouvrés ; P4 réponse ≤2 jours ouvrés et qualification/orientation ≤10 jours ouvrés. Le chronomètre est suspendu dans l'attente d'informations du client ou d'un fournisseur externe. Pas de promesse 24/7. Les SLA sont à valider avant engagement contractuel.

**Limite documentée :** le rapport NAXA SERVICES consulté décrit une assistance qui conserve des demandes localement, sans Livechat distant qualifié, appel audio/vidéo ou partage d'écran démontré.

### 14.9 Sauvegarde personnelle Google Drive [V]

Le client connecte son propre compte Google Drive depuis Profil → Sauvegarde ; il conserve ses archives sur ce Drive et déclenche lui-même la sauvegarde et la restauration depuis LOYABLE. L'application utilise une autorisation OAuth limitée et un espace dédié ; elle affiche le statut, la date du dernier backup et les erreurs. La restauration est initiée par le client, avec contrôle d'intégrité, aperçu, confirmation et prévention de l'écrasement des données serveur plus récentes. Le client est responsable de son compte/quota Drive et de la conservation de ses archives. Les sauvegardes internes de l'infrastructure NAXA restent séparées et relèvent de NAXA.

La persistance/reprise de session suit le modèle déjà prévu dans NAXA ; les jetons et secrets restent dans le stockage sécurisé de session et ne sont jamais inclus dans le backup Drive. Le modèle de session doit être audité avant réutilisation exacte.

### 14.10 Référentiel de réalisation

Le cahier des charges détaillé a été enrichi jusqu'à la section 32 avec ces exigences, critères de recette et arbitrages :
- verrouillage et renouvellement dynamique ;
- alerte H−72 ;
- masquage/réactivation Marketplace ;
- parrainage LOYABLE validé, QR actif uniquement si le bailleur est actif ;
- tableau de missions et filtre ville/proximité ;
- messagerie des missions ;
- vidéosurveillance opérée via le module NAXA SECURITY ;
- support client ;
- contrat locataire photo/PDF ;
- sauvegarde/restauration Google Drive pilotée par le client ;
- session NAXA et authentification NAXA SERVICES.

Référence : docs/loyable/LOYABLE_CAHIER_DES_CHARGES_CENTRE_MAINTENANCE_INTERCONNEXION.md.

### 14.11 Statut exact

Sont désormais validés comme règles produit : parrainage à trois filleuls payants ; QR actif uniquement lorsque le bailleur est actif ; accès locataire strictement limité maintenu pendant la suspension ; dépôt du contrat locataire par photo(s)/PDF ; diffusion volontaire et non automatique des missions ; vidéosurveillance via le module NAXA SECURITY ; sauvegarde/restauration du client depuis son propre Google Drive connecté dans Profil ; persistance de session selon le modèle NAXA ; parcours d'authentification selon le modèle NAXA SERVICES.

Restent à valider par l'utilisateur : la proposition de SLA du support. Restent à concevoir/auditer : compatibilité réelle des caméras, protocole de raccordement SECURITY, composants d'authentification/session réutilisables, fréquences/rétention Drive, et autres arbitrages listés dans le cahier détaillé.

Aucun code applicatif, endpoint, table, migration Supabase, fonction serveur, secret, déploiement ou test de production n'a été ajouté ou exécuté par cette mise à jour documentaire.


### 14.12 Contrats locataires et authentification [V/P]

Chaque dossier locataire dans l'espace bailleur permet de téléverser le contrat par photo(s) depuis l'appareil/la galerie ou par fichier PDF. Le document est privé, versionné, rattaché au bail et visible uniquement par les personnes autorisées, notamment le locataire concerné dans son espace.

Le parcours d'authentification reprend le modèle NAXA SERVICES après audit des composants exacts : inscription/connexion selon le profil, contrôle des informations requises, récupération d'accès, gestion d'erreurs et orientation vers l'espace autorisé. Les comptes LOYABLE restent distincts de ceux de NAXA SERVICES ; pas de fusion/SSO implicite. La session reprend le modèle déjà prévu dans NAXA, sans exporter les jetons vers Google Drive.


## 15. Capitalisation inter-applications — 29 novembre 2026

Référentiel de construction ajouté au cahier détaillé §33 : CAP-01–CAP-40, références D01–D18, modes R (extraction/adaptation), I (intégration propriétaire), P (candidat documentaire), N (nouveau métier). Chaque module exige une provenance par SHA et une recette LOYABLE indépendante. Les exigences historiques S1–S11 et L1–L7 sont couvertes, sans réintroduire les états des lieux ni les tarifs historiques. Références principales NAXA SERVICES, NAXA, ZIPPLE ; compléments BOOTIK, GRILLAD, KIOSKO, COTIZ, NAXA HOTEL, JOBLY, CAMPUS237 et WideMeet ; SECURITY reste propriétaire du moteur vidéo. Voir §33.4 pour répartition N1–N8. Branche documentaire dédiée work/loyable-capitalisation-20261129 basée sur main, sans merge ni modification des autres projets. Statut : audit documentaire ciblé et matrice livrés ; N0 technique non certifié (logo visuel, JOBLY exhaustif, SLA, compatibilité backend et recettes restent à prouver). Aucune migration, import de code, build ou déploiement. Reprendre les CAP compatibles sans extension de chantier ; ne pas transformer une recette donneur en preuve LOYABLE.


## 16. Qualification complémentaire N0 — 29 novembre 2026

Cahier détaillé §34, commit 0aab70eb9a5603cbcc25544d0bdb2adb8b0faf82 : logo original inspecté directement (JPEG 1920×1280, 205774 octets, deux copies même blob c68a550b9b4bd52538975152b05fd55d4a0b180e), 12 contrastes calculés, correction texte #111B3D sur #FD6213 (5,56:1). Manifest Web générique et SW cache non isolé, navigation offline non démontrée : corrections N1. Inventaire hébergé en lecture seule : FAMILLE-NAXA 250 tables recensées, 250 RLS, dont famille_core 22 et famille_private 6 ; aucune table ni Edge Function dédiée LOYABLE identifiée. NAXA historique 37 tables publiques. Socle commun réellement présent, réutilisation conditionnée à audit ACL/RPC/identités/Storage et recettes d'isolation. Matrice de permissions proposée et 13 contrôles Q01–Q13 ajoutés. Q01–Q03 acquis au niveau inspection/métadonnées ; N0 reste partiel (compatibilité effective, JOBLY direct vide, SLA à valider). Aucune migration, import applicatif, déploiement ni CI. Les preuves des donneurs ne sont pas des preuves LOYABLE.


## 17. Clôture ciblée N0 — qualification JOBLY, contrat isolé et compatibilité hébergée (29 novembre 2026)

### Preuves exécutées
- Campagne dédiée `.github/workflows/loyable-n0-qualification.yml`, commit 2aa6abb28ae73602e83e1c9e02523704f8501862, [run 46215892281](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46215892281) : **2/2 jobs SUCCESS** (141199816803 JOBLY, 141199817082 policy). Aucun déploiement ni secret ; checkout en lecture seule.
- JOBLY : SHA256 archive 451739737fb6906fa640c88d4898bd1a086274e76a48ad3711b850da90e04dfc, 1 787 758 octets, 1287 entrées, 726 sources inventoriées et lues statiquement, 12 modules inspectés structurellement par la recette ZIPPLE reprise. Nouvel inventaire par fichier/hash/dépendances relatives/signaux de couplage, catégories non exclusives auth 33, billing 62, admin 59, support 11, notifications 2, IA 15, offline 7, sécurité 6, documents 4. Artefact `loyable-jobly-inventory` ID 15291837247 (41870 octets) disponible sur le run. Aucun code donneur exécuté/importé ; inventaire statique acquis, revue sémantique des candidats lors de l'extraction CAP correspondante reste obligatoire, pas de compatibilité runtime JOBLY certifiée.
- Contrat LOYABLE isolé `docs/loyable/qualification/policy.mjs` et `policy.test.mjs` : quatre tests Node sur tarif mensuel 1000 FCFA/chambre, rejet quantités invalides, accès bailleur/locataire selon app/org et suspension, récompense par trois filleuls distincts premier paiement vérifié, reçus/quittances conditionnels. Résultat SUCCESS ; modèle pur à booléens de contexte, pas de serveur ni JWT ni ledger transactionnel, aucune recette de persistance réelle. Prorata, calendrier annuel, quantité zéro et formule détaillée restent à préciser au gate commercial, pas de décision implicite.

### Compatibilité FAMILLE-NAXA — métadonnées et fonctions réellement lues
- Registre commun : application `loyable` présente, statut **planned** ; pas d'activation effectuée. 12 tables prioritaires décrites par colonnes ; famille_core : 43 FK, 13 uniques, 22 PK ; famille_private : 11 FK, 4 uniques, 6 PK. 23 policies communes (22 core/6 private au relevé précédent, 23 policies core au total), 18 fonctions SECURITY DEFINER inspectées pour ACL, aucune EXECUTE anon/authenticated ; 7 fonctions accessibles service_role (current_app_id + 6 privées), 11 non accessibles à ces trois rôles. 24 privilèges de tables visibles, exclusivement SELECT/INSERT/UPDATE/DELETE service_role sur 6 tables privées. Aucun SELECT direct authentifié sur core/private, donc ne pas connecter les clients directement.
- Les définitions hébergées de current_app_id, has_organization_access, outlet_ids, is_admin, can_access_outlet, subscription_allows_workspace et bind_auth_session ont été lues. Le contexte applicatif est lié à auth.sessions.tag et à un appareil actif, les helpers de scope utilisent l'app courante, contrairement au vieux DDL du dépôt. C'est un progrès de sécurité statique, pas une preuve JWT réelle. Les fonctions de scope core sans EXECUTE service_role/authenticated nécessitent un contrat serveur explicite et une vérification des usages dans les policies. Les policies basées uniquement sur user_id (notifications, tickets, reçus) et les tables de catalogue doivent être réexaminées pour séparer les applications avant toute exposition. Ne pas modifier globalement les ACL.
- Plans/subscriptions/payment_intents n'ont pas de quantité de chambres ni snapshot tarifaire ; prévoir un calcul et registre spécifiques LOYABLE. subscription_allows_workspace prévoit une grâce générique past_due et n'est pas un contrat d'expiration stricte LOYABLE. La lecture des dossiers locataires pendant suspension nécessite une voie propre et limitée, pas un contournement global. sync_receipts n'a pas de colonne organization_id/location_id explicite ; scope via appareil et enveloppe à démontrer. Les deux buckets Storage sont privés, 13 policies objects identifiées pour NAXA SERVICES (selfie/profil) ; aucune policy locataire dédiée observée. Créer uniquement les structures manquantes au gate N3 avec preuves d'isolement.
- Le code historique `supabase/functions/famille-account-lifecycle/index.ts` (8f1471da8920e6fa5d05ca316f2f38afa7f58d02) contient des dépendances pharmacy/partner dans authorizeEmployee et n'était pas dans la liste Edge active du §16 ; ne pas importer comme auth LOYABLE. Reprendre le flux NAXA SERVICES et adapter, avec sessions app-scoped et récupération interne ; aucun SSO implicite. Le helper historique de session doit être qualifié sur comptes de test séparés avant réutilisation effective.
- Aucune mutation hébergée, création de compte, activation du registre, application de migration ou lecture de données personnelles. L'inspection n'est pas une recette de sécurité complète.

### Statut et reprise
Q11 inventaire statique complet VERT CI (revue sémantique ciblée à chaque extraction) ; Q04 audit structurel et ACL VERT pour le relevé, compatibilité effective PARTIELLE : routes/contrats, JWT réels, RLS inter-applications et Storage restent à qualifier. Q07/Q08 et partie Q06 contrat pur VERT CI, intégration serveur non exécutée. Q12 SLA : proposition §27.3 toujours en attente de validation explicite du propriétaire ; ne pas inventer son approbation. N0 reste non intégralement vert. Pas d'extension du périmètre. Prochain gate : qualification des contrats d'accès isolés avec fixtures/identités de test, puis N1 en reprenant les composants CAP-01–06 et 37–39, selon autorisation de construction ; les preuves physiques/production restent à leurs gates.


## 18. Qualification des deux dernières réserves N0 — 29 novembre 2026

Campagne [46216830682](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46216830682), commit f473d11e0e5e2563c2dac0f3659402bed24e76ce : conclusion terminale SUCCESS, **4/4 jobs verts**, dont JOBLY 141202737718, contrat commercial 141202737714, SLA 141202737519, PostgreSQL 141202737732. Cahier détaillé §35 ajouté au commit 4e9a3e59fefc5440c1655b18834672f24c50c260.

- Q04 : banc PostgreSQL 17 `backend-isolation.sql` exécuté sur instance jetable, vraie RLS et rôles SQL non privilégiés, assertions positives/négatives : deux bailleurs distincts, site gestionnaire, autre application, sujet incompatible avec session, session et membership révoqués, expiration bailleur, locataire limité à son propre dossier et contrat, refus accès anonyme et écritures directes. Journal : LOYABLE_N0_POSTGRES17_PASS et ROLLBACK. Qualification de faisabilité du contrat isolé acquise. Ce n'est ni la base Supabase hébergée ni une véritable session Auth signée ; les métadonnées de contrats ne sont pas des octets Storage. La compatibilité effective hébergée reste à prouver lors du raccordement N1/N3, sans élargir les droits du socle ni réutiliser des comptes réels. Aucun DDL hébergé.
- Q12 : `sla.mjs` et `sla.test.mjs`, 7/7 cas réussis, horaires Douala, samedi, dimanche, jour férié fourni en fixture, pauses chevauchantes, réponse humaine qualifiée et rejet intervalle inversé ; la proposition reste pending_owner_approval. P1 60 minutes et P2 240 minutes ouvrées. Les objectifs exprimés en jours ouvrés sont conservés à §27.3 ; convention de calcul des jours et calendrier officiel à confirmer avant activation. L'accord commercial du propriétaire et la capacité opérationnelle Support/CSO ne sont pas acquis. Aucun engagement humain 24/7.
- N0 : qualification technique de cadrage et de faisabilité en environnement isolé acquise pour les deux derniers sujets ; les deux critères historiques « compatibilité effective du backend » et « validation SLA » restent non intégralement satisfaits. Conserver la jauge stricte 10/12 chantiers entièrement clos (83,3 %), ne pas requalifier un test local en preuve hébergée ni une proposition en décision. Aucun développement N1 annoncé achevé, aucune activation du registre LOYABLE, aucune migration, aucun déploiement ni modification des autres applications. Prochaine action technique : implémenter et qualifier le raccordement auth/sessions sur environnement de test au gate N1, puis RLS/Storage au gate N3. Validation explicite §27.3 attendue.


## 19. Validation propriétaire SLA et ouverture N1 — 29 novembre 2026

- Décision explicite du propriétaire : « Je valide la grille SLA de LOYABLE. Mets à jour le cahier des charges et poursuis N1. » Cahier détaillé §27.3 et §36 modifiés (dedb8a831f5c3c5464a53b8279b1022e64fea688). Statut du contrat testable owner_approved, test de non-confusion avec activation opérationnelle. Run [46217222223](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46217222223), SHA 4bc7bdd4cabba4097bf95abf49af8d2877f01121 : 4/4 jobs SUCCESS après validation. N0 strict 11/12 (91,7 %), seule compatibilité effective hébergée reste ouverte ; calendrier, convention jours ouvrés et capacité support restent des préconditions d'activation, pas une seconde demande d'approbation.

### N1 — construction initiale et provenance

- 77a9facc09f8afde2aad5d786a7d68916b8e4814 : remplace les écrans génériques Android Compose et React par une entrée LOYABLE FR/EN, mode clair/sombre, logo source JPEG identique au blob c68a550b9b4bd52538975152b05fd55d4a0b180e, saisie identifiant/mot de passe, accès oublié, textes commerciaux non techniques. Web : adaptation de ZIPPLE session.mjs (donneur 34b53700775c1e1bd264dfdbc56913a366a88ef8), contrat /session/login, refresh, recovery, logout same-origin et no-store, rejeu via cookie serveur attendu, refus tokens dans réponse JS et app/role/expiry/identité invalides, aucun token en localStorage. Le gateway serveur n'existe pas encore ; pas de login réel. Android écran initial refuse l'entrée plutôt qu'inventer un compte local : boutons non raccordés. PWA : manifest bleu, SW cache préfixé et exclusion /session et /api ; icônes installables, précache complet et recette offline à faire. Nunito référencé CSS sans police embarquée, à compléter ; Fulfulde non livré, ne pas déclarer FR/EN/Fulfulde complet.
- Run [46217364696](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46217364696) : job Web 141204391843 SUCCESS, tests de session et build Vite et présence logo/SW constatés ; Android 141204391582 en cours au relevé, pas de preuve device ou navigateur E2E.
- e813b247b74d702ba8d5b188d7aa1da0705625b6 : extraction effective de SessionVault ZIPPLE (caee99589dca5497eee5d6ff41104c80fff521e7) sans logique split-payment, alias et prefs propres ; LocalAccessPin ZIPPLE (ba481d978b6cc513f3c6738fdfa5ca1ce844eb87) dérivé NS, espaces/alias propres ; transport natif LoyableAuth adapté de ZippleAuth (752ac6712bb6f345deb03fb7cabe992c28cf7c3d), HTTPS, refus redirections, validation app/org/member/role/expiry/sites, permission Internet et cleartext interdit, tests JUnit scope/PIN. Bibliothèques présentes, pas raccordées à la navigation/session ; coffre à lier aux identités, org et device et refresh à sérialiser comme NS avant mise en service. Aucun PIN/biométrie effectif ni auth native en service. Nouvelle campagne [46217451008](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46217451008) en cours au relevé, vérifier ce SHA avant reclassement.
- N1 reste PARTIEL : serveur auth interne/provisionnement/CGU-PC versionnées et consentement, récupération, cookies HttpOnly Secure SameSite et CSRF, JWT/isolement et révocation réels, Android session-vault et PIN/biométrie raccordés, FR/EN/Fulfulde complet, quatre espaces autorisés, profil, admin et droits, icônes PWA/précache et E2E Chromium/Android à construire/qualifier. Aucune migration, déploiement Cloudflare, APK publié, modification des autres projets ou main. Prochaine priorité : gateway Auth isolé réutilisant NAXA SERVICES après contrôle exact des contrats; pas d'identités de production ni d'accès fictif. Les tests mockés n'établissent pas la compatibilité hébergée.


## 20. N1 — calque du parcours NAXA SERVICES — 29 novembre 2026

Instruction propriétaire : « calque le modèle d'authentification de naxa service ». Cahier §37 écrit au commit 662d42f37f7da2f504fffc4072d331563a8509f6. Source NS figée au commit 6273833395a4e428b91f24d18f0058b25aed1c85 ; chemins, empreintes et séquence dans §37. Réutilisation des libellés FR/EN/ff-CM des trois strings.xml du donneur pour les écrans login/recovery/change-password, sans reprendre marque ni activités.

- 8d4c31ca4ab99412913837b821d049ea85710b22 : Android et Web reprennent le flux interne, identifiant LY, option rester connecté, récupération avec note, affichage/masquage, changement forcé du mot de passe, gate légal. Android appelle désormais un endpoint configurable via LOYABLE_AUTH_URL/LOYABLE_PUBLIC_KEY (public), action/app_code/device, HTTPS uniquement. Coffre chiffré lié member/org/device, rotation serveur attendue. Web utilise /session/* et refuse les tokens dans le JSON. Traductions communes FR/EN/Fulfulde reprises ; textes propres (erreurs/CGU etc.) et validation linguistique complète restent à traiter. Run [46217921688](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46217921688) **2/2 SUCCESS** : Android JUnit + assembleDebug, Web tests de contrat + build Vite. Aucun test UI/appareil réel ou login hébergé à ce stade.
- 469639e93bb521ed0fb7207a5c7869dff0c5bf00 : docs/loyable/qualification/n1-auth/{schema.sql,adapter.mjs,index.ts,local-test.mjs}, candidate GoTrue et REST isolée, alias privé, rate limit par identifiant, hash refresh et rotation compare-and-swap par installation, logout et récupération générique, changement du mot de passe avec vérification préalable. Sept tables et deux RPC réservées au service_role ; jamais de migration commune ou hosted. [Run 46218062334](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46218062334) lancé, local Supabase CLI 2.75.0 ; démarrage stack en cours au relevé. Test utilise comptes jetables et Auth réel si runner parvient au test ; aucune preuve de réussite prématurée. Changement de mot de passe, récupération administrateur, limitation IP/installation et race login concurrent à compléter/qualifier avant déploiement.
- 960e779a33c8c965e8ea64c0149aa7be41fb35d4 : bridge same-origin Cloudflare Pages apps/web/loyable/functions/session/[action].ts + src/session-bridge.mjs, cookies HttpOnly Secure SameSite Strict, Origin exact, réponses filtrées, refus restauration remember=no, aucun service_role côté client. Tests dédiés ; [run 46218147371](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46218147371) en cours au relevé. Pas de déploiement Pages, config endpoint non activée.
- Réserves : validation de la campagne locale et du bridge, provisioning bailleur/gestionnaire et récupération par agent avec contrôle d'identité, CGU/PC approuvées et acceptation serveur, onboarding et rôles, QR locataire, PIN/biométrie intégrés, sessions révoquées dans tous les RPC métier, parité E2E réelle et compatibilité Supabase hébergée. N1 PARTIEL, N0 strict reste 11/12. Pas de modification NS/ZIPPLE, main, données ou hébergement. Le flux ne doit jamais créer une session fictive pour afficher un écran métier.

### Relevé final de cette passe
Run 46218147371, SHA 960e779a33c8c965e8ea64c0149aa7be41fb35d4 : jobs Android 141206785761 et Web 141206785854 tous deux SUCCESS (2/2). Recettes de bridge et build Web confirmés. Run 46218062334 encore in_progress sur démarrage Supabase local au dernier contrôle ; ne pas assimiler au vert. N1 reste partiel.


## 21. Finalisation N1 — correction Auth réelle, PIN et Chromium (29 novembre 2026)

- Run 46218062334 sur 469639e93bb521ed0fb7207a5c7869dff0c5bf00 : FAILURE au test local-test.mjs:19, refresh 401 alors que login, refus inter-app et mauvais mot de passe avaient passé. Cause confirmée par la nouvelle recette : refresh opaque GoTrue de 12 caractères, validation initiale exigeait à tort au moins 20 caractères. Ne jamais interpréter la longueur comme une preuve de validité ; bornes de taille, absence d'espaces, hash, appareil, rotation atomique et vérification GoTrue demeurent nécessaires.
- Correctif c2fa0053eea969ba6438b39c4fb5071d918c7fda : validation alignée serveur, Android, coffre et bridge Web, refus renouvellement remember=no côté SQL, limitation par installation et identifiant, journal de diagnostic sans secrets (étapes et longueur uniquement), test réel élargi au changement de mot de passe. [Run 46218468747](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46218468747), job 141207767542 **SUCCESS** : journal AUTH_LOGIN_OK; opaque refresh length 12 et LOYABLE_REAL_LOCAL_AUTH_PASS. Tests réels GoTrue/REST/PostgreSQL local jetable : connexion, mauvais mot de passe, refus autre app, identité et site, renouvellement, mauvais appareil, rejeu, récupération générique, refus table privée, changement de mot de passe, refus ancien JWT au gateway, logout et refus refresh après révocation. Le changement de mot de passe est couvert par assertions avant le marqueur final ; aucun compte de production. [Run 46218468815](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46218468815) Android/Web 2/2 SUCCESS.
- 593506c7548197b5ef2ed2399ffbea13f11e764f : PIN raccordé à l'interface Android après acceptation légale serveur, enrôlement avec confirmation, saisie masquée, vérification HMAC Keystore, verrouillage progressif, portée membre/org/appareil et reverrouillage onStop. Libellés PIN FR/EN/Fulfulde repris de NAXA SERVICES. [Run 46218547609](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46218547609) 2/2 SUCCESS (Android 141208002883, Web 141208003140) : compilation et tests unitaires ; pas encore d'instrumentation réelle du PIN, ni biométrie intégrée. Réinitialisation PIN par réauthentification exacte à compléter.
- ebd0a1b796be876a5bd27273d64aebf99f26f81d : nouvelle recette Chromium responsive docs/loyable/qualification/n1-browser.mjs : FR/EN/Fulfulde, récupération, login refusé, visibilité mot de passe, changement obligatoire, gate légal, logout et absence de secrets localStorage, viewport mobile/desktop. Gateway simulé strictement dans le runner, pas de demo dans le produit. [Run 46218630374](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46218630374) en cours au dernier relevé ; attendre conclusion avant validation UI.

### Statut et reprise
N1 partiel, progrès Auth locale réel et PIN natif intégré. Pas d'activation hébergée, migration distante ou déploiement Cloudflare, aucune modification NAXA SERVICES. Reste prévu au périmètre : provisioning bailleur et membres, validation interne par agent des demandes récupération, CGU/PC complètes et acceptation serveur, biométrie opt-in et récupération PIN, onboarding/espaces par rôle, QR locataire, tests Android instrumentés et connexion UI vers gateway réel, PWA installable, qualification app-scope des services hébergés. La limitation IP de confiance et les courses concurrentes login/password/reset restent à traiter avant production. N0 strict 11/12 inchangé : succès local ne démontre pas compatibilité réelle du projet hébergé. Ne pas déclarer N1 intégralement vert.


## 22. Clôture N1 — reprise de la méthode NAXA SERVICES (29 novembre 2026)

Donneur épinglé 6273833395a4e428b91f24d18f0058b25aed1c85. Continuité NS §23.7–23.8 et Replay 46194855257, gate 46194855253 13/13 : méthode de qualification par périmètre avec GoTrue/Storage isolés, Chromium, SQL et Android, sans confondre simulation de capteur avec preuve physique. Les réserves du donneur ne sont pas des preuves LOYABLE. Le cahier historique LOYABLE L1/S1 confirme l'absence d'inscription publique : provisionnement administré, secret temporaire remis sous contrôle, changement obligatoire. Aucun OTP/e-mail sortant ni fusion d'identités.

### Construction et résultats
- 5232710dd7dae23f39c8e93d8b407c1e7e24d4c9 : adaptation des actions NS get/accept_legal_document, complete_onboarding_step, provision_member, list_recovery_requests, complete_recovery. Tables/RPC LOYABLE de test : documents approuvés par version/langue, acceptation horodatée idempotente, discovery puis tour, provisionnement owner → manager/concierge limité à l'organisation et aux sites, opérateur central explicitement autorisé, récupération avec contrôle documenté, claim atomique du reset, blocage du compte et révocation de ses appareils, audit et secret temporaire retourné une fois. Aucun service_role client, aucune inscription libre. Les documents légaux sont des fixtures uniquement dans la recette ; les textes LOYABLE définitifs à approuver et traduire, ne pas copier les CGU NS comme contrat. La création initiale d'organisation/bailleur et les écrans d'administration ne sont pas achevés. Le run 46219101912 a échoué sur délimiteurs SQL à la ligne 33, avant test métier.
- Correctif 4090c965c4c72062101858f78903cd75bf0f0c61 : rétablit les délimiteurs dollar PostgreSQL. [46219365251](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219365251), job 141210444642 **SUCCESS**. Journaux LOYABLE_REAL_LOCAL_ONBOARDING_PASS et LOYABLE_REAL_LOCAL_AUTH_PASS effectivement observés : GoTrue réel + REST/PostgreSQL jetable, gate légal sans documents approuvés, acceptation des deux documents de test, refus tour avant découverte, provisionnement et connexion gestionnaire, refus élévation support, récupération par owner autorisé, révocation et ancien mot de passe refusés. Ni UI admin ni accès support central AAL2 prouvé par ce run.
- 969ccfe5784fd08cf809db1c864718da02c69a37 : UI Android/Web légale et découverte, action bridge authentifiée, affichage des documents approuvés fournis par serveur, consentement séparé, confirmation de chaque étape serveur, orientation par rôle (coquilles d'espace initiales, pas les modules métier). Traductions FR/EN/ff-CM des nouveaux libellés à relire linguistiquement ; pas d'approbation juridique présumée. [46219237739](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219237739) **2/2 SUCCESS** (Chromium gateway simulé, build Android et JUnit).
- 83e6c9e8b5e2fe166e8ac7072e3d316a9390c789 : biométrie Android forte optionnelle API 30+, opt-in seulement après PIN, portée membre/org/appareil et session non expirée, annulation au passage arrière-plan et logout, PIN reste disponible sur matériel incompatible. [46219330473](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219330473) **2/2 SUCCESS** : JUnit politique, build Android et Chromium ; aucune preuve physique biométrique.
- e5bc0f5622f3237cb26928a5d155a2ad1e6b6075 : replay Chromium réel par serveur HTTPS loopback, certificat éphémère CI, vraie passerelle cookies et adaptateur GoTrue local, changement mot de passe gestionnaire, consentement, découverte, rôle, rechargement et logout. [46219448967](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219448967) lancé, en cours au relevé. Aucun endpoint hébergé.
- a5a7b44937ade6dd37d76f482cee665fb5ccf002 : reprise directe LocalAccessPinManagerInstrumentedTest.kt de NS blob bc3438dbd230425308f2b0b92509525e8f54c7a0, AndroidJUnitRunner, Android 15 émulateur KVM, trois recettes Keystore/persistance/changement/verrouillage/format. [46219509288](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219509288) en cours ; [46219509245](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219509245) en cours Android/Web. L'émulateur ne prouve pas un capteur physique.
- af6384a006e5d77622e4b61fb2dee7c7211a5c0c : durcissement opérateur central (support explicitement habilité, JWT vérifié puis AAL2/TOTP récent), site obligatoire pour collaborateurs provisionnés par owner. [46219578274](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219578274) lancé ; cas positif opérateur MFA à construire, pas d'activation distante. Vérifier ce candidat exact, ne pas hériter automatiquement du succès antérieur.

### Verdict sans extension
N1 progresse substantiellement ; backend local de provisionnement/récupération/acceptation/découverte vert au SHA 4090c965, UI compilée et Chromium simulé vert au SHA 83e6c9e8. Replay connecté et instrumentation en cours. Restes stricts : onboarding administrateur initial et interfaces de provisionnement/récupération, documents contractuels LOYABLE réellement approuvés (et leurs traductions), réinitialisation PIN par réauthentification même compte, preuve biométrique physique, QR/lien locataire CAP-23 sans accès tiers, PWA installable, séparation réelle des permissions métier et compatibilité hébergée. Pas de passage N1 vert intégral ni de progression N2 déclarée tant que ces preuves ne sont pas acquises. Aucun compte réel, déploiement, migration distante, modification des applications donneuses ou frais approuvés. Branche seule. Reprendre les campagnes en cours puis corriger uniquement le reste du cahier.


## 23. N1 — correction des replays, PWA, PIN et administration des comptes (29 novembre 2026)

Instruction : clôturer exclusivement LOYABLE N1, sans extension métier, par capitalisation NAXA SERVICES et qualification discriminante. HEAD de départ e2ca58f4ccb83c693ba616d2d084c3859380dc8d.

- Runs 46219448967 et 46219578274 : les assertions GoTrue/REST de login, consentement, provisioning et récupération passaient, mais le navigateur échouait à real-browser.mjs:44 (4 cookies au lieu de 0). L'écran de connexion était présenté avant la réponse de déconnexion ; rechargement concurrent susceptible d'interrompre la révocation. 87ebcf6ee3d321118d87161eb66c11a19664e553 attend la réponse serveur avant retour à la connexion ; 6466748e30a50df63d4aa41c62e43785dd66755c exige HTTP 200, quatre cookies sécurisés avant logout et zéro après logout/rechargement. Run 46219873155 SUCCESS, marqueurs LOYABLE_REAL_LOCAL_ONBOARDING_PASS, LOYABLE_REAL_LOCAL_AUTH_PASS et LOYABLE_REAL_CHROMIUM_PASS observés. Compilation Android/Web du correctif 46219860910 SUCCESS.
- Run 46219509288 SUCCESS : instrumentation Android Keystore sur émulateur (persistance, changement, lockout, format, reset interne). Ne pas extrapoler à l'appareil physique ni au parcours natif complet connecté.
- a6fd5428407f74f9d08f2982fbce513dfdd7e068 : manifest public, icônes SVG 192/512 incorporant le logo JPEG d'origine, cache shell versionné à la construction Vite, préchargement des assets et exclusion stricte de /session et /api. Run 46219980917 2/2 SUCCESS, marqueur LOYABLE_PWA_SHELL_PASS observé : manifest, icônes, vrai service worker, rechargement hors ligne du shell de connexion et absence de cache session/API. Installation sur appareils physiques et distribution non démontrées.
- fd47c9b0258a516e8ffa6bbf8c2d056853241b48 : action verify_pin_reset vérifie session/appareil et mot de passe du compte exact par GoTrue réel, limitation par compte, révocation de la session de preuve uniquement ; Android offre reset après preuve, annule biométrie opt-in et impose réenrôlement. Vérification canUseBiometric avant lancement et au callback pour interdire le contournement du lockout. Recette locale 46220071864 SUCCESS (refus mot de passe erroné, mauvais appareil, succès exact). Fondation 46220071912 Web SUCCESS, Android FAILURE sur téléchargements Maven Central kotlinx-coroutines 1.8.1 HTTP 429, pas une preuve d'erreur du code. Nouvelle campagne sur HEAD suivant lancée ; ne pas reclasser par anticipation.
- 6a0ddc169a998e64a2e5afbe70f057eb4a3036ea : administration collaborateur côté bailleur Web, noms de sites issus du scope Auth, manager/concierge uniquement, compte provisionné côté serveur, identifiant et secret temporaire affichés une fois (mémoire seule, effacement après 60 secondes, masquage/onglet caché), liste des demandes limitée au bailleur et traitement avec note de vérification. Passerelle cookie same-origin filtre les réponses ; serveur impose découverte et tour avant administration. Nouvelle recette Chromium avec vrai backend : provisioning concierge et liste récupération, succès à établir au run 46220193425 ; pas de qualification UI de la réinitialisation complète encore.
- 1027daf3d34c8e95243af73016acb95e5d7a0b7e : équivalent Android Compose du parcours bailleur, portée par sites de session, appel réel des actions, état volatile, fenêtre protégée pendant affichage du secret, effacement sur retour arrière-plan et timeout ; campagne 46220252221 et instrumentation 46220252151 à qualifier. Pas de preuve de parcours Android UI connecté à GoTrue pour ce nouvel écran.

### Relevé CI de fin de passe
- [46219873155](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219873155) : SUCCESS.
- [46219860910](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219860910) : SUCCESS.
- [46219509288](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219509288) : SUCCESS confirmé par le relevé précédent.
- [46219980917](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46219980917) : SUCCESS.
- [46220071864](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220071864) : SUCCESS.
- [46220071912](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220071912) : FAILURE.
- [46220071966](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220071966) : in_progress.
- [46220193425](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220193425) : in_progress.
- [46220193416](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220193416) : SUCCESS.
- [46220252221](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220252221) : in_progress.
- [46220252151](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220252151) : in_progress.

### Restes stricts de N1
N1 reste PARTIEL, aucune clôture fictive : qualification terminale du dernier HEAD Android/Web, recette propriétaire Web réelle et parcours de récupération UI complet, épreuves Android UI connectées, qualification opérateur central AAL2/TOTP positive et création initiale de l'organisation/bailleur, lien/entrée locataire privée révocable (CAP-23 métier intégral affecté N5 par §33 ; seul le parcours d'entrée §37 appartient à N1), contrat légal LOYABLE définitif approuvé et traductions à relire, preuve biométrique physique et raccordement hébergé avec séparation inter-applications. Les chantiers de sécurité concurrents (login/password/reset, limitation IP de confiance) restent à qualifier. N0 strict 11/12 inchangé : aucune preuve de compatibilité hébergée. Pas de N2, aucune modification des donneurs, aucun compte réel ni déploiement ou migration distante, aucun frais engagé volontairement.


## 24. N1 — correction et N2 — ouverture autorisée (29 novembre 2026)

Instruction propriétaire : « corrige N1 en t'inspirant de la facon dont naxa service l'a bouclé, corrige tous les points non vert et avance dans la construction des fonctionnalités metiers de N2 ». Périmètre N2 exclusivement CAP-31/32/33, §22–23 et §33. N1 et N2 progressent simultanément, sans transfert de données, tarifs, clés ou comptes donneurs. Source NS épinglée 6273833395a4e428b91f24d18f0058b25aed1c85 : subscription_credit_contract.ts (blob 1930a75cdf6bb3fd5b4d1152570ecf9545747901), referral_contract.ts (blob 4ef4cd845832f810c7326424128c7a76daad0833), flux administrateur de capture SMS et qualification locale. Reprise des principes d'intentions, de preuve serveur et de ledger ; seuil LOYABLE de trois, pas cinq. Le parseur SMS donneur est audité, pas encore intégré à LOYABLE.

### N1
- 46220252221 et 46220252151 SUCCESS : Android/Web et instrumentation Keystore sur candidat précédent, résolution de l'échec Maven 429 par nouvelle qualification. Le run 46220193425 avait échoué au selectOption du profil collaborateur. ba9b76623830ea36c71d09aeab07c3fe06f47315 ajoute un libellé d'accessibilité explicite ; 7710bd724831d6f6cb37b5d11a4f70c391f07536 étend le replay au compte créé, demande de récupération depuis un contexte navigateur distinct, vérification administrative, réinitialisation et disparition de la demande. 46220557311 SUCCESS, marqueurs LOYABLE_OWNER_ACCOUNTS_BROWSER_PASS et LOYABLE_REAL_CHROMIUM_PASS observés ; GoTrue/REST/PostgreSQL locaux réels.
- 76f855aaf2574fd4ef32447d0308a72ed89672b2 : actions opérateur support explicitement allowlisté, enrôlement/challenge/vérification TOTP GoTrue, rotation des jetons liée au même appareil, bootstrap transactionnel organisation + compte bailleur, note de contrôle d'identité auditée, mot de passe temporaire changé au premier accès. Le test utilise un véritable TOTP de fixture calculé localement ; exige refus AAL1/autre appareil et création sous AAL2. 46220986642 a échoué au délimiteur SQL ; 59a1a444c5500cfead1f110f8882a1ade8d61033 le corrige et 46221074932 SUCCESS confirme le DDL PostgreSQL. La campagne GoTrue complète 46221074999 reste la preuve attendue (pas de vert opérateur déduit du DDL). Aucun compte support/bailleur réel. Interface centrale de gestion MFA/bootstrap non construite. Pas de modification d'une autre application.
- Réserves N1 : résultat terminal du dernier candidat, parcours d'entrée QR/lien locataire et gestion de sa révocation, UI opérateur central, parcours Android connecté complet, biométrie physique, documents contractuels définitifs approuvés et traduits, qualification hébergée inter-applications, tests concurrence/rate limit IP de confiance. N0 strict 11/12 inchangé ; aucune migration ou activation hébergée.

### N2
- ced90f2ebf53a612b8dd18ff2afd3839e93d0fe7 : nouveau candidat SQL docs/loyable/qualification/n2/schema.sql, test.sql et workflow loyable-n2.yml. Une souscription par organisation ; quantité et révision serveur, historique des quantités, prix figé 1000 FCFA/chambre, intention idempotente, annuel 10 mensualités uniquement sur éligibilité explicite ; aucun prorata automatique, blocage des changements mid-period non arbitrés. Paiements réservés au service serveur, événement et référence uniques, montant exact, snapshot et période, contrôle d'expiration par horloge serveur, aucune grâce, renouvellement accessible ; état des annonces calculé et indépendant du retrait volontaire/occupation ; rappel préparé une fois à H-72 ; parrainage actif/révocable, attribution unique avant premier paiement, lot de trois, crédit calendaire non monétaire, aucun code actif sur compte expiré, ACL et RLS. Banc PostgreSQL 17 réel (schema auth fixture minimal, non GoTrue pour ce banc) 46220718282 puis 46220893894 et 46221074932 SUCCESS, marqueur LOYABLE_N2_POSTGRES_PASS observé au premier run. Tests de refus inter-org, annuel non autorisé, quantité concurrente, rappel idempotent, self-referral, pending, mauvais montant, rejeu, masquage/restauration, seuil trois, application unique du crédit et ACL.
- 201ac92a56356777506cbc11839d70c8123f79f2 : API billing_status/create_intent/referral_code/attach_referral après vérification JWT et appareil N1, organisation dérivée du compte, montant jamais accepté du client, lecture historique/rappels/progression. Bridge HttpOnly Web et panneau bailleur FR/EN/ff-CM. Tests intégrés réels prévus (quote 3000 sur 3 chambres de fixture, refus scope et montant client, même identifiant d'intention, pending reste inactif). Le build 46220893873 et la fondation ont échoué sur guillemet doublé ; corrigé e2581f90028d1117ec2a82c8ba275f03d91b2fc6, fondation 46221027071 SUCCESS. Correction de la propagation d'erreur asynchrone côté handler dans 76f855a. Les tests GoTrue du candidat corrigé restent à constater.
- c078a22249b6681d1fef82d35ebab7728d854e57 : écran Android Compose facturation/parrainage, accès via API authentifiée, statut serveur, historique, rappels et crédit, demande de renouvellement en attente. Campagnes fondation 46221162491 et émulateur 46221162492 lancées. Pas de preuve UI Android connectée N2 ni Chromium N2 intégral encore.
- Restes N2 : projection du vrai inventaire chambres (N4), initialisation abonnement et essai éventuel soumis à décision/qualification, raccordement du mécanisme SMS NAXA/NS sur appareil administrateur habilité et rapprochement sûr des intentions (aucun paiement réel ni API paiement ajoutée), preuve de confirmation indépendamment du client, événements remboursements/annulation compensatoire, anti-fraude doublons d'identités/coordonnées, QR/lien partageable, historique détaillé des filleuls, job de rappel et livraison notifications, application des crédits automatisée après réactivation, brancher les guards métier à toutes les futures routes/sync/marketplace, droits locataire dossier propre (N5), interfaces de renouvellement isolées et blocage effectif UI, contrôle quantité/date d'effet à arbitrer, offre annuelle conditionnelle, tests Android/Chromium réels, déploiement et raccordement hébergé. Le banc SQL qualifie les contrats, pas ces intégrations. Aucune extension vers N3–N8.

### Relevé des campagnes
- [46220252221](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220252221) : SUCCESS.
- [46220252151](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220252151) : SUCCESS.
- [46220557311](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220557311) : SUCCESS.
- [46220535719](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220535719) : SUCCESS.
- [46220718282](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220718282) : SUCCESS.
- [46220893894](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46220893894) : SUCCESS.
- [46221074932](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221074932) : SUCCESS.
- [46221074952](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221074952) : SUCCESS.
- [46221027071](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221027071) : SUCCESS.
- [46221074999](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221074999) : in_progress.
- [46221162491](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221162491) : SUCCESS.
- [46221162492](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221162492) : in_progress.

Verdict : N1 partiel en voie de qualification ; N2 construction serveur et interfaces engagée, contrat SQL isolé vert, intégration complète non démontrée. Aucune mise en production ni mutation hébergée.


## 25. N1/N2 — MFA centrale et rapprochement SMS indépendant (29 novembre 2026)
- 1380a0a2a1f4cfe070f8e955eced7868cd0ed113 : correction de l'enrôlement TOTP local (échec 46221074999, local-test.mjs ligne 58, HTTP 401), activation explicite du TOTP dans la stack CI et diagnostic par étape/statut sans secret. [46221492771](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221492771) SUCCESS, journaux LOYABLE_OPERATOR_REAL_MFA_PASS, LOYABLE_N2_REAL_AUTH_PASS et LOYABLE_REAL_CHROMIUM_PASS observés. Véritable GoTrue local, AAL2, refus AAL1/autre appareil, création initiale organisation/bailleur, refus inter-org, intention tarifée serveur, attente de confirmation. Pas de compte réel.
- 48bae8eede3bd10cae220a02af8418cf36ddc8c6 : interface support Web FR/EN/ff-CM, enrôlement/validation TOTP, rotation de cookies, formulaire organisation/bailleur avec contrôle d'identité, secret temporaire volatile. Fondation [46221562270](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221562270) SUCCESS et Auth [46221562266](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221562266) SUCCESS ; le replay ne couvre pas encore les interactions de la nouvelle interface support, uniquement l'API centrale réelle. Instrumentation [46221162492](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221162492) SUCCESS.
- 01405614297c4e301dc286b49d01cc7d275bc36a : reprise directe du parseur de crédit NS (source 6273833395a4e428b91f24d18f0058b25aed1c85) et des principes de séparation payeur/appareil bénéficiaire. Candidat N2 : déclaration référence/numéro/date, crédit indépendant lié à appareil support et session autorisés, origine/heure/format, rapprochement atomique par référence, canal, montant, payeur, fenêtre temporelle ; empreinte SHA256 sans SMS brut persistant, rejet des rejeux contradictoires, conservation d'un crédit non rapproché en attente, pas de confirmation par déclaration seule. Pas d'accès client aux RPC de crédit. Capture native bénéficiaire et qualification physique non réalisées ; autorisation d'appareil ne constitue pas une attestation matérielle de l'origine SMS. Aucun paiement réel.
- 9492651771d5c95098fd5d0976c77c5053395c8a : corrige assertion SQL « match » du run 46221671601 en séparant écriture et lecture stable d'entitlement. [46221761192](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221761192) SUCCESS PostgreSQL 17, marqueur LOYABLE_N2_POSTGRES_PASS : déclaration seule reste pending, refus mauvaise session, crédit correct, activation, rejeu identique sans double période et refus contenu contradictoire, ACL. Banc isolé, pas de preuve d'encaissement télécom.
- 1cb9a2bc8f358715f1f2c6be5bdda54f8e06e4fa : formulaire de déclaration Web et Android (référence, numéro payeur, date/heure Douala, réponse serveur), [46221729293](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221729293) SUCCESS compilation/tests fondation. [46221729328](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221729328) en cours au relevé. 56f72535e8f6fd540a7bf4521ec7ef17164f19b0 : replay Chromium N2 devis/ déclaration et maintien pending sans crédit ; [46221850033](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46221850033) en cours.
- Restes stricts N1 : entrée QR/lien locataire révocable, UI opérateur Android et recette UI centrale Web, documents juridiques définitifs et revue linguistique, biométrie physique, qualification inter-applications hébergée, concurrence/rate limiting IP. Restes N2 : réception native du SMS bénéficiaire sur appareil réellement enrôlé, essais deux opérateurs télécom, QR/lien partageable et anti-fraude complémentaire, remboursements compensatoires, orchestration rappels/notification et crédits, verrouillage UI et toutes routes métiers (contrat SQL seul ne suffit pas), données chambres réelles, arbitrage quantité en cours de période, parité et qualification hébergée. La tentative de mise en place du guard sur l'administration et l'UI a été bloquée par l'outil et n'a pas été enregistrée. Ne pas la compter comme livrée.
Verdict : N1 et N2 partiels, nouvelles validations réelles acquises. Aucun changement hors LOYABLE, aucune migration distante ni frais volontairement engagés. 


## 26. N1 — clôture ciblée : accès QR locataire et administration centrale Android (29 novembre 2026)

Instruction propriétaire : « mets les deux premiers chantiers entièrement au vert » : entrée locataire QR/lien et administration centrale Android, sans ouvrir N3/N5 et sans modifier les autres applications.

- 03763fbadc0e5fa192cb3ee511e80f2978c9c52e : écran Compose support central, enrôlement et challenge TOTP réel via adaptateur existant, vérification identité, création organisation et bailleur, traitement des récupérations, session renouvelée conservant le scope et PIN, secrets volatils masqués après 60 secondes et FLAG_SECURE. Vérification récente côté UI (9 min), serveur conserve sa vérification AAL2/TOTP de 10 min. 46222127686 SUCCESS (compilation/tests unitaires) et 46222127702 SUCCESS (instrumentation standard antérieure ; ne couvre pas intégralement les nouveaux parcours connectés). Aucune MFA imposée aux utilisateurs métier ordinaires.
- 80bf1deb691e7b07a437bb311332edcf262f3511 : entrée privée locataire nominative par identifiant + mot de passe + jeton opaque QR, une portée de site, jeton de 64 caractères aléatoires conservé uniquement sous empreinte SHA-256 dans table RLS sans droits directs, propriétaire actif seul habilité à créer/lister/révoquer/renouveler dans son organisation. Rotation/révocation atomique avec révocation des appareils et audit ; vérification côté serveur aux sessions et rotations. L'accès locataire déjà émis reste indépendant de la suspension de l'abonnement bailleur. 46222218730 SUCCESS GoTrue/REST/PostgreSQL local réel, marqueur LOYABLE_TENANT_ENTRY_PASS observé (mauvais jeton, session, suspension, révocation, renouvellement, refus opérateur non propriétaire). 46222218621 SUCCESS non-régression N2. Les données de bail/dossier/contrats/reçus relèvent de CAP-23 N5 et ne sont pas prétendues livrées par cette entrée N1.
- 6e536ec48a5e4b06e14044a6e2414dc86c7e4d28 : interface bailleur de création, sélection site, liste, révocation et rotation ; QR local généré par qrcode 1.5.4 Web / ZXing 3.5.3 Android ; secret et lien non persistés, QR sans mot de passe ni identifiant, lien fragment effacé à l'ouverture Web, saisie lien/code en natif et Web. 46222343207 SUCCESS, 46222343203 SUCCESS, 46222343334 SUCCESS ; test unitaire Android décode réellement le QR en retrouvant le lien et refuse l'hôte étranger. Le lien natif utilise le sous-domaine prévu https://loyable.naxa.cm, dont la configuration DNS/Cloudflare et l'association Android Asset Links restent à qualifier avant diffusion.
- 1c1d035fee3d0f2a0371400fa81cc5bd7d7fd2b8 : recette Chromium réelle depuis écran bailleur jusqu'à l'affichage QR et l'ouverture du compte, changement mot de passe, acceptation des deux documents de fixture, découverte, prise en main, rôle locataire, demande de révocation et rechargement. Run 46222505187 FAILURE à la sélection du bouton de révocation (sélecteur Playwright imbriqué), les étapes précédentes avaient été franchies.
- a118e34318506220b12b22c3d431db0948931923 : lien Android ACTION_VIEW, gestion de nouvelle intention et fragment sans stockage, tests Compose dédiés avec instance GoTrue locale réelle, HTTPS certifié par certificat CI explicitement approuvé dans le client de test seulement (aucune désactivation TLS), authentificateur TOTP calculé depuis seed synthétique, création bailleur, récupération, création et décodage QR, login tenant et révocation. Nouveau workflow loyable-n1-native-journeys.yml et fixture temporaire isolée ; exige deux cas non ignorés. Les tests de la campagne standard sans fixture ne sont pas comptés comme preuve native connectée. 46222696443 Android FAILURE téléchargement ZXing HTTP 429 Maven Central, pas erreur métier.
- c5a8bc89a4666f464cdbe2ac60cea7703fe1b2b8 : corrige ciblage déterministe des lignes/choix de site Web et Android. 46222770117 SUCCESS Web/Android, donc blocage Maven levé au build suivant ; 46222770276 et 46222770099 sont les qualifications discriminantes finale Web et native.

### Relevé CI
- [46222127686](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222127686) : SUCCESS.
- [46222127702](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222127702) : SUCCESS.
- [46222218730](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222218730) : SUCCESS.
- [46222218621](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222218621) : SUCCESS.
- [46222343207](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222343207) : SUCCESS.
- [46222343203](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222343203) : SUCCESS.
- [46222343334](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222343334) : SUCCESS.
- [46222505187](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222505187) : FAILURE.
- [46222696443](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222696443) : FAILURE.
- [46222770117](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222770117) : SUCCESS.
- [46222770096](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222770096) : SUCCESS.
- [46222770276](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222770276) : in_progress.
- [46222770091](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222770091) : in_progress.
- [46222770099](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46222770099) : in_progress.

### Réserves
La qualification intégrale des deux parcours sur le dernier candidat doit s'appuyer sur le succès du replay Chromium réel et de la campagne native connectée à GoTrue, non sur la seule compilation. Aucun déploiement, compte réel, changement de domaine ou frais engagé volontairement. L'association du domaine public, le scan sur téléphone physique et les textes légaux définitifs sont des réserves de mise en service. Les autres chantiers N1/N2 restent inchangés.


## 27. Orientation validée — QR locataire universel et identité personnelle (29 novembre 2026)
La décision propriétaire remplace intégralement l'ancienne entrée par QR individuel décrite en §26. Les preuves de §26 concernent l'architecture retirée et ne valent pas certification du nouveau parcours. Référence normative : cahier détaillé §39, CAP-23 et §37 actualisés ; cahier historique 06-loyable.md addendum du 29 novembre. Le QR de parrainage bailleur est distinct et n'a pas été modifié.

- 9ac6792619f00f6a1df773bfa1775e0790ec6320 : candidat SQL/GoTrue local : identité locataire dans un espace personnel distinct de toute organisation bailleur, registre ly_auth_personal_tenants, relations ly_auth_tenant_memberships avec états pending/active/declined/ended, contrainte d'unicité des relations ouvertes, RPC service_role, RLS et vérification côté serveur. Premier compte provisionné et invitation en transaction ; nouvelle relation via identifiant LY permanent, sans réinitialisation du mot de passe ni accès aux autres bailleurs. Le locataire doit accepter ; le bailleur ne termine que sa relation ; pas de révocation des sessions du compte personnel à la fin d'une relation. Les anciens jetons privés et routes de rotation/révocation QR ne font plus partie du candidat. Pas de migration distante ; aucun compte commercial à migrer n'a été identifié dans le cadre de cette qualification locale.
- 084b2bd1cd6a5871021ba86b663505c99fd9feb9 : Web et Android utilisent le même QR généré localement, URL fixe https://loyable.naxa.cm/locataire, aucune donnée personnelle dans le QR. Écrans bailleur : créer compte, inviter par identifiant, sélectionner site, lister/terminer ses rattachements. Écran locataire : lister ses rattachements, accepter/refuser/terminer. Authentification standard N1 et récupération par assistance centrale maintenues ; les interfaces ne demandent plus de jeton d'entrée individuel. Compilation Web/Android [46224330507](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224330507) SUCCESS.
- 10c7465537548724cfa89db440772c5f960edf1b : recettes réelles réécrites (identité personnelle, deux bailleurs, acceptation, invitations idempotentes, refus inter-org, fin d'une relation et maintien de l'autre, suspension, reconnexion après fin de toutes les relations). Chromium ouvre /locataire et vérifie QR identique, login, mot de passe temporaire, CGU, acceptation et fin de relation sans déconnexion. Android vérifie QR décodé, écrans Compose, session personnelle et rattachement avec GoTrue HTTPS. Ancien échec 46222770099 : parcours natif QR individuel AuthFailure ; le scénario est remplacé, pas déclaré vert par suppression du test.
- Non-régression N2 [46224191186](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224191186) SUCCESS ; N0 [46224418244](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418244) SUCCESS. Qualification finale : [46224418235](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418235) GoTrue/Chromium, [46224418242](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418242) fondation, [46224418238](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418238) appareil, [46224418265](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418265) parcours natifs connectés, en cours au relevé initial.

Réserves : N1 lie les comptes aux sites ; rattachement logement/chambre et dossier locatif effectif, contrats et droits documentaires restent CAP-23/N5. Ne pas déduire une déduplication universelle des personnes physiques sans contrôle d'identité dédié : utiliser le même identifiant lorsqu'il existe, pas une recherche publique de locataires. Le domaine public et Android Asset Links nécessitent qualification avant publication. Aucun changement tarifaire, aucun frais, aucun déploiement ou mutation hébergée. Le statut métier final dépend des nouvelles recettes, pas des anciens résultats du QR individuel.


## 28. QR d'écosystème bailleur — complément du 29 novembre 2026
Le propriétaire valide un QR propre à chaque bailleur, en complément et non en remplacement du QR universel. Cahier détaillé §39.1 et cahier historique actualisés. Les deux QR sont publics et ne constituent ni un secret, ni une authentification, ni un rattachement. Le QR bailleur est stable par organisation et dirige vers les relations du locataire authentifié avec cette organisation ; les autres relations restent accessibles depuis le QR universel ou « Voir tous mes rattachements ». Aucun nouveau compte ou rattachement automatique. QR de parrainage inchangé.
- c69fc1160172a48cb2297a86098d668b8fd67835 : candidat SQL/RLS privé ly_auth_landlord_qr, RPC service_role, génération idempotente et rotation volontaire, révocation, audit ; génération/rotation conditionnées à abonnement actif, QR existant conserve le raccourci des locataires pendant suspension sans changement des droits. Filtre serveur sur compte personnel authentifié et organisation issue du code actif, réponse neutre sans relation ou code révoqué.
- 01ccac6fd1077d4eb16e191827b0df53d75ca88c : écran bailleur Web/Android, génération, lien, PNG Web 768 px, impression Android A4 via service système et partage lien, confirmation avant rotation/révocation ; entrée /locataire?b=code, filtres et retour global. Le QR universel reste affiché. Code public sans information personnelle.
- 3b42bfd77489fd0ddcd8cf1aa5117583faf83e4e : recettes GoTrue deux bailleurs (stabilité, codes distincts, rôle refusé, focus, code invalide/révoqué, suspension et non-régression des liens), Chromium création/PNG/entrée filtrée et retour universel, Android décodage et parcours connecté.
- Preuve architecture universelle antérieure : [46224418265](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418265) SUCCESS, marqueur LOYABLE_NATIVE_REAL_JOURNEYS_PASS, deux parcours connectés non ignorés ; [46224418235](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418235) SUCCESS, [46224418242](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418242) SUCCESS, [46224418238](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224418238) SUCCESS et N0 SUCCESS. Cette preuve concerne le candidat universel précédent et ne vaut pas qualification du nouveau QR.
- Non-régression N2 [46224832866](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224832866) SUCCESS, N0 [46224832887](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224832887) SUCCESS. Nouvelles campagnes : [46224996254](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224996254) fondation, [46224996249](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224996249) GoTrue/Chromium, [46224996263](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224996263) appareil et [46224996276](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46224996276) natif connecté, en cours au lancement.
Réserves : domaine public et association Android non qualifiés en production ; impression physique à contrôler, droits logement/dossier N5 inchangés. Aucun déploiement, frais volontairement engagé ni modification hébergée.

Correctif 0faab2ff0bed14c7a8cc65e3c6fe08095f06d56b : 46224951074 FAILURE (PdfDocument non Closeable, action landlord_qr_status absente du mock Chromium). Fermeture explicite PDF, fixture mise à jour, focus relu lors des entrées. Relance : [46225130273](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46225130273) LOYABLE N0 — isolated qualification : in_progress; [46225130330](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46225130330) LOYABLE N1 — Android device qualification : in_progress; [46225130265](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46225130265) LOYABLE N1 — isolated foundation : in_progress; [46225130277](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46225130277) LOYABLE N1 — local Supabase Auth : in_progress; [46225130264](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46225130264) LOYABLE N1 — real native operator and tenant journeys : in_progress. Aucune clôture verte avant preuve des nouvelles recettes.


## 29. Sticker marketing exact approuvé — 29 novembre 2026
Cahier détaillé §39.2 et cahier historique mis à jour. Le visuel approuvé reste identique, sauf le carré QR x309/y599, 436 × 436. Modèle PNG neutralisé 1055 × 1491, empreinte e6f1ed0fe4c160428f9360e9ffbad32eab156231c2b45f8cab45be36eb6edf88. Test local avec les octets exacts : aucun pixel hors zone QR changé, deux codes distincts décodés sur PNG complet et le QR bailleur synthétique décodé après rendu PDF A4 à 150 dpi. Le code synthétique ne constitue pas un vrai bailleur.
- ea394ab6eefcb06d37dd84d30ca65c29d1c621a4 : composition locale déterministe Web Canvas et Android Bitmap/ZXing, exports PNG et PDF A4, aperçu, impression, vérification SHA-256, pas de téléchargement nu si modèle indisponible, CI dédiée vérifiant le fichier approuvé. Source partagée apps/web/loyable/public/loyable-sticker-v1.png (Android assets depuis ce répertoire). Limitation : binaire préparé dans l'espace de travail et livré dans l'archive LOYABLE_asset_sticker_GitHub.zip, transfert direct du binaire au dépôt non disponible via le connecteur. Déposer le PNG exact au chemin prévu ; ne pas le remplacer. Le gate dédié reste non vert tant que l'asset n'est pas versionné. L'exécution complète des exports Android/Web n'est pas encore qualifiée sur ce modèle en CI.
- QR bailleur précédent : 46225130277, 46225130330, 46225130264 et 46225130273 SUCCESS. 46225130265 : Android SUCCESS, Web échec assertion de liste des actions (landlord_qr_status ajoutée au mock mais non à la liste attendue) ; correction incluse dans ea394ab.
- Recettes relancées sur ea394ab : [46227246791](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227246791) LOYABLE — exact marketing sticker qualification : failure; [46227246755](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227246755) LOYABLE N1 — local Supabase Auth : in_progress; [46227246683](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227246683) LOYABLE N1 — isolated foundation : in_progress; [46227246688](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227246688) LOYABLE N1 — Android device qualification : in_progress; [46227246711](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227246711) LOYABLE N1 — real native operator and tenant journeys : in_progress; [46227246673](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46227246673) LOYABLE N0 — isolated qualification : success.
- Marketing conservé exactement ; publication commerciale conditionnée au parcours locatif N5 qualifié (déclaration/validation bailleur, quittance période soldée), domaine et impression réels. Aucun déploiement ni mutation distante.


## 30. Sticker — logos officiels et financement (29 novembre 2026)
Décisions du propriétaire : vrai logo LOYABLE bleu/orange en tête, vrai logo NAXA jaune/vert en pied droit, pas de « By », nom bailleur discret uniquement si financement bailleur vérifié. Le modèle photo initial est conservé, la dernière illustration IA n'est pas une source de logos. Norme §39.3 et cahier historique actualisés.
- Dépôt retrouvé : `apps/web/loyable/public/LOYABLE_sticker_demo_bailleur.png` blob 7e69310208de946f51d7e12fd79169378b9ffb79, vérifié identique au fichier de démonstration local (SHA-256 cd89d1d379c9a766c0a7c5d8ecddbaefbd330c23bcbfa5f373ac67405bf193c0). Copie exacte sous `loyable-sticker-v2.png` ; les fausses marques et le QR démo sont recouverts lors de la composition. Blocage du binaire §29 levé, aucun nouveau téléversement requis.
- 8b14d868566e88cc0bcb9da088a652c305a98f27 : attestation centrale MFA/AAL2, table RLS service-only et audit, nom issu de l'organisation, sans confirmation aucune signature bailleur. Aucun paiement ou prix de sticker ajouté. Écrans d'attestation central Web/Android. [46233001079](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233001079) SUCCESS, marqueur LOYABLE_STICKER_FUNDING_PASS (contrôle opérateur réel, refus bailleur, cloisonnement, passage owner/naxa). N2 [46233001106](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233001106) SUCCESS.
- 9d2642426f103b0952e65aa123a15aabc0f2bca5 : composition Web/Android avec logos originaux (LOYABLE c68a550b9b4bd52538975152b05fd55d4a0b180e, NAXA 35bcabde901a60c7e92f44e9003fb22a1e722007), texte discret conditionnel, actualisation profil, PNG/PDF et impression. Contrôle asset [46233152363](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233152363) SUCCESS.
- 690688c0afedcabebf4ee5f27a6e04f743dec78c : [46233296384](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296384) SUCCESS, LOYABLE_STICKER_PIXEL_PASS et LOYABLE_STICKER_PNG_PDF_PASS : comparaison pixels hors zones autorisées, variantes nom/générique, deux QR distincts, décodage sur PNG et PDF A4 rendu, artefacts de recette. Android : composition, comparaison du nom, décodage et export PDF/PNG dans parcours instrumenté ; résultat à confirmer.
- 7b9de7d7c9553efc39f45df8639e876976aeebd6 : correction Kotlin String nullable identifiée par 46233152385, revalidation du profil avant export Android. Campagnes : [46233374120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374120) LOYABLE N1 — real native operator and tenant journeys: in_progress; [46233374175](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374175) LOYABLE N1 — isolated foundation: in_progress; [46233374117](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374117) LOYABLE — exact marketing sticker qualification: in_progress; [46233374126](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374126) LOYABLE N1 — Android device qualification: in_progress; [46233296380](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296380) LOYABLE N1 — real native operator and tenant journeys: in_progress; [46233296345](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296345) LOYABLE N1 — Android device qualification: in_progress; [46233296360](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296360) LOYABLE N1 — local Supabase Auth: in_progress; [46233296341](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296341) LOYABLE N0 — isolated qualification: success; [46233296384](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296384) LOYABLE — exact marketing sticker qualification: success; [46233296468](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296468) LOYABLE N1 — isolated foundation: failure.
Réserves : contrôle visuel final des rendus réels par le propriétaire (logos recadrés à partir des originaux, non redessinés), qualification native finale, domaine et impression physique, parcours paiement locatif N5. Le mode de financement est une attestation manuelle contrôlée par NAXA, pas une preuve d'encaissement automatique. Le téléchargement se fait depuis le compte bailleur selon le profil validé ; export direct depuis l'administration centrale distinct non implémenté. Aucune production ou mutation Supabase hébergée.

### Relevé de clôture Android du 29 novembre
Correctif 7b9de7d : compilation Web et Android et tests unitaires SUCCESS ; recette sticker Web SUCCESS avec LOYABLE_STICKER_PIXEL_PASS et LOYABLE_STICKER_PNG_PDF_PASS. Recette Auth réelle et Chromium sur 690688c SUCCESS, y compris LOYABLE_STICKER_FUNDING_PASS. Dernier relevé : [46233374120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374120) : in_progress ; [46233374126](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374126) : in_progress ; [46233374117](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374117) : success ; [46233374175](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233374175) : success ; [46233296360](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233296360) : success (relevé précédent). Ne pas déclarer les parcours natifs verts avant leur verdict ; aucun autre chantier ouvert.


## 31. Consolidation sticker et reprise N2 — 29 novembre 2026
Le propriétaire demande l'actualisation des documents et la poursuite. Le cahier détaillé §39.2 est aligné sur §39.3 (plus de référence normative au PNG v1 ou au faux logo). La signature NAXA en bas à droite, le financement vérifié, le nom discret conditionnel, les QR universel et spécifique distincts, la photo d'origine et les exports PNG/PDF restent les décisions validées. N0 strict 11/12 : compatibilité hébergée non démontrée ; aucune clôture globale N1/N2 fictive.
- 46233374126 FAILURE : conflit de deux variables Kotlin `changed` dans RealNativeJourneysTest.kt, lignes 79/90, lors de compileDebugAndroidTestKotlin. Aucun échec de la logique de composition démontré par ce run. Correctif dce8e76cafe13ff53bd4e146da5d90c516da04db : compteur renommé changedPixels, assertions et scénarios conservés. Fondation 46233885990 SUCCESS. Ne pas assimiler compilation du produit au résultat des tests instrumentés.
- Derniers verts prouvés : sticker Web 46233374117 (pixels/photo, QR distincts, nom conditionnel, PNG/PDF décodés), fondation 46233374175, GoTrue/Chromium 46233296360, N2 PostgreSQL 46233001106. Domaine, impression physique, contrôle visuel par le propriétaire et export direct depuis administration centrale distinct restent non qualifiés/non construits selon §30.
- Reprise N2 CAP-33 : 270fd1f19f0ec1aefa0489dba12f3b26bff3f76a. Ajout du lien https://loyable.naxa.cm/parrainage?ref=LYR-… et QR de parrainage Web/Android, générés depuis le code actif fourni par le serveur, partage/copie après revalidation, masquage local à l'expiration/actualisation. Entrée /parrainage préremplit le code après authentification du bailleur et parcours légal ; aucune attribution automatique, aucun compte créé, seul le RPC ly_bill_attach décide. QR locataire et sticker inchangés. Contrat financier N2 inchangé (3 premiers paiements distincts, récompense non monétaire, refus doublons/suspension/auto-parrainage). QR déjà imprimé/copied ne peut pas être effacé à distance ; attribution serveur refusée si inactif. Test décodage ZXing et parcours Chromium ajoutés ; domaine App Links non qualifié.
- Relevé campagnes : [46233987590](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233987590) LOYABLE N0 — isolated qualification : success ; [46233987607](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233987607) LOYABLE N1 — real native operator and tenant journeys : in_progress ; [46233987604](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233987604) LOYABLE N1 — Android device qualification : in_progress ; [46233987597](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233987597) LOYABLE N1 — local Supabase Auth : in_progress ; [46233987638](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233987638) LOYABLE N1 — isolated foundation : failure ; [46233885964](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233885964) LOYABLE N1 — Android device qualification : in_progress ; [46233885965](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233885965) LOYABLE N1 — real native operator and tenant journeys : in_progress ; [46233885990](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46233885990) LOYABLE N1 — isolated foundation : success.
- Restes CAP-33 : historique détaillé filleuls, anti-fraude identité/coordonnées et annulations compensatoires, recette de bout en bout réception/lien/attribution. CAP-31/32 : raccordement capture bénéficiaire SMS réelle indépendante, notification H-72 distribuée, intégration gardes et quantité d'inventaire réelle. Aucun arbitrage essai/prorata inventé ; pas de nouveaux modules hors cahier. Qualification locale seulement ; aucun déploiement ni mutation distante.

Complément du relevé : fondation 46233987638, Web SUCCESS ; Android FAILURE au téléchargement de la dépendance existante ZXing 3.5.3 (Maven Central HTTP 429), avant compilation. Relance des seuls jobs échoués demandée et acceptée ; verdict en attente. Ne pas qualifier ce blocage réseau comme échec fonctionnel ni comme preuve verte.


## 32. N2 — consolidation CAP-31/32/33 (29 novembre 2026)
N1 sticker : 46233885964 et 46233885965 SUCCESS sur dce8e76 (recette instrumentée corrigée), 46233987607 SUCCESS sur 270fd1f (parcours natifs connectés). Fondation 46233987638 SUCCESS après relance. 46233987604 FAILURE par limitation Maven 429 sur kotlin-reflect 1.9.22 et dépendances, avant qualification. Ne pas confondre ces verdicts.
- d715dae0680d114e762d3583456c5ea2cf184524 : historique filleuls nominatif limité à l'organisation, rattachement/qualification/périodicité/état, cas ambigus nom normalisé ou payeur commun en revue sans dénier l'abonnement payé, exclusion des filleuls déjà alloués à une vague, application des crédits du parrain actif après rapprochement, registre non destructif des remboursements vérifiés et des ajustements de récompense (état review, aucun retrait rétroactif automatique). Rappel H−72 dans une boîte interne persistante scoped : préparé/présenté au propriétaire/lu explicitement, aucun double rappel à échéance identique, annulation des anciens rappels non lus. Web/Android raccordés. 46236572314 PostgreSQL SUCCESS ; 46236572289 fondation Web/Android SUCCESS ; 46236572305 Auth/Chromium SUCCESS incluant LOYABLE_N2_REAL_AUTH_PASS et LOYABLE_REFERRAL_SHARE_BROWSER_PASS. 
- 69436655eb739bd9ef896a67f5d29b3241f8cdf4 : recette avec vrais JWT GoTrue/REST, SMS synthétiques MTN et Orange sur le banc isolé, propriétaire non autorisé à confirmer, contrôle expéditeur, rapprochement et idempotence, lecture du rappel et suivi du filleul.
- 7a6f535049ee4ab1f456ad362e2c6e8aa9204016 : tests discriminants doublon nom et payeur, progression excluant les groupes déjà alloués, refus OTP/PIN côté parseur. 3773c55ca9b408147d8eeac3740a0d624191ad3f : rejeu d'un événement de paiement remboursé ne le requalifie pas ; assertion négative ajoutée.
- Dernier relevé : [46236880973](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236880973) LOYABLE N1 — local Supabase Auth: in_progress ; [46236881060](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236881060) LOYABLE N2 — PostgreSQL commercial qualification: success ; [46236881031](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236881031) LOYABLE N0 — isolated qualification: success ; [46236821612](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236821612) LOYABLE N1 — real native operator and tenant journeys: in_progress ; [46236821608](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236821608) LOYABLE N1 — local Supabase Auth: in_progress ; [46236821593](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236821593) LOYABLE N2 — PostgreSQL commercial qualification: success ; [46236821596](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236821596) LOYABLE N0 — isolated qualification: success ; [46236653335](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236653335) LOYABLE N1 — real native operator and tenant journeys: in_progress ; [46236653344](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236653344) LOYABLE N0 — isolated qualification: success ; [46236653319](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46236653319) LOYABLE N1 — local Supabase Auth: success.
- Réserves réelles : application bénéficiaire privée avec consentement explicite, réception indépendante sur téléphone habilité (donneur NS identifié : apps/android/naxa-services-beneficiary), enrôlement réel et tests téléphoniques des opérateurs non construits/qualifiés ; vérification de l'origine des SMS au-delà de la confiance accordée au terminal ; job H−72 programmé et détection rappels manqués, push/FCM et distribution effective hors connexion non qualifiés ; écran central de traitement des cas ambigus et compensation finale des récompenses déjà appliquées (ne pas inventer la déduction d'un droit consommé) ; politique de remboursement de l'entitlement payé et connecteur d'événements remboursement vérifiés ; garde globale sur tous les écrans/routes métier et sync, publication Marketplace réelle et quantité issue des chambres N4, preuve distante ; essai, prorata et conditions de parrainage à arbitrer selon cahier. Pas de clôture N2 intégrale, pas de paiement réel ni API financière, aucun déploiement/mutation hébergée. 


## 33. Reprise contradictoire CAP-08/32 — 29 novembre 2026
Relevé indépendant : 46236880973 (Auth), 46236881060 (N2 SQL), 46236881031 (N0), 46236821612 (natif) SUCCESS sur révisions antérieures. Le rappel H−72 pouvait rester visible après suspension et un organisme inactif pouvait recevoir une préparation. Correction SQL candidate : annulation des rappels non lus obsolètes, exclusion des organisations inactives, réactivation idempotente si même échéance redevient éligible. Recettes négatives ajoutées (suspension, lecture refusée, reprise, organisation inactive). Verdict CI à confirmer ; aucun vert CAP-08/32 global, aucun push FCM ni job planifié ni mutation hébergée prétendu.


## 34. Gate commun N1/N2 — 29 novembre 2026
Sur e826613 : N0 46238877607 SUCCESS ; N2 46238877619 FAILURE, log job 141270937314 : délimiteur PL/pgSQL `$` au lieu de `$$` dans la nouvelle recette. Correction sans retrait des assertions, ajout du refus de lecture d'un rappel suspendu avant rafraîchissement de la boîte. Les trois workflows N1 (fondation, appareil, parcours natifs réels) sont désormais déclenchés par modification N2, afin de qualifier un même SHA plutôt que d'agréger des résultats historiques. Donneur NAXA SERVICES ab29e110 : CapturePolicy, SmsReceiver, BeneficiaryApi inspectés ; réception indépendante, consentement, filtrage OTP/PIN et compteur de transmissions non confirmées constituent le modèle, non encore intégré côté application bénéficiaire LOYABLE. Aucun verdict vert présumé, aucune mutation hébergée.


## 35. Capitalisation NAXA / NAXA SERVICES — 29 novembre 2026
3e4c6f74 : N2 46239159806 SUCCESS et N0 46239159782 SUCCESS. N1 fondation/appareil/natif/Auth en cours au relevé. Donneur NAXA main c340b905, android/app/src/main/java/cm/naxa/app/AuthRepository.kt, préservation de session sur erreurs transitoires : adaptation Android LOYABLE, bouton de reprise, aucun accès métier sans retour serveur et vérification membre/org/appareil ; 401/403 ou réponse invalide restent bloquants. Le serveur de qualification réserve les jetons de rotation, une réponse perdue après rotation peut encore imposer une reconnexion. NAXA SERVICES ab29e110 CapturePolicy : filtre crédit/OTP/PIN déjà repris dans le parseur ; ajout d'un contrôle de montant entier FCFA et recettes discriminantes. Téléphone bénéficiaire, FCM et production restent à qualifier. Les nouvelles recettes ne sont pas réputées réussies avant CI.


## 36. Revue centrale CAP-33 et consolidation de sortie N0/N1/N2 — 29 novembre 2026
Sur c7f8e2af : N0 46239341583, N1 fondation 46239341572, N2 PostgreSQL/parseur 46239341547 SUCCESS. Ajout d'une consultation ciblée des anomalies de parrainage par identifiant bailleur, API authentifiée avec opérateur actif, MFA récent, appareil vérifié, journal d'audit, réponse minimale (pas de coordonnées ni données financières brutes). Écrans Web/Android raccordés ; tests GoTrue : refus bailleur et AAL1, succès AAL2. Pas de décision de compensation automatique, réservée à arbitrage. N0/N1/N2 restent un candidat de sortie : vérification de l'hébergement, réception opérateur sur téléphone, FCM/planification, inventaire réel et règles ouvertes restent distincts des preuves locales. Aucun déploiement ni frais. Verdicts de la nouvelle révision à relever.


## 37. Campagne bulk N0/N1/N2 — 29 novembre 2026
Le propriétaire demande l'exécution de toutes les recettes disponibles en parallèle et la poursuite de la clôture. Registre `docs/loyable/qualification/bulk-n0-n2.md` ; les sept workflows LOYABLE écoutent désormais le même fichier de déclenchement, y compris N2 et sticker souvent absents d'un push ciblé. Ajout de la recette UI native de revue parrainage (opérateur MFA, résultat réel, refus bailleur), désactivation du champ pendant requête. Sur 32022ce8 : N0 46239683340 et fondation 46239683364 SUCCESS ; autres campagnes en cours au relevé. Sur 3e4c6f74 : six workflows SUCCESS, sticker non relancé sur ce SHA. Aucun vert hébergé ou physique déduit de la CI locale.


## 38. Priorité aux interactions fonctionnelles
Sur ff806131 : 7/7 workflows SUCCESS, dont sticker 46240011781, N1 natif 46240011746 et Auth 46240011737. Extension des parcours Chromium/Android réels (voir registre bulk) ; correction des changements de canal/cadence et saisies en vol, revalidation serveur avant copie du QR bailleur. Tests supplémentaires lancés sans présumer de leur succès. Les fonctions non construites, les validations opérateurs/FCM et l'hébergement restent des écarts documentés.


## 39. Ouverture N3 simultanée — CAP-07/39
Cahier §14.1 et séquencement CAP : file locale, reçu serveur, déterminisme, séparation app/org/membre/appareil, conflits financiers sans écrasement. Donneurs inspectés : ZIPPLE apps/web/zipple/src/outbox.ts (scope, ordre, accusé), NS apps/android/naxa-services/src/main/java/cm/naxa/naxaservices/OfflineQueue.kt (Room initial, insuffisant sans scope). Première tranche réelle : registre SQL privé de reçus idempotents pour l'action existante lecture rappel H−72, identité et appareil vérifiés par N1, résultat stable, collision refusée, accès direct interdit. Correction indépendante N1/N2 : action revue parrainage manquante dans allowlists Web et projection minimale de réponse. Recettes négatives et bulk N0–N3 lancés. Les files clientes, brouillons locataires, Storage privé, conflits métier et synchronisation complète restent à raccorder ; aucune preuve hébergée. N6 reste le lot notifications globales.


## 40. Premier parcours N3 Web et correction de fixture N2
46240782299 FAILURE ligne 84 : devis Orange 503, fixture activait une période avec room_count=3/paid_rooms=0. Mise en cohérence uniquement du fixture, sans modifier le blocage métier de changement de quantité. File IndexedDB LOYABLE séparée par org/membre/appareil, événement lecture rappel et date seulement (aucun token), reçu strict, reprise manuelle, aucun affichage Lu avant accusé. Recette Chromium hors connexion/retour réseau. Android et autres événements/brouillons, protection stockage et qualification hébergée à compléter. Bulk N0–N3 relancé.


## 41. Continuité opérationnelle et file N3 Android
Registre §0 actualisé en tête, priorité sur anciennes jauges. Ajout Room dédié, sans reprise de la table legacy non scopée, reçu strict et reprise manuelle pour lecture rappel uniquement ; pas de données sensibles ou jetons dans la file. Instrumentation : doublon, scope, panne, faux reçu et abandon de session ; recette native connectée utilise le RPC N3. Verdict à confirmer. Aucun accès hébergé, aucun frais.


## 42. Relevé après lancement Android N3
Sur f21e78ae : Auth/Chromium 46241241317 SUCCESS, logs LOYABLE_N3_OFFLINE_READ_PASS, LOYABLE_BILLING_ACTIONS_PASS, LOYABLE_QR_LIFECYCLE_AND_DECLINE_PASS effectivement observés ; instrumentation 46241241340 SUCCESS. 7/8 acquis, natif 46241241352 en cours. Promotion V15/V16 sans extrapolation. Sur 50d91f9a (nouveau code Android), huit campagnes déclenchées : N0 46241710194, N1 fondation 46241710062, Auth 46241710073, instrumentation 46241710054, natif 46241710218, N2 46241710090, N3 46241710331, sticker 46241710344. Toutes en cours au relevé ; cette mise à jour documentaire n'altère aucun code et ne redéclenche pas le bulk.


## 43. N3 — corrections et brouillons privés locaux
Relevé 50d91f9a : N3 SQL 46241710331, N0 46241710194, N2 46241710090 et Android instrumenté 46241710054 SUCCESS. Web fondation/Auth/sticker 46241710062/46241710073/46241710344 échouent sur archive npm rollup-4.69.0.tgz HTTP 404. Isolation des installations CI LOYABLE et résolution Rollup épinglée dans ce banc (pas de changement global), nettoyage local conditionnel et retry apt. Natif f21e78ae 46241241352 : AuthFailure dans nouveau parcours facturation ; fixture de facturation dédiée et assertion des trois parcours obligatoires ; cause précise non confirmée par stack abrégée, verdict à relever. Brouillons locataire FR/EN/FF et pièce privée locale chiffrée (aucun envoi, pas de signalement créé), scopes et suppression ; le stockage distant et la liaison au logement restent ouverts. R06 jaune sur la tranche locale, R07 reste ouvert. Les anciens V01–V16 ne doivent pas être reconstruits. Nouvelle CI à relever.


## 44. Recettes brouillons et reprise automatique limitée
N3 : parcours Chromium réel hors réseau puis relecture après reconnexion, retrait et suppression ; contrôle de la représentation chiffrée IndexedDB ; Android test de persistance, refus rôle/type, isolation par membre, suppression ; reprise Web online et une tentative Android différée en écran actif. Correctif indentation YAML et lecture bornée de pièces Android compatible minSdk. Vérification encore en cours ; aucune preuve d'envoi ni stockage Supabase hébergé. Les trois écarts non verts ne sont pas déclarés clos sans résultat.


## 45. Correction contradictoire du parcours natif
50d91f9a 46241710218 : deuxième AuthFailure dans billingRealOwnerInteractions, pile abrégée. La fonction ly_auth_rate_limit limite effectivement le bucket installation/login à 5 tentatives sur 15 minutes. Une suite de 3 parcours cumule au moins 6 logins sur une installation. Fixture facturation distincte + installation dédiée par parcours (aucun affaiblissement production) et diagnostic HTTP explicite. Cause à confirmer par nouvelle recette. Révision 35cd59bd : 8 workflows 46242816645/46/47/49/51/52/59/61 déclenchés ; état en cours au relevé. Les deux erreurs de syntaxe YAML du commit 9b0444c7 ont été corrigées sur 35cd59bd. N3 SQL 46242705196 SUCCESS sur 9b0444c7. Ne pas reconstruire les acquis. Les preuves stockage hébergé, liaison logement et reprise de tous les événements restent ouvertes.


## 46. Vert intégral de la campagne 3f4b92c9 et clôture directe
8/8 SUCCESS : N0 46242892081, fondation 46242892088, Auth 46242892082, Android 46242892148, natif 46242892136, N2 46242892118, N3 46242892119, sticker 46242892161. Logs Auth LOYABLE_N3_OFFLINE_READ_PASS / LOYABLE_N3_PRIVATE_DRAFT_WEB_PASS ; natif trois parcours passés sans skip. Promotion des axes démontrés, aucune reconstruction. Nouveau contrat de stockage Supabase local pour staging privé du locataire rattaché, UUID, contenu immuable, contrôle MIME/signature, lectures et suppression par identité vérifiée, politiques restrictives bucket, aucune URL publique ; test réel de bytes et refus. Pas de publication ni stockage hébergé. Reprise périodique tant que l'écran autorisé reste actif et recette Web automatique sans clic. R07 reste ouvert pour preuve de cette révision, généralisation des conflits métier et intégration au logement réel N4/N5. Nouvelle campagne à vérifier. Règle utilisateur rouge→vert direct inscrite en tête.


## 47. Extension contradictoire N3 native réelle
Commit 4924868b : N0 46243668885, N2 46243668912, N3 SQL 46243668902, sticker 46243668854 SUCCESS au relevé ; Auth 46243668859, fondation 46243668907, Android 46243668853, natif 46243668849 en cours. Ajout recette native interruption transport puis retour réseau sans clic, brouillon Compose et restauration/suppression après changement d'espace, preuve XML des tests N3 non skipped. Le stockage distant refuse également les rattachements terminés. Les résultats de ces nouvelles extensions restent à relever. Aucun envoi métier, aucune mutation hébergée.


## 48. Capitalisation des preuves de stockage privé et reprise Web
Sur 4924868b, Auth 46243668859 SUCCESS, marqueurs effectivement lus LOYABLE_N3_PRIVATE_STORAGE_PASS, LOYABLE_N3_OFFLINE_READ_PASS (reprise automatique, recette sans clic), LOYABLE_N3_PRIVATE_DRAFT_WEB_PASS. N0 46243668885, N1 fondation 46243668907, N2 46243668912, N3 SQL 46243668902, sticker 46243668854 SUCCESS, Android 46243668853 et natif 46243668849 en cours au relevé. Sur 16481076, N0 46243836643, N2 46243836518, N3 SQL 46243836516, N1 fondation 46243836517 et sticker 46243836580 SUCCESS ; Auth 46243836520, instrumenté 46243836554, natif 46243836574 en cours. Preuves locales pour les trois écarts initiaux acquises sur leur tranche implémentée ; l'intégration logement, contrats et maintenance réelle relève des futurs objets métier, la production distante reste distincte. Cette mise à jour documentaire ne modifie pas le code qualifié et ne redéclenche pas la CI.


## 49. Relevé des résultats — 29 novembre 2026
4924868b : 8/8 SUCCESS, y compris natif 46243668849 (trois parcours réels, aucun skipped) et instrumentation 46243668853. 16481076 : 7/8 SUCCESS au relevé ; Auth 46243836520 confirme LOYABLE_N3_PRIVATE_STORAGE_PASS, LOYABLE_N3_OFFLINE_READ_PASS et LOYABLE_N3_PRIVATE_DRAFT_WEB_PASS ; Android 46243836554 confirme LOYABLE_N3_NATIVE_STORE_PASS (deux tests de stockage N3 explicitement exécutés sans skip). N0, N1 fondation, N2, N3 SQL et sticker SUCCESS. Dernier natif renforcé 46243836574 en cours à la dernière observation ; aucun échec de cette campagne. Conserver Y07 pour le parcours de reprise automatique et UI native jusqu'au résultat final ; ne pas reconstruire les acquis. R07 dépendances logement/maintenance et hébergement distinctes. Mise à jour documentaire sans relance de CI.


## 50. Ouverture N4 — CAP-10 à CAP-22
16481076 : 7/8 SUCCESS, dernier natif 46243836574 FAILURE (ComposeTimeoutException sur tenantUniversalAccountAndMembership, pile abrégée). Ajustement ciblé de l'attente de champ brouillon et diagnostic des libellés, aucun scénario supprimé. N4 ouvert conformément au cahier : modèle patrimoine/site/logement, bail et calendrier, échéances et paiements confirmés côté bailleur ; guard abonnement actif, droits propriétaire, anti-rejeu, intégrité et non-chevauchement. Reprise des tables sites et rattachements N1, registre quantité N2, modèle transactionnel N3 ; aucun état des lieux ni API encaissement. CAP-10/11/13/14/19/22 tranches initiales à qualifier ; CAP-12/15/16/17/18/20/21 non clos. Voir registre N4 et nouvelles recettes. Pas de déploiement hébergé.


## 51. N4 — première chaîne patrimoine/baux/loyers
Nouvelles surfaces Web et Compose, lecture/écriture via session et RPC unique transactionnel, owner uniquement en abonnement actif. Les sites N1 servent de rattachement, locataire personnel actif du site obligatoire, aucun bail simultané sur logement ou rattachement, montant d'échéance dérivé du bail, confirmation manuelle partielle et aucun dépassement. Projection quantité N2 atomique seulement si inventaire et quantité initiale concordent ; aucun écrasement de quantités antérieures. Banc N4 dédié + Chromium réel et non-régression. Les CAP non intégralement couverts restent ouverts, notamment création de bâtiments/sites, contrats, avances, déclarations locataires, quittances, relances, charges, cautions, comptabilité, commissions, calendrier complet. Aucune preuve CI nouvelle au moment de ce commit.


## 52. Correction immédiate N4 et qualification native
98afd9e3, N4 SQL 46245250861 FAILURE sur colonne label ambiguë dans list, après les transactions précédentes du test. Correction qualifiée des références label et channel, sans retrait d'assertions. Ajout fixture Android N4 distincte et quatrième parcours réel obligatoire (logement, bail, échéance, paiement partiel, solde), tags Compose et vérification de confirmation explicite. Les neuf workflows sont déclenchés par le registre bulk. Les trois erreurs du commit intermédiaire 3a42fdeb (pages non encore présentes) sont supplantées par 98afd9e3. Ne pas déclarer N4 vert avant résultats. N3 timeout locataire relancé en parallèle.


## 53. État de reprise N4 après lancement du bulk
HEAD métier 3fb10a26 ; neuf workflows déclenchés. N4 SQL 46245378192 : completed/success. N4 Chromium 46245378200 et natif 46245378179 lancés. Les modules N4 sont ouverts, pas déclarés clos. N3 natif renforcé 46243836574 FAILURE sur timeout locataire ; correction ciblée et nouvelle preuve attendue. Aucun changement hébergé ou frais. La quantité N2 est projetée atomiquement depuis un inventaire concordant, sinon rapprochement requis. Ne pas contourner la règle de renouvellement ni inventer un prorata.


## 54. Décision utilisateur : reçu officiel et arriérés
Modèle validé : blanc/noir/gris/jaune canari, composition A4 avec logos officiels, identité bailleur/locataire, logement, période, arriérés, loyer, solde avant/après, paiement, confirmation et QR permanent. Reçu après confirmation uniquement ; quittance distincte lorsque période soldée. Formats PNG et PDF, téléchargement et partage natif lorsque supporté. QR opaque ne transporte aucune donnée personnelle ; accès serveur authentifié, y compris après fin de bail ou abonnement, sous réserve de conservation légale et maintien du domaine/sauvegardes. Archive append-only transactionnelle. Aucune garantie illimitée de disponibilité hébergée. N3 dernier échec 46245378179 : crash SlotTable lors destruction activité, pas un calcul métier ; correction de durée de vie de la coroutine, relance obligatoire. N4 3fb10a26 8/9 SUCCESS dont SQL et Chromium ; parcours natif global en échec. Extension arriérés : cumul des échéances échues non soldées, aucun double report comptable. Reprise historique, avances et quittance complète restent à construire. Aucun frais ni mutation hébergée.


## 55. N4 — arriérés historiques et formats de reçu
Ajout reprise d'arriérés par bail/période antérieure, montant et référence justificative obligatoire, déduplication mois, pas de double report ; reçu immuable ne change pas après reprise. UI Web et Compose. Rendu programmatique candidat fond blanc/noir/gris/jaune canari et logos officiels réutilisés, pas encore preuve de parité pixel avec maquette. Android PNG/PDF via CreateDocument et partage système FileProvider privé ; Web via téléchargement et Web Share si disponible, sinon téléchargement. Référence QR opaque stable, vérification authentifiée à l'adresse racine ?receipt=uuid. Qualification locale seulement, pas de stockage/domaine hébergé activé. Rejeu, isolation, accès après expiration du bail/abonnement, export et recherche après navigation en recettes. Reste notamment quittance distincte, avance, allocation multi-échéances, relances et autres CAP N4. Correction N3 gestion d'état Compose hors IO et durée de vie stable du retry ; résultat natif à vérifier.


## 56. Preuves et extension des recettes reçu
91b183c4 : N4 SQL 46247754242 SUCCESS (archive transactionnelle et ACL), Auth 46247754103 SUCCESS, N0/N2/N3/fondation/sticker SUCCESS ; deux Android en cours au relevé. 36e1343f : N4 SQL 46248007569 SUCCESS (reprise d'arriérés), N3 46248007615, N0 46248007567, N2 46248007585 SUCCESS ; reste des workflows en cours. Extension de la recette native réellement connectée : lecture archive, décodage QR ZXing, PNG réel, PDF A4 ouvert, commandes partage/export visibles. Chromium ajoute import historique et invariance du reçu après import. SQL ajoute paiement total de l'échéance en présence d'arriérés ; quittance distincte encore à construire. Ces preuves nouvelles ne sont pas attribuées au candidat tant que la CI n'est pas revenue.


## 57. Relevé et capitalisation de cette passe
N4 SQL 46248163476 SUCCESS (réception finale et arriérés restants, doublons, archive stable). Auth/Chromium 46248007575 SUCCESS, logs observés LOYABLE_N4_RECEIPT_WEB_PASS et LOYABLE_N4_BROWSER_PASS : octets PNG/PDF réels, archive retrouvée via lien. Trois commits métier 91b183c4, 36e1343f, 587d5a2a. Campagne renforcée 587d5a2a : 46248163504 in_progress/pending; 46248163459 in_progress/pending; 46248163525 in_progress/pending; 46248163444 completed/success; 46248163497 completed/success; 46248163472 completed/success; 46248163476 completed/success; 46248163498 completed/success; 46248163471 completed/success. Les recettes plus larges restent à examiner ; ne pas assimiler une commande de partage visible à un partage externe réellement livré. N3 correction du crash à confirmer sur natif. Conservation des données, domaine et sauvegardes réels non déployés, aucun frais. Le reçu est généré à partir du snapshot immuable et d'une version de modèle, non à partir du solde courant. Cette révision documentaire ne déclenche pas de nouvelle CI.


## 58. N3 et N4 : baseline intégralement qualifiée et extension
587d5a2a : 9/9 SUCCESS ; quatre parcours natifs réels 46248163459, 13 tests instrumentés 46248163504, Chromium 46248163525 avec marqueurs N3 stockage/brouillon/lecture et N4 archives/ledger. N3 local implémenté clos, R07 reste dépendance logement/maintenance et hébergement. N4 extension CAP-13 échéancier généré dans les bornes du bail (aucun prorata inventé), CAP-15 quittance unique par échéance loyer soldée, distincte de reçu, même contrôle historique QR. Les anciennes dettes ne sont pas effacées par la quittance du mois. UI Web et Compose, mêmes exports. Recettes SQL ajoutées, campagne à confirmer. Aucun frais ni déploiement hébergé.


## 59. Qualification fonctionnelle échéancier/quittance
Les interactions Web et Compose sont maintenant testées de bout en bout : génération mensuelle, fin de février, refus de quittance prématurée, solde final, affichage de la quittance distincte, export PDF Web et lecture QR natif. Aucun scénario antérieur supprimé ; nouvelle campagne déclenchée. Charges, cautions, relances, comptabilité et autres CAP non encore implémentés restent ouverts.


## 60. CAP-17/18/19/22 — registres financiers et synthèse
Ajout devis et dépenses imputés au logement, références uniques et lien au devis même logement ; seuls les décaissements réels alimentent la synthèse, jamais le devis. Caution reçue, retenue et restituée : registre append-only distinct des loyers, justification, chronologie, solde non négatif ; aucune garantie commerciale ni état des lieux. Pages Web et Compose, synthèse par mois (attendu, encaissé, dépenses, trésorerie locative nette hors cautions), calendrier des échéances. Recettes SQL négatives ajoutées ; qualification UI et intégrations restant à vérifier. Le mois des encaissements est le mois de confirmation (Douala), non le mois du loyer. CAP-17/18/19/22 restent partiels tant que leurs autres exigences ne sont pas prouvées.


## 61. Recettes E2E des finances
CAP-17/18 : ajout de parcours Chromium et Android réels pour devis → dépense associée, caution reçue → restitution partielle, puis synthèse mensuelle séparant dépenses et caution. Tests SQL incluent retenue justifiée, refus dépassement et doublon, ACL. N4 SQL échéancier/quittance 46249293879 et 46249389224 SUCCESS. N3 SQL 46249293833 et 46249389204 SUCCESS. Les nouvelles campagnes finance et UI sont à relever. Ne pas présenter l'ensemble des CAP-17/18/19/22 comme clos : refacturation, pièces, rapports par propriétaire/site et calendrier complet restent ouverts.


## 62. Capitalisation du vert N3 et N4 en parallèle
Baseline 587d5a2a intégralement verte (9/9) et aucun skipped sur les quatre parcours natifs, 13 tests instrumentés ; N3 local clos et non-régression permanente, dépendances R07 documentées. 93e3d67a / 7e250bffe : SQL échéancier/quittance et Chromium réel SUCCESS (46249293879, 46249389224, 46249389298, marqueur LOYABLE_N4_SCHEDULE_QUITTANCE_BROWSER_PASS observé). 7db54eb7 : SQL devis/dépenses et cautions 46249582316 SUCCESS. 64ae4388 campagne complète : 46249683847 in_progress/pending; 46249683802 in_progress/pending; 46249683853 in_progress/pending; 46249683845 in_progress/pending; 46249683843 completed/success; 46249683858 completed/success; 46249683832 completed/success; 46249683820 completed/success; 46249683867 completed/success. Ne pas assimiler une preuve SQL à la validation UI ou production. Reste CAP-10/11/12, avances, déclarations, relances, comptabilité, commissions, approfondissements CAP-17/19/22, preuve de partage externe et hébergement. Pas de frais ni de mutation hébergée. Les nouvelles règles du rendu quittance concernent seulement la période soldée et ne suppriment pas les dettes antérieures.


## 63. Contrôle des recettes et preuve visuelle des documents
64ae4388 : 6/9 SUCCESS (N0/N1 fondation/N2/N3/N4 SQL/sticker), 46249683845 FAILURE : sélection du champ Bail exact dans Cautions (TimeoutError, real-browser.mjs:183), après devis/dépense ; 46249683847 et 46249683853 encore en cours au relevé. Correctif labels explicites des champs finance (Bail notamment), sans suppression des assertions. 7e250bff : instrumentation 46249389233 FAILURE Maven Central 429 avant tests, remplacée par succès 46249582349 sur révision suivante ; pas de changement des dépendances. Artefact Chromium des documents synthétiques générés réellement (PNG/PDF reçu et quittance), conservé 30 jours ; aucune donnée client. Ne pas confondre aperçu reconstitué et preuve du moteur officiel. N3 reste qualifié localement sur baseline 587d5a2a. Nouvelle campagne à vérifier.


## 64. Correction native N4 et relance
46249389267 et 46249582336 FAILURE : propertyRealOwnerJourney timeout 20 s, autres trois parcours passés sur 46249582336. Le test réutilisait performTextInput sur champs déjà renseignés (jour mensuel 5, dates et montants), ce qui peut concaténer les valeurs. Remplacement par performTextReplacement et diagnostics ciblés pour les sélections. Cause exacte du timeout à confirmer par la relance ; XML de test désormais lu même en échec pour localiser l'assertion. 64ae4388 instrumentation 46249683847 SUCCESS. 223ee619 : N3 46250212879 et N4 SQL 46250212927 SUCCESS. Nouvelle CI globale lancée. N3 baseline locale toujours acquise, aucun verdict N4 global avant les E2E.


## 65. Clarification visuelle quittance et résultat des relances
La quittance affiche « Arriérés hors période : Non couverts » et « Reste dû pour la période » ; elle ne prétend pas que les anciennes dettes sont nulles. Même règle Web/Android, aucune modification des montants archivés. 64ae4388 : 7/9 verts, deux E2E en échec ; 223ee619 : 6/9 verts et 3 en cours au relevé ; 4d2cb91 : N0/N2/N3/N4 SQL verts (46250421657/52/20/37) et cinq en cours. Correctifs enregistrés et relancés. Captures et fichiers d'exemple réels seront disponibles comme artefact de recette Chromium, si génération réussie ; aperçu local reconstitué ne constitue pas une preuve officielle. Aucun frais ou déploiement distant.


## 66. Preuve visuelle et finances Web qualifiées
223ee619 : Auth/Chromium 46250213016 SUCCESS après correction des labels. Logs lus : LOYABLE_N4_FINANCE_BROWSER_PASS, LOYABLE_N4_SCHEDULE_QUITTANCE_BROWSER_PASS et LOYABLE_N4_RECEIPT_WEB_PASS. Artefact [loyable-recu-quittance-fixtures](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46250213016/artifacts/15304949807) (674075 octets) créé par la recette avec quatre documents fictifs PNG/PDF et les vrais logos ; il précède la clarification des libellés quittance c8a73e2d. 4d2cb91 : 6/9 SUCCESS au dernier relevé, 3 en cours ; c8a73e2d neuf campagnes déclenchées, en cours au relevé. V29 ajouté. N3 baseline verte inchangée ; qualification native étendue N4 encore ouverte. Aucun secret, aucune donnée réelle ni frais engagés.


## 67. Reçu de caution validé par le porteur et reprise N3/N4
4d2cb91 : 9/9 SUCCESS ; c8a73e2d : 8/9 SUCCESS, native 46250554141 FAILURE exclusivement tenantUniversalAccountAndMembership : CalledFromWrongThreadException DefaultDispatcher-worker-2, N4 propertyRealOwnerJourney passé. Correction candidate dispatch Main.immediate pour callbacks tenant, brouillon et poster ; accès au flag de fenêtre sur Looper principal. Cause profonde exacte à confirmer, aucun test retiré. N4 CAP-18 : reçu uniquement sur versement reçu confirmé, identifiant opaque, snapshot immuable avec caution avant/après, exclusion du loyer, accessibilité locataire historique et bailleur après suspension. Le canal n'est pas inventé (non renseigné). PNG/PDF avec partage via moteur existant. Noms de fichiers lisibles LOYABLE_Recu/Quittance/Caution + nom locataire et logement normalisés + date de paiement Douala/période + référence technique entière ; ne pas tronquer l'identifiant. Aucun reçu de restitution/retenue ajouté, décision limitée au versement. Recettes SQL/Chromium/Android étendues, nouvelles preuves à relever. Aucun frais/mutation hébergée.


## 68. Contrôle contradictoire du reçu de caution
Le reçu de caution réutilise le moteur graphique mais ne doit pas satisfaire l'équation de dette locative. Validation Web/Android séparée : total versé = montant confirmé, aucun solde locatif ; caution détenue après = avant + versement. Correction avant résultat CI de abbf6d83. Recette des noms de fichiers des trois types. Le reçu de caution reste une archive historique, non modifiée après restitution. Nouveaux tests à relever.


## 69. Historique des justificatifs et qualification CAP-18
abbf6d83 N4 SQL 46252738472 SUCCESS ; 9a3257f2 N4 SQL 46252816463 et N3 SQL 46252816497 SUCCESS. Reçu de caution qualifié transactionnellement (unicité, accès historique, restitution sans altération), exports encore en qualification. Ajout historique paginé des justificatifs du propriétaire et du locataire (reçus, quittances, cautions) sans QR obligatoire, autorisation côté serveur, accès après fin bail/suspension, projection minimale ; aucun accès tiers ni anonyme, aucun secret. UI Web/Android et tests SQL/Chromium/API native. Ne pas déclarer CAP-18 intégralement vert avant les parcours. Aucun déploiement hébergé.


## 70. Capitalisation des résultats de caution et historique
abbf6d83 Chromium 46252738413 FAILURE sur rendu du reçu de caution (équation loyer appliquée au dépôt) ; corrigé immédiatement 9a3257f2. 46252816439 SUCCESS avec LOYABLE_N4_DEPOSIT_RECEIPT_WEB_PASS et les trois preuves antérieures finance, échéancier/quittance, reçu PNG/PDF. Artefact réel synthétique [15306857439](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46252816439/artifacts/15306857439) (991120 octets) incluant le reçu de caution PNG et PDF. 9a3257f2 : 7/9 SUCCESS, natif/instrumentation en cours au relevé. a6154655 : 46253136608 completed/success; 46253136747 completed/success; 46253136660 completed/success; 46253136616 completed/success; 46253136629 completed/success; 46253136679 in_progress/pending; 46253136595 in_progress/pending; 46253136630 in_progress/pending; 46253136644 in_progress/pending. V30/V31 capitalisés, N3 non-régression SQL verte, régression intermittente Android thread principal à vérifier. Reste N4 contrats, avances, déclarations, relances, comptabilité, commissions et autres exigences non closes. Pas de mutation hébergée. Cette mise à jour documentaire ne redéclenche pas la CI.


## 71. Reprise du 29 novembre — qualification et solde par bail
Contrôle GitHub : 9a3257f2 et a6154655 chacun 9/9 SUCCESS ; le parcours Compose/HTTPS réel 46253136595, l'instrumentation sans skip 46253136679 et Auth/Chromium 46253136644 ont terminé avec succès. V32 remplace Y09 pour ces preuves locales ; N3 local non-régression confirmée sur ces deux révisions. CAP-18 : écart UI identifié, solde global seul ; ajout du solde du bail sélectionné et filtrage de l'historique opérationnel Web/Android, désactivation restitution/retenue excédant ce solde sans affaiblir le contrôle SQL serveur. Recettes Web et natives étendues ; nouveau candidat non qualifié au moment du commit. Source de capitalisation : cahier LOYABLE CAP-10–22 et audit global du 20 novembre, NAXA compte comptable (lecture/rapprochement/export sans altération des sources), inventaire JOBLY statique de référence (726 sources attendues par script, non réexécuté ici). Ne pas importer les données ou rôles des donneurs. Priorités restantes : contrats privés CAP-12, avances CAP-13, déclarations CAP-14, relances CAP-16, reporting CAP-19 et comptabilité CAP-20, commissions CAP-21 selon règles validées. Pas de déploiement, aucune mutation hébergée ni frais approuvés.


## 72. Audit documentaire ciblé et relevé du candidat 8658b590
Inventaire des arbres Git complets (non tronqués) de FAMILLE-NAXA branche LOYABLE, FAMILLE-NAXA main et NAXA main ; lecture ciblée des référentiels LOYABLE, socle offline et notifications, Auth NS, cahiers NS/BOOTIK/ZIPPLE/COTIZ/NAXA HOTEL/NAXA SECURITY, NAXA comptable, assurance comptable, BI et assistance, et référence JOBLY. Ce n'est pas une relecture exhaustive de tous les fichiers ni une qualification des donneurs sur leurs HEAD. JOBLY : le script d'inventaire statique exige 726 sources et vérifie la provenance de l'archive ; son exécution n'a pas été reproduite dans cette passe. Aucun import brut.
- CAP-12 : reprendre stockage privé N3 et règles de pièces privées NAXA ; rattachement serveur bail/identité, contrôle octets/MIME et version immuable.
- CAP-13/14 : réutiliser idempotence N3 et confirmation humaine N4 ; COTIZ échéanciers et BOOTIK créances comme références, aucun taux d'intérêt ni validation automatique.
- CAP-16/22 : socle notification versionné, retries et rappels NS ; livraison réelle distincte de la mise en file ; aucune mise en demeure automatique.
- CAP-19/20 : NAXA BI, comptes comptables et rapprochements, ZIPPLE finance ; séparation des faits sources et écritures, mapping validé et export privé ; NAXA HOTEL référence occupation à adapter au bail longue durée.
- CAP-21 : NS et BOOTIK références multi-entités et commissions ; aucun taux ou partage de fonds inventé.
Relevé GitHub 8658b590 : 4/9 SUCCESS (N0 46254266850, N2 46254266917, N3 46254266835, N4 SQL 46254266780), 5 en cours (fondation 46254266883, Auth/Chromium 46254266842, instrumentation 46254266865, natif 46254266837, sticker 46254266832), aucun échec à ce relevé. La preuve du nouveau solde par bail reste à obtenir côté UI ; le registre historique passe de 31 verts / 3 jaunes / 10 rouges à 32 / 2 / 10 via promotion de Y09 sur a6154655, pas par anticipation du nouveau candidat. Aucun déploiement ni frais.


## 73. CAP-19/22 — rapports et calendrier par site ; correction candidate Android
8658b590 : 8/9 SUCCESS ; 46254266837 FAILURE, billingRealOwnerInteractions uniquement, trois autres parcours dont propertyRealOwnerJourney passés. Log job 141319217070 : ViewRootImpl.requestLayout depuis DefaultDispatcher-worker-1, pile Compose sans appel métier déterminant. Hypothèse thread de reprise/effets UI facturation, et non calcul N4 ni panne réseau : les trois parcours restants passent. BillingPanel force Main.immediate pour les callbacks et mutations des effets périodiques ; opérations Room et réseau restent IO. Cause précise non démontrée ; nouvelle preuve obligatoire, aucun scénario retiré. N4 : filtre site Web/Android, agrégats sur projection autorisée site→logement→bail→échéance→paiement, charges par logement, caution par bail ; mois sélectionné pour échéances, encaissements Douala, dépenses et fins de bail ; soldes/arriérés/cautions explicitement actuels et nombre distinct de logements sous bail au cours du mois (pas taux journalier). Tests SQL projection, Chromium et Compose mois/site et fins de bail. Cas de deux sites peuplés et site vide à compléter. Aucun verdict anticipé CAP-19/22, ni déploiement. Reste CAP-12/13/14/16/17/20/21 et autres tranches.


## 74. CAP-10 — édition du libellé d'un logement et recette site vide
Ajout opération rename_unit dans RPC patrimonial existant, verrou organisation et événement idempotent conservés, validation label et unicité sur site, accès UPDATE limité à la colonne label pour service_role, sans droit client ni altération des archives ou de la quantité d'abonnement. Web et Android, recettes SQL (rejeu, collision, identifiant étranger, entrée vide, stabilité reçus, droits) et parcours UI. Extension CAP-19/22 : seconde fixture site vide et contrôle zéro patrimoine/caution après changement de site, retour au site réel. Candidat à qualifier, pas de promotion avant preuves. L'édition des photos et autres attributs, contrats, avances et relances restent ouverts. Aucun déploiement.


## 75. Relevé de fin de passe et matrice N4
26a47518 : 7/9 SUCCESS, 0 échec(s), 2 en cours. LOYABLE N1 — real native operator and tenant journeys 46255369738 in_progress/pending; LOYABLE N1 — Android device qualification 46255369725 in_progress/pending; LOYABLE N0 — isolated qualification 46255369711 completed/success; LOYABLE N4 — real property rent ledger 46255369735 completed/success; LOYABLE N2 — PostgreSQL commercial qualification 46255369712 completed/success; LOYABLE N3 — isolated sync receipts 46255369734 completed/success; LOYABLE N1 — isolated foundation 46255369742 completed/success; LOYABLE — exact marketing sticker qualification 46255369804 completed/success; LOYABLE N1 — local Supabase Auth 46255369715 completed/success
99666091 : 6/9 SUCCESS, 0 échec(s), 3 en cours. LOYABLE N1 — real native operator and tenant journeys 46255609076 in_progress/pending; LOYABLE N1 — local Supabase Auth 46255609042 in_progress/pending; LOYABLE N1 — Android device qualification 46255609020 in_progress/pending; LOYABLE N2 — PostgreSQL commercial qualification 46255609081 completed/success; LOYABLE N4 — real property rent ledger 46255609149 completed/success; LOYABLE N3 — isolated sync receipts 46255609116 completed/success; LOYABLE N0 — isolated qualification 46255609102 completed/success; LOYABLE — exact marketing sticker qualification 46255609098 completed/success; LOYABLE N1 — isolated foundation 46255609025 completed/success
Preuves effectivement lues : 46255369715 Chromium LOYABLE_N4_SITE_REPORT_BROWSER_PASS et non-régression DEPOSIT_RECEIPT_WEB, ARCHIVE_HISTORY_WEB, FINANCE_BROWSER, SCHEDULE_QUITTANCE_BROWSER, RECEIPT_WEB, BROWSER. 46255609149 PostgreSQL LOYABLE_N4_PROPERTY_LEDGER_PASS (renommage, rejeu, collision événement, identifiant inconnu, libellé vide, stabilité historique et droits). Le parcours natif propertyRealOwnerJourney 8658b590 a passé malgré échec du parcours facturation ; ne pas masquer ce dernier. Ne pas promouvoir la campagne candidate avant Android et autres résultats. Registre de base 32 verts / 2 jaunes / 10 rouges inchangé : preuves de tranches supplémentaires, sans fermeture de CAP entier. La jauge de campagnes ne vaut pas conformité commerciale.

| CAP N4 | Couverture actuelle (local) | Contradictions / recettes restant à construire ou prouver |
|---|---|---|
| 10 Patrimoine | Création, quantité, renommage SQL ; UI candidate | Attributs et photos, bâtiment, doublon réel et plusieurs sites peuplés |
| 11 Locataires | Identité/rattachement N1, bail N4 | Fiche enrichie, recherche, contacts et historique |
| 12 Contrats | Stockage privé N3 réutilisable | Rattachement au bail, versions, ACL, import, export et révocation |
| 13 Échéances | Calendrier, arriérés historiques et paiement partiel | Avances, allocation multi-échéances, renouvellement/fin réelle |
| 14 Déclarations | Confirmation bailleur en caisse déclarative | Déclaration locataire, rapprochement, refus et doublon |
| 15 Justificatifs | Reçus, quittances, PDF/PNG, QR/archives | Partage externe réel, finition visuelle et accès hébergé |
| 16 Relances | Socle de rappel N2/N3 | Relance loyers impayés et journal, validation des messages, livraison |
| 17 Charges | Devis/dépenses liés | Refacturation, pièces privées, rapprochement |
| 18 Cautions | Versement, restitution, retenue, reçu, solde par bail | Pièces privées et partage externe, parcours physiques |
| 19 Pilotage | Synthèse Web par site et mois, arriérés actuels, logement sous bail | UI native, sites multiples peuplés, objectifs, vacance et rapports complets |
| 20 Comptabilité | Sources transactionnelles | Journaux, mappings validés, exports privés, rapprochements |
| 21 Commissions | Sources patrimoniales | Multi-propriétaires, règles commerciales approuvées, fonds distincts |
| 22 Calendrier | Échéances et fins de bail Web ; Android candidat | Préavis, événements complets, conflits, rappels et validation de révision |

La campagne de neuf workflows couvre le code actuellement construit (SQL PostgreSQL, Auth/Chromium Supabase local, instrumentation et parcours natifs, non-régression N0–N3). Elle ne constitue pas une recette exhaustive de fonctionnalités non encore construites. Priorité suivante : CAP-12 et CAP-14, puis CAP-13/16, sans élargissement du cahier. Aucun déploiement, migration hébergée, frais ou modification d'autre application.


## 76. Contrôle des deux campagnes et correction du sélecteur Chromium
26a47518 : 9/9 SUCCESS, y compris natif 46255369738 et instrumentation 46255369725 ; correction facturation Main.immediate qualifiée sur cette révision, sans garantie d'absence future de régression intermittente. 99666091 : 7/9 SUCCESS, natif 46255609076 en cours, Auth/Chromium 46255609042 FAILURE. Journal : Playwright strict mode violation, getByLabel('Nom du logement') résout deux champs depuis ajout de « Nouveau nom du logement ». Contradiction : erreur avant enregistrement du logement, SQL N4 46255609149 vert ; aucune preuve d'erreur métier ou d'authentification. Sélecteurs exacts création/édition, assertions conservées, neuf workflows relancés. Pas de déploiement. Registre historique inchangé en attendant qualification du nouveau HEAD métier.


## 77. CAP-11 — fiche locataire privée
Extension sur identités/adhésions N1 et baux N4 existants, sans création d'un second compte. Répertoire propriétaire uniquement : adhésions actives, anciennes adhésions ayant un bail conservées pour historique ; coordonnées masquées et écriture refusée après fin de rattachement. Champs facultatifs téléphone du locataire, nom/téléphone personne à joindre (paire cohérente), formats internationaux compacts, effacement par mise à vide ; stockage courant distinct et journal d'idempotence condensé SHA-256, pas de contact en clair dans les événements de cette opération. Aucun partage à des prestataires, aucun numéro de CNI. RLS, rôle serveur, vérification organisation/membre/appareil, interface FR/EN/Fulfulde candidate, recherche et historique des baux Web/Android. Tests positifs et négatifs SQL, Chromium et Compose ; lancement avec non-régression des lots précédents. La politique de conservation post-fin de bail et suppression physique des données reste à arbitrer/qualifier ; pas de promesse de purge. Aucun CAP déclaré vert avant preuves. Campagne f9663650 au début de passe : 6/9 vert, trois en cours. Pas de déploiement ni modification d'autre projet.


## 78. Audit contradictoire des trois échecs et relance
99666091 : natif 46255609076 SUCCESS, total 8/9, échec Chromium historique. f9663650 : Chromium 46256107849 FAILURE, journal 141324953148 : 61 sélections d'une option HTML masquée `Studio E2E` après création (preuve de présence de l'unité), attente du mauvais nœud. Cibler article visible exact pour création et renommage ; aucun affaiblissement d'assertion. Android device 46256107928 FAILURE, job 141324953215 : Maven Central HTTP 429 sur dépendances Gradle, avant instrumentation, pas échec métier. Reprise bornée de la commande seulement en cas de 429 (deux reprises maximum, 30/60 s), pas de changement des dépendances, des assertions ou des droits. Nouveau lot CAP-11 86da8156 : N4 SQL 46256538231 FAILURE, job 141326319705 : erreur de syntaxe ; fichier gonflé à 183100 caractères par remplacement JS interprétant la séquence `$'` des regex comme suffixe de source. Reconstruction depuis f9663650 avec remplacement littéral via callback, contrôle taille et unicité du DDL ; tests CAP-11 conservés. Aucun verdict vert avant nouvelle exécution. Aucun déploiement. Les campagnes précédentes restent des preuves historiques ; nouveau HEAD à qualifier intégralement.


## 79. Relevé de fin de passe — qualification CAP-11
99666091 : 8/9 SUCCESS, 1 échec(s), 0 en cours. LOYABLE N1 — Android device qualification: 46255609020 success; LOYABLE N2 — PostgreSQL commercial qualification: 46255609081 success; LOYABLE N4 — real property rent ledger: 46255609149 success; LOYABLE N3 — isolated sync receipts: 46255609116 success; LOYABLE N0 — isolated qualification: 46255609102 success; LOYABLE — exact marketing sticker qualification: 46255609098 success; LOYABLE N1 — isolated foundation: 46255609025 success; LOYABLE N1 — local Supabase Auth: 46255609042 failure; LOYABLE N1 — real native operator and tenant journeys: 46255609076 success
f9663650 : 7/9 SUCCESS, 2 échec(s), 0 en cours. LOYABLE N4 — real property rent ledger: 46256107880 success; LOYABLE — exact marketing sticker qualification: 46256107865 success; LOYABLE N0 — isolated qualification: 46256107879 success; LOYABLE N3 — isolated sync receipts: 46256107896 success; LOYABLE N2 — PostgreSQL commercial qualification: 46256107841 success; LOYABLE N1 — isolated foundation: 46256107838 success; LOYABLE N1 — local Supabase Auth: 46256107849 failure; LOYABLE N1 — Android device qualification: 46256107928 failure; LOYABLE N1 — real native operator and tenant journeys: 46256107825 success
86da8156 : 5/9 SUCCESS, 3 échec(s), 1 en cours. LOYABLE N1 — Android device qualification: 46256538205 in_progress; LOYABLE N4 — real property rent ledger: 46256538231 failure; LOYABLE N3 — isolated sync receipts: 46256538305 success; LOYABLE N0 — isolated qualification: 46256538230 success; LOYABLE N2 — PostgreSQL commercial qualification: 46256538232 success; LOYABLE — exact marketing sticker qualification: 46256538198 success; LOYABLE N1 — isolated foundation: 46256538349 success; LOYABLE N1 — real native operator and tenant journeys: 46256538338 failure; LOYABLE N1 — local Supabase Auth: 46256538362 failure
f72682c7 : 5/9 SUCCESS, 0 échec(s), 4 en cours. LOYABLE N1 — local Supabase Auth: 46256712954 in_progress; LOYABLE N1 — real native operator and tenant journeys: 46256712953 in_progress; LOYABLE N1 — Android device qualification: 46256713061 in_progress; LOYABLE N1 — isolated foundation: 46256712981 in_progress; LOYABLE N4 — real property rent ledger: 46256713034 success; LOYABLE N3 — isolated sync receipts: 46256712974 success; LOYABLE N0 — isolated qualification: 46256713016 success; LOYABLE N2 — PostgreSQL commercial qualification: 46256713037 success; LOYABLE — exact marketing sticker qualification: 46256713048 success
Preuve SQL corrigée : 46256713034 SUCCESS, log LOYABLE_N4_PROPERTY_LEDGER_PASS à 11:20:27 UTC ; assertions CAP-11 exécutées dans test.sql (save/rejeu, collision, refus d'identifiant inconnu et locataire, téléphone et paire invalides, lecture, effacement, masquage/écriture refusée après fin de rattachement, journal condensé, ACL). L'échec natif 86da8156/46256538338 est le même SQL corrompu avant démarrage des parcours, confirmé par job 141326318964, corrigé au commit f72682c7 et SQL repassé vert. Les parcours Chromium et natif de ce dernier commit restent à prouver, ne pas assimiler couverture SQL à qualification applicative. Aucun échec sur la dernière révision au relevé si les résultats ci-dessus le confirment. CAP-11 reste partiel tant que parcours applicatifs et conservation/purge ne sont pas qualifiés. Registre global 32/44 verts (72,73%), 2 jaunes, 10 rouges, inchangé. Prochaine tranche métier CAP-12 (contrats privés liés au bail) et CAP-14 (déclarations locataire), puis CAP-13/16. Pas de déploiement ou changement de projet.


## 80. Campagne f72682c7 entièrement verte et engagement bulk CAP-12/14/13/16/17/20
9/9 SUCCESS (SQL 46256713034, Chromium 46256712954, natif 46256712953, instrumentation 46256713061). CAP-11 parcours locaux qualifiés ; conservation physique post-bail et hébergement restent ouverts. Construction en six axes simultanés : métadonnées de contrat par bail (octets Storage à raccorder), déclaration locataire non confirmée puis décision bailleur avec encaissement existant et reçu, paiement atomique ventilé sur 2–24 échéances d'un bail (y compris échéances futures, pas encore solde d'avance non affecté), relances graduées en brouillon approuvé/refusé sans envoi ni mise en demeure, refacturation autorisée d'une dépense réelle liée au bail (créance distincte sans encaissement), journal de trésorerie par site/mois avec mouvements de caution distincts (pas certification comptable). Tous les nouveaux objets service-only avec RLS et ACL, idempotence, réutilisation du registre et verrou organisation. Tests SQL intégrés. À raccorder et prouver aux clients réels, pas de fermeture de six CAP. CAP-21 hors lot. Aucun déploiement.


## 81. Correction du premier échec bulk et raccordement transport
262e3001 N4 SQL 46258475820 : alias day rejeté par PostgreSQL à la création du RPC. Corrigé journal_date, sans modification des assertions. Passerelle Auth existante étendue aux opérations bulk, contrat put/get avec autorisation serveur par bail, stockage privé existant sous namespace contract-lease, validation MIME/taille, SHA-256 et revalidation avant retour des octets, inscription de version uniquement après stockage confirmé. Interdiction d'appeler les opérations internes de registre/préparation depuis le client. Les objets orphelins privés après échec d'inscription restent à traiter (pas de publication). Fixtures navigateur/natif avec identifiants locataire synthétiques et capacité de transport bornée. Prochain commit : parcours clients. Aucun déploiement.


## 82. Interface Web du bulk six axes
Écran bailleur/locataire FR/EN/Fulfulde candidat ; composants distincts, données réelles du RPC : dépôt/téléchargement/révocation contrats, déclaration locataire et décision bailleur, ventilation 2–24 échéances, relances sans envoi automatique, refacturation autorisée, journal/CSV. Pas de validation fiscale ni d'encaissement de fonds par LOYABLE. Échec SQL c0614310 46258621663 (assertion déclaration confirmation) : distinction entre retour RPC et lecture persistée en instructions séparées pour tester hypothèse de visibilité du snapshot ; diagnostic enrichi, pas de suppression de contrôle. Politique restrictive Storage appliquée au fixture natif. E2E UI et Compose à compléter immédiatement. Aucun déploiement.


## 83. Écrans natifs et recettes E2E six axes
Compose natif raccordé aux espaces propriétaire/locataire et aux mêmes RPC, sélection système PDF/image bornée 2 Mio, téléchargement via document système, déclarations, ventilation 2–24 échéances, relances, refacturation et journal CSV. Chromium ajoute véritable session bailleur/locataire, contrat privé et révocation, déclaration puis confirmation, relance, ventilation, export CSV et refus refacturation sans autorisation. Natif ajoute parcours HTTPS des mêmes contrats/déclarations/relances/allocations/journal après recettes historiques ; qualification UI Compose avancée et cas positif refacturation à compléter. Les tests existants restent. Candidats à qualifier, pas de vert anticipé.


## 84. Couverture complémentaire des six axes
SQL intermédiaire c2025f71/46258861807 SUCCESS : assertion déclaration séparée en deux instructions confirmant le diagnostic de visibilité du snapshot ; N4 53d95f93/46259081726 également SUCCESS. E2E Web et natif étendus au cas positif refacturation sur bail historique synthétique, avec confirmation et lecture de la créance, parcours Compose réel décision déclaration/relance/ventilation/refacturation/journal. Contrat : refus de recharger une version révoquée ou de réutiliser identifiant d'un autre bail/organisation ; CSV : montants négatifs numériques, neutralisation des chaînes de formule. Recettes du nouveau HEAD à vérifier. Limites : avance non affectée et renouvellement/fin effective, livraison des relances, règlement refacturation et pièces, écritures double partie/plan SYSCOHADA et fiscalité, validations de conservation/stockage, parité de partage système. Aucun vert intégral des six CAP annoncé.


## 85. Précondition manquante du parcours natif avancé
Audit statique avant verdict final : le parcours natif historique ne créait pas l'arriéré de septembre utilisé par le nouveau test ; ajout d'une importation via HTTPS après assertions d'archives historiques (80 000 FCFA, fixture synthétique), sans modification des règles métier ni suppression de test. SQL abcb45dc/46259270685 SUCCESS. Nouveau commit relance le bulk intégral.


## 86. Relevé final de passe — six axes N4
f72682c7 : 9/9 SUCCESS, 0 échec(s), 0 en cours. LOYABLE N4 — real property rent ledger: 46256713034 success; LOYABLE N3 — isolated sync receipts: 46256712974 success; LOYABLE N0 — isolated qualification: 46256713016 success; LOYABLE N2 — PostgreSQL commercial qualification: 46256713037 success; LOYABLE — exact marketing sticker qualification: 46256713048 success; LOYABLE N1 — isolated foundation: 46256712981 success; LOYABLE N1 — local Supabase Auth: 46256712954 success; LOYABLE N1 — Android device qualification: 46256713061 success; LOYABLE N1 — real native operator and tenant journeys: 46256712953 success
262e3001 : 6/9 SUCCESS, 3 échec(s), 0 en cours. LOYABLE N0 — isolated qualification: 46258475883 success; LOYABLE N3 — isolated sync receipts: 46258475774 success; LOYABLE N4 — real property rent ledger: 46258475820 failure; LOYABLE N2 — PostgreSQL commercial qualification: 46258475837 success; LOYABLE — exact marketing sticker qualification: 46258475822 success; LOYABLE N1 — isolated foundation: 46258475863 success; LOYABLE N1 — real native operator and tenant journeys: 46258475844 failure; LOYABLE N1 — local Supabase Auth: 46258475857 failure; LOYABLE N1 — Android device qualification: 46258475981 success
c0614310 : 7/9 SUCCESS, 1 échec(s), 1 en cours. LOYABLE N1 — Android device qualification: 46258622381 success; LOYABLE N1 — real native operator and tenant journeys: 46258621662 in_progress; LOYABLE N2 — PostgreSQL commercial qualification: 46258621726 success; LOYABLE N3 — isolated sync receipts: 46258621770 success; LOYABLE N4 — real property rent ledger: 46258621663 failure; LOYABLE N0 — isolated qualification: 46258621777 success; LOYABLE — exact marketing sticker qualification: 46258621687 success; LOYABLE N1 — isolated foundation: 46258621673 success; LOYABLE N1 — local Supabase Auth: 46258621679 success
c2025f71 : 8/9 SUCCESS, 0 échec(s), 1 en cours. LOYABLE N1 — real native operator and tenant journeys: 46258861765 in_progress; LOYABLE N2 — PostgreSQL commercial qualification: 46258861796 success; LOYABLE N4 — real property rent ledger: 46258861807 success; LOYABLE N0 — isolated qualification: 46258861916 success; LOYABLE N3 — isolated sync receipts: 46258861835 success; LOYABLE — exact marketing sticker qualification: 46258861785 success; LOYABLE N1 — isolated foundation: 46258861787 success; LOYABLE N1 — local Supabase Auth: 46258861856 success; LOYABLE N1 — Android device qualification: 46258861827 success
53d95f93 : 7/9 SUCCESS, 0 échec(s), 2 en cours. LOYABLE N1 — real native operator and tenant journeys: 46259081720 in_progress; LOYABLE N1 — Android device qualification: 46259081711 in_progress; LOYABLE N0 — isolated qualification: 46259081706 success; LOYABLE N2 — PostgreSQL commercial qualification: 46259081788 success; LOYABLE N3 — isolated sync receipts: 46259081736 success; LOYABLE N4 — real property rent ledger: 46259081726 success; LOYABLE N1 — isolated foundation: 46259081785 success; LOYABLE — exact marketing sticker qualification: 46259081724 success; LOYABLE N1 — local Supabase Auth: 46259081727 success
abcb45dc : 6/9 SUCCESS, 0 échec(s), 3 en cours. LOYABLE N1 — real native operator and tenant journeys: 46259270647 in_progress; LOYABLE — exact marketing sticker qualification: 46259270692 success; LOYABLE N1 — local Supabase Auth: 46259270645 in_progress; LOYABLE N0 — isolated qualification: 46259270706 success; LOYABLE N1 — Android device qualification: 46259270650 in_progress; LOYABLE N3 — isolated sync receipts: 46259270651 success; LOYABLE N4 — real property rent ledger: 46259270685 success; LOYABLE N2 — PostgreSQL commercial qualification: 46259270658 success; LOYABLE N1 — isolated foundation: 46259270638 success
15fe5e23 : 4/9 SUCCESS, 0 échec(s), 5 en cours. LOYABLE N1 — real native operator and tenant journeys: 46259384743 in_progress; LOYABLE — exact marketing sticker qualification: 46259384754 in_progress; LOYABLE N1 — Android device qualification: 46259384729 in_progress; LOYABLE N1 — local Supabase Auth: 46259384726 in_progress; LOYABLE N1 — isolated foundation: 46259384732 in_progress; LOYABLE N0 — isolated qualification: 46259384722 success; LOYABLE N2 — PostgreSQL commercial qualification: 46259384745 success; LOYABLE N4 — real property rent ledger: 46259384740 success; LOYABLE N3 — isolated sync receipts: 46259384739 success
Preuve Chromium 53d95f93 run 46259081727 SUCCESS : LOYABLE_N4_CONTRACT_E2E_PASS, DECLARATION_E2E_PASS, REMINDER_E2E_PASS, ALLOCATION_E2E_PASS, REBILL_DENIAL_E2E_PASS, ACCOUNTING_E2E_PASS, et marqueurs historiques. SQL 46258861807, 46259081726, 46259270685 SUCCESS sur six axes. Cas positif refacturation et interactions Compose renforcées ajoutés abcb45dc, fixture arriéré native 15fe5e23 ; derniers workflows en cours, aucun verdict présumé. Couverture de construction 6/6 axes engagés, 6/6 avec SQL sur la version intermédiaire, 6/6 avec au moins un scénario Chromium (refacturation négative uniquement sur preuve déjà lue). Ne pas confondre cette mesure avec conformité intégrale : CAP-12 conservation/partage et qualification hébergée, CAP-13 avance non affectée/renouvellement/fin effective, CAP-14 pièce de preuve et arbitrage complet, CAP-16 livraison et journal d'envoi, CAP-17 règlement/refacturation et pièces, CAP-20 plan comptable et double partie/fiscalité restent à développer et prouver. Registre historique 32 verts / 2 jaunes / 10 rouges conservé, pas de promotion intégrale arbitraire. CAP-21 exclu de ce bulk. Aucune migration hébergée, aucun déploiement, aucune autre application modifiée, aucun achat de capacité CI.


## 87. Audit des trois échecs natifs, correction ciblée
53d95f93/46259081720 : NoSuchElementException, arriéré absent de fixture, correction déjà introduite 15fe5e23. abcb45dc/46259270647 : Maven Central HTTP 429 avant compilation (kotlin-reflect/stdlib/plugin), aucun test exécuté, pas défaut métier. 15fe5e23/46259384743 : propertyRealOwnerJourney seul rouge, trois autres parcours réussis ; log 141335312606, ligne 140, tag advanced-choice-Dépense réelle-UUID absent au moment du scroll. API avait retourné la dépense et les étapes déclaration/relance/ventilation antérieures avaient franchi leurs assertions ; Chromium refacturation et SQL verts. Hypothèses classées : forte plausibilité course rafraîchissement/semantics Compose, possible dépendance fragile à libellé localisé, faible plausibilité absence de dépense en base ; aucune probabilité chiffrée non mesurée. Correction tag stable expense et attente explicite (20 s) de nœud unique dépense/bail, pas de suppression d'assertion. Maven précompilation réessayée uniquement sur 429 (maximum 2 reprises), jamais répétition automatique de parcours avec mutations. Relance neuf workflows. Registre global inchangé avant résultats.


## 88. Compléments métiers N4 — relances, refacturation, comptabilité
CAP-16 publication manuelle dans espace locataire et accusé de lecture réel (aucun SMS/FCM prétendu), uniquement après approbation et solde inchangé, adhésion active, journal immuable. CAP-17 encaissement réel manuel partiel/total de créance refacturée, solde contrôlé, visibilité limitée, références inter-registres protégées, distinct du loyer et cautions, aucune quittance de loyer générée. CAP-20 projection interne versionnée débit/crédit avec montant identique par mouvement de trésorerie (caution retenue en compte de transition, pas de qualification fiscale), pas de plan SYSCOHADA homologué. Recettes SQL et transport ; écrans et E2E à étendre. Aucun déploiement.


## 89. Raccordement Web et Android des compléments CAP-16/17/20
Relance et règlement via interfaces bailleur, relance publiée/lecture et solde de charge via espace locataire, export enrichi des comptes internes et montant. Tests Chromium publication/lecture via deux sessions, règlement partiel 4000 sur 10000 et solde 6000 visible locataire ; Android mêmes interactions bailleur et lecture/contrôle locataire par HTTPS. Pas de SMS/FCM, pas de reçu fiscal, pas de partage externe automatique. Six axes précédents et CAP-11 restent dans non-régression. Aucune qualification anticipée.


## 91. Audit natif après compléments de relance/règlement
86e2c7b8/46260647427 et c0ca6e57/46260846215 : attente 20 s du sélecteur dépense/bail ligne 140, hypothèse de simple retard réfutée sur deux exécutions. 68dab2dc/46260981200, job 141340363941 : parcours franchit la création refacturation et le choix de charge, puis performScrollTo échoue car deux nœuds portent Confirmer le règlement de charge (case + bouton). Cause immédiate certaine, pas défaut de transaction démontré. Correction ciblée tag stable advanced-settle-submit, assertion bouton activé, clic et solde conservés. Ne pas présenter ancienne cause de sélection comme définitivement résolue. Trois autres parcours natifs réussis. SQL 46260981284 et Chromium 46260981216 SUCCESS, marqueurs REMINDER_DELIVERY_E2E_PASS, REBILL_E2E_PASS, REBILL_SETTLEMENT_E2E_PASS, ACCOUNTING_E2E_PASS ainsi que les précédents. Les trois révisions 8/9. Relance des neuf workflows, aucun achat ni déploiement.


## 92. CAP-13 avance non affectée — socle transactionnel
Réception manuelle confirmée, réserve par bail, affectation ultérieure avec contrôle de solde, échéance du même bail et verrou partagé. Rejeu idempotent ; référence d'origine réservée entre registres ; reçu/quittance d'affectation identifie absence de nouvel encaissement. Projection trésorerie compte l'avance à réception et pas à affectation, journal interne débit/crédit distingue transfert de dette. Tests SQL positifs/négatifs et intégration transport, écrans à raccorder. Remboursement, reçu autonome de réception d'avance, renouvellement/clôture de bail restent à traiter. Aucun déploiement.


## 93. CAP-13 interface et interactions réelles
Écran dédié avances non affectées FR/EN/Fulfulde candidat, création réservée bailleur, confirmation explicite, sélection d'une échéance du même bail et validation des limites, solde locataire en lecture seule. Recettes Chromium et Compose sur réception 15000, affectation 5000, solde 10000 ; Chromium vérifie aussi solde loyer réduit de 5000. Les preuves SQL, rendu reçu et rapport sont dans le commit précédent ; aucune promotion avant CI. Aucun déploiement.


## 94. CAP-14 justificatifs privés et motif de décision
Réutilisation Storage N3 sous namespace proof-déclaration, une pièce immuable par déclaration encore en attente (choix conservateur de version initiale), PDF/JPEG/PNG max 2 Mio, accès locataire rattaché et bailleur propriétaire, intégrité SHA-256 contrôlée, opérations internes non exposées au client. Déposer la pièce n'a aucun effet sur le loyer ; seul le bailleur confirme/rejette avec motif communiqué. Web et Compose : dépôt, téléchargement, motif ; recettes SQL absence encaissement, rejeu, refus propriétaire upload et accès hors appareil, refus écrasement, rejet ; Chromium dépôt locataire et téléchargement octets bailleur, natif HTTPS idem. Objet privé orphelin possible si inscription échoue ; purge/stockage hébergé non qualifiés. Sélecteur fichier natif pas encore automatisé. Aucun déploiement.


## 95. Relevé de fin de passe — CAP-13/14, reprise natif
bab90e8c : 8/9 SUCCESS, 0 échec(s), 1 en cours. LOYABLE N1 — real native operator and tenant journeys: 46262243543 in_progress; LOYABLE N4 — real property rent ledger: 46262243538 success; LOYABLE N3 — isolated sync receipts: 46262243502 success; LOYABLE N0 — isolated qualification: 46262243550 success; LOYABLE N2 — PostgreSQL commercial qualification: 46262243527 success; LOYABLE — exact marketing sticker qualification: 46262243546 success; LOYABLE N1 — isolated foundation: 46262243600 success; LOYABLE N1 — local Supabase Auth: 46262243500 success; LOYABLE N1 — Android device qualification: 46262243545 success
2858b353 : 7/9 SUCCESS, 0 échec(s), 2 en cours. LOYABLE N2 — PostgreSQL commercial qualification: 46262411063 success; LOYABLE N1 — Android device qualification: 46262411061 in_progress; LOYABLE N1 — real native operator and tenant journeys: 46262411029 in_progress; LOYABLE N4 — real property rent ledger: 46262411053 success; LOYABLE N0 — isolated qualification: 46262410993 success; LOYABLE N3 — isolated sync receipts: 46262411054 success; LOYABLE — exact marketing sticker qualification: 46262410989 success; LOYABLE N1 — isolated foundation: 46262411020 success; LOYABLE N1 — local Supabase Auth: 46262411075 success
677fc57c : 7/9 SUCCESS, 0 échec(s), 2 en cours. LOYABLE N1 — Android device qualification: 46262551887 in_progress; LOYABLE N1 — real native operator and tenant journeys: 46262552001 in_progress; LOYABLE N3 — isolated sync receipts: 46262551884 success; LOYABLE N4 — real property rent ledger: 46262551906 success; LOYABLE N0 — isolated qualification: 46262551920 success; LOYABLE N2 — PostgreSQL commercial qualification: 46262551976 success; LOYABLE N1 — isolated foundation: 46262551849 success; LOYABLE — exact marketing sticker qualification: 46262552002 success; LOYABLE N1 — local Supabase Auth: 46262551945 success
bc7e6e28 : 5/9 SUCCESS, 0 échec(s), 4 en cours. LOYABLE N1 — isolated foundation: 46262830906 in_progress; LOYABLE N1 — local Supabase Auth: 46262830895 in_progress; LOYABLE N1 — real native operator and tenant journeys: 46262830884 in_progress; LOYABLE N1 — Android device qualification: 46262830930 in_progress; LOYABLE N0 — isolated qualification: 46262830936 success; LOYABLE N4 — real property rent ledger: 46262831032 success; LOYABLE N3 — isolated sync receipts: 46262830879 success; LOYABLE N2 — PostgreSQL commercial qualification: 46262830872 success; LOYABLE — exact marketing sticker qualification: 46262830909 success
Preuve précédente 68dab2dc/46260981216 : REMINDER_DELIVERY_E2E_PASS, REBILL_E2E_PASS, REBILL_SETTLEMENT_E2E_PASS, ACCOUNTING_E2E_PASS. Nouvelle preuve 677fc57c/46262551945 SUCCESS, ADVANCE_E2E_PASS (15000 reçus, 5000 affectés, 10000 restants visibles locataire), non-régression des marqueurs historiques. SQL CAP-13 46262411053 et 46262551906 SUCCESS ; SQL CAP-14 preuve privée/rejet 46262831032 SUCCESS, LOYABLE_N4_PROPERTY_LEDGER_PASS. Dernier code bc7e6e28 ; preuves applicatives du dernier commit à vérifier, notamment natif, aucun vert anticipé. 36 workflows lancés dans cette passe (quatre campagnes). Registre global historique 32/44 (72,73%) conservé jusqu'à revue de correspondance exacte des critères et preuves natives ; progression mesurable des sous-scénarios Web et SQL. Limites restantes : CAP-12 rétention/purge, partage sécurisé et hébergement ; CAP-13 reçu autonome d'avance, remboursement, renouvellement/clôture ; CAP-14 sélection fichier système native et hébergement ; CAP-16 push/WhatsApp et preuve de livraison externe (in-app validé) ; CAP-17 règlement complet, justificatifs et reçu distinct ; CAP-20 plan comptable homologué, rapprochement, fiscalité ; CAP-21 multi-propriétaires/commission sans formule inventée ; CAP-22 préavis, événements, conflits et fin effective ; CAP-10/11/15/18/19 restent à revoir contre critères d'origine. Pas de migration hébergée, pas de modification des autres applications, pas de déploiement ni frais supplémentaires.


## 96. Audit CAP-14 Chromium et confirmation du vert natif antérieur
bab90e8c, 2858b353 et 677fc57c : chacun 9/9 SUCCESS, dont parcours natifs 46262243543, 46262411029, 46262552001. bc7e6e28 : 7 verts, natif en cours au relevé initial, Chromium 46262830895 FAILURE job 141346125687, timeout sur résumé exact WEB-DECL-01 après ajout des contrôles de pièce. Hypothèse forte : nœud article agrège le texte des nouveaux enfants (file input/bouton), donc recherche exacte ne correspond plus. Hypothèse concurrente : déclaration non persistée, moins probable au vu SQL vert mais non exclue par le seul log. Correction : paragraphe distinct pour statut et assertion indépendante pending via session propriétaire ; aucun timeout augmenté, aucun test retiré. Relance globale. Aucun changement hors cahier, aucun déploiement.


## 97. CAP-13/22 — préavis, fin effective et renouvellement
Conformément aux CAP-13 et CAP-22 du cahier : registre append-only préavis (date et fin proposée, sans effet automatique), clôture explicite uniquement après terme contractuel écoulé, maintien dettes/archives et blocage nouvelles échéances ; renouvellement explicite par nouveau bail contigu, même loyer et mêmes contrôles de conflit/adhésion que création existante. Pas de règle de préavis légal ou révision automatique inventée, pas de résiliation anticipée automatisée. SQL RLS/ACL et transport ; tests replay, droits, bornes, conflit de renouvellement, lecture locataire. Interfaces/calendrier à raccorder. Aucun déploiement.


## 98. CAP-13/22 interfaces et parcours E2E
Calendrier jour/mois, dates du bail, échéances et préavis, accès bailleur/locataire borné au périmètre. Interface bailleur consigne préavis et clôture effective avec motif, renouvelle explicitement au loyer inchangé, sans règle de révision ni résiliation anticipée. Recettes navigateur et Compose sur bail synthétique juin, préavis 10 juin, fin 30 juin et renouvellement juillet ; lecture locataire et filtre jour. Aucun statut vert anticipé, aucun déploiement.


## 99. Retour intermittent natif — audit et correction de synchronisation
bc7e6e28/46262830884, job 141346125916 : propertyRealOwnerJourney timeout ligne 141, trois autres parcours verts ; la ligne comporte plusieurs attentes, impossible d'attribuer précisément au seul tag dépense. Le parcours avait franchi upload/lecture justificatif HTTPS, déclaration, relance, ventilation et avance. Trois campagnes précédentes vertes écartent un défaut systématique. Contradiction : attendre plus longtemps le choix ne répare pas un clic sur onglet désactivé lors d'un rafraîchissement asynchrone ; helper click ne contrôlait pas enabled. Hypothèse forte de course, non prouvée jusqu'au replay. Tags stables refresh/tab, attente enabled avant/après actualisation, assertion absence erreur, choix contrôlés séparément avec nom de tag dans diagnostic, aucune assertion métier supprimée. Préavis : assertion persistance et événement calendrier plutôt que texte de champ. Relance neuf workflows.


## 100. Qualification supplémentaire CAP-17 et CAP-13/22
CAP-17 : règlement du solde 6000 après 4000 sur créance 10000, refus dépassement 6001, solde zéro bailleur/locataire et refus règlement supplémentaire. CAP-13/22 : conflit de renouvellement couvrant bail existant, refus et absence de nouveau bail ou lien de renouvellement après rollback. Recettes SQL/Chromium, interactions Compose règlement final. Pas de nouvelle règle commerciale. Correction CAP-14 0c73095b Chromium 46263477688 SUCCESS, SQL cycle bail 458f0984/46263604221 et 8c5f840d/46263772000 SUCCESS. Aucun déploiement.


## 101. Relevé de fin de passe CAP-13/14/17/22
0c73095b : 8/9 SUCCESS, 0 échec(s), 1 en cours. LOYABLE N1 — real native operator and tenant journeys: 46263477665 in_progress; LOYABLE N2 — PostgreSQL commercial qualification: 46263477648 success; LOYABLE N3 — isolated sync receipts: 46263477708 success; LOYABLE N4 — real property rent ledger: 46263477650 success; LOYABLE N0 — isolated qualification: 46263477658 success; LOYABLE — exact marketing sticker qualification: 46263477675 success; LOYABLE N1 — isolated foundation: 46263477652 success; LOYABLE N1 — local Supabase Auth: 46263477688 success; LOYABLE N1 — Android device qualification: 46263477687 success
458f0984 : 8/9 SUCCESS, 0 échec(s), 1 en cours. LOYABLE N1 — real native operator and tenant journeys: 46263604220 in_progress; LOYABLE N4 — real property rent ledger: 46263604221 success; LOYABLE N3 — isolated sync receipts: 46263604197 success; LOYABLE N2 — PostgreSQL commercial qualification: 46263604215 success; LOYABLE N0 — isolated qualification: 46263604210 success; LOYABLE — exact marketing sticker qualification: 46263604190 success; LOYABLE N1 — isolated foundation: 46263604229 success; LOYABLE N1 — local Supabase Auth: 46263604225 success; LOYABLE N1 — Android device qualification: 46263604234 success
8c5f840d : 7/9 SUCCESS, 0 échec(s), 2 en cours. LOYABLE N1 — real native operator and tenant journeys: 46263772223 in_progress; LOYABLE N1 — Android device qualification: 46263772018 in_progress; LOYABLE N2 — PostgreSQL commercial qualification: 46263771974 success; LOYABLE N0 — isolated qualification: 46263771977 success; LOYABLE N4 — real property rent ledger: 46263772000 success; LOYABLE N3 — isolated sync receipts: 46263772032 success; LOYABLE — exact marketing sticker qualification: 46263772068 success; LOYABLE N1 — isolated foundation: 46263772014 success; LOYABLE N1 — local Supabase Auth: 46263772025 success
34caf777 : 6/9 SUCCESS, 0 échec(s), 3 en cours. LOYABLE N4 — real property rent ledger: 46263914842 success; LOYABLE N0 — isolated qualification: 46263914784 success; LOYABLE N2 — PostgreSQL commercial qualification: 46263914765 success; LOYABLE — exact marketing sticker qualification: 46263914760 success; LOYABLE N1 — local Supabase Auth: 46263914831 in_progress; LOYABLE N1 — Android device qualification: 46263914921 in_progress; LOYABLE N1 — real native operator and tenant journeys: 46263914812 in_progress; LOYABLE N3 — isolated sync receipts: 46263914798 success; LOYABLE N1 — isolated foundation: 46263914788 success
9bbd77b4 : 4/9 SUCCESS, 0 échec(s), 5 en cours. LOYABLE N1 — local Supabase Auth: 46264079803 in_progress; LOYABLE N1 — Android device qualification: 46264079854 in_progress; LOYABLE N1 — real native operator and tenant journeys: 46264079821 in_progress; LOYABLE — exact marketing sticker qualification: 46264079856 in_progress; LOYABLE N1 — isolated foundation: 46264079896 in_progress; LOYABLE N0 — isolated qualification: 46264079852 success; LOYABLE N4 — real property rent ledger: 46264079984 success; LOYABLE N3 — isolated sync receipts: 46264079873 success; LOYABLE N2 — PostgreSQL commercial qualification: 46264079931 success
Preuves : 0c73095b/46263477688 LOYABLE_N4_DECLARATION_PROOF_E2E_PASS et BROWSER_PASS ; 458f0984/46263604221 et 8c5f840d/46263772000 SQL verts, 8c5f840d/46263772025 LOYABLE_N4_LEASE_CALENDAR_E2E_PASS et DECLARATION_PROOF_E2E_PASS. Le précédent timeout natif bc7e6e28 a été audité et correctif de synchronisation 34caf777 lancé, résultat encore attendu. 45 workflows relancés (5 campagnes), nouveaux cas SQL/Web/Compose de règlement intégral et conflit de renouvellement à qualifier. Registre historique 32/44 verts (72,73%) non promu sans correspondance complète des critères et preuve native. Progression de sous-scénarios : CAP-14 justificatif privé E2E Web validé ; CAP-13/22 préavis, clôture naturelle et renouvellement à loyer inchangé SQL+Web validés ; CAP-17 règlement total et cas excès ajoutés. Restent notamment CAP-12 partage/conservation/hébergement ; CAP-13 reçu autonome d'avance et remboursement ; CAP-14 sélecteur natif/stockage hébergé ; CAP-16 livraison externe ; CAP-17 pièces et reçu distinct ; CAP-20 plan et rapprochement ; CAP-21 multi-propriétaires/commission selon règles validées ; CAP-22 révision ou résiliation anticipée seulement après arbitrage des règles, calendrier de notifications. Pas d'extension métier, pas de migration hébergée, aucun déploiement ni frais supplémentaires. Dernier code 9bbd77b4.


## 102. Audit contradictoire des 45 workflows et remboursement d'avance CAP-13/20
Reprise du HEAD documentaire 0df8d4e7, code 9bbd77b4. Sur les 12 runs précédemment en cours : 9 succès, 2 échecs natifs et 1 encore en cours (46264079821). Bilan 42/45 succès, 2 échecs, 1 en cours contre 33/45. Logs 141348131222 (46263477665) et 141349047525 (46263772223) : propertyRealOwnerJourney ligne 141, timeout 20 s, trois autres parcours natifs verts. Le diagnostic ne prouve pas quel choix de la ligne a expiré. Le moteur financier n'est pas la première hypothèse (SQL/Chromium verts) ; l'intermittence et le succès après synchronisation enabled/tag 34caf777 (46263914812, 9/9 global) confortent la course UI, sans garantir sa disparition. Aucune attente arbitrairement augmentée, aucune assertion retirée. Rejeu complet sur la nouvelle révision.
Audit documentaire ciblé : cahiers historiques LOYABLE, BOOTIK (dette/rapprochement), ZIPPLE (finance), NAXA SERVICES (écritures/idempotence), COTIZ (échéanciers), NAXA HOTEL (avances/acomptes), KIOSKO 360 (traçabilité), continuité famille et cahier détaillé LOYABLE CAP-13/20. Réutilisation du journal N4 et du verrou/idempotence existants, sans importer les règles de paiement des autres produits. Ajout remboursement manuel d'une avance non affectée, registre append-only RLS/ACL, contrôle de confirmation et motif, plafonds partagés avec allocations, référence unique, écritures internes débit ADVANCE_LIABILITY/crédit CASH, solde partagé, interfaces Web/Android FR/EN/ff-CM et cas SQL/Chromium/Compose (15000 reçus, 5000 affectés, 3000 remboursés, 7000 restant ; dépassement refusé). Code et tests à qualifier, aucun vert anticipé. Reçu autonome d'avance, export/partage du reçu de remboursement, qualification hébergée et autres CAP restent ouverts. Registre 32/44 verts conservé. Aucun déploiement ni frais.


## 103. Relevé vérifié de la reprise N4
Dernière ancienne campagne 9bbd77b4 : 9/9 SUCCESS, parcours natif 46264079821 (job 141350004056) terminé avec succès. Bilan définitif des 45 workflows : 43 succès, 2 échecs historiques audités (§102), 0 en cours, soit 95,56 %. Deux révisions consécutives 34caf777 et 9bbd77b4 intégralement vertes. Nouvelle révision applicative d191f97b4f4cb17d7cbc4eaaf33d6656c223931f : 6/9 SUCCESS, 3 en cours, 0 échecs/non-succès terminés au relevé. Ne pas confondre campagnes et conformité du cahier.
- LOYABLE N2 — PostgreSQL commercial qualification : [46265056538](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056538) completed/success
- LOYABLE N3 — isolated sync receipts : [46265056543](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056543) completed/success
- LOYABLE N1 — real native operator and tenant journeys : [46265056535](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056535) in_progress/en cours
- LOYABLE N1 — local Supabase Auth : [46265056519](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056519) in_progress/en cours
- LOYABLE N4 — real property rent ledger : [46265056506](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056506) completed/success
- LOYABLE N0 — isolated qualification : [46265056502](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056502) completed/success
- LOYABLE N1 — Android device qualification : [46265056491](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056491) in_progress/en cours
- LOYABLE — exact marketing sticker qualification : [46265056492](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056492) completed/success
- LOYABLE N1 — isolated foundation : [46265056475](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265056475) completed/success
Preuve CAP-13/20 : SQL 46265056506, job 141353095848 SUCCESS ; journal LOYABLE_N4_PROPERTY_LEDGER_PASS, rollback de fixture, assertions positives et négatives de remboursement exécutées. Qualification applicative et livraison hébergée distinctes. Registre historique 32/44 verts, 2 jaunes, 10 rouges maintenu jusqu'à preuve et revue complète. Reprise suivante : lire les journaux de la nouvelle campagne, puis poursuivre reçu autonome d'avance/charge via archive privée N4 (PNG/PDF, QR authentifié, références distinctes), CAP-12 partage/conservation, CAP-14 sélection native, CAP-16 transport externe, CAP-17 pièces, CAP-19 rapports, CAP-20 rapprochement/plan fiscal validé, CAP-21 commissions et CAP-22 demandes contractuelles ; aucun élargissement du cahier. L'audit des documents historiques de sept applications est ciblé, pas une certification exhaustive de tous les dépôts/branches. Aucun déploiement, aucune migration hébergée, aucune dépense ni changement des autres applications.


## 104. CAP-13/15/17/18 — reçus financiers et audit de collision inverse
Reprise du candidat d191f97b : 8/9 workflows SUCCESS au relevé, parcours natif 46265056535 encore en cours ; Chromium 46265056519 et instrumentation 46265056491 SUCCESS. Audit du code receive_advance : le contrôle des références existantes oubliait la table refund alors que refund contrôlait les avances. Correction symétrique et assertion SQL négative, sans assouplir les autres protections. Construction simultanée des reçus autonomes d'avance (LY-AVC), de remboursement (LY-RAV) et de règlement de charge (LY-CHG), snapshots financiers append-only émis dans la même transaction que les mouvements confirmés, identité historique, montant et solde avant/après, accès propriétaire/locataire original, QR authentifié, archive privée paginée et formats PNG/PDF via moteurs existants Web/Compose. Le reçu d'avance n'est pas une quittance ni un nouveau loyer, le remboursement est une sortie réelle, le règlement de charge ne solde pas le loyer. Tests SQL positifs/négatifs (rejeu, archive immuable, collision, soldes et ACL), Chromium téléchargement de chaque type et Android rendu/QR avec contrôle identité. Les nouveaux modèles sont à qualifier ; partage externe physique non démontré. Aucun changement de tarifs, aucun déploiement, aucune migration hébergée. Registre 32/44 inchangé avant preuves complètes.


## 105. CAP-22 — demandes contractuelles bailleur/locataire
Conformément aux sections 1/2 du document et CAP-22 : demandes de renouvellement, préavis et résiliation, registre privé append-only, un dossier en attente par bail/type, décision motivée propriétaire, visibilité au locataire rattaché et contrôle du rôle/appareil/organisation. L'accord est une réponse explicite sans création de bail, clôture, révision de loyer ou modification d'échéance automatique ; exécution contractuelle reste un parcours distinct. Dates proposées dans bornes du contrat (renouvellement au-delà du terme), sans délai légal inventé. Interfaces Web/Compose FR/EN/ff-CM ; SQL trois types, rejeu/ACL/doublons/refus et invariance du bail ; Chromium soumission locataire et accord bailleur ; Compose décision bailleur et appel API locataire. Qualification Android UI locataire complète et cas abonnement suspendu restent à vérifier ; aucun frais ni déploiement. Précédent candidat 179b1499 SQL N4 46265726758 SUCCESS, autres workflows en cours/verts selon relevé suivant. Pas de promotion de CAP global sans preuves.


## 106. Relevé de qualification — remboursements, reçus et demandes de bail
Candidat d191f97b : 9/9 SUCCESS ; parcours natif 46265056535 job 141353096113, quatre tests terminés, build SUCCESS. Les 2 anciens échecs intermittents ne réapparaissent pas sur ce candidat. CAP-13 remboursement local qualifié par SQL/Web/Android. Candidat 179b1499 : SQL 46265726758 job 141355141709 SUCCESS, marqueur LOYABLE_N4_PROPERTY_LEDGER_PASS observé, snapshots et droits des trois nouveaux types de reçus et correction de collision inverse validés en PostgreSQL. Les campagnes des deux candidats suivants ont bien été déclenchées sur le registre bulk.

179b14995636bec24960a4db17ded16e76c16053 : 6/9 SUCCESS, 3 en cours/attente.
- LOYABLE N1 — Android device qualification : [46265726906](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726906) in_progress/en cours
- LOYABLE N1 — real native operator and tenant journeys : [46265726761](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726761) in_progress/en cours
- LOYABLE N1 — local Supabase Auth : [46265726744](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726744) in_progress/en cours
- LOYABLE N0 — isolated qualification : [46265726768](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726768) completed/success
- LOYABLE N2 — PostgreSQL commercial qualification : [46265726765](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726765) completed/success
- LOYABLE — exact marketing sticker qualification : [46265726790](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726790) completed/success
- LOYABLE N4 — real property rent ledger : [46265726758](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726758) completed/success
- LOYABLE N3 — isolated sync receipts : [46265726791](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726791) completed/success
- LOYABLE N1 — isolated foundation : [46265726766](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265726766) completed/success

8eac25c3aecfcc24522f65af583eb1fa816f7aaf : 4/9 SUCCESS, 5 en cours/attente.
- LOYABLE N1 — local Supabase Auth : [46265969066](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969066) in_progress/en cours
- LOYABLE — exact marketing sticker qualification : [46265969118](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969118) in_progress/en cours
- LOYABLE N1 — Android device qualification : [46265969113](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969113) in_progress/en cours
- LOYABLE N1 — isolated foundation : [46265969067](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969067) in_progress/en cours
- LOYABLE N1 — real native operator and tenant journeys : [46265969081](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969081) in_progress/en cours
- LOYABLE N3 — isolated sync receipts : [46265969099](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969099) completed/success
- LOYABLE N4 — real property rent ledger : [46265969255](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969255) completed/success
- LOYABLE N2 — PostgreSQL commercial qualification : [46265969089](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969089) completed/success
- LOYABLE N0 — isolated qualification : [46265969129](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46265969129) completed/success
18 nouveaux workflows, deux commits applicatifs, périmètre CAP-13/15/17/18/22. Ne pas déclarer les campagnes suivantes vertes avant résultat ; 32/44 verts, 2 jaunes, 10 rouges conservés (registre de regroupements et non mesure exhaustive). Reprise : auditer les journaux des deux candidats, corriger par contradiction, compléter CAP-12 partage/conservation, CAP-14 sélecteur natif, CAP-16 envoi externe, CAP-17 pièces, CAP-19 rapports, CAP-20 rapprochement/plan, CAP-21 commissions ; règles de révision/résiliation effective à arbitrer. Aucune assertion retirée, aucun déploiement ni changement d'autre application, aucun frais.


## 107. Reprise CAP-12/17 et validation du reçu de caution
Reçu de versement de caution maintenu (V30), aucune assimilation au loyer ou à la quittance. Relevé initial : 16/18 SUCCESS, deux parcours natifs en cours (46265726761, 46265969081), aucun échec terminé. Audit contradictoire : contrat actif locataire filtré par abonnement bailleur dans liste et lecture, contrairement à la règle de continuité locataire ; retrait de ce seul filtre, maintien du rattachement actif, révocation, appareil et contrôle de l'abonnement sur mutations propriétaire. Ajout preuve privée de dépense CAP-17 via moteur N3 réutilisé : PDF/JPEG/PNG <=2 MiB, hash SHA256, métadonnées append-only, refus locataire et hors organisation, pas d'encaissement ni modification de montant. UI Web et Android FR/EN/ff-CM, recette SQL (suspension, droits, rejeu), téléchargement Chromium et API/rendu Compose. Qualification à constater avant promotion. Limites : sélecteur physique Android non démontré, politique de rétention et livraison hébergée non qualifiées. Aucun frais ni déploiement.


## 108. Audit contradictoire du parcours natif CAP-22
Run 46265969081 job 141355894876 FAILURE : 3/4 parcours réussis ; propertyRealOwnerJourney ligne 154, IllegalArgumentException Failed requirement, LoyableAuth.kt ligne 78. Le contrôle client s'exécute avant requête HTTP ; l'absence de submit_lease_request dans la liste locataire est une cause déterministe observée dans le code. L'hypothèse timeout Compose est contredite par la trace, et l'hypothèse SQL défaillant par le succès 46265969255 et Chromium 46265969066. Pas de pourcentage de probabilité inventé. Correctif ciblé : ajout de submit_lease_request au garde client locataire, sans autoriser decide_lease_request ni opérations propriétaire. Contrôles d'identité, rôle, session et serveur conservés. Recette existante native conservée intégralement, relance des neuf workflows. CAP-22 demeure jaune tant que le nouveau parcours n'est pas vert.


## 109. Audit des deux autres échecs et correction de schéma
179b1499/46265726761 job 141355141651 FAILURE : Maven HTTP 429 avant exécution des parcours (ASM, JDOM, commons-codec, autres dépendances). Aucune preuve de régression métier, aucun changement de version, replay sur nouveau candidat. 1c577fa7/46266873971 job 141358711470 FAILURE : erreur syntaxe CREATE TABLE expense_proof, chaîne regex avec expansion JavaScript du suffixe, duplication du schéma confirmée (deux déclarations bulk). Correction par découpage positionnel et validation longueur/hex SHA256 sans expansion de remplacement, une seule fonction bulk et un seul COMMIT, toutes les nouvelles branches d'opérations préservées. Ne pas attribuer à PostgreSQL ou aux règles métier le défaut de génération. Recette SQL et campagnes relancées, statut jaune jusqu'à réussite. Le candidat intermédiaire 00434965 contient aussi ce défaut SQL ; ne pas le traiter comme référence de livraison.


## 110. Registre N4 actualisé — vert/jaune/rouge et preuves de reprise
Ce sous-registre détaille les CAP-10 à CAP-22, sans modifier artificiellement le dénominateur historique 44. Vert = sous-scénario local qualifié, jaune = construction partielle ou qualification incomplète, rouge = non couvert ou arbitrage/dépendance bloquants. Les 13 CAP complets ne sont pas encore certifiés de bout en bout. Ne pas confondre les preuves historiques et le dernier candidat.

| CAP | Vert local prouvé | Jaune à qualifier/compléter | Rouge/non couvert |
|---|---|---|---|
| 10 | Patrimoine, logements, renommage, périmètre site | Edition avancée | Bâtiments/photos |
| 11 | Coordonnées locataire, recherche, historique (Chromium 46265969066) | Fiche complète, conservation | Politique de purge à valider |
| 12 | Contrat privé déposé, lecture, révocation (46265969066) | Lecture en suspension corrigée, replay; rétention | Hébergement réel et partage externe non prouvés |
| 13 | Échéancier, avances, affectation, remboursement (d191f97b 9/9), reçus Web (46265969066) | Automatisation récurrente et qualification native nouveaux reçus | — |
| 14 | Déclaration, preuve privée, validation humaine (46265969066) | Sélecteur Android physique, hébergement | — |
| 15 | Reçu/quittance/archives et export PNG/PDF locaux ; nouveaux reçus Web | Rendu natif complet et partage physique | — |
| 16 | Relance interne, journal, lecture | Livraison réelle externe non qualifiée | Transport externe opérationnel |
| 17 | Devis/dépense, refacturation et solde (46265969066) | Pièces de dépense CAP-17 et replay de correction SQL | Hébergement privé réel |
| 18 | Reçu de caution confirmé, QR et exports Web, archive native historique V32 | Nouveaux types et transfert externe | — |
| 19 | Rapports par site et période (46265969066) | Agrégats détaillés, rapprochement | Objectifs et rentabilité complète |
| 20 | Journal et export CSV local, mouvements avances/charges (46265969066) | Rapprochement complet | Plan réglementaire/fiscal validé |
| 21 | — | — | Multi-propriétaires et commission autorisée |
| 22 | Calendrier, demandes et décisions Web/SQL (46265969066/46265969255) | Garde natif corrigé, replay ; UI locataire native | Règles effectives de révision/résiliation à arbitrer |

Preuves lues dans logs 141355141339 et 141355894836 : LOYABLE_N4_DEPOSIT_RECEIPT_WEB_PASS, FINANCE_RECEIPTS_E2E_PASS, ADVANCE_REFUND_E2E_PASS, LEASE_CALENDAR_E2E_PASS, CONTRACT_E2E_PASS, DECLARATION_PROOF_E2E_PASS, REBILL_FULL_SETTLEMENT_E2E_PASS, ACCOUNTING_E2E_PASS ; LEASE_REQUEST_E2E_PASS sur le second. Le reçu de versement de caution reste validé et inchangé. Anciennes deux campagnes 16/18 SUCCESS, deux échecs audités aux §108/109, aucun succès natif nouveau déduit de Chromium.

1c577fa72f8c44f46ea36f42355af0c3de0b0a85 : 4/9 SUCCESS, 4 FAILURE, 1 en cours/attente au relevé.
- LOYABLE N3 — isolated sync receipts: [46266873926](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873926) completed/success
- LOYABLE N2 — PostgreSQL commercial qualification: [46266873938](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873938) completed/success
- LOYABLE N4 — real property rent ledger: [46266873971](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873971) completed/failure
- LOYABLE — exact marketing sticker qualification: [46266873894](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873894) completed/success
- LOYABLE N1 — Android device qualification: [46266873944](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873944) in_progress/en cours
- LOYABLE N0 — isolated qualification: [46266873885](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873885) completed/success
- LOYABLE N1 — isolated foundation: [46266873935](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873935) completed/failure
- LOYABLE N1 — real native operator and tenant journeys: [46266873968](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873968) completed/failure
- LOYABLE N1 — local Supabase Auth: [46266873914](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266873914) completed/failure

00434965ebadf3967263c16d1eca727d90da053b : 5/9 SUCCESS, 1 FAILURE, 3 en cours/attente au relevé.
- LOYABLE N1 — real native operator and tenant journeys: [46266956715](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956715) in_progress/en cours
- LOYABLE N1 — local Supabase Auth: [46266956461](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956461) in_progress/en cours
- LOYABLE N1 — Android device qualification: [46266956446](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956446) in_progress/en cours
- LOYABLE N3 — isolated sync receipts: [46266956512](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956512) completed/success
- LOYABLE N4 — real property rent ledger: [46266956443](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956443) completed/failure
- LOYABLE N0 — isolated qualification: [46266956498](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956498) completed/success
- LOYABLE N2 — PostgreSQL commercial qualification: [46266956452](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956452) completed/success
- LOYABLE N1 — isolated foundation: [46266956464](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956464) completed/success
- LOYABLE — exact marketing sticker qualification: [46266956459](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46266956459) completed/success

b9bafac6a7c456b90b2f8b52fe56ce062ab19cd7 : 4/9 SUCCESS, 0 FAILURE, 5 en cours/attente au relevé.
- LOYABLE N1 — local Supabase Auth: [46267106841](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106841) in_progress/en cours
- LOYABLE N0 — isolated qualification: [46267106878](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106878) completed/success
- LOYABLE N1 — real native operator and tenant journeys: [46267106801](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106801) in_progress/en cours
- LOYABLE N1 — Android device qualification: [46267106764](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106764) in_progress/en cours
- LOYABLE N1 — isolated foundation: [46267106819](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106819) in_progress/en cours
- LOYABLE — exact marketing sticker qualification: [46267106778](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106778) in_progress/en cours
- LOYABLE N2 — PostgreSQL commercial qualification: [46267106760](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106760) completed/success
- LOYABLE N4 — real property rent ledger: [46267106773](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106773) completed/success
- LOYABLE N3 — isolated sync receipts: [46267106808](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106808) completed/success

27 workflows déclenchés cette passe (trois commits code dont deux correctifs). Registre historique maintenu à 32/44 verts, 2 jaunes, 10 rouges ; R08 N4 non clos. Reprise impérative : vérifier d'abord le dernier candidat, auditer toute nouvelle erreur et relancer sans retirer d'assertion ; CAP-12/17, CAP-22 natif, puis CAP-19/20/21 et autres écarts recensés. Aucun déploiement, aucune dépense, aucune modification d'autre application.


## 111. Preuve du correctif SQL et rattachement des échecs secondaires
Candidat b9bafac6 : SQL N4 46267106773 SUCCESS, job 141359410071, marqueur LOYABLE_N4_PROPERTY_LEDGER_PASS à 13:22:44 UTC. Les assertions CAP-12 suspension et CAP-17 pièces, ainsi que les recettes historiques, ont été exécutées. CAP-12 et CAP-17 sous-scénarios SQL verts, qualification Web/Android du candidat distincte. Échecs secondaires 46266873914 (job 141358711396), 46266873968 (job 141358711779) et 46266956443 (job 141358952105) : même erreur SQL avant démarrage des parcours, corrigée et preuve SQL observée ; 46266873935 job 141358711723 : Maven 429 ZXing, sans régression métier démontrée. Les nouveaux workflows constituent les replays de ces causes ; aucun test supprimé.
Dernier candidat : 5/9 SUCCESS, 0 FAILURE, 4 en cours/attente.
- LOYABLE N1 — local Supabase Auth: [46267106841](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106841) in_progress/en cours
- LOYABLE N0 — isolated qualification: [46267106878](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106878) completed/success
- LOYABLE N1 — real native operator and tenant journeys: [46267106801](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106801) in_progress/en cours
- LOYABLE N1 — Android device qualification: [46267106764](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106764) in_progress/en cours
- LOYABLE N1 — isolated foundation: [46267106819](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106819) in_progress/en cours
- LOYABLE N2 — PostgreSQL commercial qualification: [46267106760](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106760) completed/success
- LOYABLE N4 — real property rent ledger: [46267106773](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106773) completed/success
- LOYABLE N3 — isolated sync receipts: [46267106808](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106808) completed/success
- LOYABLE — exact marketing sticker qualification: [46267106778](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46267106778) completed/success
Maintien des couleurs du §110, en précisant le vert SQL des nouveaux sous-scénarios CAP-12/17. Ne pas promouvoir R08 avant qualification intégrale et couverture des écarts restants.


## 112. Passe N4 exclusivement — priorité construction, gel des nouvelles recettes
Instruction utilisateur : développer N4, corriger les recettes déjà lancées en échec, ne créer aucune recette nouvelle ni déclencher de campagne globale jusqu'à nouvel ordre. Dernier candidat b9bafac6 : 7/9 SUCCESS au contrôle, Chromium 46267106841 FAILURE (job 141359410303, locator relatif contenant son ancêtre, timeout setInputFiles ligne 226, après REBILL_E2E_PASS), natif 46267106801 en cours. Correctif du sélecteur existant sans nouvelle assertion, et correction du plafond de requête de la pièce de dépense (le garde 8192 omettait expense_proof_put malgré le moteur 2 MiB). CAP-19/20 : projection des remboursements d'avance et recouvrements de charges depuis les sources existantes ; ventilation des loyers affectés distincte de la trésorerie (encaissements hors avance + avances - remboursements + charges récupérées - dépenses) ; revenu net encaissé distinct ; comparaison par logement, proportion des logements loués pendant le mois et vacance intégrale, filtrage site/propriétaire, Web et Compose. CAP-21 : registre de propriétaires gérés par organisation, rattachement versionné par mois d'effet, pas de réaffectation rétroactive après première attribution, historique conservé, rapport filtré ; pas de nouveau compte propriétaire ni paiement automatique, commission à compléter après convention de calcul validée. Les métriques sont locales, les nouveaux changements sont construits non qualifiés, pas de promotion des couleurs. Aucune nouvelle recette, aucun test supplémentaire, aucun déploiement ni frais. Commit [skip ci] pour éviter les triggers push. Le replay GitHub d'un run existant conserve son SHA initial : ne pas présenter un replay ancien comme validation du nouveau code.


## 113. Construction N4 CAP-10/17/19 sans extension des recettes
Ajout des immeubles dans les sites existants, fiches logements versionnées (adresse, type, nombre de pièces, équipements, rattachement immeuble), contrôle même organisation/même site, sans créer de nouvelle unité facturable lors du rattachement. UI Web/Compose FR/EN/ff-CM. CAP-17 : catégorie de charge optionnelle et conservée sur devis/dépense, compatibilité des enregistrements existants. CAP-19 : filtre et comparaison par immeuble, agrégats dépenses par catégorie, filtres cumulables avec site/propriétaire. Aucun changement des recettes, aucune nouvelle assertion, aucun trigger push (skip ci). Photos de patrimoine, commission contractuelle et occupation par jour à compléter ; statut construit non qualifié, aucune promotion verte. Replay du run existant 46265726761 demandé uniquement pour son échec Maven HTTP 429, retour API success. Le run Chromium 46267106841 est corrigé dans le code mais son rerun GitHub sur SHA ancien ne contiendrait pas le correctif : validation reportée selon le gel des nouvelles campagnes. Le reçu de caution reste inchangé.


## 114. Qualification ciblée des 16 sous-fonctionnalités des CAP-10/17/19/21 — 29 novembre 2026
Périmètre autorisé : qualification existante uniquement ; aucun développement métier, aucune création de recette, aucune assertion supprimée, aucun workflow hors périmètre. Le replay Chromium 46270296102 (f09552d0, job 141369493188) est SUCCESS ; preuves SITE_REPORT_BROWSER_PASS, FINANCE_BROWSER_PASS, ADVANCE_REFUND_E2E_PASS, REBILL_FULL_SETTLEMENT_E2E_PASS, EXPENSE_PROOF_E2E_PASS, ACCOUNTING_E2E_PASS et REAL_CHROMIUM_PASS lues dans les journaux. Ce succès couvre les parcours historiques, pas une assertion dédiée aux nouvelles fonctionnalités. Replays existants SQL N4 et parcours natif uniquement sur 64b2388d (modifications de commentaires des deux workflows, aucun changement de comportement ni du code métier).

- [46271523951](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46271523951) — LOYABLE N4 — real property rent ledger : completed/success.
- [46271523931](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46271523931) — LOYABLE N1 — real native operator and tenant journeys : in_progress/en cours.

| CAP | Sous-fonctionnalité | Statut | Motif et couverture |
|---|---|---|---|
| 10 | Création des immeubles | 🟡 | create_building absent des assertions existantes |
| 10 | Rattachement logement/immeuble | 🟡 | save_unit_profile et contrôle même site non exercés |
| 10 | Fiche détaillée du logement | 🟡 | lecture et persistance de unit_profiles non exercées |
| 10 | Adresse, type, pièces, équipements | 🟡 | champs non vérifiés par recette |
| 10 | Historique des fiches | 🟡 | versions successives non vérifiées |
| 17 | Catégorisation des dépenses | 🟡 | devis et dépense vérifiés; catégorie non assertée |
| 19 | Comparatif par logement | 🟡 | données sources et site vérifiés; agrégats par logement non assertés |
| 19 | Comparatif par immeuble | 🟡 | agrégation par immeuble non exercée |
| 19 | Rapport par propriétaire | 🟡 | filtre et totaux propriétaire non exercés |
| 19 | Dépenses par catégorie | 🟡 | total dépenses vérifié; regroupement non asserté |
| 19 | Logements vacants | 🟡 | nombre total et logements sous bail vérifiés; indicateur de vacance non asserté |
| 19 | Proportion de logements loués | 🟡 | nombre sous bail vérifié; pourcentage non asserté |
| 19 | Trésorerie nette enrichie | 🟡 | écritures avance/remboursement/refacturation testées historiquement; nouvelle synthèse non rapprochée |
| 21 | Registre propriétaires gérés | 🟡 | create_principal non exercé |
| 21 | Affectation des biens | 🟡 | assign_principal non exercé |
| 21 | Historique des rattachements | 🟡 | dates d’effet et refus rétroactif non exercés |

Bilan des 16 : 0 vert intégral, 16 jaunes (construites, qualification spécifique non démontrée), 0 rouge démontré sur ces sous-fonctionnalités. Les 9/9 derniers résultats historiques verts (révisions distinctes) ne signifient pas que ces 16 scénarios sont qualifiés. Aucune promotion automatique par succès des replays généraux ; couverture directe absente, non ajoutée conformément à l'interdiction. Les échecs éventuels de replays sont à relever sans attribuer arbitrairement leur cause à une fonctionnalité. Les autres écarts CAP et registre historique 32/44 inchangés. Aucune modification du cahier, aucun déploiement ni frais.


## 115. Reprise métier N4 exclusivement — photos, patrimoine, travaux, occupation et objectifs
Preuves des recettes déjà lancées sur la révision précédente : Chromium 46270296102 SUCCESS, PostgreSQL N4 46271523951 SUCCESS (LOYABLE_N4_PROPERTY_LEDGER_PASS), Android 46271523931 SUCCESS (4 parcours réels, 0 échec, 0 skip, LOYABLE_NATIVE_REAL_JOURNEYS_PASS). 3/3 vertes ; ces preuves ne qualifient pas les nouvelles fonctionnalités de cette passe. Le registre §114 reste 16 jaunes faute d'assertions dédiées.

| CAP | Fonctionnalité complémentaire | Avant | Après construction |
|---|---|---|---|
| 10 | Photos privées du logement (JPEG/PNG, 2 Mio, sélection Web/Android, accès authentifié, empreinte, consultation) | 🔴 | 🟡 |
| 10 | Historique des versions consultable dans la fiche | 🟡 | 🟡 enrichi |
| 17 | Prestataire/fournisseur rattaché au devis ou à la dépense | 🔴 | 🟡 |
| 19 | Nombre de jours vacants par logement dans le mois choisi | 🔴 | 🟡 |
| 19 | Taux d’occupation en jours sur le patrimoine actuel, distinct du ratio des logements loués | 🔴 | 🟡 |
| 19 | Objectif mensuel de loyers encaissés, versionné par organisation | 🔴 | 🟡 |
| 19 | Comparaison encaissement réel hors avances / objectif | 🔴 | 🟡 |

Réemploi du stockage privé N3 (même bucket service-only, MIME vérifié par contenu, taille bornée, SHA-256, lecture réautorisée, idempotence), aucune publication des photos, accès owner actif uniquement. Pas de nouvelle dépendance. Objectif manuel, sans taux ni objectif commercial imposé ; rapport limité au portefeuille complet pour cet objectif, aucune incidence sur le journal comptable. Occupation mesurée sur chaque jour calendaire du mois, sans double compter les baux qui se chevaucheraient, parc actuel comme dénominateur, sans prétendre connaître la vacance antérieure à l'enregistrement. Données de travaux : champ prestataire déclaratif, aucune création d'ordre N5.

Restent rouges/non construits ou incomplets : CAP-21 commission autorisée (convention de calcul non validée) et rapport mensuel exportable, CAP-20 lien temporaire export comptable et référentiel SYSCOHADA/TVA approuvé, CAP-12/15 partage externe sécurisé, CAP-16 preuve transport externe, CAP-22 révision/fin effective anticipée selon arbitrage, autres écarts §110. Les anciennes preuves vertes sont conservées sur leurs SHA ; aucun passage au vert d'un nouveau code sans qualification. 6 sous-exigences nouvellement construites et 1 enrichie ; 16 jaunes historiques inchangés. Aucun test créé, aucune assertion modifiée, aucun workflow déclenché (skip ci), aucun déploiement ni frais, aucun développement hors N4.


## 116. Complément CAP-21 — rapport mensuel exportable par propriétaire
Rapport CSV UTF-8 par propriétaire explicitement sélectionné, pour tout son périmètre (pas d'export trompeur si site/immeuble filtré) et mois choisi. Lignes par bien, immeuble et propriétaire, attendus, loyers affectés, charges, remboursements d'avance, recouvrements, trésorerie hors cautions, revenu net avant commission, jours occupés/vacants et ligne de total. Export local authentifié Web et Android (sélecteur système), libellés FR/EN/ff-CM, nom de fichier distinct, protection des cellules textuelles contre injection de formules. Aucune diffusion automatique ni lien public. Commission non calculée : convention non validée. Ratio d'objectif nul affiché non applicable (pas de faux 100%).

Couleurs : rapport mensuel exportable 🔴→🟡 construit non qualifié ; les 6 autres nouveaux sous-points du §115 restent 🟡, historique des fiches 🟡 enrichi. Total passe : 7 sous-exigences rouges devenues jaunes, 1 jaune enrichie, 0 promotion verte sans preuve. Recettes précédentes 3/3 vertes sur leurs révisions, nouvelles recettes 0, aucune assertion modifiée, aucun workflow déclenché, aucun déploiement. Reste rouge CAP-21 convention de commission ; CAP-20 lien temporaire et référentiel approuvé ; partage externe et transport CAP-12/15/16, arbitrages CAP-22. Registre des 16 jaunes §114 maintenu, sans double comptage de l'historique enrichi.


## 117. Reprise développement métier N4 — quartiers, relances graduées, rappels de renouvellement
Dernière campagne existante sur le code avant cette passe : Web 46273952184 tentative 2 SUCCESS, SQL 46275146329 tentative 2 SUCCESS, Android 46273952179 tentative 2 SUCCESS (4 parcours connectés, aucun skip, marqueur LOYABLE_NATIVE_REAL_JOURNEYS_PASS). Preuves du 29 novembre : 3/3 vertes, révisions 60a5d16a et 2e620d13 dont seuls les commentaires CI diffèrent ; aucun nouveau test. Ces preuves ne qualifient pas les nouveaux changements ci-dessous.

| CAP | Sous-exigence | Avant | Après construction |
|---|---|---|---|
| 10 | Quartier dans la fiche, versionné avec historique | 🔴 | 🟡 |
| 10 | Filtrage des logements par quartier ou non renseigné | 🔴 | 🟡 |
| 16 | Choix et persistance du ton, langue du message, contenu gradué FR/EN/ff-CM | 🟡 | 🟡 enrichi |
| 16 | Préparation d'un partage externe uniquement après approbation et contrôle actuel du solde et du rattachement | 🔴 | 🟡 |
| 16 | Copie du message approuvé et ouverture WhatsApp manuelle sans faux statut de livraison | 🔴 | 🟡 |
| 13/22 | Date de rappel de renouvellement configurée par le bailleur, versions conservées | 🔴 | 🟡 |
| 22 | Rappels dans calendrier jour/mois et liste des rappels à traiter, exclusion baux clos/renouvelés | 🔴 | 🟡 |

Aucune livraison WhatsApp automatisée ou confirmée ; partage volontaire par bailleur, niveau 3 reste un projet à vérifier, aucun acte juridique automatique. Le partage manuel n'établit pas une preuve de transport. Rappel visible dans l'application, pas de notification système planifiée à ce stade ; aucune reconduction automatique. Quartier déclaratif, aucun géocodage/N5. Les anciennes valeurs restent compatibles (champs facultatifs, défauts). Aucun test ni assertion ajouté/modifié, aucune qualification déclenchée, aucune extension, aucun déploiement ni frais.

Registre N4 : verts locaux historiques des §110–116 conservés (preuves datées) ; 16 sous-points jaunes §114 et 7 nouveaux jaunes §115–116 maintenus sans promotion, 6 nouveaux rouges→jaunes ici et 1 jaune enrichi ; aucune preuve dédiée à ces nouveaux points. Restent rouges/incomplets : CAP-12 partage externe privé/révocation réelle et politique de rétention ; CAP-13 automatisation récurrente ; CAP-15/18 preuve de partage physique ; CAP-16 transport externe réel et notification planifiée ; CAP-20 export privé temporaire et référentiel SYSCOHADA/TVA approuvé ; CAP-21 commission avec convention validée ; CAP-22 révision loyer et fin anticipée selon arbitrage, notification effective des rappels. R08 et registre historique 32/44 inchangés. Les états des lieux restent exclus de N4 selon CAP-18. Gel des recettes jusqu'à nouvel ordre.


## 118. Reprise des neuf lignes restantes N4 — traitement prioritaire des rouges
| CAP | Exigence | Avant | Après |
|---|---|---|---|
| 12 | Partage externe des contrats | 🟡 | 🟡 accès privé existant, rétention/partage externe non traités ici |
| 13 | Automatisation récurrente des échéances | 🟡 | 🟡 générateur manuel existant |
| 15/18 | Transfert externe des justificatifs | 🟡 | 🟡 partage natif existant, preuve appareil physique absente |
| 16 | Livraison externe des relances | 🔴 | 🟡 attestation manuelle envoi puis réception, journal immuable, approbation préalable ; preuve fournisseur reste 🔴 |
| 20 | Export comptable par lien temporaire | 🔴 | 🟡 instantané serveur, jeton 256 bits, empreinte seule en base, expiration 1/24/72 h, révocation et lecture CSV via lien privé, accès limité au journal |
| 20 | Référentiel SYSCOHADA/TVA | 🟡 | 🟡 aucun plan fiscal homologué inventé |
| 21 | Commission de gestion | 🔴 | 🟡 convention mensuelle explicitement confirmée, référence, forfait ou taux contractuel en points de base des loyers réellement encaissés hors avances, arrondi au FCFA confirmé ; affichage et export, aucun débit ni transfert |
| 22 | Révision et résiliation effective des baux | 🟡 | 🟡 règles contractuelles à arbitrer |
| 22 | Notification effective de renouvellement | 🟡 | 🟡 calendrier existant, aucune notification système ajoutée |

Les valeurs de commission ne sont pas imposées par LOYABLE et restent absentes sans convention choisie par le gestionnaire ; calcul indicatif sans impact comptable. Le lien est une capacité confidentielle transmissible, valable jusqu'à échéance/révocation, lecture sans compte limitée à un instantané ; détenteur du lien peut lire le CSV, pas de droit sur d'autres ressources. TTL maximum 72 h, révocation des appareils et contrôle abonnement/owner au moment de lecture, aucun fichier public ni jeton dans paramètres serveur (fragment URL). Attestation externe uniquement déclarative, ne pas confondre avec un accusé fournisseur. Aucun fournisseur externe configuré, aucun envoi automatique, aucun frais ni déploiement. Ces trois sous-points sont construits partiellement ou intégralement dans le code mais non qualifiés ; aucun nouveau vert, preuve fournisseur CAP-16 toujours rouge. Campagne précédente 3/3 verte (tentative 2) sur ancien code, pas de preuve nouvelle. Gel des recettes, aucune assertion ajoutée/modifiée, aucun workflow déclenché (skip ci), N4 exclusivement.


## 119. CAP-16 — Arbitrage utilisateur : WhatsApp par lien wa.me prérempli
Décision du 29 novembre : utiliser wa.me avec le message et le contact préparés, sans API de transport WhatsApp. Réalisation Web/Compose et backend : la préparation de la relance approuvée recontrôle le solde, le rattachement actif et le locataire actif ; sélectionne exclusivement le téléphone de sa fiche dans l'organisation du bailleur, jamais le numéro de la personne à joindre. Le backend renvoie le nom et le numéro normalisé (format international +, préfixe 00, ou numéro local camerounais à 9 chiffres commençant par 2 ou 6 avec indicatif 237 ; autres formats ambigus refusés). Le bailleur voit le destinataire et le message, puis ouvre https://wa.me/<numero>?text=<message encodé>. Sans numéro reconnu, aucun lien vers un destinataire non identifié ; indication de corriger la fiche. L'utilisateur confirme l'envoi dans WhatsApp. Le journal des attestations manuelles existant reste distinct d'un accusé de réception fournisseur.

Couleurs : 🟡 CAP-16 parcours de partage direct construit, en attente de qualification ; le transport API et la confirmation automatique fournisseur ne sont pas requis pour le mode wa.me choisi, et ne sont pas revendiqués comme réalisés. Le système ne connaît pas l'état réel de livraison ; la déclaration manuelle reste possible. Les 8 autres lignes du §118 restent 🟡 inchangées. Les trois recettes existantes restent historiquement vertes sur les anciennes révisions. Aucun nouveau test, aucune assertion modifiée, aucun workflow déclenché, aucun déploiement ni frais. N4 seul, gel des recettes maintenu.


## 120. Arbitrage utilisateur — emails NAXA, notifications et reçus PDF
Règle validée : expéditeur contact@naxa.cm à installer, signature « L’équipe NAXA » et logo officiel NAXA sous la signature exclusivement dans les emails ; bandeau sous le lien « Ceci est un message automatique. Merci de ne pas répondre à cet email. Pour toute information, contactez votre bailleur. » Civilité déclarée (M./Mme, neutre si absente), pas de déduction par le nom. Cadence J-3/J/J+3/J+7/J+15, pas de mise en demeure automatique. Lien d'accès sécurisé LOYABLE, aucune API de paiement. Email locataire après confirmation du paiement avec reçu PDF existant, mêmes signature/logo/bandeau. WhatsApp wa.me reste manuel sans signature NAXA. Notifications bailleur avec état réel de l'email, jamais « envoyé » pour une tâche en file. Envoi manuel possible.

| CAP | Point | Couleur |
|---|---|---|
| 11 | Civilité et email dans fiche locataire Web/Android, sauvegarde et accès privé | 🟡 construit non qualifié |
| 16 | File serveur des échéances (scheduler SQL appelable, idempotence par échéance/étape) et demande manuelle de relance approuvée | 🟡 construit non activé |
| 16 | Journal/centre des échéances avec statut réel accepté/en attente/email absent | 🟡 construit, visible à actualisation ; push non raccordé |
| 15 | Création automatique d'une tâche email à insertion du reçu de paiement locatif confirmé et demande manuelle backend | 🟡 construit non transporté |
| 15/16 | Modèle email avec bandeau, signature et logo | 🟡 modèle à préparer/raccorder |
| 15/16 | Rendu PDF serveur fidèle au reçu existant, transport OAuth/SMTP, activation scheduler/push | 🔴 dépendances et travaux non terminés ; contact@naxa.cm non installé |

L'archive est la source du reçu, pas la déclaration de paiement. La file ne produit aucun envoi ni preuve fournisseur ; aucune planification active. Le worker futur doit assurer réservation exclusive/idempotence fournisseur, relecture du solde, rendu PDF officiel et consentement/coordonnées, secret côté serveur, acceptation fournisseur avant insertion ly_property_mail_sent, push bailleur. Les anciens replays restent historiques. Aucun workflow, aucune recette ni assertion modifiée, aucun déploiement ni frais. Cahier de charges mis à jour sur arbitrage explicite, N4 CAP-11/15/16 uniquement.

### Complément §120 — modèle et commande manuelle
Modèle serveur composeLoyableMail : FR/EN/ff-CM, bandeau sous le lien, signature L’équipe NAXA, logo officiel obligatoire en CID, reçu PDF obligatoire pour le type receipt, expéditeur fixé à contact@naxa.cm. Le lien relance ouvre l'espace authentifié (ciblage direct de l'échéance encore à réaliser) ; le lien reçu utilise la référence d'archive. Bouton manuel reçu locatif sur Web et Android, statut demande en attente ; le partage WhatsApp reste sans signature NAXA. Aucun email émis : transport, rendu PDF serveur, planificateur actif et push restent à construire/raccorder. Aucun test/workflow/déploiement.


## 121. Arbitrage utilisateur — arrêt des communications à la séparation bailleur-locataire (29 novembre 2026)
Règle normative N4 CAP-11/15/16/22 : dès la prise d'effet de la fin du lien locatif, aucun nouveau rappel d'échéance ni email de confirmation de paiement relatif à cette relation ne doit être généré ou envoyé, même manuellement depuis LOYABLE. Annuler les tâches en attente et les retries de cette relation, arrêter les notifications d'échéance du bailleur pour cette relation, empêcher la préparation de nouvelles relances WhatsApp wa.me. Les messages déjà remis au fournisseur ou ouverts dans une application tierce ne sont pas révocables. La règle est spécifique au rattachement/bail concerné (organisation, site, identifiant de relation), pas au seul email ou identifiant global du locataire. Préserver les autres locations actives, le compte personnel, le journal, les paiements et les reçus/quittances archivés selon droits existants. Aucun effacement ni annulation des écritures ou créances historiques. Une nouvelle relation ne réactive pas les anciennes tâches.

Implémentation exigée : utiliser l'état de relation déjà existant comme source d'autorité ; contrôle serveur à la création automatique/manuelle, au claim et immédiatement avant remise au transport ; annulation transactionnelle des tâches non remises lors de la rupture ; synchroniser rupture et réservation/remise pour réduire la fenêtre de course, tracer acceptation antérieure et états incertains sans fausse promesse de rappel. Bloquer les commandes clientes périmées/hors ligne, ne pas se fier au seul filtre UI ; journaliser le motif d'annulation et afficher le statut réel (jamais « envoyé » pour annulé). Préserver bandeau, signature/logo NAXA uniquement pour email et absence de signature NAXA pour WhatsApp. Pas de transport réel, secret, déploiement ni frais tant que les prérequis §120 restent indisponibles.

Recette bulk à préparer : rupture avant cadence, rupture après mise en file, après claim, retry après échec, demande manuelle de rappel/reçu après rupture, paiement confirmé tardivement, expiration du bail selon état effectif, tentative hors ligne resynchronisée, isolations par bail/site/org, locataire avec deux relations actives, nouveau rattachement sans rejeu de l'ancien, conservation des archives et preuve de non-envoi. Couvrir SQL/RLS/API/Web/Android et concurrence du worker avec transport simulé ; vérifier que le chemin actif reste fonctionnel et qu'un email déjà accepté n'est pas faussement déclaré annulé. Vert uniquement après preuves CI du commit concerné. État de cette entrée : règle documentée ; garde/annulation et qualification à réaliser ou vérifier dans le code, aucun vert revendiqué.

### Exécution §121 — garde SQL et annulation (29 novembre)
Commits 2045db74614a8fb381d24c65b5a2c6f59f468037 (schema N4) et d533b32e5d8d57adde9444753b5c8be4817c1968 (recette SQL). Réutilisation du rattachement N1 state=ended et de la clôture N4. Contrôle commun dû/bail/rattachement/organisation/compte actif/date de fin ; garde avant insertion avec verrou du rattachement ; annulation journalisée des jobs non acceptés à la séparation/clôture ; exclusion des relances en attente inéligibles du centre bailleur, garde du scheduler, trigger reçu, préparation transport et partage wa.me/publication. Conservation des preuves d'envoi et des archives. Recette ajoutée : annulation des jobs, refus de préparation/insertion, projection bailleur et ACL, avec assertion historique existante. Statut 🟡 : code et assertions committés, aucune exécution verte constatée ; validation de la concurrence, worker/transport, push et scheduler actif restent à réaliser. Le transport n'étant pas raccordé, aucune garantie d'annulation d'une remise déjà en cours n'est revendiquée. Aucun envoi réel ni déploiement effectué.


## 122. Passe bulk N4 — correction, qualification et reprise des communications
Périmètre CAP-10 à CAP-22 et arbitrages §119–121 exclusivement. Le cahier détaillé intègre maintenant l'arrêt des communications à la séparation (e3d58fd6). Aucun changement des règles fiscales, tarifs, paiement, N5 ou autres applications.
- Audit d'échec PostgreSQL : run 46281358941 (alias d.id dans projection) et 46281395739 (alias d.id dans commande manuelle reçu). Même conflit PL/pgSQL variable d / alias de table ; correction des trois occurrences dans projection et deux commandes manuelles (ecbaa565), sans retrait d'assertion. Le rejeu du candidat ecbaa565 46281489361 est SUCCESS sur les 2 jobs. Un garde provisoire sur création des échéances a été retiré pour préserver le traitement des créances historiques (6f9b4489) : seuls les envois et relances sont interdits après rupture.
- SQL : réservation exclusive par jeton/5 min, revalidation avant dispatch, acceptation avec ID fournisseur, retry limité à 5 tentatives sur rejet certain, état inconnu sans retry automatique (une remise HTTP ambiguë ne doit pas engendrer de doublon). Les messages déjà remis ne sont pas révocables. Les réservations ne constituent pas des preuves de livraison.
- Worker serveur : mail-worker.mjs réutilise le rendu receiptCanvas/stickerPdf officiel et les assets LOYABLE en Chromium local isolé, sans service tiers ni données réelles. gmail-transport.mjs prépare MIME texte/HTML/CID/PDF, utilisateur contact@naxa.cm exclusivement, OAuth fourni par serveur, classification des erreurs et réponse réelle avec ID avant marquage envoyé. Aucune activation réseau réelle, aucun secret. Scope OAuth gmail.send à provisionner séparément.
- Qualification directe SQL ajoutée : civilité/email, exclusivité réservation et rupture entre claim/dispatch, refus manuel, paiement tardif sans email, annulation et archives, bâtiments et rattachement même site, deux versions de fiches/quartier/pièces/équipements, photo et ACL, objectifs, propriétaire géré, affectation/rétroactivité, confirmation commission et projections. Candidat 2d0bc3ce, run [46281628530](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46281628530) SUCCESS : SQL LOYABLE_N4_PROPERTY_LEDGER_PASS (job 141404899013) ; 9/9 tests mail/Gmail, 0 échec (job 141404898737). Vert local des assertions dédiées, pas CAP intégral Web/Android/production.
- Qualification complémentaire (0ab39c77) : catégorie/prestataire de dépense, consentement/lien journal privé et révocation, rappel renouvellement et borne date. Campagne [46281772952](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46281772952) en cours au relevé. Campagne [46281700470](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46281700470) sur 2da60439 : SQL et mail-contract SUCCESS ; mail-real-pdf en cours. Ne pas déduire un vert pour le PDF réel avant son marqueur.
- Restants N4 : qualification directe des UI Web/Compose et interactions de toutes les nouvelles projections et agrégats (CAP-10/11/17/19/20/21/22), preuves physiques de transfert, hébergement privé/révocation effective et rétention à valider (CAP-11/12/14/15/17/18), automatisation récurrente et déclencheur réel (CAP-13/16/22), notification push et lien direct échéance, installation OAuth/boîte contact@naxa.cm et exécution planifiée du worker, validation du référentiel SYSCOHADA/TVA et des règles de révision/fin anticipée (CAP-20/22). Le partage WhatsApp reste wa.me, manuel, sans signature NAXA ni promesse d'accusé fournisseur. Aucune activation externe, aucun frais engagé, aucun déploiement. N4/R08 non certifié intégralement.


## 123. Correction des quatre points rouges N4 — 29 novembre 2026
- CAP-17 : run 46281772952, erreur « expense category/provider ». Hypothèse examinée : perte des champs au stockage vs visibilité de la mutation dans la même instruction. La recette a été scindée en mutation puis lecture persistée (b3f32b74), sans retirer aucune assertion. [46282407043](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46282407043) SUCCESS 3/3 : PostgreSQL, mail-contract, mail-real-pdf. Catégorie/prestataire, consentement et révocation du lien comptable, rappel de renouvellement sont validés au niveau SQL. CAP-17 rouge→vert local, pas de certification UI globale.
- CAP-16 : lien email ciblé ?due=<UUID> (1bec759f), ouverture authentifiée du panneau locataire, chargement automatique et sélection de l'échéance uniquement si renvoyée par le serveur autorisé ; affichage indisponible ou soldée si applicable (1e82e8c9). Aucun montant dans l'URL, aucune API paiement. Assertion texte/HTML ajoutée (8aa600d8). Build Web du run 46282448297 SUCCESS ; parcours Chromium complet 46282448341 encore en cours au relevé. Rouge→jaune construit.
- CAP-16/22 : sélection serveur service_role des événements échéance et renouvellement (86f9c5c0), ciblage des appareils non révoqués du bailleur actif et abonné, réévaluation relation/solde/dernière version du rappel, exclusion rupture/clôture/renouvellement, statuts distincts en attente et email accepté, payload de transport sans identité locataire ni montant. Nouvelle recette scope, séparation et rappel actif (68e03144). Le service retourne des candidats, pas des notifications envoyées ; réservation/ack de push, token FCM, transport réel et planification restent à raccorder, pas de faux vert. Rouge→jaune construit.
- [46282555344](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46282555344) SUCCESS 3/3 sur 86f9c5c0. [46282604863](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46282604863) : mail-contract SUCCESS, PostgreSQL et PDF en cours au relevé ; ce run inclut les nouvelles assertions SQL. Aucune extension, aucun déploiement, aucun email/push réel, aucun frais engagé. N4 non clos.


## 124. Qualification métier intégrale N4 — campagne bulk CAP-10 à CAP-22
Demande : priorité à la qualification de toutes les fonctionnalités métier, sans extension du cahier. Reprise des scénarios historiques SQL, GoTrue/REST/Storage/Chromium et Compose, aucun test supprimé. Matrice de couverture (preuves locales ; aucune promotion de CAP complet sur simple compilation) :
| CAP | Recettes historiques maintenues | Assertions dédiées ajoutées durant cette passe / réserve |
|---|---|---|
| 10 | logement, renommage, site | immeuble, fiche/champs, versions, quartier/filtre, photo réelle PNG/ACL Web et natif |
| 11 | recherche, téléphone, historique | email/civilité, persistance ; conservation/purge à arbitrer |
| 12 | contrat PDF, Storage privé, téléchargement, révocation et refus | partage physique/hébergement non qualifiés |
| 13 | échéances, arriérés, allocations, avances/remboursements | tous les offsets de relance et anti-doublon SQL ; scheduler réel non activé |
| 14 | déclaration, preuve PDF, décision et soldes | anciennes assertions préservées ; appareil physique/hébergement non prouvés |
| 15 | reçus PNG/PDF, QR, quittance et archives, PDF serveur | pièces email testées localement ; transport et partage physique non activés |
| 16 | relances graduées, approbation, publication, lecture | lien exact/accès interdit, solde modifié refuse partage, wa.me sans signature, email manuel, dispatch/acceptation fournisseur simulée, notification candidate/ACL, J-3/J/J+3/J+7/J+15 ; push/planification/Gmail réels restent non activés |
| 17 | devis/dépense, preuve, refacturation, paiement | catégorie/prestataire persistés et agrégat UI |
| 18 | réception, retenue/restitution, reçu caution | recettes historiques, partage physique non prouvé |
| 19 | période/site, attendu et dépense | comparatifs, catégorie, objectif, occupation et vacance ; rapprochement exhaustif de chaque agrégat restant à confirmer |
| 20 | journal, entrées comptables et CSV | consentement, lien privé, téléchargement invité, révocation et refus ; référentiel SYSCOHADA/TVA à valider |
| 21 | SQL registre/rattachement/convention | Web et natif : projection propriétaire, forfait confirmé, export CSV Web ; sélecteur/export physique natif non certifié |
| 22 | calendrier, préavis, renouvellement/clôture, demandes | rappel configuré et borne de date, projection et candidat push ; règles révision/résiliation à valider |
Commits de recette : 12164848 et 577195ee (module Chromium et raccordement), 5af84a4c (natif), f53d5424 (acceptation fournisseur synthétique et notification propriétaire), b696ea3a (cinq cadences, dates hors cadence, idempotence, ACL et séparation), eec0c027 / 2060bf40 (contradiction : une relance approuvée dont le solde a changé doit être refusée ; utiliser une nouvelle échéance et nouvelle approbation pour le cas positif, sans affaiblir la règle). Derniers résultats constatés : N4 [46283552475](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46283552475) SUCCESS 3/3 (PostgreSQL, mail-contract, mail-real-pdf), N0 46283552451 SUCCESS. Replays élargis [46283628788](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46283628788) Chromium et [46283634029](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46283634029) Android en cours au relevé. Les anciens replays 46283358477 et 46283411383 n'incluent pas les deux dernières corrections de scénario. Le vert des 7/7 de la campagne précédente n'est pas une preuve des nouveaux parcours. Pas de nouveau chiffre artificiel sur le registre historique 44, aucun déploiement, coût ou communication externe réelle. N4 reste ouvert jusqu'aux preuves terminales et réserves explicitement identifiées.

### Audit de l'échec Chromium 46283358477
Les parcours historiques sont tous passés jusqu'à LOYABLE_N4_ACCOUNTING_E2E_PASS. Le nouveau parcours CAP-10 s'arrête sur un timeout de sélection « Immeuble de rattachement » (ligne 21 du module). Analyse par contradiction : création immeuble et sélection logement déjà franchies, absence d'erreur serveur démontrée ; le select est imbriqué dans un label contenant ses options sans aria-label explicite, contrairement aux autres sélecteurs. Correctif 831cc3ee : nom accessible explicite, assertion inchangée, replay déclenché par le push Web. Échec non considéré comme corrigé au vert avant résultat du nouveau replay.

## 125. CAP-11 — correction du sélecteur et contact d'urgence
Le replay 46283832472 valide le nouveau parcours CAP-10 (LOYABLE_N4_CAP10_PROFILE_PHOTO_BROWSER_PASS) après le correctif du sélecteur d'immeuble ; il échoue ensuite sur le champ Civilité absent du locator exact (ligne 52). Contradiction : la lecture de la fiche et l'email ont réussi, aucune erreur métier de persistance constatée avant l'échec ; le select de civilité n'avait pas de nom accessible explicite. Correctif Web af967cff, Android ddee2f24, contrat SQL 0027ec01, email 1c248441. Trois civilités m/mme/mlle et valeur vide préservée ; libellés du contact et numéro explicitement d'urgence, paire facultative mais indivisible, numéro jamais substitué au numéro du locataire. Traductions UI FR/EN et libellés existants ff-CM, Mademoiselle conservé comme emprunt à valider linguistiquement. Recettes Web c548463f/b0ab1834, SQL 72427f63, mail 1b040d84, natif e50e095b : options, invalidité de contact incomplet, persistance, rejet civilité inconnue et absence des données d'urgence dans les mails. Pas de régression volontaire, aucune activation de transport ou migration hébergée. Résultats du nouveau candidat à relever ; N4 non clos.

## 126. Reprise bulk de qualification N4 — contradictions des scénarios
Preuves terminales : N4 46284667866 SUCCESS (PostgreSQL, mail-contract, mail-real-pdf, 3/3), N0 46284667836 SUCCESS, socle Web/Android 46284672236 SUCCESS. CAP-10 et CAP-11 : marqueurs LOYABLE_N4_CAP10_PROFILE_PHOTO_BROWSER_PASS et LOYABLE_N4_CAP11_CONTACT_BROWSER_PASS lus dans le run 46284614903, qui poursuit jusqu'à la création propriétaire. Échec de ce run : le texte « Propriétaire fixture » correspond à trois éléments (deux options et un paragraphe), non à un échec de la création. Correctif 2a24e489 : assertion du paragraphe exact et attente de l'affectation persistée avant filtre. Les parcours natifs 46283634029 et 46283628839 échouent à draft_reminder : la recette ciblait janvier 2027, futur par rapport à la date d'exécution. Le serveur refuse à juste titre les rappels gradués avant échéance. Correction 29323c24/cc6d2e51 : cas positif sur l'arriéré réel avec niveau 2 après approbation niveau 1, cas négatif ancien solde maintenu ; aucune modification de la règle métier. Noms accessibles explicites pour commission et durée de lien comptable (1673e320, efdf297c). Campagne Chromium 46285034964 et native 46285035003 lancées sur 2a24e489, résultats non terminaux au relevé. N4 reste ouvert ; aucun changement de périmètre, aucun transport réel, aucune dépense ni migration hébergée.

## 127. Qualification locale N4 du périmètre antérieur — 8/8 verts
Le 29 novembre 2026, le replay Chromium 46285034964 (2a24e489) est SUCCESS, avec marqueurs CAP10_PROFILE_PHOTO_BROWSER_PASS, CAP11_CONTACT_BROWSER_PASS, CAP17_19_21_REPORT_BROWSER_PASS, CAP16_DUE_WHATSAPP_BROWSER_PASS, CAP22_RENEWAL_BROWSER_PASS, CAP20_JOURNAL_SHARE_BROWSER_PASS et LOYABLE_N4_BROWSER_PASS. Le replay Android natif 46285035003 (même commit 2a24e489) est SUCCESS : LOYABLE_NATIVE_REAL_JOURNEYS_PASS, quatre tests connectés passés, zéro ignoré, zéro échec, constat terminal 16:45:59 UTC. Les autres preuves de la campagne sont N4 46284667866 (1b040d84, PostgreSQL/mail-contract/mail-real-pdf 3/3), socle Web/Android 46285002781 (efdf297c, 2/2), appareil Android 46284992989 (cc6d2e51, 1/1). N0 46285035220 (2a24e489) également SUCCESS, hors dénominateur des huit jobs. Ces résultats proviennent de commits successifs compatibles, pas d'une campagne atomique sur un SHA unique. Qualification locale des scénarios existants 8/8, sans assimiler ce chiffre à l'intégralité des exigences métier ou à la production. Les réserves §124 et suivantes subsistent : transport Gmail réel et identité contact@naxa.cm, planification/FCM, environnement hébergé et stockage, validation comptable/fiscale et juridique, export physique natif et autres preuves non acquises. Pas de déploiement ni frais.

## 128. Arbitrage architectural validé — multi-propriétaires et multi-associés
Cahier des charges §40, commit eca36d15714c95c627f407ef1e6568a93a56b711. Deux axes indépendants : monosite/multisite et options cumulables multi-propriétaires/multi-associés ; huit combinaisons, Access monosite simple, Premium dès multisite ou activation d'une option. La nouvelle décision remplace l'ancienne règle sans paliers, mais conserve une souscription par organisation et la référence de 1 000 FCFA/chambre ; aucun prix Premium arbitré, aucune modification tarifaire exécutée. Le titulaire Premium crée les comptes associés comme les concierges, définit parts et périmètres, conserve l'administration exclusive. L'associé a uniquement une visibilité Web/Android, sans mutation métier, cogestion, validation ni accès hors périmètre ; pas d'abonnement individuel. Historisation, somme des droits <=100% sur assiette/période commune, distinction propriétaire bénéficiaire/commission/associé, exclusion cautions, versements manuels et rapports privés. Réutiliser Auth/concierges, contrôles serveur/RLS, CAP-19/20/21 et notifications. Nouvelles exigences documentées uniquement, non développées, non qualifiées : réouvrir le complément CAP-21 en bulk avec matrice §40.4, ne pas reporter les 8/8 verts antérieurs à ce nouveau périmètre. Tarif Premium, assiette de distribution contractuelle et transition commerciale à arbitrer avant production.

## 129. Audit d'intégration et spécification du dernier chantier N4
Référence d'audit 7e3d7583e2887ca00fa9f75b4745da5df722dbee ; dernier replay N4 applicatif 2a24e489, 8/8 locaux antérieurs (section 127). Nouveau cahier dédié [architectures, responsables et associés](LOYABLE_CAHIER_DES_CHARGES_ARCHITECTURES_RESPONSABLES_ASSOCIES.md), commit 41928eae4deef36eaff61ef6ee395c579e53dbfc. Audit réel N1 schema/adapter, N2 subscription et gates, N4 workspace/bulk, Web owner-accounts/session/property-finance, Android OwnerAccounts/LoyableAuth/MainActivity, tests et cahier historique. manager existe déjà, provisionnement propriétaire par site déjà construit ; workspace N4 owner-only et bulk owner/tenant, pas de délégation manager complète ni associé ; entitlement Premium absent. Risque majeur : élargir ly_bill_owner ou exposer liste globale puis filtrer client ; interdit. Capitaliser sur manager sans rôle redondant, scopes, provisionnement, rapports, écritures et comptes existants. Responsable facultatif mono/multi, droits lecture/écriture explicites par action/site, supervision des concierges affectés, titulaire seul contrôle comptes, parts et conventions. Associé lecture seule métier, droits personnels limités (mot de passe/PIN, langue, acceptation juridique, notification lue, support) ; pas de mutations patrimoniales, approbations, données privées locataires, ni accès tiers. Scope et calcul serveur, quote-part versionnée et séparée des commissions/avances/cautions/fonds tiers. Huit architectures cumulables, même patrimoine et souscription ; tarif Premium non arrêté. Cahier mère §41 et cahier historique Markdown complétés. Registre ARC/RES/ASC et recettes discriminantes dans le document dédié, nouveaux groupes non qualifiés (pas de pourcentage artificiel). Prochaine passe : construction bulk des contrats de droits et projections puis parcours Web/Android en parallèle, audit contradictoire et recettes intégrales non-régression. Aucun code modifié, aucune recette nouvelle lancée, aucun déploiement ni frais. Les réserves production et validation d'assiette/plafonds restent distinctes.


## Firebase Android — configuration dédiée (29 novembre 2026)

- Projet Firebase `loyable-5a66e`, sender `389109647265`, app Android `1:389109647265:android:fb43e02c37dcf0f3042de0`, package `cm.naxa.loyable`. Les quatre secrets GitHub Actions LOYABLE_FIREBASE_PROJECT/SENDER/APP_ID/API_KEY et les secrets Edge LOYABLE_FCM_SERVICE_ACCOUNT_JSON et LOYABLE_PUSH_JOB_SECRET sont déclarés renseignés par l'utilisateur ; leur existence côté serveur n'a pas été contrôlée directement. Aucun secret privé dans le dépôt.
- Commits cd348ffc et 5b7a1996 : SDK Firebase Messaging selon le BOM GRILLAD, configuration Android générée depuis les quatre variables, refus de configuration partielle ou de projet différent ; compilation locale sans paramètres préservée ; auto-enregistrement FCM et collecte Analytics désactivés jusqu'au raccordement authentifié/consenti.
- Commit 8e5c4bb1 : workflow [LOYABLE Firebase Android](../../.github/workflows/loyable-firebase.yml), vérification de l'identité de configuration sans affichage des valeurs, tests unitaires existants, build et vérification signature APK debug. Statut 🟡 construit, résultat CI non constaté à ce relevé.
- Restants : autorisation de notifications Android, enrôlement/rotation/révocation des tokens liés à l'identité et à l'appareil, règles d'isolation, worker loyable-push, planification, déduplication et preuves réelles FCM, distribution APK. Ne pas promouvoir la qualification métier ni la production à partir du seul build. Aucun envoi réel, aucune migration Supabase, aucun déploiement explicite ni frais approuvés. Aucun autre produit modifié.


## Reprise LOYABLE — campagne commune Firebase et ARC/RES/ASC, 29 novembre 2026

Révision qualifiée : `f676a111e09c7f71267f123ce391069bb3b13344` ; branche `work/loyable-capitalisation-20261129`. Audit de reprise : cahier historique et prompts LOYABLE, cahier mère détaillé (§33–41), cahier complémentaire ARC/RES/ASC, continuité LOYABLE et famille, registre bulk, documentation NAXA (continuité et règle CI), code de qualification et inventaire JOBLY. Les décisions LOYABLE plus récentes prévalent sur les prompts historiques (branche dédiée, Web/PWA et CI autorisées pour la présente qualification). Aucun autre produit modifié. Audit documentaire ciblé, non-exhaustif sur tous les documents des donneurs ; JOBLY accessible via archive dans FAMILLE-NAXA, pas de dépôt autonome visible.

### Preuves CI constatées
9/10 workflows réussis ; 1 en cours ; 0 terminés non réussis. Ne pas déclarer le vert global avant les résultats terminaux sur le même SHA.

| Workflow | État au relevé | Run |
|---|---|---|
| /L/O/Y/A/B/L/E/ /N/2/ /—/ /P/o/s/t/g/r/e/S/Q/L/ /c/o/m/m/e/r/c/i/a/l/ /q/u/a/l/i/f/i/c/a/t/i/o/n/ | 🟢 SUCCESS | [46294533147](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533147) |
| /L/O/Y/A/B/L/E/ /N/3/ /—/ /i/s/o/l/a/t/e/d/ /s/y/n/c/ /r/e/c/e/i/p/t/s/ | 🟢 SUCCESS | [46294533106](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533106) |
| /L/O/Y/A/B/L/E/ /N/1/ /—/ /r/e/a/l/ /n/a/t/i/v/e/ /o/p/e/r/a/t/o/r/ /a/n/d/ /t/e/n/a/n/t/ /j/o/u/r/n/e/y/s/ | 🟡 in_progress | [46294533146](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533146) |
| /L/O/Y/A/B/L/E/ /N/4/ /—/ /r/e/a/l/ /p/r/o/p/e/r/t/y/ /r/e/n/t/ /l/e/d/g/e/r/ | 🟢 SUCCESS | [46294533086](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533086) |
| /L/O/Y/A/B/L/E/ /N/0/ /—/ /i/s/o/l/a/t/e/d/ /q/u/a/l/i/f/i/c/a/t/i/o/n/ | 🟢 SUCCESS | [46294533115](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533115) |
| /L/O/Y/A/B/L/E/ /—/ /e/x/a/c/t/ /m/a/r/k/e/t/i/n/g/ /s/t/i/c/k/e/r/ /q/u/a/l/i/f/i/c/a/t/i/o/n/ | 🟢 SUCCESS | [46294533139](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533139) |
| /L/O/Y/A/B/L/E/ /N/1/ /—/ /i/s/o/l/a/t/e/d/ /f/o/u/n/d/a/t/i/o/n/ | 🟢 SUCCESS | [46294533134](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533134) |
| /L/O/Y/A/B/L/E/ /—/ /F/i/r/e/b/a/s/e/ /A/n/d/r/o/i/d/ /c/o/n/f/i/g/u/r/e/d/ /b/u/i/l/d/ | 🟢 SUCCESS | [46294533094](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533094) |
| /L/O/Y/A/B/L/E/ /N/1/ /—/ /l/o/c/a/l/ /S/u/p/a/b/a/s/e/ /A/u/t/h/ | 🟢 SUCCESS | [46294533089](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533089) |
| /L/O/Y/A/B/L/E/ /N/1/ /—/ /A/n/d/r/o/i/d/ /d/e/v/i/c/e/ /q/u/a/l/i/f/i/c/a/t/i/o/n/ | 🟢 SUCCESS | [46294533111](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533111) |

- Firebase : BOM 33.7.0 conservé, job [141445882672](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533094/job/141445882672) SUCCESS, `BUILD SUCCESSFUL`, signature debug et identité Firebase embarquée vérifiées ; aucun besoin de nouveau projet, de changement Kotlin global ou de divulgation d'identifiants. Ce workflow ne publie pas d'APK et ne teste ni enrôlement backend ni livraison FCM.
- N4 SQL : [141445393940](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533086/job/141445393940), marqueurs `LOYABLE_ARC_EIGHT_CONFIGURATIONS_PASS` et `LOYABLE_ARC_RES_ASC_REAL_SQL_PASS`. Huit configurations, refus entitlement, absence de downgrade destructif, délégations lecture/écriture, isolation par site, plafond, supervision, parts cumulées <=100%, versement/annulation, révocation, ACL testés.
- Auth/Chromium : [141445393678](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533089/job/141445393678), `LOYABLE_ARC_RES_ASC_REAL_CHROMIUM_PASS` et `LOYABLE_REAL_CHROMIUM_PASS`. Espaces responsable et associé, session réelle locale, parcours locatifs historiques. Le lanceur natif impose cinq parcours nommés sans skipped ; résultat terminal à vérifier dans run 46294533146.
- JOBLY : [141445393746](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533115/job/141445393746), inventaire statique complet des 726 sources de l'archive, hash et intégrité contrôlés ; artefact 15323233232. Ne démontre pas compatibilité sémantique ou runtime de chaque module.
- Distinction impérative : vert des cas réellement exécutés != couverture complète de chaque exigence ARC/RES/ASC. Restent à rapprocher du registre §8 les tests de concurrence, toutes routes de refus/exports privés, clôture et arrondis, qualification FR/EN/Fulfulde et validation terrain. Réserves historiques : tarif Premium/assiette/plafonds à arbitrer, migration hébergée, Gmail réel, FCM/enrôlement/révocation sur appareil physique, App Links et distribution. Aucun déploiement ni frais engagé.
- Prochaine action : contrôler les deux runs Android 46294533111 et 46294533146, lire les traces en cas d'échec, correction par contradiction et replay commun sans supprimer de scénario. Si tous réussissent, consigner le vert de la campagne sur le SHA exact, pas une certification production. La présente écriture est documentaire, hors chemins de déclenchement des dix workflows LOYABLE.


### Clôture de la campagne commune — 29 novembre 2026, 18:27:31 UTC

🟢 10/10 workflows SUCCESS sur `f676a111e09c7f71267f123ce391069bb3b13344`, zéro en cours, zéro échec. Dernier run [46294533146](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533146), job [141445394165](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46294533146/job/141445394165), SUCCESS. Marqueur `LOYABLE_NATIVE_REAL_JOURNEYS_PASS: five connected native journeys passed, none skipped` confirmé dans les logs. Le parcours ARC/RES/ASC natif connecté et la campagne de non-régression sont qualifiés dans le périmètre des recettes exécutées. Progression 9/10 → 10/10. Firebase configuré et signé reste vert. Aucun code changé ni nouveau run déclenché par cette écriture documentaire. Les réserves de couverture exhaustive §8, de production (FCM physique, Gmail réel, migrations hébergées), et les arbitrages métier restent distincts du vert CI.


## Campagne B4/N4 — rejeu intégral simultané demandé le 29 novembre 2026

Révision commune `0be9a786f410087528da055274cdd565e0d4a968`. Dix workflows déclenchés par le registre bulk, constatés via GitHub Actions. Baseline précédente 10/10 SUCCESS. Aucun code fonctionnel modifié ni test retiré. CAP-10 à CAP-22 et ARC/RES/ASC, avec non-régression N0 à N4. Au relevé : 3 réussis, 7 en cours, 0 en file, 0 terminés non réussis.

| Workflow | Run | État |
|---|---|---|
| LOYABLE N4 — real property rent ledger | [46295514366](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514366) | in_progress |
| LOYABLE N1 — isolated foundation | [46295514388](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514388) | in_progress |
| LOYABLE — exact marketing sticker qualification | [46295514343](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514343) | in_progress |
| LOYABLE — Firebase Android configured build | [46295514379](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514379) | in_progress |
| LOYABLE N1 — real native operator and tenant journeys | [46295514324](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514324) | in_progress |
| LOYABLE N1 — Android device qualification | [46295514319](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514319) | in_progress |
| LOYABLE N1 — local Supabase Auth | [46295514327](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514327) | in_progress |
| LOYABLE N0 — isolated qualification | [46295514311](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514311) | success |
| LOYABLE N3 — isolated sync receipts | [46295514344](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514344) | success |
| LOYABLE N2 — PostgreSQL commercial qualification | [46295514984](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514984) | success |

La campagne rejoue les interactions déjà codifiées, positives et négatives. Ne pas assimiler le nombre de workflows au taux de couverture exhaustive des interactions : concurrence, toutes routes/exports, variantes linguistiques et preuves physiques/hébergées restent à qualifier selon le cahier. Prochaine reprise : audit des résultats terminaux du SHA exact, analyse contradictoire des échecs éventuels, correction et rejeu commun. Aucun déploiement ni envoi réel.


### Clôture de la campagne B4/N4 — 29 novembre 2026, 18:42:15 UTC

🟢 10/10 workflows SUCCESS sur `0be9a786f410087528da055274cdd565e0d4a968`. Zéro échec, zéro workflow en cours. Dernier [run Android natif 46295514324](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46295514324), job 141448477136, marqueur `LOYABLE_NATIVE_REAL_JOURNEYS_PASS: five connected native journeys passed, none skipped` confirmé dans les logs. Progression 90% → 100%. Qualification de toutes les recettes automatisées existantes, et non certification exhaustive des interactions non codifiées ni de la production. Réserves FCM physique, Gmail réel, migrations hébergées, concurrence et couverture exhaustive maintenues. Aucun code modifié, aucun déploiement.


## Campagne élargie B1–B4 — interactions et validation hébergée

Demande du fondateur : compléter les recettes et les exécuter simultanément même au-delà de 1000. Révision commune `f49a818a5e70326b15fb79595c289c2e0b49d838`, première extension `0128b9b7` suivie de l'ajout de deux courses PostgreSQL. 38 actions protégées + 82 opérations de workspace recensées ; 1364 cas HTTP planifiés par rôles et accès négatifs, projections positives, disponibilité documents FR/EN/FF. L'ACL teste effectivement RLS et privilèges directs de chaque table et RPC LOYABLE installé. Deux tests concurrents : 60%+60% (un seul succès), double création idempotente d'un logement (une seule ligne). Les dix workflows historiques sont préservés, les jobs indépendants partent en parallèle sous réserve des runners. Ne pas compter les 1364 cas comme des succès avant le marqueur de fin ni comme 1364 fonctionnalités positives distinctes. Les 3 cas de documents 503 signalent une absence de documents approuvés, pas une qualification linguistique.

| Workflow | Run | État initial |
|---|---|---|
| LOYABLE N2 — PostgreSQL commercial qualification | [46297348296](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348296) | success |
| LOYABLE N1 — Android device qualification | [46297348313](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348313) | in_progress |
| LOYABLE — Firebase Android configured build | [46297348361](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348361) | pending |
| LOYABLE N1 — isolated foundation | [46297348285](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348285) | in_progress |
| LOYABLE N1 — local Supabase Auth | [46297348357](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348357) | in_progress |
| LOYABLE — exact marketing sticker qualification | [46297348295](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348295) | in_progress |
| LOYABLE N1 — real native operator and tenant journeys | [46297348318](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348318) | in_progress |
| LOYABLE N4 — real property rent ledger | [46297348420](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348420) | in_progress |
| LOYABLE N0 — isolated qualification | [46297348342](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348342) | success |
| LOYABLE N3 — isolated sync receipts | [46297348335](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348335) | success |

Audit hébergé en lecture seule : projets FAMILLE-NAXA et NAXA actifs, PostgreSQL 17 ; aucun objet public table préfixé ly_ ou loyable dans les deux projets (requêtes catalogue), aucun Edge Function LOYABLE visible dans les listes retournées. Cela n'exclut pas des objets nommés autrement. Les contrats locaux ne sont pas déployés de façon démontrée ; aucune mutation distante effectuée. FCM : build Firebase précédent vert, enrôlement/livraison physique non démontrés, aucun appareil cible de test ni jeton disponible. Gmail : worker isolé, aucune preuve d'envoi réel vers une adresse de test autorisée. Migrations hébergées, App Links, distribution, parité exhaustive positive de chaque action, toutes interactions UI et langues restent non qualifiées. Ne pas modifier un environnement partagé ou envoyer à de vrais clients pour simuler une preuve. Aucune donnée utilisateur lue, aucun autre produit modifié. Prochaine reprise : contrôler tous les résultats de ce SHA, auditer les écarts par contradiction, corriger et relancer ; construire les variantes positives/UI manquantes et préparer qualification terrain sur environnement et destinataires de test dédiés.


### Correction ACL et reprise simultanée B1–B4

Échec prouvé : [job 141454215697](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348420/job/141454215697), SQL `invalid escape string`. Cause : chaîne ESCAPE de deux caractères, et non preuve de violation ACL. Correctif exact du préfixe ly_ par left(...,3), sans retrait d'assertion ni changement de droits. Les deux recettes concurrentes précédentes sont vertes : [job 141454215649](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348420/job/141454215649), marqueurs LOYABLE_CONCURRENT_SHARE_PASS et LOYABLE_CONCURRENT_IDEMPOTENCE_PASS. Matrice HTTP recalculée depuis le code : 38 actions protégées, 82 opérations, 1364 cas planifiés (pas des succès). Nouvelle campagne `0b73c7ec5f555ecb0c5cb97654577e11a707b5e2` : 0 réussis, 7 en cours, 3 en attente, 0 terminés non réussis au relevé.

| Workflow | Run | État |
|---|---|---|
| LOYABLE N2 — PostgreSQL commercial qualification | [46297560089](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560089) | in_progress |
| LOYABLE N3 — isolated sync receipts | [46297560077](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560077) | in_progress |
| LOYABLE N1 — isolated foundation | [46297560120](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560120) | in_progress |
| LOYABLE — exact marketing sticker qualification | [46297560108](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560108) | in_progress |
| LOYABLE N0 — isolated qualification | [46297560198](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560198) | queued |
| LOYABLE N4 — real property rent ledger | [46297560179](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560179) | queued |
| LOYABLE — Firebase Android configured build | [46297560073](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560073) | pending |
| LOYABLE N1 — real native operator and tenant journeys | [46297560112](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560112) | in_progress |
| LOYABLE N1 — local Supabase Auth | [46297560088](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560088) | in_progress |
| LOYABLE N1 — Android device qualification | [46297560101](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560101) | in_progress |

La veille corrective autonome horaire a été demandée mais sa création a échoué (limite de cinq tâches actives atteinte) ; aucune tâche existante désactivée sans arbitrage. Les comptes GoTrue dédiés sont des comptes réellement authentifiés sur environnement jetable, pas des comptes de production. Les validations hébergées/physiques et les cas positifs manquants restent ouverts ; ne pas entamer B5 avant qualification. Aucun déploiement ni envoi réel.


### Première exécution immédiate de la veille corrective — 29 novembre 2026

Veille LOYABLE horaire activée après mise en pause réversible du point hebdomadaire du portefeuille ; première exécution manuelle dans la conversation. SHA de qualification `0b73c7ec5f555ecb0c5cb97654577e11a707b5e2` : 6/10 SUCCESS, 4 non terminés, 0 terminés non réussis.
- ACL corrigée et qualifiée : 1510 contrôles, 0 violation ([job 141454869885](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560179/job/141454869885)).
- Les deux tests de concurrence sont à nouveau verts sur ce SHA ([job 141454869859](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297560179/job/141454869859)).
- Campagne précédente `f49a818a` : 1364 réponses HTTP conformes, 0 échec d'assertion, mais deux cas de documents approuvés EN et FF indisponibles (503 attendu comme diagnostic, non comme qualification linguistique) ; [job 141454214975](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46297348357/job/141454214975).
- Ne pas lancer de campagne en doublon tant que les recettes courantes sont actives ; aucune nouvelle correction fonctionnelle en l'absence d'échec avéré. Restent à compléter les cas positifs/UI, documents approuvés EN/FF, FCM physique, Gmail réel et backend hébergé. Aucun déploiement, aucun autre projet modifié. B5 demeure fermé.


## Préparation du chantier B5/N5 — coordination qualification et construction

Demande du fondateur du 29 novembre 2026 : accélérer la veille corrective B1–B4, préparer la construction B5 en coordination, développer en bulk, auditer chaque échec par contradiction et relancer les recettes sans régression. Cadences demandées 5 min (qualification) et 2 min (construction) non prises en charge par les tâches ChatGPT (minimum 1 heure) ; aucune nouvelle tâche ni suppression d'une veille existante effectuée dans cette passe. GitHub Actions déclenche les recettes sur push, sans attendre une cadence de contrôle. Le dernier contrôle sur `0b73c7ec5f555ecb0c5cb97654577e11a707b5e2` donne 9/10 SUCCESS, 1 en cours (46297560112), zéro échec terminal. La précédente règle de clôture B1–B4 avant bascule B5 reste applicable au feu vert de livraison ; le cadrage B5 ci-dessous peut avancer indépendamment. Ne pas attribuer un statut vert sans preuve de comportement effectif.

| CAP | Construction à reprendre du référentiel | Recettes positives / négatives à créer et vérifier |
|---|---|---|
| 23 | Identité locataire N1, dossiers par relation logement/bail, QR universel statique | Deux bailleurs, même compte, QR sans secret, isolation des dossiers, révocation d'une relation, suspension commerciale, droits historiques, non-régression reçus et contrats |
| 24 | Marketplace immobilière publique, annonces, recherche, disponibilité, photos | Publication autorisée, filtrage, retrait à expiration, republication éligible, refus lecture privée, pagination, disponibilité et cache |
| 25 | Publication personnel NAXA et non-partenaires selon droits et tarifs déjà approuvés | Création, validation, durée, audit, refus rôle tiers et accès dossier locataire, aucune nouvelle tarification |
| 26 | Ville/quartier et distance approximative, GPS facultatif | Recherche sans GPS, refus de permission, coordonnées invalides, confidentialité adresse exacte, cohérence Web/Android |
| 27 | Centre maintenance, signalement, triage, devis, affectation, intervention, preuve et clôture | Locataire limité à son logement, doublon, droits concierge/responsable, approbation humaine, transitions invalides, plafond, réouverture/reprise, historique et imputation idempotente |
| 28 | Missions prestataires NAXA SERVICES, uniquement Réparation/Menuiserie, sélection volontaire | Contrat API et accusé serveur, catégorie exclue, disponibilité, acceptation/refus, replay et panne, révocation et aucune diffusion automatique, aucune fusion de comptes |
| 29 | Conversation privée par mission, pièces et statuts délivré/lu | Participants autorisés, refus tiers et après révocation, intégrité des pièces, statuts confirmés, messages en double, reconnexion |
| 30 | Association explicite NAXA SECURITY org/site/caméra, lecture autorisée, jetons temporaires | Refus inter-org/site, expiration, révocation, absence de droit associé, dégradation matériel indisponible, qualification physique distincte |

Exécution à coordonner sur la seule branche LOYABLE : réutiliser les composants donneurs, ne pas modifier leurs applications ; tests SQL/ACL, API réelle locale, Chromium/Playwright et Compose ; parallèle par contrats indépendants, sans doublonner les campagnes actives. Toute correction a une preuve d'échec, hypothèses contradictoires et nouveau test discriminant. Les intégrations hébergées, FCM/Gmail réel, approbations juridiques/linguistiques et appareils physiques restent ouverts. Aucun compte client ou secret tiers réutilisé, aucun coût ni déploiement non autorisé. Ce registre est une préparation documentaire, pas une preuve de construction B5 ni un déclenchement d'agent supplémentaire.


### Premier passage agent B5 — 29 novembre 2026

Campagne B1–B4 `0b73c7ec` : 10/10 SUCCESS. Réserves couverture/production conservées. Agent construction B5 horaire activé, veille corrective maintenue. Première tranche CAP-23/27 : candidat SQL isolé, projection dossiers par relation active et création/lecture signalement par locataire, état reçu ou attente réactivation selon abonnement, idempotence, refus hors périmètre, révocation. Recettes SQL et ACL ajoutées dans nouveau workflow LOYABLE N5, avec replay commun des dix workflows existants. Pas encore raccordé API/Web/Android, aucune autre CAP déclarée développée, aucune preuve de succès avant CI. Documents légaux EN/FF, intégrations hébergées et matériel restent ouverts. Pas de déploiement ni modification d'autre application.


## Coordination des cinq agents LOYABLE — 29 novembre 2026

Cinq tâches horaires actives, toutes dédiées à LOYABLE (vérifié dans le gestionnaire). Créneaux locaux Africa/Douala : :06 intégrations CAP-28–30 ; :24 construction CAP-23–27 ; :36 B6 CAP-08–09/34–37 ; :48 B7 CAP-40, qualité et préparation B8 sans livraison ; :54 management des recettes B1–B7 et corrections B1–B4. Les anciennes tâches NAXA SERVICES, WideMeet et ZIPPLE ont été réaffectées ; GRILLAD et les deux points portefeuille restent en pause. Pas de suppression irréversible disponible. Les créneaux ne garantissent pas un parallélisme effectif ni un travail continu.

Chaque agent est propriétaire d'un périmètre distinct, lit HEAD et ce document avant mutation, utilise des commits atomiques avec contrôle HEAD, prépare une branche LOYABLE dédiée si conflit, ne force jamais. L'agent CI centralise les replays communs et n'en déclenche pas si une campagne identique est active. Les agents produit créent des recettes positives/négatives réelles et corrigent les défauts de leurs modules selon logs et contradiction. B6/B7 peuvent avancer sur contrats stables en parallèle sans fermer les gates antérieurs par anticipation. Les validations externes, comptes de test dédiés, FCM/Gmail, matériel, migrations hébergées, approbation juridique et langues restent explicitement distinctes. Aucun déploiement ni frais non approuvés. Objectif commun : toutes exigences métier qualifiées, et non simple nombre de workflows verts.


## Fermeture B5 — tranche CAP-23/27 et remobilisation des agents

Les cinq consignes autonomes ont été renforcées : produire du code ou des recettes vérifiables, contourner les erreurs de lecture par la méthode alternative, basculer sur une tranche indépendante si bloquée. Dernière campagne 374efaa1 : 11/11 SUCCESS ; SQL N5 et 1527 contrôles ACL sans violation. Cette tranche raccorde les trois opérations N5 locataire via la passerelle existante et les panneaux Web/Compose, ajoute un compte GoTrue isolé et une recette Chromium pour dossiers/signalement, vérifie idempotence et refus. Candidat en attente CI ; aucune CAP intégralement verte à ce stade. Les langues restent à valider humainement, le parcours Compose spécifique et les étapes de maintenance bailleur restent ouverts, comme CAP-24–26/28–30. Aucun déploiement ni autre produit modifié.


## B5 — qualification élargie des interactions et correction du banc (30 novembre 2026)

Construction précédente : `bfa892de` pages métier Web/Compose ; `2a63c5ef` et `07a8dbba` persistance et API locales, Marketplace publique, opérations et contrôles serveur. Les huit CAP ont une implémentation locale au moins partielle ; intégrations externes, workflows de publication assistée complète, photos, localisation GPS/distance, pièces jointes de mission, flux caméra et traduction FF restent non démontrés. Aucune CAP déclarée intégralement verte.

Première campagne fonctionnelle `4ccc6d3d2e68cff8920ae8d1c5851bd90dcc8db1` : socle SQL N5 vert, sept jobs CAP-24–30 rouges avant assertions métier. Preuve [job CAP-27 141626995496](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46351859803/job/141626995496) : `syntax error at or near "$"`, la fonction pg_temp.expect_state est écrite avec `$begin ... end$` au lieu d'un délimiteur dollar-quoté complet. Les schémas ont été créés et la configuration CAP a été lue avant l'erreur ; hypothèse d'un défaut métier non démontrée, cause commune du banc de qualification confirmée. Correction avec délimiteur nommé $expect$, aucune assertion supprimée ; fixture du second bailleur activée pour distinguer refus inter-org et suspension. La compilation Web/Android, Firebase, sécurité et recette appareil ont réussi sur 4ccc6d3d ; les anciens problèmes de compilation ne sont donc pas reproduits par ces workflows. L'ancien Android natif bfa892de a échoué dans tenantUniversalAccountAndMembership ligne 257 (ComposeTimeoutException lors du retour à l'espace bailleur) ; la cause métier/fixture/transport reste à isoler sur les résultats de la campagne courante, sans modifier le test à l'aveugle.

Extension : matrice HTTP B5 (34 opérations, 5 rôles avec comptes GoTrue réels isolés, 10 lectures + 24 écritures, 1346 cas programmés = 350 lectures/contrôles par rôle + 960 écritures/contrôles par rôle + 34 accès anonymes + 2 appels publics). Frontières app, appareil, identité/organisation falsifiées, corps non objet, cible invalide, confirmation, lecture autorisée/interdite, projection publique sans champs privés. Les suites SQL par CAP exécutent les transitions positives/négatives et les invariants sur des fixtures PostgreSQL ; huit jobs N5 parallèles, fail-fast désactivé. Le banc navigateur parcourt les pages publiques, locataire, propriétaire et publication assistée ; le banc natif ajoute un parcours propriétaire B5, sans assimiler ce parcours à toutes les actions Compose. Les données d'intégration simulées/seedées ne constituent pas des accusés réels externes. Ne pas comptabiliser les 1346 cas comme réussis avant marqueur terminal, ni comme exhaustivité du cahier.

Révision corrective commune `138421fdf1ba1e8260939c0bfb7c01e506c2b11f` — 11 workflows effectivement déclenchés ; relevé : 3 success, 8 en cours, 0 en attente, 0 terminés non réussis.

| Workflow | Run | État relevé |
|---|---|---|
| LOYABLE N1 — real native operator and tenant journeys | [46352284839](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284839) | in_progress |
| LOYABLE N1 — isolated foundation | [46352284857](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284857) | in_progress |
| LOYABLE N1 — Android device qualification | [46352284804](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284804) | in_progress |
| LOYABLE — exact marketing sticker qualification | [46352284777](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284777) | in_progress |
| LOYABLE N1 — local Supabase Auth | [46352284793](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284793) | in_progress |
| LOYABLE — Firebase Android configured build | [46352284760](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284760) | in_progress |
| LOYABLE N2 — PostgreSQL commercial qualification | [46352284779](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284779) | success |
| LOYABLE N3 — isolated sync receipts | [46352284769](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284769) | success |
| LOYABLE N5 — tenant and maintenance foundation | [46352284815](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284815) | success |
| LOYABLE N0 — isolated qualification | [46352284901](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284901) | in_progress |
| LOYABLE N4 — real property rent ledger | [46352284885](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284885) | in_progress |

Jobs N5 au relevé : postgres 141628314127: success; B5 CAP-25 — application functions 141628314242: success; B5 CAP-30 — application functions 141628314266: success; B5 CAP-26 — application functions 141628314321: success; B5 CAP-29 — application functions 141628314346: success; B5 CAP-28 — application functions 141628314382: success; B5 CAP-24 — application functions 141628314443: success; B5 CAP-27 — application functions 141628314451: success.

Suite : contrôler logs terminaux et marqueurs par CAP, diagnostiquer puis corriger les échecs effectivement constatés, compléter les parcours positifs UI/Compose et tous les rôles (concierge/support absents de la nouvelle matrice HTTP), concurrence et révocation des droits après replay, états externes, photos/pièces, validation publication/paiement non partenaire, GPS et flux caméra/jetons réels, FF et preuves physiques/hébergées. Aucun déploiement, aucun paiement/envoi réel, aucune autre application modifiée. Gate B5 ouvert.


### Extension B5 — sept rôles, parcours positifs et révocation après replay

Campagne 138421fd : 10/11 workflows SUCCESS, natif réel encore en cours au relevé. [Job HTTP/Chromium 141628314114](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352284793/job/141628314114) : marqueurs `LOYABLE_B5_INTERACTION_MATRIX {"operations":34,"roles":5,"planned":1346,"passed":1346,"failed":0}` et `LOYABLE_N5_ALL_PAGES_CHROMIUM_PASS`. Qualification SQL 8/8 confirmée. Le navigateur prouve les navigations et lectures, pas toutes les mutations UI.

Audit par contradiction du replay : l'ancienne branche de retour idempotent pouvait renvoyer un reçu historique avant de contrôler la révocation de conversation ou du périmètre concierge/responsable. Correction serveur : vérification des droits et relations actuels avant retour d'un ancien résultat ; aucune neutralisation de l'idempotence autorisée. Recettes discriminantes supplémentaires CAP-27 et CAP-29 : même event_id après révocation de la portée ou conversation, refus attendu. Extension HTTP par comptes GoTrue réels isolés : concierge et support, 34 opérations × 7 rôles, 1870 cas matriciels programmés (contre 1346, +524), plus parcours positifs indépendants : maintenance complète et reprise, refus concierge clôture, retrait/republication, AAL1 interdit/AAL2 TOTP réel pour publication assistée support, mission en attente, envoi concurrent idempotent, révocation conversation et caméra. Les accusés externes sont des fixtures locales explicites et non des preuves terrain. Aucun compte client ni envoi réel.

Révision corrective `af5034384ed7e110bd89449756499ed745119e0e`, 11 workflows déclenchés : 3 réussis, 8 en cours, 0 en attente, 0 terminés non réussis.

| Workflow | Run | État |
|---|---|---|
| LOYABLE N1 — Android device qualification | [46352804780](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804780) | in_progress |
| LOYABLE N1 — isolated foundation | [46352804687](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804687) | in_progress |
| LOYABLE N1 — local Supabase Auth | [46352804665](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804665) | in_progress |
| LOYABLE N1 — real native operator and tenant journeys | [46352804701](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804701) | in_progress |
| LOYABLE — Firebase Android configured build | [46352804794](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804794) | in_progress |
| LOYABLE N3 — isolated sync receipts | [46352804720](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804720) | in_progress |
| LOYABLE N2 — PostgreSQL commercial qualification | [46352804774](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804774) | success |
| LOYABLE N5 — tenant and maintenance foundation | [46352804827](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804827) | success |
| LOYABLE — exact marketing sticker qualification | [46352804776](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804776) | in_progress |
| LOYABLE N0 — isolated qualification | [46352804796](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804796) | success |
| LOYABLE N4 — real property rent ledger | [46352804800](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804800) | in_progress |

Jobs N5 : postgres (141629926898) : success ; B5 CAP-26 — application functions (141629927138) : success ; B5 CAP-25 — application functions (141629927150) : success ; B5 CAP-24 — application functions (141629927162) : success ; B5 CAP-27 — application functions (141629927200) : success ; B5 CAP-29 — application functions (141629927221) : success ; B5 CAP-30 — application functions (141629927241) : success ; B5 CAP-28 — application functions (141629927253) : success.

Prochaine reprise : vérifier les marqueurs de la matrice à sept rôles et du parcours positif, traiter les échecs terminaux, compléter les mutations UI/Compose non couvertes, les variantes manager/plafonds, publication assistée payée, GPS/distance, pièces jointes, passerelles NAXA SERVICES/SECURITY et validation FF/physique/hébergée. Gate B5 reste ouvert, aucun déploiement, aucun autre produit modifié.


## Fermeture métier B5 — tranche résiduelle, 30 novembre 2026

Référence précédente af503438 : 11/11 workflows SUCCESS, SQL B5 8/8, HTTP 1870/1870 et 38/38 contrôles complémentaires, Chromium vert et six parcours natifs connectés sans test ignoré ([run natif 46352804701](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46352804701)). Le vert CI ne constituait pas un vert métier exhaustif.

Travaux enregistrés sur la seule branche LOYABLE : `4e9e829f` historique privé par conversation (100 derniers messages), droit vidéo indépendant et révocable, nouveaux formulaires et mutations Chromium annonces/publication assistée/caméra ; `e08cd43b` proximité par centroïdes de quartiers, rayon, distance arrondie, point de recherche non conservé, position facultative Web et saisie Android ; `55ebe75e` registre privé des déclarations externes, contrôle humain support MFA, publication pour deux mois calendaires ; `37a00abfc` correction du schéma et allocation bornée des règlements (nombre de publications validées manuellement, référence du bailleur externe liée à la publication). Pas de collecte bancaire, pas de calcul automatique du quota ou du renouvellement : §6.2 conserve la décision ouverte cumulatif/simultané et règle de renouvellement. La procédure manuelle est une étape de contrôle, non une nouvelle tarification.

Audit par contradiction : campagne e08cd43b run 46354668340, 8 jobs N5 bloqués sur création SQL, erreur `mismatched parentheses` à la fin de la projection. Inspection du fichier : substitution JavaScript interprétant les séquences dollar-apostrophe des regex a injecté des suffixes, 11 définitions de ly_n5_application au lieu d'une. La révision 55ebe75e héritait de cette anomalie. Reconstruction à partir du schéma sain 4e9e829f, remplacement par fonction de substitution littérale, contrôle du nombre de définitions (1) et de la taille (41361 caractères). Nouvelle campagne SQL [46355003052](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355003052) : 8/8 SUCCESS, y compris CAP-25/26/29/30. Aucun assouplissement des assertions. La matrice HTTP étendue est planifiée, pas encore démontrée : 39 opérations, 7 rôles, 2148 cas matriciels prévus, en plus des parcours positifs et mutations UI.

Audit hébergé en lecture seule du projet FAMILLE-NAXA : tables sec_devices, sec_sites, sec_organizations, sec_memberships, sec_site_memberships et politiques SELECT authenticated effectivement présentes. Le contrat donneur apps/web/naxa-security/src/security-api.ts expose REST filtré par site et session dédiée ; sec_devices contient id, organization_id, site_id, label, kind, observed_at, pas de jeton de flux. Aucun point d'entrée Edge LOYABLE ni table ly_ identifiés ; pas de contrat de missions Réparation/Menuiserie LOYABLE identifié dans les ressources inspectées. Ni comptes clients, ni clés secrètes, ni données caméra, ni diffusion de missions, ni déploiement/mutation hébergée. Pas d'accusé distant fabriqué. Le rapprochement identité/organisation/site SECURITY, la session émise par SECURITY, la livraison/accusé NAXA SERVICES, le direct/replay et matériel restent bloquants pour le vert intégral.

### État de fermeture métier par CAP

| CAP | Tranche disponible | Reste ouvert |
|---|---|---|
| 23 | Dossiers/QR et contrôle relation | Historique documentaire après fin de relation selon droits validés, mutations UI/Compose et preuve bout en bout |
| 24 | Recherche et visibilité abonnement, mutations Chromium ajoutées | Photos publiées explicitement et sécurisées, pagination et accès direct, non-régression cache, mutations Compose |
| 25 | Registre règlement déclaré, activation humaine bornée, deux mois | Quota cumulatif/simultané et grille renouvellement à valider, export, preuve de paiement/justificatifs, parcours support MFA UI/Compose |
| 26 | Proximité par centroïdes et GPS Web facultatif | Référentiel de localités fiable à peupler, GPS Android facultatif, tests permission/refus et précision |
| 27 | Maintenance locale, triage/affectation/devis/reprise/clôture | Preuves et pièces, dépenses/imputation, plafonds et parcours mutations UI/Compose |
| 28 | Brouillons et états locaux en attente | Contrat et passerelle donneur réelle, sélection/acceptation/refus distante et accusés vérifiés |
| 29 | Historique et révocation, statuts locaux | Pièces jointes privées, pagination, livraison/lecture distante, mutations UI/Compose |
| 30 | Association locale, accès vidéo séparé | Authentification SECURITY, correspondance org/site/caméra distante, jetons temporaires, flux/replay/alertes, matériel |

Révision corrective 37a00abfc078bd7a0280a81a081baa354a604ff5 : 7 workflows automatiquement déclenchés par les changements ciblés, 2 SUCCESS, 5 en cours, 0 en attente, 0 terminés non réussis au relevé. Ne pas présenter cette campagne comme 11/11 : les workflows B2/B3/B4/sticker n'ont pas été relancés sur cette révision ciblée. Dernier ensemble commun vert af503438.

| Workflow | Run | État au relevé |
|---|---|---|
| LOYABLE N1 — Android device qualification | [46355002956](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355002956) | in_progress |
| LOYABLE N0 — isolated qualification | [46355002952](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355002952) | success |
| LOYABLE N1 — real native operator and tenant journeys | [46355002995](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355002995) | in_progress |
| LOYABLE N1 — isolated foundation | [46355003090](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355003090) | in_progress |
| LOYABLE N1 — local Supabase Auth | [46355002967](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355002967) | in_progress |
| LOYABLE — Firebase Android configured build | [46355002965](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355002965) | in_progress |
| LOYABLE N5 — tenant and maintenance foundation | [46355003052](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46355003052) | success |

Jobs B5 : postgres (141636950047) success ; B5 CAP-27 — application functions (141636950177) success ; B5 CAP-24 — application functions (141636950338) success ; B5 CAP-26 — application functions (141636950362) success ; B5 CAP-29 — application functions (141636950429) success ; B5 CAP-30 — application functions (141636950430) success ; B5 CAP-25 — application functions (141636950444) success ; B5 CAP-28 — application functions (141636950458) success.

Gate B5 ouvert. Les agents poursuivent uniquement leurs périmètres autorisés, avec priorité aux interfaces encore non couvertes et aux contrats donneurs ; pas de vert externe sans preuve, pas de frais ni publication non autorisés. FR/EN partiels et FF à valider ; ne pas assimiler la saisie manuelle à un GPS Android intégré.


## Extension du 30 novembre 2026 — notifications, module sécurité NAXA, support et arabe
Référence complémentaire : [audit et contrat transversal](LOYABLE_NOTIFICATIONS_SECURITE_SUPPORT_LANGUES.md). Demande fondateur : vrai centre de notifications, matrice événement/destinataire, reprendre le module interne NAXA (pas application autonome NAXA SECURITY) pour vidéo et compatibilité étendue, FAQ, livechat/support et arabe RTL en plus de FR/EN/FF. Les règles de ciblage et d'architecture sont des candidats à qualifier, pas des intégrations livrées. Conserver droits associés en lecture seule, délégations site, aucune diffusion automatique non autorisée.

Contrôle direct de 37a00abfc : 7/7 workflows, 18/18 jobs, 2148/2148 HTTP B5, 38/38 complémentaires (fixtures externes), six parcours natifs sans skip. 1364/1364 HTTP B1–B4, réserves documents EN/FF. Ajout registre initial 40 événements et tests unitaires de planification, workflow dédié N6 ; résultat CI non connu au commit. Résolveur DB, outbox, centre Web/Android, push réel, module vidéo, support distant et AR restent ouverts. Aucun autre produit modifié, aucun déploiement. Inventaire documentaire ciblé, pas audit intégral de chaque annexe de la famille.


### Qualification initiale du registre N6
Candidat 07cb9ce02583183341bd1ce9e1fbf04a044ddacf : [contrat notification 46356516579](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46356516579) SUCCESS ; [N0 46356516474](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46356516474) 4/4 jobs SUCCESS. Le contrat testé est un planificateur sur candidats déjà autorisés, pas un résolveur serveur ni une livraison effective. Gate B6 ouvert ; ne pas déclarer CAP-08/09/34 ou CAP-30 verts. Aucun envoi réel ni déploiement.


## Relevé de continuité — 30 novembre 2026 — qualification de 36d65060

**Gate B5/B6 OUVERT.** Révision de code examinée : `36d65060c71d3f56c9374a4c195b0b01742361a8`. Vérification directe de GitHub Actions et des journaux, distincte de la couverture métier et des résultats historiques. Relevé actualisé : 5/8 workflows SUCCESS, 2 échec(s), 1 non terminés ; 62.5% de workflows réussis, **pas** un pourcentage de complétude B5. La campagne dédiée interconnexions/arabe est rouge (0/2 jobs).

| Campagne | Preuve GitHub | État observé |
|---|---|---|
| Six parcours natifs historiques | [46363133225](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133225) | in_progress |
| N0 | [46363133240](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133240) | success |
| N6 contrat de routage | [46363133362](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133362) | success |
| N1 fondation Web/Android | [46363133342](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133342) | success |
| Firebase Android build | [46363133199](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133199) | success |
| Campagne applicative ciblée (Web + Android) | [46363133368](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133368) | failure |
| N1 Auth local / HTTP / Chromium | [46363133233](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133233) | success |
| Android émulateur général | [46363133253](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133253) | failure |

### Preuves positives, périmètre exact
- Job [141662616286](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133362/job/141662616286) : 42 tests / 42 pass / 0 fail du registre N6. Contrat de routage pur, non preuve de persistance ou d'envoi réel.
- Job [141662615914](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133233/job/141662615914) : SUCCESS ; `LOYABLE_B5_INTERACTION_MATRIX {"operations":39,"roles":7,"planned":2148,"passed":2148,"failed":0}` ; `LOYABLE_B5_POSITIVE_HTTP_PASS {"checks":38,"externalFixtures":true}`. Navigation Chromium B5 (public, locataire, bailleur, éditeur), responsable/associé, parcours historiques N2–N4, contrats, déclarations, relances, avances, refacturation, justificatifs, reçus, cautions, quittances, exports et authentification HTTPS réels sur pile locale. Le workflow applique N1–N5, pas le schéma N6 : ne pas étendre ce vert aux nouvelles fonctions SQL N6 ou aux fournisseurs réels. Les 2148 et 38 ne s'additionnent pas au nombre de workflows.
- Fondation N1 : 2 jobs réussis ; N0 : 4 jobs réussis ; build Android Firebase : réussi, pas preuve d'une notification livrée.

### Rouges — causes observées, hypothèses à départager
1. [Web 141662616219](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133368/job/141662616219) : Vite/Chromium préparés ; script application-journey.mjs ligne 51, timeout 30 s sur bouton exact arabe « إعلاناتي العقارية ». Élément trouvé puis détaché du DOM. Vérifier événements React, session/rafraîchissement, erreurs console/pageerror et réponses fixture ; ne pas conclure à une simple temporisation ou masquer le problème en forçant le clic. Rejouer la navigation, vérifier le maintien de la session et du composant, puis poursuivre toutes les assertions de la campagne.
2. [Android 141662616468](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133368/job/141662616468) : marketplaceArabicAndFaq, 1 test exécuté, échec ; assertion assertExists attend un nœud et en trouve deux pour Text + EditableText contenant « المدينة ». Hypothèse prioritaire : sélecteur trop large (libellé + champ). Inspecter arbre sémantique Compose, identifier le champ par rôle/testTag ou assertion exacte de sa fonction, ne pas supprimer une assertion ni déclarer le parcours vert. FAQ et autres assertions postérieures non démontrées.
3. [Android général 141662616050](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46363133253/job/141662616050) : 12 tests démarrés, 1 échec signalé, même marketplaceArabicAndFaq et même assertion. Ce rouge est une conséquence de la même anomalie, pas une troisième cause indépendante. Ne pas affirmer 11 pass sans décompte XML des succès/skips.
- 1 workflow(s) non terminé(s) au relevé ; aucun résultat anticipé.

### Capitalisation des constructions depuis le précédent relevé
- Commits `b60e5a31`, `cbda5452`, `983c0ba6`, `63ad36fa`, `beae2321`, `a2a6666c`, `cbb2102f`, `e8f2196e`, `33e6c601`, `e98e4c66`, `b48f0a08` : candidats N6, interfaces Web/Android, notifications, passerelle et vidéo (module interne NAXA), replay, RTC, partage d'écran consenti, pièces jointes, GPS et files externes. Construction != qualification.
- `c451c95a`, `e19c0172`, `75b94b8d`, `36d65060` : dictionnaires arabes Web (370 entrées au relevé précédent, pas une mesure de traduction exhaustive), 9 pages du catalogue B5 sur Web et Android, 35 libellés historiques Android supplémentaires, RTL. Traductions historiques résiduelles, PDF et CGU/confidentialité arabes approuvées encore ouverts.
- `3ca3d0f0`, `6b809ea7` : candidats émetteur/récepteur signés, reçus du support central, états de missions, devis et messages NAXA SERVICES. Adaptateurs destinataires stockés sur branche LOYABLE ; pas installés sur NAXA/NAXA SERVICES. Mapping réel des identités et prestataires, secrets/URL, autorisations réelles, remontée effective des réponses/états, interface du destinataire et preuve d'accusé réel non démontrés. Campagne ciblée repose sur fixtures synthétiques, n'a pas atteint ses validations d'interconnexion. Pas de faux accusé, pas de déploiement.
- N6 SQL complet, worker, appareils physiques, push réellement reçu, RTC/replay réels et toutes les interactions nouvelles restent à qualifier. Les recettes techniques dédiées n'ont pas été volontairement lancées dans la passe de construction précédente ; workflows automatiques préexistants distincts.

### Reprise impérative
Priorité : corriger les deux causes applicatives par contradiction, relancer les deux jobs dédiés et la non-régression Android impactée, vérifier logs et assertions terminales ; ensuite compléter les résiduels et qualifier le chemin réel avec autorisation avant fermeture. Ne pas transformer un échec en vert par changement d'exigence. Dans la présente passe, demande limitée au contrôle et à la mise à jour de continuité : aucune correction, relance manuelle ni mise en production.


### Veille centrale — extension B1–B4 des frontières de session
Base `5360b796039c104f15326cac440b5c6fc117d745`. Matrice HTTP étendue de 3 à 7 rôles authentifiés (locataire, éditeur, concierge, support en plus du titulaire, responsable, associé) pour refus application étrangère, installation invalide et appareil non lié ; contrôle documents AR ajouté, 503 demeure réserve juridique et non preuve de traduction. Exécution déplacée après provisionnement des fixtures B5 et MFA support. 120 cibles environ, 12 refus supplémentaires par cible ; compteur exact à lire dans le journal. Aucun changement de droits métier. Gate B1–B7 ouvert, preuve du nouveau SHA attendue ; campagne automatique à contrôler sans doublon. Échec Web historique 46364351749/job 141666466216 à suivre par propriétaire B5/B6, pas de correction spéculative. Aucun déploiement.


### Veille centrale — contrôle 718146b8 et correction de fixture
9/11 workflows success, 2 failures. HTTP B1–B4 2805/2805 (avant 1364, +1441), documents approuvés EN/FF/AR absents. B5 2148/2148 HTTP. Job 141671001821/run 46365770979 : architecture_members fixture ne fournit pas associate_scopes, proofs, proof_access exigés par le validateur; compléter fixture sans affaiblir validation. Job 141671001858/run 46365770940 : GoTrue /auth/v1/user 500 puis timeout découverte; ajouter assertion de réponse HTTP et contenu de l'accusé pour distinguer panne upstream et état UI, sans retry aveugle ni prétendre correction serveur. Gate ouvert; nouveau SHA à qualifier. Agents B5/B6 : conserver réserves externes; B7 : vérifier non-régression et juridique. Aucun déploiement.


### Reprise corrective Auth et Firebase — 30 novembre 2026
La campagne 8f7053ed : 7/7 jobs SUCCESS (Web/Android dédiés 2/2, N6 42/42, N0 4/4). Natif 5fd9fc85 : six parcours connectés sans skip. Auth 5fd9fc85 run 46367621548 : 2805/2805 B1–B4, 2148/2148 B5, 38/38 complémentaires, mais GoTrue 500 sur user et token après matrice et timeout Chromium Espace responsable. Firebase f2a7dd5e run 46367360394 : Maven Central 429 pendant résolution, configuration dédiée vérifiée. Candidat : consommation des corps HTTP en erreur sans journal de données sensibles, séparation des parcours Chromium et matrices HTTP sur deux piles locales indépendantes pour distinguer pression du banc et défaut Auth, diagnostics de statuts GoTrue, trois tentatives Gradle maximum uniquement sur 429 Maven Central, assertions APK et unitaires conservées. Aucun accès hébergé, aucune modification des droits, pas de retry de mutation Auth. Cause profonde GoTrue encore à confirmer ; verdict du nouveau SHA attendu. Gates B5/B6 ouverts pour couverture résiduelle et raccordements réels.


### Qualification corrective N6 — contrôle de compilation préalable
Campagne b394f630/run 46370616902 : 4/9 jobs verts, 5/9 rouges sur le même blocage de compilation de ly_n6_attachment (condition IF comparée à CASE sans parenthèses). Anomalie introduite par cbda5452. Le défaut précédent de déclaration vidéo et doublon est franchi. Candidat : limite calculée avant IF, invariants 6 photos / 20 autres pièces conservés, tests de seuil et idempotence/retirements ajoutés. Revue statique des 103 références public.ly_* : 102 définitions explicites et séquence d'identité RTC générée. Pré-gate PostgreSQL 17 sur N1–N6 avec inventaire attendu 22 tables, 42 fonctions, 37 triggers, RLS et ACL ; neuf jobs techniques dépendants de ce pré-gate. Pas de preuve de compilation avant le verdict CI, pas de déploiement ni qualification fournisseur réel. Auth Supabase 2/2, Firebase build, parcours natifs et N0 verts précédemment ; réserves externes et B5/B6 ouvertes.


### Registre de fermeture intégrale et correction du pré-gate N6 — 30 novembre 2026
[Registre des travaux restants CAP-01 à CAP-40](LOYABLE_REGISTRE_FINALISATION.md) : recensement par capacité, Marketplace autonome, arbitrages, intégrations et qualification. Run 46371838186 : compilation N1–N6 effective, catalogue 22 tables/42 fonctions/38 triggers ; échec du test attendu 37. Audit source : 16+5 notifications métier, 7+6 événements complémentaires, 1 mission, 3 synchronisations externes. Candidat : 38 attendus et comparaison exacte table/nom/fonction/événements/activation ; aucun trigger supprimé, RLS/ACL inchangés. Preuve CI du nouveau SHA attendue, neuf recettes dépendantes. Aucun déploiement ni autre application modifiée.


### Ordre de fermeture validé — maintenance puis Drive puis IA, Marketplace en dernier
Le 30 novembre, priorité explicite : CAP-27 maintenance, puis CAP-35 Google Drive, puis CAP-36 assistant IA ; Marketplace CAP-24/25/26 reporté en dernier parmi les chantiers métier. Interconnexions et réserves transversales conservées, aucun changement des autres produits. Baseline 8a0fa484 : bulk technique 10/10, N0 4/4, contrat notifications 1/1 ; 22 tables, 42 fonctions, 38 triggers, cinq SQL et 49 assertions JS vertes. Première tranche CAP-27 : historique de suivi immuable, demandes/réponses de précision, notes internes filtrées, proposition/annulation de visite, compte rendu locataire après clôture, droits par relation/site/rôle/appareil, rejouabilité et notifications persistantes. RPC local et route adapter ; recette SQL dédiée ajoutée, catalogue attendu 23 tables/43 fonctions/38 triggers. Interfaces Web/Android, schéma hébergé et transport réel non qualifiés. Devis détaillés/version/avenants, ordres de travail distants et indicateurs qualité restent ouverts ; aucun arbitrage inventé. Ne pas déclarer vert avant CI.


### Veille centrale — non-régression Auth sur schéma complet
Base cfe19f8be559b5709ccde48959743d348f378f2d. Preuves 46e64014 : run 46369477676, job 141682726679 HTTP 2805/2805 B1–B4 et 2148/2148 B5 ; job 141682726327 Chromium réel réussi après séparation des piles. Baseline technique 8a0fa484 run 46373587456 success. Écart CI : Auth ne surveillait pas les modifications N3–N6 et installait seulement N1–N5 ; ajout de quatre filtres et installation N6 sur les deux piles isolées, sans retirer aucune assertion. CAP-27 reste candidat, preuve sur nouveau SHA attendue. Pas de replay manuel redondant. Documents EN/FF/AR et preuves externes restent ouverts ; aucun déploiement.


### CAP-27 — poursuite construction métier et interfaces
Preuve cfe19f8b : 11/11 bulk technique, Auth 2/2, N0 4/4, notification 1/1 ; natif encore en cours au relevé. Nouveau candidat : signalement enrichi (catégorie, urgence ressentie, constat, accès), recherche de doublons probables sans suppression, suivi d'étapes et preuves par phase liées à une pièce privée réelle, UI Web/Compose pour suivi et pièces avec droits serveur et refus, API similar réservée au locataire. Tests SQL étendus. Pas de vert applicatif avant preuve, traduction FF et libellés natifs AR résiduels, date ISO Android à améliorer. Devis détaillés/versionnés/avenants, indicateurs qualité et raccordement NAXA SERVICES réels encore ouverts ; ne pas simuler. Aucun autre chantier métier modifié.


### CAP-27 — devis versionnés, avenants et qualité (candidat)
Baseline 954b44d5 : 31/31 jobs, 9/9 workflows, six parcours natifs sans skip, HTTP 4991/4991. Candidat : devis détaillé provenant d'un retour signé, quantité/prix unitaires/total recalculés en FCFA, diagnostic/périmètre/délai/garantie, chaîne de versions et parent, décision propriétaire motivée et figée, transmission via outbox et clôture distante interdite sans dernier devis approuvé et accusé. Anciens devis locaux montant seul restent historiques, nouvelle décision détaillée séparée. Indicateurs site et période : volumes, clôtures, reprises, moyennes sur échantillons réellement horodatés (pas de délai inventé). UI Web/Compose et candidat récepteur côté NAXA SERVICES enrichis dans LOYABLE ; installation, accès prestataire et transport réels non démontrés. Recette SQL étendue ; préflight 23 tables/45 fonctions/38 triggers. Aucun autre produit modifié. Recettes spécifiques UI et contrat donneur réel restent à compléter. Aucun déploiement.

Recettes applicatives ciblées : Chromium sur fixture synthétique (suivi, note interne, devis détaillé, décision et indicateurs, aucun accusé inventé) et Compose sur adaptateur de test injecté (devis, décision, indicateurs). La production continue d'utiliser l'API authentifiée ; ces recettes ne démontrent pas le transport réel NAXA SERVICES. Les anciennes assertions AR et interconnexion sont conservées.


### CAP-27/28 — correction Chromium et raccordement prestataire
60c013e0 : 21/23 jobs, Chromium timeout sur libellé Décision, Android ciblé vert, technique 11/11. Correctif : nom accessible explicite, contrôle visible et valeur sélectionnée, assertions maintenues. Audit NAXA SERVICES de la branche : vrai modèle ns_accounts/ns_members/ns_devices/ns_member_scopes/ns_sites/ns_organizations, gateway naxa-services-auth et AuthApi Android existants ; portail Web donneur reste aperçu sans session opérationnelle, ne pas contourner. Récepteur candidat complété : droits site/organisation/appareil/session contrôlés SQL et GoTrue par gateway, missions reçues, décision et devis prestataire avec versions/total, accusés séparés, file retour ordonnée signée, réception décision liée au devis, clôture distante vers work_completed puis clôture bailleur. Android NAXA SERVICES menu LOYABLE raccordé au gateway ; installation serveur et publication non effectuées. Aucun accès direct aux tables privées, aucun secret ni paiement ajouté. Qualification interproduits à lancer et vérifier ; Web donneur non raccordé tant que session sécurisée non qualifiée. Ne pas annoncer de service réel hébergé.

Audit hébergé en lecture seule 30/11 : FAMILLE-NAXA possède les six tables d'identité NAXA SERVICES et la fonction active naxa-services-auth v41 ; aucune table ly_ ni fonction LOYABLE identifiée. NAXA : aucune de ces tables ni Edge Function. Ne pas écraser la v41 par le candidat historique de branche ; qualifier puis réconcilier son code réel. Qualification interproduits locale : vrai SQL donneur et receveur sur PostgreSQL jetable, scénario identité/site/appareil, invitation, acceptation, devis, approbation, refus de clôture prématurée, retour et clôture bailleur ; tests HMAC retour séparés, build Android prestataire. Aucun hébergement modifié, aucun secret configuré.

Première recette dual-schema 46381686921 : transport signé vert, SQL bloqué avant recette par le ROLLBACK terminal volontaire du draft donneur. Correction limitée au pipeline jetable : substitution du seul rollback terminal en commit sur flux CI, draft d'origine conservé, contrôle ACL service_role explicite. Aucun changement hébergé. Chromium 4bbb90cb confirmé vert (10 parcours, dont maintenance détaillée).

### Qualification interproduits étendue — branche donneur dédiée
87f487b0 : SQL interproduits et HMAC verts (marqueur DUAL_SCHEMA_PASS), LOYABLE applicatif 2/2 et bulk 11/11 verts ; build donneur rouge AAPT sur ancienne branche (14 chaînes non échappées et données Room absentes). Contradiction : branche NAXA SERVICES de référence ab29e110 contient les ressources corrigées, Room et session Web réelle. Portage ciblé sans modifier la branche de référence : work/naxa-services-loyable-bridge-20261130, SHA 13bdd4e686998d0b6f4c659a52e42c3a97d2ab6b, Web et Android + route auth, non déployés. Qualification donneur épinglée sur ce SHA. Nouveau candidat LOYABLE : messagerie bidirectionnelle et accusés de lecture explicites, conversation déterministe partagée, callback signé vers RPC, test SQL deux sens, catalogue 39 triggers avec contrôle exact. Aucune installation hébergée ni configuration prestataire réelle. Ne pas confondre compilation avec interactions prestataire qualifiées.


### CAP-24 — pagination serveur et accès direct (30/11)
Base 15cd23661bda378813d40b29009f5e69e9892f5c. Recherche publique et authentifiée : offset borné syntaxiquement, ordre stable existant, filtre listing_id soumis aux mêmes conditions de visibilité. Six assertions SQL supplémentaires, aucune modification CAP-28–30. Recette automatique à contrôler, UI pagination et tests >100 annonces restent ouverts. Aucun déploiement.


### Reprise Marketplace demandée — 30 novembre 2026
Tâches planifiées désactivées sur demande (5 actives suspendues, 0 active après vérification). Priorité CAP-24/25/26 désormais avant Drive et IA. 15cd2366 : 22/22 jobs, interconnexion 4/4 incluant build Android donneur. 1f1b42a0 : 10 rouges, erreur SQL ligne 168. Audit diff : +448 lignes provenant d'une expansion de remplacement avec le motif JavaScript dollar-apostrophe ; trois duplications du suffixe, deux regex tronquées, filtre ville coupé. Préfixe et suffixe final identiques à la base qualifiée. Reconstruction ciblée de la seule fonction de recherche, maintien intégral du reste N5 et des six tests du candidat ; pagination bornée (1–100), offset, next_offset, has_more, ordre stable, filtre identifiant soumis à la même visibilité. Recette 102 annonces et pages disjointes ajoutée. Aucun rollback de branche, aucune modification de la maintenance/Drive/IA. Qualification à vérifier.

CAP-24 interfaces : pagination 20 annonces par écran avec requête appliquée stable, navigation précédent/suivant, recherche directe par référence, accès aux pièces et publication explicite pour propriétaire et éditeur dans les pages existantes. FR/EN/AR candidats ; FF reste à valider. Galerie publique dédiée, édition CAP-24/25, renouvellement et CAP-26 référentiel restent ouverts ; règles tarifaires non arbitrées non modifiées. Qualification à vérifier.

Recette corrective cb82c725 : compilation N5 verte, CAP-25 à 30 verts (7/8 jobs), CAP-24 atteint le test pagination 102 annonces puis échoue sur alias SQL `a` ambigu avec variable PL/pgSQL. Correction ciblée de l'assertion par alias de colonne explicites page_one.item et page_two.item, aucun changement de règle ni suppression de test. Nouvelle qualification lancée. UI pagination/direct/accès pièces commit 6b5f61f3 ; résultats en cours.


### CAP-24 — reprise métier avant UI/UX (30 novembre 2026)
Révision 1e910a21 : campagne N5 46388879353 8/8 SUCCESS, job CAP-24 141746028769 marqueur LOYABLE_B5_CAP_24_LOCAL_FUNCTIONS_PASS ; assertions pagination sur 102 annonces exécutées avec succès (fixture PostgreSQL, pas annonces réelles). N0 4/4 vert. Auth locale : real-local-auth (http) in_progress, real-local-auth (browser) in_progress. Priorité explicite : CAP-24 uniquement, construction métier du Marketplace ; conserver les interfaces en l'état jusqu'au modèle UI/UX transmis par le porteur. CAP-25/26, Drive, IA, hébergement hors passe. Cinq tâches précédemment suspendues ; aucune réactivation. Conserver le contrôle de visibilité sur recherche, détail, galerie, disponibilité et abonnement ; pas de publication implicite ni de tarification nouvelle. Qualification locale distincte de production.

CAP-24 tranche métier : édition des champs publics avec contrôle de version et rejeu, visibilité serveur commune recherche/détail/photos, retrait à l'inscription d'un bail non clos puis republication volontaire uniquement, unicité de publication partenaire par bien, recherche textuelle et borne minimale de loyer, consultation détaillée avec événement idempotent, statistiques quotidiennes bailleur sans IP ni identifiant visiteur (vues, non visiteurs uniques), projection privée enrichie. Recette 102 annonces conservée et complétée. API locale raccordée sans modification UI/UX. Délégation responsable non élargie sans permission de publication dédiée ; galerie UI, contacts publics, index/sitemap et mesures anti-abus/charge réelle restent à définir/qualifier. Aucun changement CAP-25/26 ni déploiement. Qualification du nouveau SHA à contrôler.


### CAP-24 — direction Marketplace validée par le porteur (30/11/2026)
Référence normative : §42 du cahier des charges maître. Direction Alibaba simplifiée : recherche et catalogue visuel, fiche minimale, budget loyer/caution, GPS automatique au formulaire bailleur si autorisé avec confirmation et visibilité exacte/approximative, carte externe, WhatsApp contact/partage et appel natif. Proposition privée (nom/prénom, âge, profession, occupants, loyer/avance proposés, WhatsApp, délai 24/48/72 h), notification persistante, Oui/Non, Oui ouvre WhatsApp prérempli sans engagement ni envoi automatique. Sticker marketing générique distinct du paiement, QR vers route Marketplace publique canonique à confirmer ; maquette QR non actif. Aucun ajout de favoris, comparateur ni réservation dans ce périmètre. CAP-24 en construction, CAP-26 contrat GPS partagé ; CAP-25, Drive, IA non modifiés. Révision da10e9a0 : N5, N0, B5-B6 technique, interconnexion, routing et native verts ; Auth HTTP verte, Auth Chromium rouge (job 141749289450, cause précise à auditer). Les nouvelles exigences §42 sont validées en direction, non développées/qualifiées par cette mise à jour documentaire. Aucun changement du code ni déploiement. Tâches restent désactivées.

Décision porteur : Marketplace public autonome /marketplace, navigation recherche uniquement, sans espace bailleur ni publication ni connexion sur cette page ; gestion et propositions dans espace privé. §42.7 du cahier maître. Implémentation engagée, non qualifiée ni publiée.

CAP-24 première implémentation §42/42.7 : route Web publique /marketplace autonome (logo officiel du dépôt, catalogue responsive, photos publiées, recherche loyer/caution, GPS recherche, carte/contact/partage, propositions), route privée intacte ; stockage GPS/conditions/contacts autorisés, RPC proposition privée partenaire et décision propriétaire, notification market.proposal, bridge Web. Anciennes annonces sans champs conservées pour migration ; formulaire privé sélectionne une annonce existante puis capture GPS automatiquement si non confirmée. Oui enregistre puis lien WhatsApp manuel (évite blocage popup ; ouverture automatique après décision à compléter). CAP-25 inchangé ; Android natif, langues complètes, test interactions, anti-abus hébergé, rétention, QR final et domaine à terminer. Aucune promesse de vert avant CI. Aucun déploiement.

CAP-24 complément : Oui enregistré serveur puis navigation WhatsApp même onglet (pas d'envoi automatique), lien de réouverture dans l'historique ; cookie d'installation temporaire non identifiant pour limitation du débit, verrou ordre annonce/proposition. Recette SQL marketplace distincte ajoutée au bulk technique : GPS approximatif et consentement, caution, proposition/idempotence, notification ciblée, isolation et décision, suspension. Toujours à qualifier. Aucune publication.


### Correction bulk CAP-24 — 30/11/2026
478c12d4 : 22/25 jobs verts, 3 rouges après achèvement Auth HTTP (vert) et Chromium (rouge). Causes vérifiées : SQL marketplace alias l.id ambigu avec variable composite l dans ly_n6_market_owner ; Android foundation téléchargement Maven Central HTTP 429 ; Chromium publication B5 UI fixture sur le même logement que N5 public fixture, devenu interdit par unicité des annonces publiées. Correction SQL alias distinct, fixture navigateur logement vacant indépendant, ajout d'une vraie assertion HTTP de refus de seconde publication sur le même bien et retrait du brouillon doublon ; sélecteur de page métier isolé du panneau privé complémentaire. Aucun assouplissement de règle ni suppression d'assertion. Retry Android limité à trois tentatives sur 429 Maven seulement, inspiré du workflow Firebase existant ; les autres échecs restent bloquants. Relance des campagnes sur nouveau SHA ; résultats à vérifier. Aucun déploiement, aucun autre chantier engagé.


### Contrôle terminal correctif 8a5ca295 — 30 novembre 2026
Révision applicative auditée : 8a5ca2951dc932bd2f1934f741ba226657077795. GitHub Actions : 7/7 workflows, 26/26 jobs SUCCESS, zéro échec, zéro en cours (campagne précédente 22/25). Runs : notification 46399277750 (1/1), N0 46399277997 (4/4), B5-B6 technique 46399278033 (12/12), interconnexion 46399277817 (4/4), fondation Web/Android 46399277826 (2/2), natif connecté 46399277906 (1/1), Auth HTTP/Chromium 46399278034 (2/2). Les trois anciens rouges sont fermés sur ce SHA : marketplace SQL job 141781490107 marqueur LOYABLE_MARKETPLACE_GPS_BUDGET_PROPOSAL_PASS ; Chromium job 141781203366 marqueur LOYABLE_REAL_CHROMIUM_PASS ; Android job 141781201837 BUILD SUCCESSFUL. Préflight job 141781202679 : 24 tables, 47 fonctions, 39 triggers. Maintenance job 141781490101 : LOYABLE_CAP27_FOLLOWUP_PASS ; interconnexion dual-schema job 141781202411 : LOYABLE_NAXA_SERVICES_DUAL_SCHEMA_PASS, Web/Android donneur et retour signé verts. HTTP job 141781202662 : B1-B4 2805/2805, B5 2148/2148, 38 contrôles positifs complémentaires avec fixtures externes (4991 au total) ; documents approuvés legal/en, legal/ar, legal/ff-CM signalés manquants. Natif job 141781202778 : six parcours connectés, aucun ignoré. Qualification locale/CI seulement : ni hébergement, ni transport prestataire réel, ni accès prestataire de production démontrés ; parité CAP-24 exhaustive, langues et QR public final restent ouverts, ainsi que le reste du registre. Aucun nouveau correctif applicatif nécessaire pour les trois échecs résolus ; aucune relance manuelle, aucun déploiement ni frais, aucune modification d'un autre produit. Cette mise à jour documentaire ne constitue pas une qualification d'un nouveau SHA applicatif.


### CAP-24 — tranche de parité et preuve dédiée (30/11/2026)
Base applicative 8a5ca295 : 26/26 verts. Audit §42 : ancienne recette Chromium ne visitait pas /marketplace ; Android public limité aux résultats textuels. Candidat : Web recherche texte, caution sur carte, retrait du GPS et rayon, retour catalogue sans lien périmé, édition versionnée et statistiques privées ; garde sur retour GPS tardif lors de saisie manuelle. Android recherche texte/caution, retrait GPS, détail public réel via RPC, galerie six photos max, GPS public et carte externe, dialer, WhatsApp, proposition consentie avec rejeu stable. Nouvelle recette Chromium sur route autonome, sans accès Auth, recherche, lien direct/rechargement, partage et résultat vide ; anciennes recettes conservées. Aucun QR canonique inventé, aucune publication ni changement CAP-25/Drive/IA. Traduction Fulfulde et couverture intégrale des interactions, partage canonique Android, GPS et propositions côté bailleur natif, limites/anti-abus hébergés et QR final restent ouverts. Verdict de compilation et CI du candidat attendu, aucun vert annoncé avant preuve.


### CAP-24 — construction métier résiduelle propriétaire et support marketing (30/11/2026)
Candidat Android 27b34e41 : API propriétaire authentifiée (owner seulement, RPC existants), choix annonce, configuration caution/avance/contacts, GPS ponctuel si permission déjà accordée, refus, saisie manuelle, précision et paramètres, confirmation exacte/approximative, édition versionnée et statistiques privées. Propositions reçues, Oui/Non persisté, WhatsApp uniquement après confirmation et réouverture sans nouvelle décision. Partage Android activé uniquement si LOYABLE_MARKETPLACE_URL HTTPS /marketplace explicitement configuré. Candidat Web : sticker recherche distinct du paiement, logos officiels du dépôt, QR généré depuis VITE_LOYABLE_MARKETPLACE_URL configurée après validation, zone calme quatre modules, export PNG/PDF, aucun QR actif si configuration absente. Traduction EN/AR du formulaire public et nouveaux écrans natifs ; Fulfulde et relecture des autres libellés ouverts. Aucune relance manuelle ni déploiement ; workflows automatiques selon filtres de branche. Compilation, interactions exhaustives, décodage du sticker, confidentialité métadonnées photos côté serveur, URL canonique et anti-abus hébergé à qualifier. CAP-24 non fermé.

CAP-24 complément photos : état publié/privé remonté par le serveur, publication et retrait volontaire accessibles Web/Compose, réencodage JPEG des photos de publication uniquement (1800 px max, limite 2 MiB) pour supprimer les métadonnées dans les parcours clients ; autres justificatifs conservés intacts. Le réencodage client ne constitue pas une protection serveur contre appels directs ni photos historiques : contrôle serveur et réconciliation des anciens médias restent à fermer avant exposition publique. Aucune recette manuelle ni publication.


### Capitalisation définitive des acquis verts — 30/11/2026
Révisions de preuve 6c43e3ab et 20445079 : 9 campagnes consolidées, 28/28 jobs SUCCESS, 0 rouge, 0 en cours. Révision 20445079 limitée à l'import Compose dp. Preuves : N0 46405978953 (4), technique B5/B6 46405978893 (12), interconnexion 46405978719 (4), notification 46405978792 (1), HTTP/Chromium 46405978699 (2), fondation 46406518587 (2), Firebase 46406518593 (1), émulateur 46406518536 (1), natif connecté 46406518574 (1 ; six parcours, aucun skip).
CAP-24–30 : acquis fonctionnels locaux clos et capitalisés, campagne 1e910a21 / 46388879353 : CAP24 141746028769, CAP25 141746029025, CAP26 141746028818, CAP27 141746028853, CAP28 141746028859, CAP29 141746029047, CAP30 141746028980 ; compilation 141746028315. Ne pas reconstruire ces acquis. Les extensions et réserves non couvertes gardent leur propre statut, sans rétrograder les preuves historiques. Marketplace GPS/budget/proposition 141804565874, maintenance 141804565850, médias 141804565756, support 141804565839, double schéma prestataire 141804309789, route publique Chromium 141804309915, natif 141806175896. Aucune preuve de campagne exhaustive sur SHA unique ni production ; QR canonique, protection serveur métadonnées, traductions, référentiel GPS, règles quota/renouvellement non arbitrées et intégrations externes restent séparés.
Décision de reprise du porteur : clore les acquis verts des derniers chantiers puis engager CAP-35 Google Drive et CAP-36 Assistant IA, en parallèle sur contrats indépendants. Aucun déploiement ni frais. Aucun changement d'un autre produit.


CAP-35/36 construction initiale (30/11) : fbca9f06 RPC propriétaire actif et appareil vérifié, projection explicite 11 collections du registre, SHA256 canonique serveur, comparaison sans écriture (restauration bloquée en toutes circonstances à ce stade), agrégats période/site, impayés, marge indicative non trésorerie, occupation actuelle et baux sous 30 jours, conseils déterministes. Web archive locale AES-GCM 256 et PBKDF2-SHA256 600000, aperçu/comparaison ; Web/Compose assistant. Pas de Google OAuth ni transfert Drive réel, pas de pièces ni restauration effective, pas de planification ou clé hébergée ; Fulfulde, filtre site UI, validation des règles comptables et recettes UI dédiées restent ouverts. Le socle n'est pas CAP-35/36 clos. Recette SQL owner-tools ajoutée, aucune preuve de réussite avant CI. Aucun déploiement.


### CAP-35/36 — compléments jaunes (30/11/2026)
30f7aa7f : assistant Web/Compose filtre sites autorisés, comparaison mois précédent, projection contractuelle au premier jour du mois suivant explicitement non garantie, questions/réponses déterministes FR/EN/AR sur les chiffres, refus des sujets non couverts. dfb8d1fc : Web OAuth Google Identity Services scope drive.file, jeton en mémoire, dossier dédié, liste paginée, upload uniquement chiffré, téléchargement/aperçu, révocation explicite, configuration VITE_LOYABLE_GOOGLE_DRIVE_CLIENT_ID requise ; Android archive AES-GCM format v1 via sélecteur de documents (Drive si disponible), comparaison sans écriture. Preuves externes OAuth, transfert réel, interopérabilité Android/Web et recettes UI ouvertes. Restauration effective, pièces jointes, planification automatique et Fulfulde complet restent à construire. Aucun déploiement ni frais, conserver les acquis CAP-24–30.


CAP-35 complément d57071a8 : manifeste d'origine SHA-256 persistant, export des pièces N6 actuellement autorisées (photos annonces, preuves maintenance, pièces de mission ; maximum 4 MiB brut), reprise des pièces manquantes attestées, recontrôle droits et limites, aucun remplacement, aucune publication, aucune écriture financière. UI Web/Compose ajoutée, archive mixte chiffrée et confirmation. Planification Web ponctuelle 5/15/30 minutes dans la session ouverte avec consentement et phrase en mémoire uniquement, pas de tâche hors session ; fréquence durable et sauvegarde automatique Android restent ouvertes. Les pièces N4 Storage et la restauration complète du registre restent ouvertes ; Fulfulde et qualification réelle OAuth non démontrés. Test SQL ajouté ; aucune preuve du nouveau SHA avant CI. Ne pas déclarer vert intégral.


### CAP-35/36 — contrôle correctif et localisation (30/11/2026)
Révision 694b6238, campagne 46411522546 : 14/14 jobs SUCCESS, dont PostgreSQL preflight 141823367171, SQL owner-tools 141823582016 et JS owner-tools 141823581632. Erreur initiale SQL d57071a8 (parenthèses de CASE dans contrôle quota) corrigée, aucune assertion retirée. Test restauration média manquant, refus inter-org, confirmation obligatoire, refus archive altérée et non-écrasement qualifiés sur fixture. Les acquis techniques antérieurs sont rejoués dans ce bulk. 2966c4fe : 109 occurrences de libellés Fulfulde candidates sur écrans propriétaire, sans validation linguistique humaine, et garde d'annulation de planification Web avant transfert ; recettes applicatives 46411881711, 46411881818, 46411881729, 46411881766, 46411881758 lancées, résultats à vérifier. La portée de restauration reste limitée aux pièces N6 manquantes attestées ; pièces N4 Storage, restauration métier complète du registre, planification durable hors session et OAuth réel restent ouverts. Aucun frais ni déploiement. Acquis verts CAP24–30 conservés.


### CAP-35 — configuration OAuth Web (30/11/2026)
Client OAuth Web public fourni et confirmé par le propriétaire, projet loyable-5a66e : intégré comme valeur par défaut de la configuration Web, remplaçable par VITE_LOYABLE_GOOGLE_DRIVE_CLIENT_ID. Google Drive API activée, audience de test et scope drive.file confirmés par le propriétaire. Identifiant public uniquement, aucun secret ni jeton ajouté. Origine HTTPS autorisée et consentement/transfert réel encore à vérifier ; Android direct nécessite client distinct lié au certificat de signature réel (SHA-1), non attesté dans le dépôt. Aucun déploiement, aucune facturation, aucune modification Auth LOYABLE. Test de format ajouté.


### Signature Android / OAuth Drive (30/11/2026)
Révision 0381ba09 : six campagnes terminées SUCCESS (46416635312, 46416635287, 46416635411, 46416635296, 46416635466, 46416635320). La configuration Web est intégrée et qualifiée localement ; OAuth réel reste à démontrer. Firebase ne présente aucune empreinte SHA selon le propriétaire. Préparation Gradle de la signature release opt-in et workflow manuel de qualification de l'APK par comparaison du SHA-1 ; aucune clé générée ou installée, aucun secret ajouté, aucune signature réelle ni publication. Guide LOYABLE_SIGNATURE_ANDROID.md ; clé stable sous contrôle propriétaire, création après vérification d'une éventuelle clé antérieure. CI debug inchangée. Android Drive direct encore à intégrer.


### Certificat public communiqué par le propriétaire — 30/11/2026
Package : `cm.naxa.loyable` ; alias : `loyable` ; fichier privé local : `loyable-release.p12`.
- SHA-1 : `B9:A6:13:99:39:A3:0B:A8:08:A0:09:8F:E7:BA:63:66:E2:EA:DE:44`
- SHA-256 : `EE:4A:E5:8C:EE:D8:7F:DD:95:76:F0:37:F2:BD:3B:2D:EA:DC:01:35:05:1A:22:58:00:0C:31:B7:7B:86:F4:93`
- Validité déclarée : 30/11/2026 au 17/04/2054.
Empreintes publiques reçues, pas encore vérifiées sur APK signé. Inscription Firebase et client OAuth Android à confirmer. Clé privée et mots de passe non reçus : conservation propriétaire et secrets de l'environnement CI dédié, jamais dans le code ni dans la base ou le Storage Supabase. Aucun déploiement, aucune dépense.


### CAP-35 — suivi de configuration Google Drive / signature Android (30/11/2026)
**État actualisé, remplace les réserves historiques concernant la création du certificat et des clients OAuth.**
- VERT configuration confirmée par le propriétaire : JDK installé, certificat permanent PKCS12 créé localement (alias loyable), empreintes publiques SHA-1 et SHA-256 capitalisées ci-dessus, ajout des deux empreintes dans Firebase loyable-5a66e confirmé.
- VERT configuration confirmée par la console communiquée par le propriétaire : client OAuth Android « LOYABLE ANDROID DRIVE » créé, package cm.naxa.loyable et SHA-1 B9:A6:13:99:39:A3:0B:A8:08:A0:09:8F:E7:BA:63:66:E2:EA:DE:44 concordants. Client ID Android non encore transmis, donc non intégré.
- VERT acquis Web : API Google Drive activée, consentement OAuth créé, audience de test et scope drive.file confirmés ; Client ID Web public intégré sur 0381ba09, six campagnes GitHub Actions SUCCESS (références ci-dessus). Aucune preuve de consentement réel / transfert Drive réel à ce stade.
- JAUNE signature CI : Gradle release opt-in et workflow manuel préparés sur 849e2034. Clé privée et mots de passe restent sous contrôle du propriétaire ; configuration de l'environnement GitHub loyable-signing et de ses secrets, variable LOYABLE_SIGNING_SHA1, compilation release signée et contrôle SHA-1/SHA-256 à réaliser. Ne pas utiliser un certificat debug temporaire ni régénérer la clé. Workflow_dispatch requiert la présence du workflow sur la branche par défaut ; pas de fusion sans autorisation.
- JAUNE CAP-35 : récupérer le Client ID Android public, construire l'autorisation Drive native distincte de l'authentification interne, vérifier sur APK signé le consentement, dépôt d'archive chiffrée, liste, téléchargement, révocation, interopérabilité Web/Android ; preuve distante Web également requise. Les réserves antérieures relatives à la restauration complète du registre, pièces N4 Storage, planification durable et localisation restent ouvertes.
- Prochaine action propriétaire : transmettre le Client ID Android public, puis configurer les secrets CI sans partager de clé privée ni mot de passe dans le chat. Supabase demeure inchangé pour ce chantier, état distant non réaudité. Firebase Spark conservé ; aucune dépense, publication, fusion ou modification de l'authentification LOYABLE.


### OAuth Android — identifiant confirmé (30/11/2026)
Client ID public LOYABLE ANDROID DRIVE : `389109647265-9cajoevk8g5jqm4n7mac8bq5doq2huqd.apps.googleusercontent.com`. Transcrit depuis la console et confirmé par le propriétaire. Intégré dans BuildConfig Android sous LOYABLE_GOOGLE_DRIVE_ANDROID_CLIENT_ID (identifiant public, aucun secret). Package et SHA-1 concordants d'après configuration propriétaire. Cette étape clôt la collecte de l'identifiant et sa configuration de compilation, pas l'autorisation Drive native elle-même : développement du flux, preuve de compilation, consentement réel, transferts chiffrés et révocation sur APK signé restent à qualifier. Prochaine intervention propriétaire : secrets de signature CI dans l'environnement GitHub loyable-signing, sans partager la clé ni les mots de passe dans le chat. Aucun déploiement ni frais.


### Arbitrage propriétaire — report de la signature permanente au dernier bulk (30/11/2026)
Le propriétaire autorise la poursuite de la construction LOYABLE sans attendre la configuration des secrets de signature. Conserver les deux clients OAuth publics et les empreintes Firebase déjà configurés, ainsi que la clé PKCS12 locale sous contrôle du propriétaire. Le développement métier CAP-35/36 et des autres exigences résiduelles, l'intégration Drive Android et les recettes locales/CI debug restent dans les bulks de construction concernés. Reporter au dernier bulk de finalisation uniquement la mise en place sécurisée des secrets de signature, la production et vérification de l'APK signé permanent, et les preuves OAuth Android réelles qui dépendent de ce certificat (ainsi que les qualifications externes finales non réalisées). Aucune suppression de critère, aucune déclaration verte anticipée : ces obligations restent jaunes et bloquent la livraison définitive tant que non prouvées. Le report ne dispense pas de tester les fonctionnalités via fixtures et de corriger les régressions. Aucune dépense, fusion, publication ou régénération de clé autorisée. Prochaine intervention propriétaire à la finalisation, conserver le fichier et son mot de passe séparément et en sauvegarde sécurisée.


### CAP-35 — construction Google Drive natif (30/11/2026)
07e98f8c : ajout AuthorizationClient Google Play Services auth 22.0.0, scope exclusif drive.file, consentement par PendingIntent, contrôle scope et jeton en mémoire de l'écran propriétaire, aucune substitution de l'Auth interne. Dossier dédié et appProperties compatibles avec le Web, liste paginée bornée, upload uniquement archive chiffrée LOYABLE-CORE-1, téléchargement limité avec contrôle de l'identifiant, aperçu via le comparateur serveur, restauration média avec confirmation existante. Révocation explicite via endpoint Google et fermeture locale distincte, expiration HTTP 401 traitée, sélecteur Android préservé. Ajout de tests JVM des limites de téléchargement, identifiants et scope. Libellés FR/EN/AR et candidats Fulfulde. L'accès réel par package/certificat et la visibilité des archives entre clients OAuth Web/Android restent à prouver au dernier bulk ; pas de refresh token, planification durable ni stockage N4/registre complet traités ici. CI initiale 46426275860, 46426275918, 46426275905, 46426276013 lancée, résultats de la dernière révision à vérifier. Aucune dépense ni déploiement.


### CAP-35 — extension des recettes techniques / interactions Android (30/11/2026)
Acquis sur 683f928a : qualification fondation 46426431891 SUCCESS, Firebase 46426431932 SUCCESS, émulateur 46426431882 SUCCESS ; parcours natifs 46426431975 encore en cours lors de la vérification. Ces campagnes précèdent l'extension instrumentée, ne pas les confondre avec la nouvelle preuve. bb43c031 et 12c2f30b : transport Drive injectable uniquement via constructeur interne, 8 recettes instrumentées (dossier, pagination, upload chiffré, refus plaintext, téléchargement borné, isolation liste, doublons, 401/redirections, révocation et intégrité cryptographique) et 7 parcours Compose (refus locataire, consentement scope insuffisant, connexion/actualisation/fermeture/reconnexion/révocation, aperçu et confirmation restauration, upload avec confirmation de phrase, expiration, échec révocation). Verrou sélecteur fichier/autorisation en attente et nettoyage de l'état après expiration, contrôle organisation côté UI et serveur. Trois tests JVM précédents conservés. Gate XML CI exige 8+7 noms sans skip, indépendamment du statut global. Les réponses OAuth/Drive et backend de ces tests sont simulées ; aucune preuve réelle Google ni APK permanent, aucune preuve exhaustive du dialogue système ou des interactions restantes. Dernière qualification à vérifier par SHA ; aucune dépense, publication ou modification Supabase.


### CAP-35 — qualification Android et durcissement Web (30/11/2026)
Contrôle réel GitHub sur 20d37a37 : 4 workflows / 5 jobs SUCCESS (fondation 46427583755 : 2/2 ; Firebase 46427584077 : 1/1 ; émulateur 46427584079 : 1/1 ; natif connecté 46427583741 : 1/1). Journal 141878446337 : BUILD SUCCESSFUL puis marqueur terminal LOYABLE_CAP35_NATIVE_DRIVE_PASS, 8 transport + 7 UI sans skip, et LOYABLE_N3_NATIVE_STORE_PASS. Qualification Android sur fixtures, non OAuth Google réel. Durcissement candidat Web : pagination bornée à 25 pages et détection de curseurs répétés, refus des redirections, 401 imposant reconnexion et nettoyage de session, révocation uniquement sur confirmation positive, fermeture locale distincte, refus de champs en clair supplémentaires dans enveloppe, refus taille distante absente/invalide et archive étrangère. Sept recettes JS négatives/positives dédiées ajoutées dans owner-tools.test.mjs ; résultats du nouveau SHA non encore établis. CAP-35 reste jaune : restauration intégrale du registre, pièces N4, planification durable, parcours Web exhaustifs, OAuth réel et interopérabilité signée. CAP-36 reste à qualifier intégralement ; acquis CAP-24–30 préservés, réserves externes non rétrogradées. Aucun déploiement, frais, fusion, modification d'autre produit ni secret ajouté.


### CAP-35 — restauration du registre métier, tranche candidate (30/11/2026)
Périmètre exclusif demandé : récupération du registre. Base f5b077af : cinq workflows terminés verts, Auth HTTP encore en cours au contrôle initial. Nouveau candidat : attestation serveur SHA-256 par organisation pour les nouvelles archives des onze collections core ; aperçu non destructif, confirmation distincte Web/Compose, réinsertion atomique des seules lignes manquantes, verrouillage concurrent des tables, refus de toute ligne récente/modifiée, collision, archive falsifiée, mauvais appareil ou autre organisation ; aucun écrasement, aucune relance de notification historique ni mail reçu ; FK et contraintes conservées. Journal serveur du dernier rétablissement et compteur. Archive v1 ancienne non attestée : consultation seulement. Recette SQL dédiée : conflit récent, aperçu sans écriture, refus ACL/consentement/altération, récupération d'une dépense, rejeu sans duplication et empreinte identique. Préflight attendu 26 tables, 50 fonctions, 39 triggers. Limite explicite : seules onze collections existantes sont couvertes ; historique complémentaire N4/N5, comptes et relations d'authentification, pièces N4, restauration complète sur nouvelle infrastructure et preuves exhaustives des onze collections restent à traiter/qualifier. Pas de vert intégral annoncé. Aucun changement distant ni déploiement. 


### CAP-35 — correction du candidat de restauration (30/11/2026)
f509c4fb : anomalie de substitution du littéral SQL dans le manifeste détectée à la relecture ; reconstruction du bloc à partir du parent exact, contrainte de digest nommée pour lever l'ambiguïté. Verrou SHARE ROW EXCLUSIVE par helper SQL statique sans accès aux données ni mutation, exclusivement exécutable par service_role, NOWAIT (refus en cas de contention). La restauration conserve security invoker et les ACL existantes ; aucune extension des droits UPDATE/DELETE des tables métier. Recette de restauration positive sous service_role ajoutée. Dix workflows de la révision précédente ont été déclenchés ; relance automatique sur la révision corrective attendue. Aucune preuve verte du nouveau SHA au moment de cette écriture.


### CAP-35 — extension du registre métier (30/11/2026)
Acquis confirmés sur 7c338cef : bulk B5–B6 46430731337, 14/14 jobs SUCCESS. Journal SQL owner-tools 141889782101 : LOYABLE_CAP35_BUSINESS_RESTORE_PASS et LOYABLE_CAP35_36_OWNER_TOOLS_PASS. Candidat v2 : 45 collections (11 initiales + 34 historiques N4/maintenance), catalogue SQL explicite commun à la sauvegarde/restauration, périmètre par organisation y compris clés indirectes, dépendances ordonnées, clés composites prises en charge par égalité de ligne et contraintes, contrôle final des lignes, verrouillage étendu, anciennes archives v1 conservées. Web/Android reconnaissent le nouveau format sans modifier le chiffrement. Recette SQL étendue à quatre enregistrements supprimés puis rétablis, recette JS du format v2 et refus d'archive incomplète/collection étrangère. Nouveau SHA à qualifier. Restent distincts : pièces N4 et leurs métadonnées, identités/sites/rattachements d'authentification, droits actifs, publication Marketplace et propositions, missions/messagerie NAXA SERVICES et état distant, support externe, journaux d'envoi et restauration sur infrastructure neuve ; pas de réactivation de droits, secrets ni envois historiques par cette passe. Aucun frais ni déploiement. Ne pas déclarer le CAP intégral vert.


### CAP-35 — historiques Marketplace et missions (30/11/2026)
Acquis 851fb280 : B5–B6 46431439779 14/14 jobs SUCCESS ; N0, fondation, notifications et bridge terminés SUCCESS ; quatre campagnes encore en cours au contrôle. Candidat v3 : 53 collections (+8 : annonces, statistiques de vues, propositions, missions, devis versionnés, conversations, messages et lectures). Compatibilité des v1/v2, ordre de restauration des versions de devis, isolement des dépendances, blocage des annonces publiées ou assistées manquantes, des propositions actives, missions actives, conversations autorisées et messages à transmettre ; aucune republication ni réactivation prestataire automatique. Blocage de récupération d'un bail manquant si annonce publiée existante, pour prévenir une modification indirecte. Suppression des événements d'envoi historiques dans le chemin de restauration seulement. Recettes SQL ajoutées : brouillon et vue récupérés, rejeu et refus publication automatique ; JS format v3 complet/incomplet. Qualification du candidat attendue. Restent pièces N4 et dépendances d'identité/sites, preuves de toutes les collections (notamment missions), réconciliation des relations actives avec les systèmes distants et restauration infrastructure neuve ; aucun vert intégral. Aucun frais, déploiement ni modification autre produit.


### CAP-35 — justificatifs N4, tranche fichiers (30/11/2026)
Acquis 02b85414 : B5–B6 46432176248 14/14 jobs SUCCESS ; cinq campagnes terminées vertes au contrôle. Candidat : export et récupération des fichiers privés N4 (photos logement, contrats non révoqués, preuves de déclaration, justificatifs de dépense). Le serveur détermine les chemins depuis les métadonnées présentes et autorisées ; contrôle SHA-256, taille, MIME, propriétaire et appareil ; aucune écriture sur fichier existant divergent, confirmation distincte Web/Android, relecture après écriture, rejeu sans doublon. Limites : 4 Mio de pièces N4 par archive, plafond global archive conservé ; une récupération Storage est réessayable mais non transactionnelle entre fichiers. Les métadonnées supprimées, la réconciliation des droits/relations et le scénario infrastructure neuve restent à traiter. Tests SQL de projection et ACL, JS export/restauration/altération/conflit et chiffrement ; CI du candidat à confirmer. Aucun vert intégral déclaré ni déploiement.


### CAP-35 — correction de non-régression Android N4 (30/11/2026)
Contrôle 6b999552 : 8/9 workflows SUCCESS, seul émulateur 46433100519 FAILURE. Journal 141897782634 : OwnerDriveUiTest.encryptedUploadRequiresMatchingPassphrase timeout 15 s ; cause déterministe constatée dans le code : fixture backend ne reconnaissant pas le nouvel appel obligatoire n6_backup_n4_export, qui déclenche une exception avant upload. Correctif fixture et vérification de la séquence des trois exports, sans augmenter le timeout ni neutraliser une assertion. Parcours téléchargement étendu à la confirmation distincte et restauration N4. Révision corrective à qualifier ; les métadonnées N4 manquantes, dépendances et infrastructure neuve restent ouvertes. Aucun déploiement ni frais.


### CAP-35 — contrôle et ordre de reprise (30/11/2026)
Contrôle GitHub sur 84beb5be : quatre workflows non terminés ; cinq jobs, 1 SUCCESS (Web 141910275043, fondation 46436637497) et 4 IN_PROGRESS (Android fondation 141910275897 ; Firebase 141910275902 / 46436637518 ; natif 141910274994 / 46436637566 ; émulateur 141910275051 / 46436637531), aucun nouvel échec constaté. Ne pas déclarer l'ancien échec émulateur fermé avant le résultat. Preuves antérieures : 6b999552, huit workflows SUCCESS sur neuf, bulk B5–B6 46433100590 SUCCESS, registre 53 collections et fichiers N4 avec métadonnées encore présentes. Aucun vert exhaustif collection par collection.
Ordre proposé pour finir la restauration CAP-35, sans changer de chantier : (1) valider la correction Android et les recettes de non-régression ; (2) restaurer les métadonnées N4 manquantes et octets associés avec vérification des révocations et intégrité ; (3) restaurer/reconcilier dépendances métier (sites, identités référencées, rattachements locatifs, permissions à réautoriser explicitement), relations Marketplace/prestataires actives sans republication ni réémission ; (4) traiter capacité d'archive et reprise Storage après interruption, puis preuve sur infrastructure isolée neuve, y compris attestation et identités, sans secrets réimportés ; (5) matrice exhaustive positive/négative SQL/HTTP/Web/Android pour les 53 collections, pièces et dépendances, conflits, annulation et reprise, preuve sur SHA commun. Après fermeture du sous-chantier restauration : planification durable des sauvegardes et parcours Drive restant CAP-35, puis qualification CAP-36 assistant IA (déjà engagé selon arbitrage parallèle). Signature permanente APK, OAuth Google réel et preuves externes finales restent reportées au dernier bulk conformément à décision du porteur. Aucun développement, relance manuelle, déploiement, modification Supabase ou frais lors de ce contrôle documentaire. CAP-35 reste JAUNE.


### CAP-35 et CAP-36 — reprise simultanée (30/11/2026)
84beb5be : émulateur 46436637531 SUCCESS, job 141910275051 marqueur LOYABLE_CAP35_NATIVE_DRIVE_PASS (8 transport + 7 UI sans skip), Firebase SUCCESS ; fondation Android échouée sur HTTP 429 Maven Central (job 141910275897), relance des seuls jobs en échec 46436637497 acceptée GitHub ; natif réel en cours au contrôle. Candidat CAP-35 v4 : 58 collections (+5 métadonnées photos, dépenses, preuves déclaration, contrats et révocations). Les métadonnées reviennent avant la restauration des octets via procédure N4 existante, archive ancienne v1–v3 compatible ; état de révocation conservé, conflit avec une révocation nouvelle bloque le registre, aucune réactivation volontaire. Recette SQL positive metadata photo et rejeu sous service_role. CAP-36 : vocabulaire FR/EN/AR/FF aligné Web/Compose, marge indicative distincte trésorerie, refus questions d'action usuelles, comparaison Web refuse valeurs nulles/vides, mois Web verrouillé pendant analyse et comparatif Android absent non inventé. Recettes JS de vocabulaire et données invalides ajoutées. Traductions FF candidates à faire valider, assistant déterministe sans modèle génératif ni exécution financière. Candidat à qualifier, aucun vert exhaustif. Restent réconciliation dépendances actives, restauration infrastructure neuve, capacité/reprise des archives, matrice exhaustive SQL/HTTP/Web/Android et planification durable ; CAP-36 scénarios chiffrés exhaustifs et recettes UI, preuve commune. Signature/OAuth externe au dernier bulk selon décision. Aucun frais, déploiement ni autre produit.


### B7 — lancement parallèle CAP-35/CAP-36 (30/11/2026)
Contrôle 112631a1 : B5–B6 46438187206, 14/14 jobs SUCCESS (SQL owner-tools 141916052807 et JS 141916051893 inclus), notifications et N0 SUCCESS ; six autres campagnes en cours au contrôle. Fondation Android précédente 46436637497 tentative 2 SUCCESS (HTTP 429 résolu) et natif 46436637566 SUCCESS. B7 autorisé en parallèle : manifeste b7/campaign.json et marqueur bulk déclenchent 15 workflows LOYABLE existants ; nouveau gate exige tous SUCCESS sur un SHA commun, collecte état/URL dans artefact, échec explicite si un run échoue ou manque au délai. La réussite du replay ne ferme pas B7 à elle seule : matrice CAP-01–40, scénarios non couverts, quatre langues et appareils physiques restent à prouver. CAP-35 dépendances actives, infrastructure neuve, limites d'archive et planification durable restent ouverts ; CAP-36 exhaustivité chiffrée/UI et relecture linguistique restent ouvertes. B8 non lancé, aucun déploiement ni frais nouveaux autorisés. Nouveau SHA à qualifier.


### B7 / CAP-35 / CAP-36 — correction parallèle (30/11/2026)
16ad2483 : 6 workflows SUCCESS au contrôle (N0,N2,N3,N4,N5,notifications), dix autres non terminés dont gate ; aucun échec observé. Candidat : restauration Web/Android ordonnée, pièces verrouillées si registre incomplet ou en conflit, aperçu conservé après récupération registre, aucun fichier proposé avant succès du plan attesté. Préflight des sites, rattachements locatifs, acteurs et prestataires nécessaires, refus explicite si dépendance absente sans création d'identité ; test suppression/reprovisionnement site isolé. CAP36 : refus lexical actions/invention EN, test JVM quatre langues, SQL période antérieure/site et période invalide. Relance commune B7 via marqueurs. Ne pas assimiler ces corrections à la fermeture exhaustive : dépendances restantes (autres références, droits actifs), restauration infrastructure neuve attestée, planification durable et volumétrie, matrice exhaustive et relecture linguistique restent jaunes. B8 non lancé, aucune publication ni frais nouveaux autorisés.


### CAP-35/CAP-36/B7 — cohérence et reprise (30/11/2026)
Contrôle b09d3efe : huit workflows terminés SUCCESS, huit en cours, aucun nouveau échec ; B5–B6 46439534349 14/14 jobs SUCCESS, SQL owner-tools 141920766197, JS 141920766059. Candidat : export/comparaison registre verrouillé sur les 58 tables comme restauration, refus si contention NOWAIT ; préflight N4 de tous fichiers existants avant la première écriture, vérification métadonnées après écriture, tests interruption/reprise sans doublon ni écrasement, test rejet de chacune des 58 collections manquantes et des sessions étrangères. CAP-36 : validation des types, cohérence agrégats/marge/occupation et période sur Web/Android ; aucune donnée manquante remplacée par zéro ; tests JS chiffres et valeurs invalides. Relance B7 via marqueurs ; nouveau SHA à qualifier. Limites persistantes : restauration intégrale sur infrastructure neuve (attestation et identités), réconciliation des droits actifs, volumétrie au-delà des plafonds, planification durable autorisée, recette réelle Drive, relecture Fulfulde et exhaustivité CAP-01–40. Pas de vert intégral, pas de B8 ni déploiement ni nouveaux frais.


## SYNTHÈSE DES ACQUIS VALIDÉS — contrôle du 30/11/2026

**Règle de continuité : conserver les acquis verts, ne pas les reconstruire et ne pas confondre recette réussie avec couverture exhaustive.** Les preuves ci-dessous sont attachées à leur SHA exact ; une campagne plus récente encore en cours ne supprime pas une preuve historique, mais ne permet pas non plus de déclarer la nouvelle révision entièrement verte.

### 1. Référence commune de qualification B7 — 16ad2483
Les 15 workflows de qualification requis ont tous atteint SUCCESS sur la même révision 16ad248385f8de12112ed3f7841604937b7b1570. Le gate d'agrégation est distinct et son état figure ci-dessous ; le vert global B7 reste conditionné à la couverture résiduelle, même si le replay passe.

| Workflow | Preuve GitHub | Statut observé |
|---|---|---|
| LOYABLE N6 — notification routing contract | [46438957380](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957380) | VERT — SUCCESS |
| LOYABLE N5 — tenant and maintenance foundation | [46438957104](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957104) | VERT — SUCCESS |
| LOYABLE N4 — real property rent ledger | [46438957176](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957176) | VERT — SUCCESS |
| LOYABLE — Firebase Android configured build | [46438956959](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438956959) | VERT — SUCCESS |
| LOYABLE — exact marketing sticker qualification | [46438956916](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438956916) | VERT — SUCCESS |
| LOYABLE B5-B6 — bulk technical qualification | [46438958972](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438958972) | VERT — SUCCESS |
| LOYABLE N1 — isolated foundation | [46438957713](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957713) | VERT — SUCCESS |
| LOYABLE — NAXA SERVICES dual application bridge | [46438956843](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438956843) | VERT — SUCCESS |
| LOYABLE N3 — isolated sync receipts | [46438957052](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957052) | VERT — SUCCESS |
| LOYABLE N2 — PostgreSQL commercial qualification | [46438957287](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957287) | VERT — SUCCESS |
| LOYABLE N0 — isolated qualification | [46438957125](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957125) | VERT — SUCCESS |
| LOYABLE — validations applicatives interconnexions et arabe | [46438957029](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957029) | VERT — SUCCESS |
| LOYABLE N1 — Android device qualification | [46438957188](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957188) | VERT — SUCCESS |
| LOYABLE N1 — local Supabase Auth | [46438956794](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438956794) | VERT — SUCCESS |
| LOYABLE N1 — real native operator and tenant journeys | [46438957059](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957059) | VERT — SUCCESS |
| LOYABLE B7 — common revision qualification gate | [46438957156](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46438957156) | VERT — SUCCESS |

### 2. Acquis CAP-35/CAP-36 à préserver
- VERT technique sur b09d3efe : B5–B6 [46439534349](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46439534349), 14/14 jobs SUCCESS, compilation PostgreSQL et huit domaines SQL, cinq domaines JS, dont owner-tools SQL 141920766197 et JS 141920766059. Registre v4 de 58 collections, attestation, contrôle ACL, aperçu et restauration non destructive, rejet archive modifiée, rejeu sans doublon ; métadonnées photo N4 et dépendance site récupérées sur fixtures ; garde des relations actives et accès tiers ; tests de projection des pièces et récupération privée N4/N6 sur périmètre testé. Ce n'est pas une preuve positive individuelle des 58 collections.
- Marqueurs SQL effectivement relevés : NOTICE:  LOYABLE_CAP35_DEPENDENCY_PREVIEW_PASS ; NOTICE:  LOYABLE_CAP35_N4_METADATA_RESTORE_PASS ; NOTICE:  LOYABLE_CAP35_N4_DOCUMENT_SCOPE_PASS ; NOTICE:  LOYABLE_CAP35_BUSINESS_RESTORE_PASS ; NOTICE:  LOYABLE_CAP35_MARKET_RESTORE_PASS ; NOTICE:  LOYABLE_CAP35_36_OWNER_TOOLS_PASS.
- JS owner-tools : tests 16 ; pass 16 ; fail 0 ; skipped 0.
- VERT Android Drive sur 84beb5be : 46436637531 / 141910275051, 8 scénarios transport + 7 UI sans skip, Google simulé ; Firebase et parcours natifs SUCCESS sur cette référence. Ne pas confondre avec Google OAuth réel ni APK signé permanent.
- VERT CAP-36 technique : agrégats de période/site, comparaison, marge indicative distincte de trésorerie, refus période invalide, vocabulaire FR/EN/AR/FF candidat, refus des demandes d'action et données invalides, calculs déterministes. Qualification SQL/JS ciblée réussie ; relecture linguistique et exhaustivité applicative restent distinctes.

### 3. Révision de développement courante 9d10f66f — 8/16 SUCCESS, 8 non terminés, 0 non verts terminés
| Workflow | Preuve GitHub | Statut observé |
|---|---|---|
| LOYABLE N1 — Android device qualification | [46440411030](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440411030) | JAUNE — in_progress |
| LOYABLE — validations applicatives interconnexions et arabe | [46440411045](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440411045) | JAUNE — in_progress |
| LOYABLE N1 — local Supabase Auth | [46440411114](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440411114) | JAUNE — in_progress |
| LOYABLE N1 — real native operator and tenant journeys | [46440410930](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410930) | JAUNE — in_progress |
| LOYABLE — exact marketing sticker qualification | [46440411039](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440411039) | VERT — SUCCESS |
| LOYABLE B7 — common revision qualification gate | [46440410719](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410719) | JAUNE — in_progress |
| LOYABLE N6 — notification routing contract | [46440410810](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410810) | VERT — SUCCESS |
| LOYABLE — Firebase Android configured build | [46440411010](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440411010) | JAUNE — in_progress |
| LOYABLE N2 — PostgreSQL commercial qualification | [46440410943](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410943) | VERT — SUCCESS |
| LOYABLE N1 — isolated foundation | [46440411278](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440411278) | JAUNE — in_progress |
| LOYABLE N0 — isolated qualification | [46440410731](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410731) | VERT — SUCCESS |
| LOYABLE N3 — isolated sync receipts | [46440410976](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410976) | VERT — SUCCESS |
| LOYABLE N4 — real property rent ledger | [46440410875](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410875) | VERT — SUCCESS |
| LOYABLE — NAXA SERVICES dual application bridge | [46440411040](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440411040) | JAUNE — in_progress |
| LOYABLE N5 — tenant and maintenance foundation | [46440410872](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410872) | VERT — SUCCESS |
| LOYABLE B5-B6 — bulk technical qualification | [46440410774](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46440410774) | VERT — SUCCESS |

Les nouveaux contrôles de cohérence du snapshot, reprise après interruption, couverture structurelle de 58 collections et validation chiffrée sont construits, mais ne sont verts qu'après preuve sur cette révision. Révision b09d3efe : 13/16 SUCCESS, 2 non terminés, 1 non verts terminés ; fondation Android 46439534471 relancée tentative 2 après saturation Maven 429, gate 46439534387 en échec à la suite de ce rouge. Ne pas présenter la relance comme réussite.

### 4. Reste à fermer sans régression
CAP-35 : restauration sur infrastructure neuve, attestations et identités, réconciliation des droits actifs, planification durable sans export de secrets, archives au-delà des plafonds, parcours réels OAuth/Drive et interopérabilité, couverture positive de toutes les collections et interactions. CAP-36 : qualification numérique/UI exhaustive, contrôle des périodes et sites, validation humaine des langues. B7 : traçabilité CAP-01–40, interactions non couvertes et preuves de parité. B8 distinct : signature permanente et preuves externes reportées conformément à l'arbitrage propriétaire ; aucune publication autorisée. Cette mise à jour est documentaire uniquement, sans modification de code, relance manuelle ni frais supplémentaires.


### CAP-36 — configuration Gemini dédiée à LOYABLE (30/11/2026)
Le porteur indique disposer de la clé API Gemini et demande un emplacement sécurisé de saisie. Convention proposée pour le raccordement serveur : `LOYABLE_GEMINI_API_KEY`, secret Edge Functions du projet FAMILLE-NAXA (`idupfjbkwjcavyisxteo`). La clé ne doit figurer ni dans GitHub, ni dans les clients Web/Android, ni dans les journaux. Création effective du secret à effectuer par le porteur dans le Dashboard Supabase ; aucune valeur saisie ou vérifiée lors de cette passe. Assistant déterministe existant conservé ; adaptateur Gemini authentifié, limites de quota et qualification réelle restent à réaliser. CAP-36 demeure JAUNE pour cette intégration. Aucun autre produit modifié, aucun déploiement ni frais engagés.


### CAP-36 — première intégration hybride transversale LOYABLE (30/11/2026)
Porteur confirme avoir renseigné LOYABLE_GEMINI_API_KEY. Candidat : fournisseur serveur Gemini réutilisable, opération n6_ai_priorities dans le même adaptateur de session, propriétaire authentifié et périmètre site/période vérifié par RPC existante. Priorisation de quatre catégories génériques autorisées seulement ; aucun montant, identité, question libre ni pièce transmis. Réponse validée par liste fermée, aucune mutation, repli déterministe en cas d'absence, panne, quota ou anomalie. Web et Compose disposent d'une action de priorisation distincte. Activation externe volontaire par LOYABLE_GEMINI_ENABLED=true seulement après vérification du niveau gratuit et validation confidentialité/quota durable ; modèle candidat 2.5 Flash-Lite. Limite locale d'une tentative/minute par instance, insuffisante seule pour un plafond global. Recettes JS simulées ajoutées ; qualification CI, authentification effective, disponibilité modèle et appel réel restent à prouver. Pas de déploiement, pas de frais, aucune autre application modifiée. CAP-36 JAUNE ; CAP-35 et B7 conservent leurs réserves. Aucun élargissement automatique des droits.

Preuve locale ciblée : Node 22.16.0, 3/3 recettes du fournisseur Gemini sur fixtures, 0 échec ; contenu fournisseur identique au blob GitHub `1c90f21a354e2b36ed78688dc166c80f37d5251b`. Aucun appel Google réel. La recette est intégrée au workflow B5–B6 par owner-tools.test.mjs (révision `8a342f48`), mais aucun résultat CI confirmé par le connecteur à ce contrôle. Contrat SQL existant et passage du gateway Web inspectés ; compilation et interactions natives/Web restent à qualifier.


### CAP-36 — enrichissement métier transversal (30/11/2026)
Construction : 12 signaux contrôlés (impayés, vacance, échéances, dépenses, marge, comparaison loyers imputés, projection contractuelle, échéances absentes, demandes maintenance urgentes et autres enregistrées, devis soumis valides, brouillons annonces) ; plan d'action en trois niveaux sans mutation. Contexte SQL par propriétaire/organisation/site, période pour demandes et situation actuelle pour devis/annonces. Gemini ne reçoit que les codes de catégories ; réordonnancement autorisé à gravité égale, jamais modification des chiffres ni des niveaux. Repli déterministe si quota, panne, réponse non conforme ou activation absente. Budget SQL atomique partagé par instances : 1 tentative/minute, 20/jour UTC, hors archives, réservé avant appel ; ces limites proposées ne constituent pas une garantie tarifaire. Nouvelle opération protégée par session, appareil, rôle propriétaire, CGU et abonnement. Web/Android affichent le plan d'action et la source ; traductions Fulfulde candidates. Vérification locale de sept scénarios JS sur les fonctions effectivement enregistrées (fixture 11 signaux, gravité, refus chiffres/période/contexte, repli désactivation/quota), sans appel externe. Recettes SQL et JS supplémentaires intégrées à B5–B6, inventaire candidat 27 tables/54 fonctions/39 triggers. CI, compilation Web/Android, parcours bout en bout, qualification du modèle réel et gratuité restent à prouver ; aucun déploiement, aucune autre solution modifiée, aucun frais. CAP-36 JAUNE jusqu'à preuves. Périmètre actuel propriétaire, pas d'élargissement automatique de rôle.

Contrôle complémentaire sur le blob distant f032d9b32ce85be04842cfb5d0ab433c228f0744 : huit assertions exécutées avec transport simulé (réponse Gemini conforme, un seul appel, absence des données chiffrées/identifiants, refus inversion de gravité, doublons et réponse tronquée, repli HTTP 429 et quota indisponible). Total contrôles ciblés 15/15, pas de test réel Google. Rejeu commun B7 LOYABLE demandé via manifeste existant, sans B8 ni autre produit. Le connecteur ne restitue pas les runs push ; aucune réussite de workflow déduite. PostgreSQL non disponible dans l'environnement local. Activation Gemini toujours désactivée par défaut tant que gratuité non vérifiée. Aucune clôture CAP36 intégrale : accès direct depuis chaque module et couverture des autres rôles à arbitrer selon cahier des charges, contrôles de parité et linguistiques à prouver.


## Extension CAP-36 — Assistant conversationnel du Marketplace (30/11/2026)
Décision du porteur : widget flottant jaune canari en bas à droite « Trouvez plus facilement ici », ouvert sans compte, conversations et annonces réelles dans le panneau. Recherche progressive en langage naturel par ville/quartier/type/budget/caution/équipements renseignés ; comparaison loyers/caution/avances, estimation d'entrée uniquement si données complètes ; photos, ouverture fiche et contacts via fiche existante. Aucun logement inventé ni assouplissement silencieux des critères. Langues FR/EN/AR/FF, responsive, clavier, mode nuit. Maximum 20 messages envoyés par IP/jour, réinitialisation minuit Africa/Douala, IP pseudonymisée par HMAC serveur, compteur atomique, protection anti-rejeu, contrôle anti-robot et limite globale distincte des appels Gemini ; recherche classique intacte. IA déterministe prioritaire, Gemini facultatif pour extraction de critères complexes sans données privées ni actions. Pas d'inscription ni de frais non approuvés. Mise en œuvre dans la branche LOYABLE en parallèle des qualifications existantes ; aucune autre application modifiée. Critères de fermeture : recettes positives/négatives quota, isolation, catalogue réel, comparaison, non-invention, langues et responsive, sécurité gateway et appel réel Gemini si autorisé. 

### CAP-36 Marketplace — construction candidate (30/11/2026)
Widget Web/PWA monté en bas à droite, jaune canari, sans compte, conversation locale, compteur, photos et fiches publiques existantes. Moteur de critères progressifs, comparaison par loyer, avance+caution seulement si renseignées, 5 résultats maximum parmi 100 examinés (pagination non exhaustive signalée), refus des annonces indisponibles et hors critères reconnus. Les critères compris sont affichés. Gemini optionnel sur demande complexe et consentement explicite, uniquement proposition de filtres validés puis confirmation du visiteur ; aucune annonce générée. Détection élémentaire courriel/téléphone, ne garantit pas anonymisation de toute donnée libre. Quota global existant 20 appels/jour UTC et 1/minute partagé avec assistant bailleur, indépendamment du quota 20 messages/IP/jour Africa/Douala. Nouvelle RPC atomique avec HMAC d'IP quotidien et nonce, purge des anciens compteurs, aucune IP brute ni conversation persistée côté LOYABLE. Signature gateway nécessite LOYABLE_MARKET_AI_GATEWAY_SECRET identique dans Cloudflare Pages et Supabase, secret distinct de la clé Gemini, pas encore configuré ; requête non signée refusée. Inventaire candidat 28 tables/56 fonctions/39 triggers. 13 contrôles JS exécutés sur blob ad405538f12aacee9da0d4a26618f934a5d62c86, tous réussis sur fixtures (aucun appel réel) ; tests intégrés aux recettes B5–B6. SQL, HMAC réel, compilation Web, E2E, protection anti-robot avancée, compréhension multilingue exhaustive et qualification humaine FF/AR restent ouverts ; le déterministe actuel couvre surtout FR/EN, critères reconnus non exhaustifs. Aucun déploiement, aucune activation Gemini réelle, aucun frais. Rejeu B7 via manifeste existant ; résultats non vérifiés. CAP36 global JAUNE. Aucun autre produit modifié.

### CAP-36 — poursuite et sécurisation du widget (30/11/2026)
Corrections : recherche multi-page bornée à 3 x 100 annonces, déduplication, rejet de curseurs non progressifs, couverture partielle explicitement signalée ; premières correspondances AR (chiffres arabes, ville/type/budget) et FF candidates, pas de compréhension linguistique exhaustive. Canonicalisation IPv4/IPv6 et IPv4-mapped identique dans les deux adaptateurs HMAC ; rejet des formes IP invalides ; rafraîchissement de l'état quota Web au changement de jour Africa/Douala. Consentement Gemini explicite sur transmission de texte, sans promesse d'anonymisation exhaustive. Douze contrôles ciblés exécutés avec succès sur blobs distants e233f1a014e100043fa7f0ed4827454cce7db03f (moteur) et 6a76471801ac08a25864b35ffeeabe962cd70533 (preuve) ; 0 appel externe. Recettes Node enregistrées, test PostgreSQL refus réservation sans message et parcours Chromium ajouté au serveur local isolé : ouverture, recherche réelle fixture, compteur 19/18, fiche, absence résultat, Escape et viewport mobile. HMAC de fixture seulement. Le connecteur GitHub n'a renvoyé aucun run sur 91aeaed8, ni statut combiné ; aucun vert CI déduit. Le secret hébergé partagé reste à renseigner, test réel Google, anti-robot avancé et qualification multilingue complète restent ouverts. CAP35 : réserves antérieures maintenues sans preuve nouvelle ; aucune modification fonctionnelle CAP35 dans cette passe. B7 rejeu via manifeste commun, B8 exclu. Aucun déploiement ni dépense, aucun autre produit modifié. CAP36 global JAUNE.

### CAP-36 — audit contradictoire et correction bulk (30/11/2026)
Faiblesses corrigées : séparation critères Gemini proposés/confirmés dans le client, réservation fournisseur à usage unique par nonce, verrou transactionnel par IP/jour, anti-rafale de 2 secondes sans consommation du quota, retour explicite non bloquant, interprétation indépendante du loyer/caution et des bornes min/max, rejet des montants ambigus. Recettes SQL anti-rafale, quota quotidien, rejeu fournisseur, et adaptation du scénario Chromium construites. 10 contrôles ciblés de prix réussis sur blob d3c15c917674195e4b6b4ac8f0292b03ee7e7843. HMAC : 11 contrôles cryptographiques réels sur Node 22.16.0 et copie vérifiée par git hash-object identique au blob 6a76471801ac08a25864b35ffeeabe962cd70533 (signature, modification message/nonce, mauvais secret, expiration, minuit Douala, rotation, IPv4-mapped, séparation IP, non exposition IP brute). 21 contrôles réussis, hors SQL et Chromium. Protection anti-robot avancée distribuée non prouvée : anti-rafale locale par IP ne remplace pas une protection réseau contre les bots distribués. Secret de passerelle non configuré, API Gemini réelle non activée ; aucun frais autorisé. Accès navigateur connecté indisponible, GitHub connecteur ne retourne que les runs de PR ; aucune preuve de runs push pour la dernière révision. PostgreSQL non installé localement, dépôt privé non clonable depuis le runtime réseau. CAP-35 non modifié et réserves conservées, CAP-36 global JAUNE, B7 en attente de preuves. Aucun déploiement ni modification autre application.

### CAP-35 / CAP-36 / B7 — opération de mise au vert, passe d'audit (30/11/2026)
CAP36 : durcissement anti-robot Cloudflare Turnstile construit au gateway Pages (Siteverify serveur obligatoire en hébergé, validation action/hostname/fraîcheur, refus par défaut, jeton retiré avant signature HMAC et appel Supabase). UI challenge à usage renouvelé, hors compteur métier si non confirmé. 11 assertions ciblées sur blob 761f2478a7abafa58e4259c3ba3721c632878a8e, transport simulé, toutes réussies. Source technique : https://developers.cloudflare.com/turnstile/get-started/server-side-validation/. Nécessite sitekey publique VITE_LOYABLE_MARKET_AI_TURNSTILE_SITE_KEY et secret LOYABLE_MARKET_AI_TURNSTILE_SECRET côté Pages, plus secret passerelle commun précédemment identifié. Pas de création de widget Cloudflare ni activation hébergée. Protection distribuée et validation réelle du service restent à prouver.
CAP35 : validation OAuth scope/token/expiration, téléchargement Drive borné en streaming par taille annoncée et plafond, rejet des données tronquées/oversize. 13 assertions ciblées sur blob d16434d46c6ec7e2a7b50bff6fc3afba1a53e1a5 (transport/lecteur simulés, vérification UTF-8 réelle prévue en Node), toutes réussies. Pas d'élargissement des autorisations ni suppression de la limite archive. Restauration réelle sur infrastructure neuve, identités/droits actifs, planification durable, gros volumes, Drive OAuth réel et couverture complète restent ouverts.
CAP36 bailleur : accès transversal via raccourci flottant Web (dialog natif) et Android (Compose Dialog), contrôle rôle, session, verrouillage Android et cycle de vie. Réutilisation OwnerTools/OwnerInsightPanel, aucune nouvelle permission, pas de changement métier des autres rôles. Recette Chromium ajoutée pour ouverture, fermeture et absence du raccourci chez responsable. Compilation et exécution réelle encore non prouvées.
B7 : recherche dans branche principale du dépôt pour Turnstile/Gemini/quota sans correspondance exploitable ; ne pas conclure à absence globale du code. Recettes existantes réutilisées, manifeste commun relancé. 24 contrôles ciblés supplémentaires (11+13) réussis, hors SQL/CI/Google/Cloudflare réels. Connecteur GitHub filtré PR, aucun run push vérifiable ; navigateur connecté indisponible. Aucune PR créée, aucune branche supplémentaire, aucun déploiement ni frais. CAP35, CAP36 et B7 restent JAUNES au niveau global jusqu'à preuves ; B8 exclu.


### B7 / CAP36 — correction structurelle de la qualification commune (30/11/2026)
Audit des quinze définitions Actions : quatre déclencheurs explicites et un glob N0 acceptaient déjà le manifeste B7 ; dix autres ne le reconnaissaient pas. Les dix chemins ont été corrigés sans modifier leurs jobs. Contrôle distant final : 14 déclencheurs explicites + 1 glob = 15/15 compatibles. Nouveau sélecteur B7 fail-closed (révision, branche, événement push, chemin exact, dernier run et dernier attempt, manifeste non vide sans doublons ni exclusions en conflit). 17 assertions exécutées avec succès sur blob 27bf1b363a9391629d500a1b48016bdb9025afd4 ; tests Node de sélection et inventaire réel ajoutés au gate. Même 15/15 succès ne constitue que la preuve de rejeu, pas la clôture des réserves métier. CAP36 bailleur : comparaison de baisse des loyers imputés limitée aux mois calendaires terminés, contrôle de dates réelles et suppression de réservation Gemini inutile en absence d'égalité de gravité. 9 assertions ciblées réussies sur blob 03ec8671eff27a284db80dc5c907bc4653d0c093. Total de cette passe : 15 contrats de déclenchement vérifiés, 26 assertions ciblées réussies (17+9). CAP35 aucune correction fonctionnelle nouvelle ; réserves maintenues. Rejeu par manifeste après l'ensemble des corrections ; résultats effectifs CI push non accessibles via le connecteur filtré PR. Pas de vert global déduit. Secret passerelle, Turnstile, activation Gemini et preuves réelles restent non confirmés. Aucune autre branche, aucun déploiement, aucune dépense.


## Audit de configuration consolidé et clôture des acquis — 30/11/2026

### Preuves CI historiques réauditées
Révision 9d10f66ffa6084a14591ca7a2645547324d3aa6d : le relevé historique de 8/16 SUCCESS est remplacé, pour cette seule révision, par 16/16 workflows et 49/49 jobs SUCCESS, vérifiés directement par leurs identifiants de runs (46440411030, 46440411045, 46440411114, 46440410930, 46440411039, 46440410719, 46440410810, 46440411010, 46440410943, 46440411278, 46440410731, 46440410976, 46440410875, 46440411040, 46440410872, 46440410774). Gate B7 run 46440410719 / job 141923602810 : checkout exact SHA, journal B7 replay 15/15 failures=0, LOYABLE_B7_COMMON_SHA_REPLAY_PASS — replay only, artefact 15389826655. Cette preuve clôt le rejeu historique et non les critères résiduels ni les changements ultérieurs. Firebase : runs 46438956959 et 46440411010, validation des paramètres dédiés et build Android SUCCESS. Aucun nouveau run identifié pour la révision 47cc0730.

### Inventaire des configurations (noms seuls, aucune valeur privée)
Légende : V = preuve sur périmètre indiqué ; D = déclaré installé par le porteur mais non contrôlé dans la console ; ? = présence/valeur non vérifiable ; A = composant absent constaté. Ne pas transformer ? en absent ni régénérer automatiquement une clé.
- Supabase FAMILLE-NAXA : projet ACTIVE_HEALTHY, PostgreSQL 17, pg_cron installé. Requête en lecture seule : 0 tables et 0 fonctions public.ly_* ; aucune Edge Function LOYABLE. Même constat dans NAXA, qui n'est pas la cible d'installation. Schéma N1–N6, quotas IA, catalogue et Edge loyable-auth : A. Aucune migration exécutée ni déploiement autorisé dans cette passe.
- Edge Supabase : SUPABASE_URL (projet V, runtime non qualifié), SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (paramètres normalement fournis par l'hébergeur, runtime ?). LOYABLE_GEMINI_API_KEY (D), LOYABLE_GEMINI_ENABLED (?), LOYABLE_MARKET_AI_GATEWAY_SECRET (?), LOYABLE_FCM_SERVICE_ACCOUNT_JSON (D), LOYABLE_PUSH_JOB_SECRET (D), LOYABLE_NAXA_SUPPORT_CALLBACK_SECRET (?), LOYABLE_NAXA_SERVICES_CALLBACK_SECRET (?), LOYABLE_MEDIAMTX_PUBLIC_URL (?), LOYABLE_MEDIAMTX_AUTH_SECRET (?), LOYABLE_RECORDING_BUCKET (?), LOYABLE_TURN_URLS (?), LOYABLE_TURN_SHARED_SECRET (?).
- Cloudflare Pages : LOYABLE_AUTH_URL, LOYABLE_PUBLIC_KEY, LOYABLE_MARKET_AI_GATEWAY_SECRET, LOYABLE_MARKET_AI_TURNSTILE_SECRET, VITE_LOYABLE_MARKET_AI_TURNSTILE_SITE_KEY, VITE_LOYABLE_MARKETPLACE_URL (?). VITE_LOYABLE_GOOGLE_DRIVE_CLIENT_ID : client public intégré par défaut (V code). Secret passerelle strictement identique Edge/Pages ; paire Turnstile du même widget ; valeurs secrètes exclusivement côté serveur. Ne jamais mettre service_role ou secret dans VITE_*. Le routage Pages/hostname réel reste à vérifier.
- GitHub Actions Firebase : LOYABLE_FIREBASE_PROJECT, LOYABLE_FIREBASE_SENDER, LOYABLE_FIREBASE_APP_ID, LOYABLE_FIREBASE_API_KEY : V compilation (deux runs). Projet loyable-5a66e, package cm.naxa.loyable ; FCM réel et service account non vérifiés.
- GitHub signature, B8 uniquement : LOYABLE_SIGNING_KEYSTORE_B64, LOYABLE_SIGNING_STORE_PASSWORD, LOYABLE_SIGNING_KEY_ALIAS, LOYABLE_SIGNING_KEY_PASSWORD, LOYABLE_SIGNING_SHA1, LOYABLE_AUTH_URL, LOYABLE_PUBLIC_KEY, LOYABLE_MARKETPLACE_URL : ? ; conserver la clé permanente propriétaire, ne pas la régénérer. LOYABLE_SIGNING_STORE_FILE est un chemin temporaire CI, pas un secret à créer.
- Google : clients OAuth Drive Web/Android publics intégrés (V code), API Drive déclarée activée (D), scope drive.file codé, origines Web et empreintes SHA1/SHA256 à vérifier, consentement réel et restauration réelle non prouvés. LOYABLE_GOOGLE_DRIVE_ANDROID_CLIENT_ID intégré par défaut. Gmail contact@naxa.cm, scope gmail.send et fournisseur de jeton serveur à provisionner/qualifier ; aucun nom de secret Gmail imposé par le transport existant. Gemini : gratuité effective et appel réel non prouvés.
- Limites de l'audit : connecteurs GitHub/Supabase ne listent pas les secrets privés ; navigateur connecté indisponible ; consoles Cloudflare/Firebase/Google non consultables directement. Aucun secret existant démontré invalide. Aucune valeur lue ou publiée. Inventaire basé sur code et documents audités, pas une attestation exhaustive des consoles.

### Correction et qualification du contrat de configuration
Module b7/config-contract.mjs : contrôle hors ligne du projet Supabase cible, URL exacte loyable-auth, type de clé publique, présence/égalité des secrets passerelle, format des clés Turnstile et Gemini, identité Firebase, URL HTTPS et rejet des configurations incohérentes. Résultat limité aux noms/statuts, live_verified=false même sur fixture conforme. 15 assertions ciblées exécutées sur blob 198da7b06756075b8bfae53d63bed4327f7f8048 avec URL simulée, sans fournisseur externe. Tests Node supplémentaires (URL réelle, JWT legacy sans vérification cryptographique, refus service_role) inscrits au gate B7. Ne pas confondre contrôle de forme et validation cryptographique ou service réel.
Ordre de clôture restant : qualification de la révision récente, préparation et installation contrôlée du schéma LOYABLE et Edge dédiés sur FAMILLE-NAXA après preuve et autorisation de mise en service, contrôle des noms de secrets dans les consoles, activation Turnstile/Gemini sans frais non approuvés, FCM/Drive et réserves CAP35 (restauration neuve, identités/droits, planification durable, volume et couverture). CAP36 et B7 récents restent JAUNES ; B8 exclu. Pas de modification d'une autre application, pas de fusion ni déploiement public.


### CAP36 — dernière correction du catalogue et audit de parallélisation (30/11/2026)
Correction contradictoire : une recherche comportant deux types de logements pouvait retenir arbitrairement le premier ; clarification désormais obligatoire. Montants catalogue non numériques, fractionnaires, négatifs ou absents rejetés dans les filtres et aucune somme d'entrée fabriquée ; filtrage SQL ville/quartier insensible aux accents pour aligner catalogue et moteur IA. 19 assertions ciblées réussies sur blob 642566c36ccab963093db2838f19a2b63851cb5e (dont correspondance accentuée JS et longueur de table de translittération SQL). Recettes JS et SQL ajoutées, SQL PostgreSQL réel à qualifier ; aucun résultat CI nouveau inventé. Les modifications de cette passe sont strictement LOYABLE ; aucune modification des fichiers partagés ni des branches des autres produits.
Audit lecture seule des branches FAMILLE-NAXA contre main : BOOTIK work/bootik-n0-20261126 +106/-304 commits ; ZIPPLE work/zipple-completion-20261126 +235/-304 ; LOYABLE work/loyable-capitalisation-20261129 +553/-276 avant cette passe ; NAXA SECURITY work/naxa-security-completion-20261128 +129/-277 ; WideMeet test/widemeet-product-bulk-20261128 +467/-304 (branche produit choisie parmi plusieurs) ; GRILLAD work/grillad-foundation-20261127 +256/-287 ; NAXA SERVICES work/naxa-services-completion-20261120 +1244/-470 ; branche pont work/naxa-services-loyable-bridge-20261130 +1245/-470. Les comparaisons à 300 fichiers peuvent être tronquées, ces chiffres ne mesurent pas une probabilité de régression. Chevauchements constatés : settings.gradle.kts (BOOTIK/WideMeet/NAXA SERVICES), package.json et packages/media-core/signaling-policy.mjs (WideMeet/NAXA SERVICES), apps/web/admin-console/src/main.tsx (WideMeet/GRILLAD), MainActivity.kt et auth/AuthApi.kt NAXA SERVICES (LOYABLE/NAXA SERVICES/pont). Le pont est un chantier partagé à intégrer de façon coordonnée, pas une permission de réécrire les branches donneuses. Recommandation non appliquée : développement métier indépendant simultané, propriétaire unique par module transversal, contrats versionnés et rétrocompatibles, fusion sérielle des composants communs, CI locale et familiale sur même SHA, déploiement partagé séquentiel avec tests de non-régression et rollback. Pas de fusion, déploiement, frais ni nouvelle branche. CAP35 et CAP36 réserves externes et preuves courantes restent ouvertes. B7 historique vert sur 9d10f66f, rejeu de la nouvelle révision demandé via manifeste.

### Relevé CI réel de ffc86ecb — 30/11/2026
API GitHub Actions GET par head_sha : 16 workflows sur ffc86ecba56467b1b1c95fda44301d9579977729 ; 11 SUCCESS, 3 FAILURE, 2 en cours (Android device 46463879670 et native journeys 46463879661). Échecs confirmés par lecture des journaux : N1 Auth/Chromium 46463879150, job 142007139742, real-browser.mjs:52:46 assertion 1 !== 0 ; B5–B6 SQL owner-tools 46463879380, job 142011462548, erreur AI scoped context à la ligne 39 du bloc SQL ; B7 gate 46463879253, job 142007139030, 11/15 puis arrêt sur les deux échecs précédents. Tests de sélection et contrat de configuration du gate réussis. N0, N1 fondation, N2, N3, N4, N5, N6 notifications, Firebase, sticker, interconnexions/arabe, pont NAXA SERVICES : SUCCESS. La révision caec11b0 avait déjà les mêmes trois rouges (13/16 verts), 47cc0730 avait 12/16 verts et 4 rouges dont Firebase. La dernière révision ne clôt donc pas CAP36 ni B7. Les deux erreurs nécessitent analyse causale puis correction et rejeu, pas simple relance. CAP35 et preuves hébergées restent ouvertes ; B8 distinct. Audit seul, aucun code ni déploiement modifié.


### Correction en bulk des quatre sources d'échec de ffc86ecb — 30/11/2026
Résultat terminal vérifié : 11/16 SUCCESS, 5 FAILURE, zéro en cours. N1 Android device 46463879670/job 142007140752 : échec de résolution AGP 8.6.1 et dépendances Maven Central HTTP 429 après trois tentatives ; aucun test exécuté. Natif connecté 46463879661/job 142007141625 : cinq parcours réussis, centralOperatorRealTotpProvisionAndRecovery en timeout Compose 15 s à RealNativeJourneysTest.kt:108 (identifiant temporaire absent). N1 Auth/Chromium 46463879150, B5-B6 owner-tools SQL 46463879380, B7 46463879253 : échecs précédemment documentés.
- SQL contradiction : ly_n6_account est déjà vrai dans le scénario, ly_bill_active exige une ligne d'abonnement valide, mais celle-ci n'était insérée qu'après l'appel AI context/reserve. Ne pas supprimer le contrôle commercial. Fixture déplacée avant appels positifs, refus sans abonnement ajouté pour les deux RPC, assertions de device/site/quota conservées. Commit f1bf8ae3. Cause démontrée par lecture du SQL, nouveau PostgreSQL CI à constater.
- Chromium : l'assertion count()==0 immédiatement après Escape ne synchronise pas le rendu et la touche était limitée au conteneur alors que le bouton Envoyer désactivé peut perdre le focus. Écoute Escape au document uniquement panneau ouvert, respecte defaultPrevented, démontage + restauration du focus, test attend détachement réel puis aria-expanded=false et focus launcher. Commits 8bcaddaa/7d9ca83a. Cause de synchronisation et couverture focus corrigées, exécution réelle à constater.
- Maven : BOOTIK utilise repo1.maven.org en secours. Adaptation LOYABLE isolée par init script seulement après diagnostic 429 repo.maven.apache.org, pour pluginManagement et dependencyResolutionManagement, pas de changement settings.gradle.kts partagé. Préassemblage avant instrumentation ; une seule exécution des scénarios, aucun retry d'une mutation métier. Le choix du dépôt est propagé à l'exécution instrumentée. 5/5 essais locaux shell avec Gradle simulé (succès nominal, secours, double échec, échec compilation, 429 autre hôte), bash -n réussi, copie vérifiée git hash-object 77aa00dab779c6bea2ab3bd1d73c76a81793801d. Gradle/Android réel et disponibilité repo1 non démontrés. Commits 19df7e55 à e411139e.
- Natif : test identique à l'ancien SHA vert 9d10f66f ; aucun diagnostic direct du provisionnement dans l'ancien journal, donc ne pas attribuer arbitrairement le timeout au TOTP. Contradiction : les autres cinq parcours aboutissent, le TOTP a permis l'accès à la page de création, mais l'identifiant temporaire n'apparaît pas. Le banc appelait en outre ly_n6_market_owner (404 confirmé) sans installation N6. Schéma N6 ajouté au banc jetable ; attente d'une action Compose cliquable et active, assertion explicite d'absence de message de refus de provisionnement, diagnostic HTTP par nom d'action allowlisté et statut uniquement, aucun identifiant/token/code/secret. Commits 20b2f70f/a645b3b0/d26306ea. Le refus précis ou la course UI reste à distinguer sur nouveau replay ; pas de correction affirmée du TOTP lui-même, aucune baisse AAL2/contrôle d'identité.
Rejeu B7 commun demandé après les corrections. Ne pas comptabiliser les quatre sources comme vertes avant preuve terminale du SHA commun. Pas de migration hébergée, pas de main ni modification autre application, pas de frais. CAP35/CAP36 réserves de complétude et B8 séparés.


### Clôture des quatre corrections et traitement du dernier échec infrastructurel — 30/11/2026
Révision 0bd17f36a351ff84d048e8aed6bdc395e63efaf3 : 14/16 workflows SUCCESS, 2 FAILURE, 0 en attente, gain net +3 workflows (+18,75 points) par rapport à ffc86ecb. Les quatre recettes correctives sont SUCCESS : SQL B5-B6 run 46468294683, Auth/Chromium 46468294304, Android device 46468294496 (dont preuve CAP35 native 8 transport + 7 UI), Android native journeys 46468294283. Interconnexions/arabe 46468294416 : Web SUCCESS (job 142022938469), Android FAILURE (142022939168). Journal : sdkmanager system-images;android-35;google_apis;x86_64, Error on ZipFile unknown archive, avant démarrage émulateur et avant instrumentation. B7 46468294189 échoue par propagation de ce seul workflow. Aucun défaut métier arabe ou interconnexion démontré par cette campagne.
Contradiction : même SHA, Android device et native journeys SUCCESS et Web interconnexions SUCCESS ; ne pas modifier les fonctions métier ni les contrôles B7. Correction dédiée 2940481d / ddb0a078 : préinstallation SDK API 35 avec trois tentatives bornées exclusivement pour erreurs d'acquisition identifiées, contrôle de présence non vide package.xml/system.img et absence d'avertissement d'archive, échec fermé si fichier manquant, aucune réexécution de mutation métier. Réutilisation de prepare-native-build.sh déjà qualifié sur Android device, assertion XML des deux scénarios Android existants (maintenanceQuoteReview, marketplaceArabicAndFaq), exactement deux, aucun skipped/failed/error, artefact JUnit. Test local bash -n et six simulations sdkmanager réussis : nominal, récupération archive corrompue, avertissement avec code zéro, échec persistant borné, erreur non récupérable, fichiers absents. Copie shell vérifiée git hash-object = efe59257c8619e3eef93b745c0b7f8b8979d8ddf identique au dépôt. Ce n'est pas une installation SDK réelle ni une preuve de recette Compose. B7 garde ses 15 dépendances et ses contrôles SHA/branche/attempt sans dérogation, rejeu complet demandé via manifeste. CAP35/CAP36 complétude, preuves hébergées et B8 restent distincts. Aucun changement de fonctionnalité produit, autre application, main, déploiement ou dépense engagée.

### Rejeu 51b1d074 — nouveaux écarts et correction ciblée
Run 46479896298 : Android job 142064046531 échoue avant acquisition de l'image (précontrôle 0,04 s, aucun message), hypothèse vérifiable résolution SDK/outil avant installation ; résolution de chemin standard du runner et recherche sdkmanager dans cmdline-tools, diagnostics explicites, garde et reprises bornées conservées (bdec4b5f). Web job 142064047119 : locator.check sur filtre archive arabe n'attendait pas la confirmation asynchrone serveur ; checkbox contrôlée, useTask peut refuser un clic concurrent. Désactivation pendant busy et capture synchrone de la valeur demandée (79deb345), recette vérifie clic, réponse de liste archived=true, état coché et article réel (6d3b8859). Aucune suppression d'assertion, aucune modification B7, aucun vert anticipé. Rejeu commun demandé sur nouveau SHA, ancien run en cours au contrôle. Pas de déploiement ni autre application modifiée.

### Dernière source de rouge bad72300 — audit contradictoire du rattachement locataire
1. Audit : 14/16 workflows verts, interconnexions/arabe 46480523188 Web/Android SUCCESS (2/2 tests explicites), Auth, B5-B6, Firebase, Android device verts. Native journeys 46480523123/job 142066269016 : cinq parcours dont TOTP réussis, tenantUniversalAccountAndMembership timeout dans click ligne 271 après création, acceptation et brouillon local ; B7 46480523016, 14/15 dépendances puis échec propagé. 
2. Analyse : la ligne contient plusieurs clics, le journal ne distingue pas lequel. Source TenantAccounts : boutons de lancement et confirmation portent le même texte, confirmation choisie par onLast ; absence de ciblage membership et d'attente explicite de son état serveur au retour bailleur. Le serveur impose le rôle, UUID et transition ; aucun refus de tenant_membership_end identifié dans les logs agrégés (actions non distinguées). 
3. Isolation : comparaison 0bd17f36 → bad72300 : aucun fichier Android métier ou test natif modifié ; le même parcours était vert auparavant. Hypothèse de fragilité de sélection/synchronisation, pas de preuve d'une panne de TOTP ni de stockage. 
4. Faisabilité : tags Compose spécifiques au UUID, confirmation/cancel indépendants, attente unique active, état avant et après vérifié via API réelle, pas de nouvelle dépendance ni de modification RPC. 
5. Capitalisation : NAXA SERVICES CommissionSettingsUiInstrumentedTest.kt blob a16791493424377aaa276058658f94a062ba9295 (commission-retire-confirm, tags et waitForIdle) ; ZIPPLE Bulk3DeviceTest.kt 705e6389ea946f5e24541247e7116bd98da3a921 (action active et preuve de confirmation serveur) ; GRILLAD NativeConnectedRecipeTest.kt 1060a869bf97a8f30a2e732bda48e150282c2916 (attente de l'état réel de session). Branches sources lues sans modification. 
6. Contradiction : accepter une mutation non confirmée ou augmenter simplement le délai ne démontre pas la clôture ; conserver refus et confirmation, prouver absence de changement avant confirmation et après annulation, puis état ended sur serveur et Terminé côté locataire, persistance du brouillon intacte. Le timeout exact reste à confirmer sur replay. 
7. Correction : tags refresh/end/question/confirm/cancel par UUID ; une seule action de fin proposée pendant confirmation, annulation désactivée pendant traitement. Recette distingue les deux étapes, prouve état active avant/après annulation, ended après confirmation et conserve toutes les assertions suivantes. Aucun changement de politique serveur. Rejeu 15 dépendances + B7 via manifeste sur même SHA. Pas de preuve Android nouvelle avant résultat CI, aucune autre application, main ou déploiement modifiés. Réserves CAP35/CAP36 et B8 distinctes.

### Relevé de qualification c899766b — 30/11/2026
Contrôle GitHub Actions par head_sha exact c899766b7360fcd4d1aed457e085261c7b82080e, 16/16 workflows déclenchés. Résultat au contrôle : 8 SUCCESS, 0 échec(s), 8 non terminés. Jauge CI 50 %, distincte de la complétude métier.

| Workflow | Run | État |
|---|---|---|
| LOYABLE — validations applicatives interconnexions et arabe | 46484205374 | in_progress |
| LOYABLE N1 — real native operator and tenant journeys | 46484205378 | in_progress |
| LOYABLE N1 — Android device qualification | 46484205281 | in_progress |
| LOYABLE — Firebase Android configured build | 46484205456 | in_progress |
| LOYABLE N1 — local Supabase Auth | 46484205305 | in_progress |
| LOYABLE N6 — notification routing contract | 46484205736 | success |
| LOYABLE B7 — common revision qualification gate | 46484205323 | in_progress |
| LOYABLE N3 — isolated sync receipts | 46484205317 | success |
| LOYABLE N1 — isolated foundation | 46484205514 | in_progress |
| LOYABLE N2 — PostgreSQL commercial qualification | 46484205722 | success |
| LOYABLE N4 — real property rent ledger | 46484205555 | success |
| LOYABLE N0 — isolated qualification | 46484205366 | success |
| LOYABLE — NAXA SERVICES dual application bridge | 46484205704 | in_progress |
| LOYABLE N5 — tenant and maintenance foundation | 46484205696 | success |
| LOYABLE — exact marketing sticker qualification | 46484205641 | success |
| LOYABLE B5-B6 — bulk technical qualification | 46484205646 | success |

Preuves intermédiaires vérifiées dans les jobs : interconnexions/arabe Web 142079273119 SUCCESS ; Android 142079273620 préparation image SDK 35 SUCCESS puis Compose en cours au contrôle ; parcours natifs 142079272474 préparation GoTrue/HTTPS en cours au contrôle, pas encore de résultat sur le rattachement ; B7 142079275166 sélection et couverture des déclencheurs SUCCESS, collecte des preuves même SHA en cours au contrôle. L'ancien échec locataire ne peut être déclaré résolu sans succès du parcours réel. Aucune recette supplémentaire lancée, aucun code métier modifié lors de ce relevé. Mise à jour documentaire seule [skip ci] ; la qualification porte sur c899766b, non sur le commit documentaire suivant. Réserves CAP35/CAP36, matrice exhaustive, preuves externes et B8 distinctes et inchangées.

### Campagne élargie des interactions Web — 30/11/2026
Baseline c899766b : 16/16 workflows verts, B7 run 46484205323 (15/15), parcours natifs 46484205378 (6/6 sans skip). Demande : recettes de toutes interactions plausibles, sans plafond arbitraire. Audit du tree non tronqué du Web (43 fichiers dont CSS), lecture ciblée de 19 modules TSX de contrôle, main, session, gateway, adaptateur, matrices HTTP B1–B5, parcours Chromium réel N1–N5 et fixture interconnexions N6, extraction des opérations des trois schémas N4/N5/N6. Aucun audit exhaustif ligne par ligne du backend revendiqué. Nouveau inventaire automatisé des fichiers Web, contrôles JSX avec lignes, actions autorisées du gateway, opérations SQL/adapter. Quatre shards en parallèle : public + 7 rôles, 4 langues, 3 tailles, 2 thèmes, menus permis et transitions ordonnées par langue, authentification réelle, refus anonyme, méthode/app/JSON/action invalides, mauvais device et input tableau via Chromium et passerelle HTTPS + GoTrue/PostgreSQL locaux. Les parcours métier positifs existants, SQL et Android sont rejoués simultanément. Chaque cas reçoit un ID et verdict JSONL ; inventaire et résumé par shard ; aucune requête sur production, aucun secret dans les artefacts. Aucune modification métier, B7 inclut désormais 16 dépendances et conserve le contrôle SHA strict. Limites : inventaire syntaxique, navigation ≠ mutation métier, les transitions métier valides non déjà scénarisées, combinaisons de valeurs non bornées, services réels et matériel ne sont pas intégralement prouvés ; pas de chiffre artificiel de 100000. Nombre exact de cas exécutés à constater dans les artefacts CI. 

Rejeu 823aaaee : 17 workflows créés mais nouveau run 46497869433 rejeté avant création de jobs. Aucun test de la matrice exécuté sur ce run. Cause candidate : contexte runner.temp dans env au niveau job, déplacé dans env de l'étape d'exécution (artefact chemin runner.temp inchangé). Rejeu commun sur nouvelle révision demandé, sans modification métier. 


### Reprise CAP-36 et matrice exhaustive — 30/11/2026, 23 h (Douala)
Révision contrôlée 4ea5f488 : 15/17 workflows SUCCESS, 2 FAILURE. Chromium [46498049581](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46498049581) : 3 shards verts, shard 0 job 142128176516 : 1695/1923 PASS, 228 FAIL exclusivement variante GET. B7 [46498049300](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46498049300) : collecte commune en échec. Cause isolée : le serveur HTTPS jetable real-browser.mjs construit Request avec un corps Buffer même pour GET, déclenchant TypeError avant le contrôle 403/no-store de la passerelle et son catch répond 404. Reproduction Node : 4 assertions réussies (ancien GET rejeté, GET/HEAD sans corps, POST avec corps). Correction e015f4a8 : banc uniquement, sans affaiblir les assertions ou droits. Nouveau résultat CI à constater.
CAP-36 : le document antérieur rapporte une saisie de LOYABLE_GEMINI_API_KEY, non vérifiée indépendamment. FAMILLE-NAXA idupfjbkwjcavyisxteo ACTIVE_HEALTHY confirmé ; aucune fonction Edge LOYABLE dans la liste actuelle. Secret à contrôler dans https://supabase.com/dashboard/project/idupfjbkwjcavyisxteo/functions/secrets. Aucune lecture de valeur, appel Gemini réel, activation ou changement Supabase. Maintenir LOYABLE_GEMINI_ENABLED désactivé avant preuve de gratuité, confidentialité, quota et environnement réel. CAP-35/36 réserves maintenues, B8 distinct. Aucun autre produit ni main modifié, aucun déploiement volontaire ni frais externe engagé.


### CAP-36 — Confirmation de saisie du secret Gemini (30/11/2026)
Le porteur confirme explicitement avoir enregistré `LOYABLE_GEMINI_API_KEY` dans FAMILLE-NAXA. Saisie confirmée par le porteur ; présence effective et validité du secret non contrôlées par une exécution serveur. Audit du code : adapter.mjs blob 2d8f9052b389b0eab3455244f58861067248d386 accepte geminiApiKey/geminiEnabled et expose n6_ai_priorities/n6_ai_business_plan avec réservation RPC ; ai-priority.mjs 84d628ed73e9a27c33d5d1df5f26d2916c1314c5 et ai-business.mjs 03ec8671eff27a284db80dc5c907bc4653d0c093 contiennent les appels Gemini 2.5 Flash-Lite et repli sans fournisseur. Google documente un niveau gratuit pour ce modèle (https://ai.google.dev/gemini-api/docs/pricing), mais le niveau de facturation et le quota du projet Google du porteur ne sont pas contrôlés. Les données du niveau gratuit peuvent servir à améliorer les produits Google ; limiter strictement les données sortantes et garder le Marketplace à consentement explicite. Liste Edge Functions hébergées contrôlée : aucune fonction LOYABLE. Pas de déploiement, pas d'activation LOYABLE_GEMINI_ENABLED, pas de requête réelle, pas de dépense ni modification d'une autre application. Prochaine preuve : vérifier projet Gemini au niveau Free, préparer l'exécution serveur isolée et valider un appel synthétique sans données personnelles ni mutation. CAP-36 demeure JAUNE jusqu'à preuve réelle. Rejeu Chromium e015f4a8 : 1/4 workflow vert, 3 en cours au contrôle, B7 non relancé sur ce SHA.


### CAP-36 — lancement du raccordement hébergé et contrôle préalable (30/11/2026)
Le porteur a demandé le raccordement et l'inventaire des variables par application. Entrypoint candidat n1-auth/index.ts lit déjà LOYABLE_GEMINI_API_KEY et LOYABLE_GEMINI_ENABLED ; aucun besoin de recréer la clé. Projet FAMILLE-NAXA : aucune Edge Function LOYABLE listée, aucun objet SQL ly_* trouvé dans les catalogues contrôlés. Précontrôle réutilisable en lecture seule docs/loyable/qualification/n6/gemini-hosted-preflight.sql, commit ab46dcd468b21e66fe027fa2e0a8014322c6e75b, exécuté sur la base hébergée : 0/4 RPC requises présentes (ly_n6_account, ly_n6_ai_context, ly_n6_ai_reserve, ly_n6_owner_tools). Les quatre verdicts BLOCKED sont établis par résultat SQL réel. Déploiement non effectué : dépendances N1–N6 non installées, qualification de leur compatibilité avec le projet partagé nécessaire ; ne pas appliquer les schémas de qualification jetable à l'aveugle. Ne pas activer Gemini ni contourner réservation et droits. Niveau de facturation Google du porteur non vérifié, aucune requête externe Gemini, aucun coût engagé. Prochaine action : préparer les migrations versionnées et isolées LOYABLE sur un banc jetable, vérifier les grants, RLS, régressions et dépendances, puis raccorder le backend hébergé autorisé et obtenir preuve réelle. Inventaire des variables des autres produits effectué en lecture seule sur les branches et fichiers consultés ; ne pas assimiler noms attendus à des secrets existants. Aucun autre produit modifié, aucune valeur de secret lue ou publiée. CAP36 reste jaune.


### Installation du backend hébergé LOYABLE — 01/12/2026
Mandat exclusif backend LOYABLE. Précontrôle réel FAMILLE-NAXA idupfjbkwjcavyisxteo (PostgreSQL 17.12) : zéro objet ly_ et zéro Edge Function LOYABLE. Migration atomique enregistrée 20261201180706 / loyable_n1_n6_isolated_baseline_71264df3 : six schémas N1 à N6 du SHA 71264df36d23806cc55e46e47427264d3a2126b3, enveloppes transactionnelles intermédiaires retirées, garde d'absence d'objets, matrices ACL et N6 preflight incluses ; aucun script fixture ni récepteur d'autre application appliqué. Contrôle post-installation : 137 tables, 115 fonctions, 44 triggers métier, RLS sur 137/137, zéro droit direct anon/authenticated sur tables et RPC, 4/4 RPC Gemini présentes. Migration loyable_private_storage_baseline SUCCESS : deux buckets privés loyable-private-staging (2 Mio, PDF/JPEG/PNG) et loyable-recordings (32 Mio, MP4), politiques restrictives ciblées uniquement sur ces deux buckets. Edge loyable-auth ACTIVE v1, bundle SHA256 808c14d0a67965ae490f2b00de6053e47fba73009dacfb485b5d14bbcdec89a1 ; 11 fichiers source, verify_jwt=false nécessaire aux routes pré-auth et callbacks signés, contrôles applicatifs conservés ; seul écart du bundle de démarrage : geminiEnabled:false imposé dans l'entrypoint pour ne pas activer CAP36 sans preuve de quota/gratuité/confidentialité. Aucun secret lu ni publié. Preuves HTTP hébergées pg_net : request 30 POST corps {} -> 403 Requête refusée ; request 31 recherche publique synthétique -> 200 ok=true rows=[] has_more=false, preuve Edge -> PostgREST -> SQL réelle. Security Advisors : 137 INFO RLS sans politique attendues (accès serveur seul), zéro WARN LOYABLE sur les findings contrôlés. Aucun compte opérateur ni document légal dans les tables (0 chacun), ne pas inventer de consentement ni charger des fixtures. Restent initialisation contrôlée identité opérateur et textes approuvés FR/EN/FF/AR, connexion Web/Android, qualification authentifiée hébergée, stockage réel, raccordements externes et workers ; pas de 100% métier ni B7/B8 déclaré. Gemini désactivé explicitement dans bundle, pas d'appel fournisseur. Aucun changement autre application ni frais additionnels volontairement engagés. Endpoint : https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth.


### Reprise opérationnelle hébergée — 01/12/2026
Recettes réelles supplémentaires pg_net : 33 application étrangère HTTP 403 ; 34 accès métier anonyme HTTP 401 ; 35 requête intersite Pages HTTP 403 ; 37 route Web privée sans session HTTP 401. Requête 32 mal formée (app_code/action absents) HTTP 400, corrigée et rejouée sans assouplir le contrat. Requête 36 correctement formée Web Marketplace HTTP 503 alors que Edge directe request 31 HTTP 200 : défaut isolé au relais Pages/configuration/réseau amont, cause exacte non inspectable sans session Cloudflare. LOYABLE_AUTH_URL et LOYABLE_PUBLIC_KEY attendues côté Pages ; Android attend les mêmes paramètres au build ; pas de service_role client. Vérification des deux clés publiques via appel outillé non exécutée (contrôle de sécurité), aucune clé publiée. Le compte Cloudflare n'est pas connecté ; procédure de connexion présentée au porteur. Préflight hébergé read-only ajouté et exécuté : baseline PASS (137 tables, 115 fonctions, 44 triggers, zéro exposition anon/authenticated, 2 buckets privés, 2 protections restrictives) ; initialization_ready=false (0 opérateurs et 0/8 documents légaux approuvés). Les scripts locaux d'auth contiennent uniquement des textes de test synthétiques ; le cahier mère prévoit relecture juridique avant premier client payant. Aucun consentement fictif, aucun opérateur réel inventé. Script de bootstrap premier opérateur préparé (non exécuté), garde d'identité Auth dédiée, fraîche et confirmée, 8 documents approuvés, changement obligatoire de mot de passe, onboarding et MFA conservés. Recettes réelles authentifiées, stockage octets, raccordement Android et intégrations restent non verts. Aucun autre produit modifié ; aucun service payant souscrit.


### Bulk de raccordement et fermeture des jaunes backend — 01/12/2026
Contrat Web/Edge : contradiction détectée par lecture source ; les opérations n6_backup_media_restore, n6_backup_business_preview, n6_backup_business_restore et n6_backup_n4_restore sont autorisées jusqu'à 7 Mio par Edge mais bloquées à 8192 octets/3 Mio par Pages. Correction ciblée de l'enveloppe Pages, garde session et plafond du corps transmis conservés ; deux tests couvrent quatre opérations positives avec session, quatre refus sans session et trois tailles interdites, aucune mutation distante. Android : garde de build hébergé explicite ou signé, URL exacte FAMILLE-NAXA, JWT anon du bon projet et URL Marketplace obligatoires ; debug isolé inchangé. Smoke hébergé en lecture seule Edge/Web sur deux jobs parallèles, 8 cas, fail-fast false ; résultats CI à vérifier, aucune clé dans le code. Configuration opérateur documentée dans hosted-backend-configuration.md ; URL et clé anon publique fournies au porteur pour Pages. Pas de changement Cloudflare effectué ici ; HTTP 503 précédent non déclaré fermé. Aucun texte légal approuvé retrouvé dans le dépôt ni dans les résultats Library, 0/8 approuvés et 0 opérateurs au dernier contrôle ; ne pas inventer approbation ni accès opérateur. Services externes : transports source existants, non activés, aucun cron ajouté. Stockage réel et authentification hébergée restent à qualifier avec identité de test autorisée. Aucun autre produit modifié. 


### Contre-audit du raccordement et CI — 01/12/2026
Porteur confirme que LOYABLE_AUTH_URL et LOYABLE_PUBLIC_KEY existaient déjà côté Cloudflare. Ne pas déduire absence de variables ; restent valeurs exactes, scope Production/Preview, déploiement actif et exception upstream à vérifier. Campagne 61bd7b4c : job Edge 142881335703 SUCCESS, Web hébergé 142881334987 FAILURE (Marketplace 503), Web fondation 142881332150 SUCCESS, N0 SUCCESS. Android fondation 142881332641 et Firebase 142881334290 FAILURE même ligne Gradle Kotlin DSL 38:35 Unresolved reference util ; cause introduite par la garde Android, namespace java masqué par DSL Gradle. Correction import explicite java.util.Base64 et référence courte, accès claims nullable explicite. Relance par push sur branche LOYABLE, pas de résultat vert anticipé. Journaux hébergés Supabase : campagne Edge 4 statuts 200/403/401/403 autour de 18:27:34-35Z, aucune ligne supplémentaire correspondant à un appel Pages échoué autour de 18:27:27Z dans l'extrait contrôlé ; indice d'échec en amont de l'Edge, pas preuve exhaustive. Pas d'accès session Cloudflare ni modification de ses variables.


### Correctif ciblé recette financière N4 — 01/12/2026
Révision b82ff9b3 : 4/4 campagnes correctives Android/Web/Firebase/émulateur/natif SUCCESS (46715388483, 46715388407, 46715388345, 46715388414). Ancienne campagne 46714108901 job browser 142881334842 rouge à n4-exhaustive-browser.mjs ligne 76 : décembre 2026 attendu à 0% alors que confirmed_at dépend de l'horloge réelle Supabase. Périmètre N4 : cinq allocations en espèces réelles synthétiques de 20k, 30k, 10k (déclaration) et 5k+5k (ventilation), total 70k ; affectation d'avance 5k exclue, charges et cautions hors loyers. Correction de recette seule : assert des cinq montants et de l'avance, regroupement par mois confirmé Africa/Douala, assertion UI du montant et du taux sur décembre, tous les mois réels et un mois sans encaissement, preuve de persistance de l'objectif ; retour à décembre pour les recettes propriétaire/commission/export. Aucune modification des calculs métier, SQL, Cloudflare ou autres applications. Qualification HTTP/browser existante relancée par push, résultat non anticipé. 


### N4 — correction de l'assertion de ventilation — 01/12/2026
Révision 2039eaec : 10/11 jobs SUCCESS, 1 FAILURE (browser 142897905804, run 46718722948), aucun en cours. N0 4/4, Chromium 4/4, natif 1/1, HTTP 1/1. Le journal confirme actual [5000,20000,30000], expected [5000,5000,10000,20000,30000]. Contradiction isolée : schema.sql sépare kind='rent' et kind='opening_arrears' ; property-finance.tsx et PropertyFinance.kt filtrent tous deux les échéances kind='rent' pour le KPI mensuel. Le scénario paie 10k déclaration et 5k ventilation sur arriéré d'ouverture, 5k ventilation sur loyer ordinaire de janvier, 20k+30k sur loyer décembre ; avance affectée 5k sur arriéré d'ouverture. Total 70k cash, dont 55k loyers ordinaires (110% si même mois) et 15k arriérés ; 5k d'avance sans nouveau cash. Assertion corrigée par catégorie, solde arriéré 60k, contrôle de total, conservation des contrôles calendrier/UI/persistance. Aucune modification métier, SQL ou Cloudflare. Relance par push, pas de vert anticipé.


## État de référence CTO — clôture qualification N4 — 01/12/2026
Cette synthèse de reprise prévaut sur les couleurs historiques pour les points explicitement requalifiés ci-dessous. Révision qualifiée 0bb6f43ddeb0cdad6814aa9922ac2b1800a345c8. Les quatre campagnes sont terminées SUCCESS : N0 46721572636 (4/4), N1 Auth 46721572314 (2/2), Chromium 46721572313 (4/4), natif réel 46721572622 (1/1). Total 11/11 verts, 0 jaunes, 0 rouges dans cette campagne. Journal navigateur 142908096925 : LOYABLE_N4_MONTH_TARGET_CLOCK_INDEPENDENT_PASS à 19:08:28Z, LOYABLE_N4_CAP17_19_21_REPORT_BROWSER_PASS, LOYABLE_N4_CAP16_DUE_WHATSAPP_BROWSER_PASS, LOYABLE_N4_CAP22_RENEWAL_BROWSER_PASS, LOYABLE_N4_CAP20_JOURNAL_SHARE_BROWSER_PASS, LOYABLE_N4_BROWSER_PASS à 19:08:32Z. Le défaut de recette financière est fermé ; le KPI conserve la distinction loyers ordinaires 55k / arriérés 15k, 5k d'avance affectée sans nouvel encaissement. Aucun changement métier ni Cloudflare.

### Registre opérationnel des couleurs (périmètres distincts)
| Point | Couleur | Preuve / condition restante |
|---|---|---|
| N0 isolation, SLA, politiques, non-régression | 🟢 | 4/4 sur 0bb6f43d |
| N1 Auth HTTP et navigateur | 🟢 | 2/2 sur 0bb6f43d, environnement local |
| N4 recette financière et objectif mensuel | 🟢 | marqueurs ci-dessus, job 142908096925 |
| Matrice Chromium | 🟢 | 4/4 sur 0bb6f43d |
| Parcours natifs Android | 🟢 | 1/1 sur 0bb6f43d |
| Fondation Web/Android, Firebase compilation, émulateur | 🟢 | campagne corrective b82ff9b3, 4/4 workflows historiques ; pas de preuve de livraison signée |
| Socle PostgreSQL hébergé, ACL/RLS | 🟢 | dernier audit 137 tables, 115 fonctions, 44 triggers, zéro table sans RLS |
| Infrastructure Storage privée | 🟢 | 2 buckets privés et restrictions vérifiées, distinct de la recette réelle des octets |
| Edge loyable-auth et Marketplace direct | 🟢 | HTTP 200 dernier contrôle, requête 47 ; qualification directe 4/4 |
| Raccordement Cloudflare Pages production | 🔴 | dernier contrôle HTTP 503 requête 46 ; deux variables existantes selon porteur, cause exacte non établie ; non retesté dans cette passe |
| Textes légaux et premier opérateur hébergé | 🟡 | 0/8 documents approuvés et 0 opérateur au dernier audit, bootstrap préparé non exécuté |
| Authentification réelle Web/Android hébergée | 🟡 | dépend du raccordement et de l'initialisation ; tests locaux verts distincts |
| CAP35 Drive et restauration hébergée réelle | 🟡 | acquis locaux conservés ; OAuth réel, octets Storage et restauration effective à qualifier |
| CAP36 Gemini et widget IA hébergés | 🟡 | déterministe qualifié historiquement ; activation Gemini désactivée au dernier déploiement, fournisseur et secrets à vérifier |
| Notifications FCM/mail, transports NAXA, RTC/TURN | 🟡 | code/recettes locales acquis selon périmètre ; livraison et configurations externes non qualifiées en réel |
| B7 global rejoué sur révision finale | 🟡 | acquis historiques conservés, pas de campagne B7 complète sur 0bb6f43d |
| B8 APK signé permanent | 🟡 | preuve de signature/livraison réelle non acquise |

Conclusion : clôture 100% de la campagne corrective N4/CI, pas de clôture intégrale de l'installation production. Ne pas confondre les 11 jobs CI avec l'ensemble des critères du cahier des charges ou les qualifications externes. Aucune intervention sur les autres produits. Prochain point rouge : Cloudflare, sans rouvrir N4 qualifié.


## Audit large Cloudflare Pages — 01/12/2026 20:25 WAT
Périmètre LOYABLE uniquement, aucun changement code/runtime. Preuves pg_net projet idupfjbkwjcavyisxteo : 48 GET / HTTP200 HTML, JS /assets/index-CWym7cst.js ; 49 POST /session/n5_marketplace_public HTTP503 JSON "Service indisponible." cf-ray a6347a2d3e06cb5a-CDG ; 50 POST /session/property_workspace sans cookie HTTP401 "Session expirée." ; 51 POST Edge direct HTTP200 JSON ok:true rows:[] ; aucune erreur de timeout. Journal Supabase function_edge_logs 19:25:21.744Z POST 200 loyable-auth, aucun appel supplémentaire Pages visible dans l'extrait. N4 11/11 conserve son vert, aucun lien avec Cloudflare.

### Contradictions et hypothèses
- 🟢 Site et route dynamique présents : JSON d'erreur métier et refus sans cookie, pas une indisponibilité globale/DNS/404 ni un blocage CORS pour la requête de même origine.
- 🟢 Validation minimale endpoint/clé probablement franchie : dans code candidat le contrôle de configuration précède le 401 scoped. Ne pas conclure valeurs exactes valides tant que SHA déployé inconnu.
- 🔴 Relais sortant Pages HTTP503 : message "Service indisponible." correspond à validation minimale ou catch réseau/JSON ; non-2xx upstream produit "Demande non aboutie." dans candidat. L'absence d'invocation supplémentaire visible renforce la piste pré-Edge, pas une preuve exhaustive.
- 🟡 Compatibilité Workers : session-bridge.mjs appelle fetcher(api,{...,redirect:"error",cache:"no-store"}). Cloudflare exige compatibility_date >= 2024-11-11 ou cache_option_enabled pour no-store ; date/flags réels inconnus. Priorité vérifier date + cache_option_disabled éventuel, logs runtime ; ne pas désactiver no-store côté réponse. https://developers.cloudflare.com/changelog/post/2024-11-11-cache-no-store/.
- 🟡 Valeur/format LOYABLE_PUBLIC_KEY : legacy anon JWT attendu par Authorization Bearer du candidat, nouvelle sb_publishable_* ne doit pas être envoyée comme bearer ; comparer sans afficher secret et ne jamais utiliser service_role. https://supabase.com/docs/guides/functions/auth-headers.
- 🟡 Version active : main 6dc7669cbf7714d31486e08532dcd600652ab4a2 ne contient pas les fichiers apps/web/loyable/functions/session/[action].ts et src/session-bridge.mjs présents dans branche LOYABLE f9c0a0ba ; route active donc artefact différent ou historique. SHA/branche active à obtenir du tableau de bord. Aucun workflow déploiement Pages LOYABLE ni wrangler dédié trouvé dans arbre candidat ; ne pas changer branche main commune.
- 🟡 Configuration monorepo : root apps/web/loyable et sortie dist (si root app) avec functions au root app, build npm run build après résolution dépendances ; vérifier paramètres exacts avant modification. Les bindings existent selon porteur, vérifier Production et URL exacte https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth.
- 🟡 Logs runtime Cloudflare : compte pas connecté à l'assistant ; obtenir accès, consulter deployment Functions live logs sur cf-ray et reproduire, ne journaliser aucune clé ni cookie. https://developers.cloudflare.com/pages/functions/debugging-and-logging/.
Critère clôture : production SHA qualifié et bindings validés, cache/compatibilité vérifiés, smoke web 4/4 et edge 4/4 ; aucune régression refus cross-origin 403 et privé 401. Ne pas lancer de nouvelles recettes métier ni toucher aux autres applications. Aucun diagnostic causal final sans accès au runtime et à la configuration réelle.


## Correctif Cloudflare portable — 01/12/2026 22:56 WAT
Correctif candidat (cause runtime non confirmée par logs Cloudflare) : retirer RequestInit.cache de deux POST serveur (relais Supabase et Turnstile), conserver Cache-Control:no-store en requête et réponse, redirect:error, cookies HttpOnly et protections même origine. Pas de retry de POST ni contournement de session. Clé moderne sb_publishable_* envoyée uniquement en apikey pour appels publics ; JWT utilisateur conservé en Bearer pour opérations privées ; legacy anon inchangé. Ajouter diagnostic serveur borné config/upstream_fetch/upstream_status/upstream_response, statut HTTP uniquement, jamais clé, cookie, données ou message exception. Quatre tests ciblés ajoutés : runtime ancien simulé, clé moderne/privé, diagnostic sans fuite et Turnstile. Sources Cloudflare changelog 2024-11-11 et Supabase migration API keys. Aucun changement backend, finance ou autre application. Push sur branche LOYABLE uniquement ; qualification CI à vérifier, déploiement Cloudflare non prouvé (compte non connecté lors de l'audit précédent). Critère fermeture : SHA candidat effectivement déployé, smoke réel 4/4 Pages et 4/4 Edge. Ne pas déclarer production verte sur preuve locale.


## Réaudit CTO et preuve de version Pages — 01/12/2026
Révision ec39234e : 12/12 jobs SUCCESS (46754645190 fondation 2/2, 46754644989 Auth 2/2, 46754644832 Chromium 4/4, 46754644851 N0 4/4). Job Web 143026777760 : 16 tests, 0 fail, quatre tests correctif explicitement verts. Smoke hébergé précédent à 22:05Z : 52 Web 503, 53 privé 401, 54 cross 403, 55 invalide 400, 56 Edge 200. Pas de preuve de déploiement du correctif. HEAD récupéré 7f8b18a4 [skip ci] contient uniquement schema.sql et test.sql N4 non qualifiés : retrait FOR UPDATE sur due sans droit UPDATE et exécution fixtures en service_role. Verrou transactionnel organisation déjà présent ; ne pas appliquer en production avant replay N4/concurrence/ACL. N4 workflow existant réactivé par cette passe, sans nouvelle recette SQL.
Correctif additionnel : le véritable adaptateur Pages partage maintenant un module serveur testable, valide URL exacte du projet et clés publiques legacy anon du bon projet ou format publishable, refuse service_role, normalise uniquement espaces externes et slash final, utilise appel globalThis.fetch explicite, ne cache aucune réponse. En-tête non sensible X-Loyable-Relay-Revision: cf-relay-v3 sur réponses de session, vérification obligatoire dans smoke Web pour distinguer artefact ancien et panne courante. Tests du point d'entrée réel (configuration, clé, absence de session, origine, non-cache, version), sans nouveau parcours métier. Aucun changement de SQL dans cette passe ni de configuration de production. Recording GET reste hors correctif POST (cache:no-store nécessaire, date compatibilité à vérifier, ne pas affaiblir confidentialité). Compte Cloudflare non enregistré dans le connecteur lors du contrôle, impossible de déployer ou confirmer révision par dashboard. Critère vert production : 4/4 web avec marqueur attendu + 4/4 edge ; CI et production distinctes. 


## 02/12/2026 — qualification v3 et cause Cloudflare redirect:error
c701c275 : N0 4/4, N1 fondation 2/2, Auth HTTP/browser 2/2, N4 5/5 (SQL sous service_role, concurrence, ACL et PDF/mail), Chromium 3/4 (lot 3 job 143038281280 échec au démarrage Supabase local health check HTTP502 avant toute recette ; relance ciblée acceptée, pas de changement métier), hosted Edge 1/1, Pages 0/1 historique sans marqueur. 17/19 verts avant relance. Nouveau smoke réel pg_net 57–61 à 03:53:22Z : public Pages 503, privé 401, cross 403, invalide 400, tous quatre avec X-Loyable-Relay-Revision cf-relay-v3 ; Edge direct 200. Déploiement v3 confirmé, ancienne version écartée. Le contrôle config précède le 401 privé, donc config minimale franchie. Cause technique additionnelle confirmée par documentation Cloudflare publiée le 28/11/2026 : redirect:error rejette avant tout réseau sans flag fetch_redirect_error ; activation par défaut seulement compatibility_date >= 2026-12-22. https://developers.cloudflare.com/changelog/post/2026-11-28-fetch-redirect-error/ . Cause réelle encore à confirmer après déploiement. Correctif v4 : wrapper Pages sur les deux fetchers (Supabase et Turnstile) impose redirect:manual, rejette 3xx/opaqueredirect avant lecture ou suivi, aucune retransmission des secrets, aucun retry ; garde no-store, refus session et origine, identifiant cf-relay-v4 ; tests runtime ancien, rejet de tous statuts redirect, opaque et réponse normale. Aucun changement SQL ni autres apps. Recording GET distinct : vérifier flag fetch_redirect_error pour ce parcours existant ; ne pas modifier dans ce correctif POST. Déploiement automatique par Git Cloudflare à confirmer via marqueur v4 puis 4/4 Web. N4 candidat SQL qualifié CI mais non appliqué hébergé dans cette passe. 


## ÉTAT DE REPRISE CTO — 02/12/2026 05:30 WAT — Cloudflare VERT
Cette synthèse prévaut sur les anciens statuts de Cloudflare. Révision applicative 277d545c23c9c7da4a8dc5f6804b5450ef9180aa, relais cf-relay-v4. Dernière campagne GitHub : 13/14 jobs verts, 1 rouge historique (smoke Pages exécuté à 03:55Z alors que v3 était encore active), zéro jaune. N0 46806018336 4/4, fondation 46806018303 2/2, Auth réelle locale 46806018367 2/2, Chromium 46806018377 4/4, Edge hébergé 46806018323 job 143204114714 4/4 contrôles HTTP. N4 SQL récupéré sur c701c275 : campagne 46757872191 5/5, y compris concurrence et ACL, code SQL pas encore appliqué au backend hébergé. Dernière matrice Chromium 4/4 clôture le défaut transitoire de démarrage local.

### PREUVE DE CLÔTURE CLOUDFlARE — VERT RÉEL
Nouveau smoke hébergé le 02/12/2026 à 04:30:28 UTC (05:30 WAT), réponses pg_net 62–66, aucune expiration ni erreur transport :
- 62 Marketplace public Pages : HTTP 200, ok:true, rows:[], has_more:false, next_offset:null, X-Loyable-Relay-Revision: cf-relay-v4.
- 63 accès privé sans session : 401 attendu, cf-relay-v4.
- 64 requête cross-origin : 403 attendu, cf-relay-v4.
- 65 requête invalide : 400 attendu, cf-relay-v4.
- 66 Edge direct : 200, ok:true, rows:[].
Raccordement Pages → Edge → PostgreSQL : 🟢 4/4 Web sur v4 effective et Edge 4/4 CI. L'ancien job rouge reste historique ; ne pas le présenter comme passé ni comme défaut actuel. Le 503 est éliminé sur ce parcours. Correctif redirect manuel et non-suivi des redirections validé par résultat réel, cause runtime précise non attestée par journal Cloudflare. Aucun besoin de supprimer le projet ni d'ajouter un flag pour le POST.

### Registre de reprise : acquis et limites
| Point | Couleur | Preuve/limite |
|---|---|---|
| N0 isolation et politiques | 🟢 | 4/4 sur 277d545c |
| Fondation Web et Android | 🟢 | 2/2 sur 277d545c |
| Auth locale HTTP et navigateur, finance N4 | 🟢 | 2/2 sur 277d545c |
| Chromium interactions | 🟢 | 4/4 sur 277d545c |
| N4 SQL, droits, concurrence, PDF/mail isolés | 🟢 | 5/5 sur c701c275 ; déploiement SQL correctif distinct |
| Android parcours natifs, Firebase | 🟢 | preuves antérieures sur leurs révisions qualifiées ; pas livraison APK signée |
| Socle PostgreSQL hébergé et RLS | 🟢 | 137 tables, 115 fonctions, 44 triggers au dernier audit ; aucune table sans RLS |
| Infrastructure Storage | 🟢 | deux buckets privés ; transfert réel à qualifier |
| Edge loyable-auth | 🟢 | 4/4 smoke CI et HTTP200 direct actuel |
| Cloudflare Pages public et contrôles négatifs | 🟢 | cf-relay-v4, 4/4 en réel, 503 résolu |
| Correctif SQL N4 en production | 🟡 | candidat qualifié, migration ciblée non appliquée |
| Textes légaux et premier opérateur | 🟡 | dernier inventaire 0/8 documents approuvés, 0 opérateur ; ne pas fabriquer consentement |
| Auth Web/Android hébergée authentifiée | 🟡 | relais vert, opérateur et parcours réels non qualifiés |
| CAP35 Drive, Storage octets et restauration réels | 🟡 | acquis locaux préservés, preuve externe restante |
| CAP36 Gemini / Turnstile / IA Marketplace | 🟡 | activation réelle et configuration non prouvées ; Gemini précédemment désactivé |
| Notifications et transports NAXA, RTC/TURN, enregistrement GET | 🟡 | preuves externes à compléter, vérifier compatibilité de GET séparément |
| B7 global sur révision finale | 🟡 | campagne complète non rejouée |
| B8 APK signé permanent | 🟡 | livraison non prouvée |
| Gateway Secret Cloudflare | 🔴 sécurité de configuration | affiché plain_text et exposé dans message utilisateur ; renouveler sans reproduire valeur, même nouveau secret côté Supabase Edge ; pas un défaut du Marketplace classique |

### Configuration transmise par porteur (lecture, non accès dashboard)
Repo et branche, build depuis apps/web/loyable avec install-web-ci.sh, sortie dist, auto-déploiements, NODE_VERSION=22, SKIP_DEPENDENCY_INSTALL=true, URL et clé anon du bon projet, URL Marketplace existante : conformes à la cible. Placement off, nodejs_compat et Fail closed affichés. Unsaved changes : enregistrement définitif des derniers paramètres non confirmé ; date de compatibilité non visible. Conserver 2026-12-01 si proposée, ne pas imposer fetch_redirect_error pour relais POST v4. Gateway secret doit être type Secret sur Cloudflare et Supabase, rotation requise du secret exposé ; ne conserver aucune valeur privée dans ce document. Turnstile secret/site key absents de l'extrait, non nécessaires au Marketplace classique. Ne pas toucher aux autres solutions. Prochaine priorité : rotation du secret exposé, qualification des points jaunes et application N4 hébergée après contrôle différentiel et migration ciblée. Aucun nouveau parcours métier.


## 02/12/2026 — BULK correctif des jaunes après fermeture Cloudflare
Migration N4 effective Supabase version 20261202043414 loyable_n4_confirm_payment_readonly_due. Différentiel avant migration : pg_proc.prosrc md5 0d03b30dae3c6bc31f5a8adafba6e684, remplacement exact de la seule ligne FOR UPDATE, comparaison intégrale au candidat c701c275 qualifié 5/5 : identique. Aucun autre RPC n'utilisait UPDATE de ly_property_due ou verrou FOR UPDATE de cette table selon recherche des fonctions ly_. Base LOYABLE avant migration 0 comptes/échéances/paiements ; ACL service_role incluait UPDATE hérité du grant direct ; retrait ciblé uniquement de UPDATE sur ly_property_due, conservation SELECT/INSERT et verrou org. Après migration md5 7b820199a2baecb8ae09832edb0730f1, security invoker, verrou organisation présent, accès service_role RPC oui, clients directs non, aucun UPDATE échéance. Preflight réel : 137 tables/115 fonctions/44 triggers, 0 RLS manquante, 0 tables/RPC exposées, 2 buckets privés/2 guards, baseline_pass=true, initialization_ready=false. 🟢 Déploiement SQL technique fermé ; preuve d'encaissement authentifié hébergé reste jaune. Aucun changement autres apps.
Cloudflare v4 vert réel 4/4 conservé ; relance du job Web historique 143204114168 acceptée. Correction du GET enregistrement, qui utilisait encore redirect:error : même wrapper Pages redirect:manual/rejet 3xx, clé/URL vérifiées, cache:no-store et réponse privée conservés ; aucune transmission de jeton au chat ni à un autre hôte. Test ciblé existant du relais enrichi ; média hébergé réel reste jaune. Le marqueur POST v4 est conservé car contrat POST inchangé.
B7 : rejeu global lancé via campaign.json, 16 workflows existants et gate même SHA, sans extension des fonctionnalités ; 🟡 jusqu'aux preuves. B8 : certificat permanent existant et empreintes publiques déjà capitalisés, secrets de signature non accessibles, pas de clé temporaire ni fusion sur main. Voir hosted-backend-configuration.md pour emplacement précis de chaque variable. Premier opérateur et textes légaux 0/8 : blocage d'initialisation, pas d'approbation synthétique ; Drive/Storage réel, Gemini/Turnstile, FCM/mail/NAXA/RTC : qualifications externes non démontrées. Gateway Secret exposé rouge de sécurité séparé, rotation par propriétaire Cloudflare/Supabase indispensable ; ne pas activer IA réelle avant cela. Ne pas réouvrir les points verts sans preuve de régression.


## 02/12/2026 — Rotation Gateway IA déclarée par le propriétaire
Le propriétaire confirme avoir modifié LOYABLE_MARKET_AI_GATEWAY_SECRET sur Cloudflare et Supabase. Rotation déclarée effectuée ; passer le rouge de configuration en jaune de qualification, sans considérer la concordance, le type Secret Cloudflare, le déploiement effectif ni le rejet de l'ancienne valeur comme démontrés. Ne jamais consigner la valeur. Maintenir LOYABLE_GEMINI_ENABLED=false jusqu'à qualification des prérequis (Gateway, Turnstile, accès et quotas Gemini) et contrôles positifs/négatifs autorisés. Aucun changement de code ni de configuration externe effectué par cette passe. B7 sur 2e29ba9c : dernier relevé 10/17 workflows SUCCESS, 7 non terminés, aucun échec ; N1 fondation/Auth, N4 et bridge désormais SUCCESS. Smoke historique Web et Edge 46806018323 : 2/2 SUCCESS après rejeu. Conserver le SHA applicatif de référence ; cette mise à jour documentaire ne constitue pas une nouvelle campagne.


## 02/12/2026 — Contrôle CTO cache et CAP36 hébergés
Campagne 2e29ba9c : 17/17 workflows SUCCESS. Smoke historique 46806018323 tentative 3 : 2/2 SUCCESS ; job Web 143231316554 à 05:02:13Z, 4/4, Edge acquis à 03:54:57Z. Nouveaux contrôles réels pg_net 69–75 sur production : 69 Marketplace 200, 70 privé 401, 71 cross-origin 403, 72 invalide 400, 73 IA sans challenge 503, tous avec cf-relay-v4 et Cache-Control:no-store ; 74 enregistrement sans jeton 403 private,no-store ; 75 Edge IA sans preuve 401 no-store, DYNAMIC. Aucune expiration/erreur réseau. Cache session et refus enregistrement 🟢 sur périmètre mesuré ; réponse privée authentifiée réussie et média réel non prouvés. Aucun changement runtime nécessaire pour le cache ; assertion no-store/absence de HIT et Age ajoutée au smoke existant sur 78db3432aef98ff0a118ded3edbc6c680d233583, CI à constater. CAP36 : HTTP503 réel avant appel fournisseur, cohérent avec absence de binding runtime LOYABLE_MARKET_AI_TURNSTILE_SECRET (session-bridge retourne 503 si challenge obligatoire et secret absent ; sans token avec secret présent retourne challenge). Vérifier configuration Production Cloudflare et site key correspondante, redéployer ; aucun contournement Turnstile, aucune clé affichée, aucun appel Gemini facturable ni activation forcée. Gateway tourné selon propriétaire, concordance non démontrée ; Gemini doit rester désactivé jusqu'aux prérequis et qualification réelle. CAP36 🟡 bloqué configuration externe ; ne pas confondre refus sécurisé avec succès fournisseur. Aucun changement autres applications.


## 02/12/2026 — Mandat CTO CAP36 : déploiement, sécurité et porte d'activation Gemini
Périmètre LOYABLE exclusivement. Référence applicative bbc6db0685625fae4b4f2d49103fa8b1a7bd14c3 : N1 fondation 46820454656, Auth locale 46820454614, Chromium 46820454632, tous SUCCESS. Déploiement confirmé par pg_net 83 HTTP200 avec marqueur turnstile-config-20261202 ; 84 HTTP200 intent:challenge (ancien 503 résolu), 85 bundle index-BYl3PPcP.js HTTP200 contient la Site Key publique déclarée par le propriétaire et l'action loyable_market_ai ; 86 jeton invalide refusé via HTTP200 intent:challenge. Aucun secret ni jeton enregistré dans ce document. Cache no-store et non-régression précédemment verts (46817345793 et 46817345704).

### Contrôle CAP36 par contradiction
- Route racine : test navigateur ne trouve pas le widget ; audit main.tsx confirme composant Marketplace complet uniquement sur /marketplace. Ce n'est pas une preuve d'absence du widget sur le parcours dédié. Test navigateur dédié [preuve](https://agent.tinyfish.ai/runs/7c5316b7-dc13-42a7-8628-d078a3ace70a) : bouton présent, panneau ouvert, Turnstile visible. Résultat de recherche signalé indisponible ; aucune validation positive du jeton ni du relais HMAC démontrée. Compteurs agrégés en base pour le jour : zéro message accepté, zéro réservation fournisseur, zéro tentative Gemini. Aucun challenge contourné, aucun compte créé, aucune donnée personnelle collectée.
- Préflight réel CAP36 : ly_n6_account, ly_n6_owner_tools, ly_n6_ai_context, ly_n6_ai_reserve et ly_n6_market_ai_take, ly_n6_market_ai_provider_reserve existent ; service_role seul parmi les rôles clients vérifiés habilité à exécuter, anon/authenticated refusés. Corps SQL contrôlé : 20 messages/IP/jour WAT, délai 2 s, nonces anti-rejeu, réservation fournisseur globale 20 tentatives/jour UTC et intervalle 60 s, consentement requis pour interprétation complexe Marketplace. Aucune modification SQL.
- Edge loyable-auth version 5 ACTIVE : comparaison intégrale des 11 fichiers hébergés au dépôt bbc6db06. 10 identiques octet pour octet ; seule divergence n1-auth/index.ts : geminiEnabled:false en dur côté hébergé, contre geminiEnabled:env("LOYABLE_GEMINI_ENABLED")==="true" côté dépôt. Correctif de déploiement exact identifié et prêt (aucune reconstruction). Ne pas remplacer la fonction tant que la valeur runtime false, la concordance gateway, la validation réelle Turnstile et les conditions d'accès/coût Gemini ne sont pas confirmées. Une activation accidentelle du fournisseur n'est pas une recette. Aucun appel Gemini ni déploiement Edge effectué dans cette passe.
- Journal unifié : première requête diagnostique non exploitable (colonne body indisponible) ; pas de conclusion sur les événements absents.

### Ordre impératif de reprise CTO
1. Valider humainement sur https://loyable-r0g.pages.dev/marketplace : ouvrir assistant, attendre challenge ou effectuer la vérification humaine normale, envoyer une recherche synthétique sans consentement Gemini (studio à Douala, budget 100000 FCFA). Exiger réponse déterministe valide et remaining=19 pour un nouveau quota, ou décrément exact pour un quota existant ; constater incrément agrégé en base sans divulguer IP/nonce. Si échec, isoler Turnstile (hostname/action/expiration), signature HMAC et RPC ; ne jamais désactiver la protection.
2. Vérifier LOYABLE_GEMINI_ENABLED=false sur Supabase avant alignement de l'entrée Edge au candidat du dépôt ; conserver les dix autres fichiers strictement identiques, verify_jwt=false existant et contrôles applicatifs internes. Rejouer smoke existant Edge/Web et contrôle déterministe. Aucun autre projet.
3. Vérifier clé Gemini existante, modèle et quota/coût autorisé sans afficher clé ; activer uniquement après prérequis positifs. Exécuter une requête synthétique complexe avec consentement explicite et vérifier intent:confirm, suggestion structurée, puis confirmation séparée des critères ; preuve du fournisseur (réservation et résultat), aucun logement inventé. Contrôler fallback et limites avec recettes existantes ; préserver le mode déterministe.
4. Documenter preuve positive et négative, et désactiver Gemini en cas d'échec ou coût non autorisé. CAP36 hébergé reste JAUNE tant que validation humaine, concordance Gateway et résultat fournisseur réel ne sont pas démontrés. Ne pas rouvrir les verts de cache ou du déploiement.


## 02/12/2026 — CAP36 : preuve positive du passage sécurisé après intervention humaine
Le propriétaire confirme avoir exécuté la recette sur /marketplace. Contrôle agrégé en production immédiatement après : une ligne de quota active, un message accepté, dernier message 2026-12-02 06:26:53.031441 UTC (07:26:53 WAT), zéro réservation et zéro tentative fournisseur. État antérieur : zéro ligne et zéro message. Cela démontre le passage positif Turnstile → signature Gateway vérifiée → Edge → RPC de quota ; aucune IP, aucun nonce, aucun secret conservé dans cette preuve. La réponse fonctionnelle affichée et remaining=19 n'ont pas été capturés indépendamment ; ne pas les inventer. Configuration Turnstile et concordance Gateway passent au vert sur ce parcours, CAP36 Gemini reste jaune. Edge v5 contient encore geminiEnabled:false en dur ; divergence unique par rapport à la révision qualifiée bbc6db06. Avant alignement exact de l'entrée Edge, confirmer le paramètre LOYABLE_GEMINI_ENABLED=false dans Supabase Secrets (valeur runtime non accessible via les outils actuels), puis déployer sans changer les dix autres fichiers ni verify_jwt et rejouer smoke. Activation true séparée après contrôle des coûts/quotas et recette avec consentement. Aucun changement de code ni de fonction hébergée effectué ici ; aucun appel Gemini, aucune autre application touchée.


## 02/12/2026 — CAP36 : alignement Edge en production
Le propriétaire confirme LOYABLE_GEMINI_ENABLED=false. Contrôle préalable : Edge v6 ACTIVE, même divergence unique dans n1-auth/index.ts que v5 ; dix autres fichiers identiques à la révision bbc6db06. Déploiement effectif de loyable-auth v7 ACTIVE, 11 fichiers, verify_jwt=false inchangé et contrôles internes préservés. Seule modification fonctionnelle : geminiEnabled:env("LOYABLE_GEMINI_ENABLED")==="true" conforme au dépôt. Vérification par relecture de la fonction déployée : version 7 et entrée alignée. Recettes HTTP réelles pg_net 87–96 : Web marketplace 200, privé 401, cross-origin 403, invalide 400 ; Edge marketplace 200, application étrangère 403, privé 401, invalide 403 ; IA sans challenge 200 intent:challenge, Edge IA sans preuve 401. 10/10 conformes, tous no-store, aucun timeout. Pas de changement SQL, aucun autre projet modifié. Variable false confirmée par le propriétaire, non lue directement. CAP36 : alignement technique vert ; fournisseur Gemini réel reste jaune jusqu'à confirmation de la clé/modèle/conditions de facturation, activation explicite et preuve d'une réponse avec consentement. Ne pas déclarer CAP36 intégralement vert sur les seuls smokes.


## 02/12/2026 — CAP36 : activation déclarée, recette fournisseur non discriminante
Le propriétaire confirme LOYABLE_GEMINI_ENABLED=true ; Edge loyable-auth v8 ACTIVE, entrée alignée sur le dépôt. La valeur du secret n'est pas directement lisible. Contrôle agrégé avant/après : messages acceptés 1 → 3, dernier message 06:34:12.707547 UTC ; réservations et tentatives fournisseur 0 → 0. Le test proposé contenait « appartement », terme reconnu par interpret() qui peut produire intent:search sans solliciter suggestCriteria(), réservé à intent:clarify avec consentement. Ce résultat ne prouve ni panne ni succès Gemini. Rejouer une demande sans ville explicite, type reconnu ou budget numérique, p.ex. « Je souhaite habiter dans la capitale économique du Cameroun et consacrer cent mille francs CFA par mois. », consentement Gemini coché, contexte neuf. Exiger réservation fournisseur, tentative et réponse intent:confirm observée ; aucun contournement Turnstile. CAP36 fournisseur JAUNE. Aucun changement de code ni de configuration effectué dans cette passe.


## 02/12/2026 — CAP36 : première tentative fournisseur réelle autorisée
Après recette discriminante confirmée par le propriétaire, contrôle agrégé de production : 6 messages acceptés (contre 3), 2 nonces réservés fournisseur (contre 0), 1 tentative globale autorisée (contre 0), dernier message 06:35:59.178320 UTC et tentative fournisseur 06:35:27.898675 UTC (07:35:27 WAT). Consommation du budget 1/20 (5 %). L'exécution de la réservation positive par suggestCriteria démontre que la branche Gemini est activée et la clé runtime non vide ; la réservation ne garantit ni une réponse HTTP réussie du fournisseur ni une suggestion valide. Deux réservations pour une autorisation sont compatibles avec le délai global de 60 s ; aucun résultat individuel ni cause exacte du refus déduits de ces seuls agrégats. Raccordement et déclenchement fournisseur verts ; réponse générative et confirmation séparée des critères restent jaunes jusqu'à preuve UI (intent:confirm et critères proposés) et réponse déterministe à Confirmer. Ne pas recréer de clé, modifier la configuration, contourner Turnstile ni multiplier les appels. Aucun changement de code, secret ou base effectué ; aucun autre projet touché.


## 02/12/2026 — CAP36 : réponse générative non obtenue, correction du modèle et diagnostic
Le propriétaire indique que la proposition de critères n'a pas été affichée. Une tentative fournisseur avait été autorisée, mais pas de preuve de succès. Le code retournait silencieusement null sur HTTP non-2xx, transport, finishReason non STOP, JSON invalide ou critères vides. Diagnostic des logs antérieurs indisponible (requête backend en erreur). Documentation Google consultée le 02/12/2026 : https://ai.google.dev/gemini-api/docs/deprecations#gemini-2.5-flash-models indique que gemini-2.5-flash-lite est réservé aux utilisateurs ayant déjà utilisé Gemini 2.5 ; hypothèse d'inéligibilité plausible, pas de HTTP 404 effectivement observé. Correctif d7d1c772 : option runtime LOYABLE_GEMINI_MODEL, liste autorisée 2.5-flash-lite et 3.5-flash-lite (noms complets gemini-...), défaut historique conservé ; valeur inconnue désactive le fournisseur. Diagnostic serveur limité au modèle et statut HTTP ou TRANSPORT_FAILURE, sans prompt, réponse, clé, en-têtes ou URL. Déploiement Edge loyable-auth v9 ACTIVE ; 10 autres fichiers inchangés et verify_jwt=false existant conservé. Non-régression HTTP pg_net 97–106 : 10/10 conformes, tous no-store, aucun timeout ; Web 200/401/403/400, Edge 200/403/401/403, IA sans challenge 200 intent:challenge, sans preuve Edge 401. Aucun changement SQL, aucun appel fournisseur supplémentaire, aucun autre projet touché. Action propriétaire : sélectionner LOYABLE_GEMINI_MODEL=gemini-3.5-flash-lite dans Secrets Supabase après vérification de l'éligibilité et tarification de son projet Google ; conserver ENABLED=true si coûts acceptés, clé et gateway existants. Puis une seule recette discriminante avec consentement, relever code HTTP du log LOYABLE_CAP36_PROVIDER, et vérifier intent:confirm avant confirmation métier. En cas d'échec 200, inspecter la validation du JSON et finishReason sans divulgation de données. CAP36 réponse fournisseur reste JAUNE ; aucune déclaration de vert intégral ni changement automatique du modèle facturé.


## 02/12/2026 — CAP36 : configuration modèle confirmée par propriétaire
Le propriétaire confirme l'ajout de LOYABLE_GEMINI_MODEL selon consigne précédente. Edge loyable-auth v10 ACTIVE, entrée contient la sélection runtime du modèle. Valeur effective du secret non lisible directement. Agrégats du jour : 8 messages acceptés, 3 réservations de nonce fournisseur, 2 tentatives globales autorisées sur 20 ; dernière tentative 06:37:51.440118 UTC. Ces compteurs cumulatifs ne prouvent pas que la dernière tentative utilise le nouveau modèle ni qu'elle a réussi. Deux consultations ciblées des logs LOYABLE_CAP36_PROVIDER (source function_logs puis toutes sources) sans résultat. Pas de nouveau déploiement ni appel fournisseur initié par cette passe. CAP36 réponse générative JAUNE ; demander résultat UI déjà obtenu, ou si seule la configuration a été effectuée, une recette unique consentie sur /marketplace. Vérifier intent:confirm et confirmation des critères ; si échec, relever journal HTTP dans dashboard Supabase, sans exposition des secrets. Ne pas modifier les paramètres ou répéter inutilement les appels.


## 02/12/2026 — CAP36 : réponse générative positive déclarée par le propriétaire
Après configuration du modèle et Edge v10 ACTIVE, le propriétaire confirme l'affichage « Voici les critère... », cohérent avec le message UI « Voici les critères proposés par l'IA. Vérifiez-les, puis écrivez Confirmer » associé à intent:confirm. Selon le code qualifié, cet intent est produit après une suggestion Gemini valide. Preuve fonctionnelle déclarative positive de génération ; ni contenu exact des critères ni statut HTTP fournisseur capturés indépendamment. Dernier contrôle agrégé précédent : 8 messages, 3 réservations, 2 tentatives autorisées ; ne pas attribuer ces compteurs à un appel particulier sans preuve. Dernière étape du parcours Marketplace : vérifier les critères proposés (Douala et plafond 100000 FCFA si correspondant à la demande), envoyer Confirmer dans le même panneau sans réinitialiser, constater une recherche déterministe conforme ou absence honnête de correspondance. Ne pas exiger d'annonce existante pour valider une recherche vide. CAP36 Marketplace : génération verte sur déclaration propriétaire, confirmation métier jaune ; autres parcours CAP36 non requalifiés par ce seul test. Aucun changement de code, secret ou autre application.


## 02/12/2026 — CAP36 Marketplace : confirmation métier positive et réserve de fidélité des critères
Après génération de critères par Gemini et confirmation dans le même assistant, le propriétaire rapporte exactement : « Aucune correspondance trouvée dans les résultats examinés. Modifiez un critère si vous le souhaitez. Ville / City: Douala · Loyer max. / Max rent: 100000 · Chambres / Bedrooms: 1 ». Preuve fonctionnelle déclarative du parcours génération → confirmation → recherche → résultat vide honnête. Contrôle agrégé en production : 13 messages acceptés, 5 nonces réservés fournisseur, 4 tentatives autorisées sur 20, dernier message 06:53:08.369258 UTC. Le nombre de chambres 1 n'était pas explicitement présent dans le message de recette « Je souhaite habiter dans la capitale économique du Cameroun et consacrer cent mille francs CFA par mois. ». Origine non établie : contexte antérieur conservé ou inférence fournisseur. Ne pas assimiler absence de correspondance à un échec technique, ni déclarer fidélité intégrale des critères sans isoler ce champ sur contexte neuf. Prochaine correction CTO ciblée si reproduite : empêcher ajout de critères non demandés, notamment bedrooms, tout en préservant les critères précédemment confirmés, validation explicite et recherche déterministe. Réutiliser les recettes CAP36 existantes ; aucune extension de périmètre. Parcours Marketplace de bout en bout VERT sur preuve déclarative, précision du filtre chambres JAUNE ; autres parcours CAP36 non requalifiés par ce seul test. Aucun changement de configuration, code ou autre application.


## 02/12/2026 — CAP36 : passe corrective de fidélité des critères
Révision corrective 5ae106671459c30a83daee86132631d819ce6fbf. Audit par contradiction : suggestCriteria fusionnait les propositions valides en forme avec le contexte précédent, sans preuve lexicale du nombre de chambres ; une réinitialisation déterministe pouvait également relancer le fournisseur avec l'ancien contexte. Cause exacte du précédent filtre 1 chambre non attribuée avec certitude. Correction limitée au moteur Marketplace : garde explicite du nombre de chambres proposé par Gemini (nombre exact reconnu, rejet des ambiguïtés/alternatives/plages/négations couvertes par la garde), conservation du contexte déjà confirmé, reset sans réservation fournisseur, suppression du quartier antérieur lors d'un changement de ville proposé sans nouveau quartier. Les tests de la recette CAP36 existante couvrent la demande réelle Douala/100000 sans chambre, une proposition injustifiée seule, contexte antérieur, nombre explicite et contradictoire, ambiguïtés, changement de ville, reset et confirmation. Pas de nouveau workflow. Job JS owner-tools 143280347465 SUCCESS ; B5-B6 46828699194 14/14 jobs SUCCESS ; N0 46828699248 SUCCESS ; N6 46828699201 SUCCESS ; bridge existant 46828699204 encore en cours au dernier contrôle. Déploiement Supabase loyable-auth v11 ACTIVE, seul fichier runtime modifié n6/market-ai.mjs, dix autres identiques, verify_jwt inchangé. Relecture de production confirme garde présente. Contrôles HTTP pg_net 107–116 : 10/10 conformes, no-store, zéro timeout ; Web 200/401/403/400, Edge 200/403/401/403, IA sans challenge 200 intent:challenge, sans preuve Edge 401. Correction technique et tests simulés VERT ; confirmation du même message en contexte navigateur neuf après v11 reste à observer (aucun appel fournisseur généré par cette passe, challenge non contourné). Réserve limitée au champ chambres : la garde n'est pas une validation sémantique exhaustive de tous les autres champs ou toutes les langues. Aucun changement Cloudflare, secret, schéma, autre application. Ne pas déclarer toute la solution ni tous les parcours CAP36 verts sur cette seule qualification.


## 02/12/2026 — CAP36 Marketplace : clôture de la réserve fidélité du filtre chambres
Après déploiement de la correction 5ae106671459c30a83daee86132631d819ce6fbf (Edge v11), le propriétaire rapporte la réponse finale de la recette de confirmation : « Aucune correspondance trouvée dans les résultats examinés. Modifiez un critère si vous le souhaitez. Ville / City: Douala · Loyer max. / Max rent: 100000 ». Comparaison au résultat antérieur : Douala et plafond 100000 préservés, filtre injustifié Chambres:1 absent. Preuve fonctionnelle déclarative positive en production sur scénario ciblé, sans prétendre à une observation indépendante de l'écran. Résultat vide admissible, pas de faux logement. Réserve ciblée fidélité chambres : VERTE, parcours Marketplace CAP36 qualifié sur ce scénario. Vérification finale GitHub de la révision corrective : 4/4 workflows SUCCESS (B5-B6 46828699194, 14/14 jobs ; N0 46828699248 ; N6 46828699201 ; bridge 46828699204). Non-régression HTTP v11 précédemment vérifiée 10/10. Aucune nouvelle configuration externe requise pour ce correctif. Limites : fidélité sémantique de tous les autres champs/langues et autres parcours CAP36 non exhaustivement requalifiés par cette seule recette ; ne pas extrapoler au vert global LOYABLE. Aucun changement code, secret, SQL ou autre application lors de cette clôture.


## 02/12/2026 — 08:04 WAT — Mandat CTO de qualification globale LOYABLE
Révision commune 3fa58ae4de6b95f3fe0aebeafd3ee4b55b594833, base corrective CAP36 Edge v11. Déclenchement atomique par actualisation du motif de replay dans campaign.json et commentaire sans effet dans hosted-backend-smoke.mjs ; aucun changement du code métier, assertions, workflow, schéma, secret ou autre application. Les 16 workflows requis par B7, le gate B7 et le smoke hébergé (18 total) sont effectivement enregistrés sur le même SHA. Le registre LOYABLE_REGISTRE_FINALISATION.md CAP01–40 est le référentiel, sans élargissement. Signature permanente (workflow manuel, environnement loyable-signing) et B8 restent séparés selon arbitrage propriétaire du 30/11 ; pas de distribution ni modification de clé. Matrice Chromium en 4 shards avec Supabase local jetable ; tests Android/debug, Firebase, SQL et transports simulés selon workflows existants. Hosted smoke lecture seule. Référentiel de fermeture : rapprocher chaque CAP des assertions et artefacts réels (positif, négatif, rôles, surface, langues, persistance, concurrence et offline selon pertinence) ; les combinaisons non couvertes, dépendances externes et appareils physiques doivent rester explicitement non qualifiés. Ne pas déclarer vert intégral en se fondant seulement sur B7. CAP35 OAuth/Drive réel, restauration complète sur infrastructure neuve et planification durable ; CAP36 fidélité des autres champs/langues et parcours propriétaires ; FCM physique, SMS, email, vidéo/matériel et signature : preuves externes à distinguer des simulations. Sur échec lire les journaux, auditer la cause et son périmètre par contradiction, corriger le minimum démontré et rejouer sur SHA cohérent. Relevé au lancement : 3 verts, 1 non verts terminés, 7 en cours, 7 en file, 18 observés. Aucun verdict global.
| Workflow | Run | État |
|---|---|---|
| loyable-app-interconnections-ar.yml | [46829862877](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862877) | queued |
| loyable-b5-b6-technical.yml | [46829862702](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862702) | queued |
| loyable-b7.yml | [46829862611](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862611) | in_progress |
| loyable-firebase.yml | [46829863071](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829863071) | in_progress |
| loyable-hosted-backend.yml | [46829862984](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862984) | queued |
| loyable-interaction-matrix.yml | [46829862953](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862953) | in_progress |
| loyable-n0-qualification.yml | [46829863022](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829863022) | in_progress |
| loyable-n1-auth.yml | [46829862841](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862841) | queued |
| loyable-n1-device.yml | [46829862710](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862710) | in_progress |
| loyable-n1-native-journeys.yml | [46829862638](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862638) | queued |
| loyable-n1.yml | [46829862959](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862959) | in_progress |
| loyable-n2.yml | [46829862753](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862753) | success |
| loyable-n3.yml | [46829862937](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862937) | success |
| loyable-n4.yml | [46829862645](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862645) | queued |
| loyable-n5.yml | [46829862621](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862621) | success |
| loyable-n6-notifications.yml | [46829862737](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862737) | queued |
| loyable-services-bridge.yml | [46829862643](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862643) | in_progress |
| loyable-sticker.yml | [46829862849](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46829862849) | failure |


## 02/12/2026 — Qualification globale : correction transversale du banc Web et nouvelle référence
La première campagne 3fa58ae4 a révélé une panne commune de résolution npm : E404 sur le tarball electron-to-chromium 1.5.497. Journaux vérifiés : sticker 143283947356, Auth HTTP et navigateur 143283947456/143283947081, 4 shards Chromium 143283948257/143283948019/143283947811/143283948163 ; gate B7 143283947427 rouge par conséquence (3 workflows rouges à ce moment). Les recettes métier de ces jobs n'ont pas été exécutées ; l'absence d'artefacts est secondaire. N0, N2, N3, N5, N6 et smoke hébergé verts sur première révision lors du contrôle. Cause commune : install-web-ci.sh installe sans lock et résout dynamiquement les versions transitives. Correction 2a32a76385cc17065ac2ced4bbd72c774ddb218e : épinglage electron-to-chromium 1.5.496 dans overrides de l'installateur LOYABLE uniquement (version publiée recensée par npm ; disponibilité effective à prouver en CI), préservation des autres pins. Pas de modification métier, assertion, schéma ni secret. Le script est aussi utilisé pour les builds Cloudflare LOYABLE ; aucun redéploiement manuel effectué. Nouveau replay intégral 18/18 workflows enregistrés sur SHA commun, sans réutiliser les verts anciens comme preuves nouvelles. Aucun annulateur de run disponible via connecteur ; les anciens jobs peuvent finir, mais leurs verdicts restent historiques. Relevé nouveau SHA : 0 verts, 0 non verts terminés, 3 en cours, 15 en attente, 18 observés. Le correctif de dépendance reste à qualifier.
| Workflow | Run | État |
|---|---|---|
| loyable-app-interconnections-ar.yml | [46830251514](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251514) | queued |
| loyable-b5-b6-technical.yml | [46830251327](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251327) | in_progress |
| loyable-b7.yml | [46830251214](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251214) | queued |
| loyable-firebase.yml | [46830251252](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251252) | pending |
| loyable-hosted-backend.yml | [46830251207](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251207) | queued |
| loyable-interaction-matrix.yml | [46830251411](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251411) | queued |
| loyable-n0-qualification.yml | [46830251378](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251378) | queued |
| loyable-n1-auth.yml | [46830251556](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251556) | queued |
| loyable-n1-device.yml | [46830251140](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251140) | queued |
| loyable-n1-native-journeys.yml | [46830251526](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251526) | in_progress |
| loyable-n1.yml | [46830251458](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251458) | queued |
| loyable-n2.yml | [46830251500](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251500) | queued |
| loyable-n3.yml | [46830251363](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251363) | in_progress |
| loyable-n4.yml | [46830251288](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251288) | queued |
| loyable-n5.yml | [46830251308](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251308) | queued |
| loyable-n6-notifications.yml | [46830251326](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251326) | queued |
| loyable-services-bridge.yml | [46830251280](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251280) | queued |
| loyable-sticker.yml | [46830251476](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46830251476) | queued |


## 02/12/2026 — qualification globale : contrôle de la correction QR Android / bridge
Mandat propriétaire de correction des rouges de 2a32a763 (15/18). Audit du dernier HEAD : correctif déjà intégré sur 69c1aef93bb83a442c17ab3a9f2902ec609b9448, contrôlé par diff ; aucune réapplication ni écrasement. Bridge Web : npm pkg set overrides.electron-to-chromium=1.5.496 uniquement dans checkout jetable du donneur épinglé, assertion de version et build réels conservés. Android ReceiptArchive.kt : sélection du masque QR automatique puis 0–7 jusqu'au décodage exact par ZXing standard, échec explicite si aucun masque valide ; URL archivage, taille 255, marge 4 et niveau M inchangés. Recette native existante renforcée : décodage du PNG exporté et 8 identifiants déterministes en plus des archives réelles ; pas de suppression d'assertion. Les causes du défaut QR antérieur sont compatibles avec la sensibilité du détecteur au masque, mais l'origine exacte du NotFoundException ancien n'est pas localisée au-delà du parcours. Campagne commune 18 workflows confirmée. Relevé : 16 verts, 0 non verts terminés, 2 non terminés. Bridge 46832231468 SUCCESS ; parcours natif 46832231408 et gate B7 46832231310 à vérifier selon leur état ci-dessous. Ne pas confondre qualification émulateur et scan physique ni déclarer couverture CAP01–40 exhaustive par le seul gate. Aucun changement supplémentaire de code, secret, schéma ou autre application dans cette intervention.
| Workflow | Run | État |
|---|---|---|
| loyable-app-interconnections-ar.yml | [46832231642](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231642) | success |
| loyable-b5-b6-technical.yml | [46832231529](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231529) | success |
| loyable-b7.yml | [46832231310](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231310) | in_progress |
| loyable-firebase.yml | [46832231344](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231344) | success |
| loyable-hosted-backend.yml | [46832231605](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231605) | success |
| loyable-interaction-matrix.yml | [46832231438](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231438) | success |
| loyable-n0-qualification.yml | [46832231555](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231555) | success |
| loyable-n1-auth.yml | [46832231427](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231427) | success |
| loyable-n1-device.yml | [46832231399](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231399) | success |
| loyable-n1-native-journeys.yml | [46832231408](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231408) | in_progress |
| loyable-n1.yml | [46832231644](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231644) | success |
| loyable-n2.yml | [46832232635](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832232635) | success |
| loyable-n3.yml | [46832231527](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231527) | success |
| loyable-n4.yml | [46832234013](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832234013) | success |
| loyable-n5.yml | [46832231456](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231456) | success |
| loyable-n6-notifications.yml | [46832231580](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231580) | success |
| loyable-services-bridge.yml | [46832231468](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231468) | success |
| loyable-sticker.yml | [46832231653](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231653) | success |


## 02/12/2026 — clôture de la campagne globale automatisée sur 69c1aef9
Révision commune 69c1aef93bb83a442c17ab3a9f2902ec609b9448 : 18/18 workflows SUCCESS et 55/55 jobs SUCCESS, aucun job non vert. Contrôle terminal de tous les runs listés au relevé précédent. Android parcours natifs 46832231408 / 143291900274 : 6/6 tests sur émulateur Android 15, 0 échec, 0 ignoré ; marqueur LOYABLE_NATIVE_REAL_JOURNEYS_PASS à 07:32:14 UTC. Le correctif de QR (génération, décodage et export PNG dans le parcours immobilier) est ainsi qualifié sur le banc existant. Bridge 46832231468 : 4/4 jobs verts. B7 46832231310 / 143291899624 : marqueur LOYABLE_B7_COMMON_SHA_REPLAY_PASS à 07:32:39 UTC, 16/16 workflows requis par gate ; 18/18 en comptant gate et smoke hébergé, ce dernier 2/2 jobs. Matrice Chromium 4/4 shards, B5-B6 14/14 jobs, N4 5/5, N5 8/8. Les deux causes primaires précédentes et leur conséquence B7 sont closes sur preuve CI. Aucun nouveau code, déploiement ou modification de secret lors de ce contrôle. Statut VERT intégral de la campagne automatisée disponible ; ne pas l'assimiler au vert exhaustif du cahier CAP01–40 ni à la mise en production définitive. Réserves distinctes : traçabilité exhaustive des combinaisons non couvertes, CAP35 Drive réel/restauration complète, CAP36 autres champs et langues, preuves physiques et externes, signature permanente et distribution B8 séparées selon arbitrage du propriétaire. Les validations hébergées sont des smokes en lecture seule, les parcours natifs CI sont sur émulateur.


## 02/12/2026 — B8 : audit et première exécution de finalisation
Base B7 69c1aef9 : 18/18 workflows et 55/55 jobs verts. Préflight hébergé existant exécuté en lecture seule : 137 tables, 115 fonctions, 44 triggers, 0 RLS manquante, 0 table/RPC directement exposée, 2 buckets privés et 2 guards, baseline_pass=true ; 0 comptes, 0 opérateur actif, 0/8 documents légaux approuvés, initialization_ready=false. Edge loyable-auth v11 ACTIVE, 11/11 fichiers strictement identiques au dépôt. HTTP 117 Marketplace pages.dev 200 ; 118 domaine canonique loyable.naxa.cm connexion impossible ; 119 assetlinks hostname non résolu. Domaine et liens QR / Android non qualifiés. Aucun changement Supabase ni DNS.
B8 : assetlinks.json préparé dans public/.well-known avec package et empreinte SHA-256 permanente déjà confirmée par propriétaire, sans clé privée. Workflow manuel signed-apk renforcé : injection Firebase précédemment qualifiée, garde de configuration, SDK explicite, contrôle des deux empreintes permanentes, identité package, ressources Firebase ; dépôt public, seul artefact de preuve de certificat/intégrité autorisé, aucun APK distribué. Workflow absent de main (404 vérifié), connecteur sans dispatch ni gestion d'environnement/secrets, donc aucune signature réelle lancée ; build local avec clé existante ou intégration explicite du workflow à la branche par défaut nécessaires. Le correctif de préparation ne constitue pas preuve d'APK signé. Domaine : ajouter loyable.naxa.cm comme custom domain de Pages loyable via console propriétaire, DNS géré par Cloudflare puis vérifier HTTP et assetlinks. Ne pas rendre d'autres sites publics, pas de publication store.
Blocages d'initialisation : préparer/faire approuver textes CGU et confidentialité FR/EN/FF/AR (8 documents) et identité de l'opérateur désigné ; bootstrap prévu seulement après approbation explicite, changement mdp et MFA réels. Aucun consentement fictif ni compte tiers. Drive réel, FCM physique, SMS réel, mail PDF, RTC/vidéo/matériel, impression/partage et réconciliation restauration complète : preuves externes non acquises. CAP36 Marketplace preuve ciblée acquise, autres champs/langues et parcours propriétaire distincts. Pas de nouvelles fonctions métier. B8 OUVERT ; aucun verdict global de livraison.


## 02/12/2026 — B8 domaine personnalisé : confirmation propriétaire et contrôle de raccordement
Le propriétaire confirme avoir ajouté loyable.naxa.cm dans Cloudflare Pages. Contrôles hébergés pg_net 120–123 : Pages /.well-known/assetlinks.json (122) HTTP 200 application/json, package cm.naxa.loyable et empreinte SHA-256 permanente concordants. Domaine canonique / et /.well-known/assetlinks.json (120–121) erreur de connexion, /marketplace (123) résolution hostname impossible au contrôle. Activation DNS/SSL non démontrée ; cause exacte non établie. B8 domaine en attente de confirmation d'état Active Cloudflare et de vérification HTTPS ; fichier statique d'association sur Pages qualifié, association canonique et vérification Android physique restent ouvertes. Aucune modification DNS, secret, code ou autre application. Ne pas changer les URL ni réinitialiser le domaine à l'aveugle.


## 02/12/2026 — B8 : domaine canonique HTTPS qualifié
Le propriétaire confirme : CNAME loyable.naxa.cm vers loyable-r0g.pages.dev, aucun CAA, Universal SSL actif, site vitrine seul désactivé. Passage du CNAME LOYABLE uniquement de Proxied à DNS only confirmé. Contrôles réels pg_net 124–126 : racine HTTP 200 HTML marqueur LOYABLE, /.well-known/assetlinks.json HTTP 200 application/json avec package cm.naxa.loyable et empreinte permanente SHA-256 attendue, /marketplace HTTP 200 HTML marqueur LOYABLE ; zéro erreur et zéro timeout. B8.04 domaine HTTPS VERT sur ces contrôles ; association statique B8.05 VERT côté serveur, vérification sur appareil signé encore requise. Corrélation avec le passage DNS only, cause interne Cloudflare non formellement démontrée. Ne pas réactiver le proxy sans contrôle des règles HTTP puis nouveau test ; ne pas modifier apex/www ni protection du site vitrine. Aucun frais supplémentaire ni changement d'autre application. Prochaine porte B8 : signature permanente, initialisation opérateur et approbation des 8 textes légaux ; preuves externes toujours distinctes.


## 02/12/2026 — B8 : préparation autonome de signature locale et non-régression
Les trois workflows de fd8e15ee sont SUCCESS : fondation 46835987272, matrice Chromium 46835987276, Auth 46835987481. Domaine canonique HTTPS déjà qualifié. Ajout du script Windows de signature locale, sans nouvelle recette ni workflow, pour lever la dépendance au dispatch absent de main et éviter l'envoi de la clé permanente au dépôt public. Réutilise le PKCS12 existant et la configuration Firebase déjà qualifiée, vérifie SHA1/SHA256, package et ressources, produit APK privé et rapport d'intégrité. Script non exécuté sur poste Windows ni avec certificat réel ; garde B8 signature ouverte. Pré-requis propriétaire : JDK17, Gradle8.7, SDK35, google-services.json, clé anon legacy et mot de passe existant. Pour le domaine canonique ajouter aussi loyable.naxa.cm au widget Turnstile existant sans retirer pages.dev, puis vérifier les origines OAuth Web Google si utilisées sur ce domaine. Aucun changement Cloudflare, Supabase, secrets, compte réel ni texte légal approuvé. Ne pas publier, ne pas régénérer la clé. Les autres preuves externes et l'initialisation restent ouvertes.


## 02/12/2026 — B8 : traitement simultané des sept réserves de livraison
Mandat de traiter les jaunes sans étendre les fonctions métier. Audit des preuves existantes et de l'infrastructure, sans simulation présentée comme réelle. Domaine canonique : pg_net 127–130 (Marketplace public 200 ok=true, privé anonyme 401, origine étrangère 403, entrée invalide 400), cf-relay-v4/no-store sur les quatre réponses, aucun timeout. Socle Web hébergé confirmé. Turnstile : ajouter exclusivement loyable.naxa.cm au widget existant, conserver loyable-r0g.pages.dev et les clés. Lien officiel https://dash.cloudflare.com/?to=%2F%3Aaccount%2Fturnstile ; aucune modification de console ni contournement du challenge.
| Réserve B8 | Preuve vérifiée | Condition de clôture réelle |
|---|---|---|
| Signature APK | Script local Windows sign-local.ps1 préparé à fde5cc28 ; APK de test Firebase 46832231344 / 143291900286, identité packagée validée | Exécuter sur poste propriétaire avec PKCS12 permanent existant, JDK17/Gradle8.7/SDK35, google-services.json privé et anon legacy ; rapport SHA1/SHA256/package/empreinte APK ; pas de clé régénérée ni transmise |
| Drive | 46832231399 / 143291900688 : 8 transport + 7 UI sans skip ; 46832231529 / 143292128386 : 40 tests owner-tools réussis (pas 40 tests Drive) | Compte bailleur habilité, origine OAuth Web canonique autorisée et consentement réel ; APK signé pour Google Android ; archive chiffrée synthétique, liste, téléchargement, aperçu, restauration explicite non destructive et révocation ; preuve de restauration complète et planification durable restent distinctes |
| FCM | 143292123136 : 2 tests transport (payload générique, invalidation/révocation) ; build Firebase ci-dessus | Appareil réel enrôlé, fournisseur de jeton serveur autorisé, notification de test, preuve de réception ; aucun token exposé |
| SMS | Contrat N2 : parseSubscriptionCredit et RPC ly_bill_ingest_credit, route Edge billing_capture_credit avec support, session/appareil bénéficiaire enrôlé, origine déclarée et contrôles de fraîcheur ; AndroidManifest LOYABLE sans READ_SMS/RECEIVE_SMS | Identifier et qualifier le collecteur indépendant réel autorisé selon architecture NAXA ; pas de saisie client assimilée à preuve de crédit, pas de permission SMS globale ajoutée sans audit. Récepteur actif 0, crédit 0, déclaration 0 |
| Email/PDF | 46832234013 / 143291910836 : 10 tests transport/contrat ; 143291914928 : LOYABLE_N4_REAL_SERVER_PDF_PASS | Rendu réel déjà acquis sur banc ; fournisseur OAuth serveur autorisé pour contact@naxa.cm (transport actuel Gmail API ; boîte Zoho seule non suffisante), destinataire de test autorisé, accusé d'acceptation et réception réelle ; pas d'envoi ni de nouveau fournisseur choisi |
| Interconnexions | 46832231468 : 4/4 jobs, 143292123180 : 2 tests bridge, 143292123232 : 3 tests worker | Endpoints HMAC dédiés et workers effectivement exploités, mission/callback de test autorisés ; ne pas toucher aux autres apps |
| Qualification physique | 46832231408 / 143291900274 : 6 parcours natifs sur émulateur sans skip | APK permanent installé, App Links vérifiés sur téléphone, essais QR/offline/notifications/Drive sur compte habilité |
Contrôle SQL distant agrégé : 0 comptes LOYABLE, 0 opérateur actif, 0 texte légal approuvé ; 0 appareils push, 0 travaux mail, 0 mail envoyé, 0 lignes outbox externe, 0 lignes outbox mission, 0 manifestes backup métier/média ; 0 récepteur SMS actif, 0 crédit et 0 déclaration. Blocages communs : initialisation métier approuvée et identité de livraison Android, puis fournisseurs réels dédiés. Ne pas créer de faux consentement, de compte ou de transfert financier de production. Ne pas ajouter de recette, modifier un autre produit, engager de frais ou réexécuter des campagnes vertes sans cause. Les sept réserves restent jaunes pour la livraison ; aucune clôture externe artificielle. Audit et mise à jour documentaire uniquement, pas de modification du code métier ni d'envoi externe. Prochaines actions indépendantes : hostname Turnstile, signature locale avec rapport non secret, approbation documents/initialisation opérateur, vérification OAuth et configuration transports autorisés.


## 02/12/2026 — B8 : dossier juridique LOYABLE by NAXA
Mandat autonome juridique du porteur : NAXA éditeur et intermédiaire technique ; bail, loyer, caution, bien, travaux et relation locative sous responsabilité des parties, sauf faute propre/engagement de NAXA et droit impératif. Huit projets rédigés et intégrés au dépôt dans docs/loyable/legal/2026-11-v1/ : CGU et confidentialité FR/EN/AR/FF-CM. Version technique compatible N1, date réelle de rédaction 02/12/2026 ; pas d'effet rétroactif. FR référence, EN/AR à relire, FF-CM traduction de travail non certifiée à valider par locuteur compétent. Notice interne de conditions de publication et import SQL préparé en approved=false, anti-écrasement, exactement huit lignes. Aucun SQL exécuté, aucune approbation enregistrée et aucun consentement simulé. Vérification juridique : loi 2024/017, notamment formalités préalables et transferts étrangers, information/droits, analyse d'impact, délai 18 mois ; lois commerce électronique 2010/021, consommation 2011/012, cybersécurité 2010/012. Identité exploitant/RCCM et siège à confirmer, coordonnées opérationnelles, modalités d'abonnement réelles, inventaire des traitements/transferts, autorisations applicables, politique de conservation et procédures des droits, notice précollecte Marketplace et préconnexion, accords de sous-traitance, relecture juridique et linguistique, validation formelle. Durées proposées non garanties par code. B8 textes : rédaction candidate verte, approbation/publication rouge ; bootstrap reste bloqué par garde existante des 8 textes approuvés. Aucune modification de code métier, d'autre application, ni de configuration hébergée.


## 02/12/2026 — B8 : reprise CTO et correction cohérence du domaine de livraison
Contrôle indépendant GitHub : campagne 69c1aef9, 18/18 workflows SUCCESS ; fd8e15ee, 3/3 SUCCESS (46835987272, 46835987276, 46835987481). HEAD de reprise 96b37dec : huit projets juridiques non approuvés, import non exécuté. Audit croisé Gradle / script de signature Windows / workflow de signature / MarketOwnerPanel.kt : l'ancien URL racine Pages imposé au build était incompatible avec marketCanonicalLink(), qui exige le chemin /marketplace. Correction simultanée des trois points de configuration : domaine canonique https://loyable.naxa.cm/marketplace pour tout APK signé permanent, preview Pages avec chemin /marketplace seulement pour build hébergé non signé permanent ; aucun élargissement à des domaines tiers. Les deux modes de signature consignent désormais l'URL dans le rapport de preuve. Réutilisation des recettes existantes, aucun nouveau workflow. Candidat à qualifier ; signature physique non effectuée, aucune modification DNS, de secret, de fournisseur ou d'autre application. Vérificateur Turnstile contrôlé statiquement : hostname exact, action, fraîcheur et succès obligatoires ; ajout réel du hostname et challenge réel restent à prouver. Les huit projets juridiques et le bootstrap conservent leur garde ; aucun consentement ni approbation fictive. Priorités B8 : approbations réelles et opérateur, APK permanent, Turnstile, puis preuves réelles Drive/FCM/SMS/email/bridge et appareil. B8 reste ouvert.


## 02/12/2026 — B8 : mise au vert documentaire, rapprochement des preuves et portes de clôture
Périmètre strict LOYABLE ; source auditée c04650098c1cca7c7f192f054f81a9e32b2d1a7e. Aucun ajout de recette, aucune modification métier, aucun changement externe. La qualification technique et documentaire ne vaut ni autorisation juridique ni validation réelle de livraison.

### Contrôle documentaire consolidé
| Contrôle | État documentaire | Preuve / réserve |
|---|---|---|
| Référence de qualification B7 | VERT historique | 69c1aef9 : 18/18 workflows et 55/55 jobs consignés précédemment ; gate [46832231310](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231310), job same-revision 143291899624 SUCCESS revérifié. Ne pas reporter automatiquement sur c0465009. |
| Non-régression fd8e15ee | VERT historique | [fondation](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46835987272) 2/2, [Chromium](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46835987276) 4/4, [Auth](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46835987481) 2/2 : huit jobs revérifiés SUCCESS. |
| Cohérence URL de livraison | VERT statique | build.gradle.kts, sign-local.ps1 et loyable-signed-apk.yml convergent sur https://loyable.naxa.cm/marketplace pour signature permanente ; preview Pages réservée au build non signé permanent. Rapport d'intégrité consigne URL. CI de c0465009 non établie par le connecteur (liste filtrée PR vide et aucun statut combiné retourné) ; garder JAUNE la qualification du correctif. |
| Inventaire juridique | VERT documentaire | 8/8 fichiers présents à la révision auditée : terms et privacy, fr/en/ar/ff-CM ; 8 paires kind/locale uniques dans import-drafts.sql, contenu des 8 corps identique aux sources après trim (pas d'identité octet pour octet). Version 2026-11-v1 et approved=false pour toutes ; garde anti-collision et contrôle 8 lignes non approuvées. Import non exécuté. |
| Approbation juridique / publication | BLOQUÉ | 0/8 approbations au dernier relevé hébergé documenté ; validation linguistique et juridique, identité exploitant, conditions et formalités réelles, durées et droits à établir. Aucun changement d'état ou consentement fictif. |
| Traçabilité des réserves B8 | VERT documentaire | Tableau ci-dessous : preuves historiques séparées des portes physiques/externes. Ne pas compter le vert documentaire comme preuve fonctionnelle. |

### Manifeste des sources juridiques (blobs Git de c0465009)
| Source | Blob SHA |
|---|---|
| terms.fr.txt | f9733c0b43ecd67bf99b8f1a79417f06c61a446c |
| terms.en.txt | 8be32ca32fc04396734870d81af0bcd85ce29ff1 |
| terms.ar.txt | 790db8d8d4052a87da6ad7a661ebadb6979e3e4a |
| terms.ff-CM.txt | 46cb0acedc51a433aa573ccff431e88cc85386d3 |
| privacy.fr.txt | 38193591cd3a8832978b943e747e54fd017367ad |
| privacy.en.txt | a1afa2ae22e5006232ca7f75b3f81bc4538c515d |
| privacy.ar.txt | 0a40ebd5b9d5bde84a8fae5f18dbf56f52e79a6c |
| privacy.ff-CM.txt | 46fce934ccf0dfdfa35816046842df612f0eb227 |
| import-drafts.sql | 9ead2bc629b87ee027a4dbe7c2190bb95a76bb7b |
Ce manifeste identifie les projets audités, pas des textes approuvés. Pour le lot final : validation de parité article par article (FR référence, EN/AR/FF-CM), validation de l'identité/mentions et formalités, vérification du contenu final rendu accessible avant collecte, rapport d'approbation explicite (identité habilitée, date réelle, version et empreintes exactes des corps publiés), puis seulement import/approbation via changement autorisé. Pas d'écrasement de documents ni de rétroactivité.

### Portes B8 restantes — registre de reprise opérationnel
| Porte | État livraison | Preuve de sortie attendue |
|---|---|---|
| HTTPS et association statique | VERT historique serveur | Contrôles pg_net 124–130 consignés ; ne pas confondre avec App Links appareil. |
| Approbations / premier opérateur | BLOQUÉ | 8 textes finals approuvés et accessibles avant collecte, opérateur réellement désigné, bootstrap autorisé et MFA/changement de mot de passe vérifiés. |
| Signature permanente | JAUNE | Rapport sign-local.ps1 ou workflow existant avec certificat attendu, package, Firebase, hash APK, URL canonique ; APK privé, aucune clé transmise. |
| Turnstile | JAUNE | Hostname canonique ajouté au widget existant, challenge valide et refus d'origine étrangère ; conserver Pages et clés. |
| Drive CAP35 | JAUNE | Consentement OAuth réel, archive synthétique chiffrée, liste/téléchargement/aperçu/restauration/révocation, puis preuve distincte de restauration complète et planification durable. |
| FCM, SMS, email/PDF | JAUNE | Preuves réelles séparées de réception push, collecteur SMS indépendant autorisé et rapprochement, acceptation fournisseur et réception email/PDF. Aucun fonds réel, aucun PIN/OTP, aucun token publié. |
| Bridge | JAUNE | 4/4 jobs historiques revérifiés [46832231468](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231468) ; callback et mission réelle de test autorisée, sans écrire dans une autre application. |
| Appareil physique / CAP36 | JAUNE | [parcours natif](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231408) 1/1 job SUCCESS revérifié, 6 parcours émulateur historiques ; preuve App Links, QR, offline, notifications et Drive sur téléphone signé, CAP36 champs/langues/parcours propriétaires selon critères existants. |
| Couverture exhaustive CAP01–40 | JAUNE | Rapprochement assertions / critères et limites par surface, rôle et langue ; aucune extrapolation du gate B7. |
Le smoke hébergé historique [46832231605](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46832231605) 2/2 jobs SUCCESS a été revérifié ; aucun nouveau contrôle distant lancé. Ordre de reprise : traiter en parallèle les travaux documentaires autonomes et les prérequis indépendants (signature, hostname), maintenir la garde juridique avant bootstrap, puis preuves externes sur compte/appareil autorisés. B8 demeure OUVERT. Ne pas créer de nouvelle branche, PR, merge, activation externe, migration de production ni nouvelle recette pour cette passe.
