# Vitrine NAXA · Refonte éditoriale du 18 décembre 2026

**Périmètre.** Le site institutionnel au hero noir, prévisualisation de départ `e1f62c33.naxa-portal.pages.dev` (source `a64f267`). Aucun changement dans NAXA+, les applications, leurs autorisations, leurs tarifs ou la production.

- **Écriture.** Titres et introductions réécrits dans les trois langues, dont les quinze ouvertures produit, l’accueil, les accès, l’assistance, la carrière, le groupe et le contact. Les faits, statuts, fonctions, tarifs, libellés nécessaires et URL sont conservés. Le registre `editorial-copy.mjs` porte les formulations synchronisées.
- **Interface.** Hero noir conservé, surfaces carrées, liens textuels, pas de flèches d’ornement ou de navigation, garde-fous contre les liens et vignettes sans contenu. Les contrôles du clavier sont conservés ; les emblèmes des marques ne sont pas retouchés.
- **Références visuelles.** Les deux captures JOBLY de bureau où des mentions apparaissaient dans l’image sont exclues de la distribution. Le fichier source historique n’est pas retouché. Les autres vues approuvées restent disponibles ; les descriptions des usages de JOBLY ont été reprises.
- **NAXA RH.** Liste Applications, catalogue filtrable, secteur Entreprise, lien depuis l’accueil et fiche FR/EN/AR. Identité vectorielle propre, sans mention « En préparation » dans la vitrine. Aucun lien d’accès, prix ou APK fictif. La fiche se fonde sur le document de continuité de `work/naxa-rh`, commit `d2847ed6`. Le lien futur avec JOBLY n’est pas présenté comme opérationnel.

**Recette.** `npm test` : 76 contrôles réussis, 201 pages générées (67 FR, 67 EN, 67 AR), sans texte résiduel signalé par le contrôle arabe. `editorial-browser-test.cjs` vérifie dans Chromium la lisibilité des contrôles, le hero noir, la navigation et la fiche NAXA RH à plusieurs largeurs. La campagne ne déduit pas d’une règle de vocabulaire une preuve d’origine humaine et ne couvre pas le contenu des sites externes.

Ajustement NAXA RH : vérification ciblée du logo et du retrait de la mention sur cinq routes, trois langues et deux largeurs dans Chromium.
