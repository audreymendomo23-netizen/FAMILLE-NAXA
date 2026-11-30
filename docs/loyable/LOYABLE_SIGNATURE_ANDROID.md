# LOYABLE — Signature Android permanente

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
