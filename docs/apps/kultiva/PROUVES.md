# Registre des preuves initiales
Source relue : commit 8abe3d90ce46c962c3d66515c1c457e5485536f2.
| Contrôle | Résultat |
|---|---|
| Branche + 23 fichiers GitHub | PASS |
| main inchangé (03f9aca18928a60db71e50a95be5207d89e3aeb9) | PASS au contrôle |
| Domain Web : quatre routes et fallback | PASS V8 |
| Domain Web : normalisation | PASS V8 |
| Domain Web : entrées vides et >120 | PASS V8 |
| Domain Web : toggle immuable et compteur | PASS V8 |
| App et SW : parsing syntaxique (import retiré pour compilation V8) | PASS V8, pas de runtime |
| Contrat JSON | PASS lecture |
| Android Gradle/SDK, APK, appareil, predictive back, scroll | NON EXECUTE |
| Web navigateur, IndexedDB, SW hors ligne, accessibilité | NON EXECUTE |
| Production, RLS, IA, données terrain | NON EXECUTE / HORS PASSE |
Les contrôles directs V8 ne remplacent pas npm test, CI ni les recettes natives ou navigateur. Le commit suivant ajoute des corrections statiques à qualifier. Aucun bulk global déclaré vert.
## Qualification correctifs
| Source | Preuve | Résultat |
|---|---|---|
| 2d374cf7 | 9 tests agricoles, 3 tâches, 1 contraste, 3 parsings V8 sur code relu | 16/16 PASS |
| 2d374cf7 | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48247886814 | Web PASS, Android FAIL avant compilation |
| 06a049fe | https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48248234843 | Web PASS : npm test, syntaxe et navigateur offline |
| 06a049fe | job 148111962312 | Android FAIL: sdkmanager introuvable, exit 127 |
| correctif suivant | SDK par chemin explicite, licences, SDK36, test unitaire et build inchangés | nouvelle CI à contrôler |
Le scénario navigateur démontre le stockage réel IndexedDB et une récolte saisie hors ligne puis relue après reload. Les 100 opérations V8 sont une sérialisation simulée, pas une recette 72h. Le stockage Android reste de démonstration (SharedPreferences), pas Room/WorkManager. Aucune intégration serveur/RLS testée. Aucun statut de recette finale attribué à l'ensemble du bulk.
