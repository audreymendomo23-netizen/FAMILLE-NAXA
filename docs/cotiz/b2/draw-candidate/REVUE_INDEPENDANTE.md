# COTIZ DRAW — Dossier de revue indépendante, non signé

## Mandat
Revue contradictoire indépendante du protocole et du code réellement destiné à l'exploitation. Aucune auto-certification par NAXA, aucun feu vert automatique après CI. Référencer le commit exact, le digest de release calculé par officialReleaseDigest(), les dépendances et le build réellement livré. L'auditeur doit obtenir son propre accès en lecture au dépôt (ou archive du SHA exact) et reproduire les preuves. Aucune clé privée d'audit ne doit être envoyée au dépôt.

## Conditions de décision
1. Antériorité indépendante : vérifier le gel, les deux signatures originales, les empreintes de CA/TSA épinglées, réponse DER, fenêtre avant le round drand, révocation/rotation, limites de disponibilité et comportement fail-closed. FreeTSA public : sans SLA, 1 requête/s/IP, usage commercial permis ; vérifier adéquation en exploitation. Source https://www.freetsa.org/freetsa.html et https://www.freetsa.org/index_en.php.
2. Aléa : chaîne/clé drand épinglées, tour fixé avant disponibilité, vérification BLS, HMAC et rejet sans biais, reproduction, omissions, collusion et abandon sélectif, pas de fallback ni relance.
3. Identité/récupération : éligibilité, mandats, séparation des acteurs, preuve de possession, deux témoins indépendants, identité réellement vérifiée et ancienne clé interdite pour les nouveaux recours. Examiner impérativement le cas perte avant approbations, moins de deux témoins, deux pertes successives, révocation en concurrence et rétablissement de droits. Les limites actuelles imposent un refus fermé, pas une preuve d'exhaustivité.
4. Recours : signature, décision distincte, maintien des preuves, accès après perte, contestation pendante/refus/acceptation manuelle, cas de contestation du contrôleur, publication avant/après recours, politique de délai et recours après publication. Ne pas supposer ces variantes couvertes.
5. Publication : vérifier atomicité, concurrence, intégrité des tours B2, données restaurées, absence de modification des positions, ACL/RLS, rôle service et menace administrateur. Le verrou financier B2 reste en place. Examiner les risques du rôle partagé et de l'activation du serveur.
6. Exploitation : TLS réel, domaine approuvé, configuration GoTrue/gateway, base avec CA vérifiée, gestion/rotation des secrets, journal et alertes, langues, accessibilité, sauvegarde intégrale B1/B2/DRAW Auth/Storage et exercices réels de restauration. Pas de qualification par certificat local seul.

## Pièces à examiner
- protocol.mjs, pg-store.mjs, draw.sql, timestamp.mjs, official-release.mjs, official-server.mjs, server.mjs, mobile.mjs, report.mjs, finance.sql.
- Jobs crypto, postgres et live-beacon et leurs artefacts, erreurs terminales incluses.
- Bundle synthétique : freeze-receipt.json, anchor.bin, tsa-response.tsr, tsa-ca.pem, timestamp.json, certificate.json, evidence-index.json. Vérifier indépendamment la chaîne de confiance (ne pas faire confiance au CA de l'archive seul) et la preuve cryptographique. L'horodatage porte sur un engagement synthétique, pas un cycle réel.
- Inventaire des exigences résiduelles et résultats de reprise. Documenter les risques critiques/élevés, les corrections et le rejeu indépendant.

## Livrable attendu du réviseur
Rapport daté avec identité professionnelle et déclaration d'indépendance, périmètre et méthode, preuves rejouées, findings et gravité, réserves, décision PASS/FAIL, SHA exact et SHA256 du rapport. Un PASS ne peut être délivré qu'après correction/validation des points bloquants, et ne remplace pas l'autorisation opérationnelle. Fournir la clé publique Ed25519 vérifiée hors bande et, seulement en cas de PASS réel, l'attestation JSON conforme à official-release.mjs (releaseDigest, tsaFingerprint, origin, reportDigest, validFrom, validUntil, requirements, signature). La signature porte sur reviewMessage(review), à produire par le réviseur avec sa clé privée sous son contrôle exclusif. Ne pas créer d'attestation de test pour usage réel. Etat actuel : NON SIGNÉ / NON APPROUVÉ. Aucune dépense, aucun contact ni envoi de code privé autorisé implicitement.

## Vérification autonome
Depuis le dossier draw-candidate, npm install --ignore-scripts puis npm test ; inspecter et rejouer les workflows sur le SHA exact. Le digest est calculable avec :
```sh
node --input-type=module -e "import {officialReleaseDigest} from './official-release.mjs'; console.log(await officialReleaseDigest())"
```
Rejouer le DER avec les certificats publics vérifiés :
```sh
openssl ts -verify -data anchor.bin -in tsa-response.tsr -CAfile tsa-ca.pem
```
Puis comparer le temps signé au round et valider le certificat drand avec protocol.mjs. Les fixtures de revue signées dans CI ne sont pas la revue indépendante. Ce dossier ne constitue ni audit ni certification.
