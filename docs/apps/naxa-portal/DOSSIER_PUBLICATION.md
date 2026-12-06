# Dossier de décision — publication de la vitrine NAXA

**État : préparation de décision, pas autorisation de publication.** Révision technique de référence : 219b4719775467ec215e76b45ec98d5bffaeb0e5, CI 47710497139 (6/6), preview https://3c9b60ee.naxa-portal.pages.dev/. Révision de qualification renforcée : c7b84b67236e0cf3c603db611d21bc1997151dbc, run 47713424872 : in_progress / Resolve immutable Cloudflare preview of this exact revision. Ce dossier ne modifie aucun fichier livré ni aucune garde.

## 1. Preuves réutilisables
- 67/67 tests statiques, 186 pages, 744 contrôles hébergés route/viewport (248 FR, 248 EN, 248 AR), 744 locaux, axe automatisé sur toutes les routes, 12 configurations de référence vidéo par recette. Preuves CI : https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/47710497139.
- 3 compositions de 3 écrans authentiques distincts, 8 nouveaux fichiers et le desktop historique LOYABLE. Captures avec fixtures, logos JOBLY fictifs, indicateurs techniques Next.js résiduels, registre mobile LOYABLE vide; les vues mobiles sont Web et non APK. Ces preuves ne sont pas une validation humaine de l'ensemble des contenus ou des droits.
- Accord explicite de mise en production du fondateur enregistré le 06/12/2026. Il ne couvre pas automatiquement les autres approbations. Les 7 approbations restantes sont nulles; 31/31 enregistrements média sans statut existing-commercial-approved et 0/13 manifests commerciaux enregistrés. Ne jamais confondre fichier existant, autorisation d'utilisation, qualification technique et admission commerciale.

## 2. Matrice de décision (9 réserves)

| Réserve | Preuve déjà disponible | Condition manquante / livrable à obtenir | Responsable proposé |
|---|---|---|---|
| legal-identity-and-texts | Page légale, contact et confidentialité en preview | Identité juridique effective de l'éditeur, siège, immatriculation si applicable, mentions et politique validées; le texte actuel précise que les mentions complètes ne sont pas disponibles | Direction / juriste |
| fulfulde-and-english-review | 248 contrôles EN, build sans chaîne non traduite détectée | Relecture humaine EN et Fulfulde, couverture linguistique effective Fulfulde à confirmer; attestation sur version exacte | Relecteurs FR/EN/Fulfulde |
| art-direction-review | 3 compositions, captures relues, recette référence vidéo | Revue finale de l'ensemble du site; décision sur badge Next, logos fictifs, contenu LOYABLE vide et illustrations des autres produits | Direction artistique / fondateur |
| support-and-demo-qualification | Tests mailto, navigation et démos isolées; widget et fallback testés | Preuve de réception/réponse support autorisée et qualification du parcours de démonstration réel, sans promettre d'envoi automatique | Support / QA métier |
| manual-accessibility-and-performance | axe et responsive automatisés, budget transfert testé | Contrôle manuel clavier/lecteur écran, contraste, lisibilité des compositions et performances sur réseau/appareil représentatifs | QA accessibilité |
| cloudflare-preview-and-rollback | Preview immuable validée 219b4719 | Preuve de configuration et d'origine de production, cible de retour arrière identifiée et procédure de rollback validée; aucune bascule réelle à ce stade | Release Engineer |
| arabic-translation-review | 62 routes AR, 248 contrôles hébergés, aucune chaîne détectée par build | Relecture humaine arabe et direction RTL sur contenu final | Relecteur AR |
| media-rights | Sources versionnées et empreintes | Attestation de droits pour chaque média de la liste ci-dessous, y compris éléments tiers incorporés dans les captures. Remplacer ou exclure de la publication les médias sans droits, avec requalification | Direction / gestion des droits |
| product-release-coverage | Accès Web connus distincts des versions certifiées | 13 admissions signées avec preuves de qualification, origine autorisée et métadonnées exigées; registre vide, aucune clé privée dans le dépôt | Responsables produit / sécurité |

## 3. Inventaire à faire valider (31 médias)

| ID | Fichier | Statut actuel | Source et révision |
|---|---|---|---|
| brand-naxa | `media/naxa-logo.png` | existing-brand | audreymendomo23-netizen/NAXA @ `c340b905fbb29ba412ad95b132cf91371f79605f` |
| brand-bootik | `media/bootik-logo.jpg` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `fb604fe6b2f3c969e2e074792724e0a330999c68` |
| brand-naxa-hotel | `media/naxa-hotel-logo.jpg` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `fb604fe6b2f3c969e2e074792724e0a330999c68` |
| brand-kiosko | `media/kiosko-logo.jpg` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `fb604fe6b2f3c969e2e074792724e0a330999c68` |
| brand-loyable | `media/loyable-wordmark.png` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `91bb794aabebe9184bc6753b192a696ad171a583` |
| brand-naxa-services | `media/naxa-services-logo.jpg` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `fb604fe6b2f3c969e2e074792724e0a330999c68` |
| brand-cotiz | `media/cotiz-logo.jpg` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `fb604fe6b2f3c969e2e074792724e0a330999c68` |
| brand-zipple | `media/zipple-logo.jpg` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `fb604fe6b2f3c969e2e074792724e0a330999c68` |
| brand-widemeet | `media/widemeet-logo.png` | existing-brand-review | audreymendomo23-netizen/FAMILLE-NAXA @ `1fd38cba60709878c59904945483f8e51fc37ffb` |
| brand-naxa-security | `media/naxa-security-logo.png` | existing-brand-user-upload | audreymendomo23-netizen/FAMILLE-NAXA @ `55a599f088287f2b8f8037f5821c10f4ff490b28` |
| brand-campus237 | `media/campus237-logo.png` | existing-brand-user-upload | audreymendomo23-netizen/FAMILLE-NAXA @ `55a599f088287f2b8f8037f5821c10f4ff490b28` |
| brand-grillad | `media/grillad-logo.png` | existing-brand-user-upload | audreymendomo23-netizen/FAMILLE-NAXA @ `55a599f088287f2b8f8037f5821c10f4ff490b28` |
| brand-jobly | `media/jobly-logo.png` | existing-brand-user-upload | audreymendomo23-netizen/FAMILLE-NAXA @ `55a599f088287f2b8f8037f5821c10f4ff490b28` |
| loyable | `media/loyable-interior-hd.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `91bb794aabebe9184bc6753b192a696ad171a583` |
| loyable-rental | `media/loyable-rental-hd.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `91bb794aabebe9184bc6753b192a696ad171a583` |
| loyable-city | `media/loyable-city-hd.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `91bb794aabebe9184bc6753b192a696ad171a583` |
| naxa-security | `media/security-camera-hd.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `d30a504ab48f974bf97b611ee8ecb8d25b7766d5` |
| naxa | `media/naxa-metier.webp` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `96baa3f8476f3efb6d3f2c78259a54437fd99b2c` |
| naxa-search | `media/naxa-recherche-metier.webp` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `96baa3f8476f3efb6d3f2c78259a54437fd99b2c` |
| grillad | `media/grillad-metier.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `96baa3f8476f3efb6d3f2c78259a54437fd99b2c` |
| grillad-service | `media/grillad-service-metier.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `96baa3f8476f3efb6d3f2c78259a54437fd99b2c` |
| widemeet | `media/widemeet-metier.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `96baa3f8476f3efb6d3f2c78259a54437fd99b2c` |
| widemeet-presentation | `media/widemeet-presentation-metier.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `96baa3f8476f3efb6d3f2c78259a54437fd99b2c` |
| zipple | `media/zipple-metier.webp` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `761143008ef2dae872731414ebaad74aac7eceba` |
| naxa-services | `media/services-metier.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `13bdd4e686998d0b6f4c659a52e42c3a97d2ab6b` |
| bootik | `media/bootik-commerce-metier.jpg` | existing-product-visual | audreymendomo23-netizen/FAMILLE-NAXA @ `fb604fe6b2f3c969e2e074792724e0a330999c68` |
| jobly | `media/jobly-carriere-metier.jpg` | existing-product-visual-review | kenzimayaka-glitch/Jobly @ `008e5a783f128bc056db7421debd553646254f8f` |
| kiosko | `media/kiosko-metier.jpg` | existing-product-visual-review | audreymendomo23-netizen/FAMILLE-NAXA @ `5781a18451bd7ef2542c73f5670192f52ec9340e` |
| campus237 | `media/campus237-metier.jpg` | existing-product-visual-review | audreymendomo23-netizen/FAMILLE-NAXA @ `5781a18451bd7ef2542c73f5670192f52ec9340e` |
| naxa-hotel | `media/naxa-hotel-metier.jpg` | existing-product-visual-review | audreymendomo23-netizen/FAMILLE-NAXA @ `5781a18451bd7ef2542c73f5670192f52ec9340e` |
| cotiz | `media/cotiz-metier.jpg` | existing-product-visual-review | audreymendomo23-netizen/FAMILLE-NAXA @ `dd8934b69d9f2dbc55b017bbad2176fd1e83114b` |

Répartition : existing-brand: 1; existing-brand-review: 8; existing-brand-user-upload: 4; existing-product-visual: 13; existing-product-visual-review: 5. La présence en dépôt et l'origine utilisateur ne prouvent pas à elles seules les droits d'usage public.

### Captures supplémentaires à examiner dans la validation artistique et des droits

| ID | Fichier | SHA-256 | Source de revue |
|---|---|---|---|
| historique-widemeet | `media/interface-captures/widemeet.webp` | `56823f9c61e25e8301e1cd92cd1d47dbbc6de1f9d92369089fe18a06c7aba19e` | run 47690780669 |
| historique-grillad | `media/interface-captures/grillad.webp` | `b2dc2899454f0fa798e608d56a1cd070b195ca4c41621220d1ceb1c63d85b7dd` | run 47690780669 |
| historique-zipple | `media/interface-captures/zipple.webp` | `ce4fb9a73ffbf21ad56f622ecd5365f0e46ac4fd9506d3581fa588f546610400` | run 47690780669 |
| historique-naxa-security | `media/interface-captures/naxa-security.webp` | `a8ea62488e6235db8ca699db13cc7f51e928e28093e391171f7a4fc2728df937` | run 47690780669 |
| historique-bootik | `media/interface-captures/bootik.webp` | `4f957e555c2d501a74b0e46a99a10ececce28a5f595c2a172c63804191d9598d` | run 47690780669 |
| historique-cotiz | `media/interface-captures/cotiz.webp` | `287e370cd538c19002f1d3ba61bc5cc6ac7352520957a79ebbf93391e19bac11` | run 47690780669 |
| historique-loyable | `media/interface-captures/loyable.webp` | `b750c15a1d84e959a2ff8e978c88cabd3c00f298af31d80d95408cc281090282` | run 47694674825 |
| historique-jobly | `media/interface-captures/jobly.webp` | `75b2d0165dea2b4445eccfac908c952f026565cfed59cac40a1ee27fca29da05` | run 47694674825 |
| jobly-offers-desktop | `media/device-screens/jobly-offers-desktop.webp` | `c925c241718580dac585b5a09128a80d6c2dfaeeccd73540072710d5855a5508` | run 47704496154 |
| jobly-offer-tablet | `media/device-screens/jobly-offer-tablet.webp` | `c750de44a8883b4f6904a9433375517610c344007617d421c4c3608c0087f3c4` | run 47704496154 |
| jobly-applications-android | `media/device-screens/jobly-applications-android.webp` | `1d13c62b21577a2a3bdcd798682703b2aaa342659bfa7ac6690d6e02eb03970d` | run 47704496154 |
| naxa-client-home | `media/device-screens/naxa-client-home.webp` | `4f6e2357579a0dc97d8be92065ca45fb4c952be40fa2a7221080e49c0c5a026c` | run 47704496085 |
| naxa-connected-devices | `media/device-screens/naxa-connected-devices.webp` | `49201b395ffddd772b45a9a1ae8af7886640ea5512b58ed30cc9087616f4fed7` | run 47704496085 |
| naxa-client-purchases | `media/device-screens/naxa-client-purchases.webp` | `5a7bfb042f89232e209c285d6aa1dc2675aa931db3939bafdff3de915bea4929` | run 47704496085 |
| loyable-housing-tablet | `media/device-screens/loyable-housing-tablet.webp` | `8144805a39c53f944f339d08bac3150a929daf1f6bdaa89363aedb74c9d922a9` | run 47708372466 |
| loyable-tenants-android | `media/device-screens/loyable-tenants-android.webp` | `9926648a13ac81e000d3dc64b29b314211f2612a6a782aebc5996a53ef382e3a` | run 47708372466 |

Les huit captures historiques et les huit nouveaux assets sont répertoriés séparément; les fichiers historiques non visibles sur l'accueil restent potentiellement accessibles sur les fiches. Le contrôle existant des 31 médias ne suffit pas à attester des droits des captures incorporées.

## 4. Arbitrage institutionnel / admission commerciale

Option à soumettre à la direction : publier une vitrine institutionnelle informative, avec uniquement contenus et médias autorisés et sans distribution d'application ni revendication de disponibilité commerciale certifiée, tout en conservant strictement le mécanisme d'admission Ed25519, les vérifications APK, les révocations et la distinction entre liens Web documentés et releases. Cette option requiert une décision explicite de périmètre, des validations éditoriales/juridiques et une qualification séparée; elle n'est pas mise en œuvre par ce dossier. Le contrôle de publication actuel reste inchangé.

## 5. Point de reprise

1. Constater la fin du run 47713424872 et ses preuves exactes; si le seul échec est la garde commerciale, ne pas recoder les composants validés. Si l'origine exacte est indisponible, ne pas faire passer une preview d'un autre SHA pour la preuve du nouveau commit.
2. Collecter les attestations ciblées du tableau, en groupant les validations humaines sur la même révision. Ne créer aucun identifiant légal fictif ni approbation de droits non documentée.
3. Une fois les preuves obtenues, enregistrer leur référence réelle, qualifier la version livrable et vérifier la cible de rollback avant déploiement. En cas de changement de périmètre institutionnel, appliquer uniquement la décision explicitement validée et préserver le registre commercial.
4. Notifier la production seulement après preuve d'origine stable et correspondance de la révision livrée. Les vérifications automatiques de production restent séparées.

### Avenant — preuve de baseline
La comparaison Git confirme que les commits de qualification et documentation postérieurs à 219b4719 ne changent aucun fichier livré. Le workflow `naxa-portal-qualified-baseline.yml` est ajouté pour produire la preuve de correspondance des octets sur le commit réellement hébergé, vérifier les neuf vues et comparer les deux origines publiques. Le rapport distingue expressément la révision auditée et la révision déployée, et conserve la garde de publication. Le résultat de ce workflow reste à constater; les neuf réserves ne sont pas levées.

### 07/12/2026 — Constat direct des origines
La consultation de la preview 3c9b60ee confirme les neuf références médias des compositions et le nouveau titre « Concevoir. Construire. Grandir. ». L'origine stable naxa-portal.pages.dev affiche toujours l'ancienne page « Nous construisons les outils de ceux qui construisent l’Afrique. » et aucun bloc data-device-showcase. Les deux réponses portent noindex,nofollow. naxa.cm : consultation non concluante (invalid_url), sans preuve de panne. Cette observation ne remplace pas le rapport d'empreintes du run 47714599585, encore en attente. La bascule reste interdite tant que les conditions de publication ne sont pas satisfaites; les validations techniques ne constituent pas une autorisation commerciale.

### 07/12/2026 — Résultat final et complément à l'inventaire

- Run 47713424872 : 67 tests verts, échec de résolution de la preview exacte c7b84b67 et garde commerciale rouge (neuf réserves, journal job 146284185288, artefact 16015281327). Aucune comparaison d'octets hébergés par ce run. La preuve de baseline 47714599585 est queued au contrôle.
- **Source supplémentaire non incluse dans media.json** : `media/vecteezy_a-young-woman-with-glasses-her-face-overlaid-with-a-digital_69635272.jpg`, blob Git `78591a4937f956bda2e5a3853ddcb5ad7b5cbe36`. Le build la copie dans dist et produit une variante légère `institutional-hero` pour premiumHero. L'identifiant et l'empreinte attestent de la provenance technique, pas du droit d'usage. Vérifier licence et obligations d'attribution/restrictions auprès du détenteur de la licence avant publication; à défaut remplacer ou exclure le fichier source et sa variante des fichiers distribués, avec requalification. Cet élément s'ajoute aux 31 enregistrements média et aux 16 captures à examiner, dans la réserve media-rights déjà existante. Ce complément ne prétend pas être un inventaire exhaustif de tous les éléments tiers incorporés.
- Aucune levée de garde ni mutation du site. La décision de périmètre institutionnel reste à valider; l'autorisation générale de déployer ne constitue pas une preuve de licence.

### 07/12/2026 — Preuve finale et obstacle DNS

Le run 47714599585 confirme 226/226 contrôles d'intégrité de la baseline, 9 vues et 3 compositions. Les deux origines publiques ne correspondent pas à la version qualifiée (0/13 chacune). Le run de diagnostic DNS 47717975094, artefact 16016098665, établit que l'apex naxa.cm n'a pas de réponse A/CNAME chez deux résolveurs, www est NXDOMAIN, et HTTPS échoue avant connexion. Les origines pages.dev répondent HTTP 200 avec TLS valide. L'accès au tableau de bord Cloudflare par automatisation n'a pas démarré faute de crédit; aucun changement effectué. Vérifier l'état de zone et le rattachement du domaine personnalisé via Pages, identifier le déploiement de rollback, conserver les MX/TXT, puis configurer et vérifier DNS/TLS seulement en cohérence avec la décision de publication. Le dossier ne vaut pas levée de garde; les neuf réserves restent ouvertes.


### 07/12/2026 — Bordereau de reprise opérationnelle (aucune approbation implicite)

Révision des contenus à examiner : 219b4719775467ec215e76b45ec98d5bffaeb0e5 ; preview https://3c9b60ee.naxa-portal.pages.dev/ ; preuves 47710497139 et 47714599585. L'accord général de publication est déjà enregistré : ne pas le redemander. Les justificatifs spécifiques suivants restent nécessaires. Chaque preuve doit identifier le responsable, la date, le périmètre exact, le résultat et une référence consultable; conserver les réserves éventuelles.

| Lot à traiter en parallèle | Livrable minimal vérifiable | Preuve actuelle |
|---|---|---|
| Identité et textes | Identité effective, statut réel de constitution, adresse et mentions relues; aucune immatriculation supposée | null |
| Droits médias | Registre d'autorisations/licences des actifs distribués, y compris source hero et captures; exclure/remplacer les actifs non autorisés après décision et requalification | non attestés |
| Direction artistique | Revue de la preview exacte, acceptation/rejet explicites des badges dev, logos fictifs et écrans de démonstration | null |
| Langues | Relecture humaine EN/Fulfulde et AR/RTL; inventaire de la couverture effective et corrections si requises | deux approbations nulles |
| Support et démos | Parcours approuvé et preuve de réception/réponse sur canal officiel; données de test exclusivement | null |
| Accessibilité/performance | Procès-verbal manuel clavier, lecteur d'écran, contraste et réseau/appareil représentatifs; compléter les résultats axe déjà acquis | null |
| Cloudflare | Identifiant et branche du déploiement production actuel, identifiant de rollback, état Custom domains, export ciblé de configuration sans secrets; plan d'exécution après levée de garde | null |
| Admission produits | Manifestes conformes et signés par responsables autorisés, origines et clés publiques de confiance, vérification des preuves; registre actuel vide | 0/13 |

**Reprise Cloudflare en lecture seule** : ouvrir https://dash.cloudflare.com/ avec le compte existant, puis Workers & Pages > naxa-portal > Deployments (identifier production et rollback) et Custom domains (état naxa.cm et www). Ouvrir ensuite zone naxa.cm > DNS > Records, relever uniquement les enregistrements web concernés et préserver MX/TXT. Ne cliquer ni sur Promote, ni Rollback, ni Add custom domain avant vérification des conditions et décision de bascule. Ne communiquer aucun secret/API token. Cette inspection peut être menée pendant la collecte des autres preuves; elle ne justifie pas de rendre l'ancienne version publique sur le domaine personnalisé.

**Contrôle contradictoire** : publication-status.json confirme sept approbations nulles et accord général présent; release-registry.json contient authorizedOrigins=[], trustedKeys={}, revoked=[], manifests=[]. Les autorisations antérieures retrouvées concernent la refonte et le déploiement, non les attestations particulières. Aucun nouveau justificatif n'a été identifié. Le diagnostic DNS 47717975094 est réussi en tant que mesure, non en tant que réparation. Ne pas modifier les fichiers de garde sur la base de ce bordereau.

### Procédure opérationnelle de bascule
Voir [BASCULE_CLOUDFLARE.md](BASCULE_CLOUDFLARE.md) : procédure prête, aucune opération exécutée. Accès administratif et neuf réserves inchangés. Les preuves 226/226 sont réutilisables sans répéter les tests sur la baseline inchangée.

### 07/12/2026 — Préremplissage sur décisions antérieures et plan de bascule

Les coordonnées historiques confirmées par le fondateur le 04/12 sont réutilisables : **NAXA — Douala, Cameroun — naxa.cm — contact@naxa.cm — support@naxa.cm**. Aucun téléphone à ajouter. Le numéro RCCM RC/ AMB/20/A/04 communiqué dans le dossier LOYABLE du 02/12 est une référence à vérifier, pas un numéro à publier sous NAXA sans preuve de titulaire. La validation rédactionnelle LOYABLE ne clôture pas la réserve juridique du portail. Ne demander que les éléments d'identité encore non attestés (titulaire, statut effectif, adresse et mentions finales).

La direction visuelle du portfolio a été validée en amont; utiliser ses références pour une revue différentielle des éléments finaux non attestés, notamment logos fictifs JOBLY, badges et données de démonstration, et licences. Aucun droit n'est inféré.

Le domaine officiel avait été volontairement détaché sur décision du 29/11, reconduite le 30/11 jusqu'à finalisation. Le raccordement n'est donc pas une réparation autonome urgente : l'exécuter au moment de la bascule validée, en conservant les enregistrements de messagerie.

| Repère Cloudflare | Révision / identifiant | Statut |
|---|---|---|
| Cible déjà qualifiée | 219b4719775467ec215e76b45ec98d5bffaeb0e5 / 3c9b60ee-5f58-499d-979f-0064b009df6a | preview, 226/226 |
| Déploiement historique issu du dernier changement build.mjs sur main | 0796ae6f633cbe373bb2b72709a7b9ea1438ef44 / ba3db0be-9c9f-4fe6-992d-b11532393e77 | check Cloudflare success; candidat à examiner, pas rollback certifié |

Cible historique : https://ba3db0be.naxa-portal.pages.dev/. Vérifier production et rollback effectifs dans Cloudflare; l'accès direct GitHub deployments n'est pas autorisé par le connecteur. Aucun déploiement n'a été promu. La garde et les neuf réserves restent inchangées.
