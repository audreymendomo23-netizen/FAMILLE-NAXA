# Index normatif — BULK 0
Date : 01/12/2026. Préparation uniquement. Les propositions ne valent ni autorisation ni qualification.

Statut : 16 fichiers récupérés intégralement par API et indexés; titres CDC et fins de continuité examinés, lecture sémantique intégrale NON prouvée. Chaque nombre est le nombre de lignes après split LF (dernière ligne vide possible). Reprendre les plages non analysées; ne pas déclarer A01/A02 clos.

| App | Ref | CDC (blob, lignes) | Continuité (blob, lignes) |
|---|---|---|---|
| NAXA SERVICES | ab29e110e49ee7939ae0928244a80fe167a285f5 | 7 famille naxa/01-cahiers-des-charges/04-naxa-services.md — a7565ecbe82134fdc63cf9c6d41b93bdf78e897a, 569 | docs/naxa-services/NAXA_SERVICES_CONTINUITY_2026-11-21.md — 2f9db4349c7aa079859bf52e31e2ab08fdc0390e, 2090 |
| ZIPPLE | f376a4ec46201df7c458a0f42e6b29ea914ccd01 | docs/cahiers-des-charges/ZIPPLE_V2_0.md — 6d4437940555dc9a3bcf747955db649bdc3a08a5, 2114 | docs/apps/zipple/CONTINUITE_ZIPPLE.md — c01a6e3b6f009fa41555c72530991c712a244930, 959 |
| LOYABLE | 71264df36d23806cc55e46e47427264d3a2126b3 | 7 famille naxa/01-cahiers-des-charges/06-loyable.md — 058cc532f3c39da44efcaabad59ef922e2c2f52e, 574 | docs/loyable/LOYABLE_CONTINUITE.md — 1ccb2706152114389a822bf8eeb362f1080b3fb5, 2216 |
| GRILLAD | 71dd4a1d41a6578810a99ef6965b260df7125fdb | docs/cahiers-des-charges/GRILLAD_V1_5.md — 13e7db9676b3b8d63bbaccc1fc9f68292bb52fdd, 724 | docs/grillad/GRILLAD_CONTINUITE.md — 07a8f00ad43258969bec19819e379fc544e8231e, 886 |
| WIDEMEET | dc46e6cbda1fdee4c3893d1168f41a5f4162dbb5 | 7 famille naxa/01-cahiers-des-charges/12-widemeet.md — 4694ce019488a72b050e678a9fb1d38c674b1731, 113 | docs/widemeet/CONTINUITE_WIDEMEET.md — 315155ea78027b304c57335f3215551071722c3f, 495 |
| BOOTIK | bd14ed67fd18d5593b5a30903af548ad26f0dc1b | docs/BOOTIK_CAHIER_DES_CHARGES_V1.1.md — fb685c0114dce8bdedc876651f415b6a262a638c, 1144 | docs/BOOTIK_CONTINUITE.md — a01a08c6012fca50ce4d2d9381f72a669948230e, 564 |
| NAXA SECURITY | 59badbe48f9d125db3d8e130cc881546b5f25bd5 | docs/naxa-security/NAXA_SECURITY_CAHIER_DES_CHARGES_V1.1.md — cc8ae1703c0b91badd894c007a83a2e73a41ecc7, 1889 | docs/naxa-security/NAXA_SECURITY_CONTINUITE_2026-11-22.md — 038474825b1f00c7b5a885cc0283f2f8f99a19c3, 730 |
| COTIZ | dfa6404faf1b732b1a8567c7ccd5e1b5aa5301d3 | docs/cahiers-des-charges/COTIZ_360_V2_1.md — 02036c68145cdeeb9c16d7de6d02d1a3fd776dc2, 2271 | docs/cotiz/COTIZ_CONTINUITE.md — d2d70da1b725d73eae96fabb46d9b1d669dbb212, 852 |

Compléments prioritaires : deux CDC LOYABLE, extension WideMeet (branche docs), COTIZ prompt maître (blob 2db0e818738b92b6e54b97f6e68631e38829e2e7, 89 lignes, lecture partielle à finir), registre des décisions, continuité famille, NAXA historique et JOBLY. Consigner plages effectivement analysées et exigences atomiques, sans recopier les sources.

## 01/12 — Compléments LOYABLE/WIDEMEET
- LOYABLE architectures/responsables/associés : docs/loyable/LOYABLE_CAHIER_DES_CHARGES_ARCHITECTURES_RESPONSABLES_ASSOCIES.md, SHA app 71264df36d23806cc55e46e47427264d3a2126b3, blob a89abbd8ff3303a8ac72b33f1f4e8d90e01caf64, lignes 1–97 lues intégralement. ARC-01–04, RES-01–06, ASC-01–08, matrice serveur §6 et sept groupes de recettes §8; architecture indépendante des parts, titulaire seul habilité à créer/déléguer, associé lecture seule, plafonds/assiette/Premium non inventés.
- LOYABLE maintenance/interconnexion : même SHA, blob 9a63e2fc2a6c207b1d7c931aa3059697a9a29d28, 1602 lignes; index des titres récupéré (pas de lecture intégrale). Priorités §11 contrats, §28 Drive, §37 Auth, §40–42 architecture et marketplace.
- WIDEMEET extension entreprise : a75468bacc86a7855773cccf8a0a1811460b59af, blob cfe96b3595d4456f0369ba64f6bf8f43f2e827e9, 98 lignes; titres restants indexés seulement. Arbitrages postérieurs 28/11 à lire avant choix V2. Aucune extension activée.
