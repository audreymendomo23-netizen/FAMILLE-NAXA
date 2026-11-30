# LOYABLE — Signature Android permanente

Le propriétaire génère et conserve le fichier PKCS12 localement dans un emplacement privé et sauvegardé. Ne jamais envoyer la clé ni ses mots de passe au chat, les commiter ou les stocker dans un artefact CI. Vérifier au préalable si une clé de signature existante a déjà été distribuée ; si oui la conserver pour les mises à jour. Les clés debug éphémères ne sont pas des identités de production.

Avec un JDK 17 sur le poste du propriétaire, dans un dossier hors du dépôt :
```
keytool -genkeypair -v -storetype PKCS12 -keystore loyable-release.p12 -alias loyable -keyalg RSA -keysize 3072 -validity 10000
keytool -list -v -keystore loyable-release.p12 -alias loyable
```
La seconde commande affiche les empreintes publiques SHA1 et SHA256. Le mot de passe est demandé interactivement. Conserver une copie chiffrée séparée. Ajouter uniquement ces empreintes dans Firebase (loyable-5a66e) et SHA1 dans OAuth Android pour cm.naxa.loyable. Ne pas générer une nouvelle clé à chaque build.

Pour la qualification manuelle CI, configurer l'environnement GitHub loyable-signing avec restrictions de branche et approbation si disponible, secrets LOYABLE_SIGNING_KEYSTORE_B64 (contenu PKCS12 encodé base64, toujours confidentiel), LOYABLE_SIGNING_STORE_PASSWORD, LOYABLE_SIGNING_KEY_ALIAS, LOYABLE_SIGNING_KEY_PASSWORD et variable LOYABLE_SIGNING_SHA1. Le workflow vérifie l'APK contre l'empreinte attendue et ne publie pas vers un store. L'accès à workflow_dispatch nécessite que le workflow existe sur la branche par défaut ; à défaut qualification locale ou intégration approuvée. Ne pas fusionner ni publier sans autorisation. APK de qualification de signature uniquement : configuration Firebase et services à requalifier avant distribution. OAuth Android direct reste à implémenter et à qualifier sur APK signé.
