# Contre-audit des blocages avant le test physique groupé

Relevé : **17 décembre 2026, vers 16 h 06, Douala (UTC+01)**. Applications : NAXA+ Android, BootiK, ZippLe, GrillaD, Loyable, NAXA Services. Ce document prépare la correction : **pas de changement de code produit, de relance CI, de mutation de production, de notification réelle ni de dépôt fiscal** dans cette passe.

## Méthode et règle de décision

1. Comparer la même révision, l'environnement et la preuve réelle. Distinguer échec applicatif, erreur de harnais, preuve absente, dépendance d'accès et décision de périmètre.
2. Pour chaque réserve : partir du premier point de divergence, opposer au moins une autre explication, choisir une action et son test falsifiable. Ne jamais élargir les droits, affaiblir une assertion ou masquer une preuve manquante pour obtenir un voyant vert.
3. **90 % est une cible de préparation, pas une probabilité statistique.** « Ciblé » signifie cause observée et correction directement associée. « Conditionnel » signifie qu’un prérequis ou un essai discriminant manque : pas d’engagement à 90 % tant qu’il n’est pas levé. Si le test témoin échoue, arrêter la recette métier et corriger le banc. Si le témoin passe et le scénario échoue, traiter le premier écart métier ; ne pas relancer aveuglément.
4. Un lot ne sort que sur le même candidat : périmètre rempli, tests positifs et négatifs, aucun incident de production, APK Release signé avec le certificat attendu, canal privé et preuve d'installation à vérifier lors du test groupé. Les clés et les données réelles ne servent pas de fixtures.

## 1. NAXA+ Android

### A. Révocation complète (IAM B00) — conditionnel

- **Preuve :** [Replay, tentative isolée](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/49403733985/job/154381128230) : rotation et fenêtre de 10 s confirmées dans le tableau de bord ; l'ancien jeton est refusé, mais celui de sa même session est encore accepté. L'autre session reste valide et la déconnexion globale réussit. [Labo du garde](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50081499303) : refus ciblé au niveau RPC, avec garde natif derrière option désactivée. Le signal du vrai renouvellement n'est pas raccordé.
- **Contradiction :** durcir encore le réglage Replay ou raccourcir le JWT ne prouve pas la fermeture. Un garde qui attend un signal absent, ou protège seulement la route Android, laisse le refresh direct, les appels avec service_role et les URL signées déjà émises hors de son périmètre.
- **Correctif à préparer :** cartographier tous les chemins d'émission/renouvellement (Android, SSR, SDK public). Vérifier l'événement fournisseur exploitable et sa corrélation serveur à la session. À défaut de signal vérifiable, piloter un renouvellement géré côté serveur, avec jetons fournisseur conservés côté serveur, empreinte HMAC et correspondance immuable entre famille et session. Garde sur les accès privés JWT/RPC/Storage, autorisation explicite sur routes à service_role et stratégie pour liens signés déjà émis. Désactivation rapide du nouveau chemin et politique de réauthentification pilote. Ne pas remplacer tout l'IAM.
- **Test de passage :** sur une fixture isolée, garde inactif = référence ; actif = refus du renouvellement et des accès privés pour la session visée, autre appareil actif, double appel légitime non sanctionné, signal inconnu incapable de révoquer autrui. Vérifier aussitôt les routes qui pourraient contourner le garde. Ticket SU-599320 séparé ; aucune preuve d’impact en production.

### B. Drive : identité et restauration — conditionnel

- **Preuve :** le moteur (transport et chiffrement) est repris de Loyable, pas son identité Google ni ses archives. [Alpha](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50079022973) 5/5 dont isolation ; [signature](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50042691773/job/154268739863) officielle 1.0.0 réussie mais sans APK récupérable ni empreinte SHA-1 dans le journal. Le JSON Firebase de NAXA+ ne montre pas l’entrée Android OAuth utile ; cela ne prouve pas qu'elle est absente dans Google Cloud. Console inaccessible par le navigateur utilisé (403).
- **Contradiction :** même moteur et même possibilité de compte Google ne veulent pas dire même autorisation Android. SHA-256 du fichier APK, SHA-256 du certificat de signature et SHA-1 demandé par Google sont trois preuves différentes. Un résultat isolé vert ne prouve pas consentement, téléchargement ni restauration réelle.
- **Correctif/qualification :** repartir du certificat public réellement utilisé et d’un export récent de la configuration OAuth existante. Comparer package `cm.naxa.app`, SHA-1, projet et client uniques ; vérifier Drive API et consentement `drive.file`. Ne créer ni projet ni client en double, ne lire ni clé privée ni jeton. Sur candidat signé, créer une archive synthétique, vérifier intégrité, restaurer après réinstallation, puis refuser mauvaise officine, autre propriétaire, archive altérée, autorisation révoquée et mauvaise phrase de récupération. Qualifier séparément profil personnel et coffre institutionnel ; restaurer seulement les catégories explicitement supportées. Une modification non réversible doit avoir un aperçu et un plan de repli.

### C. DSF assistée — ciblé pour le parcours, conditionnel pour les modèles

- **Preuve :** [recette Android 6/6 du candidat DSF](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50077145587). Le lien [DSF officiel](https://teledeclaration-dgi.cm/?d=DSF) renvoie à la connexion sans session. Le registre consigne l’empreinte de l’accusé et sa révision, pas un statut officiel vérifié. [Guide DGI](https://impots.cm/sites/default/files/documents/GUIDE%20UTILISATEUR%20DSF%202025%20DU%2003-03-2025.pdf) : le dépôt Excel est un parcours distinct de l’API de soumission.
- **Contradiction :** modèle historique reconnu par le logiciel ≠ modèle accepté pour l’exercice. Ouvrir le portail, importer un fichier ou enregistrer son empreinte ≠ dépôt. Un test Android vert ne valide pas les calculs d’un dossier réel. L’API finale hors périmètre ne doit pas bloquer le parcours manuel.
- **Correctif/qualification :** confirmer les modèles et les annexes de l’exercice sur le portail avant de figer la liste. Préparer deux dossiers synthétiques complets, Normal et SMT ; préremplissage sourcé, rectification humaine, aucun zéro implicite, rapprochements bilan/résultat/balance, cas d’annexes non applicables motivés, recalcul du classeur et contrôle de son intégrité. Un seul parcours : révision relue → téléchargement → navigateur officiel → dépôt décidé par le comptable → trace d’accusé au retour. Forme hors périmètre (banque/assurance) non assimilée à Normal/SMT. Aucun envoi fiscal de test et aucun identifiant DGI transitant par NAXA+.

### D. J’IA 360 et qualification Android — conditionnel

- **Preuve :** [Qualité 10/10](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50079023018), avec six contextes, exclusion des champs privés et repli sur panne de fournisseurs simulés. Les tests transactionnels de rapport et de file ne prouvent pas livraison réelle ni droits multi-profils hébergés. [Intégration Android 5/6](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50079022837) : `accountRecoveryAndGuestSearch` échoue et l'émulateur disparaît après 3/11 ; cause de l’assertion à isoler, panne du banc confirmée séparément.
- **Contradiction :** améliorer l’interface ne corrige pas une diffusion à mauvais profil ; un modèle qui répond ne prouve ni confidentialité ni exactitude. L’Alpha 5/5 couvre une campagne distincte, pas les 11 tests interrompus.
- **Correctif/qualification :** dissocier banc (boot, ADB, disponibilité et traces) et un test de récupération/navigation précis. Pour J’IA, une chaîne par rôle autorisé : événement horodaté → rapport déterministe → agrégats strictement bornés → test réel contrôlé du fournisseur ou repli → notification ciblée → ouverture autorisée. Opposer mauvais rôle, autre officine, séance révoquée, double événement, délai fournisseur et absence de données. Pas de données privées vers un fournisseur, pas de notification aux clients, pas d’action métier automatique. Distinguer panne fournisseur, absence de source et refus d’accès. Finir preuves visuelles/comportementales (accessibilité, fluidité, états et transitions) sur l’APK même SHA.

## 2. BootiK

### A. Copie papier et réception dans Commandes et livraisons — conditionnel

- **Preuve :** [le dernier échec Android connecté](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50081286808/job/154404650075) est désormais `System picker did not return to BOOTIK`. L’ancienne erreur « source de test non listée » n’est plus le premier échec. L’assertion d’attente s’exécute après le clic sur la ligne ; elle ne prouve ni la bonne sélection, ni la livraison du résultat d’activité, ni un refus du serveur. [Documentation Android : fournisseur de documents](https://developer.android.com/guide/topics/providers/create-document-provider).
- **Contradiction :** ce résultat ne prouve ni PNG corrompu ni panne du RPC 130. Remplacer l’assertion par un délai plus long ne distingue pas la mauvaise ligne, le retour effectif d’activité, la fenêtre au premier plan et le nouveau rendu Compose.
- **Correctif/qualification :** enregistrer des marqueurs distincts sans données privées : fichier synthétique sélectionné, activité reprise, résultat SAF non nul et droit de lecture, cohérence MIME/empreinte, panneau avec confirmation, dépôt serveur, affichage. Utiliser le package racine uniquement comme diagnostic, pas comme preuve de retour ; ne jamais injecter un faux résultat à la place du sélecteur. En parallèle, tester service/validation du PNG avec fixture séparée pour isoler l’UI. Ne fermer que si dépôt, refus, réception partielle et stock sont prouvés séparément, sans récépissé fiscal inventé ni double écriture.

### B. Firebase et My NAXA — conditionnel

- **Preuve :** [file FCM qualifiée sur données synthétiques](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50077486028) ; compte Firebase accepté en validation sans livraison. Fonction Edge présente en production, mais pas la file ni le déclencheur. RPC logistique 130 présent dans la production ; ne pas rejouer une migration de documents par erreur. Liaison My NAXA attestée en recette isolée, pas en parcours hébergé réel complet.
- **Contradiction :** statut Edge `ACTIVE`, Firebase HTTP 200 et démo sur essai local ne prouvent ni notification de commande ni provisionnement réel. Installer un déclencheur de production avant la preuve de non-effet sur commandes normales peut faire échouer des écritures hors pilote.
- **Correctif/qualification :** même version Android, Edge et SQL ; tester d’abord pilote désactivé (zéro événement/latence de commande), puis une commande et un appareil de recette strictement appariés, droits revalidés avant envoi, sans détails sur écran verrouillé, annulation/indisponibilité et déduplication. Tester My NAXA séparément avec compte exclusivement de recette : création, réinscription, rotation, refus des anciens accès. Pas de migration de données clients, pas de changement Cloudflare, et retour arrière vérifié avant activation.

## 3. ZippLe

### A. Commande jusqu'au téléphone — conditionnel

- **Preuve :** [laboratoire du serveur complet](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50081767260) vert : file privée, enrôlement borné, acquisition unique, envoi HTTP v1 intercepté et typage Edge. Production : tables de commande existantes ; `zp_order_events` observé avec `line_state` seulement, pas de preuve qu'il couvre une nouvelle commande. Le candidat déclenche à la création de `zp_orders`, pas à un changement de ligne cuisine. Pilote Android debug disponible mais pas équivalent à un APK commercial raccordé.
- **Contradiction :** se raccorder aux événements génériques de ligne pourrait envoyer de fausses alertes ou des doublons. Un jeton copié et vérifié dans Firebase ne prouve pas inscription au bon site, rotation ni révocation. Une réponse FCM acceptée n'est pas une réception.
- **Correctif/qualification :** brancher l’APK sur l’enrôlement authentifié, l’API d’envoi et le bon projet ; filtre par commande, site, rôle et téléphone ; secret ordonnanceur côté serveur seulement. Valider expiration, changement de site ou rôle, jeton tourné, révocation et action du clic avec autorisation, et tester aucun envoi normal tant que le pilote est désactivé. Vérifier l’idempotence à la création, la confidentialité du message et la distinction accepté/refusé/réponse incertaine. Un seul appareil de recette, pas de diffusion. [Contrat Firebase v1](https://firebase.google.com/docs/cloud-messaging/send/v1-api).

### B. Recettes métier et finalisation — conditionnel

- **Preuve :** anciennes réserves Android RH (approbation d'une absence), quantité panier Snack Builder et Web état hors ligne du poste grillades ; pas de verdict récent sur le même APK permettant de les déclarer closes.
- **Contradiction :** la PWA publiée et le build pilote ne démontrent pas la parité Android. Rejouer uniquement le panier sans vérifier l'unité, la reprise et l'état serveur risquerait de cacher un défaut de synchronisation.
- **Correctif/qualification :** fiche RH employé/approbateur et droits distincts ; panier Android/Web avec configuration et quantité identiques à l'envoi, persistance/reprise, réponse serveur et reprise hors ligne. Échantillonner poste et réseau séparément. Garder les réserves d’ancien SHA comme hypothèses à vérifier, pas des régressions prouvées sur le dernier.

## 4. GrillaD

### A. Compilation de la recette puis PIN réel — ciblé d'abord, conditionnel ensuite

- **Preuve :** [Navigation 3](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50081898253/job/154404627252) et [Android connecté](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50081898208) de la dernière révision échouent avant l'exécution du test : module de test sans la dépendance UI Automator introduite dans la recette. Avant cette régression, le bouton de connexion a été franchi et la [recette connectée](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50079490727/job/154396029124) a atteint l'annulation de l'écran PIN, puis a expiré en attendant le retour.
- **Contradiction :** ni rejet des identifiants ni défaut de signature ne causent cet échec de compilation. Réparer l'import seul n'atteste pas le retour réel du PIN. Une simulation de succès masque le garde de sécurité.
- **Correctif à privilégier :** remplacer cette nouvelle dépendance du test par la primitive Android de test déjà présente, sans toucher au module produit. Distinguer clavier PIN, annulation du dialogue et retour à l'app ; observer le changement de premier plan avant d'attendre le rendu Compose. Vérifier l'absence d'accès après annulation et l'accès après authentification réelle. Exécuter préflight de compilation instrumentée avant démarrage Android, recettes portrait/paysage, clavier ouvert/fermé, CTA visible et hiérarchie active, puis hors-ligne/FIFO.

### B. Recette hébergée — cause confirmée, conditionnel à l’accès

- **Preuve :** [Hosted Replay](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50077724459/job/154391988185) refuse avant le scénario : identifiants de deux comptes de recette non configurés, installation Android manquante et fixtures Edge absentes. Le certificat est un contrôle séparé déjà vert.
- **Correctif/qualification :** vérifier inventaire exact du projet, compte propriétaire et vendeur exclusivement de recette, installation appariée, secrets isolés et nettoyage. Tester d'abord GET/CORS et disponibilité des fixtures, puis droits, compte tiers refusé et parcours sur SHA exact. Ne pas utiliser des comptes clients et ne pas désactiver la vérification pour dépasser le préflight.

## 5. Loyable

### A. Retour prédictif Marketplace — conditionnel au témoin système

- **Preuve :** [témoin précédent](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50077729865/job/154393201565) : toucher central reçu, aucun progrès/commit système sur deux bords avant ouverture Marketplace. [Nouveau banc tactile virtuel](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50081101289) : compilation réussie, job connecté non terminal lors du relevé.
- **Contradiction :** tant que le témoin Android ne signale ni progrès ni commit, modifier la fiche ou remplacer le geste par `KEYCODE_BACK` ne répond pas au problème posé. Un keyevent peut seulement servir de preuve fonctionnelle indépendante.
- **Correctif/qualification :** préflight écran focalisé, navigation gestuelle, insets, barres système, capacité d'injection et disque/cache. Témoin neutre d'abord, système sur chaque bord ensuite, puis détail Marketplace sur le même AVD/API. Annulation conserve fiche/filtres ; commit ferme et restaure carte/position/état. Tester aussi clavier/panneau et changement de filtre. Si les deux témoins du banc échouent, classer preuve gestuelle environnementale et la reporter au grand test physique, sans inscrire de faux vert. [Guide Android Predictive Back](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture).
- **Refonte :** cartographier les écrans/états réellement restant (108 recensés, pas 108 écrans à réécrire). Séparer revenu/loyers et quittances, rôles, Marketplace, états vides/erreurs, texte agrandi et TalkBack ; captures Android et vidéos ciblées par état critique, comparaison sans transformer le retour en unique critère.

## 6. NAXA Services

### A. Matrice métier — conditionnel

- **Preuve :** [socle Android/Auth 13/13](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50077932926), [redémarrage Auth natif](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50077932931) et [APK hébergé de recette](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50077932929) verts. L’essai reboot prouve la nouvelle session et la nouvelle capture locale, avec marqueur explicite **sans écriture de présence**. La [matrice de 43 critères](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50077933144) montre encore des résultats négatifs ; la réponse du connecteur ne restitue que la première page des jobs, donc pas de total vert/rouge global dérivé de cette page.
- **Contradiction :** une preuve partielle n'est ni un bug ni un succès complet. Une ancienne addition de résultats par SHA ne mesure pas le candidat courant. Le package Debug Acceptance n’est pas l’APK signé officiel. Certaines capacités média sont reportées contractuellement : ne pas en faire un blocage obligatoire sans vérifier le périmètre V1.
- **Correctif/qualification :** reconstituer les 43 critères sur le même SHA et les répartir : défaut produit, preuve manquante, donnée/environnement, capacité hors V1. Priorité B1-01 : matrice rôle × site × poste × lecture/écriture/compteur DAO, puis B1-03 : preuve ancienne refusée, réauthentification réelle, nouvelle capture et écriture unique avec reçu serveur sur fixture transactionnelle. Garder ensuite B2/B3 (média, IA et vie privée réellement dans V1), B4/B5 (gestion/commerce et resynchronisation), B6 (distribution et accessibilité) sur lots séparés ; collecter preuve positive et veto inter-site pour chaque chemin. Ne pas prétendre impression, SIM/SMS ou test sur téléphone déjà effectués.

## 7. Critères transverses et séquence de correction

| Étape | Prérequis et veto |
|---|---|
| Contrôle du banc | Dépendances instrumentées compilent, SDK/ADB stables, témoins et fixtures exacts, provisionnement non client, accès administratifs obtenus sans secret dans les logs. |
| Recette ciblée | Paires autorisé/refusé, succès et perte réseau, rejouabilité et déduplication, distinction retour UI et preuve serveur. Ne pas masquer les terminaux négatifs. |
| Qualification intégrée | Même SHA, configuration et cible backend épinglées ; couverture des profils, accès privés, versions et chemins de repli. Aucun fusible activé en production sur preuve simulée. |
| Signature/installation | Distinguer certificat approuvé, APK réellement signé et téléchargeable, et installation physique. Vérifier applicationId, certificat, versionCode, mise à jour/installation propre, hash et accès privé. |
| Test physique final | Unique fiche avec les six candidats et parcours restant à constater sur appareil. Tout échec logiciel connu doit être traité, ou explicitement exclu par le propriétaire avant remise. |

Références techniques complémentaires : [SHA‑1 et identité Android](https://developers.google.com/android/guides/client-auth), [scope Drive limité au fichier](https://developers.google.com/android/reference/com/google/android/gms/common/Scopes), [sessions Supabase](https://supabase.com/docs/guides/auth/sessions). Ces documents interprètent les contrats techniques ; les preuves d'exécution restent les runs et captures ciblés ci-dessus.

## Suivi d’exécution — 17 décembre 2026, 16 h 26 (Douala)

| Application | Preuve nouvelle | Réserve conservée |
|---|---|---|
| NAXA+ | [DSF Normal et SMT](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50086340874/job/154420334017) : deux dossiers synthétiques validés. [Contrat Auth](https://github.com/audreymendomo23-netizen/NAXA/actions/runs/50086800396) : garde de révocation SQL/API validée en laboratoire. | Pas de soumission DGI ; pas de signal réel de révocation raccordé. Sonde J’IA sans clés dans GitHub Actions ; Drive OAuth du candidat signé non confirmé. |
| GrillaD | [Navigation native](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471809) et [recette connectée Android](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085471845) réussies. | [Recette hébergée](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085472343) : références des comptes, installation Android et données de test Edge absentes. |
| BootiK | [Recette précédente](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085553309/job/154419014026) : lecture de la copie autorisée, refus partiel et bon de réception réussis. Détection de la fenêtre native corrigée dans le test ; [nouvelle campagne](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50088067447) déclenchée par le commit `7d9a7a55`. | La sélection et le dépôt via le vrai sélecteur restent soumis au verdict ; aucun résultat d’intention n’est simulé. |
| ZippLe | [Inscription Android et laboratoire serveur](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50085990156) réussis. | Pas de preuve d’envoi lié à une commande ni de réception sur téléphone ; déploiement non engagé. |
| Loyable | [Campagne Android](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50086450727) : compilation vérifiée, recette connectée en cours au relevé. | Ne pas assimiler le retour par bouton au geste prédictif Android. |
| NAXA Services | [Recette poste après redémarrage](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50086170601) et [vérification du candidat](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/50086170578) en cours au relevé. | Ne pas assimiler lecture d’un site après redémarrage et couverture des droits de tous les profils. |

Seule la recette BootiK dont le test a changé a été relancée lors de ce relevé. Pas de relecture de secrets, pas de déploiement, pas de test demandé à l’utilisateur.
