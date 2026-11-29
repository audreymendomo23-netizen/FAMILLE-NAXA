# COTIZ B2 — registre de construction initial
Ouverture explicite par utilisateur malgré B1 partiel. Base B1 conservée. Candidat isolé, aucune migration hébergée, aucun déploiement. CDC §§6–7,9–12,24 et 33.4. Réutilisation réellement lue : ZIPPLE bulk3-ledger.sql (5bbc034), bulk3-treasury-reconciliation.sql (05c95d0) : source unique, débit/crédit, séparation et verrou par groupe ; GRILLAD pdf-export.mjs (5af50a2) : moteur PDF local, contenu COTIZ distinct ; BOOTIK payment-worker.mjs (c487665) : déduplication de référence, pas de capture SMS réutilisée. LOYABLE et NAXA SERVICES = modèles documentaires de l'audit, pas portage de code confirmé.
|Lot|Candidat construit|Reste à qualifier/construire|
|---|---|---|
|10|obligations par part, échéance, reste/retard|relances, échéances multiples, toutes variantes|
|11|déclaration séparée, note preuve, confirmation manuelle, contestation/rejet|pièces privées binaires, procédure complète|
|12|hash référence, déduplication, rapprochement distinct|relevés, écarts et résolution; API prestataire verrouillée|
|13|RPC reçu privé, PDF Web via GRILLAD|PDF Android, export/version/corrections exhaustifs|
|14|cycle, parts gelées, obligations|calendrier, versions règlement et approbation gouvernance|
|15|désignation fixe, remise distincte|ordre approuvé avant ouverture, permutations, report, vote/conditions|
|16|configuration random et verrou d'ouverture|revue crypto spécialisée préalable obligatoire, moteur non construit|
|20|ledger documentaire immuable, contrepassation, source unique|allocations/comptes paramétrables, toutes écritures|
|21|rapprochement, clôture stricte|caisse, périodes, plan correction et double validation complète|
|22|dossier objectif minimal|progression par contributions, échéancier et bilan|
|23|dossier prêt minimal, décisions documentaires|garants/consentements, contrat, échéances, remboursements, juridique|
|24|dossier solidarité confidentiel, examinateur désigné|décision collective, justificatifs, recours et remise|
Choix candidats: XAF entier, plafond technique 1 milliard par opération, ordre fixe seulement, refus de doublon de référence global par mode (pas de paiement groupé), clôture stricte conservatrice, contrôle distinct par mandat controller. À arbitrer avant production; aucun fonds ou crédit activé. Les dossiers privés n'exposent pas les catégories sensibles hors propriétaire/examinateur. Le schéma ne prétend pas être un ERP financier complet. Les interfaces Web/Android sont des postes de travail initiaux, non UX finale. Aucun lot déclaré vert. CI dédiée sur runner jetable, six migrations B1 plus finance.sql, rejeu B1 et cinq scénarios B2. Le moteur Draw est volontairement verrouillé, conformément au CDC.

## Extension 2 — écarts, échéanciers, garanties et PDF natif
12 relations RLS candidates. Historique d'écarts append-only : constat original conservé, plan par responsable, résolution indépendante et correspondance du montant. Dossiers objectif/prêt : échéancier, déclarations partielles et vérification distincte, refus de clôture si échéance non soldée ; proposition/consentement/refus/retrait du garant avant enregistrement documentaire. Aucun contrat de crédit exécutoire ni garantie financière activée. PDF Android repris de GRILLAD GrilladPdfExport.kt (71dd4a1) via SAF, avec état réel et corrections, aucun stockage partagé automatique. Deux nouveaux scénarios intégrés et test PDF instrumenté, non qualifiés avant CI. Dossiers solidarité restent minimaux. Draw reste sous verrou.

## Extension 3 — ordre gelé et permutation négociée
Ordre intégral désigné à l'état brouillon et approuvé par un contrôleur distinct avant ouverture ; parts gelées dès la désignation. Modes fixe et négocié uniquement. Permutation après ouverture avec accord explicite des deux bénéficiaires, contrôle indépendant, vérification des positions et de la membership, verrou de remise en cas de demande pendante, historique préservé. Clôture stricte en deux étapes (demande responsable puis validation contrôleur), toutes les conditions vérifiées à chaque étape. 13 tables RLS candidates. Vote/conditionnel/Draw bloqués, report/substitution et procédure collective encore à compléter. E08 à qualifier. Le gel anticipé des parts est un choix conservateur de candidat ; l'édition/réinitialisation gouvernée du plan reste à construire.

## Extension 4 — justificatifs privés
14 tables RLS candidates, bucket COTIZ B2 non public, restriction directe anon/authenticated, RPC de préparation/attachement/lecture contrôlé par session/membre/groupe et déclaration. Taille, MIME/signature binaire, hash, idempotence, audit de lecture et absence de clés Storage dans les réponses applicatives. Upload/lecture par gateway sous flag false par défaut et scanner privé approuvé obligatoire pour upload ; nettoyage best-effort de l'objet orphelin, réconciliation Storage à compléter. UI Web upload sous flag false ; Android liste des pièces et message de verrou, picker natif et téléchargement UI non construits. Pas de preuve binaire réelle traitée. Recette E09 valide uniquement le verrou et les ACL, pas la voie active. Ne pas déclarer lot 11 vert.

## Extension 5 — clôture positive et tableaux documentaires
15 relations candidates. Approbateur du plan encore habilité à l'ouverture ; gel des mutations pendant demande de clôture, annulation motivée et audit, rapport append-only à la double validation ; agrégats documentaires attendu/déclaré/confirmé/rapproché distincts et alertes d'arriérés en application, PDF de clôture Web. Pas de notifications externes ni clôtures périodiques, aucun montant de remise monétaire extrapolé. E10 : chaîne positive complète et contrôle de lecture/immutabilité ; contrôle structurel SQL préalable dans tous les jobs (pas un substitut à PostgreSQL). 
