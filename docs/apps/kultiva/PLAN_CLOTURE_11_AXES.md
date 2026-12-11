# AGRICOLTE — Plan de fermeture simultanée, 11 axes
Base applicative e1e8e597f559e3e93843a886e534bdd19cececf6 ; CI 48685300743 6/6, Web 229/229 + 3. Aucun statut vert déduit du seul code ou du succès collectif. Les rôles sont des angles de travail, pas des intervenants humains.

| Axe | Rôle directeur | Exécution / réserve | Critère de clôture |
|---|---|---|---|
| 1. 76 exigences | Principal E2E Qualification Architect | 76 fiches, 0 clôtures strictes ; rapprochement exact et vérification cryptographique candidate | 8 scénarios G1 par ID, G2/G3 par plateforme, G4–G6 justifiés, revue indépendante et artefacts vérifiés |
| 2. Complétude métier | Principal Agricultural ERP Architect | Réutiliser matrice, tester tous sous-critères, corriger écarts démontrés | 76 critères intégralement couverts, pas simple association de fichier |
| 3. UX FR/EN | Principal Inclusive Product Architect | Shell traduit, modules encore partiellement français ; test reflow proxy | parcours FR/EN, clavier, TalkBack, texte 200%, appareils |
| 4. 72h offline | Principal Offline Reliability Engineer | CI offline courte verte, structure existante ; aucun essai réel 72h lancé | cible persistante autorisée, 72h réelles sur Web et Android, 100 opérations par cible, 4 redémarrages, checkpoints réseau, replay, conflits, restauration, revue |
| 5. Backend | Principal Security & Database Architect | RLS candidate et identity-session en laboratoire ; HTTP loopback candidate | cible isolée approuvée, RLS négatives et session/révocation réelles, sync deux appareils |
| 6. Interconnexions | Principal Enterprise Integration Architect | 5 contrats synthétiques, stockage SQLite, HTTP local ; audit JOBLY et WIDEMEET | 5 contrats donneurs versionnés, authentification réelle, consentements, reçus attestés |
| 7. Corpus | Principal Research & Rights Architect | 2 articles OA /112 fragments vérifiés CI ; registre de déduplication candidat | 1500+ références distinctes, provenance, droits, revue |
| 8. Vidéos | Principal Learning Content Curator | registre candidat, inventaire exhaustif non prouvé | >1000 vidéos distinctes, droits, disponibilité, pertinence revus |
| 9. IA | Principal Independent ML Evaluation Architect | modèle non admis ; inference disabled | jeu indépendant Cameroun, droits, calibration, abstention, seuils convenus avant test |
| 10. Terrain | Principal Agronomic Field Validation Architect | aucun rapport indépendant attesté | consentement, données terrain, relecture agronome, critères préenregistrés, non-diagnostic automatique |
| 11. Production | Principal Release & Security Architect | build debug vert ; aucun APK de production signé ni cible validée | charge/sécurité, APK release signé avec clé autorisée, vérification signature et hash, autorisation cible et déploiement |

## Ordonnancement
Travaux locaux parallélisables : preuves et tests, correction métier, traduction, corpus et vidéos, contrôles de release. Dépendances externes : appareil/runner persistant et isolation 72h ; cible backend et contrats partenaires ; droits et revue scientifique ; clé release et autorisation de production. Lancer une CI exacte sur toute modification applicative. Ne jamais transformer un scénario synthétique, signature fixture ou rapport structurel en preuve réelle. Ne pas inventer de pourcentage de complétude. Mise à jour CONTINUITE et PROUVES à chaque passe.
