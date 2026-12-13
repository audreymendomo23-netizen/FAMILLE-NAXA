# BOOTIK — qualification UI native de la caisse

Continuité : [document de conception](../BOOTIK_CONTINUITE_DESIGN.md) et [décisions métier](../BOOTIK_CONTINUITE.md).

## Reprise Android native — 13 décembre 2026

- Mandat : BOOTIK Android, en parallèle de LOYABLE, sans modifier Web/PWA, backend, règles de paiement, autorisations, stock ni production.
- Référence graphique fonctionnelle : fond blanc dominant, bleu nuit #052163 pour navigation/pilotage, orange #FC7820 pour actions commerciales, et rôles secondaires BOOTIK. Le thème épingle ces couleurs institutionnelles tout en conservant l’adaptation système pour des couleurs de soutien et le mode sombre natif. La typographie Manrope, les assets, les transitions et toutes les pages restent à qualifier séparément.
- Socle avant cette passe : révision `9fee22ec`, [48781603763](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48781603763) : 6 travaux réussis, dont Android et appareil virtuel. Cette preuve est antérieure aux nouvelles interfaces ; elle ne qualifie ni le visuel ni le go-live.
- Priorité opérationnelle : différencier un poste de caisse à ouvrir, une vente, la consultation d’un reçu et la clôture réservée. Aucun solde ni paiement ne doit être déclaré confirmé sans source métier.
- Périmètre complet du prompt après ce lot : pages et états Détaillants et Distributeurs, identité, ventes/offline, stock/achats, CRM/crédit/fidélité, finance, commandes B2B, transport, facturation, supervision et droits. Qualification écran par écran et preuve sur téléphone restent ouvertes.
