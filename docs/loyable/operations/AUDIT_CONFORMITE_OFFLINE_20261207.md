# LOYABLE — Contre-audit de conformité et reprise offline — 07/12/2026
Mandat exclusif LOYABLE. Principal Product Assurance & Offline-First Architect. Audit interne, non certificat de réception. Aucun déploiement, aucune migration, aucun transfert financier, aucune autre application modifiée.

## Révisions et preuves
- Production Web : a47b505ca963b70c0e2976c1134209777c3840d1 ; promotion 47810131264, job 146610054983, deployment a5a3850a-f33d-4225-bb15-075253b98d1d ; 23/23 public canonique, pas de test authentifié sur le canonique dans ce job.
- Preview authentifiée aaf0a3ac6f2aef3f2a3e9cdc5b6017ad6cfc8a7f, https://0ac4dff3.loyable-r0g.pages.dev, run 47809835882 job 146597910939 : 44 captures/44, 3349 contrôles profonds sans échec, 64/64 clics mobile, 352/352 index raccourcis, journal consulté, déconnexion. Recette en lecture seule, pas une validation des écritures.
- Offline candidat 136e666230cfc275852ae69632325fa67951201a : run 47819545590 ; web SUCCESS job 146630203500 : codec, 4 démarrages à froid réseau coupé, 704 shells synthétiques, QR propriétaire visible, FAQ, premier logement et sélection locataire simulés. Android job 146630203090 : build et unitaires SUCCESS ; compileDebugAndroidTestKotlin échoue sur 5 appels exact=true invalides, aucune instrumentation exécutée.
- Correctif réellement poussé 6f044ccee9b58eb501d3084a2a9e23237e00c899 : OfflineResponsiveTest.kt, exact=true -> substring=false (correspondance exacte inchangée). Run 47825565062 en cours au relevé ; aucune réussite anticipée. Rollback : revert de ce commit de test si nécessaire. Pas de promotion.
- Accès direct au domaine canonique depuis l'outil Web de cette session non obtenu ; audit fondé sur traces CI hébergées et lecture des sources au SHA, sans nouvelle session privée ni revue des images.

## Écarts CDC et qualification
Référentiels : LOYABLE_CAHIER_DES_CHARGES_CENTRE_MAINTENANCE_INTERCONNEXION.md §14.1, CAP-07, CAP-24 ; LOYABLE_CDC_EXCELLENCE_UIUX.md UX01–UX15 ; LOYABLE_CAHIER_DES_CHARGES_ARCHITECTURES_RESPONSABLES_ASSOCIES.md ; LOYABLE_CONTINUITE.md ; décisions récentes du porteur.
| Domaine | Preuve | Reste |
|---|---|---|
| PWA | vrai SW, démarrage à froid 4 largeurs, mauvais secret/purge sur refus ; synthèse agrégée propriétaire chiffrée, lecture seule | non déployée ; ne couvre pas registre complet |
| Android | build/JVM verts, test Compose réparé | vérifier run exact et trois tailles ; test natif ne simule pas à lui seul une coupure réelle du réseau |
| Brouillon locataire | private-draft.mjs IndexedDB/AES-GCM scope compte/org/device, PrivateDraftPanel intégré Mes demandes | redémarrage hors ligne tenant, reprise et transmission explicite + accusé serveur à qualifier ; accès dépend session valide |
| CAP-07 | primitives locales et demandes de facturation en attente existantes | réutiliser queues existantes, inventaire des écritures non financières autorisées, idempotence, réauthentification, conflits, séparation des comptes, purge ; pas de succès financier hors réseau |
| Marketplace CAP-24 | pages publiques 23/23, code publication et contacts | brouillon annonce hors ligne, publication et reprise serveur à prouver |
| UX01/02/04/05/06/14 | 11 routes hébergées, clics, journal en lecture seule ; 704 shells, photo et création logement sur transport simulé | validation mutations et persistance sur candidat exact ; rattachements consentis et ACL |
| UX07 | propriété/finances/contrats et déclarations dans property-advanced.tsx | tenant-workspace.tsx de production dit explicitement « LOYABLE ne débite pas votre compte » : déclaration ≠ paiement direct ; décision récente paiement selon moyens configurés du bailleur non prouvée. Aucun débit, confirmation serveur obligatoire |
| UX08/09 | QR PNG et code stickers PNG/PDF landlord-qr.tsx ; revalidation statut serveur avant export ; contrats privés/justificatifs | tester fichiers réellement générés, admin, expiration/renouvellement, états des lieux, contrat prérempli, vrais droits et documents |
| UX10 | billing-panel.tsx offre FREE 1 logement/2 locataires et marketplace payante ; Access/Premium ; FAQ profil/widget testée | quotas et paiement My NAXA sur révision exacte, délais 72h et blocage/réactivation, services restreints, support réel |
| UX03/11/12/13/15 | raccourci caméra mocké, 704 shells, contrastes ciblés, animation et récupération 503, preview 44 captures | réel matériel autorisé, revue visuelle, états et ACL par rôle, accessibilité complète, FF, mesures terrain et utilisateurs ; pas de score UX inventé |
| Premium / délégations | CDC architecture cumulable et associé lecture seule | preuve négative inter-org/site, révocations et export filtré ; ne pas transposer test propriétaire à tous rôles |

## Prochaine reprise exacte
1. Constater 47825565062, logs et XML pour 360x640, 640x360, 820x1100 ; corriger cause réelle sans affaiblir assertions.
2. Terminer CAP-07 et §14.1 : brouillons maintenus au redémarrage de manière sécurisée, transmission/rejeu idempotents sous session revalidée, conflits explicitement traités, absence de mutation financière/offre/QR sans serveur ; tests offline/online, fermeture processus, comptes séparés et révoqués.
3. Réconcilier sur même SHA production vs candidat ; tester action visible → autorisation → effet persisté → relecture → erreur → reprise, notamment paiement locataire configurable par bailleur, abonnement, QR, documents, maintenance, rôles. Ne pas modifier d'autres applications.
4. Aucun GO intégral tant que le périmètre métier offline et les écarts de conformité restent non reçus. Toute dépendance externe (matériel, panel terrain, opérateur) distincte des travaux internes.