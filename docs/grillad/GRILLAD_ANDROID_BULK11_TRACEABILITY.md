# GrillaD — BULK 11 : rapprochement exhaustivité et contrat de réception
15/12/2026. Base documentaire : GRILLAD_V1_5.md §§0–21 (V1.5 prévaut sur le cahier historique), GRILLAD_ANDROID_ATOMIC_REGISTRY.md, GRILLAD_ANDROID_IMMERSIVE_REGISTRY.md, référentiel V01–V05 et V06 Flutter Billing documenté dans la continuité. Android natif exclusivement. Aucun élargissement de périmètre métier. Les 227 lignes candidates historiques (172 G, 55 A) sont toutes ouvertes pour réception individuelle. Les 32 maquettes candidates ne sont pas assimilées à des preuves.

## Matrice des 39 recettes métier
Rapprochement documentaire vers les intentions existantes : la présence d'un ID n'est pas un PASS ni une preuve de couverture de tous ses états. Toutes les recettes restent à relier aux preuves exactes. Les identifiants abrégés renvoient au registre atomique.

| REC | Intentions | Contrôle à matérialiser |
|---|---|---|
| REC-01 | G03.06–09 | Cinq familles, format/unité, création |
| REC-02 | G03.06 | Refus sixième famille |
| REC-03 | G04.01–05, G02.04–07 | Préparé/vendu/restant exact |
| REC-04 | G02.04–07 | Dépassement bloqué ; dérogation seulement si contractuelle |
| REC-05 | G03.09 | Historique du prix et date d'effet |
| REC-06 | G02.10, A13.03 | Refus sans droit et aucun effet |
| REC-07 | G02.10 | Annulation motivée et effets audités |
| REC-08 | G05.01–10 | Ouverture, comptage, clôture et écart |
| REC-09 | G06.02–05 | Dépense unique et statut contractuel |
| REC-10 | G03.08, G08.04 | Qualité du coût et marge |
| REC-11 | G22.05, A09.03 | Sites indépendants |
| REC-12 | G22.05, G08.03/06 | Consolidation ventilée |
| REC-13 | G11.02, A09.03 | Affectation exclusive |
| REC-14 | G02.07, A11.04/06 | Idempotence |
| REC-15 | A11.01–07 | Hors ligne contractuel |
| REC-16 | G02.07, G05.06, A13.04 | Conflit stock/caisse |
| REC-17 | G08.03, A09.03 | Refus consolidation locale |
| REC-18 | G09.07–08, A13.03 | IA assistive, refus mutation |
| REC-19 | G20.03–07 | Filleul unique et conversion prouvée |
| REC-20 | G02.09, G08.03, A09.03 | RLS site et organisation |
| REC-21 | A11.04–07 | Rejeu sans doublon |
| REC-22 | G08.01–09, G10.03 | Fraîcheur et données partielles |
| REC-23 | G11.01–03, G22.02 | Trois vendeurs distincts et attribution |
| REC-24 | G11.02, G22.01–05 | Multisite et affectation exacte |
| REC-25 | A09.03 | Refus site non affecté |
| REC-26 | G02.04–07, A13.03 | Concurrence ventes |
| REC-27 | G08.03/06, G22.05 | Rapports selon périmètre |
| REC-28 | G15.01–03 | Tarifs et périodicités exactes |
| REC-29 | G11.04–05/07–11 | Arrivée/départ, GPS, photo, durée |
| REC-30 | G11.06/12–15 | Anomalies, minuit et correction |
| REC-31 | G14.02–08 | QR partenaire actif et commande distincte |
| REC-32 | G14.01/09–11, A13.03 | Refus, révocation, replay et caisses séparées |
| REC-33 | G02.01–11, G04.01–06 | Cinq familles sans complexité ERP |
| REC-34 | G13.01–09 | Flux temporaire, révocation et refus |
| REC-35 | G08.01–09 | Périodes, concordance et non-double comptage |
| REC-36 | G12.01–08 | Notifications réelles, cloisonnées et dédupliquées |
| REC-37 | G09.01–08 | Historique suffisant/insuffisant et rupture |
| REC-38 | G01.03, G08.02/06, G09.01–08 | Réalisé/objectif/prévision |
| REC-39 | G10.01–05, G23.01–04 | Minuit, version et déduplication |

## 40 compléments de granularité à intégrer dans la matrice de conception
Ces lignes sont des compléments de traçabilité, certains recouvrent une intention existante ; ne pas les additionner aux 227 comme s'il s'agissait de 40 écrans distincts. Statut de chaque ligne : OUVERT. Les exigences conditionnelles sont bloquées pour activation commerciale jusqu'à autorisation/contrat effectif. Ne jamais inventer un parcours, un droit, une preuve ou un matériel.

| ID | Groupe | Source | Intention / état de réception |
|---|---|---|---|
| B11-01 | G03 | §4.1/REC-01/02 | Formats, unités et refus d'une sixième famille |
| B11-02 | G03 | REC-05 | Historique prix ancien/nouveau, date et auteur |
| B11-03 | G03/G08 | §6.3/REC-10 | Coût renseigné, estimé, incomplet et marge inconnue |
| B11-04 | G02 | §5.1/REC-03/04 | Dépassement stock, sous-totaux et total exact |
| B11-05 | G02 | REC-06/07 | Annulation refusée/autorisée, motif et effet |
| B11-06 | G02/A13 | REC-14/16/26 | Ventes concurrentes, conflit et événement incertain |
| B11-07 | G05 | §5.3/REC-08 | Historique de session, écart et justification |
| B11-08 | G06 | §5.4/REC-09 | Statuts et justification selon contrat effectif |
| B11-09 | G01/G08 | §6.4/6.6 | CA distinct encaissements, coûts, marge et résultat |
| B11-10 | G08 | REC-22/35 | Période, périmètre, fraîcheur, partiel et ventilation direct/Connect |
| B11-11 | G10 | REC-39 | Service traversant minuit, version corrigée, notification unique |
| B11-12 | G11 | §21 | Matrice ACCÈS trois types/PREMIUM six types ; aucun droit déduit |
| B11-13 | G11 | §21 | Sous-compte délégué : demande, émission autorisée, refus, révocation |
| B11-14 | A06 | §21 | Alias, code temporaire, personnalisation et erreur/expiration |
| B11-15 | G11/G22 | §3.6/21 | Affectation datée, retrait, suspension, historique |
| B11-16 | G11 | REC-23/24/26 | Plusieurs vendeurs simultanés, attribution individuelle |
| B11-17 | A08/G22 | §3.2/21 | Solo, équipe, multisite ; transition et préférence serveur |
| B11-18 | G11 | REC-29/30 | Durée service, passage minuit, doublon et preuve privée refusée |
| B11-19 | G14 | REC-31 | QR partenaire actif, deux espaces distincts |
| B11-20 | G14 | REC-32 | Révocation partenaire, historique, refus inter-site et replay |
| B11-21 | G15 | §8/20/21 | Comparaison mensuel/annuel, essai central 72h et échéance |
| B11-22 | G15 | §21/P1 | USSD si compatible et destination validée, absence de destination |
| B11-23 | G15 | §21/P1 | Preuves débit/crédit indépendantes, refus et attente |
| B11-24 | G17 | §18 extension | Audio : permission, attente, accepté, refus, arrêt, indisponible |
| B11-25 | G17 | §18 extension | Partage écran : consentement, révocation, interruption et fin |
| B11-26 | G17 | §18 extension | Livechat : message en attente, reçu, erreur, reprise et historique |
| B11-27 | G18 | §18 extension | FR/EN/ff-CM, persistance, grands textes, revue linguistique |
| B11-28 | G09 | §10/18 extension | IA : source, qualité, périmètre, indisponibilité et refus mutation |
| B11-29 | G19 | §19 | OAuth Drive : consentement, refus, révocation, résultat transfert |
| B11-30 | G19 | §19 | Programmation quotidienne/hebdo/mensuelle Douala, historique |
| B11-31 | G19 | §19 | Intégrité, périmètre et restauration isolée ; pas de restauration automatique |
| B11-32 | G20 | §18 extension | Conversion serveur, filleul unique, anti-fraude, récompense non arbitrée |
| B11-33 | G13 | REC-34 | Révocation, hors ligne et refus croisé du flux |
| B11-34 | G12 | REC-36 | Notification privée, déduplication et refus permission |
| B11-35 | A11 | REC-15/16/21 | Conflit, fraîcheur, interruption et reprise sans doublon |
| B11-36 | A02/A06 | §20 | Aucune inscription publique, compte non provisionné refusé |
| B11-37 | G02 | V06 Flutter Billing / §5 | Enchaînement sélection, panier, confirmation et reçu existant ; scanner/impression physique uniquement si contrat autorisé |
| B11-38 | G01/G03/G04 | Prompt maître / V02/V05 | Photos fidèles des cinq familles, sources et états sans média |
| B11-39 | A15/G08 | §19 | Rapport PDF et export : succès, échec, partage et données partielles |
| B11-40 | G11/G15/G17 | §18/20/21 | Supervision centrale : état vu côté Android et refus de droits implicites ; pas de nouvelle console Android |

## Dimensions de la matrice de réception (applicabilité explicite)
- Familles : Porc, Poulet, Poisson, Brochettes, Omelettes. G02–G04 et filtres/rapports/prévisions concernés. Aucune sixième famille ; photographies commerciales fidèles et origine vérifiable ; sans photo, état honnête.
- Plan et rôle : ACCÈS Promoteur/Gestionnaire/Vendeur ; PREMIUM Promoteur/Manager réseau/Responsable point/Vendeur/Caissier/Préparateur. Croiser l'autorisation réelle, le refus et le cumul explicite ; ne pas assimiler les rôles fins à O/M/V. Accès 2000/24000 FCFA ; Premium 6000/60000 FCFA ; pas de nouveau tarif.
- Organisation : Solo/Équipe/Multisite, indépendant/centralisé selon contrat ; multi-vendeurs, site actif, site non autorisé ; aucune élévation par préférence UI.
- États applicables : initial, chargement, vide, données présentes, partiel/obsolète, erreur, refus, hors ligne, conflit, confirmation, annulation, reprise. Ne pas créer un produit cartésien artificiel : chaque non-applicabilité requiert motif.
- Variantes : portrait compact, paysage, grande police 150 %, clair/sombre/système, FR/EN/ff-CM, mouvement normal/réduit, TalkBack et gestes système ; appareils et commit exacts.

## Porte de conception avant transposition (BULK 12)
Pour chaque intention et variante applicable : objectif et contexte, données sources/rôle, première information/action, hiérarchie unique, structure de navigation/retour, maquette HD identifiée, état vide/erreur/attente/refus, photo/licence ou justification sans photo, tokens et contrastes, référence V01–V06 applicable et storyboard motion (déclencheur, transition, durée cible, interruption et mode réduit), validation ergonomique contradictoire. Statuts distincts conception, implémentation, recette métier, capture Android, vidéo, performance, accessibilité et audit indépendant. Un identifiant de maquette, commit ou capture seul ne suffit pas. Pas de modification de backend, prix, permissions, Web/PWA ni déploiement. Pour B11, rapprochement des 39 recettes effectué ; exhaustivité définitive des parcours, contrats réels, états et maquettes toujours ouverte.
