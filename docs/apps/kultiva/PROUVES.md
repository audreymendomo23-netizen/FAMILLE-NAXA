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