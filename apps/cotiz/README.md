# COTIZ

Application autonome du monorepo Famille NAXA.

## Référence fonctionnelle
- [Document de continuité COTIZ](../../docs/cotiz/COTIZ_CONTINUITE.md)
- Cahier des charges : [COTIZ 360° V2.1](../../docs/cahiers-des-charges/COTIZ_360_V2_1.md)
- Audit contradictoire : [COTIZ 360° V2.1](../../docs/audits/COTIZ_AUDIT_CONTRADICTIONS_V2_1.md)

## État
Les coquilles Android (`apps/android/cotiz`) et Web/PWA (`apps/web/cotiz`) existent ; aucun parcours métier intégré n'est encore démontré. Les documents ci-dessus constituent la baseline fonctionnelle de référence. Ne pas considérer les fonctions décrites comme développées, testées ou déployées.

## Contraintes de dépôt
- Android natif Kotlin / Jetpack Compose.
- Web/PWA séparée ; pas de WebView enveloppant le site.
- Réutilisation du socle Supabase NAXA uniquement après audit de compatibilité et d'isolation.
- Aucune donnée personnelle réelle, aucun secret ou jeton dans le dépôt.
- Aucune migration Production, aucun déploiement ni publication APK sans autorisation explicite distincte.

## Capitalisation — 29 novembre 2026
- [Audit de réutilisation, 48 lots et six bulks](../../docs/audits/COTIZ_AUDIT_CAPITALISATION_FAMILLE_2026-11-29.md)
- Consulter la section 41 du cahier V2.1 avant toute construction.
