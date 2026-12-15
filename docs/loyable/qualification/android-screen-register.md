# LOYABLE Android — registre de transposition des 108 planches

Source : index de l’Atlas comportemental du 12 décembre 2026. Les 108 entrées ci-dessous sont des **écrans ou états de conception**, pas un inventaire confirmé de 108 routes distinctes. Les correspondances indiquent un point de départ de lecture dans le code, pas une preuve de conformité. Ne pas créer d’action métier ou de route artificielle pour faire correspondre les totaux.

**Candidat de départ :** `c067318f57cbe6caf22abc1fd553ebc531c704f2`. Un écran n'est qualifié qu'après contrôle visuel sur le candidat exact, interaction et états métier autorisés ; aucune case verte n’est déduite de la seule compilation ni des 12 scénarios existants. Pas de qualification sur téléphone, ni de signature, à ce stade.

## Passe Android : accueil bailleur et locataire

Accueil reconstruit autour des décisions immédiates : quittances et ajout de bien côté bailleur ; loyers et déclaration côté locataire. Les raccourcis précèdent les blocs de données sans supprimer ces derniers. Sur grand texte ou largeur réduite, les actions restent pleine largeur. Photo existante derrière la barre système, surface de contenu superposée, zoom lié au défilement si le mouvement est activé. Quatre destinations, tiroir et menu contextuel inchangés. Contrats et droits métier inchangés.

Cette passe traite la composition de B01 et L01, pas l'ensemble du registre. Les assertions Android demandent les deux actions au-dessus de la barre. Captures, navigation, interaction réelle et conformité aux références restent à constater sur le candidat avant de déclarer ces entrées qualifiées.

## Passe Android : patrimoine et justificatifs

Patrimoine : filtre local sur les biens déjà autorisés, recherche logement / site / quartier, compteur réel des résultats, retour à la liste complète en un geste. Justificatifs : période et identifiant officiel plus faciles à repérer, source des données inchangée, aperçu locataire protégé et téléchargement/partage inchangés. Les états vide, échec et accès existants restent distincts. Pas de nouveaux tarifs, données, photos ni droits.

Recette du retour Marketplace : le dernier relevé de l’accueil était à 11/12, avec un toucher témoin non reçu. Le candidat essaie une autre association du périphérique tactile du seul émulateur de CI et envoie une pression explicite. Aucune assertion de sécurité, progression, annulation ou validation n’est retirée. La réussite de la recette et le rendu des deux nouveaux écrans restent à constater sur ce candidat.

## Passe Android : loyers et encaissements

- **B14 — Encaissement bailleur :** l’échéance est identifiée par logement et date si ces données sont disponibles ; le solde est affiché séparément. Montant et moyen de paiement sont côte à côte si la largeur et le réglage de texte le permettent, empilés sinon. Le contrôle de confirmation et la production de reçus et quittances restent inchangés. L’historique vide est explicite.
- **L07–L09, L13–L14 — Déclaration locataire :** échéances triées, solde de l’échéance sélectionnée distinct du montant à déclarer, retour serveur en tête du parcours, historique identifié. « Rien à régler » reste séparé des états d’attente et d’échec. Une déclaration n’est pas un paiement confirmé.
- Recettes enrichies dans le parcours existant (solde réel bailleur/locataire, état vide et titre d’historique). Conformité visuelle et recette de l’ensemble des planches non acquises.
- **M02–M04 — Recherche Marketplace :** nombre de biens sur la page (pas un total estimé), filtres repliés seulement après chargement réussi, retour à la recherche sans filtres et aide en cas de zéro résultat. Retour prédictif Marketplace encore ouvert.

## Lots et critères communs

- A : accès, sécurité, expiration, langues.
- B : patrimoine, finances, contrats et états des lieux.
- L : logement, règlements et documents.
- M : recherche, annonce, galerie et rédaction.
- S : interventions, missions, aide et caméras.
- P : abonnement, statut serveur et QR.
- C : compte, profil, notifications, archive et documents.
- D : espaces délégués et autorisations.
- X : décliner et qualifier par profil, données et issue réelle.

- Référence de navigation : quatre destinations Android au dernier prompt, tiroir pour le secondaire, actions d’écran à droite. Une composition par intention, pas de bibliothèque de formulaires empilés.
- Blanc/Manrope, photos réelles pleine largeur sous les barres système uniquement où elles servent l’usage, surfaces denses mais cibles lisibles. Les transitions n’ajoutent ni résultat ni attente métier fictifs.
- Pour chaque planche : relever parcours, chargement/vide/erreur/permission, preuve visuelle, preuve interactive, contraste et grands caractères, puis rattacher le run ou la capture à la révision. Marquer non applicable avec motif pour un état qui n'existe pas dans les contrats, sans inventer l’état.

| ID | Planche | Point d’entrée à vérifier | Avancement de cette passe |
| --- | --- | --- | --- |
| A01 | Bienvenue chez vous | MainActivity | À rapprocher et qualifier individuellement |
| A02 | Se connecter | MainActivity | À rapprocher et qualifier individuellement |
| A03 | Retrouver mon accès | MainActivity | À rapprocher et qualifier individuellement |
| A04 | Configurer mon accès | ActivationV2 | Première connexion : modifié dans cette passe, à qualifier |
| A05 | Sécuriser cet appareil | LocalAccessPin | À rapprocher et qualifier individuellement |
| A06 | Choisir mon espace | Famille : MainActivity · ActivationV2 · LocalAccessPin | À rapprocher et qualifier individuellement |
| A07 | Connexion impossible | MainActivity | À rapprocher et qualifier individuellement |
| A08 | Langue de l’application | MainActivity · LoyableTransverse | À rapprocher et qualifier individuellement |
| A09 | Votre session a expiré | MainActivity | À rapprocher et qualifier individuellement |
| B01 | À suivre aujourd’hui | OwnerHomeHoldings · LivingSections | À rapprocher et qualifier individuellement |
| B02 | Mon patrimoine | PropertyWorkspace | À rapprocher et qualifier individuellement |
| B03 | Studio à Bonamoussadi | OwnerPropertyStory | Fiche propriétaire : modifié dans cette passe, à qualifier |
| B04 | Immeubles et logements | PropertyWorkspace | À rapprocher et qualifier individuellement |
| B05 | Ajouter un logement | PropertyWorkspace | À rapprocher et qualifier individuellement |
| B06 | Photos du logement | LivingProfilePhoto · PropertyWorkspace | À rapprocher et qualifier individuellement |
| B07 | Mes locataires | PropertyWorkspace · TenantAccounts | À rapprocher et qualifier individuellement |
| B08 | Dossier du locataire | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B09 | Bail du logement | PropertyWorkspace | À rapprocher et qualifier individuellement |
| B10 | Gérer le bail | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B11 | Loyers à suivre | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B12 | Déclaration à vérifier | PropertyAdvanced | À rapprocher et qualifier individuellement |
| B13 | Journal des encaissements | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B14 | Enregistrer un encaissement | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B15 | Calendrier | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B16 | Préparer le contrat | PropertyDraftPanel | Contrats : modifié dans cette passe, à qualifier |
| B17 | État des lieux | PropertyDraftPanel | États des lieux : modifié dans cette passe, à qualifier |
| B18 | Renouveler le bail | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B19 | Préavis ou clôture | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B20 | Quittances émises | ReceiptArchive | À rapprocher et qualifier individuellement |
| B21 | Valider cet encaissement ? | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B22 | Charges et dépenses | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B23 | Avances et cautions | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B24 | Bilans | OwnerInsightPanel | À rapprocher et qualifier individuellement |
| B25 | Ajouter un mouvement | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| B26 | Relancer une échéance | Famille : OwnerHomeHoldings · PropertyWorkspace · PropertyAdvanced · PropertyDraftPanel · PropertyFinance · ReceiptArchive | À rapprocher et qualifier individuellement |
| L01 | Bonjour, Aïcha | LivingSections | À rapprocher et qualifier individuellement |
| L02 | Mon logement | TenantDossiers | Bail actif : période et loyer regroupés, bailleur distinct, retour fixe en fenêtre sécurisée ; à qualifier |
| L03 | Mes documents | Famille : TenantDossiers · PropertyAdvanced · ReceiptArchive · LivingSections | À rapprocher et qualifier individuellement |
| L04 | Mes loyers | PropertyAdvanced | À rapprocher et qualifier individuellement |
| L05 | Mes quittances | ReceiptHistory | À rapprocher et qualifier individuellement |
| L06 | Quittance de loyer | ReceiptArchive | Lecture textuelle en CI (c067318f) |
| L07 | Échéance de décembre | Famille : TenantDossiers · PropertyAdvanced · ReceiptArchive · LivingSections | À rapprocher et qualifier individuellement |
| L08 | Comment avez-vous payé ? | Famille : TenantDossiers · PropertyAdvanced · ReceiptArchive · LivingSections | À rapprocher et qualifier individuellement |
| L09 | Déclarer un paiement | PropertyAdvanced | Reprise de déclaration en CI (c067318f) |
| L10 | Rien à régler | PropertyAdvanced | À rapprocher et qualifier individuellement |
| L11 | Consulter un document | Famille : TenantDossiers · PropertyAdvanced · ReceiptArchive · LivingSections | À rapprocher et qualifier individuellement |
| L12 | Envoyer cette déclaration ? | Famille : TenantDossiers · PropertyAdvanced · ReceiptArchive · LivingSections | À rapprocher et qualifier individuellement |
| L13 | Déclaration reçue | PropertyAdvanced | À rapprocher et qualifier individuellement |
| L14 | Déclaration à corriger | PropertyAdvanced | À rapprocher et qualifier individuellement |
| M01 | Trouvez votre prochain logement | B5Pages | À rapprocher et qualifier individuellement |
| M02 | Logements à Douala | B5Pages | À rapprocher et qualifier individuellement |
| M03 | Affiner la recherche | B5Pages | À rapprocher et qualifier individuellement |
| M04 | Aucun logement trouvé | B5Pages | À rapprocher et qualifier individuellement |
| M05 | Autour de moi | Famille : B5Pages · MarketNativeDetail · MarketOwnerPanel | À rapprocher et qualifier individuellement |
| M06 | Studio lumineux | MarketNativeDetail | Fiche : prix et localisation sous la photo, réessai sur erreur, galerie rapprochée et actions épinglées ; à qualifier, geste prédictif encore ouvert |
| M07 | Demander une visite | MarketNativeDetail | Demande depuis la barre fixe ; WhatsApp distinct d’un rendez-vous confirmé ; à qualifier |
| M08 | Faire une proposition | MarketNativeDetail | À rapprocher et qualifier individuellement |
| M09 | Mes annonces | MarketOwnerPanel | À rapprocher et qualifier individuellement |
| M10 | Préparer une annonce | Famille : B5Pages · MarketNativeDetail · MarketOwnerPanel | À rapprocher et qualifier individuellement |
| M11 | Aperçu de l’annonce | Famille : B5Pages · MarketNativeDetail · MarketOwnerPanel | À rapprocher et qualifier individuellement |
| M12 | Contacter le bailleur | MarketNativeDetail | À rapprocher et qualifier individuellement |
| M13 | Cette annonce n’est plus visible | Famille : B5Pages · MarketNativeDetail · MarketOwnerPanel | À rapprocher et qualifier individuellement |
| M14 | Photos du logement | MarketNativeDetail | Galerie : modifié dans cette passe, à qualifier |
| S01 | Mes services | Famille : TenantDossiers · MaintenanceFollowup · MaintenanceReview · LoyableTransverse · B5Pages | À rapprocher et qualifier individuellement |
| S02 | Signaler un problème | TenantDossiers | Formulaire dédié en fenêtre sécurisée, brouillon préservé ; à qualifier |
| S03 | Suivre mon signalement | TenantDossiers · MaintenanceFollowup | Suivi visible sans ouvrir la saisie ; état issu du serveur, à requalifier sur ce candidat |
| S04 | Besoin d’aide ? | LoyableTransverse | À rapprocher et qualifier individuellement |
| S05 | Questions fréquentes | Famille : TenantDossiers · MaintenanceFollowup · MaintenanceReview · LoyableTransverse · B5Pages | À rapprocher et qualifier individuellement |
| S06 | Mes missions | B5Pages | À rapprocher et qualifier individuellement |
| S07 | Mission de maintenance | MaintenanceFollowup · MaintenanceReview | Détail d’intervention : modifié dans cette passe, à qualifier |
| S08 | Équipements et caméras | Famille : TenantDossiers · MaintenanceFollowup · MaintenanceReview · LoyableTransverse · B5Pages | À rapprocher et qualifier individuellement |
| P01 | Mon abonnement | BillingPanel | Synthèse de statut distincte des actions ; à qualifier |
| P02 | Choisir une offre | BillingPanel | Offres comparables, barème et offre gratuite accessibles sans surcharger la page ; à qualifier |
| P03 | Payer l’abonnement | BillingPanel | Choix adaptatifs et montant autoritatif en premier plan ; à qualifier |
| P04 | Rapprocher mon paiement | BillingPanel | À rapprocher et qualifier individuellement |
| P05 | Vérification en cours | BillingPanel | État attente explicite, distinct d’un paiement confirmé ; à qualifier |
| P06 | Mon QR LOYABLE | LandlordQrPanel | QR bailleur : modifié dans cette passe, à qualifier |
| P07 | Mon QR n’est pas actif | LandlordQrPanel | États QR : modifié dans cette passe, à qualifier |
| P08 | Échéance d’abonnement | BillingPanel | À rapprocher et qualifier individuellement |
| P09 | Mon QR locataire | Famille : BillingPanel · LandlordQrPanel · LandlordSticker | À rapprocher et qualifier individuellement |
| C01 | Votre espace LOYABLE | Famille : LivingDirectDestination · LoyableTransverse · LivingProfilePhoto · OwnerDrive · CollaboratorWorkspace | À rapprocher et qualifier individuellement |
| C02 | Mon compte | Famille : LivingDirectDestination · LoyableTransverse · LivingProfilePhoto · OwnerDrive · CollaboratorWorkspace | À rapprocher et qualifier individuellement |
| C03 | Notifications | LoyableTransverse | À rapprocher et qualifier individuellement |
| C04 | Archives | LoyableTransverse | À rapprocher et qualifier individuellement |
| C05 | Modifier mon profil | LivingProfilePhoto | Profil : modifié dans cette passe, à qualifier |
| C06 | Collaborateurs et accès | Famille : LivingDirectDestination · LoyableTransverse · LivingProfilePhoto · OwnerDrive · CollaboratorWorkspace | À rapprocher et qualifier individuellement |
| C07 | Documents et Drive | OwnerDrive | À rapprocher et qualifier individuellement |
| C08 | Apparence | Famille : LivingDirectDestination · LoyableTransverse · LivingProfilePhoto · OwnerDrive · CollaboratorWorkspace | À rapprocher et qualifier individuellement |
| D01 | Mon espace délégué | Famille : ArchitecturePanel · CollaboratorWorkspace · B5Pages · LoyableTransverse | À rapprocher et qualifier individuellement |
| D02 | Inviter un collaborateur | CollaboratorWorkspace | À rapprocher et qualifier individuellement |
| D03 | Droits du collaborateur | CollaboratorWorkspace | À rapprocher et qualifier individuellement |
| D04 | Mes dossiers de gestion | Famille : ArchitecturePanel · CollaboratorWorkspace · B5Pages · LoyableTransverse | À rapprocher et qualifier individuellement |
| D05 | Mes rapports d’associé | Famille : ArchitecturePanel · CollaboratorWorkspace · B5Pages · LoyableTransverse | À rapprocher et qualifier individuellement |
| D06 | Mon accueil conciergerie | Famille : ArchitecturePanel · CollaboratorWorkspace · B5Pages · LoyableTransverse | À rapprocher et qualifier individuellement |
| D07 | Mon espace publication | Famille : ArchitecturePanel · CollaboratorWorkspace · B5Pages · LoyableTransverse | À rapprocher et qualifier individuellement |
| D08 | Assistance autorisée | LoyableTransverse | À rapprocher et qualifier individuellement |
| X01 | Chargement des logements | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X02 | Accès non autorisé | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X03 | Utiliser votre position ? | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X04 | Ajouter une photo | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X05 | Vous êtes hors connexion | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X06 | Vérifier avant de confirmer | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X07 | Action terminée | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X08 | Impossible de terminer | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X09 | Aucun élément pour l’instant | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X10 | Quitter sans enregistrer ? | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X11 | Télécharger ou partager | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
| X12 | Actions de cet écran | Famille : LivingDesignSystem · LivingSkeleton · LivingReadRetry · fenêtres de parcours | À rapprocher et qualifier individuellement |
