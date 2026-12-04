# Cahier des charges — Centre de maintenance LOYABLE et interconnexion NAXA SERVICES

> Version 1.2 — consolidation des arbitrages du 21 novembre 2026  
> Statut : référentiel fonctionnel et technique de conception, non preuve d'implémentation.

## 0. Convention de lecture

| Marqueur | Signification |
|---|---|
| [V] | Décision utilisateur confirmée ou décision produit antérieure retenue |
| [C] | Constat documentaire ou technique vérifié |
| [P] | Proposition de conception à implémenter après validation des règles détaillées |
| [O] | Arbitrage restant ouvert |
| [X] | Exclu du périmètre de cette version |

Une exigence écrite dans ce document n'est pas réputée développée, testée ou déployée. Les statuts « local », « contrat API », « serveur intégré », « testé », « déployé » et « production » doivent rester distincts.

### 0.1 Décision complémentaire du 21 novembre 2026

[V] Pour l'interconnexion du Centre de maintenance LOYABLE, seules deux activités du catalogue NAXA SERVICES sont retenues comme catégories de prestataires compatibles :

1. **Réparation** ;
2. **Menuiserie**.

Le catalogue complet de NAXA SERVICES n'est pas supprimé ni réduit. Les autres activités continuent d'exister dans NAXA SERVICES, mais elles ne sont pas proposées comme catégories de prestataires intégrés au Centre de maintenance LOYABLE dans cette version.

[P] Les spécialités détaillées, prestations, zones, horaires, disponibilités, capacités et collaborateurs habilités complètent ces deux catégories. Ils ne créent pas de nouvelles catégories métier LOYABLE.

[X] Pressing, Coiffure, Couture, Beauté, Parfumerie, Garage, Nettoyage, Domicile, Imprimerie, Photographie et Autre ne sont pas des catégories de prestataires intégrés LOYABLE V1. Plomberie, électricité, climatisation, serrurerie et maçonnerie ne sont pas ajoutées implicitement à cette intégration. Elles nécessiteraient un arbitrage distinct et une preuve de capacité du réseau.

## 1. Objet, vision et périmètre

Le Centre de maintenance permet au locataire de signaler un problème dans son logement, au bailleur de qualifier et piloter la demande, puis d'affecter le travail à son concierge ou à un professionnel compatible du réseau NAXA SERVICES.

La chaîne cible est :

**Locataire → LOYABLE → qualification bailleur/concierge → sélection d'un intervenant → ordre de travail → NAXA SERVICES si prestataire intégré → devis et exécution → justificatifs → contrôle du bailleur → clôture LOYABLE → compte rendu locataire.**

LOYABLE reste le système de référence du dossier immobilier : demande initiale, logement, bailleur, locataire, autorisations financières, coûts imputés au bien, contrôle et clôture. NAXA SERVICES reste le système métier du prestataire : organisation, collaborateurs, agenda, prestations, ordre reçu, devis, exécution et pièces à remettre.

Le raccordement est une intégration entre deux applications autonomes, pas une fusion de produits ni une création de comptes communs.

### 1.1 Objectifs métier

- Donner au locataire un moyen simple de signaler et suivre une panne.
- Donner au bailleur une vision des demandes, affectations, délais, devis, dépenses et résultats.
- Réutiliser le réseau NAXA SERVICES sans constituer un deuxième annuaire indépendant.
- Afficher les compétences et disponibilités réellement déclarées ou vérifiées.
- Conserver l'historique des interventions par bien et l'historique privé de fiabilité du prestataire.
- Alimenter les charges et indicateurs de rentabilité LOYABLE avec des dépenses approuvées et justifiées.
- Limiter les données locataire et immobilier transmises au professionnel au strict nécessaire.

### 1.2 Hors périmètre

- Paiement de loyer collecté par LOYABLE : le parcours retenu reste une déclaration de paiement hors plateforme suivie d'une confirmation humaine du bailleur.
- États des lieux d'entrée/sortie : exclus du périmètre LOYABLE retenu, même s'ils figurent dans le cahier historique du 31 octobre 2026.
- Fourniture de matériel, caméras ou équipements par NAXA SERVICES.
- Télésurveillance ou surveillance humaine.
- Connexion automatique de NAXA SECURITY au Centre de maintenance.
- Nouvelle place de marché publique de prestataires indépendante de NAXA SERVICES.
- Réutilisation des comptes, contrats, données locatives ou historiques de paiement dans NAXA SERVICES.
- Paie ou commissions JOBLY pour les prestataires.
- Affectation irrévocable d'un prestataire par une IA.

## 2. Principes structurants

1. **LOYABLE est maître du dossier immobilier.** Tout ordre externe est rattaché à une demande et à un logement LOYABLE.
2. **NAXA SERVICES est maître du dossier professionnel.** L'organisation et ses collaborateurs travaillent dans leur environnement NAXA SERVICES.
3. **Pas de fusion des identités.** Un bailleur LOYABLE et un Promoteur NAXA SERVICES ne deviennent pas le même utilisateur par défaut. Pas de SSO implicite, de mot de passe partagé ou de fusion automatique de comptes.
4. **Le profil d'activité ne prouve pas une compétence.** L'activité principale classe l'organisation ; les spécialités et habilitations précisent les tâches réalisables.
5. **Deux catégories seulement dans le répertoire LOYABLE V1 : Réparation et Menuiserie.**
6. **L'humain garde les décisions sensibles.** Le bailleur qualifie, affecte, valide les devis et dépenses, demande une reprise et clôture.
7. **Pas de fuite immobilière.** Le prestataire n'accède ni au bail, ni aux loyers, ni aux retards, ni aux autres logements.
8. **Toute étape est traçable.** Auteur, horodatage serveur, origine, motif et référence de corrélation sont conservés.
9. **Pas de faux statut synchronisé.** Une opération n'est indiquée comme reçue par l'autre application qu'après accusé serveur valide.
10. **Pas d'activation par simple bouton.** Le contrat API, les droits, le stockage et les tests doivent être livrés avant l'activation.

## 3. Acteurs et responsabilités

### 3.1 Locataire

Peut créer un signalement pour son logement, décrire la panne, indiquer son urgence ressentie, fournir des pièces pertinentes, communiquer ses disponibilités, répondre à une demande de précision, suivre les états et consulter le compte rendu destiné au locataire.

Ne peut pas engager financièrement le bailleur, approuver un devis, choisir seul un prestataire, accéder à l'annuaire professionnel complet ou consulter les données d'autres locataires.

### 3.2 Bailleur / gestionnaire habilité

Peut consulter les demandes de son périmètre, qualifier, demander des précisions, prioriser, affecter, choisir un prestataire, examiner les disponibilités, approuver/refuser/réviser les devis, autoriser les dépenses additionnelles, demander une reprise, valider la fin et clôturer.

Un gestionnaire délégué n'agit que dans les biens, sites, rôles et plafonds qui lui sont attribués. Les seuils de délégation sont ouverts [O].

### 3.3 Concierge

Peut consulter les demandes des sites affectés, qualifier les informations pratiques, documenter une visite, prendre en charge une mission interne et suivre une mission externe si le bailleur l'y autorise.

Ne peut pas, par défaut, engager une dépense au-delà de son plafond, confirmer un paiement, modifier un bail ou clôturer définitivement un dossier réservé au bailleur.

### 3.4 Promoteur / responsable de l'organisation prestataire NAXA SERVICES

Gère le profil professionnel, les spécialités et prestations, les zones, horaires, capacités et collaborateurs habilités. Il reçoit les ordres transmis à son organisation, accepte/refuse, affecte un membre de l'équipe, transmet devis, calendrier, étapes, preuves et compte rendu.

### 3.5 Collaborateur / technicien NAXA SERVICES

Accède uniquement aux missions qui lui sont affectées et aux renseignements nécessaires à leur exécution. Il ne voit pas le portefeuille du bailleur, les autres locataires, les loyers ou les dossiers non affectés.

### 3.6 Personnel NAXA autorisé

Peut administrer le statut professionnel, traiter les erreurs d'intégration et assurer le support technique dans une portée autorisée. Le support ne dispose pas d'un accès général aux contrats locatifs ni aux preuves privées.

## 4. Catégories et profil des prestataires

### 4.1 Catégories autorisées [V]

| Catégorie | Référence métier actuelle | Sous-spécialités proposées à confirmer [P] |
|---|---|---|
| Réparation | Réparation de téléphones, électronique et électroménager dans le catalogue NAXA SERVICES | Diagnostic, électronique, petit électroménager, gros électroménager, remplacement de composants |
| Menuiserie | Menuiserie, portes, fenêtres, meubles et installations | Bois, ajustement de portes, mobilier, montage, pose et ajustement de fenêtres |

Les sous-spécialités sont une proposition de structuration, pas une affirmation que tous les prestataires actuels les maîtrisent. Elles doivent être confirmées par inventaire du réseau et vérification adaptée.

### 4.2 Profil professionnel enrichi [P]

Chaque organisation prestataire expose :
- identifiant immuable NAXA SERVICES ;
- activité principale sélectionnée par le Promoteur dans NAXA SERVICES ;
- catégorie LOYABLE compatible : Réparation ou Menuiserie ;
- sous-spécialités déclarées, sous-spécialités vérifiées et prestations réellement proposées ;
- description, conditions, prix indicatifs et durées usuelles si renseignés ;
- modes d'intervention acceptés : sur site immobilier et, si utile, atelier ;
- zones desservies : villes, quartiers ou périmètres paramétrés ;
- horaires, jours d'indisponibilité et créneaux ouverts ;
- capacité actuelle ou nombre de missions possibles par période ;
- délai indicatif de réponse ;
- contacts professionnels ;
- collaborateurs autorisés à recevoir/exécuter des missions ;
- documents ou qualifications éventuellement vérifiés ;
- statut actif, temporairement indisponible, suspendu ou à vérifier ;
- date de dernière mise à jour et origine de la vérification.

Une organisation n'est pas présentée comme candidate intégrée tant que sa catégorie, ses zones et son statut opérationnel ne sont pas suffisamment renseignés. L'absence de preuve ne doit jamais devenir un badge « vérifié ».

### 4.3 Niveaux de confiance séparés

Le système distingue :
- activité déclarée ;
- spécialité déclarée ;
- spécialité vérifiée ;
- collaborateur habilité ;
- disponibilité déclarée ;
- capacité confirmée au moment de l'affectation.

Le contrôle d'identité d'une organisation ne certifie pas sa compétence technique. Une qualification, un contrôle humain ou une référence peut être géré comme preuve distincte.

### 4.4 Sélection initiale NAXA SERVICES

Le catalogue historique de 13 activités reste propre à NAXA SERVICES. LOYABLE ne reprend que Réparation et Menuiserie. Le parcours initial de sélection d'activité par le Promoteur est une décision produit à préserver, mais le rapport de construction indique que l'écran n'était pas retrouvé dans le parcours Android inspecté. Sa présence dans le code livré doit donc être vérifiée séparément.

## 5. Parcours fonctionnel de bout en bout

### 5.1 Signalement locataire

1. Le locataire ouvre Centre de maintenance.
2. LOYABLE rattache le signalement à son logement autorisé ; le locataire ne peut pas sélectionner un autre bail.
3. Le formulaire recueille titre, description, nature du problème, urgence ressentie, date/heure de constat, disponibilités d'accès et pièces éventuelles.
4. Photos/vidéos sont facultatives et limitées au diagnostic.
5. Le locataire confirme ; LOYABLE attribue un numéro et affiche « reçu ».
6. Une confirmation est affichée et notifiée par les canaux activés.

LOYABLE signale un doublon probable (même logement, catégorie semblable, demande encore ouverte), sans supprimer automatiquement la nouvelle demande. Le locataire peut confirmer qu'il s'agit d'un incident distinct.

### 5.2 Qualification et triage

Le bailleur ou concierge habilité peut accepter la demande pour traitement, demander des précisions, reclasser avec motif, relier à un dossier existant, définir une priorité ou décider qu'aucune intervention n'est requise.

Les priorités proposées sont faible, normale, urgente et critique [P]. Les délais cibles et le traitement des urgences restent à arbitrer [O]. Le produit ne doit pas promettre une intervention 24/7 sans service contractuellement établi.

### 5.3 Affectation interne

Le bailleur peut affecter le concierge, un collaborateur de gestion ou une équipe interne. Le destinataire reçoit uniquement le dossier et les coordonnées nécessaires. Les dépenses restent soumises à approbation.

### 5.4 Recherche d'un prestataire

Le moteur filtre le registre professionnel partagé selon :
1. catégorie Réparation ou Menuiserie ;
2. sous-spécialité requise et statut de vérification ;
3. zone de déplacement ;
4. disponibilité déclarée ;
5. capacité déclarée/confirmée ;
6. statut actif et non suspendu ;
7. historique de missions et retours privés autorisés ;
8. prix indicatifs, si disponibles.

La recherche n'expose pas l'adresse exacte ni les coordonnées du locataire à tous les prestataires. Le bailleur sélectionne explicitement. Le classement peut expliquer les critères, mais ne décide pas à sa place.

### 5.5 Ordre de travail

Après sélection, LOYABLE crée un ordre lié au signalement, avec :
- numéro de mission et référence LOYABLE ;
- catégorie et spécialité ;
- description utile et diagnostic initial ;
- photos/vidéos retenues ;
- localisation strictement nécessaire à la mission ;
- consignes d'accès et disponibilités ;
- coordonnées utiles, selon partage autorisé ;
- échéance souhaitée si définie ;
- contraintes particulières autorisées ;
- autorité de validation du devis et des dépenses ;
- version du dossier transmise.

L'envoi produit un accusé technique. Tant que NAXA SERVICES n'a pas accusé réception, LOYABLE conserve « en attente de transmission » et n'annonce pas que le professionnel a reçu l'ordre.

### 5.6 Acceptation / refus

Dans NAXA SERVICES, le Promoteur ou le collaborateur habilité peut accepter, refuser avec motif, demander des informations, proposer une visite ou signaler une indisponibilité. Un refus retourne au bailleur avec le motif ; il n'efface pas le dossier. Le bailleur peut rechercher un autre prestataire.

### 5.7 Diagnostic, devis et approbation

Le prestataire documente diagnostic, travaux envisagés, main-d'œuvre, pièces/consommables, déplacement, quantités, prix unitaires, total, délai, garantie proposée et durée de validité.

LOYABLE présente le devis au bailleur. Celui-ci approuve, refuse ou demande une révision. Les travaux payants ne commencent pas avant approbation explicite du devis, sauf règle d'urgence distincte, à définir et approuver [O].

Le devis approuvé est versionné et figé. Toute hausse, pièce supplémentaire ou tâche différente crée un avenant ou une nouvelle version qui doit être approuvée. Une approbation de devis ne prouve pas le paiement.

### 5.8 Planification et exécution

Après approbation :
- le prestataire confirme le rendez-vous ;
- il affecte un collaborateur habilité ;
- il enregistre les étapes et horodatages utiles ;
- il décrit le travail réalisé ;
- il ajoute photos avant/pendant/après lorsque pertinentes ;
- il documente les pièces utilisées et frais réels ;
- il signale toute différence ou tâche supplémentaire ;
- il transmet les justificatifs.

Le bailleur/concierge suit l'avancement dans LOYABLE. Le locataire voit uniquement les informations de suivi qui lui sont destinées.

### 5.9 Contrôle et clôture

À la soumission du compte rendu final :
1. le bailleur ou concierge habilité contrôle le résultat ;
2. il peut demander une reprise motivée ;
3. sinon, le bailleur valide la fin ;
4. LOYABLE consolide le coût final et les justificatifs ;
5. le dossier est clôturé ;
6. le locataire reçoit le compte rendu filtré ;
7. le dossier reste consultable dans l'historique du logement.

Une intervention clôturée ne peut pas être réécrite silencieusement. Une rectification ou réouverture crée un événement distinct, motivé et audité.

### 5.10 Exceptions

- **Aucun prestataire compatible :** prévenir le bailleur et conserver le dossier en attente ; ne pas inventer un professionnel.
- **Refus/indisponibilité :** retourner au bailleur avec historique.
- **Absence de réponse :** relance selon délai qui sera arbitré ; pas de réaffectation automatique sans règle validée.
- **Perte réseau :** garder le brouillon local et signaler que la transmission n'est pas effectuée.
- **Désaccord sur le devis :** négociation ou refus explicite, aucun démarrage payant implicite.
- **Dépense imprévue :** suspendre l'étape concernée et demander approbation.
- **Annulation :** conserver motif, acteur, frais éventuels validés et état dans les deux systèmes.
- **Incident hors Réparation/Menuiserie :** gérer le dossier dans LOYABLE, sans le router artificiellement vers un prestataire NAXA SERVICES incompatible V1.

## 6. Statuts et transitions

Les codes ci-dessous sont des états proposés à implémenter comme machine à états explicite.

| Code | Libellé | Déclencheur |
|---|---|---|
| new | Nouveau signalement | Locataire |
| received | Reçu par LOYABLE | Enregistrement |
| needs_information | Informations complémentaires requises | Bailleur/concierge |
| qualified | Qualifié | Bailleur/concierge |
| assigned_internal | Affecté au concierge/interne | Bailleur |
| searching_provider | Recherche prestataire | Bailleur |
| assigned_provider | Affecté au prestataire | Bailleur |
| awaiting_provider_ack | En attente d'accusé NAXA SERVICES | Transmission |
| accepted | Accepté | Prestataire |
| declined | Refusé | Prestataire |
| visit_proposed | Visite proposée | Prestataire |
| scheduled | Rendez-vous confirmé | Parties autorisées |
| diagnosis_submitted | Diagnostic transmis | Prestataire |
| quote_submitted | Devis transmis | Prestataire |
| quote_revision_requested | Révision demandée | Bailleur |
| quote_approved | Devis approuvé | Bailleur |
| quote_rejected | Devis refusé | Bailleur |
| in_progress | Intervention en cours | Prestataire |
| paused | Intervention suspendue | Prestataire/bailleur |
| completion_submitted | Compte rendu soumis | Prestataire |
| review_pending | Contrôle en attente | LOYABLE |
| rework_requested | Reprise demandée | Bailleur/concierge habilité |
| completed | Travail validé | Bailleur |
| closed | Dossier clôturé | Bailleur |
| cancelled | Annulé | Acteur autorisé |
| blocked | Bloqué / arbitrage requis | Système/bailleur |

Règles :
- une transition est autorisée selon l'acteur et le statut courant ;
- les transitions sensibles sont contrôlées côté serveur ;
- chaque transition conserve ancien/nouvel état, auteur, date serveur, motif et version ;
- un événement reçu deux fois ne crée pas deux transitions ;
- un événement hors séquence est rejeté ou placé en revue, jamais appliqué par écrasement ;
- statut du travail, statut financier et statut de synchronisation sont trois dimensions distinctes.

## 7. Devis, dépenses et rentabilité

### 7.1 Devis

Chaque ligne comprend libellé, type, quantité, unité, prix unitaire, total et commentaire. Les totaux sont recalculés côté serveur, au franc CFA près. Chaque version conserve son auteur, sa date et son statut.

### 7.2 Dépenses réelles

LOYABLE conserve devis retenu, approbation, lignes exécutées, montant final, dépenses additionnelles approuvées, factures/reçus, preuve de règlement si saisie, bénéficiaire, moyen de paiement déclaré, écart devis/réel et motif.

LOYABLE distingue impérativement :
- montant estimé ;
- montant approuvé ;
- montant facturé ;
- montant déclaré payé ;
- montant confirmé payé, si une preuve adaptée existe.

Une photo de facture, un devis ou une déclaration du prestataire ne confirme pas automatiquement un paiement.

### 7.3 Imputation immobilière

Une dépense validée est rattachée au bien, à l'immeuble et à la période avec catégorie de charge. Les tableaux de rentabilité utilisent les dépenses selon le statut d'approbation et les règles comptables définies.

La part éventuellement refacturable au locataire dépend du bail, de la cause de panne et de la décision du bailleur. Aucune règle juridique automatique n'est créée ici. Toute imputation locataire est un workflow séparé, documenté et validé humainement [O].

## 8. Écrans attendus

### 8.1 LOYABLE — locataire
- Centre de maintenance et liste des demandes ;
- formulaire de signalement, logement pré-rattaché ;
- détail, pièces, messages et historique filtré ;
- réponse à une demande de précision ;
- compte rendu final et demande de réexamen si prévue.

### 8.2 LOYABLE — bailleur / gestionnaire
- tableau de bord : nouvelles demandes, urgences, affectations, devis à approuver, interventions en cours et contrôles en attente ;
- liste filtrable par bien, immeuble, statut, date, catégorie, concierge et prestataire ;
- qualification et affectation interne ;
- recherche du registre Réparation/Menuiserie ;
- fiche prestataire et preuves disponibles ;
- suivi de l'ordre de travail ;
- approbation/refus/révision des devis ;
- suivi d'exécution et pièces ;
- contrôle, reprise et clôture ;
- historique par bien et vue privée de la qualité ;
- coûts, écarts devis/réel et charges imputées.

### 8.3 NAXA SERVICES — prestataire
- profil professionnel ;
- catégorie compatible Réparation ou Menuiserie ;
- spécialités et catalogue ;
- zones, disponibilités et capacité ;
- collaborateurs et habilitations ;
- boîte de réception des ordres LOYABLE ;
- détail, acceptation/refus et motif ;
- proposition de visite et calendrier ;
- diagnostic, devis versionné ;
- affectation à un collaborateur ;
- suivi d'étapes, justificatifs et frais ;
- compte rendu final et réponse aux reprises ;
- historique des missions provenant de LOYABLE.

Les ordres LOYABLE doivent être séparés des tickets pressing, rendez-vous clients et autres objets NAXA SERVICES. Ils peuvent réutiliser certains composants, mais ne deviennent pas des tickets pressing.

### 8.4 Administration NAXA
- validation/suspension d'une organisation prestataire ;
- suivi d'intégrité des liaisons et événements en échec ;
- correction de références et spécialités ;
- journal des opérations ;
- métriques réseau agrégées sans accès généralisé aux dossiers locatifs.

## 9. Matrice des droits de haut niveau

| Action | Locataire | Bailleur | Concierge | Promoteur prestataire | Technicien prestataire | NAXA support |
|---|---:|---:|---:|---:|---:|---:|
| Créer un signalement | Oui | Son parc | Selon délégation | Non | Non | Non |
| Lire le dossier complet | Son dossier filtré | Son périmètre | Dossiers affectés | Ordres transmis | Missions affectées | Aucun accès par défaut |
| Qualifier | Non | Oui | Selon délégation | Non | Non | Non |
| Choisir prestataire | Non | Oui | Selon délégation | Non | Non | Non |
| Accepter/refuser mission | Non | Non | Non | Oui | Si autorisé | Non |
| Soumettre devis | Non | Non | Non | Oui | Si habilité | Non |
| Approuver devis | Non | Oui | Sous plafond futur | Non | Non | Non |
| Mettre à jour exécution | Non | Contrôle | Selon délégation | Oui | Mission affectée | Non |
| Demander une reprise | Signaler problème | Oui | Selon délégation | Répondre | Répondre | Non |
| Clôturer LOYABLE | Non | Oui | Délégation future | Non | Non | Non |
| Gérer profil prestataire | Non | Non | Non | Oui | Limitée | Selon habilitation |
| Voir contrat/loyers | Son bail | Son parc | Non par défaut | Non | Non | Non |

Les permissions réelles doivent être atomiques et vérifiées dans l'API et la base, pas seulement masquées dans l'interface.

## 10. Modèle de données logique proposé

Les concepts ci-dessous ne sont pas des noms de tables déjà présents ni des migrations existantes.

### 10.1 Domaine LOYABLE
- MaintenanceRequest : signalement, logement, description, catégorie de problème, priorité et statut.
- MaintenanceRequestAttachment : pièce privée, type, taille, hash, auteur et conservation.
- MaintenanceAssignment : concierge, intervenant interne ou organisation prestataire.
- ProviderReference : identifiant NAXA SERVICES, catégorie, statut de vérification et instantané autorisé.
- WorkOrder : ordre de travail lié à une demande LOYABLE, version et statut de transmission.
- WorkOrderStatusHistory : transitions immuables.
- WorkOrderQuote et WorkOrderQuoteLine : devis versionné et lignes.
- WorkOrderSchedule : proposition et confirmation du rendez-vous.
- WorkOrderExecutionLog : étapes, intervenant, dates et commentaires.
- WorkOrderExpense : dépense réelle, validation, catégorie et justificatif.
- WorkOrderAttachment : photo/document, auteur et portée.
- WorkOrderReview : contrôle, décision et reprise.
- ProviderQualityRecord : faits d'exécution, retards, reprises, annulations et retours privés.
- ExternalIntegrationEvent : événement entrant/sortant, tentative, accusé et erreur.
- NotificationReference : événement notifié et état connu.

### 10.2 Domaine NAXA SERVICES

NAXA SERVICES conserve ses entités d'organisation, membres, sites, postes, catalogue et agenda. Les ordres externes sont ajoutés comme objets distincts.

Concepts proposés : ExternalWorkOrder, ExternalWorkOrderAssignment, ExternalWorkOrderQuote, ExternalWorkOrderStatusHistory, ProviderServiceProfile, ProviderSpecialty, ProviderServiceArea, ProviderAvailability, ProviderCapacity et ProviderMemberQualification.

Ces concepts ne sont pas réputés présents dans Room ni dans Supabase. Modèle, contraintes, RLS, migrations locales et endpoints sont à concevoir.

### 10.3 Identifiants

Chaque organisation, membre, site, logement, demande et ordre possède un identifiant stable. La clé de liaison externe ne remplace pas la clé primaire métier locale. Le mapping du prestataire repose sur l'identifiant stable de l'organisation, jamais sur son seul nom affiché. Les références croisées sont explicites et révocables.

## 11. Contrat d'intégration LOYABLE ↔ NAXA SERVICES

### 11.1 Capacités API requises

| Capacité | Sens | Résultat attendu |
|---|---|---|
| Découverte prestataires | LOYABLE → NAXA SERVICES | Résultats Réparation/Menuiserie filtrés |
| Lecture profil autorisé | LOYABLE → NAXA SERVICES | Données professionnelles minimales |
| Création ordre externe | LOYABLE → NAXA SERVICES | Référence et accusé serveur |
| Acceptation/refus | NAXA SERVICES → LOYABLE | Décision et motif corrélés |
| Proposition/confirmation créneau | Bidirectionnel | Dates et décisions horodatées |
| Diagnostic/devis | NAXA SERVICES → LOYABLE | Version, lignes, total, pièces |
| Approbation/refus devis | LOYABLE → NAXA SERVICES | Décision du bailleur |
| Progression | NAXA SERVICES → LOYABLE | Étapes, auteur et date |
| Justificatifs | NAXA SERVICES → stockage contrôlé/LOYABLE | Références sécurisées |
| Compte rendu final | NAXA SERVICES → LOYABLE | Résultat, coûts et demande de clôture |
| Reprise/clôture | LOYABLE → NAXA SERVICES | Décision de contrôle |

Ces capacités sont un contrat cible, pas des endpoints existants confirmés.

### 11.2 Événements métier proposés

- loyable.maintenance_request.created
- loyable.maintenance_request.qualified
- loyable.work_order.created
- loyable.work_order.assigned
- loyable.work_order.cancelled
- naxa_services.work_order.received
- naxa_services.work_order.accepted
- naxa_services.work_order.declined
- naxa_services.work_order.visit_proposed
- naxa_services.work_order.scheduled
- naxa_services.work_order.diagnosis_submitted
- naxa_services.work_order.quote_submitted
- loyable.work_order.quote_approved
- loyable.work_order.quote_rejected
- naxa_services.work_order.progress_updated
- naxa_services.work_order.completion_submitted
- loyable.work_order.rework_requested
- loyable.work_order.completed
- loyable.work_order.closed

### 11.3 Enveloppe, idempotence et reprise

Chaque événement porte au minimum event_id, idempotency_key, correlation_id, application source/destination, organisation source, acteur, aggregate_type, aggregate_id, aggregate_version, event_type, schema_version, horodatage source, horodatage de réception serveur et payload validé.

Règles :
- origine/signature vérifiées pour les échanges serveur à serveur ;
- secrets exclusivement côté serveur ;
- idempotence par événement et opération métier ;
- outbox transactionnelle côté émetteur et inbox côté destinataire ;
- accusé seulement après validation et persistance ;
- retry avec backoff pour erreurs transitoires ;
- quarantaine/revue manuelle des erreurs permanentes ;
- événements hors ordre et versions d'agrégat traités explicitement ;
- réconciliation des états local et distant ;
- versionnement du contrat et compatibilité ascendante ;
- aucun statut synchronisé sans accusé de traitement valide.

Une mise en file locale, un timeout ou une réponse réseau générique ne constitue pas un accusé de livraison.

### 11.4 Données transmises au prestataire

Envoyer : référence mission, catégorie, spécialité, description utile, pièces sélectionnées, localisation nécessaire après affectation, créneau, consignes d'accès, contact utile et limites d'approbation.

Ne pas envoyer : contrat de bail, montant du loyer, arriérés, quittances, historique locatif, données d'autres logements, pièce d'identité non nécessaire ou historique privé du bailleur.

Le contact locataire doit de préférence transiter par LOYABLE ou par un mécanisme limité. Le partage direct du téléphone ou du nom complet reste à définir [O].

### 11.5 Pièces jointes

Les fichiers restent dans un stockage privé. L'API transmet des identifiants ou URL signées de courte durée, jamais des liens publics permanents. Contrôler type MIME, taille, auteur, date, appartenance au dossier et permission. Les preuves de paiement locatif et contrats ne sont jamais visibles du prestataire.

## 12. Réutilisation des briques NAXA, NAXA SERVICES et JOBLY

### 12.1 Socle Famille NAXA / NAXA [P]

Réutilisations à étudier après audit de compatibilité :
- authentification et gestion de sessions, dans les frontières de chaque application ;
- modèle organisation/site/poste et contrôles de périmètre ;
- rôles et permissions atomiques ;
- journal d'audit avant/après ;
- stockage privé, liens temporaires et métadonnées des pièces ;
- centre de notifications et préférences ;
- modèles WhatsApp préparés, sans envoi automatique implicite ;
- contrats API, idempotence, outbox/inbox et reprise ;
- observabilité et support ;
- génération de documents et exports si les composants sont génériques.

**Réserve :** NAXA contient des domaines propres à la pharmacie. Les tables pharmacies, produits pharmaceutiques, réservations, caisses et transactions pharmacie ne sont pas génériques. Ne pas les importer dans LOYABLE et ne pas réutiliser les données pharmacie. Chaque composant doit faire l'objet d'un audit de code, dépendances et autorisations.

### 12.2 NAXA SERVICES [C]

Le rapport de construction consulté documente déjà dans le client Android et la base locale :
- authentification interne et gestion des sessions ;
- organisations avec modes solo, multi-postes sur un site et réseau multi-sites ;
- séparation locale par organisation/site ;
- catalogue de prestations et prestataires ;
- agenda et rendez-vous, avec contrôle local de conflits site/poste/prestataire ;
- équipe, clients/CRM, stocks/consommables, caisse, dépenses et rapports locaux ;
- tickets pressing avec statuts et historique ;
- écrans d'organisation, accès, assistance et paramètres.

Réutilisation recommandée :
- conserver le modèle organisation/site et les contrôles de périmètre ;
- réutiliser le pattern catalogue « prestation – durée – prix – prestataire habilité » ;
- réutiliser les composants de calendrier et disponibilité après audit ;
- réutiliser l'attribution à un collaborateur et les contrôles d'accès ;
- ajouter un type d'objet distinct « ordre de travail immobilier externe » ;
- réutiliser upload privé et notifications après validation du contrat serveur.

Ne pas réutiliser directement :
- les tickets pressing comme ordres de réparation ;
- les ventes, caisses ou créances prestataire comme dépenses immobilières ;
- le CRM prestataire comme répertoire locataire ;
- les commissions de salon ou fidélité comme rémunération d'ordre LOYABLE ;
- un écran de menu comme preuve de workflow opérationnel.

**Limite technique vérifiée :** le rapport indique que l'outbox locale n'est pas une synchronisation globale. Le protocole ERP, l'idempotence, les conflits, les reçus serveur et le multi-appareils ne sont pas qualifiés pour tous les domaines. Le coordinateur documenté est limité à certains flux fournisseur en synchronisation manuelle. Aucun contrat complet LOYABLE ↔ NAXA SERVICES n'est constaté.

### 12.3 JOBLY [P]

Les documents JOBLY décrivent le domaine Partner avec profil, KYC, code, referral, commission et payout ; un Jobly ID/QR partageable et révocable ; l'attribution des conversions ; des états idempotents ; un onboarding visuel ; des notifications catégorisées et de l'assistance avec transfert humain.

Patterns réutilisables :
- onboarding progressif du Promoteur prestataire ;
- états déclarés, à vérifier, vérifiés et suspendus ;
- QR ou référence opaque et révocable ;
- provenance et attribution des actions ;
- traitements idempotents et auditables ;
- notifications catégorisées ;
- escalade vers un humain.

Ne pas copier Partner JOBLY tel quel. Un partenaire d'acquisition n'est pas un prestataire technique. Ne pas réutiliser portefeuille de commissions, paiements, récompenses ou referral JOBLY. Un KYC d'identité ne certifie pas une qualification métier.

### 12.4 Règle pour chaque composant réutilisé

Documenter source, code, dépendances, licence, tests disponibles, données manipulées, autorisations, compatibilité, adaptations et tests de non-régression. Sans ces preuves, le composant demeure une référence d'architecture et non une réutilisation technique confirmée.

## 13. Sécurité, confidentialité et conformité

Exigences :
- isolation par organisation, propriétaire, site, bien, locataire, prestataire et mission ;
- contrôles d'accès côté serveur et base, en plus de l'interface ;
- vérification de la propriété et de l'affectation pour chaque identifiant ;
- jetons opaques, limités, révocables et de courte durée ;
- politiques RLS testées avec plusieurs organisations et rôles ;
- secrets et clés privilégiées exclusivement côté serveur ;
- chiffrement en transit et protection des données sensibles au repos selon l'infrastructure ;
- journal immuable/append-only des événements sensibles ;
- finalité, durée de conservation et suppression contrôlée des données ;
- consentement/information adaptés aux données et canaux ;
- aucune photo publique par défaut ;
- aucun accès transversal d'un prestataire à plusieurs bailleurs sans mission ;
- aucune décision contractuelle/financière irréversible par l'IA.

Une revue juridique locale doit valider clauses prestataires, responsabilité des interventions, données partagées, conservation, recours et refacturation avant commercialisation.

## 14. Hors connexion, notifications et expérience

### 14.1 Hors connexion

- Le locataire peut préparer un brouillon local.
- LOYABLE affiche « enregistré sur cet appareil — transmission en attente ».
- Un ordre externe ne devient reçu/accepté qu'après accusé valide du serveur destinataire.
- Les validations sensibles nécessitent confirmation serveur ou mécanisme sécurisé spécifié.
- Les événements sont dédupliqués et rejoués de façon déterministe.
- Les conflits financiers ne sont jamais résolus par écrasement automatique.
- L'état actuel NAXA SERVICES interdit de promettre une synchronisation de bout en bout avant lot dédié et recette.

### 14.2 Notifications

Événements candidats : signalement reçu, précision requise, qualification, prestataire sélectionné, ordre transmis/reçu, acceptation/refus, rendez-vous proposé/confirmé, devis soumis/à approuver/approuvé/refusé, travaux démarrés/suspendus, compte rendu soumis, reprise demandée et clôture.

Canaux : centre de notifications, push/local si raccordés et message WhatsApp préparé. Une notification ne remplace ni une décision ni un accusé API. Les messages WhatsApp préparés ne sont pas envoyés sans action utilisateur.

### 14.3 Ergonomie

- mobile-first, vocabulaire simple et actions principales en peu d'étapes ;
- formulaire utilisable sur connexion faible ;
- compression médias et reprise d'envoi ;
- chaque statut associe icône, libellé et couleur ;
- français et anglais, sans texte métier bloquant en dur ;
- mode dégradé réseau avec indication claire de ce qui n'a pas encore été partagé.

## 15. Exigences fonctionnelles et critères de recette

| ID | Priorité | Exigence | Critère de recette |
|---|---|---|---|
| CM-001 | P0 | Signalement lié au logement du locataire | Refus si le logement n'est pas autorisé |
| CM-002 | P0 | Numéro unique et historique | Double envoi ne crée pas deux demandes |
| CM-003 | P0 | Pièces jointes privées | Un autre locataire ne peut pas les ouvrir |
| CM-004 | P0 | Qualification/demande de précision | Auteur et horodatage conservés |
| CM-005 | P0 | Portée concierge | Accès inter-site non autorisé refusé |
| CM-006 | P0 | Filtre catégorie | Uniquement Réparation et Menuiserie |
| CM-007 | P0 | Spécialité séparée de l'activité | Activité seule ne donne pas badge vérifié |
| CM-008 | P0 | Recherche zone/disponibilité/capacité/statut | Prestataire suspendu/hors zone non affectable |
| CM-009 | P0 | Choix explicite du prestataire | Pas d'affectation automatique non autorisée |
| CM-010 | P0 | Transmission et accusé serveur | Pas de statut « reçu » sans accusé valide |
| CM-011 | P0 | Acceptation/refus avec motif | Refus restitué au bailleur |
| CM-012 | P0 | Proposition de visite | Date et acteur conservés |
| CM-013 | P0 | Devis détaillé versionné | Total recalculé côté serveur |
| CM-014 | P0 | Approbation du devis | Aucun travail payant avant approbation |
| CM-015 | P0 | Avenant pour tout dépassement | Nouvelle approbation requise |
| CM-016 | P0 | Suivi d'exécution | Chaque étape a auteur et date |
| CM-017 | P0 | Preuves finales | Accès réservé aux rôles autorisés |
| CM-018 | P0 | Reprise ou validation | Décision et motif historisés |
| CM-019 | P0 | Clôture bailleur | Prestataire ne peut pas clôturer LOYABLE |
| CM-020 | P0 | Dépenses distinctes du paiement | Dépense déclarée jamais payée automatiquement |
| CM-021 | P0 | Imputation au bien | Seules dépenses approuvées alimentent l'agrégat validé |
| CM-022 | P0 | Minimisation des données | Prestataire ne voit ni bail, ni loyers, ni arriérés |
| CM-023 | P0 | Comptes séparés | Jeton LOYABLE ne donne pas accès à NAXA SERVICES |
| CM-024 | P0 | Idempotence | Rejeu ne duplique ni ordre ni devis |
| CM-025 | P0 | Synchronisation observable | Échec non marqué synchronisé, corrélation possible |
| CM-026 | P1 | Historique qualité privé | Consultation limitée au bailleur autorisé |
| CM-027 | P1 | Compte rendu locataire | Notes internes masquées |
| CM-028 | P1 | Notifications dédupliquées | Rejeu ne duplique pas la notification |
| CM-029 | P1 | Absence de prestataire | Dossier reste au bailleur, sans prestataire inventé |
| CM-030 | P1 | Supervision intégration | Erreur liée à l'ordre et à la tentative |
| CM-031 | P1 | Suspension prestataire | Prestataire indisponible non sélectionnable |
| CM-032 | P1 | Export selon droits | Export est journalisé |
| CM-033 | P2 | Indicateurs qualité/délais | Source, période et données manquantes indiquées |

## 16. Tests de sécurité et d'intégration obligatoires

1. Locataire A tente de lire le dossier du locataire B : refus serveur.
2. Bailleur A tente de lire un dossier du bailleur B : refus.
3. Concierge du site 1 tente de lire le site 2 : refus.
4. Prestataire non affecté tente d'ouvrir l'ordre : refus.
5. Prestataire d'une activité non retenue tente d'apparaître : absent du registre LOYABLE V1.
6. Prestataire Réparation sans spécialité nécessaire : non éligible à la mission.
7. Prestataire suspendu : non sélectionnable pour nouvelle affectation.
8. Ordre transmis puis réponse perdue : retry idempotent sans duplication.
9. Événement reçu deux fois : une seule transition métier.
10. Événement hors ordre : attente/quarantaine ou rejet contrôlé, jamais écrasement.
11. Devis modifié après approbation : nouvelle version et approbation requises.
12. Dépense additionnelle sans approbation : exclue du coût approuvé.
13. Fichier MIME interdit ou trop volumineux : rejet.
14. Lien signé expiré/révoqué : accès refusé.
15. Prestataire tente d'ouvrir bail ou quittance : refus.
16. Perte réseau après création locale : état en attente jusqu'à accusé.
17. Clôture : locataire reçoit un compte rendu filtré, prestataire ne modifie plus l'ordre clos.
18. Reprise : historique conservé et état rouvert selon transition prévue.
19. Correction de dépense : écriture corrective et motif, pas d'effacement silencieux.
20. Organisation prestataire A ne voit jamais les données de l'organisation B.

Tests sur environnement isolé avec comptes et organisations synthétiques. Le projet Supabase historique NAXA ne doit pas servir de base de recette à cette intégration.

## 17. Lots de réalisation et portes de sortie

### Lot 0 — Inventaire et décisions métier
Inventorier les organisations NAXA SERVICES réellement actives ; confirmer celles relevant de Réparation/Menuiserie ; vérifier spécialités, collaborateurs, zones et capacité ; définir partage coordonnées/photos, plafonds et SLA.

**Sortie :** registre prestataire de référence validé, sans liaison activée.

### Lot 1 — Conception LOYABLE
Cartographier écrans locataire/bailleur/concierge, permissions, données, transitions, règles devis/dépenses et compte rendu ; tester les prototypes avec bailleurs et locataires.

**Sortie :** spécification fonctionnelle approuvée.

### Lot 2 — Profil NAXA SERVICES
Enrichir le profil sans casser le catalogue de 13 activités ; ajouter catégorie compatible, spécialités, zones, disponibilités, capacité et habilitations ; vérifier la sélection d'activité initiale ; préserver les parcours existants par changements additifs.

**Sortie :** profil professionnel exposable par contrat interne autorisé, sans production LOYABLE.

### Lot 3 — API et synchronisation
Définir endpoints, événements, identifiants stables, idempotence, outbox/inbox et erreurs ; implémenter handlers et policies ; tester signatures, RLS, rejeu, conflits et pièces.

**Sortie :** tests intégration verts en base isolée ; aucun déploiement implicite.

### Lot 4 — Parcours vertical pilote
Effectuer un dossier test complet : signalement, qualification, affectation, acceptation, créneau, devis, approbation, exécution, preuve, contrôle et clôture.

**Sortie :** dossier reconstituable de bout en bout et droits validés.

### Lot 5 — Pré-production
Pilote limité, formation, support, mesure des délais/refus/écarts/reprises/satisfaction, audit juridique et sécurité.

**Sortie :** procès-verbal de recette et décision de mise en service séparée.

## 18. Arbitrages encore ouverts [O]

1. Quels plafonds le concierge peut-il engager sans approbation ?
2. Quel délai de réponse est attendu du prestataire ?
3. Quels niveaux d'urgence et délais cibles afficher ?
4. Comment traiter les urgences hors horaires et qui assume l'astreinte ?
5. Quelles sous-spécialités Réparation/Menuiserie existent réellement dans le réseau ?
6. Quelles preuves de qualification exiger et qui les vérifie ?
7. Le téléphone du locataire est-il partagé directement ou via LOYABLE ?
8. Quelle durée de conservation pour photos, vidéos et justificatifs ?
9. Le locataire peut-il évaluer l'intervention ? Évaluation privée au bailleur ou partagée ?
10. Quels critères composent l'historique fiabilité : ponctualité, conformité devis, reprises, réclamations, satisfaction ?
11. Comment traiter frais d'annulation/déplacement en cas d'absence ?
12. Quelle règle contractuelle/juridique régit l'éventuelle refacturation au locataire ?
13. Le bailleur peut-il autoriser des travaux urgents avant devis, sous quelles limites ?
14. Quelles données de localisation partager, à quel moment et pour combien de temps ?
15. Quels critères de classement restent internes et lesquels peuvent être communiqués ?

## 19. Risques et garde-fous

| Risque | Garde-fou |
|---|---|
| Catégorie trop large déduite de l'activité | Limiter à Réparation/Menuiserie et séparer les spécialités |
| Fausse disponibilité | Confirmation au moment de l'affectation |
| Fausse qualification | États déclaré/vérifié distincts |
| Fuite du bail ou des loyers | Payload minimal et permissions par mission |
| Faux statut synchronisé | Accusé serveur persistant obligatoire |
| Ordre ou devis dupliqué | Identifiants stables/idempotence |
| Dépassement de devis | Avenant approuvé |
| Dépense non prouvée | États financiers distincts |
| Intervention mal réalisée | Contrôle, reprise et clôture bailleur |
| Dépendance à une fonction locale | Recette API/RLS isolée avant activation |
| Confusion JOBLY Partner | Réutiliser des patterns, pas comptes/commissions |
| Réemploi de tables pharmacie | Audit de portabilité ; aucune donnée métier pharmacie |

## 20. Références auditées

### LOYABLE
- Cahier historique : 7 famille naxa/01-cahiers-des-charges/06-loyable.md.
- Prompts : 7 famille naxa/02-prompts/06-loyable.md.
- Continuité : docs/loyable/LOYABLE_CONTINUITE.md.

Les décisions LOYABLE du 21 novembre prévalent sur les formulations historiques, notamment l'exclusion des états des lieux et les règles actuelles du Centre de maintenance.

### NAXA SERVICES et socle NAXA
- Cahier : 7 famille naxa/01-cahiers-des-charges/04-naxa-services.md.
- Prompts métier : 7 famille naxa/02-prompts/04-naxa-services.md.
- Prompts socle commun : 7 famille naxa/02-prompts/00-socle-commun.md.
- Rapport de construction : docs/naxa-services/NAXA_SERVICES_CONSTRUCTION_STATUS_2026-11-20.md, consulté sur la branche work/naxa-services-completion-20261120. Cette branche de travail ne prouve pas que tous les éléments sont intégrés dans main ou en production.

### JOBLY
- Pack_Documentaire_JOBLY_2026.pdf.
- 00_ECOSYSTEME_JOBLY_DOCUMENT_MAITRE_V2.pdf.

Les éléments JOBLY sont des références de conception ; aucun module Partner JOBLY n'est déclaré connecté à LOYABLE.

## 21. État de livraison de ce cahier

- [C] Les cahiers LOYABLE et NAXA SERVICES historiques ont été consultés.
- [C] Le document de continuité LOYABLE existant a été relu.
- [C] Le rapport NAXA SERVICES de la branche de travail a été consulté, y compris l'audit du code, les profils, les composants NAXA/JOBLY et les limites de synchronisation.
- [C] Les documents JOBLY ont été consultés pour le domaine Partner/KYC/QR/referral.
- [V] La compatibilité LOYABLE est limitée à Réparation et Menuiserie.
- [P] Profil enrichi et contrat d'interconnexion sont définis comme cibles de conception.
- [O] Les arbitrages de la section 18 restent ouverts.
- Aucune fonctionnalité n'est déclarée développée ou testée par la création de ce cahier.
- Aucune migration Supabase, fonction serveur, intégration API ou déploiement n'a été effectué dans cette passe.

**Ce document constitue la base proposée pour valider le Centre de maintenance LOYABLE et le chantier d'interconnexion.**

---

## 22. Abonnement LOYABLE dynamique, verrouillage et Marketplace

### 22.1 Référentiel tarifaire [V]

LOYABLE conserve le modèle commercial déjà inscrit dans la continuité générale FAMILLE-NAXA :

- une seule souscription par bailleur Promoteur / organisation LOYABLE ;
- une souscription unique par organisation, avec droits d'architecture Access/Premium selon le nouvel arbitrage §40 ;
- Access : monosite sans options multi-propriétaires ni multi-associés ; Premium : multisite et/ou une ou plusieurs options transversales activées ; aucun nouveau prix Premium fixé à ce stade ;
- prix de référence : **1 000 FCFA × nombre de chambres actives/en gestion** dans le portefeuille du Promoteur ;
- le montant est recalculé à partir du nombre réel de chambres retenues dans l'unité facturable ;
- une souscription porte une quantité de chambres : il ne faut pas créer un abonnement distinct pour chaque chambre.

Le système doit afficher le détail de facturation : nombre de chambres retenues, prix unitaire, période couverte, montant total, avantages éventuels et historique de quantité.

Pour les périodes annuelles éligibles, la règle générale FAMILLE-NAXA d'un tarif annuel égal à dix mensualités (deux mois offerts) demeure la référence, sous réserve de l'éligibilité contractuelle de l'offre LOYABLE. Le catalogue doit calculer le tarif annuel à partir de la quantité applicable et de la version de prix en vigueur à la souscription.

### 22.2 Quantité dynamique et historique [V/P]

La quantité est calculée sur les chambres actives/en gestion rattachées au périmètre facturable du Promoteur. Le service de facturation doit :
- recalculer la quantité lors d'une activation, désactivation, création ou archivage de chambre ;
- enregistrer ancienne quantité, nouvelle quantité, auteur, date de constat et date d'effet ;
- afficher au bailleur l'incidence de la modification avant sa prise d'effet ;
- conserver un instantané de la quantité facturée pour chaque période ;
- ne jamais appliquer rétroactivement une hausse non annoncée ;
- empêcher les modifications concurrentes qui rendraient incohérente une facture.

**Arbitrage toujours ouvert [O] :** l'effet d'une modification de quantité en cours de période (application immédiate avec prorata ou application au prochain renouvellement) n'est pas fixé par les décisions retrouvées. Aucune proratisation automatique ne doit être inventée. Le principe de calcul dynamique est retenu, mais la règle de date d'effet doit être configurée et approuvée avant facturation automatique.

### 22.3 Cycle de vie et expiration

États fonctionnels proposés :
- trial : essai initial de 72 heures, accordé une seule fois à l'unité facturable ;
- active : abonnement payé et période en cours ;
- expiring_soon : abonnement toujours actif, mais échéance dans 72 heures ou moins ;
- payment_pending : une transaction de renouvellement est en attente de confirmation ;
- expired : période échue sans paiement confirmé ;
- suspended : suspension administrative motivée ;
- cancelled : résiliation selon les conditions contractuelles ;
- restored : réactivation après confirmation serveur du paiement.

L'état payment_pending n'est pas un paiement réussi. Une saisie de référence, capture d'écran ou déclaration du bailleur ne réactive pas le compte. Seule la confirmation vérifiée côté serveur par le mécanisme de paiement autorisé met à jour l'entitlement.

### 22.4 Notification d'expiration à H−72 [V]

Le serveur doit programmer et émettre une notification **72 heures avant la date et l'heure exactes d'expiration** du bailleur.

Exigences :
- calcul sur l'heure serveur et le fuseau horaire de référence LOYABLE (Africa/Douala) ;
- déclenchement une seule fois par échéance et par souscription ;
- identifiant d'événement idempotent afin qu'un rejeu ne produise pas de doublon ;
- notification au Promoteur et aux autres administrateurs de facturation explicitement autorisés ;
- affichage de la date, heure, quantité de chambres facturées et montant du renouvellement attendu ;
- accès direct à l'écran/portail de renouvellement, sans ouvrir les fonctions métier si elles sont déjà suspendues ;
- inscription de la notification dans le centre interne avec statut de préparation, d'envoi et de lecture lorsque le canal permet de le connaître ;
- push si activé ; centre de notifications toujours disponible lors de la prochaine connexion ; canaux de secours uniquement selon les consentements et connecteurs réellement configurés.

Une modification de la date d'échéance ou un renouvellement confirmé annule/réarme l'événement de rappel lié à l'ancienne échéance. Un job de contrôle doit détecter les rappels manqués et les consigner sans envoyer plusieurs rappels identiques.

### 22.5 Verrouillage de l'espace bailleur à l'expiration [V]

**Décision fonctionnelle : si le bailleur n'a pas payé son renouvellement à l'échéance, son accès opérationnel à son compte LOYABLE est suspendu.**

Conséquences :
- l'accès au tableau de bord bailleur, aux biens, aux contrats, aux loyers, aux rapports, à la maintenance, aux messages et aux paramètres métier est refusé ;
- le serveur et les politiques d'accès rejettent les opérations métier, même si l'application Android conserve une session locale ;
- les données ne sont ni supprimées, ni réinitialisées, ni transférées à un autre bailleur ;
- les fonctions de synchronisation métier ne peuvent pas contourner le verrouillage ;
- une route restreinte de renouvellement/paiement, séparée de l'espace de gestion, demeure accessible afin de permettre la réactivation ; elle n'expose ni le portefeuille ni les données locatives ;
- si le paiement est pending ou échoué à l'instant d'expiration, le compte reste bloqué jusqu'à confirmation serveur ;
- aucune période de grâce n'est appliquée par défaut à LOYABLE après l'échéance, sauf règle commerciale ultérieure explicitement approuvée.

La date et l'heure d'expiration sont déterminées côté serveur. Le changement de date sur le téléphone ou la réinstallation de l'application ne doit pas prolonger l'accès.

**Droits des locataires [V] — décision confirmée :** la suspension de l'abonnement du bailleur ne suspend pas l'espace Locataire. Chaque locataire conserve l'accès limité à son propre dossier actif, à son contrat et aux documents qui lui sont destinés, aux reçus/quittances déjà émis, à son historique et à la création d'un signalement de maintenance. Il ne peut ni ouvrir l'espace bailleur, ni consulter un autre logement/locataire, ni modifier le bail, ni engager une dépense ou approuver un devis. Une nouvelle demande de maintenance créée pendant la suspension est enregistrée et porte l'état « en attente de réactivation du bailleur » ; aucun prestataire n'est affecté et aucun engagement financier n'est déclenché tant que le bailleur n'a pas réactivé son compte. Les dossiers déjà ouverts restent consultables par le locataire dans la limite de ses droits. Cette règle doit être appliquée côté serveur et testée sur les accès directs/API.

### 22.6 Retrait et restauration automatique des annonces Marketplace [V]

Les annonces publiées par un bailleur partenaire LOYABLE sont liées à l'état de son abonnement :

- abonnement valide : annonces publiables et visibles selon leur disponibilité immobilière normale ;
- abonnement expiré/non payé : annonces retirées de la recherche et des pages publiques du Marketplace ;
- réabonnement confirmé : les annonces éligibles redeviennent visibles automatiquement, sans obliger le bailleur à les recréer ni à ressaisir les photos ;
- annonces volontairement retirées, logements occupés, annonces expirées ou invalidées : ne sont pas réactivées par le seul paiement ;
- aucune annonce n'est supprimée lors du verrouillage ; sa visibilité est suspendue par un état de publication calculé.

États de publication proposés :
- draft ;
- published_active ;
- hidden_subscription_expired ;
- hidden_owner_action ;
- hidden_occupied ;
- expired_listing ;
- rejected_or_under_review ;
- republished_after_payment.

Le backend doit imposer le contrôle de l'entitlement lors de la recherche, de la consultation directe d'une annonce, du sitemap/index public, des liens partagés et des endpoints de détails. Masquer une carte côté interface sans bloquer les endpoints directs est insuffisant.

La réactivation s'effectue après événement serveur de paiement confirmé, puis recalcul des critères d'éligibilité de chaque annonce. Le système ne réactive pas une annonce occupée, retirée volontairement ou arrivée à expiration pour une autre raison.

**Périmètre de cette règle :** elle concerne les publications des bailleurs partenaires dont l'accès Marketplace dépend de leur souscription LOYABLE. Les publications assistées des bailleurs non partenaires, facturées selon le tarif unitaire et la durée de publication déjà documentés, conservent leur cycle propre ; elles ne sont pas converties implicitement en abonnement.

### 22.7 Critères de recette de l'abonnement

- Un abonnement actif donne accès au portefeuille du Promoteur et à toutes les fonctions prévues.
- Une modification de quantité met à jour l'estimation et l'historique sans créer un second abonnement.
- Le rappel H−72 est généré une fois par échéance.
- Le changement de téléphone, la réinstallation ou la déconnexion/reconnexion ne réinitialisent ni essai ni échéance.
- À l'expiration, un appel API direct vers une fonction métier est refusé.
- Un paiement pending ne déverrouille pas le compte.
- Un paiement confirmé restaure les entitlements et l'accès opérationnel.
- Les annonces deviennent invisibles dans toutes les voies publiques à l'expiration.
- Après réabonnement, seules les annonces toujours éligibles sont republiées.
- Les données, photos, vues et historiques sont conservés pendant la suspension.

### 22.8 Contrat dans chaque dossier locataire — dépôt par le bailleur [V]

Depuis chaque fiche/dossier locataire de l'espace LOYABLE Gestion, le bailleur ou un gestionnaire habilité peut joindre le contrat correspondant au bail en cours :
- capture directe d'une ou plusieurs photos depuis l'appareil ;
- sélection d'une ou plusieurs photos déjà présentes dans la galerie ;
- sélection et téléversement d'un fichier PDF ;
- prise en charge de plusieurs pages photographiées pour les contrats papier multipages ;
- association obligatoire au bon bail, logement et locataire, avec contrôle du périmètre du bailleur ;
- conservation privée du fichier, avec contrôle de type/poids, analyse de sécurité, horodatage, auteur et journal de consultation ;
- création d'une nouvelle version lors d'un remplacement ; aucune version antérieure ne doit être écrasée silencieusement ;
- consultation/téléchargement par le locataire concerné dans son espace, conformément au droit d'accès à son propre contrat ; aucun autre locataire ne peut y accéder ;
- affichage de l'état du téléversement et possibilité de réessayer en cas d'échec réseau.

Le dépôt d'une photo ou d'un PDF ne vaut pas signature électronique ni validation juridique automatique. OCR, extraction automatique des clauses et signature électronique ne sont pas inclus implicitement dans cette exigence. Les limites de taille, formats précis complémentaires et durée de conservation sont à configurer avant recette.

## 23. Parrainage propre à LOYABLE

### 23.1 Objectif et séparation [V/P]

LOYABLE disposera de son propre programme de recommandation bailleur → bailleur. Il ne réutilise pas directement le programme Partner JOBLY ni le programme de parrainage PME NAXA SERVICES. Les patterns de code attribué, provenance, anti-fraude, idempotence et journal de récompense peuvent être étudiés, mais la politique commerciale LOYABLE reste distincte.

### 23.2 Règle commerciale V1 validée [V]

Le programme est propre à LOYABLE et fonctionne selon les règles suivantes :
- chaque bailleur Promoteur disposant d'un abonnement actif possède un code, un lien et un QR de parrainage uniques ;
- le filleul rattache le code avant sa première souscription payante ;
- le rattachement devient définitif après qualification ; un même nouveau bailleur ne peut être attribué à plusieurs parrains ;
- le parrainage est qualifié lorsque le premier abonnement du filleul est effectivement payé et confirmé côté serveur ; inscription, essai, paiement en attente, paiement annulé ou remboursé ne comptent pas ;
- **chaque groupe de trois nouveaux bailleurs valablement activés donne au parrain un mois d'abonnement LOYABLE offert** ;
- pour une souscription mensuelle, un cycle mensuel est crédité à la prochaine échéance ; pour une souscription annuelle, un mois calendaire est ajouté à la date de fin de la période déjà payée ;
- le crédit est un avantage de service, non monétaire, non transférable et non retirable ;
- les groupes sont cumulatifs par séries de trois (3, 6, 9, etc.) ; les filleuls qualifiés restent comptabilisés jusqu'au prochain seuil ;
- la valeur du mois offert suit le tarif dynamique du bailleur par nombre de chambres, sans créer une deuxième souscription ;
- les règles anti-auto-parrainage, anti-doublon, de vérification des paiements, d'idempotence et le ledger non destructif restent obligatoires.

#### 23.2.1 Activation et désactivation du code QR [V]

Le code QR, le lien et le code de parrainage suivent automatiquement l'état d'activité du bailleur :
- bailleur actif avec abonnement valide : code QR et lien utilisables pour rattacher de nouveaux filleuls ;
- bailleur inactif, expiré ou suspendu : le code QR et le lien sont désactivés pour toute nouvelle attribution ; la page de scan indique seulement que le code est momentanément indisponible, sans exposer les données du bailleur ;
- retour à l'état actif après réactivation confirmée : le même code et le même QR sont automatiquement réactivés ; il n'est pas nécessaire d'en générer un nouveau ;
- les filleuls déjà correctement rattachés pendant une période où le code était actif conservent leur attribution ; une récompense acquise pendant l'inactivité reste enregistrée et est appliquée lorsque le compte parrain est à nouveau éligible/actif ;
- un code révoqué pour fraude ou décision administrative ne se réactive pas automatiquement ; cette révocation est distincte de la simple suspension d'abonnement.

L'état du QR est vérifié côté serveur à chaque tentative de rattachement. Un QR enregistré en capture d'écran ne doit pas contourner la désactivation.

### 23.3 Parcours et suivi

Dans Profil/Paramètres → Parrainage LOYABLE :
- générer/copier le code et partager le lien/QR ;
- consulter chaque filleul avec date de rattachement, état de vérification, date du premier paiement confirmé, formule/périodicité et statut d'éligibilité à la récompense ;
- afficher le nombre de filleuls valides, la progression vers le prochain seuil, les récompenses gagnées, en attente, appliquées ou rejetées ;
- consulter l'historique des crédits et leur date d'utilisation ;
- ne jamais exposer les données locatives ou financières détaillées des filleuls.

### 23.4 Anti-fraude et registre de récompenses

- refuser l'auto-parrainage ;
- empêcher qu'un même bailleur ou une même organisation soit attribué à plusieurs parrains ;
- empêcher le changement rétroactif de parrain après paiement ;
- détecter doublons d'organisation et de coordonnées normalisées, puis envoyer les cas ambigus en revue ;
- ne pas compter une souscription gratuite, un essai, un paiement pending, annulé ou remboursé ;
- qualifier uniquement sur événement de paiement serveur signé et idempotent ;
- enregistrer chaque récompense dans un ledger non destructif : source, parrain, filleul, seuil atteint, montant/valeur, durée, état, date d'application et référence d'entitlement ;
- protéger contre la double émission et le rejeu du webhook ;
- conserver une action d'annulation compensatoire en cas de fraude démontrée, sans effacer l'historique.

Les conditions générales du programme, les exclusions et les plafonds de récompense devront être approuvés avant son lancement public.

## 24. Répertoire des missions et recherche géographique côté prestataire

### 24.1 Deux parcours de diffusion — publication volontaire du bailleur [V]

Le bailleur dispose de deux possibilités :
- inviter directement un prestataire connu ;
- publier volontairement une demande qualifiée dans le tableau des missions disponibles destiné aux prestataires NAXA SERVICES éligibles.

**Aucune demande n'est diffusée automatiquement au réseau à sa création ou à sa qualification.** La publication dans le tableau nécessite une action explicite du bailleur (« Publier aux prestataires ») après vérification des informations qui seront partagées. Le bailleur peut retirer la publication tant que la mission n'est pas affectée. Cette règle annule la diffusion automatique, mais conserve le tableau de missions et ses filtres catégorie/ville/proximité déjà demandés.

Le tableau n'est pas un annuaire public des locataires. Il s'agit d'un flux d'opportunités professionnelles visible uniquement aux organisations actives et éligibles des catégories Réparation et Menuiserie. Les informations locatives et d'identification restent masquées avant affectation.

### 24.2 Liste des missions côté NAXA SERVICES [V]

Le prestataire visualise une liste des demandes disponibles avec :
- catégorie : Réparation ou Menuiserie ;
- sous-spécialité demandée ;
- ville ;
- quartier ou zone approximative lorsqu'elle peut être partagée ;
- distance approximative par rapport à son point de recherche ;
- description technique synthétique ;
- niveau de priorité affiché ;
- fenêtre de disponibilité ou date souhaitée ;
- statut de la mission et délai restant pour manifester son intérêt.

Il peut filtrer par catégorie, par ville et par proximité. Il peut trier par distance, date de publication, priorité et compatibilité de spécialité, dans la mesure où les données existent.

### 24.3 Calcul de proximité [P]

Le calcul de distance utilise :
- la position courante du prestataire si celui-ci l'autorise expressément ;
- ou l'adresse/zone de service enregistrée dans son profil ;
- ou un point de recherche choisi manuellement dans la ville.

Le prestataire doit pouvoir utiliser le filtre ville sans activer le GPS. L'accès à la localisation du terminal est facultatif, expliqué et révocable. La distance affichée est approximative ; elle ne révèle pas les coordonnées GPS précises du logement.

Les rayons de recherche proposés (par exemple 5, 10, 20 ou 50 km) doivent rester configurables ; les valeurs définitives sont à arbitrer [O]. Si aucune coordonnée fiable n'est disponible, le système affiche la ville/zone et ne fabrique pas de distance.

### 24.4 Confidentialité avant affectation

Avant que le bailleur choisisse un prestataire :
- ne pas afficher le nom complet du locataire ;
- ne pas afficher son numéro de téléphone ;
- ne pas afficher l'adresse précise, le numéro d'unité ou les consignes d'accès ;
- ne pas afficher le bail, les loyers, les arriérés ou les documents privés ;
- utiliser une localisation approximative et les informations techniques strictement nécessaires.

Le prestataire peut manifester son intérêt ou poser une question sans obtenir les données privées. Le bailleur examine les propositions et choisit explicitement le prestataire. Après affectation et ouverture des droits nécessaires, les informations strictement utiles à l'exécution sont partagées.

### 24.5 Compatibilité et disponibilité

Seuls les prestataires actifs dont la catégorie est Réparation ou Menuiserie, la spécialité compatible, la zone couverte et les habilitations suffisantes peuvent voir les demandes correspondantes. Un prestataire suspendu ou indisponible peut être exclu du flux. Voir une demande ou manifester un intérêt ne vaut ni affectation ni contrat conclu.

## 25. Messagerie bailleur ↔ prestataire NAXA SERVICES

### 25.1 Objectif [V]

Intégrer une messagerie dans LOYABLE et NAXA SERVICES pour permettre au bailleur et au prestataire NAXA SERVICES de communiquer au sujet d'une demande, d'une proposition ou d'un ordre de travail.

### 25.2 Conversation liée à un dossier [P]

- Chaque conversation est rattachée à une demande/mission et aux organisations autorisées.
- Une conversation peut être ouverte lorsqu'un prestataire manifeste son intérêt ou lorsqu'un bailleur l'invite directement.
- Avant affectation, les échanges restent limités à la demande anonymisée ; après affectation, les informations opérationnelles autorisées peuvent être échangées.
- Les messages ne donnent jamais accès au portefeuille immobilier ou au CRM complet de l'autre organisation.
- Le locataire n'est pas ajouté par défaut à la conversation bailleur-prestataire.
- Les communications sont consultables dans les deux applications selon les droits du membre et l'état du dossier.

### 25.3 Fonctions de messagerie

- messages texte ;
- pièces jointes autorisées : photos d'un diagnostic, devis, document de travail, compte rendu ;
- horodatage serveur, auteur, statut envoyé/reçu/lu si techniquement confirmé ;
- notifications avec anti-doublon et préférences ;
- historique chronologique ;
- indicateur de message non lu ;
- signalement, blocage ou escalade vers le support ;
- archivage logique à la clôture du dossier selon la politique de conservation.

Aucun message ne doit annoncer qu'il est « lu » si seul l'envoi ou l'accusé serveur a été constaté. Le système distingue envoyé, reçu par le serveur, distribué à l'appareil et lu.

### 25.4 Sécurité et modération

- autorisation sur la conversation et l'ordre à chaque lecture/écriture ;
- retrait d'accès à la fin de l'affectation ou en cas de révocation, tout en conservant les archives légalement nécessaires ;
- fichiers privés avec URL signée temporaire ;
- détection des fichiers interdits, limitation de taille et contrôle du type ;
- journalisation des actions sensibles ;
- aucun partage automatique du numéro personnel ;
- suppression/rectification selon une politique documentée, avec conservation des éléments nécessaires aux litiges et à l'audit.

La messagerie de mission est distincte du Support client NAXA/LOYABLE.

## 26. Vidéosurveillance LOYABLE opérée par le module NAXA SECURITY

### 26.1 Décision d'architecture [V]

LOYABLE ne crée pas un moteur indépendant de vidéosurveillance : **la vidéosurveillance est fournie par le module NAXA SECURITY**, auquel LOYABLE se raccorde. Le bailleur peut connecter son propre matériel de surveillance à son environnement LOYABLE via ce module, puis accéder depuis LOYABLE à l'ensemble de ses caméras connectées et compatibles, dans les limites de ses droits et des capacités techniques réelles du matériel.

Le bailleur reste propriétaire/fournisseur du matériel. NAXA ne fournit pas les caméras, enregistreurs ou équipements et n'opère pas de service de surveillance humaine.

### 26.2 Parcours de connexion et accès aux caméras [V/P]

- Depuis l'espace Sécurité de LOYABLE, le bailleur ouvre le module NAXA SECURITY et associe son compte/organisation et le site immobilier concerné.
- Il enregistre ou appaire ses caméras, enregistreurs ou passerelles de surveillance selon les protocoles réellement pris en charge par NAXA SECURITY.
- Les caméras sont organisées par immeuble, site, zone et emplacement ; le bailleur peut consulter la liste complète de ses caméras compatibles connectées.
- L'interface LOYABLE ouvre les flux vidéo autorisés via le module NAXA SECURITY ; affichage multi-caméras et accès au direct sont prévus lorsque les capacités de l'équipement et du connecteur le permettent.
- La consultation des enregistrements, la recherche historique, les alertes et l'assistance IA ne sont disponibles que si le matériel et le module SECURITY les prennent effectivement en charge.
- Le statut connecté/déconnecté, les erreurs de liaison et les événements de sécurité sont présentés sans prétendre qu'une caméra hors ligne diffuse un flux.
- Le module SECURITY gère les identifiants techniques et les flux ; LOYABLE ne stocke pas les mots de passe des caméras en clair et ne rend jamais les flux publics.

La liste des marques, modèles, enregistreurs et protocoles réellement compatibles doit être établie par audit du module NAXA SECURITY et essais sur matériel avant de promettre une compatibilité universelle. « Toutes les caméras » signifie toutes les caméras du bailleur effectivement connectées, compatibles et autorisées dans son organisation, pas n'importe quel matériel sans test.

### 26.3 Droits et périmètres

- Le bailleur/administrateur du site attribue les droits de consultation caméra aux rôles autorisés.
- Les droits vidéo sont séparés des droits de gestion locative : un agent de gestion n'obtient pas automatiquement accès aux caméras.
- L'accès à une caméra est limité aux sites et zones attribués ; chaque consultation, export ou modification de configuration est journalisé.
- Les flux sont délivrés par un mécanisme sécurisé, avec authentification, chiffrement et autorisations vérifiées côté serveur.
- L'intégration ne doit pas créer de partage de comptes ou de mots de passe entre LOYABLE et NAXA SECURITY.

### 26.4 Vie privée et limites

- Priorité aux entrées, parkings, couloirs et espaces communs ; aucune surveillance à l'intérieur des logements loués ni dans les espaces privés/intimes.
- Information/signalétique et conformité du dispositif à la charge du bailleur/exploitant.
- Conservation des enregistrements selon une durée minimale, documentée et paramétrable.
- Audio désactivé par défaut et soumis à une validation juridique distincte.
- Analyse IA comme assistance seulement ; aucune sanction automatique d'un locataire.
- Tarif du module NAXA SECURITY, installation logicielle, capacités supplémentaires et éventuelle souscription associée restent à définir ; ils ne sont pas intégrés par défaut dans l'abonnement LOYABLE.

**Limite technique connue [C] :** le fichier Android NAXA SECURITY audité précédemment ne démontrait qu'un écran socle. Cette décision décrit le produit cible ; elle ne prouve pas qu'une connexion caméra ou une passerelle fonctionnelle existe déjà. L'audit technique du module SECURITY, son API et sa matrice d'équipements compatibles sont des prérequis.

## 27. Service client LOYABLE inspiré de NAXA SERVICES

### 27.1 Orientation [V]

LOYABLE adopte une assistance structurée inspirée du modèle NAXA SERVICES, en réutilisant le support canonique FAMILLE-NAXA lorsque son contrat, ses droits et ses capacités sont compatibles. Il ne faut pas créer un helpdesk concurrent si le support NAXA peut être adapté.

### 27.2 Parcours d'assistance [P]

Depuis Profil/Assistance, le bailleur ou le membre autorisé peut :
- ouvrir un ticket ;
- sélectionner une catégorie (compte/abonnement, paiement, publication Marketplace, maintenance, prestataire, messagerie, sécurité, sauvegarde, incident technique) ;
- choisir une priorité suggérée ;
- décrire le problème et joindre des pièces ;
- consulter le statut, les réponses et l'historique ;
- répondre ou compléter le ticket ;
- demander une escalade.

Le service client dispose d'une file de traitement avec application LOYABLE, organisation, catégorie, priorité, canal, statut, SLA, responsable et historique. Les notes internes sont invisibles au client.

### 27.3 États, canaux et grille SLA [V — validée le 29 novembre 2026]

États proposés : open, triaged, assigned, waiting_customer, waiting_provider, escalated, resolved, closed, reopened.

Canaux : ticket intégré à LOYABLE comme canal de référence ; notification push lorsque disponible ; appel ou WhatsApp uniquement après activation effective du canal et selon les procédures du support. Un accusé automatique confirme la réception mais ne constitue pas la première réponse humaine.

**Proposition d'horaires du support :** lundi à vendredi, 08 h 00–18 h 00 ; samedi, 09 h 00–13 h 00 ; heure du Cameroun (Africa/Douala). Fermeture les dimanches et jours fériés. Aucun service humain 24 h/24 n'est promis à ce stade. Les tickets reçus hors horaires démarrent leur compteur au prochain créneau d'ouverture.

| Priorité | Cas typiques | Première réponse humaine | Mesure/contournement cible | Résolution cible |
|---|---|---:|---:|---:|
| P1 — Critique | Indisponibilité généralisée, suspicion de compromission/fuite, perte d'accès à un grand nombre de comptes, incident bloquant mettant en risque les données | ≤ 1 heure ouvrée | ≤ 4 heures ouvrées pour contenir ou proposer un contournement | ≤ 1 jour ouvré, selon cause et dépendances |
| P2 — Haute | Bailleur bloqué sur une fonction essentielle, renouvellement/paiement confirmé mais accès non rétabli, panne majeure isolée sans contournement | ≤ 4 heures ouvrées | ≤ 1 jour ouvré | ≤ 2 jours ouvrés |
| P3 — Normale | Fonction secondaire dégradée, anomalie limitée avec solution de contournement | ≤ 1 jour ouvré | Plan d'action communiqué | ≤ 5 jours ouvrés |
| P4 — Information / évolution | Question, demande d'aide, suggestion ou amélioration non bloquante | ≤ 2 jours ouvrés | Orientation ou inscription au backlog | Réponse/qualification ≤ 10 jours ouvrés ; livraison selon roadmap |

Règles de mesure proposées :
- la première réponse SLA est une réponse humaine qui qualifie le problème et indique la prochaine étape ; un simple accusé automatique ne compte pas ;
- les délais sont mesurés en heures ouvrées pendant les horaires publiés, pas en heures calendaires ;
- le compteur est suspendu lorsque le support attend une information du client ou une action d'un fournisseur externe, d'un opérateur télécom ou du fabricant du matériel ;
- les délais de résolution sont des objectifs de service, non une garantie absolue tant que l'équipe, l'astreinte, les fournisseurs et les canaux ne sont pas contractuellement dimensionnés ;
- les incidents P1 reçus hors horaires sont pris en charge à la prochaine ouverture ; une astreinte 24/7 nécessiterait une décision et un budget séparés.

Cette grille est **validée par le propriétaire le 29 novembre 2026** comme objectif de service LOYABLE. Activation contractuelle après qualification des capacités opérationnelles du Support/CSO ; aucun service 24/7 promis.

### 27.4 Frontières et confidentialité

Le CSO ne reçoit pas un accès général au compte, aux contrats ou aux flux vidéo. Un accès exceptionnel à un dossier doit être limité dans le temps, justifié, approuvé si nécessaire et journalisé. Le ticket de support et la conversation avec un prestataire sont deux objets distincts.

**État constaté [C] :** le rapport de construction NAXA SERVICES décrit une assistance qui permet de créer et consulter des demandes conservées localement ; il précise qu'elle n'est pas un Livechat connecté et ne démontre ni appel audio/vidéo ni partage d'écran. Le cahier reprend donc un modèle cible, pas une fonction existante certifiée.

## 28. Sauvegarde Google Drive gérée par le client et continuité de session NAXA

### 28.1 Principe [V]

Chaque client/bailleur connecte son propre compte Google Drive depuis **Profil → Sauvegarde** dans LOYABLE. Il conserve ses archives dans son espace Google Drive et peut lui-même déclencher une sauvegarde et restaurer ses données depuis l'application. LOYABLE ne doit pas obliger le client à transmettre ses archives à NAXA par e-mail ni à confier à un opérateur le choix de ses sauvegardes personnelles.

Les sauvegardes d'exploitation de l'infrastructure centrale restent une responsabilité distincte de NAXA pour la continuité du service ; elles ne remplacent pas la sauvegarde personnelle du client et ne donnent pas à NAXA le contrôle du Drive personnel.

### 28.2 Connexion Google Drive depuis Profil [V]

- connexion/déconnexion du compte Google Drive depuis Profil ;
- consentement OAuth explicite et portée d'accès minimale nécessaire à la création et à la lecture des archives LOYABLE ;
- affichage du compte connecté, de l'état de connexion, de la dernière sauvegarde, du résultat et des erreurs ;
- dossier ou espace dédié aux sauvegardes LOYABLE dans le Drive du client ;
- possibilité de lancer « Sauvegarder maintenant » ; une planification automatique peut être proposée dans Profil avec fréquence sélectionnable, à finaliser en conception ;
- notification en cas d'échec, de quota insuffisant, d'autorisation révoquée ou de sauvegarde ancienne ;
- le client peut retirer l'accès Drive à tout moment ; l'application indique alors qu'une nouvelle sauvegarde/restauration requiert une reconnexion.

### 28.3 Contenu et intégrité de l'archive

Dans les limites des droits du compte, l'archive comprend les données LOYABLE du client, les dossiers immobiliers et locataires, contrats, reçus/quittances et pièces jointes auxquels son compte a droit, avec :
- identifiant du propriétaire et périmètre de l'organisation ;
- date/heure de génération, version de l'application et version du schéma ;
- manifeste des fichiers, tailles et empreintes d'intégrité ;
- chiffrement de l'archive avant transfert vers Google Drive ;
- format de sauvegarde versionné et documenté.

Ne jamais exporter les mots de passe, jetons d'accès/refresh, secrets serveur, clés privées, secrets fournisseur ou données d'autres organisations. Les identifiants de caméra et secrets NAXA SECURITY ne sont pas inclus dans la sauvegarde métier LOYABLE.

Le client reste responsable de son compte Google, de son quota Drive et de la conservation de ses archives. Gmail n'est pas utilisé comme stockage de sauvegarde.

### 28.4 Restauration déclenchée par le client [V]

Depuis Profil → Sauvegarde → Restaurer, le client choisit une archive disponible dans son Drive. Avant toute opération, LOYABLE :
- vérifie la provenance, l'organisation, la version et l'intégrité de l'archive ;
- présente un aperçu des données et pièces qui seront restaurées ;
- signale les incompatibilités et les conflits avec les données actuellement synchronisées ;
- crée un point de sauvegarde de sécurité de l'état courant lorsque cela est possible ;
- demande une confirmation explicite ;
- journalise l'auteur, la date, l'archive source, le périmètre et le résultat.

La restauration ne doit jamais écraser silencieusement des transactions serveur plus récentes, ni transférer les données d'un bailleur vers un autre. Le client réalise lui-même l'action dans l'application ; le Support NAXA n'a pas à restaurer son Drive à sa place. Les conflits nécessitant une décision sont présentés au client ou bloqués en sécurité.

### 28.5 Sauvegardes centrales NAXA — périmètre distinct [C/P]

NAXA conserve une stratégie interne de sauvegarde et de reprise après sinistre des services centraux, chiffrée, séparée de l'environnement principal et testée. Elle est opérée par NAXA et ne modifie pas la propriété du Drive personnel du client. Les fréquences, rétention, RPO/RTO et procédures d'exploitation restent à formaliser dans le plan de continuité central.

### 28.6 Sauvegarde et restauration de session — modèle NAXA [V/P]

La persistance et la reprise de session LOYABLE reprennent le modèle déjà prévu dans NAXA, après vérification des composants et contrats réellement réutilisables. La session est gérée par le mécanisme d'authentification sécurisé de l'application ; les jetons et secrets restent dans le stockage sécurisé prévu à cet effet et ne sont jamais inclus dans une archive Google Drive. Une session expirée, révoquée ou jugée invalide nécessite une nouvelle authentification selon le parcours prévu.

La « sauvegarde de session » ne doit donc pas être confondue avec la sauvegarde des données métier du bailleur. La mise en œuvre doit être auditée et testée sur changement d'appareil, réinstallation, déconnexion, expiration, révocation et compte suspendu.

## 29. Exigences et critères de recette additionnels

| ID | Priorité | Exigence | Critère de recette |
|---|---|---|---|
| SUB-001 | P0 | Abonnement unique dynamique au nombre de chambres | Une souscription et une quantité versionnée par bailleur |
| SUB-002 | P0 | Montant de référence | Total = chambres facturables × 1 000 FCFA, hors règle tarifaire versionnée |
| SUB-003 | P0 | Rappel 72 heures avant expiration | Une notification idempotente à H−72 |
| SUB-004 | P0 | Verrouillage bailleur à échéance non payée | API métier refusée à la date/heure serveur |
| SUB-005 | P0 | Paiement pending ne déverrouille pas | Accès suspendu jusqu'au succès vérifié |
| SUB-006 | P0 | Parcours restreint de renouvellement | Paiement possible sans accès au dossier métier |
| MKT-001 | P0 | Masquer annonces liées à abonnement expiré | Non visibles en recherche, lien direct, endpoint et index |
| MKT-002 | P0 | Réactiver annonces après paiement confirmé | Seulement annonces encore éligibles, sans recréation |
| REF-001 | P1 | Code/lien/QR de parrainage LOYABLE | Attribution unique ; activé si bailleur actif et désactivé si inactif/expiré/suspendu |
| REF-002 | P1 | Qualifier sur premier paiement confirmé | Essai/pending/remboursé exclus |
| REF-003 | P1 | Récompenses cumulatives par seuil | Pas de doublon, état et ledger vérifiables |
| PROV-001 | P0 | Liste de missions prestataires | Flux réservé à Réparation/Menuiserie et alimenté uniquement après publication volontaire du bailleur |
| PROV-002 | P0 | Filtres catégorie et ville | Résultats correspondent aux filtres |
| PROV-003 | P0 | Filtre proximité | Distance calculée uniquement avec coordonnées fiables et consenties |
| PROV-004 | P0 | Confidentialité avant affectation | Pas d'adresse exacte ni de données locataire |
| MSG-001 | P0 | Messagerie bailleur-prestataire | Conversation isolée par demande/mission |
| MSG-002 | P0 | États de message fiables | Envoyé/reçu/lu non confondus |
| MSG-003 | P0 | Contrôle des pièces jointes | Fichier privé, droits et lien temporaire |
| SEC-001 | P1 | Raccordement au module NAXA SECURITY | Le bailleur connecte son matériel et voit les caméras compatibles autorisées de ses sites |
| SEC-002 | P1 | Accès vidéo audité | Chaque lecture/export est autorisé et journalisé |
| SEC-003 | P1 | Traitement local/hybride évaluable | Flux et stockage documentés, pas de fuite publique |
| CS-001 | P1 | Tickets support LOYABLE | Ticket, catégorie, priorité, statut, SLA et historique |
| CS-002 | P1 | Réutilisation CSO contrôlée | Accès limité à l'organisation et au ticket autorisé |
| TEN-001 | P0 | Dépôt du contrat depuis le dossier bailleur | Photo(s) et PDF acceptés, document lié au bail/locataire |
| TEN-002 | P0 | Accès au contrat par le locataire | Seul le locataire concerné et les rôles autorisés peuvent consulter/télécharger |
| TEN-003 | P0 | Continuité locataire pendant suspension bailleur | Dossier propre consultable ; demande maintenance créée et mise en attente de réactivation |
| REF-004 | P1 | Récompense par seuil de trois filleuls payants | Un seul mois crédité par seuil atteint, sans double attribution |
| PROV-005 | P0 | Pas de diffusion automatique | Une mission n'apparaît qu'après action explicite « Publier aux prestataires » |
| SEC-004 | P1 | Accès aux caméras par site/zone | Contrôle des rôles, journaux de consultation et aucun flux public |
| AUTH-001 | P0 | Parcours d'authentification de référence NAXA SERVICES | Connexion, récupération et routage par profil testés sans fusion des comptes |
| SES-001 | P0 | Persistance de session suivant le modèle NAXA | Expiration/révocation/suspension ne contourne pas les droits ; aucun jeton dans Drive |
| BAK-001 | P1 | Sauvegarde personnelle Google Drive | Compte connecté depuis Profil ; archive chiffrée/versionnée et intégrité vérifiée |
| BAK-002 | P1 | Restauration personnelle par le client | Aperçu, confirmation, provenance et intégrité vérifiées |
| BAK-003 | P1 | Anti-écrasement | Données serveur plus récentes protégées |
| BAK-004 | P1 | Séparation sauvegarde/session | Aucun jeton, secret caméra ou clé privée exporté vers le Drive |

## 30. Arbitrages et décisions restant à confirmer

Les points ci-dessous restent ouverts après intégration des validations du bailleur :

1. Définir la prise d'effet d'une variation du nombre de chambres facturables en cours de période (immédiate avec prorata ou prochain renouvellement).
2. Définir les rayons de proximité proposés et les villes couvertes ; le GPS reste facultatif.
3. Confirmer à quel moment la messagerie bailleur/prestataire s'ouvre : dès manifestation d'intérêt ou après sélection/affectation.
4. Définir la conservation, l'export et la suppression des messages et pièces de mission.
5. Inventorier les caméras, enregistreurs, marques et protocoles compatibles avec le module NAXA SECURITY ; réaliser des essais sur matériel.
6. Finaliser les durées de conservation vidéo, les conditions légales d'information et toute éventuelle activation audio (désactivée par défaut).
7. Valider la grille SLA proposée en section 27.3, les horaires, les niveaux de priorité et les moyens humains réellement disponibles.
8. Fixer le tarif éventuel du module NAXA SECURITY et son articulation commerciale avec l'abonnement LOYABLE.
9. Définir les fréquences et options de planification des sauvegardes Drive, les quotas, les formats/versionnements et la politique de conservation ; la connexion et la restauration restent pilotées par le client depuis Profil.
10. Auditer les composants NAXA de session et le parcours d'authentification NAXA SERVICES avant leur réutilisation dans LOYABLE.

**Décisions closes :** parrainage à trois filleuls payants confirmé ; code QR actif/inactif synchronisé à l'état du bailleur ; accès limité du locataire maintenu pendant la suspension du bailleur ; diffusion automatique des missions annulée, publication uniquement sur action volontaire ; dépôt du contrat bailleur par photo/PDF ; vidéosurveillance par le module NAXA SECURITY ; sauvegarde/restauration personnelle via Google Drive depuis Profil.

## 31. Statut de cette consolidation

- [V] Suspension de l'accès opérationnel du bailleur après expiration non payée.
- [V] Masquage des annonces Marketplace liées au bailleur suspendu et restauration après réabonnement confirmé.
- [V] Notification 72 heures avant l'expiration.
- [V] Maintien du principe d'abonnement LOYABLE dynamique déjà approuvé : 1 000 FCFA par chambre active/en gestion, une seule souscription par organisation ; accès complet historique révisé par l'arbitrage architectural §40, tarif Premium à arbitrer.
- [V] Ajout d'une messagerie bailleur/prestataire NAXA SERVICES.
- [V] Liste des missions côté prestataire par catégorie, avec filtres ville et proximité.
- [V] Inspiration des modèles NAXA SECURITY pour l'architecture de sécurité/vidéosurveillance, du modèle NAXA SERVICES pour le service client et des références Famille NAXA pour la sauvegarde.
- [V] Parrainage LOYABLE : un mois offert par groupe de trois bailleurs filleuls ayant payé leur premier abonnement ; QR/lien activé uniquement lorsque le bailleur parrain est actif.
- [V] Le locataire conserve son accès strict à son propre dossier, à ses documents et à la déclaration d'incident pendant la suspension du bailleur ; les nouvelles demandes attendent la réactivation pour être traitées.
- [V] Les missions ne sont pas diffusées automatiquement ; le bailleur choisit explicitement de les publier au tableau des prestataires.
- [V] Contrat téléversable dans chaque dossier locataire par photo(s) ou PDF.
- [V] Vidéosurveillance opérée par le module NAXA SECURITY, avec connexion du matériel du bailleur et accès aux caméras compatibles autorisées.
- [V] Sauvegarde et restauration métier déclenchées par le client depuis Profil au moyen de son propre Google Drive.
- [V/P] Persistance de session selon le modèle NAXA ; parcours d'authentification selon le modèle NAXA SERVICES, après audit des composants.
- [P] SLA du Support/CSO proposés en section 27.3 ; validation utilisateur en attente.
- [O] Les autres arbitrages listés à la section 30 restent à confirmer.
- [C] Le rapport NAXA SERVICES consulté indique que le Livechat distant et les sauvegardes Drive/restaurations ne sont pas démontrés comme opérationnels ; les modèles sont donc des références à adapter, pas des fonctionnalités réutilisables déjà certifiées.
- Aucune fonctionnalité n'est déclarée implémentée, testée, déployée ou en production par cette mise à jour documentaire.


## 32. Parcours d'authentification et gestion des sessions — référence NAXA SERVICES [V/P]

Le parcours d'authentification LOYABLE reprend le modèle d'expérience et les séquences métier déjà prévues dans NAXA SERVICES, après audit du flux exact et des composants disponibles : création/accès au compte selon le profil, vérification des informations requises, connexion, récupération d'accès, gestion des erreurs, chargement du contexte d'organisation et orientation vers l'espace autorisé.

Le parcours doit préserver les identités et périmètres propres à LOYABLE : bailleur/gestionnaire, locataire et personnel NAXA ne sont pas confondus ; les comptes NAXA SERVICES et LOYABLE ne sont pas fusionnés et aucun SSO/partage de mot de passe n'est implicite. Le rôle et l'accès à chaque bien sont vérifiés côté serveur, y compris à la reprise d'une session existante.

La persistance de session réutilise le modèle NAXA prévu à la section 28.6. Les secrets restent dans le stockage sécurisé du client ; une session expirée, invalide, révoquée ou associée à un compte suspendu ne contourne ni la réauthentification ni les droits d'abonnement.

La réutilisation est une décision d'orientation [V], mais l'implémentation exacte, les composants, les tests de sécurité et la compatibilité backend restent à auditer [P]. Le présent cahier ne déclare pas le parcours déjà intégré ou opérationnel.


## 33. Audit de capitalisation inter-applications — 29 novembre 2026 [C/P]

Cette section complète les sections 12, 20, 28 et 32 et le cahier historique LOYABLE (L1–L7, S1–S11). Elle prescrit la réutilisation prioritaire des composants compatibles, sans élargissement du périmètre produit. Les décisions LOYABLE récentes priment : aucun état des lieux, abonnement unique, référence 1 000 FCFA par chambre en gestion (droits Access/Premium révisés au §40, aucun prix Premium arrêté), trois filleuls payants pour un mois offert, déclaration locataire et validation bailleur, QR de parrainage conditionné à l'activité du parrain, accès locataire limité maintenu en suspension, missions volontaires réparation/menuiserie, aucune fusion implicite d'identités. Les modalités tarifaires non arbitrées, SLA §27.3, sauvegarde et autres points §30 restent ouverts. Ne pas reprendre les tarifs ou droits commerciaux des donneurs.

### 33.1 Provenance documentaire et hiérarchie

Audit documentaire ciblé, complété par l'inventaire statique de la passe du 26/11. Les arbres main Famille et NAXA lus sont respectivement a47c84956d25c67899ef83bc811b917b2cd066bd et c340b905fbb29ba412ad95b132cf91371f79605f. Les empreintes ci-dessous sont des blobs documentaires sauf mention de commit/arbre. Les documents très volumineux ont été examinés par titres, sections pertinentes et derniers relevés ; aucune prétention d'avoir lu tous les fichiers, PDF ou sources de toutes les branches. Une preuve rapportée par un donneur ne qualifie pas LOYABLE.

| Réf | Donneur / référence consultée | Empreinte ou repère |
|---|---|---|
| D01 | Famille main : 7 famille naxa/01-cahiers-des-charges/06-loyable.md ; docs/loyable/LOYABLE_CONTINUITE.md | 1bcad7fddabb18d026f679ddcd4e108720026b65 ; 7d8ab887c12d30695cecb153f3c9dc5866e1b819 |
| D02 | Famille main : docs/ARCHITECTURE_CIBLE.md ; docs/DECISIONS.md ; docs/CONTINUITE_FAMILLE_NAXA.md ; docs/audits/AUDIT_GLOBAL_SOURCES_NAXA_FAMILLE_ET_PRIORISATION_2026-11-20.md | f14c6da9a8415420c5f1e108b6e1f85a6d082b5c ; 6b085e424ff5d9b7e055d2e0e5709de7b2d3411c ; 61c89591148c4eeb4f1a621186c582458babe12c ; 55b2f663d63f70d6530449bd636099bd89a3cee0 |
| D03 | NAXA SERVICES work/naxa-services-completion-20261120 : docs/naxa-services/NAXA_SERVICES_CONTINUITY_2026-11-21.md | e1c7600e3bde4627465e343cc111797bd1a7d0c3 |
| D04 | ZIPPLE work/zipple-completion-20261126 : docs/apps/zipple/CONTINUITE_ZIPPLE.md ; main docs/apps/zipple/AUDIT_N0_ZIPPLE.md | 1d0b9703e0b493a71550e50b8298db1cdebf5ed6 ; e5838ff510d8a7881d3d9f424d84d7c6ea7f427a |
| D05 | GRILLAD work/grillad-foundation-20261127 : docs/grillad/GRILLAD_CONTINUITE.md | 07a8f00ad43258969bec19819e379fc544e8231e |
| D06 | BOOTIK work/bootik-n0-20261126 : docs/BOOTIK_AUDIT_TRANSVERSE_2026-11-27.md ; docs/BOOTIK_CONTINUITE.md ; main cahier historique | 345644c2e6768c249975f1581d80a970f4335bfc ; a01a08c6012fca50ce4d2d9381f72a669948230e |
| D07 | NAXA SECURITY work/naxa-security-completion-20261128 : docs/naxa-security/NAXA_SECURITY_CONTINUITE_2026-11-22.md | 038474825b1f00c7b5a885cc0283f2f8f99a19c3 |
| D08 | NAXA HOTEL main : 7 famille naxa/01-cahiers-des-charges/07-naxa-hotel.md (addenda inclus) | 0d931327a48791b18a06eb1aade401f307f02da6 |
| D09 | KIOSKO main : 7 famille naxa/01-cahiers-des-charges/01-kiosko-360.md | 282c45d27e37044f548fa25cf9e0a2568e37ca58 |
| D10 | COTIZ main : docs/cahiers-des-charges/COTIZ_360_V2_1.md | 93c552eed90c7ac34f03d4a763740217cf76612d |
| D11 | JOBLY : audit structurel rapporté dans D04, 12 fichiers, run 45783895660 ; archive non relue directement dans cette passe | inventaire/structure seulement, aucun import ni exécution |
| D12 | CAMPUS237 : apps/campus237/README.md (minimal) et références QR dans D02/D08 | a61982529f51437cfcdd80ca9b78a13396be4b9c ; pas de preuve de code métier |
| D13 | WideMeet work/widemeet-integration-b1-b6-20261127 : docs/widemeet/CONTINUITE_INTEGRATION_B1_B6.md | 86b99703e4b52ff4e0684db6484ee813e759a75c |
| D14 | NAXA main : docs/ASSISTANCE_CLIENT_NAXA.md ; docs/SAUVEGARDES_INDEPENDANTES.md ; docs/ARCHITECTURE_PAIEMENT_PILOTE.md | a5fd0e3f3eeb8ea28e7dd8a67b6c2b92f7f4e949 ; 08044527a4ec9f242f5d45afa6c20bbf7f48dd8e ; 596ec7d9b3efdf2cab21b4cdfdcaafd021b79300 |
| D15 | NAXA main : docs/audits/AUDIT_MARKETPLACE_FRAICHEUR_STOCK_48H.md ; docs/GEOLOCALISATION_NATIONALE_LIVRAISON.md ; docs/CAHIER_DES_CHARGES_MULTICOMPTE.md | 51a50a168e2952bb94f79ed456968e50cb649051 ; 2d41bfc4111840fba4d2886357a03f7c74aed243 ; ca79cc03b526f9d5dc5cd2477e6dc8de0923d638 |
| D16 | NAXA main : docs/architecture/RAPPORTS_BI_IA_NAXA.md ; docs/CONTINUITE_IA_NAXA.md ; docs/security/PHASE8_ACCES_VIDEO_WEBRTC.md | a4d2e9300a53cb3e5cb3f91dc17deeb785ad4275 ; 9bc27b6a7cbbca9ebfe6f5a4edd9b5dd8dfc1b77 ; e0c07c6a496345532743d132932a7d8fe4e99b70 |
| D17 | NAXA main : docs/E2E_CONTINUITE.md ; docs/recettes/RECETTES_E2E_BULK_TRANSVERSALES_GO_LIVE.md | 5950bbe071468c74b114a05645daf750cbae6df4 ; 61532a515fd4417f7f81ae814769ae1cb0daea96 |
| D18 | Famille main : docs/audits/AUDIT_COMPATIBILITE_BACKEND_COMMUN.md | 929bdd083ab8df5b7171162443115997cca4657f ; ancien référentiel backend, à réconcilier avec inventaire réel récent D04 |

### 33.2 Matrice de réutilisation obligatoire

R = extraire/adapter une brique générique identifiée, pas copier tout un écran métier ; I = interconnexion au service propriétaire ; P = modèle documentaire/candidat à qualifier, pas de code certifié ; N = logique LOYABLE à construire. La colonne « reste » définit la différence métier et la recette de sortie. Chaque ligne couvre une exigence existante, non une extension de chantier.

| ID | Exigence LOYABLE | Donneur prioritaire / composant ou référence | Mode | Reste spécifique et preuve de sortie |
|---|---|---|---|---|
| CAP-01 | S1/§32 inscription, connexion, récupération interne | NAXA SERVICES AuthApi, ExperienceScreens ; ZIPPLE ZippleAuth ; D03/D04 | R | Identité LOYABLE, rôles, CGU/PC versionnées, refus et récupération sans OTP/email ; aucun essai GRILLAD importé |
| CAP-02 | §28.6 session, rester connecté, révocation | NAXA AuthRepository.restoreSession ; NAXA SERVICES auth/SessionVault ; ZIPPLE session.mjs | R | Jetons propres, expiration, rotation, logout, reprise après interruption, suspension ; pas de jeton Drive |
| CAP-03 | PIN local et biométrie | NAXA SERVICES LocalAccessPin ; ZIPPLE LocalAccessPin, ZippleBiometricPolicy | R | Keystore isolé, verrouillage, test appareil distinct de simulation |
| CAP-04 | S6/L7 organisations, biens, collaborateurs | NAXA SERVICES multi-entités ; NAXA multicompte D15 ; ZIPPLE Scope | R+N | Droits par organisation/propriétaire/immeuble/poste ; invitation et délégation vérifiées, aucun accès transversal |
| CAP-05 | S11 thème, onboarding, profil, langues et apparence | packages/design-system ; NAXA SERVICES ExperienceScreens, Preferences ; GRILLAD D05 | R | Nunito, LOYABLE bleu #002C98/orange #FD6213, mode clair/sombre ; FR/EN et Fulfulde selon référentiel famille ; aucun branding donneur |
| CAP-06 | Android natif, Web responsive/PWA | ZIPPLE Compose, React/Vite, manifest, SW ; Famille core-android/core-web | R | Pas de WebView métier ; parité fonctionnelle, écrans adaptatifs, tests navigateur/appareil |
| CAP-07 | S2 file hors connexion et reprise | NAXA SERVICES OfflineQueue, LocalErpStore, NaxaServicesSyncWork, PeerSyncApplier ; ZIPPLE outbox.ts/ZippleSyncWorker | R | Room/IndexedDB, idempotence, conflits, reçus et isolation ; aucun faux succès financier hors ligne |
| CAP-08 | S4 notifications locales et distantes | Famille BriefingScheduler, BriefingWorker, NotificationChannels ; NS FirebasePushClient, NotificationInboxContent | R | Rappels loyers, bail, maintenance, H−72 ; consentement, déduplication et droits ; FCM réel séparé |
| CAP-09 | S5/§6 briefings et WhatsApp | core-web safeMessage.js ; NAXA SERVICES rappels et briefings | R | Messages gradués, journal, consentement, déclenchement conforme, pas de promesse envoi automatique |
| CAP-10 | L1 patrimoine, immeubles et logements | NAXA SERVICES multi-sites ; NAXA HOTEL inventaire chambres/occupation D08 | R+P+N | Modèle biens/logements, disponibilité longue durée, photos ; aucune réservation concurrente non autorisée |
| CAP-11 | L1 fiches locataires | NAXA SERVICES CRM ; ZIPPLE agenda CRM ; BOOTIK tiers et agenda D06 | R+N | Historique locataire privé, téléphone, personne à joindre, recherche, rattachement bail ; pas de conservation de CNI par défaut |
| CAP-12 | L2/§22.8 contrats et dépôt photo/PDF | NAXA pièces jointes/support et documents D14 ; NS gestion documentaire | R+N | Version immuable, accès par bail/locataire, Storage privé, test MIME, taille, révocation, téléchargement ; aucun état des lieux |
| CAP-13 | L2 échéances, loyers, paiement partiel, avances | COTIZ échéanciers/cotisations D10 ; BOOTIK ardoise/dette D06 ; NS facturation | R+P+N | Calendrier périodique, allocations exactes, soldes, avances, renouvellement, fin de bail ; pas de cotisation ni taux d'intérêt importé |
| CAP-14 | L2/§3 continuité déclaration et validation loyer | NAXA paiement USSD/SMS D14 ; KIOSKO moteur SMS D09 ; GRILLAD caisse déclarative D05 | R+P+N | Preuve ou déclaration ne valide pas automatiquement ; confirmation du bailleur, anti-rejeu ; aucun PIN/OTP ni collecte de fonds locatifs |
| CAP-15 | L3 reçus/quittances PDF | NS ManagementModules : writeReceiptPdf, receiptPdfBytes, impression ; ZIPPLE PDF/WhatsApp D04 | R+N | Reçu après encaissement confirmé, quittance uniquement période soldée, numérotation, identités et montants exacts, mentions légales à valider ; arbitrage 29/11 : reçu PDF joint à l’email après confirmation, signature L’équipe NAXA et logo NAXA, bandeau ne pas répondre, envoi manuel possible |
| CAP-16 | L3 relances impayés | NS RecurringChargeReminderWorker ; ZIPPLE agenda CRM ; BOOTIK relances | R+N | Rappels gradués, journal, approbation bailleur des messages sensibles, aucune mise en demeure automatique ; arbitrage 29/11 : mail NAXA automatique et manuel, wa.me sans signature NAXA, notification bailleur avec statut réel |
| CAP-17 | L4 charges, dépenses, devis, travaux | NS ManagementModules, WorkOrdersContent et accounting ; BOOTIK achats/dettes ; ZIPPLE finance | R+N | Imputation bien/immeuble, refacturation autorisée, séparation devis/dépense réelle, pièces et rapprochement |
| CAP-18 | L5 cautions uniquement | COTIZ garanties/registres D10 (modèle documentaire) ; NS finance | P+N | Caution reçue/retenue/restituée, justification et séparation du revenu ; aucun état des lieux ni service de garantie |
| CAP-19 | L6 impayés, occupation, rentabilité, objectifs | NS PerformanceEngine, ObjectivesContent ; NAXA BI D16 ; BOOTIK finance | R+N | Attendu/encaissé/retard, vacance, charges, trésorerie, revenu net ; période calendaire Douala et rapprochement des agrégats |
| CAP-20 | S7/L6 comptabilité et export comptable | NAXA BI/compta ; NS accounting ; ZIPPLE finance et BOOTIK | R+N | Plan adapté au métier, SYSCOHADA/TVA si applicable, export privé temporaire, pas de certification fiscale présumée |
| CAP-21 | L7 multi-propriétaires, commission de gestion | NS multi-entités ; BOOTIK compte mère/RH commissions D06 | R+N | Rapport par propriétaire, calcul commission autorisée et séparation des fonds ; pas de formule commerciale inventée |
| CAP-22 | Calendrier et échéances de bail | NS rappels ; ZIPPLE agenda ; NAXA HOTEL réservation D08 | R+P+N | Vues jour/mois, événements et conflits, préavis et fin de bail ; règle révision loyer soumise à validation |
| CAP-23 | Espace locataire QR/lien universel | ZIPPLE QR client et tests offline ; NAXA SECURITY QR D07 ; NAXA HOTEL portail QR D08 | R+P+N | QR/lien universels, compte personnel permanent, rattachements bailleur/site acceptés et révocables ; refus accès tiers, maintien limité pendant suspension |
| CAP-24 | Marketplace immobilier public | NAXA marketplace D15 ; BOOTIK catalogue ; NAXA HOTEL distribution D08 | R+N | Annonces, filtres, photos, recherche, disponibilité et visibilité ; ne pas importer panier pharmacie, stock ou tarif hôtelier |
| CAP-25 | Publication personnel NAXA et non-partenaires | NAXA administration multicompte D15 ; JOBLY adminWorkspaceCatalog/adminAnalytics360 D11 | R+P+N | Droits publication, tarifs externes §6 continuité, durée, validation et audit ; aucun accès au dossier locataire |
| CAP-26 | Géolocalisation biens/prestataires | NAXA référentiel localités D15 ; NS localisation ; ZIPPLE filtres | R+N | Ville/quartier, distance approximative, GPS facultatif pour recherche ; adresse exacte non exposée avant autorisation |
| CAP-27 | §5–11 centre de maintenance | NS WorkOrdersContent, ActivityWorkflowCatalog, gestion et devis ; SECURITY incidents/maintenance D07 | R+N | Signalement, triage, affectation, devis, intervention, contrôle, clôture ; test transitions, preuve, droits et imputation |
| CAP-28 | §24 missions prestataires | NAXA SERVICES catalogue activités Réparation/Menuiserie ; NAXA recherche géographique D15 | I+N | Accord et contrat API, mission volontaire, recherche par ville/catégorie/distance, sélection explicite ; pas de diffusion automatique |
| CAP-29 | §25 messagerie de mission | NAXA tickets/messages Realtime et pièces jointes D14 ; WideMeet communication D13 | R+N | Conversation par mission autorisée, statuts délivré/lu réels, révocation, pièces privées ; distincte du support |
| CAP-30 | §26 caméras / NAXA SECURITY | SECURITY D07 ; NAXA ONVIF/gateway et route security/cameras/live-session D16 | I | Association explicite org/site/caméra, lecture autorisée, jetons temporaires, replay/alertes selon matériel ; qualification physique indispensable |
| CAP-31 | §22 abonnement et paiement abonnement | NS SubscriptionsContent, Edge auth/subscription_credit ; NAXA paiement professionnel D14 ; JOBLY billingCatalog/entitlements/paymentProviders D11 | R+P+N | 1000 FCFA × chambres en gestion ; intention distincte, paiement confirmé serveur, historique, pas de prorata/essai/forfait donneur |
| CAP-32 | §22 suspension, renouvellement, visibilité | NS entitlements ; ZIPPLE sessions et scope ; NAXA visibilité marketplace D15 | R+N | Verrou serveur, route renouvellement, cache invalidé, listings masqués/republier uniquement éligibles ; locataire conserve droits limités |
| CAP-33 | §23 parrainage | NS ReferralScreen et Edge referrals ; JOBLY facturation seulement | R+N | Trois premiers paiements filleuls distincts, registre idempotent, un mois non monétaire, QR parrain inactif pendant suspension, refus fraude |
| CAP-34 | §27 FAQ, tickets, Livechat | NS FAQ/LivechatContent ; NAXA NativeSupportRepository/NativeSupportRtcClient/NativeSupportScreen, D14 ; BOOTIK FAQ D06 | R+I | Support central séparé, ticket/réponse agent et droits app, appels/partage écran seulement qualifiés, SLA en attente |
| CAP-35 | §28 Google Drive personnel | NAXA sauvegardes indépendantes D14 (intégrité seulement) ; NS références sauvegarde D03 | P+N | OAuth Drive minimal, archives chiffrées/versionnées, pièces, preview, restauration utilisateur, contrôle scope/hash/conflits ; aucune preuve Drive transposable |
| CAP-36 | §5 IA locative et assistant | NS PerformanceEngine/AiInsightsContent ; packages/assistant/core-kotlin LocalInsights ; NAXA BI/IA D16 ; JOBLY ai-core D11 ; WideMeet IA D13 | R+P+N | Calculs déterministes, agrégats minimaux, assistant propose sans engager, aucune donnée sensible inutile, scénarios chiffrés |
| CAP-37 | Administration centrale, audit et permissions | NAXA admin/support D14/D15 ; ZIPPLE admin-console/MFA ; NS pont support/security ; WideMeet central D13 | R+I+N | Provisionnement explicite, portée LOYABLE, MFA opérateur, logs, aucune réutilisation de JWT tiers ni privilège global implicite |
| CAP-38 | S10 sécurité, signature et distribution | ZIPPLE tests PIN/scope/receipt et workflows ; GRILLAD Android/Firebase D05 ; NAXA D17 | R | Build APK/AAB signé, pas de secrets en dépôt, aucune publication automatique, preuve appareil et build distinctes |
| CAP-39 | RLS et contrats API inter-applications | Famille packages/contracts ; D18 ; NS scope ; ZIPPLE contrats ; SECURITY D07 | R+N | Vérifier backend effectif, app/org/site/role, GRANT/RPC allowlist, tests anon et inter-app ; aucun DDL historique importé tel quel |
| CAP-40 | Recettes globales et non-régression | NAXA D17 ; NS Replay ; ZIPPLE/GRILLAD/BOOTIK campagnes ; WideMeet D13 | R | Identifiants LOYABLE, fixtures synthétiques isolées, PostgreSQL réel, Chromium, Compose, test E2E trois surfaces ; preuve par SHA |

### 33.3 Ordre d'extraction et choix en cas de doublon

- NAXA SERVICES est le donneur primaire des parcours Android/auth, multi-entités, ERP, documents, parrainage, préférences et synchronisation. NAXA est prioritaire pour session, support RTC, paiements d'abonnement, géolocalisation, BI et sécurité avancée. ZIPPLE est prioritaire pour architecture Web/PWA, QR et recettes de parité.
- BOOTIK, GRILLAD, KIOSKO, COTIZ et NAXA HOTEL fournissent des patterns métiers spécialisés, jamais leur grille tarifaire, leur inventaire ou leurs règles de domaine. NAXA HOTEL est surtout une référence documentaire et un futur partenaire Marketplace ; CAMPUS237 ne présente ici qu'un README minimal. JOBLY apporte des candidats structurellement identifiés ; WideMeet des patterns communication/admin/recette. Aucun import de données réelles ni de branches entières.
- NAXA SECURITY est une dépendance propriétaire : ne pas dupliquer le moteur vidéo. La réussite rapportée du QR PostgreSQL/Chromium (46195331537) n'est pas une qualification de vidéo ou de matériel. NS §23.6 documente FAQ et pont candidat support/security ; ne pas annoncer le support distant ou le raccordement central comme acquis. BOOTIK 46193377285 rapporte 5/5 sur son candidat, ZIPPLE a des scénarios partiels et GRILLAD des parcours de recette distincts : aucun de ces résultats ne vaut preuve LOYABLE.
- Bibliothèques existantes à préférer après vérification : packages/core-kotlin, core-android, core-web, design-system, contracts, offline-web, assistant et billing-core. Ce dernier contient des forfaits historiques incompatibles avec la règle LOYABLE ; seule la logique neutre est extractible. Offline-web générique doit être renforcé par le scope de ZIPPLE.
- Le DDL historique D18 et les inventaires plus récents D04 ne concordent pas sur le projet cible et l'identité partagée. Avant toute migration, refaire l'inventaire réel des projets, DDL, RPC, Storage, RLS et permissions, fixer le backend LOYABLE avec identité distincte et contrats explicites. Aucune modification hébergée au titre de l'audit.

### 33.4 Plan de mise en œuvre / contrôles de sortie

N1 : CAP-01–06, 37 (socle), 39 (scope), 38 (build). N2 : CAP-31–33. N3 : CAP-07, 39 (sync/DDL). N4 : CAP-10–22. N5 : CAP-23–30. N6 : CAP-08–09, 34–37. N7 : CAP-40, sécurité, parité, restauration, tests négatifs et appareils physiques selon capacité. N8 : livraison autorisée. Les numéros ne constituent pas une autorisation de commencer N1 ou de déployer.

Pour chaque CAP, consigner donneur, branche, SHA, chemin/symbole exact, dépendances, licence/provenance interne, différences métier, adaptation, tests ciblés et résultat sur SHA LOYABLE ; préférer extraction limitée plutôt que copier un module monolithique. Marquer séparément documentaire, code inspecté, construit, test local, hébergé, physique et production. Le gate ne passe vert que si les preuves requises sont observées ; les réserves externes restent explicites.

### 33.5 Statut

40 lignes de capitalisation couvrent le socle historique, les modules L1–L7 et les addenda fonctionnels récents. N0 documentaire avancé, pas de clôture technique intégrale : aucun build, test LOYABLE, migration, import ni déploiement effectué. Réserves : logo original à inspecter visuellement, audit source JOBLY complet, SLA à valider, compatibilité backend actuelle, appareils et services réels ; conserver les arbitrages §30. Cette matrice est une prescription de conception, pas une attestation de compatibilité ou d'achèvement.


## 34. Qualification complémentaire N0 — logo, socle hébergé et contraintes de reprise (29 novembre 2026) [C/P]

### 34.1 Identité visuelle — inspection directe [C]

Fichiers `7 famille naxa/Logo/Loyer.jpg` et `7 famille naxa/Les logos/Les logos/Loyer.jpg` récupérés en base64, mêmes blobs Git c68a550b9b4bd52538975152b05fd55d4a0b180e. Image JPEG inspectée visuellement : maison bleue arrondie, disque orange, contour et traits blancs, nom Loyable bleu arrondi sous le symbole, fond blanc. En-tête JPEG décodé : 1920 × 1280 px, 205774 octets. Conserver le dessin, les proportions et le mot-symbole. Ne pas le remplacer par une icône générique ni par la marque NAXA. Inspection du logo source acquise ; vectorisation fidèle, icônes adaptatives Android et PWA 192/512/maskable, transparence éventuelle, écran de démarrage et rendus sur appareils à produire et qualifier. Pas de fichier graphique modifié durant cette passe.

### 34.2 Charte et contraste — correction objective [C/P]

Ratios calculés par luminance relative sRGB selon le même algorithme que packages/design-system/src/contrast.js (blob b63af4c132e28e68c5dccdec5401ac58e007c538). Palette historique conservée ; texte courant seuil 4,5:1, grand texte et éléments non textuels pertinents seuil 3:1. Valeurs arrondies à deux décimales.

| Texte | Fond | Ratio | Usage texte courant |
|---|---|---:|---|
| #FFFFFF | #002C98 | 11,58 | Autorisé |
| #FFFFFF | #FD6213 | 3,03 | Refusé |
| #002C98 | #FD6213 | 3,82 | Refusé |
| #111B3D | #FD6213 | 5,56 | Autorisé |
| #C94A06 | #FFFFFF | 4,70 | Autorisé |
| #C94A06 | #E8EEFC | 4,05 | Refusé |
| #111B3D | #E8EEFC | 14,48 | Autorisé |
| #FFFFFF | #0A1650 | 16,89 | Autorisé |
| #FFFFFF | #14286E | 13,48 | Autorisé |
| #FFFFFF | #197A33 | 5,42 | Autorisé |
| #FFFFFF | #C62828 | 5,62 | Autorisé |
| #FFFFFF | #8F5400 | 6,11 | Autorisé |

Sur orange utiliser le texte #111B3D, pas le bleu marque pour le texte courant. L'orange foncé reste réservé aux fonds suffisamment contrastés ; sur fond #E8EEFC choisir un texte foncé. Ne pas modifier les couleurs du logo. Les statuts combinent icône, libellé et couleur. Thème Nunito embarqué, clair/sombre, motion réduite, cibles tactiles Android 48 dp, tailles de police à 130 %, tests responsive et contraste par écran. Calcul effectué sur les tokens, non sur les écrans non construits.

### 34.3 Vérification hébergée en lecture seule [C]

Projet FAMILLE-NAXA idupfjbkwjcavyisxteo (PostgreSQL 17, ACTIVE_HEALTHY), projet NAXA ykgjfindlgseegmznaog (PostgreSQL 17, ACTIVE_HEALTHY). Requêtes catalogue pg_class/pg_namespace et métadonnées de fonctions, aucun enregistrement métier lu, aucune mutation. Inventaire hors schémas système/auth/storage/etc. Le schéma famille_core existe désormais, contrairement aux relevés historiques D04/D18. Résultats regroupés selon schéma et préfixes :

| Domaine | Tables | RLS activée | SELECT anon | SELECT authenticated |
|---|---:|---:|---:|---:|
| famille_core | 22 | 22 | 0 | 0 |
| famille_private | 6 | 6 | 0 | 0 |
| ns_* public et ns_private | 99 | 99 | 0 | 60 |
| grillad_private | 59 | 59 | 0 | 0 |
| security public | 7 | 7 | 0 | 7 |
| wm_* public | 47 | 47 | 0 | 0 |
| zp_* public | 10 | 10 | 0 | 0 |
| Total | 250 | 250 | 0 | 67 |

Aucune table dédiée LOYABLE identifiée par nom/schéma/préfixes ly_/loyable_ ; cela ne permet pas de déduire l'absence d'une configuration LOYABLE dans les registres communs. NAXA historique : 37 tables publiques, 37 RLS activées, 9 SELECT anon et 36 SELECT authenticated ; pas d'évaluation de leur contenu ou de leurs politiques. Douze Edge Functions actives dans Famille (5 NAXA SERVICES, zipple-n1, 4 WideMeet, 2 GRILLAD) ; aucune fonction LOYABLE identifiée. RLS activée et absence de SELECT direct ne prouvent pas l'absence de fuite par RPC, vue, Storage ou service-role.

Socle réellement présent : applications, app_installations, app_versions, identities, organizations, organization_apps, memberships, locations, role_catalog, role_assignments, devices, client_app_access, plans, subscriptions, payment_intents, payment_matches, payment_parser_rules, sync_receipts, notification_preferences, notifications, support_tickets, audit_events. Les six tables famille_private sont account_app_access, account_audit_log, account_devices, account_invites, login_guard, recovery_requests. payment_matches et les six tables privées ont zéro policy au relevé ; aucun SELECT anon/authenticated sur ces tables. Ne pas ajouter de policy par réflexe : examiner d'abord leur accès serveur prévu et leurs ACL/RPC.

Choix d'architecture candidat : privilégier FAMILLE-NAXA pour LOYABLE et examiner en priorité le socle effectivement présent, plutôt que recréer toutes les entités transversales. Cette décision technique n'autorise aucun DDL ni couplage implicite d'identités. Gate suivant : vérifier colonnes, contraintes uniques/composites, FK, API exposée, grants de schéma/table/fonction, policies, sessions révocables, droits admin et Storage ; tests de non-régression des autres applications. Ne pas appliquer le DDL historique D18 ni transmettre un JWT d'une autre solution en présumant sa validité. Les ressources LOYABLE spécifiques restent à construire si absence confirmée. Aucune qualification hébergée positive LOYABLE effectuée.

### 34.4 Écarts du socle Android/Web réellement lu [C]

| Fichier | Constat | Correction requise au gate N1/N3 |
|---|---|---|
| apps/android/loyable/build.gradle.kts (212b9df0e5b855828176cfafec1b140491bc8d30) | Kotlin/Compose, Java 17, API 26–35, Room 2.6.1 et core-android présents ; version 0.1.0 | Préserver la baseline, ajouter les dépendances réellement requises après audit, compiler et instrumenter |
| apps/web/loyable/package.json (0928422ec45be3a6abd9deb7fcba907a059624a2) | React 18, Vite 5, TypeScript, contracts, design-system ; scripts build/dev seulement | Navigation et modules métier responsive, recettes et dépendances ciblées |
| apps/web/loyable/manifest.webmanifest (3535168746b8653ce91ea9ade69453b8223ff4f2) | theme_color #174c3c générique ; pas d'icônes déclarées | #002C98, icônes LOYABLE, scope/id/start_url cohérents, test installation |
| apps/web/loyable/public/sw.js (54e1fe352f4c3a7e0042e78aad87bb9a86dea670) | Cache famille-shell-v1 générique, suppression de tous caches autres au activate, fallback HTML pour assets, navigation hors connexion non interceptée | Namespace/version propres, nettoyage limité, fallback par type, aucun cache API privé/token ; test mise à jour et navigation hors ligne |
| packages/contracts/src/index.ts (ebc8ab06bdc6cd455408368418d532efdf9db546) | AppId loyable présent, SyncEnvelope générique ; DomainKind ne distingue pas bail, quittance ou maintenance | Contrats LOYABLE dédiés et extension compatible ; refus des conflits financiers silencieux, aucun changement global sans tests |

Les constats sont statiques : pas de build ni de test navigateur exécuté sur LOYABLE pendant cette passe. Ne pas déclarer la PWA installable hors connexion sur la seule présence du manifest et du service worker.

### 34.5 Matrice de permissions de conception [P]

Le tableau affine §9 sans attribuer de droits commerciaux supplémentaires. Toute autorisation non spécifiée est refusée ; les droits effectifs sont vérifiés serveur, par bien et par organisation. Le personnel NAXA ne reçoit pas automatiquement les données privées du bailleur.

| Capacité | Bailleur actif | Gestionnaire habilité | Concierge habilité | Locataire | Prestataire | Personnel NAXA |
|---|---|---|---|---|---|---|
| Patrimoine et locataires | Gestion propre | Selon affectation | Données minimales nécessaires | Son dossier seulement | Non | Non par défaut |
| Contrat photo/PDF | Déposer/versionner | Si délégation | Non par défaut | Lire son contrat | Non | Non par défaut |
| Paiement loyer | Confirmer et tracer | Si délégation financière | Non par défaut | Déclarer/consulter le sien | Non | Non par défaut |
| Maintenance | Gérer/assigner/approuver | Selon délégation | Signaler/exécuter affecté | Signaler/consulter le sien | Mission autorisée | Support uniquement |
| Marketplace publique | Publier biens éligibles | Si délégation | Non | Consulter public | Consulter public | Publication externe selon rôle |
| Caméras | Selon droits SECURITY | Selon zone et droits SECURITY | Selon zone et droits SECURITY | Non par défaut | Non | Non par défaut |
| Abonnement, parrainage, Drive | Propriétaire habilité | Non sauf délégation explicite prévue | Non | Non | Non | Gestion commerciale limitée, jamais Drive |
| Support | Son ticket | Son ticket autorisé | Son ticket autorisé | Son ticket | Son ticket | Agent affecté et rôle support |

Pendant suspension : fonctions opérationnelles bailleur/gestionnaire bloquées, renouvellement accessible ; données non supprimées ; listings publics du bailleur masqués ; QR de parrainage inactif ; locataire conserve lecture propre et nouvelle déclaration de maintenance en attente, sans attribution ni engagement de dépense. Toute action sensible est revérifiée même si le client détient un ancien cache/session. Portée détaillée des délégations à confirmer sans élargir les décisions existantes.

### 34.6 Registre des recettes discriminantes N0/N1/N2

| ID | Contrôle à exécuter | Preuve exigée |
|---|---|---|
| Q01 | Logo original et copies | Inspection directe et empreinte égale : acquis |
| Q02 | Contrastes tokens | Calcul de 12 couples : acquis ; rendus réels à N1 |
| Q03 | Inventaire backend | Catalogue et fonctions lus : acquis |
| Q04 | Compatibilité auth/identités/permissions | DDL/ACL/RPC réels et tests négatifs inter-app ; à faire |
| Q05 | Isolation de deux bailleurs, deux sites et locataires | Accès croisés refusés Android/Web/API/Storage |
| Q06 | Suspension et QR | Rejet opérationnel serveur, accès limité locataire, listing masqué |
| Q07 | Facturation par chambre | Quantité entière, montant exact, paiement vérifié, snapshot et idempotence |
| Q08 | Parrainage | Trois filleuls payants distincts, une récompense, rejets doublon/auto/fraude |
| Q09 | PWA installée et offline | Manifest/icônes, navigation offline, cache privé absent, mise à jour sans collision |
| Q10 | Session native/Web | Révocation et expiration, récupération interne, aucune fuite de secret |
| Q11 | JOBLY | Inventaire historique et 12 fichiers inspectés structurellement selon D04 ; archive directe toujours vide en base64 dans cette passe |
| Q12 | SLA support | Validation propriétaire de §27.3 non reçue |
| Q13 | Drive/SECURITY | Restauration réelle et tests équipement compatibles, gates métier distincts |

Statut : inspection logo et contrôle de palette acquis ; inventaire backend actualisé acquis, compatibilité fonctionnelle non démontrée ; N0 non intégralement vert. Aucun import de code, modification métier, migration, test CI ou déploiement durant cette passe. Les réserves SLA, audit JOBLY complet et vérification des contrats d'accès réels restent ouvertes. Ne pas confondre contrôles de métadonnées et recette applicative. Les éléments déjà qualifiés ne doivent pas être rejoués sans motif de régression.


## 35. Fermeture des réserves N0 — qualification des accès et SLA (29 novembre 2026) [P/C]

### 35.1 Contrat d'accès isolé
Banc `docs/loyable/qualification/backend-isolation.sql`, repris de la méthode ZIPPLE PostgreSQL 17, rôles sans connexion, fixtures synthétiques et transaction rollback. Vérifie RLS et ACL pour deux bailleurs, gestionnaire d'un seul site, locataire d'un bailleur expiré, session révoquée, membership révoqué, session d'une autre application, sujet ne correspondant pas à la session, accès anonyme, métadonnées de contrat et tentatives d'écriture directe. Le contexte JWT est simulé ; le helper étroit SECURITY DEFINER est propre au banc, non destiné à être déployé. Aucun accès Storage aux octets, JWT signé ni intégration hébergée démontré. Les contrôles réels §34.3 et continuité §17 restent exigés avant ouverture aux utilisateurs.

### 35.2 SLA — proposition rendue testable
Conserver intégralement §27.3 sans le transformer en engagement contractuel. Nouveau moteur de calcul isolé `sla.mjs` et sept cas `sla.test.mjs` : minutes ouvrées Douala, horaires lundi–vendredi 08–18, samedi 09–13, dimanche exclu, jours fériés fournis par le calendrier administré, pauses externes fusionnées, première réponse humaine qualifiée, invalidité des intervalles. P1 60 minutes ouvrées, P2 240 minutes ouvrées. Les délais exprimés en jours ouvrés P1–P4 ne sont pas automatiquement convertis en heures : préciser la convention (jour de service, samedi partiel, date cible) avant activation, sans modifier les objectifs §27.3. Pas de promesse 24/7 ; aucun statut SLA validé sans accord du propriétaire et capacité du Support/CSO. Les événements de pause/réponse et calendrier devront être fournis et vérifiés par le serveur au gate support, pas par une saisie client non contrôlée.

### 35.3 Preuves
Workflow LOYABLE N0 dédié : commit f473d11e0e5e2563c2dac0f3659402bed24e76ce, [run 46216830682](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46216830682), quatre jobs parallèles (JOBLY, policy, postgres-isolation, sla). État terminal consigné dans le document de continuité. Aucune migration ni activation hébergée. La qualification du banc et l'approbation commerciale sont deux statuts distincts.


## 36. Décision propriétaire du 29 novembre 2026 — SLA validé et ouverture N1 [V]
La grille §27.3 est approuvée intégralement, y compris horaires, priorités P1–P4, réponses, contournements, objectifs de résolution et pauses. Les anciennes mentions d'attente de validation sont historiques et remplacées par cette décision. Le calendrier officiel, la convention des jours ouvrés et la capacité effective du support restent des exigences d'activation, non des réserves d'approbation. N1 autorisé : Android natif Kotlin/Compose, Web/PWA responsive, auth interne sans OTP/e-mail, sessions app-scoped, PIN/biométrie, profil et droits, FR/EN/Fulfulde, identité graphique officielle ; reprise NAXA SERVICES/NAXA/ZIPPLE, sans fusion d'identités. Pas de déploiement implicite. N0 : 11/12 chantiers strictement clos ; compatibilité hébergée à prouver au raccordement.


## 37. N1 — reprise exacte du modèle d'authentification NAXA SERVICES (29 novembre 2026) [V/C/P]

Donneur audité au commit 6273833395a4e428b91f24d18f0058b25aed1c85 : contrat docs/architecture-360/NAXA_SERVICES_AUTH_API_CONTRACT.md (1ac033ab3a6322c9f4ae552180a356997037a162), AuthApi.kt (cfd5ebeb9f7bdc4c309c1ad64b9965ee9c9be13e), MainActivity.kt (c40edcc4d695ad476897e26fd933bccde683d3d1, LoginScreen/RecoveryScreen/ChangePasswordScreen/routeAfterAuthentication), ExperienceScreens.kt (582778f876505c9f19e17fd67ebb6fa4a5c7fe7a), session.ts (c26a64f9b65ec72fc304958b7dd003ae7b99e442), Edge Auth (68e8dcf7af53997f1d6a2b7e60b5d355f3081151). Le donneur utilise l'identifiant interne NS, un alias Auth opaque serveur et des comptes provisionnés, sans vérification e-mail/OTP ; ne pas inventer de self-signup source. LOYABLE reprend les mécanismes, non les comptes, données, règles activité/poste ou abonnements NS.

Séquence cible : création/provisionnement autorisé selon profil LOYABLE (parcours bailleur à terminer, locataire QR/lien universel et identifiant personnel) → identifiant propre LY-[A-Z0-9]{4,12} (convention technique de cette passe) et mot de passe → changement obligatoire du secret temporaire → CGU et confidentialité versionnées → découverte/prise en main → espace autorisé selon profil. Connexion, récupération interne avec note facultative, affichage/masquage mot de passe, option rester connecté décochée par défaut, mode nuit, FR/EN/Fulfulde : reprend les libellés communs NAXA SERVICES sans identité graphique NS. Aucun OTP, e-mail sortant, Google Sign-in, compte démo ni mot de passe par défaut commercial. Les identifiants et secrets temporaires sont remis selon processus contrôlé ; l'agent habilité vérifie l'identité avant reset et révoque les appareils concernés. Ne pas ouvrir les espaces métier avant les gates légaux et droits effectifs.

Contrat : POST action + app_code=loyable + device (installation_id, platform, label) ; login, refresh, request_recovery, change_password, logout ; réponse device_id, access_token, refresh_token, expires_in, require_password_change, account (member_id, organization_id, role_code, active_site_ids, accepted_legal_documents). Android HTTPS sans redirection, stockage opt-in AES-GCM Keystore lié membre/org/appareil, aucune sauvegarde de mot de passe ; navigateur passerelle same-origin, Origin contrôlé, cookies HttpOnly Secure SameSite Strict, réponse sans tokens ni alias, restauration interdite si remember non coché. Le cookie de session navigateur peut être restauré par certains navigateurs ; la route refresh doit toujours refuser remember=no. Les limites, révocation, rotation et ACL sont côté serveur. L'alias interne ne doit jamais figurer dans les interfaces.

État de construction : 8d4c31ca4ab99412913837b821d049ea85710b22 (interfaces et contrats clients, Android/Web 2/2 SUCCESS run 46217921688) ; 469639e93bb521ed0fb7207a5c7869dff0c5bf00 (adaptateur GoTrue/REST, sept tables ly_auth_* et deux RPC service_role uniquement, draft local ; campagne 46218062334) ; 960e779a33c8c965e8ea64c0149aa7be41fb35d4 (passerelle Web et tests). Les structures de test sont des candidats et ne remplacent pas le socle commun sans qualification. Aucune migration ni fonction hébergée, aucun utilisateur réel. Provisionnement, récupération côté agent et clôture, acceptation légale réelle, QR locataire, PIN/biométrie reliés à la session, contrôle des quotas et protection brute force IP/installation, intégration réelle de la passerelle et tests appareils/Chromium restent à qualifier. Le SLA validé §36 demeure intact.


## 39. Décision validée — identité locataire permanente et QR universel (29 novembre 2026)

**[V]** Le QR d'entrée locataire est unique pour toute la plateforme LOYABLE : https://loyable.naxa.cm/locataire. Il est public, statique, identique pour tous les bailleurs, sans identifiant, mot de passe, jeton privé ni information de logement. Le scan ouvre l'authentification interne existante ; aucune authentification implicite par le QR. Lien direct et QR sont équivalents. Les anciens QR locataires individuels sont abandonnés. Cette décision prévaut sur toute disposition antérieure les décrivant, y compris CAP-23 et §37 ; elle ne change pas le QR de parrainage bailleur (§23).

- Un compte personnel unique et permanent (identifiant LY existant), indépendant de l'organisation bailleur. Lors de la première création contrôlée, le bailleur remet l'identifiant et le secret temporaire au locataire vérifié ; changement obligatoire, CGU/confidentialité, découverte et prise en main. Le locataire conserve son identité lors d'un déménagement. La récupération est gérée par l'assistance centrale habilitée, jamais par un bailleur pour le compte personnel.
- Si un locataire possède déjà un identifiant LOYABLE, le bailleur actif invite par cet identifiant et le site autorisé, sans recréer le compte ni obtenir de mot de passe. Le locataire authentifié accepte ou refuse. Aucun accès métier avant acceptation ; une personne peut avoir plusieurs rattachements simultanés, indépendants, dans des organisations différentes. Pas de recherche publique de locataires ni révélation des autres rattachements.
- Chaque rattachement possède un identifiant interne, un locataire, une organisation bailleur, un site, un état et un historique. Le bailleur ne voit que ses propres rattachements ; le locataire ne voit que les siens. Le bailleur peut terminer son rattachement, sans désactiver le compte ni les autres relations ou sessions. Une nouvelle invitation nécessite une nouvelle acceptation. Le locataire peut refuser une invitation ou terminer sa relation d'accès (sans modifier le bail juridique).
- Le rattachement N1 est au site, en préparation de CAP-23 N5 qui matérialisera logement/chambre, contrat et dossier propre et les droits documentaires par relation. La fin d'un rattachement coupe les droits opérationnels associés ; conservation de l'historique/droits documentaires légitimes selon CAP-23, sans accès à des tiers. La suspension commerciale du bailleur conserve la consultation locataire existante et les droits limités déjà validés ; aucun rattachement nouveau actif tant que le bailleur n'est pas actif. Le QR universel ne dépend jamais de l'abonnement d'un bailleur.
- Recettes : création de compte indépendant, authentification sans QR privé, consentement séparé, deux bailleurs et même identifiant, cloisonnement, doublons idempotents, refus d'accès tiers, révocation d'une seule relation sans couper l'autre, reconnexion après fin de toute relation, maintien pendant suspension, QR identique partout, absence de secrets dans le QR, non-régression MFA/abonnements. Aucun élargissement N5 dans N1.



### 39.1. QR d'écosystème bailleur — complément validé le 29 novembre 2026
En plus du QR universel, chaque bailleur dispose d'un QR public propre à son organisation, générable dans son compte, partageable et imprimable dans ses locaux. Le QR code contient uniquement l'URL https://loyable.naxa.cm/locataire?b=<code opaque public> ; ni identifiant locataire, ni secret, ni droit d'accès. Un même code stable pour l'ensemble des sites du bailleur ; rotation volontaire et révocation possibles. Génération/rotation réservées au bailleur actif ; consultation du code existant et révocation restent possibles. Après authentification personnelle, le serveur filtre exclusivement les rattachements déjà autorisés ou invitations nominatives du locataire à cette organisation ; aucune création automatique de relation ou révélation d'identité à un tiers. Code invalide/révoqué ou absence de relation : message neutre et retour possible à l'espace universel. Un QR existant reste un raccourci pour le locataire pendant la suspension du bailleur, sans modifier ses droits limités ; aucun accès supplémentaire. Le QR de parrainage demeure indépendant. La rotation/révocation n'affecte ni le compte personnel ni les rattachements ni le QR universel. La qualification inclut cloisonnement, idempotence, deux bailleurs, code révoqué, impression/partage et maintien des accès autorisés.


### 39.2. Sticker marketing bailleur — visuel validé le 29 novembre 2026
Le support approuvé « affiche_loyable_payez_votre_loyer_simplement.png » (1055 × 1491) est le modèle graphique fixe. Photo, textes, cadrage et composition préservés ; aucune régénération IA ni substitution. Le carré QR (x=309, y=599, 436 × 436 px) est remplacé par le QR réel du bailleur. Les corrections de logos et la zone de nom conditionnelle prévues au §39.3 s'appliquent obligatoirement. Modèle partagé Web et Android : apps/web/loyable/public/loyable-sticker-v2.png, SHA-256 cd89d1d379c9a766c0a7c5d8ecddbaefbd330c23bcbfa5f373ac67405bf193c0. Le modèle brut contient un QR de démonstration et les anciennes marques : ne jamais le distribuer tel quel. Export de l'affiche complète en PNG et PDF A4, impression Android, zone blanche de quatre modules minimum, noir/blanc sans redimensionnement flou. Aucun export commercial si le fichier exact manque ou ne correspond pas au hash ; pas de QR nu comme fichier de remplacement. Le QR affiché dans le visuel redirige vers l'espace locataire, sans paiement automatique ni authentification implicite. Le texte marketing est conservé à la demande du propriétaire ; la publication commerciale est conditionnée à la qualification effective du parcours de déclaration/paiement et des quittances N5, sans promesse de confirmation instantanée par API. Le QR universel et de parrainage restent distincts.


### 39.3. Logos officiels, financement et signature du sticker — décision du 29 novembre 2026
Le modèle photographique initial 1055 × 1491 approuvé (photo du couple et immeuble) est conservé exactement. La maquette ultérieure n'est pas une source de logos. Le fichier déposé `LOYABLE_sticker_demo_bailleur.png` correspond octet pour octet au visuel de démonstration d'origine (SHA-256 cd89d1d379c9a766c0a7c5d8ecddbaefbd330c23bcbfa5f373ac67405bf193c0), réutilisé sous `loyable-sticker-v2.png` ; le QR d'exemple et le faux logo sont obligatoirement recouverts avant tout export. Le véritable logo LOYABLE (blob c68a550b9b4bd52538975152b05fd55d4a0b180e) est recomposé horizontalement par recadrage de son symbole et de son lettrage originaux, sans redessin. Le véritable logo NAXA (blob 35bcabde901a60c7e92f44e9003fb22a1e722007, portail NAXA) est une petite signature au pied droit, sans mention By NAXA. Aucun changement de photo, titre ou QR de référence.
Le financement est distinct de l'abonnement, de la gestion du patrimoine et du paiement du loyer. Le statut `owner` (financement bailleur vérifié) affiche discrètement le nom de l'organisation enregistré au serveur dans l'espace sous le bandeau, 20 px (environ 11 points A4), une ligne avec ellipse si nécessaire. Le statut `naxa` ou l'absence de confirmation n'affiche aucun nom ou référence visible. Un opérateur central habilité et authentifié AAL2/TOTP récent enregistre le financement après contrôle documentaire, avec note obligatoire et audit. Aucun encaissement automatique, aucune tarification inventée, aucun changement de droits locatifs. Le nom n'est jamais une entrée libre du bailleur dans l'export. Les QR restent propres à l'organisation ; le sticker générique NAXA peut donc porter un QR spécifique sans référence visible. L'export PNG/PDF et l'impression utilisent une seule composition ; modèle, logos, mode et QR sont vérifiés avant publication. La qualification commerciale N5 demeure un préalable.


### 39.4. Critères de recette et consolidation du sticker
La norme graphique §39.3 prévaut sur les maquettes antérieures. Vérifier les blobs des deux logos officiels, l'identité pixel de la photo hors zones autorisées, l'absence de nom en mode NAXA ou non confirmé, la signature discrète uniquement sur financement bailleur attesté et le décodage de deux QR différents dans le PNG et le PDF A4. Revalider code et financement avant export, sans accepter de nom injecté par le client. Un export ou une compilation réussie n'établit pas la qualification sur appareil. La preuve physique et le parcours N5 restent nécessaires à la commercialisation.

### 23 — Complément d'exécution CAP-33 : QR et lien de parrainage
Le QR de parrainage est distinct des QR locataires. Lien public stable `https://loyable.naxa.cm/parrainage?ref=LYR-…`, uniquement le code de parrainage actif, sans identifiant personnel ni secret. Génération locale et partage Web/Android à partir du code fourni par le serveur. Le QR reste lisible matériellement après expiration, mais l'attribution est refusée par le serveur ; aucun droit implicite. Le lien préremplit le code pour le bailleur authentifié, qui confirme volontairement le rattachement, avant tout premier paiement confirmé ; le serveur applique les règles d'éligibilité et l'unicité existantes. Aucune inscription publique ajoutée, aucune modification du seuil trois ni du mois de récompense. Recettes : décodage QR, entrée lien, attribution confirmée, refus du code inactif, doublons et auto-parrainage, non-régression des QR locataires. Domaine/association Android à qualifier.


### Arbitrage du 29 novembre 2026 — CAP-11/15/16/22 : séparation bailleur-locataire
Dès la fin effective du rattachement locatif, LOYABLE arrête les communications automatiques et manuelles relatives à cette relation, annule les emails non remis et empêche leur reprise. La vérification est serveur, à la mise en file et avant remise au transport ; aucune communication d'une nouvelle relation ne réactive l'ancienne. Les paiements historiques, reçus, quittances, comptes personnels et autres relations restent conservés conformément aux droits existants. Une confirmation tardive peut être archivée sans déclencher de courriel à l'ancien locataire. Les messages déjà remis au fournisseur ou ouverts dans WhatsApp ne sont pas révocables. Aucun statut « envoyé » sans preuve d'acceptation fournisseur. Les notifications bailleur relatives aux futures échéances de cette relation cessent. Cet arbitrage ne crée aucune nouvelle règle fiscale, tarifaire ou de résiliation contractuelle.

### Arbitrage CAP-11 du 29 novembre 2026 — civilité et contact d'urgence
La fiche du locataire Web/Android propose Monsieur (m), Madame (mme), Mademoiselle (mlle) et une valeur vide « Non renseignée » sans inférence ni obligation de déclarer une civilité. Les deux champs dédiés « Personne à contacter en cas d’urgence » (nom) et « Numéro de téléphone d’urgence » (téléphone) sont facultatifs ensemble ; si l'un est renseigné, l'autre est requis. Les champs restent séparés des coordonnées personnelles du locataire. Ne jamais utiliser le numéro du contact d'urgence comme destinataire des relances, des liens WhatsApp ou des reçus ; préserver le cloisonnement et le masquage après séparation. Les emails en français utilisent M., Mme ou Mlle uniquement sur choix explicite ; sinon salutation neutre.

## 40. Arbitrage du 29 novembre 2026 — architectures cumulables, multi-propriétaires et multi-associés [V]

### 40.1 Deux axes indépendants
L'axe géographique est monosite (un emplacement) ou multisite (plusieurs emplacements). L'axe financier comporte deux options indépendantes, cumulables : multi-propriétaires (gestion de biens pour des propriétaires bénéficiaires distincts) et multi-associés (participations aux revenus et visibilité des partenaires). Ces options ne nécessitent jamais un deuxième site. Le titulaire sélectionne les options et peut les activer ultérieurement sans recréer son organisation ou perdre son historique. Cette décision prévaut sur les anciennes mentions d'accès complet sans distinction Access/Premium ; la souscription reste unique et dynamique par chambres, le tarif de référence existant de 1 000 FCFA est conservé, aucun tarif Premium ni supplément par associé n'est fixé ici.

| Géographie | Multi-propriétaires | Multi-associés | Droit d'architecture |
|---|---|---|---|
| Monosite | Non | Non | Access |
| Monosite | Oui | Non | Premium |
| Monosite | Non | Oui | Premium |
| Monosite | Oui | Oui | Premium |
| Multisite | Non | Non | Premium |
| Multisite | Oui | Non | Premium |
| Multisite | Non | Oui | Premium |
| Multisite | Oui | Oui | Premium |

### 40.2 CAP-21 — complément multi-associés (nouvelle exigence)
Le titulaire propriétaire/promoteur Premium, et lui seul, crée, attribue, suspend et désactive les comptes associés via le mécanisme interne déjà utilisé pour les concierges (capitaliser sur provisionnement, identifiants et cycle de vie existants). Pas d'auto-inscription ni de cogestion. Le titulaire définit la quote-part, la date d'effet et le périmètre (organisation, site, immeuble, logements sélectionnés), indépendamment de la géographie. Les parts peuvent différer par bien ; somme des droits sur une même assiette et période <= 100 %, y compris périmètres imbriqués ; pas de double comptage entre propriétaire bénéficiaire, commission de gestion et associé. Le reliquat du titulaire est indicatif selon la convention ; aucun droit de propriété ou part sociale n'est créé par une saisie logicielle. Historiser les conventions, versions, dates d'effet, modifications et révocations ; aucune réécriture des clôtures. Informer les associés de leurs changements de parts. Préserver les données historiques et contrôler les droits serveur à chaque lecture, export et changement de contexte. Ne pas créer de nouvelle formule tarifaire ni d'API de paiement.

### 40.3 Espace associé en lecture seule
Web/PWA et Android natif : compte personnel, espace dédié, accès exclusivement consultatif aux biens autorisés, taux de participation, loyers attendus/encaissés, impayés agrégés, charges, justificatifs financiers autorisés, résultat disponible, quote-part indicative, versements enregistrés et solde, rapports et historique. Aucun droit de créer/modifier/supprimer des données métier, confirmer un paiement, gérer locataires ou comptes, modifier les parts, approuver ou bloquer une décision, ni consulter un patrimoine non attribué. Ne pas exposer coordonnées privées des locataires, pièces d'identité, contacts d'urgence ou documents hors périmètre. Le titulaire conserve la gestion et enregistre manuellement les versements ; aucune distribution automatique. Exclure cautions remboursables et fonds de tiers non distribuables, distinguer prévisions, encaissé, quote-part calculée, montant effectivement versé. L'accès associé est couvert par l'abonnement Premium de l'organisation sans souscription individuelle supplémentaire. Vérifier l'éligibilité côté serveur, y compris suspension, révocation et changement d'architecture ; pas de suppression de données en cas de changement d'offre.

### 40.4 Qualification et capitalisation
Réutiliser Auth/concierges, RLS et cloisonnement organisation/site, registre CAP-21 des propriétaires/conventions, rapports CAP-19/20, notifications, traductions FR/EN/Fulfulde, Web et Android. Recettes en bulk : huit combinaisons, activation ultérieure et compatibilité historique, provisionnement et révocation, refus Access, périmètres imbriqués et croisés, somme <=100 %, versions et non-rétroactivité, séparation propriétaires/associés, calcul des quotes-parts et exclusions, versements manuels idempotents, toutes mutations interdites au rôle associé y compris appels API directs, accès inter-organisations refusé, rapports/export et confidentialité, suspension/expiration et absence de régression des concierges et locataires. Ces nouvelles exigences ne sont pas qualifiées par les campagnes N4 antérieures. Tarification Premium, assiette contractuelle précise de distribution et modalités commerciales de transition restent à arbitrer avant mise en production ; ne pas inventer de prix ni modifier la facturation active.

## 41. Chantier complémentaire N4 — Responsable, associé et architecture intégrée [V]
Référence normative dédiée : [LOYABLE_CAHIER_DES_CHARGES_ARCHITECTURES_RESPONSABLES_ASSOCIES.md](LOYABLE_CAHIER_DES_CHARGES_ARCHITECTURES_RESPONSABLES_ASSOCIES.md), commit 41928eae4deef36eaff61ef6ee395c579e53dbfc. Elle complète §3.2, §34.5, CAP-21 et §40 sans régression. Le rôle technique existant manager est conservé et nommé Responsable en français, facultatif en monosite comme multisite, indépendamment des options financières. Le titulaire crée plusieurs responsables comme les concierges, définit sites, permissions distinctes lecture/écriture, plafonds éventuels et affectations des concierges. Le Responsable supervise les concierges et réalise les opérations explicitement déléguées dans son périmètre ; aucun pouvoir autonome sur comptes, droits, abonnement, conventions financières ou parts. Le concierge peut rester directement rattaché au titulaire.
L'associé Premium est strictement consultatif sur le patrimoine attribué, ses propres parts, agrégats, justificatifs autorisés et rapports. Zéro écriture métier ni approbation/cogestion, y compris via API directe, export ou file offline. Seules les actions personnelles existantes (mot de passe/PIN, langue, acceptation juridique, lecture de ses notifications, support/récupération) restent autorisées ; aucune incidence sur droits ou données financières. Les coordonnées et contrats privés des locataires, fonds et dossiers tiers, caméras et parts des autres associés ne sont pas exposés par défaut. Le propriétaire seul définit parts, périmètres et versements, avec versions, contrôle des chevauchements, confidentialité et non-rétroactivité.
La simplicité est impérative : même organisation, authentification, gestion des comptes, patrimoine, ledger et rapports filtrés ; aucune seconde caisse ni rôle manager dupliqué. Les fonctions non activées sont invisibles. Audit : provisionnement manager/concierge déjà présent, mais workspace N4 owner-only et bulk owner/tenant ; aucune délégation immobilière complète ni espace associé prouvé. Les adaptations et recettes ARC/RES/ASC du document dédié restent à construire. Les 8/8 jobs locaux antérieurs restent acquis sur leur périmètre uniquement. Aucun nouveau tarif ni mise en production.


## Extension du 30 novembre 2026 — notifications, module sécurité NAXA, support et arabe
Référence complémentaire : [audit et contrat transversal](LOYABLE_NOTIFICATIONS_SECURITE_SUPPORT_LANGUES.md). Demande fondateur : vrai centre de notifications, matrice événement/destinataire, reprendre le module interne NAXA (pas application autonome NAXA SECURITY) pour vidéo et compatibilité étendue, FAQ, livechat/support et arabe RTL en plus de FR/EN/FF. Les règles de ciblage et d'architecture sont des candidats à qualifier, pas des intégrations livrées. Conserver droits associés en lecture seule, délégations site, aucune diffusion automatique non autorisée.

## 42. Marketplace immobilier — direction validée CAP-24 et contrat géographique CAP-26 (30 novembre 2026)
Cette section prévaut sur les anciennes propositions d'interface trop complexes. L'inspiration Alibaba porte sur la recherche centrale, les catégories, le catalogue photographique dense et la découverte ; identité LOYABLE propre, mobile-first, Web responsive/PWA et Android natif, FR/EN/Fulfulde/AR, mode nuit. Pas de panier, paiement, commission, comparaison, favoris, alertes de recherche ni réservation automatique imposés par cette section. Le visiteur peut consulter sans compte. La page publique possède une entrée directe stable et des liens d'annonce partageables ; la destination HTTPS canonique doit être confirmée avant impression ou publication du QR. Pas de publication du site sans autorisation.
### 42.1 Fiche et recherche
- Carte de résultat : photo principale réelle, catégorie/titre court, quartier et ville, loyer mensuel FCFA, état disponible ; caution si renseignée, distance si localisation autorisée et donnée exploitable. Fiche détaillée : galerie existante (six photos maximum en l'état), description courte, loyer mensuel, caution distincte, nombre de mois d'avance demandé, ville/quartier, coordonnées GPS autorisées, bouton Ouvrir la carte, contact WhatsApp, Appeler, Partager sur WhatsApp, Faire une proposition. Ne pas multiplier les champs techniques. Le loyer et la caution sont renseignés par le bailleur ; zéro caution explicite distinct d'inconnu ; avance positive entière. Pas de frais ni de montant additionnel inventés. La disponibilité est celle du moteur immobilier et non une affirmation libre. Statut partenaire distinct d'une certification.
- Recherche : type de logement, texte, ville/quartier, proximité GPS avec consentement, rayon selon CAP-26, loyer mensuel maximum et caution maximum indépendants (budget renseigné facultativement). Le nombre de mois d'avance n'est pas un filtre obligatoire ; il est négociable par proposition. Ne pas présenter comme compatible une caution inconnue lorsque le filtre caution est actif. Conserver pagination stable, filtres appliqués, accès direct, et même éligibilité pour toutes voies publiques, y compris photos et liens QR. Pas de suivi GPS des visiteurs.
- Le bailleur dispose de création/édition/retour brouillon, publication et retrait volontaires, visibilité suspendue si abonnement non valide, retrait si occupation, republication volontaire après libération ; reprise automatique après paiement seulement si toujours éligible. Respecter CAP-25 pour les annonces assistées, ne pas modifier sa tarification. Les statistiques bailleur restent privées.
### 42.2 GPS automatique et ouverture de carte
- À l'ouverture du formulaire de création/publication, si permission accordée et localisation active, demander une position ponctuelle et remplir latitude/longitude automatiquement ; afficher état, précision fournie par appareil si disponible et possibilité d'actualiser. Ne jamais utiliser la position du bailleur comme preuve de l'emplacement sans confirmation explicite que c'est le bien. En cas de refus, service désactivé, timeout ou mauvaise précision : message simple, bouton réessayer/ouvrir paramètres, saisie manuelle ou sélection sur carte en alternative, réutilisation d'une localisation confirmée du même immeuble si autorisée. Ne pas remplacer silencieusement la localisation déjà confirmée lors d'une édition. Brouillon local possible hors ligne ; pas de promesse de publication avant validation serveur.
- Contrôle serveur des plages GPS et de la confirmation, date de capture, précision si connue, provenance et choix de visibilité. Exacte si consentement explicite du bailleur, sinon approximative par défaut ; ne jamais exposer le point exact dans payload public, métadonnées de photos, lien partage, calcul distance ou URL carte quand le mode approximatif est choisi. Afficher uniquement le point public autorisé ; aucune adresse privée ni suivi continu. Point absent/non confirmé : pas de coordonnée inventée ; proposer correction avant publication nouvelle. Annonces historiques à régulariser sans falsifier leurs coordonnées.
- Ouvrir la carte : Android intent geo avec choix d'application et fallback URL HTTPS cartographique ; Web URL cartographique standard ; itinéraire géré dans l'application externe. Aucune API Maps payante nécessaire ni autorisée. L'éventuelle sélection interactive de repère devra utiliser un moyen sans frais approuvé. Recherche de proximité et référentiel commun CAP-26 ; ne pas dupliquer le moteur.
### 42.3 Contacts et partage
- WhatsApp : wa.me avec numéro international normalisé et texte encodé, uniquement coordonnées professionnelles dont le bailleur a autorisé l'affichage/utilisation. Appel : Android ACTION_DIAL avec tel: (pas ACTION_CALL ni permission CALL_PHONE) et Web lien tel: ; l'utilisateur déclenche lui-même l'appel. Partager : wa.me/?text= avec titre, loyer, ville/quartier et URL HTTPS canonique de l'annonce, sans coordonnées privées ni jetons. Si contact non autorisé/absent, ne pas afficher d'action trompeuse. Pas d'envoi WhatsApp automatique. Texte contact : « Bonjour, j'ai découvert votre annonce concernant [titre] à [quartier], [ville], sur LOYABLE. Je suis intéressé(e) par ce logement. Est-il toujours disponible ? Pourrions-nous convenir d'une visite ? Merci. »
### 42.4 Proposition simple au bailleur
- Formulaire privé : nom et prénom, âge en années (sans date de naissance), profession, nombre de personnes occupant le logement, loyer mensuel proposé FCFA, nombre de mois d'avance proposé, contact WhatsApp uniquement (international normalisé), délai souhaité de réponse (24/48/72 h, choix proposé et accepté), consentement explicite de transmission au bailleur concerné. Caution affichée mais non négociée dans cette version. Ne pas demander pièces d'identité, données bancaires, sexe, adresse exacte du demandeur. Champs minimaux, validation serveur, expiration horodatée serveur, anti-spam/idempotence et bornes, aucune publication des données privées, aucun accès par d'autres bailleurs. Ne pas automatiser une décision fondée sur âge, profession ou taille du foyer. La durée de rétention/purge des données et mesures anti-abus détaillées sont à arbitrer avant exposition publique.
- À l'envoi : vérifier annonce actuellement visible, version/conditions de référence, destination bailleur autorisée, enregistrer proposition et notification persistante ciblée (réutiliser centre existant), pas d'envoi WhatsApp au bailleur à ce stade. Fiche dans l'espace bailleur : bien, demandeur et champs transmis, conditions initiales et proposées, caution, échéance, deux actions Oui/Non uniquement. Oui : enregistrer intérêt non contractuel une seule fois, puis ouvrir WhatsApp vers le numéro du demandeur avec texte préparé ; aucun envoi automatique, possibilité de rouvrir après succès sans dupliquer décision. Non : clôture sans contact automatique. Expiration : clôture sans décision implicite ; occupation : clôture des propositions en attente ; suspension : blocage nouvelles propositions, pas de contournement des droits. Aucune réservation, encaissement, modification du loyer contractuel ou du bail déclenchée. États serveur candidats pending/interested/declined/expired/unavailable, transitions atomiques et auditées, contrôle de concurrence avec occupation.
- Texte validé Oui : « Bonjour [nom et prénom], j'ai bien reçu votre proposition concernant mon logement situé à [quartier], [ville], via LOYABLE. Votre proposition de [loyer] FCFA par mois, avec une avance de [nombre] mois, m'intéresse. Je vous contacte afin que nous puissions convenir d'une visite du logement et discuter des modalités de location. Au plaisir de vous lire. » Traduire selon langue choisie, sans engagement contractuel. Aucun message de refus automatique ni notification WhatsApp inventée.
### 42.5 Sticker marketing recherche Marketplace
Sticker distinct du sticker QR paiement LOYABLE et du parrainage. Objectif : recherche publique de logements, pas de paiement ni connexion obligatoire. Un seul QR générique national vers la route publique canonique du Marketplace, sans référence bailleur ni jeton, logo officiel LOYABLE et NAXA discret en pied selon identité existante, texte simple « Vous cherchez un logement ? Scannez et trouvez votre prochain logement. » Recherche par ville/quartier/proximité et budget. Format graphique compact, lisible à distance, contraste élevé, zone calme QR minimale quatre modules, QR réel généré à partir de l'URL validée, jamais image QR inventée. Export image PNG HD et PDF impression avec contrôle de décodage et tests appareils. Les maquettes non fonctionnelles doivent porter la mention MAQUETTE — QR NON ACTIF. Aucun domaine final ni publication autorisés par cette seule validation de direction.
### 42.6 Qualification attendue
Construction en bulk CAP-24 : champs/édition/photos, coordonnées et consentement, recherche budget et localisation, détails et contacts, propositions et décisions, notification persistante, URL partage et sticker. CAP-26 fournit moteur géographique commun ; CAP-25 reste cycle distinct. Recettes positives/négatives sur SQL, API, Web Chromium et Android Compose : GPS autorisé/refusé/désactivé/imprécis/hors ligne, actualisation et position réutilisée, confidentialité exacte/approximative, bornes, budget/caution inconnue, lien direct et photos suspendus, appels intents et wa.me encodés, propositions doublons/expiration/occupation/suspension, isolation bailleurs, décision concurrente, WhatsApp préparé sans auto-envoi, QR décodé vers route publique, FR/EN/FF/AR et responsive. Aucun vert de fonctionnalité sur maquette seule. Conserver tous acquis N1–N6 et CAP-27/28/29. Aucun déploiement ni frais.


### 42.7 Séparation stricte des expériences — décision validée
Le Marketplace public de recherche est autonome et consultable sans authentification, sur une entrée dédiée /marketplace (route candidate, domaine canonique à confirmer). Navigation Accueil, Annonces, À propos, Aide, langue et thème ; retirer « Espace bailleur », « Publier une annonce », formulaire de connexion et tout accès de gestion de cette page. Les créations, modifications, photos, statistiques et décisions Oui/Non restent exclusivement dans le workspace privé LOYABLE authentifié. Le sticker générique recherche pointe vers /marketplace après validation du domaine public ; aucun QR actif ni publication pour cette passe. La route privée existante reste disponible indépendamment, sans régression Auth. La direction graphique validée est un catalogue photographique avec recherche centrale, catégories et fiche minimale ; utiliser le logo officiel du dépôt, photos réelles publiées, aucun prix/stock/position fictifs en exploitation.


## 43. Arbitrage commercial validé — 4 décembre 2026
Le porteur valide les offres Access à 500 FCFA par unité locative enregistrée/mois et Premium à 1000 FCFA par unité locative enregistrée/mois. Annuel si éligible : dix mensualités, 5000 et 10000 FCFA par unité/an. Assiette : unité locative indépendante, y compris vacante en gestion, pas le nombre de pièces descriptives. Une seule souscription par organisation. Cette règle remplace le prix unique de référence du §22.1 pour les nouveaux devis versionnés ; pas de recalcul rétroactif des périodes payées. Socle CAP01–40 selon droits du §40–41, Access monosite avec gestion locative complète, Premium ajoute multisite, multi-propriétaires, multi-associés et leurs rapports/délégations autorisés. Les informations de formule, quantité, prix, échéance, état, période et historique sont visibles sur Mon abonnement ; comparatif et prix par unité explicites. Configuration initiale unique limitée à 72 h, exploitation réservée au paiement confirmé, après expiration aucune donnée métier bailleur (« Données indisponible »), renouvellement accessible, droits propres locataire conservés. Les BA MY NAXA doivent pouvoir accompagner la première souscription et le réabonnement. Règle BA déjà approuvée pour réabonnement : remise 15% plafonnée à 500 Access / 1000 Premium, commission 10% de l'encaissé plafonnée à 300 / 600, plafonds par transaction globale. Première souscription : habilitation demandée, extension des remises/commissions à arbitrer explicitement (ancienne politique exclut commission initiale). Arrondi FCFA non validé ; non-cumul des remises, rapprochement SMS canonique, pas de mutation directe BA des droits ni encaissement personnel. Variation de quantité, changement de plan en période active et transition des périodes historiques doivent être traités sans prorata inventé.


### 04/12/2026 — Arbitrage BA confirmé par le porteur (« ok »)
La décision étend la politique commerciale BA plafonnée à la première souscription payée ET au réabonnement, pour les offres Access/Premium éligibles au dispositif BA. Elle prévaut sur les exclusions antérieures de la première souscription et les réserves d'arrondi, sans effet rétroactif. Pour P, montant canonique total du produit et de la période : D = min(floor(P × 15 / 100), plafond remise) ; E = P − D ; C = min(floor(E × 10 / 100), plafond commission) après encaissement exact confirmé ; N = E − C avant charges. Access plafonds D 500, C 300 FCFA ; Premium D 1000, C 600 FCFA. Arrondi inférieur au FCFA à chaque calcul ; plafond par transaction globale, jamais par logement ; annuel uniquement si éligible. Exemple LOYABLE Access une unité mensuelle : P 500, D 75, E 425, C 42, N 383 FCFA. Pas de double commission BA/Corporate Sales sur une même activation ; attribution exclusive figée avant paiement, et en cas de conflit non résolu bloquer la commission sans empêcher le paiement client légitime. Pas de cumul de remises automatique, aucune commission sur essai, gratuité, déclaration, paiement pending, annulé ou remboursé ; rapprochement vérifié et entitlement canonique confirmés, règlement idempotent, remboursement/compensation à qualifier. LOYABLE reste source de quantité, tarif, formule et période ; MY NAXA applique la politique sur devis canonique, le client paie NAXA, le BA ne peut ni fixer le prix ni activer les droits. L'exception pharmacie reste hors de cet arbitrage. État : décision commerciale VALIDÉE et figée ; code historique v2 renouvellement seulement, nouvelle version, arrondi, attribution et raccordement transactionnel restent à implémenter et qualifier ; aucun changement effectif en production ni paiement par cette mise à jour.


## 44. Mandat validé du 04/12 — refonte P0/P1/P2 inspirée de Rentila
Le porteur autorise explicitement les extensions ci-dessous. Cette section prévaut sur l'exclusion historique des états des lieux et sur le dépôt seul de contrats. Aucun emprunt de fiscalité française, API bancaire, location saisonnière ou signature électronique automatique. Maintien des droits, des tarifs Access/Premium 500/1000, du verrou d'abonnement et de la séparation des loyers et cautions.
| Lot | Périmètre de réalisation | Critères de sortie |
|---|---|---|
| P0 | Dashboard synthétique, navigation indépendante, création site/logement/locataire/bail guidée, registre financier et historique des paiements, centre documentaire et quittances | Responsive complet et rôles/abonnement, liens d'objet, aucun double encaissement, données réelles et erreurs explicites |
| P1 | Agenda des échéances (loyers, baux, préavis, maintenance), fiche logement (description, occupation, pièces, historique), compteurs eau/électricité et régularisation des charges | Index par logement/compteur/type/date, unité et tarif explicites, changement de compteur documenté, historique immuable, contrôle d'accès, charges réelles/provisions/solde séparés, validation humaine, aucune écriture automatique ni double imputation |
| P2 | Simulateur de rendement et étude de prix dégressif | Hypothèses explicites, rendement brut/net et trésorerie distincts, aucun rendement garanti ; simulation hors facturation, pas de nouveau prix actif sans barème approuvé |
| P1 complément | États des lieux entrée/sortie | Bail, logement, date, parties, pièce/équipement, état, observations, photos privées, index et clés, document versionné exportable, validation humaine, partage locataire autorisé ; aucun débit automatique de caution |
| P0 complément | Générateur de contrat prérempli | Données canoniques bailleur/locataire/logement/bail, champs manquants signalés, clauses modifiables et modèle à vérifier localement, brouillon non signé, export PDF, version privée validée et dépôt existant ; pas de modification automatique du bail ni de signature implicite |
Barème dégressif candidat à simuler seulement : tranches marginales 1–10/11–50/51+ Access 500/400/300 FCFA et Premium 1000/800/600 ; aucune réduction rétroactive sur premières tranches, aucune activation ni modification des devis. Valider marge/BA et barème avant production. Les outils supplémentaires sont réservés aux comptes propriétaires abonnés, vérification serveur réelle, isolation et révocation ; les locataires conservent leurs droits propres aux documents validés. Les nouvelles données doivent rejoindre les mécanismes de sauvegarde, export et suppression existants après qualification. Web/Android FR/EN/FF/AR, reçus/contrats privés, tests positifs/négatifs et preuve hébergée.


### 04/12/2026 — Décision commerciale FREE (1 à 2 locataires) et Marketplace payant
Le porteur autorise une offre FREE à 0 FCFA avec 1 à 2 locataires maximum ; un compte sans locataire peut préparer son premier dossier. Access/Premium restent 500/1000 FCFA par unité locative/mois et annuel éligible x10, publication partenaire incluse lorsque l'abonnement payé est actif. FREE ne confère aucun droit Premium. La publication FREE est payante selon le tarif normal existant §6.2 de LOYABLE_CONTINUITE : 2000 FCFA quota initial de six publications, 500 FCFA par publication supplémentaire à partir de la septième, durée de deux mois ; rapprochement et validation avant visibilité, cycle indépendant de l'abonnement de gestion. Le quota cumulatif/simultané et la grille de renouvellement demeurent historiquement ouverts : ne pas inventer leur règle d'encaissement. Le parcours assisté NAXA existant et son registre sont à réutiliser ; aucune gratuité ni déclaration client seule ne publie une annonce. Contrôler recherche, détail, photos, sitemap et retrait du bien occupé/expiré. L'ancienne exclusion de la gratuité permanente est remplacée par cette décision circonscrite. Recommandation d'architecture à confirmer : FREE monosite, compteur serveur des locataires distincts actifs rattachés à des relations locatives (pas les simples candidats Marketplace), au niveau organisation, déduplication par identité interne ; garde transactionnelle avant activation du troisième locataire, également création de compte/rattachement/bail/invitation/rejeu/import. L'historique légitime ne consomme pas le quota actif ; aucun effacement ou transfert forcé. Pas de bascule automatique d'un ancien abonnement payé expiré vers FREE : conserver « Données indisponible » et réabonnement, conformément à la décision antérieure, tant qu'une politique de rétrogradation explicite n'est pas approuvée. Essai de configuration 72 h distinct ; aucune commission BA/parrainage sur FREE gratuit, ne pas présumer une commission sur la publication distincte. Droits propres locataires conservés. Le périmètre détaillé des fonctionnalités FREE et le passage volontaire payant vers FREE nécessitent arbitrage ; pas de déverrouillage implicite des RPC ly_bill_active ni des outils réservés payants. Catalogue candidat seulement, aucune activation hébergée : intégrer ensuite l'entitlement FREE distinct du droit de publication payée, limite sous concurrence, RLS, cache, Android, facturation, MY NAXA et qualification existante.

 
### 04/12/2026 — Grille commerciale LOYABLE validée, correction FREE
Décision explicite du porteur : appliquer la proposition commerciale, corriger FREE à **un seul logement et deux locataires maximum**, sans aucun accès à NAXA SERVICES ni centre de maintenance. Cette décision prime les anciennes mentions de deux logements gratuits, les propositions antérieures de tranches et les réserves d'arbitrage sur les droits FREE ci-dessous. Les limites sont organisationnelles et doivent être contrôlées côté serveur, y compris concurrence, rattachement et import ; zéro logement/locataire permet de préparer le dossier.
 
| Fonction | FREE | ACCESS | PREMIUM |
|---|---|---|---|
| Logements / locataires | 1 / 2 | illimité facturé par logement | illimité facturé par logement |
| Web, Android, tableau de bord, loyers, impayés, reçus/quittances PDF, cautions/avances, espace locataire, QR locataire, historique, calendrier, langues FR/EN/FF/AR | oui | oui | oui |
| Contrats préremplis / états des lieux | 2 / 4 | illimités | illimités |
| Finances avancées, dépenses, charges, compteurs, relances, rentabilité | non | oui | oui |
| Centre de maintenance et NAXA SERVICES | **interdit** | oui, abonnement payé actif | oui, abonnement payé actif |
| Marketplace | publication payante | incluse selon quota et période active | incluse selon quota et période active |
| Propositions candidats | oui | oui | oui |
| Assistant immobilier | limité | oui | oui |
| Google Drive | non | oui | oui |
| Multisite, multi-propriétaires, associés, consolidation, rapports par site, support prioritaire | non | non | oui |
 
Tarifs marginaux FCFA/logement/mois Access/Premium : 1–5 = 500/1000 ; 6–20 = 400/800 ; 21–50 = 300/600 ; 51+ = 250/500. Annuel si éligible = dix mensualités. FREE Marketplace : 2000 FCFA pour six publications sur deux mois puis 500 FCFA par publication supplémentaire ; recherche/proposition gratuites, aucune commission sur le loyer. Pas de publication avant confirmation de l'encaissement. Quota temporel précis, renouvellement de la publication, fenêtre de renouvellement des quotas de documents, plafond assistant FREE et commissions commerciales doivent encore être précisés ; aucun quota arbitraire ajouté. Pas de rétrogradation automatique de l'abonnement payé expiré ; pas de commission sur FREE à zéro.
 
Exécution de cette passe : catalogue Web/Android corrigé ; calcul marginal et prédicats FREE/NAXA SERVICES dans le banc SQL N2 isolé, tests limites et ACL dans la recette existante. Les gardes payantes N5 existantes ne sont pas élargies à FREE. Aucun changement des montants exigibles ou de l'encaissement legacy, aucune activation FREE hébergée, aucun accès FREE aux services accordé. Restent à raccorder la sélection de formule, les droits persistants, les compteurs transactionnels des unités et locataires, quotas de documents et assistant, la séparation des publications et des droits payants, les devis/versionnement/confirmation/remboursement/rappels, la garde NAXA SERVICES sur chaque point d'entrée serveur et synchronisation Web/Android/MY NAXA. Les outils documentaires ne sont pas déclarés livrés. Qualification CI du nouveau SHA et production restent à vérifier ; aucune autre application ni branche modifiée.
