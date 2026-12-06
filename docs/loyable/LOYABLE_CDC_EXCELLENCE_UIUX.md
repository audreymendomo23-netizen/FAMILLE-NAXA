# LOYABLE — Cahier des charges de clôture intégrale UI/UX
Version 1.0 — 06/12/2026
Branche exclusive : work/loyable-web-kanban-20261204
Point de reprise : 968938ddc088c3ac5385abd5bb415d5f4b87f006
Ce référentiel fixe des exigences et non un certificat de conformité.

## 1. Objectif et périmètre
Faire de LOYABLE un ERP immobilier de référence, intuitif pour un bailleur débutant, puissant pour un gestionnaire multi-sites et cohérent avec sa marketplace. Comparer les tâches équivalentes d'AppFolio, Buildium, Rentila et Odoo, non le nombre brut de modules. Objectif : 100 % des exigences applicables acceptées sans régression, score UX cible >=95/100, aucun axe <90, aucun défaut P0/P1 ouvert. Aucun score historique ne vaut preuve actuelle.
Périmètre : les 11 routes propriétaire (dashboard, logements, locataires, finances, maintenance, annonces, documents, collaborateurs, services immobiliers, assistance, profil), connexion, sous-parcours, Web/PWA responsive, compatibilité Android applicable. Protéger marketplace, locataire, autres rôles et applications par non-régression, sans refonte hors mandat.

## 2. Mandat et autonomie
Responsable unique : Principal ERP Product & Design Engineering Director. Expertises complémentaires : Principal UX Researcher & Information Architect (compréhension, architecture, benchmark) ; Principal Design System & Interaction Engineer (identité, responsive, motion) ; Principal Full-Stack ERP Architect (contrats et performance) ; Principal Application Security & Privacy Architect (ACL, identité, vidéo) ; Principal SDET & Accessibility Engineer (recettes) ; Release Reliability Engineer (CI, preview, rollback). Revue contradictoire finale par auditeur indépendant si disponible, sinon déclarer la revue interne. Ne pas prétendre à plusieurs agents réellement actifs sans preuve.
Autonomie permanente sur arbitrages UI/UX, choix des composants, priorisation, corrections, tests, documentation et preview autorisée, sans validation intermédiaire pour les lots compatibles. Pas de modification tarifaire, permission nouvelle, extension métier hors mandat, force-push, données irréversibles, intervention sur autre application ou promotion production sans garde de mise en service. Secrets, matériel, compte réel, coûts et arbitrage légal sont des dépendances distinctes. Ne pas inventer d'exécution asynchrone.

## 3. Exigences de réception
| ID | Exigence | Priorité |
|---|---|---|
| UX01 | Dashboard : contexte, intitulé fixe Espace propriétaire, filtres site/période, KPI réels définis, tendances, alertes, priorités et enregistrements exacts ; zéro distinct d'inconnu/erreur. | P0 |
| UX02 | Navigation : 11 routes, état actif, clavier, liens directs, retour/avance, contexte conservé, aucun saut ni doublon, profil header. | P0 |
| UX03 | Caméras à côté de Mon abonnement sur dashboard ; une activation ouvre le panneau existant Services/Security, raccourci responsive et accessible, retour et lien direct ; aucune permission élargie. | P0 |
| UX04 | Profil : nom réel dans le menu et le compte, aucune salutation horaire ; photo import/remplacement/suppression, compression privée et persistance multi-appareils, fallback neutre, langues/thème/sécurité/abonnement/sauvegarde ; identifiant métier inchangé. | P0 |
| UX05 | Patrimoine : créer/retrouver site et logement, occupation, baux, détail, recherche/filtres, formulaires et récupération erreurs. | P0 |
| UX06 | Locataires : création, rattachement, invitation, acceptation, fin de rattachement, statut et accès ; ACL/confidentialité préservées. | P0 |
| UX07 | Finances : échéances, impayés, avances, cautions, charges, paiement, reçus, rapprochements, export ; exactitude des chiffres, confirmation des opérations sensibles, aucune nouvelle règle tarifaire. | P0 |
| UX08 | Maintenance/annonces : suivi et états réels, conservation du QR, de la publication payante et droits existants. | P0 |
| UX09 | Documents : contrats préremplis, états des lieux, pièces, reçus, aperçu, quotas réels, export et confidentialité selon droits. | P0 |
| UX10 | Collaborateurs, services, assistance : droits et périmètres lisibles, notifications, demandes, sauvegarde et assistant existants, restrictions FREE/paid expliquées. | P0 |
| UX11 | Charte : logos officiels sans fond ajouté, bleu/orange LOYABLE, typographie, footer, boutons glossy sobres et contrastés, tokens et espacements harmonisés. | P1 |
| UX12 | Responsive 360/390/768/820/1024/1280/1440/1920 px, clair/sombre, FR/EN/FF/AR et RTL, tableaux adaptés mobile, pas de débordement, cibles principales >=44 px. | P0 |
| UX13 | Motion : fondu individuel hiérarchisé, semi-aléa au même niveau, démarrages distincts, persistance au scroll montant/descendant, pas d'animation parent/enfant simultanée, reduced-motion et focus/alertes immédiats. | P1 |
| UX14 | Décisions : raison et source, accès aux preuves, validation humaine et journal ; aucune action automatique externe ni fausse IA. | P1 |
| UX15 | Ergonomie : termes simples et uniformes, aide contextuelle, divulgation progressive, filtres conservés, états vide/chargement/erreur/succès et récupération ; annulation lorsque possible. | P0 |

## 4. Caméras : exigences spécifiques
Réutiliser CAP30/N6 et le raccordement NAXA SECURITY, sans nouveau moteur ni duplication de flux. Visibilité UI ne vaut pas droit d'accès : serveur contrôle compte, organisation, site, caméra, offre et révocation ; jetons temporaires, pas d'URL/secrets/images dans logs ou cache public. Zones communes autorisées uniquement, audio désactivé par défaut, aucun espace privé ni surveillance dissimulée. Direct/replay selon matériel, capacité et droit ; aucun flux automatique sur dashboard, arrêt du lecteur en quittant. Inventaire avant configuration avancée dans la cible ; état vide, hors ligne, refus, erreur et reprise explicites. Pas de promesse universelle de compatibilité. Tests négatifs inter-org/site, expiration et révocation ; test réel uniquement avec matériel et compte autorisés. À défaut, statut physique non qualifié.

## 5. Mesures d'excellence
Accessibilité : WCAG 2.2 AA comme cible ; contraste normal >=4,5:1, grand texte/composants nécessaires >=3:1, clavier, focus, noms accessibles, lecteur d'écran, zoom 200 %, RTL, reduced-motion. Zéro défaut critique/sérieux ouvert.
Performance : p75 terrain LCP <=2,5 s, INP <=200 ms, CLS <=0,1 ; laboratoire et terrain séparés, mobile représentatif, comparaison baseline même configuration, médias comprimés et chargement différé. Absence de mesure terrain = non mesuré.
Utilisabilité : au moins 5 bailleurs novices et 5 gestionnaires expérimentés sur environnement isolé ou comptes autorisés ; créer logement, rattacher locataire, enregistrer paiement, télécharger reçu, trouver impayé, modifier profil, accéder caméras et abonnement. Cible >=95 % de réussite sans assistance, 100 % des tâches critiques sans erreur dommageable, SUS médian >=85. Caméra en une activation, optimiser nombre de clics sans supprimer les confirmations de sécurité.
Benchmark daté AppFolio, Buildium, Rentila et Odoo par tâches comparables, démos publiques/autorisées ; clarté, vitesse, récupération, traçabilité, mobile. Pas de supériorité déclarée sans preuve.
Sécurité : IAM, ACL/RLS, comptes/organisations/sites, offres, concurrence et rejeu, données personnelles, aucun défaut critique/élevé ouvert.

## 6. Lots d'exécution
A. Baseline et réconciliation CI/CAP/SHA ; corriger les rouges par cause racine, profil/navigation et fixtures.
B. Architecture UX, charte, composants, header/footer, 11 routes, caméra directe et responsive.
C. Parcours critiques patrimoine, locataires, finances, documents, abonnement, profil/nom/avatar, droits existants.
D. Services, caméras, assistance, annonces, maintenance, collaborateurs, décisions, états d'erreur et réseau faible.
E. Qualification : 11 routes x 8 largeurs x 4 langues x 2 thèmes = 704 configurations shell ; ajouter états riches/vides/erreur et tâches, navigateurs et Android applicables, accessibilité, performance, captures et revue visuelle selon la charte LOYABLE et les exigences UX01–UX15, sans comparaison aux deux vidéos historiques (abandon explicite par le porteur le 06/12/2026). Étendre matrices existantes sans doublon inutile.
F. Preview au SHA exact, tests authentifiés réels autorisés et intégrations ; rollback ; audit final et réception. Production distincte, selon les gardes existantes.

## 7. Non-régression absolue
Inventorier baseline CAP/routes/droits/tests et preuve SHA/environnement. Ne retirer ni affaiblir une assertion pour obtenir du vert ; fixture adaptée seulement au contrat réel nouveau avec assertions explicites. Auditer impacts Web/Android, auth, SQL, offres, autres rôles, public et interfaces. Tests positifs/négatifs, permissions, persistance, concurrence, erreurs, visuel avant/après sur même configuration. Commit atomique, rollback identifié, aucune promotion si rouge. Preuve ancienne transférable seulement avec justification de non-impact. Ne jamais confondre construction, simulation et production.

## 8. Note et réception
| Axe | Poids |
|---|---:|
| Clarté et compréhension | 15 |
| Efficacité et réussite des tâches | 20 |
| Identité visuelle LOYABLE | 10 |
| Navigation, responsive, accessibilité | 15 |
| Richesse métier et décisions | 10 |
| Fiabilité, erreurs, performance | 15 |
| Sécurité et confidentialité | 10 |
| Compétitivité comparée | 5 |
Note pondérée sur preuves, axe non mesuré distinct de zéro. Réception : >=95/100, chaque axe >=90, 100 % des exigences applicables acceptées, zéro P0/P1 et zéro régression démontrée, CI exacte, revue visuelle et utilisateurs, qualification hébergée. V1 technique, V2 fonctionnel, V3 applicatif, V4 intégré, V5 opérationnel. Blocage externe documenté séparément, jamais vert fictif.

## 9. Continuité
Chaque lot : rôle, périmètre, décisions, SHA avant/après, fichiers, tests/run/job/environnement, captures, anomalies, rollback, prochain point exact et réserves. Reprendre uniquement le dernier SHA et les preuves manquantes. Mandat continu pour lots compatibles, sans redemander autorisation ; extension ou action irréversible hors mandat soumise à arbitrage.
