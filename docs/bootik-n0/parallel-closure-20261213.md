# BOOTIK — qualification des réserves
Base de consolidation : 35e421118f57b388cecccaeab8704873ba539992. Passerelle hébergée v7 inchangée ; aucune modification en production.

- **Caisse Android (espèces uniquement)** : écriture de l’identifiant de vente en Room avant envoi, périmètre organisation/membre/site, validation stricte du reçu, et synchronisation du même identifiant après réponse perdue. Un deuxième panier volontaire garde son propre identifiant. Deux tests instrumentés sont requis en CI. Le dispositif ne rejoue pas les paiements mixtes ou le crédit.
- **B2B** : candidat de tournée, preuve nominative après réception intégrale et pièce de facturation interne XAF. Le test PostgreSQL synthétique vérifie séquencement, autorisations, réessais et absence d’accès direct. Pas de facture fiscale ni de preuve de transport terrain. L’activation du transport API/natif attend une recette contre la base complète ; le SQL candidat est exclu du déploiement.
- **Rapprochement My NAXA** : processus marchand séparé du remboursement, accès limité à la capture vérifiée et au rapprochement par lot ; PostgreSQL isolé vérifie deux preuves concordantes, une période payée et un réessai sans duplicata. La CI exige une connexion TCP dédiée sur la seule base jetable de qualification. Aucun prestataire réel ni nouveau secret hébergé.

Ces résultats ne valent pas essai final sur appareil physique. L’interface existante reste inchangée hors message d’état de reprise en caisse.
