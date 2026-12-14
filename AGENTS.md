# Instructions agents — Famille NAXA

## STANDARD GROUPE NAXA — CGU INTÉGRÉES ET EXPÉRIENCE DE CONNEXION (14/12/2026)

**Décision explicite du propriétaire : applicable à NAXA+, JOBLY et à chaque application de FAMILLE-NAXA, présente ou future.** Référence visuelle validée : les trois captures du 14/12/2026 (1050307.jpeg, Screenshot_20261214-205538.jpg, Screenshot_20261214-205544.jpg). Présenter sur l'écran de connexion/entrée la phrase exacte « En continuant, j'accepte les Conditions Générales d'Utilisations. » Seuls les mots « Conditions Générales d'Utilisations » constituent le lien souligné, accessible au clavier et au lecteur d'écran. Disposition discrète, lisible, non intrusive, immédiatement au-dessus du bouton principal de continuation (Se connecter, Créer mon compte ou Continuer selon le parcours), afin que la mention et le lien soient visibles avant l'action. Ne jamais placer cette phrase sous le bouton. Aucun écran autonome, badge, popup ni bouton de déclaration de majorité dans le parcours Android ordinaire. Ne pas remplacer les contrôles d'éligibilité serveur, les vérifications KYC légalement/métier nécessaires ni les consentements distincts obligatoires. Ne jamais enregistrer une acceptation par la simple ouverture du panneau. L'action volontaire de continuation, avec mention préalablement visible, déclenche l'acceptation selon le contrat existant et la version applicable ; conserver la traçabilité requise et ne pas précocher/contourner les consentements. Les comptes ayant déjà accepté une version applicable ne doivent pas subir de sollicitation répétitive inutile.

**Interaction et design obligatoires :** au clic sur le lien, ouvrir une feuille modale native (Material 3 ModalBottomSheet pour Compose) de grande hauteur, fond clair adapté au thème, coins supérieurs arrondis, fond d'origine assombri et visible au-dessus, titre fixe en gras « Conditions Générales d'Utilisations », bouton X accessible en haut à droite, corps indépendant défilant verticalement, marges régulières, titres d'articles numérotés en gras, paragraphes et listes à puces, respect Edge-to-Edge et des insets système. Fermeture via X et Retour natif : restitution de l'écran précédent et des champs saisis ; aucune navigation vers un navigateur externe, aucun bouton d'acceptation supplémentaire dans la feuille, aucune acceptation implicite par fermeture. Lecture possible hors connexion à partir d'un document embarqué/versionné. Respect du français et de l'anglais si l'application est bilingue, des tailles de texte système, du contraste et du thème de chaque marque. Réutiliser un composant commun là où les architectures le permettent, sans couplage des identités ni des données.

**Socle de contenu fourni par le propriétaire — reproduire la structure et le sens des captures, puis intégrer les dispositions spécifiques existantes sans régression :**
1. Acceptation des conditions : « Bienvenue dans nos Conditions de service. Ces conditions régissent votre utilisation de nos services et établissent le cadre juridique de notre relation avec vous en tant qu'utilisateur. » L'accès et l'utilisation sont soumis aux conditions et règles applicables ; en cas de désaccord, ne pas utiliser le service. Insérer dans les CGU uniquement les conditions d'âge/éligibilité propres à l'application (NAXA+ : 18 ans minimum selon la règle existante ; ne pas imposer automatiquement le même seuil à toutes les autres applications).
2. Licence d'utilisation : permission d'utiliser les ressources et logiciels dans le cadre de la licence accordée, sans transfert de propriété ; conserver les restrictions sur la copie/modification non autorisée, présentation/diffusion non autorisée, décompilation/rétroconception, suppression des mentions de propriété et transfert/mise en miroir non autorisés. La référence mentionne un usage personnel non commercial ; ne pas l'appliquer littéralement aux ERP, recruteurs et clients professionnels autorisés par leur contrat.
3. Clause de non-responsabilité : les captures présentent les ressources « tels quels », sans garanties d'exactitude, de résultats ni de fiabilité. Adapter aux engagements de service, obligations professionnelles et droits impératifs ; ne pas effacer les responsabilités existantes.
4. Limitations : la référence vise les dommages, pertes de données/profits et interruptions d'activité. Encadrer la limitation par le droit applicable et les engagements contractuels ; aucun retrait de protections ou droits impératifs.
5. Révisions : la référence prévoit des révisions des conditions et l'application de la version en vigueur. Conserver version/date, information des utilisateurs et nouvelle acceptation lorsque nécessaire ; ne pas supprimer les mécanismes légaux existants.

**Garde de contenu :** les cinq rubriques sont le socle rédactionnel commun issu des captures, pas une certification juridique ni un remplacement aveugle des CGU existantes. Préserver les clauses spécifiques (pharmacie, données de santé, recrutement, ERP, paiements, abonnements, confidentialité, droits et réclamations), et faire valider la formulation juridique avant publication commerciale. Les conditions d'âge ne sont plus des éléments d'interface autonomes ; maintenir la sécurité et les refus côté serveur. Le mandat immédiat porte sur Android ; l'extension à d'autres supports ne doit pas supprimer les protections existantes sans mandat. État au 14/12/2026 : standard documentaire validé par le propriétaire, implémentation et recettes par application non encore attestées. Ne pas déclarer la refonte appliquée sur la seule base de cette inscription.

## Gouvernance
- Travailler sur `main` uniquement ; pas de branche ni PR sans demande explicite.
- Aucun déploiement, migration Supabase Production ou publication APK sans autorisation explicite distincte.
- Ce dépôt `FAMILLE-NAXA` est le monorepo ; le dépôt historique `NAXA` reste une source documentaire historique.
- Dépôt public : aucun secret, token, mot de passe, OTP, dump ou donnée personnelle réelle.

## Méthode obligatoire
**audit → contradiction → cause racine → correction → test/preuve → documentation → état**.
- Séparer décisions validées, propositions et points ouverts.
- Ne jamais inventer un test, une preuve ou une validation.
- Ne pas déclarer VERT sur la seule base d'un build.
- Marquer PARTIEL ou BLOQUÉ si les critères ne sont pas prouvés.
- Préserver les ressources existantes ; préférer les changements additifs et réversibles.

## Architecture
- Dix applications autonomes, identités, parcours et permissions indépendants.
- Packages communs uniquement après audit de compatibilité.
- Isolation inter-applications et inter-organisations contrôlée côté serveur/RLS.
- Aucune clé `service_role` côté client.
- Android par APK depuis le site officiel NAXA, sans Play Store.

## Instruction obligatoire spécifique à COTIZ
- Avant toute intervention sur COTIZ, lire intégralement [le prompt maître d'exécution COTIZ](docs/cotiz/COTIZ_PROMPT_MAITRE_EXECUTION.md), le CDC V2.1 et la continuité. Appliquer ses six portes par bulk, les preuves et le cycle contradictoire, sans déroger aux règles générales ci-dessus ni aux restrictions explicites de la passe. Cette instruction ne modifie pas le périmètre des autres applications.
