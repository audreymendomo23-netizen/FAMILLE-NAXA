# LOYABLE — Signature Android permanente

> **REPRISE ACTIVE 02/12/2026 — ne pas régénérer la clé.** Le certificat permanent PKCS12, ses empreintes publiques, les clients OAuth Web et Android et les empreintes Firebase sont déjà capitalisés et déclarés configurés par le propriétaire. Le Client ID Android est intégré au Gradle ; le transport et l'UI Drive ont été qualifiés sur émulateur (run 46832231399, job 143291900688, 8 + 7 scénarios sans skip). Firebase debug build 46832231344, job 143291900286 SUCCESS. Les instructions de génération du certificat et de collecte Client ID ci-dessous sont historiques et ne doivent pas être réexécutées. Le script local Windows existant est la voie de qualification sans fusion du dépôt public. Sur c0465009, Gradle, script et workflow exigent désormais le Marketplace canonique https://loyable.naxa.cm/marketplace pour la signature permanente et l'inscrivent dans le rapport. Diff vérifié statiquement ; preuve de compilation hosted/release de ce delta et APK réellement signé encore à obtenir. Ne transmettre ni clé privée ni mots de passe, uniquement le rapport public. App Links côté serveur historiquement qualifiés ; preuve téléphone signé et OAuth réel restent distinctes. Voir [registre CAP actualisé](LOYABLE_REGISTRE_FINALISATION.md) et [continuité](LOYABLE_CONTINUITE.md).


Le propriétaire génère et conserve le fichier PKCS12 localement dans un emplacement privé et sauvegardé. Ne jamais envoyer la clé ni ses mots de passe au chat, les commiter ou les stocker dans un artefact CI. Vérifier au préalable si une clé de signature existante a déjà été distribuée ; si oui la conserver pour les mises à jour. Les clés debug éphémères ne sont pas des identités de production.

Avec un JDK 17 sur le poste du propriétaire, dans un dossier hors du dépôt :
```
keytool -genkeypair -v -storetype PKCS12 -keystore loyable-release.p12 -alias loyable -keyalg RSA -keysize 3072 -validity 10000
keytool -list -v -keystore loyable-release.p12 -alias loyable
```
La seconde commande affiche les empreintes publiques SHA1 et SHA256. Le mot de passe est demandé interactivement. Conserver une copie chiffrée séparée. Ajouter uniquement ces empreintes dans Firebase (loyable-5a66e) et SHA1 dans OAuth Android pour cm.naxa.loyable. Ne pas générer une nouvelle clé à chaque build.

Pour la qualification manuelle CI, configurer l'environnement GitHub loyable-signing avec restrictions de branche et approbation si disponible, secrets LOYABLE_SIGNING_KEYSTORE_B64 (contenu PKCS12 encodé base64, toujours confidentiel), LOYABLE_SIGNING_STORE_PASSWORD, LOYABLE_SIGNING_KEY_ALIAS, LOYABLE_SIGNING_KEY_PASSWORD et variable LOYABLE_SIGNING_SHA1. Le workflow vérifie l'APK contre l'empreinte attendue et ne publie pas vers un store. L'accès à workflow_dispatch nécessite que le workflow existe sur la branche par défaut ; à défaut qualification locale ou intégration approuvée. Ne pas fusionner ni publier sans autorisation. APK de qualification de signature uniquement : configuration Firebase et services à requalifier avant distribution. OAuth Android direct reste à implémenter et à qualifier sur APK signé.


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


### B8 — préparation finale du 02/12/2026
Le workflow manuel contrôle maintenant les deux empreintes permanentes ci-dessus, le package cm.naxa.loyable et les ressources Firebase déjà qualifiées, en plus de la configuration hébergée. Le dépôt étant public, l'artefact CI est limité au rapport de signature et hash de l'APK ; pas de mise à disposition de l'APK via un artefact accessible aux lecteurs du dépôt. La livraison de l'APK doit se faire par un canal privé autorisé ou par compilation locale. La clé existante doit rester sous le contrôle du propriétaire. Aucun secret lu, aucune signature réelle exécutée. Le workflow n'existe pas sur main : utiliser la compilation locale ou une intégration explicite et contrôlée du workflow à la branche par défaut avant un dispatch. Ne pas fusionner le monorepo pour contourner cette contrainte.


### B8 — compilation locale Windows (02/12/2026)
Script `docs/loyable/qualification/b8/sign-local.ps1` : JDK 17, Gradle 8.7, SDK API 35 et build-tools 35.0.0 ; copie locale du dépôt, PKCS12 existant alias loyable et google-services.json du projet loyable-5a66e hors dépôt. Ouvrir une session PowerShell neuve dans la racine et exécuter :
```powershell
.\docs\loyable\qualification\b8\sign-local.ps1 -Keystore "C:\chemin-prive\loyable-release.p12" -FirebaseJson "C:\chemin-prive\google-services.json"
```
Saisir le mot de passe existant et la clé anon legacy Supabase dans les invites masquées locales. Ne jamais fournir de service_role. Le script conserve l'APK et le rapport dans un dossier privé sous le profil utilisateur et retire les variables de processus en finally. Ne communiquer que le rapport public de preuve, jamais le PKCS12, les mots de passe ou google-services.json. Contrôle des deux empreintes, du package et de Firebase avant copie. Script non exécuté sur Windows à cette étape : preuve réelle requise sur poste propriétaire. Aucun build signé ni livraison déclarés.

### B8 — traçabilité du rapport local renforcée (02/12/2026)
Utiliser le clone Git de la branche active, à jour et sans changements suivis non committés ; le script local exige Git et consigne la révision exacte avant/après build, force les tâches release à se réexécuter et refuse un changement suivi pendant compilation. Aucun secret transmis. L'ancien rapport sans SHA ne suffit pas pour attribuer un APK au dernier HEAD. Le script n'a pas été exécuté ici (poste Windows, Gradle et clé existante requis). Le certificat, les deux OAuth et Firebase restent acquis. L'association statique serveur est attestée par pg_net 125 ; seules signature réelle et preuve appareil restent à faire. Le juridique est en veille et ne bloque pas la compilation privée ; ne pas publier ou utiliser des données réelles avant levée des portes.
