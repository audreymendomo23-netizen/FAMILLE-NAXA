# GrillaD — Registre de reconstruction immersive Android
13/12/2026 — Passe 1, audit et cadrage de conception ; référence 02b54aa6abf8b4c5020cf4e2db66d846771bed6f. Statut global OUVERT : aucune maquette ni qualification visuelle produite par cette passe.
## Mandat et frontière
Le prompt maître fondateur du 13/12/2026 (22 sections) prévaut pour la présentation Android : reconstruction par intentions et non par reprise des interfaces, L’Atelier, blanc/bordeaux/orange, Manrope, quatre destinations, mouvement contextualisé, conception individuelle et preuves. Préserver intégralement le cahier V1.5, ses arbitrages [V]/[C]/[P]/[O]/[B] et la continuité. Aucun changement Web/PWA, ZIPPLE, My NAXA, autre application, backend, sécurité, tarif ou droit. Réutiliser services, contrats et données sans copier la composition. Les exemples du prompt portant sur livraison, accompagnements vendus, étapes industrielles ou marketplace ne créent pas de nouveaux droits : V1.5 §2.2/4.3 les exclut. Les accompagnements peuvent apparaître sur photos fidèles mais ne deviennent pas une sixième famille ni une ligne vendable. GrillaD Connect seul canal partenaire autorisé, Premium, partenariat bilatéral, commandes et encaissements distincts. Pas de parcours nouveau sans décision métier. Conserver option 2 (R03 différé, A1 non vert).
## Sources vérifiées
- Cahier V1.5, notamment §§1–21 ; GRILLAD_CONTINUITE.md, fin du 13/12.
- Android natif apps/android/grillad/src/main/java/cm/naxa/grillad ; registre GrilladNavigation.kt (23 destinations), ConnectedGrillad.kt (auth, espace connecté et mutations), GrilladCommerceScreens.kt, GrilladDesignSystem.kt, GrilladMotion.kt, GrilladPalette.kt, GrilladTheme.kt, GrilladTypography.kt.
- Nav3 isolé : src/nav3/.../GrilladPageHost.kt ; NavDisplay présent, entrées inactives remplacées par libellé, continuité réelle à qualifier. Build SDK 36 isolé / 35 historique, min 26 ; Navigation 3 1.2.2 et runtime 1.11.4 isolé, sans mise à niveau opportuniste.
- Arbre Android main 108 entrées, Web GrillaD 155 entrées (lecture de référence uniquement). Ces nombres sont des entrées d'arbre, pas des écrans.
- Les quatre vidéos originales et la cinquième référence Liquid Login ont été reçues ; observations et transpositions dans GRILLAD_ANDROID_IMMERSIVE_VIDEO_REFERENCES.md. Aucun média produit réel remplacé.
## Contre-audit
| Écart démontré | Cible | Etat |
|---|---|---|
| Palette système par défaut et palette orange/jaune | Identité stable blanc/bordeaux/orange, dynamiques limitées aux surfaces neutres si compatibles | Ouvert |
| Jakarta/Inter | Manrope local licencié, repli compatible pour glyphes nécessaires | Ouvert |
| Onglet Activité ou Équipe selon rôle | Activité du jour, Nouvelle vente, Préparations, Caisse si permise ; ne jamais élargir les droits pour uniformiser quatre onglets. Destination autorisée de repli pour rôle sans caisse, choix à qualifier | Ouvert |
| NavDisplay remplace entrée inactive par libellé | Etat conservé et retour prédictif réel sans requête ni mutation en double | Ouvert |
| Bibliothèque actuelle reveal, press, tab, fumée, skeleton | Catalogue motion prescrit, variante réduite, preuve vidéo et mesure | Ouvert |
| Compositions répétées de cartes/sections et champs inline | Repenser chaque intention, détail, feuilles contextuelles et caisse rapide | Ouvert |
| Qualification Android physique D02–D07 non acquise | Rejouer sur APK identifié et comptes autorisés, aucune extrapolation des builds | Ouvert |
## Design contract — proposition à valider en maquettes
L’Atelier : blanc #FFFFFF (70 %), bordeaux #701C2F (18 %), orange #F47B20 (7 %), secondaires #F7EBDD #754B35 #25834E #EFB83D #D83B3F #353535 (ensemble 5 %), hors photo/texte. Blanc sur bordeaux, texte foncé sur orange/jaune/crème ; contraste à vérifier par couple, état et mode. Tokens light/dark/pressed/selected/disabled/content/container, rôle sémantique + libellé/icône, sans remplacement arbitraire par Material You. Manrope embarquée après vérification licence/glyphes ; tailles et chiffres tabulaires. Hero 30–45 % sur écrans immersifs, jusqu'à 50 % fiche si utile ; aucune obligation de photo sur caisse rapide, formulaires ou écrans sensibles. Photographie commerciale réelle intacte, ressources d'ambiance distinctes ; logo officiel à vérifier. Motion : 80–180 ms micro, 150–250 sélection, 200–350 composant, 250–450 navigation, 350–600 immersion ; spring, shared element/bounds, container transform, fade through, predictive back, morphing, reveal, parallax, haptique, skeleton, tracking et confirmations réelles. Désactiver effets décoratifs si réduction animation ou appareil modeste ; aucune attente artificielle, aucune confirmation prématurée.
## Registre initial des destinations vérifiées
Chaque ligne = groupe de parcours, non décompte définitif d'écrans. O = propriétaire, M = manager autorisé, V = vendeur ; droits exacts déterminés par serveur, non par ces labels. Chaque ligne reste OUVERTE pour inventaire des sous-états, maquette individuelle et qualification.
| Groupe / destination | Intentions et sous-écrans à décomposer | Composition proposée / action | Garde spécifique |
|---|---|---|---|
| G01 Accueil | Activité, service, site actif, CA, alertes, accès vente | Hero terrain 30–40 % si utile, chiffres immédiats, raccourci nouvelle vente | CA vs encaissement, site/qualité/temps |
| G02 Ventes | Familles, catalogue disponible, article/portion, panier, quantité, paiement, validation, reçu, historique/correction | Grille photo, panier ancré, total fixe, bottom sheet paiement, confirmation courte | Idempotence, quantité réelle, aucune remise non autorisée |
| G03 Catalogue | Menu classique, articles actifs/inactifs, création, variantes, prix, photo, détail, coût | Galerie et filtres horizontaux, fiche photo 40–50 %, éditeur dédié | 5 familles, aucun changement de prix silencieux |
| G04 Préparations | Sélection article, préparé/vendu/restant, saisie, ajustement, bilan | Trois valeurs lisibles, sélection rapide, feuille quantité, historique | Pas de vente simulée ni production industrielle |
| G05 Caisse | Ouverture, fonds initial, solde, opérations, comptage, écart, motif, clôture, historique | Montant dominant, action contextuelle, comptage plein écran | Autorisation, pas de doublon ou clôture fictive |
| G06 Dépenses | Historique, ajout, catégorie, montant, justificatif, correction autorisée | Synthèse puis formulaire court, détail justificatif | Statuts et droits existants |
| G07 Achats | Fournisseurs/intrants, réception, coûts, historiques effectivement disponibles | Recherche, fiche, saisie progressive | Périmètre validé uniquement |
| G08 Rapports | Période, site, famille, vendeur, CA, marge, dépenses, export | Diagrammes accessibles et filtres, détail/export | Coût estimé/incomplet, ventilation et fraîcheur |
| G09 Prévisions | Quantités conseillées, objectifs, données insuffisantes, assistant autorisé | Courbes, cartes de recommandation, explication de qualité | Pas de prédiction inventée ni action automatique sensible |
| G10 Point journalier | Synthèse par service, alertes et historique | Bulletin éditorial, graphiques sobres | Service Africa/Douala, données partielles |
| G11 Équipe | Membres, affectations, demandes, permissions, pointage arrivée/départ, preuve, anomalies | Liste compacte, détail personnel, feuille affectation | Solo/équipe, rôle réel, consentement et refus |
| G12 Notifications | Inbox, détail, lu/non lu, permission push | Fil temporel, actions directes | Pas de données privées écran verrouillé |
| G13 Vidéosurveillance | Site, caméras autorisées, direct, état/erreur | Aperçu puis lecteur, repli réseau | Accès limité, aucune caméra simulée |
| G14 ZIPPLE Connect | Partenaires, demande, acceptation mutuelle, catalogue, réception commande, accept/refus, préparation, prête/remise, historique | Partenaire photo si réelle, file concise, détail et timeline | Premium, séparation complète, états contractuels réels |
| G15 Abonnement | Formule, durée, quote, canal, USSD, preuve, rapprochement, confirmation/expiration | Sélection comparative puis étapes financières | Tarifs du cahier, aucune activation sur simple déclaration |
| G16 Profil | Identité personnelle, modification autorisée, validation | Formulaire en sections, récapitulatif | Pas d'accès à un autre profil |
| G17 Assistance | Centre, nouvelle demande, conversation, appel | Recherche, fil, messages et échecs | Etat d'envoi réel, habilitation |
| G18 Paramètres | Langue, apparence, biométrie/PIN, session/déconnexion, destinations secondaires | Sections courtes, choix et confirmations | Sécurité existante, préférences distinctes des droits |
| G19 Sauvegarde | Sauvegarde/export, téléchargement, erreur et historique autorisé | Fiche état, action et progression réelle | Pas de fuite ni restauration non autorisée |
| G20 Parrainage | Code, historique, droits | Code lisible, partage autorisé | Module commercial seulement si qualifié |
| G21 Politique présence | Règles, horaires/preuve, validation | Formulaire segmenté, aperçu et confirmation | O selon droits, aucune présence artificielle |
| G22 Points de vente | Liste, site actif, création autorisée, mode indépendant/centralisé | Sélecteur site, fiche, carte de comparaison si donnée | Premium et autorisations exactes, isolation |
| G23 Horaires de service | Heure, date d'effet, historique, révision | Sélecteur horaire/date, confirmation | Historique protégé |
## Parcours transversaux à atomiser
A01 démarrage/initialisation, A02 connexion, A03 invitation, A04 récupération, A05 rotation premier accès, A06 activation Identity V2 conditionnelle, A07 verrou local/biométrie, A08 choix Solo/Équipe/Multisite et évolution, A09 choix site, A10 absence d'affectation/plan/restreint, A11 hors ligne/brouillons/lot/journal incertain/conflit, A12 permissions appareil (GPS/photo/notification), A13 confirmation sensible et refus, A14 déconnexion/reconnexion, A15 reçu/export PDF/XLSX. Les fonctions candidates non qualifiées ne deviennent pas commercialement disponibles. Pour chacune des cinq familles, couvrir les variantes pertinentes des G02–G04 sans imposer 5 destinations ni activation de toutes par site.
## Matrice de qualification à compléter écran par écran
Pour chaque sous-écran, attribuer ID unique et documenter profil/permission/architecture/site/famille, intention, composition/hero/source photo, action primaire/secondaire, tokens/contraste, états normal/vide/chargement/erreur/permission/hors ligne/pending/succès/refus lorsque applicables, micro-interaction, entrée/sortie, gestes/retour, source de donnée/contrat, maquette, capture Android réelle, vidéo, comparaison, accessibilité/performance, test fonctionnel et contre-audit indépendant, SHA et état. Aucun état vert sans preuve ; exception documentée. Les lignes ci-dessus ne remplacent pas ces fiches individuelles.
## Ordre des prochains travaux
1. Achever l'inventaire atomique et vérifier chaque correspondance Web/backend autorisée, y compris droits et états ; ne pas muter ces systèmes.
2. Valider système graphique et maquettes individuelles par parcours : accès, vente/préparation/caisse, accueil, fonctions secondaires et Connect. Références vidéo originales à retrouver pour la qualification artistique spécifique.
3. Contre-audit des maquettes avant transposition. Compose natif uniquement ; reprendre moteurs et tests ; pas de faux écran, WebView ou droits simulés.
4. Qualification Android réelle et vidéo (incluant retour/restauration état, performances sur appareil modeste, TalkBack, grande police, clair/sombre, hors ligne) et recettes D02–D07. Mise au vert uniquement sur preuve par SHA.
Cette passe est un premier registre vérifiable, pas une refonte achevée ni un APK nouveau.
