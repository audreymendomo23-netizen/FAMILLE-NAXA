# B3 — construction métier candidate (même branche)
Ordre de préparation : governance.sql, completion.sql, mandates-formula.sql, residual-paths.sql, secret-issuer.sql dans le futur environnement d'identité ; secret-collector.sql sur une base indépendante **jamais sur la base identité** ; secret-ballot.ts et secret-stores.ts pour le moteur secret et ses adaptateurs.

## Parcours complétés dans les sources
- Passation documentaire et financière : consentements, inventaire et soldes, contrôles des opérations pendantes, contrôleur indépendant, réévaluation à date d'effet, mutation atomique des mandats et responsabilités de caisse avec historique B2 ; aucun transfert de fonds.
- Médiation et discipline : réserve/dépôt/attache après scanner et empreinte, coffre privé, lecture motivée et journalisée, retrait avec historique, références validées dans la réponse contradictoire, décision et appel. Route de vérification des octets et scanner non raccordée.
- Trust : présence attestée par PV publié, engagement financier déduit des obligations effectivement confirmées, revalidation des faits financiers, formule individuelle et interne approuvée séparément, correction et partage révocable. Aucun coefficient imposé.
- Certificats : présence attestée, taux sur obligations, tours honorés, empreinte ; PV et registre finalisés. Export PDF et raccordement non engagés.
- Secret : réserve stable par compte/tour, signature aveugle, cohortes de poids, fenêtre d'émission séparée, registre anonyme de consommation et rejeu, adaptateurs RPC et calcul d'agrégat/quorum/majorité sans sortie par cohorte. Le moteur principal garde l'ouverture du secret bloquée tant que l'isolation réelle, le protocole de validation des bulletins, le transport anonyme, le mélange, la publication sûre, le stockage et la qualification ne sont pas réalisés.

## Blocages résiduels à ne pas masquer
- Créateur historique : B1 lui donne des droits implicites indépendants des mandats. L'ancien accès ne peut être révoqué intégralement sans changer cette règle B1 ; passation du créateur refusée, aucune modification B1 autorisée dans cette passe.
- Secret : séparation réelle des opérateurs et clés, validité cryptographique de l'enveloppe avant acceptation, inférence/corrélation et ingestion d'agrégat signé dans le moteur officiel restent à traiter. Aucun statut de vote secret officiel.
- Aucune formule Trust approuvée effectivement ; aucun environnement configuré ni politique réelle de conservation des preuves.
- Les sources restent candidates : aucune exécution SQL, compilation, recette, migration, déploiement ni modification des interfaces. Les autres bulks sont inchangés. B2/DRAW reste la porte d'activation officielle.
