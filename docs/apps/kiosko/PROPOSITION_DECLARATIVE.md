# KIOSKO — Proposition de bascule déclarative sans SMS
Date 09/12/2026. Proposition pour arbitrage, pas modification du CDC validé. Périmètre : 55 critères actifs (13 L, 32 P, 10 N) et 8 SMS suspendus conservés. 6 critères de substitution proposés distinctement, non comptés dans le dénominateur actuel. 
## Décisions proposées
1. Déclaration guidée : réseau, établissement, wallet (extension future), nature, montant, référence réelle, date, solde observé ; aucun SMS brut/PIN/OTP. Référence absente ou format non reconnu : brouillon à classer, sans mouvement automatique, futur. Barèmes commission configurables estimés distincts des commissions réellement déclarées.
2. Mode indépendant : comptabilisation déclarative par opérateur unique, confirmation explicite, statut interne non vérifié, clôture avec rapprochement, jamais de preuve opérateur fabriquée. Cette variante est proposée, non activée par 0019 qui impose revue distincte.
3. Modes équipe/multisite : saisie agent, contrôle automatique, revue responsable pour exceptions et correction ; 0019 exige second acteur pour toute comptabilisation. Règles de seuils à arbitrer. Transferts : deux sites et confirmations distinctes. 
4. Dépôt : espèces + / float - ; retrait : espèces - / float + ; achat/réception float payé en espèces : espèces - / float +. Déstockage payé en espèces : inverse proposé ; C2C : transfert de float entre wallets identifiés, aucun revenu sur principal ; télécom/forfait : stock distribution distinct, facture : compte tiers distinct. Effets non mappés restent classés sans mouvement. Ne pas assimiler tous les C2C à un dépôt/retrait.
5. Solde observé différent : file à vérifier, pas d'écrasement. Historique reçu en désordre : conserver date réelle, revue, rapprochement, compensation append-only. Version stale : refuser et examiner. Une déclaration ne doit pas être saisie aussi dans l'ancien parcours caisse ; transition unifiée et liaison historique restent indispensables.
6. Abonnements : déclaration de paiement séparée, montant attendu, référence et preuve recevable, revue My NAXA, consommation atomique unique. Ambigu = en attente. Aucun paiement externe ou activation dans 0019. 
7. Offline : brouillons chiffrés et lease vérifiable, restauration, contrôle de version, synchronisation unique. Sans lease, seules fonctions locales non financières autorisées ; pas de faux solde confirmé.
8. Sécurité : PIN/OTP non sollicités, pas de champ SMS brut, référence contrainte provisoirement 10–64 caractères alphanumériques/tiret/underscore, à adapter aux formats opérateurs réels sans accepter de secrets. Audio off par défaut, autorisation support limitée et auditée, preuve matérielle à tester. 
## Répartition exhaustive des 42 critères ouverts
### A — Collecte déclarative, caisse et rapprochement
RF-07, RF-08, RF-09, RF-10, RF-12, RF-17, RF-18, RF-27, REUSE-05, REUSE-06
Fintech, comptabilité, trésorerie : 0019 qualifié pour dépôt/retrait/approvisionnement; référence et incohérence. Motifs de clôture, autres mouvements, rapprochement historique, multi-wallet et règles commissions à terminer.

### B — Identités, droits et appareils
RF-22, RF-23, RF-24, RF-43, RF-44, REUSE-09, REUSE-10
IAM, Android release : délégations à expiration serveur et journal des rôles, preuve d'attestation signée et politique version APK; ne jamais croire une signature déclarée par client.

### C — Offline, reprise et sauvegarde
RF-25, RF-28, RF-29, REUSE-11, REUSE-18
Offline-first : lease borné, queue chiffrée, contrôle du temps, réconciliation sans doublon, restauration autorisée sur nouvel appareil; 2 tests instrumentés Room/Keystore réussis, pas de lease ni parité complète.

### D — Commerce, fidélité et rapports
REUSE-07, REUSE-08, REUSE-17
ERP et comptabilité : achats multi-lignes, prestations, consommation des points et export complet; réceptions partielles et exports existants repris.

### E — Support, sécurité physique et IA
RF-30, RF-31, RF-32, RF-33, RF-34, RF-35, RF-36, RF-45, REUSE-12, REUSE-13, REUSE-15
Cybersécurité, support, IA : tickets complets et consentement; aucune caméra/audio ou accès distant sans preuve et autorisation; assistant explicatif sans écriture financière.

### F — Paiements, abonnement et croissance
RF-38, RF-39, RF-40, REUSE-14, REUSE-16
Fintech et My NAXA : déclaration séparée des opérations agents, revue manuelle des ambiguïtés, preuve canonique et consommation unique atomique; aucun déclenchement de récompense avant preuve.

### G — Capitalisation
REUSE-01
Architecte plateforme : provenance SHA, droits et dépendances donneurs.
## Critères de substitution des huit SMS suspendus
- DEC-01 — RF-01/RF-05 — Identifiant idempotent + référence unique
- DEC-02 — RF-02 — Déclaration hors ligne chiffrée, synchronisation et droits bornés
- DEC-03 — RF-03/RF-37 — Champs fermés sans SMS brut ni PIN/OTP ; aucune transmission IA
- DEC-04 — RF-04 — File de classement persistante
- DEC-05 — RF-06 — Déclaration de paiement sans activation automatique
- DEC-06 — REUSE-04 — Provenance manuelle et consentements appropriés
## Construction livrée
39b4d899 : 0019 + passerelle + UI Web + journal durable métier, SQL 48322836224 / 148369768194 PASS declarative intake; Web 48322836176 SUCCESS. Mode à deux acteurs, revue historique et incohérence, pas de mouvement pour autres natures. Référence unique org/app/réseau, pas de dédoublonnage global des anciennes écritures sans référence. La déclaration cohérente et revue n'est pas une confirmation opérateur. Android métier déclaratif, mode solo, historique et variantes métier non livrés. Emulateur 48321246806 / 148364047187 SUCCESS deux tests instrumentés Room/Keystore sur le précédent périmètre, transport simulé. 
## Condition de clôture
Aucune requalification globale à partir d'un build. Validation des arbitrages, implémentation et preuve positive/négative par critère; SMS maintenus hors périmètre. Aucun déploiement, migration ou transaction réelle.
