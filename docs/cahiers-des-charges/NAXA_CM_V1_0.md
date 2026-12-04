# NAXA.CM — Cahier des charges du portail institutionnel et commercial
**Version : V1.0 — 29 novembre 2026**  
**Statut : cadrage produit et direction artistique validés dans leur principe ; arbitrages détaillés et preuves techniques à obtenir.**  
**Domaine cible :** https://naxa.cm — **Hébergement imposé :** Cloudflare Pages.  
**Dépôt :** FAMILLE-NAXA, branche main. **Responsable de validation :** direction NAXA.

## 1. Vision et objectifs
NAXA.CM est la porte d'entrée officielle de l'écosystème NAXA, et non un catalogue de logiciels ni un ERP supplémentaire. Il doit inspirer la confiance, expliquer la valeur métier, orienter les visiteurs vers la solution appropriée, permettre de découvrir et tester les produits, accéder à leur version Web et obtenir les APK Android officiels. Positionnement initial : Cameroun, ambition africaine. Publics : entrepreneurs, commerçants, dirigeants, collaborateurs, bailleurs, établissements scolaires, parents, candidats et partenaires selon les produits.
Concept directeur retenu : « Un monde de solutions, une seule adresse ». Direction éditoriale : maison technologique africaine, institutionnelle, humaine et commerciale.
Propositions de signature à soumettre au choix final : « L'ambition prend forme. » ; « Votre ambition. Notre technologie. » ; « L'Afrique entreprend. NAXA l'accompagne. ». Proposition de titre d'accueil : « Nous construisons les outils de ceux qui construisent l'Afrique. ». Ne pas présenter de signature comme marque déposée ni de chiffres, témoignages ou certifications non vérifiés.

## 2. Direction artistique — exigence non négociable
La conception doit atteindre le niveau d'exigence d'un web designer senior : composition sur mesure, direction photographique, rythme éditorial, typographie, grille et interactions cohérentes. Aucun rendu de template génératif ou de dashboard SaaS sur la vitrine. Références de qualité, non modèles à reproduire : Apple (produit et précision), Stripe (lisibilité de l'écosystème), Aesop (édition et matière), Airbnb (photographie humaine). Ne copier aucun asset, logo, mise en page distinctive ou texte de ces références.
- DA-01 : grille asymétrique, 12 colonnes desktop, 8 tablette, 4 mobile ; largeur éditoriale maîtrisée ; marges fluides, alignements rigoureux, espaces négatifs et alternance de pleines largeurs et de doubles colonnes. Valeurs initiales indicatives : gouttières 24–32 px desktop, 16 px mobile ; marges 20–64 px.
- DA-02 : **charte officielle NAXA validée le 29/11/2026 : vert 30 %, jaune canari 30 %, blanc 15 %, noir 10 %, bleu 5 %, rouge canari 5 %, orange 5 %.** Cette décision remplace la palette ivoire/vert profond initiale. Les proportions sont une cible d'équilibre visuel global de la marque, hors photographies et captures métier, non une contrainte mécanique par écran. Nuances HEX proposées pour maquettes (à valider sur le logo et les supports officiels) : vert #008C45, jaune canari #FFE32B, blanc #FFFFFF, noir #151515, bleu #1976D2, rouge canari #F04438, orange #F78B24. Charte appliquée aux éléments de marque, typographie, filets, pictogrammes, boutons et détails éditoriaux, sans aucune carte à fond coloré. Fond de contenu blanc, textes noirs, contrastes WCAG 2.2 AA vérifiés. Les proportions restent une référence identitaire, et ne doivent jamais forcer de grandes surfaces colorées artificielles. Préserver les chartes propres aux produits sur leurs fiches et captures. Logo officiel à récupérer, aucune refonte sans validation.
- DA-03 : typographie éditoriale avec titres expressifs et corps très lisible ; deux familles maximum, polices licenciées et auto-hébergées si autorisé, couverture des caractères FR/EN/Fulfulde. Échelle indicative : H1 44–88 px desktop / 34–48 mobile, corps 16–20 px ; interlignes et longueur de lecture réglés optiquement. Pas de titres partout surdimensionnés.
- DA-04 : photographies authentiques de professionnels et lieux africains : commerce, restaurant, hôtel, école, entreprise, services. Cohérence de lumière, cadrage, matière, couleurs et droits ; représentation digne, non stéréotypée. Aucune photographie générée dans ce chantier ; privilégier exclusivement des photographies réelles, sourcées et autorisées à l’usage commercial. Masters HD/UHD (cible 3840 px côté long, minimum 2560 px pour les grands visuels quand disponible), sans agrandissement artificiel. Conserver durablement les fichiers et preuves de droits dans le dépôt ou un stockage NAXA pérenne approuvé ; servir des fichiers locaux au site ou des URL stables sous contrôle NAXA. Interdiction de hotlink, de liens temporaires/signés expirants et de dépendance à Magnific ou autre service génératif. Ne jamais prétendre qu’une photo montre un client réel NAXA sans preuve. Établir un registre des licences, autorisations, crédits et textes alternatifs. Utiliser de vraies captures de produits avec données de démonstration anonymes.
- DA-05 : interfaces sobres, boutons à angles maîtrisés, liens éditoriaux, séparateurs fins, iconographie fonctionnelle minimale et cohérente. Proscrire : toutes les cartes colorées, même rectangulaires ; privilégier les lignes éditoriales, photos pleine largeur, compositions ouvertes sur fond blanc et séparateurs fins. Proscrire également : cartes arrondies répétitives, ombres lourdes, gradients violet/bleu génériques, néons, glassmorphism gratuit, badges décoratifs, robots, blobs, fausses illustrations futuristes, sections clonées, carrousels automatiques imposés, textes marketing creux et références techniques visibles.
- DA-06 : mouvement discret des photographies réelles (parallaxe légère, recadrage/zoom lent type Ken Burns, fondu à l'entrée ou mouvement au défilement), transitions d'univers ; animations CSS/JS légères sans modification des personnes ni création de nouvelles photos, aucune animation bloquante ; respecter prefers-reduced-motion ; contenu et navigation opérationnels sans animation et sur appareil modeste. Aucun défilement capturé, lecture vidéo forcée ou son automatique.
- DA-07 : livrer wireframes, maquettes haute fidélité desktop/tablette/mobile, états interaction/chargement/vide/erreur, prototype, design tokens, composants documentés et contrôle visuel à partir des maquettes. Revue humaine sur composition, typographie, authenticité, lisibilité et identité. Le choix final des polices, photos, logo et nuances HEX reste soumis à validation ; la répartition des sept couleurs est validée.

### Décision complémentaire — 29/11/2026
Zéro carte colorée sur l’ensemble du portail, y compris catalogue, recommandations, Store, assistance, Academy, formulaires et pages institutionnelles. Les photographies HD/UHD réelles constituent le principal support visuel ; quelques animations de présentation sont autorisées, non obligatoires. Aucun service de génération d’images ni lien éphémère. Recette additionnelle : audit de toutes les routes et états pour absence de cartes colorées, inventaire des médias avec provenance/licence, présence durable des fichiers, chargement responsive et réduction du mouvement. Tant qu’un fichier et sa licence ne sont pas vérifiés, ne pas le déclarer intégré.

## 3. Architecture de l'information
Navigation principale : Solutions, Groupe, Assistance ; accès direct « Ouvrir une application » et choix de langue. Sur mobile menu accessible, fermeture au clavier/retour et accès aux actions prioritaires. Pied de page : solutions, groupe, support, documentation, contact, confidentialité, mentions légales, conditions applicables. Fil d'Ariane sur pages profondes.
| ID | Route cible (FR, localisable) | Contenu |
|---|---|---|
| P01 | / | Accueil éditorial et orientation par métier |
| P02 | /solutions | Répertoire filtrable par activité et recherche |
| P03 | /metiers/:slug | Univers métier, problèmes, parcours, produits recommandés |
| P04 | /solutions/:slug | Fiche produit, bénéfices, fonctions vérifiées, captures, disponibilité, tarifs et actions |
| P05 | /composer | NAXA Business Builder : parcours d'orientation et panier indicatif |
| P06 | /experience | Démonstrations disponibles, isolation des données fictives |
| P07 | /applications | NAXA Store : accès Web et APK officiels par produit |
| P08 | /academy | Guides, tutoriels, formation et recherche |
| P09 | /groupe | Vision, valeurs, présentation institutionnelle et contact |
| P10 | /assistance | FAQ, choix du produit, support et suivi via mécanisme autorisé |
| P11 | /contact | Demandes commerciales et partenariats |
| P12 | /legal/* | Mentions légales, confidentialité et conditions applicables |
| P13 | /404 | Erreur utile et retour aux solutions |
| P14 | /explorer | Ville numérique — HORS PÉRIMÈTRE de la passe actuelle, différée sur décision utilisateur |
Chaque fiche produit doit être partageable et indexable, avec titre, description, URL canonique, visuels et liens contextualisés. Pas de pages factices ou de liens vers des fonctions indisponibles.

## 4. Accueil : storyboard imposé
1. En-tête sobre, logo officiel, navigation et langues.
2. Hero éditorial : sur-titre, message fort, court texte de valeur, CTA « Découvrir nos solutions », photo documentaire majeure (split desktop ou empilement mobile). Aucun moteur de cartes en premier écran.
3. « À chaque métier, sa solution » : index d'activités typographique, lignes et photographie changeante sur interaction volontaire ; navigation directe sans dépendre du survol.
4. Sélection d'univers : compositions différentes (grand visuel, texte court, interface réelle), pas de grille uniforme. Chaque univers conserve sa couleur propre dans le cadre de la marque NAXA.
5. Business Builder : entrée par besoin concret, exemple de combinaison de produits, estimation uniquement si les prix sont validés.
6. Produits en action : captures réelles et accès aux démos ; témoignages uniquement authentifiés et autorisés.
7. Vision institutionnelle : composition éditoriale sur fond blanc, photographie documentaire grand format, texte noir et lien groupe ; aucune carte colorée.
8. Accès Web/APK, assistance, formation puis pied de page. La ville numérique est différée ; aucun lien ni écran public correspondant dans le périmètre actuel.

## 5. Catalogue initial et univers
Le catalogue représente le portefeuille élargi évoqué pour le portail, sans modifier la gouvernance juridique ni le périmètre historique du monorepo. Aucun produit ne doit être déclaré commercialement disponible sans preuve de mise en service.
| Produit | Univers | Domaine cible proposé (non provisionné) |
|---|---|---|
| NAXA | Santé, ERP pharmacie et marketplace (dépôt historique NAXA distinct) | URL officielle à confirmer |
| NAXA SECURITY | Sécurité et pointage | security.naxa.cm |
| NAXA HOTEL | Hôtellerie | hotel.naxa.cm |
| NAXA SERVICES | Pressing, coiffure, parfumerie | services.naxa.cm |
| ZIPPLE | Restaurant, bar, snack | zipple.naxa.cm |
| GRILLAD | Grillades | grillad.naxa.cm |
| BOOTIK | Commerce et distribution | bootik.naxa.cm |
| LOYABLE | Location et immobilier | loyable.naxa.cm |
| KIOSKO | Callbox | kiosko.naxa.cm |
| COTIZ | Finance et cotisations | cotiz.naxa.cm |
| CAMPUS237 | Éducation | campus237.naxa.cm |
| JOBLY | Emploi et recrutement | jobly.naxa.cm |
| WideMeet | Communication et visioconférence | widemeet.naxa.cm |
Les sous-domaines sont des conventions proposées, à vérifier contre les DNS et déploiements existants avant mise en service. NAXA historique et WideMeet peuvent avoir leurs propres sources de release : ne pas les déplacer ni présumer leur présence sur main. Éviter de publier un lien de prévisualisation comme lien commercial.
CAT-01 : registre versionné unique : slug, nom officiel, métiers, descriptions localisées, logo/licences, statut (en préparation / démo / disponible / maintenance), capacités attestées, tarif et référence/version/date, URL Web validée, démo, APK et support. CAT-02 : CTA conditionnels au statut. Si non disponible, fiche informative, contact ou notification facultative consentie ; aucun faux téléchargement. CAT-03 : les tarifs et exceptions proviennent des cahiers produits ; pas de nouveau barème, remise, essai ou engagement inventé. Montants FCFA, périodicité, quantité, taxes applicables et date de validité explicites.

## 6. Fonctions différenciantes
- ORI-01 — Navigation métier : recherche par nom, activité et besoin, synonymes FR/EN/FF, filtres accessibles, résultat vide utile. Choisir un métier doit conduire aux fiches et actions en quelques clics.
- BLD-01 — Business Builder : questionnaire progressif (activité, nombre de sites, effectif facultatif, objectifs, besoins de sécurité/gestion/communication), ou texte libre facultatif. Règles déterministes transparentes à partir du catalogue ; recommandation argumentée, distinction essentiel/optionnel ; modifier, supprimer et comparer. Exemple : deux restaurants + poissonnerie -> ZIPPLE, BOOTIK, options NAXA SECURITY/NAXA/WideMeet selon besoins réels. Estimation reproductible mensuelle/annuelle uniquement sur plans éligibles, prix inconnus « sur devis », avertissement de non-engagement, pas d'addition abusive des fonctions déjà incluses. Pas de paiement ni souscription créée par ce portail sans mandat ultérieur. Partage d'un récapitulatif sans données personnelles. Traitement texte libre local ou encadré ; aucun service IA payant ni envoi de données sensibles sans accord distinct ; fonctionnement sans IA obligatoire.
- EXP-01 — NAXA Experience : démos réelles en lecture ou sandbox réinitialisable, données fictives, pas de clé ni accès production, pas de collecte réelle ni transaction financière. Afficher disponibilité et limites, ne pas simuler une fonction inexistante comme disponible.
- STR-01 — NAXA Store : ouvrir une version Web commerciale validée ou télécharger l'APK Android signé et autorisé. Version, date, taille, OS minimum, SHA-256, historique et aide d'installation ; avertissement de source officielle, vérification d'intégrité, procédure de révocation. Respecter infra/RELEASE_MANIFEST.md ; aucun fichier test ni APK non autorisé. Liens d'artefacts durables, hébergement adapté à leur taille et contrôles d'accès nécessaires ; aucune dépendance à un fichier temporaire GitHub Actions. Pas de Play Store imposé.
- ID-01 — NAXA ID : expérience d'orientation unifiée vers les comptes existants ; possibilité de connexion transversale seulement après arbitrage explicite et preuve de compatibilité avec FAM-014/FAM-018. Pas de nouvelle base d'identité, ni transfert silencieux de jetons, mots de passe, ou droits. Portail public sans compte obligatoire ; les produits conservent leur authentification et autorisations.
- ACA-01 — NAXA Academy : guides par produit/métier, tutoriels, recherche, langue et accessibilité ; contenus et captures versionnés, pas de vidéos de formation fictives.
- SUP-01 — NAXA Assistance : FAQ transversale et par produit, contact, orientation du ticket, accusé de réception lorsque le système existe ; réutiliser le support/Livechat existant si autorisé et qualifié ; sinon contact réel, pas de faux statut en ligne ni de promesse SLA non approuvée. Les coordonnées commerciales doivent être confirmées avant publication.
- CTY-01 — Ville numérique — DIFFÉRÉE, ne pas construire ni qualifier dans la passe actuelle : exploration optionnelle d'une composition urbaine éditoriale (commerce, restaurant, hôtel, école, bureau, etc.) ; chaque bâtiment ouvre sa fiche produit ; 2D légère prioritaire, 3D seulement si budget et performance validés ; navigation par clavier et liste équivalente. Pas de style futuriste générique ni de dépendance de navigation à une scène.

## 7. Administration et données
ADM-01 : catalogue, traductions, médias, guides et liens gérés en source versionnée via Git avec revue ; si interface d'administration requise, réutiliser la console interne existante après audit, sans construire un cockpit supplémentaire. Historiser auteur/date/version, séparer brouillon et publication, rollback.
ADM-02 : toute demande commerciale/support requiert minimisation, consentement lorsque nécessaire, validation serveur, antispam et limitation de débit, règles de conservation et accès restreints. Aucun secret, donnée client réelle, export ou jeton dans le dépôt public. Pas de données métier cross-app, ni de transaction métier détaillée dans le portail.
ADM-03 : si persistance nécessaire, réutilisation du backend existant après audit et autorisation ; RLS/permissions minimales, tests d'isolation, journaux privés ; aucune migration de production dans ce chantier documentaire.

## 8. Architecture et déploiement Cloudflare Pages
TEC-01 : application Web mobile-first indépendante proposée sous apps/web/naxa-portal, TypeScript strict et rendu statique/prérendu des pages publiques ; choisir l'outillage compatible avec le monorepo après audit (pas de migration des autres applications). Réutiliser composants fonctionnels compatibles sans importer leur apparence de dashboard. Amélioration progressive, routes accessibles sans JS pour contenus essentiels.
TEC-02 : Cloudflare Pages exclusivement, projet proposé naxa-portal, GitHub FAMILLE-NAXA, branche de production main ; build ciblé sur le portail, installation verrouillée, dossier d'artefact statique (à confirmer selon framework), previews distinctes, variables publiques minimales, secrets uniquement côté serveur. Si Pages Functions nécessaires, justifier leur périmètre, vérifier quotas/coût et compatibilité, aucune dépense non approuvée. Pas de Netlify. Pas de déploiement ou changement DNS dans cette phase.
TEC-03 : rattacher naxa.cm au projet Pages après autorisation explicite, vérifier propriété/zone, DNS, certificat HTTPS et redirection www vers domaine canonique ; préserver les enregistrements existants (notamment messagerie et sous-domaines). Inventorier les DNS et les URLs réellement déployées ; ne pas écraser les projets Cloudflare des autres produits. Preview avant production, contrôle de santé et retour au déploiement précédent documenté.
TEC-04 : sécurité : HTTPS, CSP testée, HSTS après vérification, Referrer-Policy, X-Content-Type-Options, frame-ancestors, CORS minimal, validation des redirections externes et allowlist des liens de produits. Pas de secrets dans bundle, source maps publiques contenant des données sensibles, service_role côté client, PIN/OTP, ni identifiants de test en production.
TEC-05 : SEO et contenu : HTML sémantique, sitemap, robots, canonical, hreflang, Open Graph, données structurées véridiques, 404 ; previews non indexables. FR/EN/Fulfulde intégralement traduits et revus par locuteur compétent ; sélecteur explicite, persistance du choix, pas de traduction incomplète affichée comme finie.
TEC-06 : performance mobile : AVIF/WebP avec srcset/sizes adaptatifs (480, 768, 1280, 1920, 2560, 3840 px selon source et usage), JPEG de secours si nécessaire, dimensions intrinsèques et point focal ; préserver masters HD séparés des dérivés web, image hero prioritaire, lazy loading sous la ligne de flottaison, fontes subset, pas de vidéo lourde au chargement. Cibles proposées à vérifier : LCP <= 2,5 s, INP <= 200 ms, CLS <= 0,1 au 75e percentile en données terrain lorsque disponibles ; avant lancement mesures labo documentées en mobile réseau limité (ne pas confondre TBT et INP), JS initial compressé cible <= 150 Ko pour accueil, transfert initial cible <= 750 Ko. Dérogation documentée et validée. Démos chargées à la demande ; ville numérique différée.
TEC-07 : accessibilité cible WCAG 2.2 AA ; navigation clavier, focus, contrastes, zoom 200 %, reflow à 320 px, libellés, alt, formulaires et messages accessibles, sous-titres/transcriptions, réduction mouvement. Contrôles automatisés et manuels.
TEC-08 : mesure commerciale limitée aux parcours utiles (fiche, recommandation, ouverture Web, demande support, téléchargement), sans traceurs non essentiels avant consentement applicable, ni PII dans événements ; aucune statistique fictive. Conditions légales, privacy, identité juridique et droits de média à valider avant publication.

## 9. Plan de réalisation par lots
| Lot | Contenu | Porte de sortie |
|---|---|---|
| B0 | Audit docs, registre produits, DNS et assets ; maquettes et design system | arbitrages documentés, maquettes revues, aucun faux asset |
| B1 | Shell, accueil, navigation, univers, fiches, pages groupe/légales, i18n | parcours responsive, visuels et contenu conformes |
| B2 | Catalogue, recherche, Business Builder, accès Web, Store | recommandations et tarifs testés, statut/URL/APK contrôlés |
| B3 | Experience, Academy, support, contact (ville numérique exclue) ; NAXA ID limité à orientation | parcours de bout en bout, sécurité et alternatives accessibles |
| B4 | SEO, performance, a11y, sécurité, CI, preview Cloudflare et documentation | preuves de qualification ; production seulement avec accord |
Réutiliser les modules existants uniquement après audit de compatibilité. Exécuter en parallèle les travaux indépendants et les recettes ; traiter les causes racines, pas de suppression de contrôles pour obtenir du vert. Interdiction d'élargissement fonctionnel sans décision explicite.

## 10. Recette et définition de terminé
Chaque ID d'exigence ci-dessus doit figurer dans une matrice de conformité reliée à pages/composants, scénario, commit, run et preuve. États : NON DÉMARRÉ, PARTIEL, BLOQUÉ, VERT (uniquement preuve).
| Recette | Critère attendu |
|---|---|
| R01 | Accueil, header/footer et 13 fiches sans références techniques ni faux contenus ; comparaison visuelle aux maquettes validées |
| R02 | Recherche par métier, synonymes, résultats vides, liens directs et clavier ; mobile/tablette/desktop |
| R03 | Builder mono/multiactivité, modification, tarifs connus/inconnus, exceptions, pas de double comptage ; pas d'inscription imposée |
| R04 | Catalogue : disponibilité, liens externes réels, non-disponibles non cliquables en production, refus d'URL non autorisée |
| R05 | APK autorisé, version et empreinte vérifiées ; indisponibilité, révocation et lien invalide traités sans faux succès |
| R06 | Démo isolée, reset, pas de compte/data de production, pas de transaction |
| R07 | FAQ, Academy, formulaire, erreur réseau/validation, anti-spam, confirmation réelle ; aucun secret exposé |
| R08 | Identité : pas de fuite de session ni de permission entre produits ; redirection autorisée |
| R09 | Ville : DIFFÉRÉE, non applicable à la passe actuelle |
| R10 | FR/EN/FF : couverture et relecture, absence de clés manquantes, formats locaux |
| R11 | Accessibilité : axe + audit manuel, navigation clavier, zoom, contraste, lecteurs d'écran sur parcours critiques |
| R12 | Performance : mesures reproductibles mobile et desktop, budget, images et fontes |
| R13 | SEO : HTML, sitemap, canonical, hreflang, 404, previews non indexées |
| R14 | CI : lint, types, tests unitaires et intégration, E2E Playwright Chromium + navigateur mobile émulé ; traces et captures |
| R15 | Cloudflare : build ciblé, preview HTTPS, smoke routes/liens, isolation des autres apps et procédure rollback ; domaine prod uniquement après accord |
| R16 | Sécurité : secret scan, CSP, entrées malveillantes, anti open redirect, autorisations, absence de données privées |
Critère de lancement : toutes les exigences du périmètre commercial prouvées, aucun défaut bloquant/critique, validation artistique explicite, preuves CI sur commit exact, licences et textes légaux validés, disponibilité et URL des produits vérifiées, preview qualifiée. Les fonctions non encore autorisées ne sont pas faussement marquées vertes. Aucune publication APK, modification DNS ou production sans autorisation distincte.

## 11. Arbitrages ouverts et livrables
Arbitrages : signature finale, nuances HEX exactes, assets et identité officielle, disponibilité effective et sous-domaines des 13 produits, tarifs et références, coordonnées et mentions légales, éventuelle authentification transversale (contradiction FAM-014/FAM-018), support réel et persistance, format final de la ville, choix de l'outillage et budget. Les propositions de nuances HEX, routes, noms de projet, seuils et lots sont des choix de cadrage révisables, pas des décisions commerciales supplémentaires.
Livrables : cahier versionné, registre catalogue sourcé, maquettes et tokens, source Web, configuration Cloudflare non sensible, matrice recettes, preuves CI, rapport de qualification, guide publication/rollback et document de continuité du portail.
Sources internes : [AGENTS](../../AGENTS.md), [décisions](../DECISIONS.md), [architecture](../ARCHITECTURE_CIBLE.md), [distribution APK](../../infra/RELEASE_MANIFEST.md), cahiers produits et décision conversationnelle du 29/11/2026 sur direction artistique et hébergement.
**État B0 : PARTIEL — couverture structurelle qualifiée.** Décision 29/11/2026 : poursuivre tous les points sauf ville numérique (P14/CTY-01/R09 différés, aucune réalisation). 39 compositions éditables couvrant 13 familles de routes P01–P13, chacune en 1440/900/390 px. Les routes dynamiques sont représentées par des modèles métier/produit, pas 13 fiches finalisées séparément. [Figma](https://www.figma.com/design/sXFXjg0Pz0h9GpxtJXLf8B). Audit structurel des 39 frames : 8 débordements corrigés, 0 restant selon le contrôle des dimensions parent/enfant (tolérance 1 px), tous les textes Inter, composants éditables. Capture visuelle échantillon : [Contact desktop](https://www.figma.com/design/sXFXjg0Pz0h9GpxtJXLf8B?node-id=6-460). Pas de validation visuelle exhaustive ni de validation artistique humaine. Aucun média photo incorporé : le dépôt main contient des logos historiques et produits, mais l'audit des chemins d'assets n'établit pas la présence de photographies documentaires officielles, leurs droits ou les captures commerciales. Nuances HEX, logo, médias, textes légaux, URLs, tarifs et démonstrations réels à qualifier. Aucune mise en production ni CI applicative exécutée. Voir le document de continuité B0.

## Décision du 29/11/2026 — visuels produits et NAXA historique
Utiliser exclusivement les visuels directement liés aux produits/services NAXA, prioritairement ceux déjà présents dans NAXA et FAMILLE-NAXA, y compris les branches de travail après inventaire. Aucune photographie de paysage ou institution sans lien métier, aucun nouveau visuel généré, aucun agrandissement présenté comme UHD. Réutiliser le logo officiel, préserver provenance, résolution native et droits. NAXA historique est une solution autonome (ERP pharmacie, marketplace santé) dans le catalogue, sans fusion de dépôts ou de comptes. Sept univers dont santé/pharmacie ; 13 produits dont NAXA. Les visuels existants non authentifiés sont des illustrations, pas des preuves de clients ; publication commerciale soumise à vérification des droits. Ville numérique exclue.

## Décision — Qui sommes-nous ?
Rendre la présentation institutionnelle explicitement accessible par « Qui sommes-nous ? » dans l'en-tête, le pied de page et l'accueil. Conserver la route /groupe/ pour éviter une rupture des liens. Présenter identité, vision, mission, engagements et écosystème des 13 produits (7 univers), en distinguant NAXA marque/initiative et NAXA produit historique. FR/EN ; FF à qualifier. Ne pas inventer de date de création, de statut juridique, de chiffres, de dirigeants ni de références clients. Texte institutionnel proposé à validation éditoriale.

## Décision — direction hybride et widget
Direction validée : élégance institutionnelle, immersion dans les métiers et découverte progressive. Ajouter sans retirer les fonctions existantes : galeries éditoriales sans cartes colorées, logos/visuels exclusivement des produits NAXA, transitions d'entrée et révélation au scroll sans masquage du contenu, respect reduced-motion et pause persistante. Widget jaune canari circulaire en bas à droite sur toutes les pages, pulsation permanente hors réduction/pause, clavier et fermeture Escape. Livechat réel conditionné au raccordement autorisé d'un support transversal ; aucun agent ou envoi simulé. Déploiement de la preview Cloudflare uniquement après recettes vertes de cette évolution, pas de changement DNS ni de publication commerciale des produits.


## Avenant CAT-04 / STR-01 — 04/12/2026 : accès Web direct aux applications connues
Décision utilisateur : un logo produit doit ouvrir l’URL Web stable connue et explicitement documentée, y compris les alias d’hébergement Pages/Vercel déjà utilisés, sans attendre la certification commerciale. L’accès Web connu n’est pas une déclaration de disponibilité actuelle ni une admission de release. Les destinations sont centralisées dans knownWebEntries, limitées aux URL exactes HTTPS documentées ; aucune URL conjecturée, temporaire ou de build immuable. Pour une solution sans URL connue, le logo ouvre sa fiche dans la langue active. Le lien secondaire vers la fiche reste accessible. Les versions commerciales certifiées, leur statut et les APK restent conditionnés au registre signé Ed25519, aux preuves et à la révocation ; STR-01 reste inchangé pour cette catégorie. CAT-04 déroge uniquement à la condition d’affichage des liens Web ordinaires de CAT-02. R05 inchangé. Recette : destinations exactes par produit et langue, absence de liens étrangers et d’APK non admis, libellés distinguant accès Web et certification. Le contrôle de publication intégrale reste inchangé. Destinations initiales : {"loyable":"https://loyable-r0g.pages.dev/","jobly":"https://jobly-c0651.vercel.app/","grillad":"https://grillad.pages.dev/","widemeet":"https://widemeet.pages.dev/"}.
