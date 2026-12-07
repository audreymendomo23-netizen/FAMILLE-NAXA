# LOYABLE — Audit contradictoire de conformité fonctionnelle
Mandat du 07/12/2026 : aucune fonction promise ne doit être déclarée livrée sur la seule présence de code, un appel API ou un test isolé. Périmètre LOYABLE exclusivement. Rôle directeur : Principal Product Assurance & Requirements Traceability Architect ; angles métier ERP immobilier, UX/navigation, IAM/RLS, document/QR, QA automation, Android/PWA et release engineering. Ce sont des responsabilités d'audit, pas des agents humains externes.

## Critères et registre
Pour chaque CAP-01–40 / UX01–15, conserver : exigence exacte et décision applicable, rôle, surface, point d'entrée identifiable, préconditions/entitlement, action UI réelle, résultat observable et état d'erreur, refus des rôles tiers, preuve horodatée sur SHA exact, réserve native/physique/hébergée. Un export doit être déclenché depuis le parcours normal, téléchargé et ouvert/décodé, pas simplement composé dans un test unitaire. Aucun score global sans dénominateur validé ni réception.

Classification : NC-P0 (sécurité/données/finance ou parcours essentiel bloqué), NC-P1 (fonction promise absente, introuvable, inutilisable ou sortie incorrecte), NC-P2 (ergonomie/explication), NON PROUVÉ (preuve absente ou hors candidat), HORS PÉRIMÈTRE/DÉPENDANCE (motif et arbitrage requis). Le vert exige preuves positives et négatives pertinentes. L'absence d'une chaîne statique n'est qu'un signal à investiguer. Interdiction de masquer les résultats, d'utiliser des clics forcés ou de contourner les droits.

## Bulk simultanés
| Lot | Références du registre | Contrôles à fermer |
|---|---|---|
| A — accès/droits | CAP01–07, 37–39 | tous rôles, session, accès, restrictions, parity Web/PWA/native et sécurité |
| B — immobilier | CAP10–12, 21–23 | patrimoine, locataires, contrats, invitations, QR, stickers, fin de rattachement |
| C — finances/documents | CAP13–20, 31–33 | échéances, paiements, caution, dépenses, abonnements, archives, PDF/PNG/CSV, parrainage |
| D — marché/services | CAP24–30 | annonces, recherche, missions, maintenance, messages, caméras et droits |
| E — assistance/synchronisation | CAP08–09, 34–36 | FAQ, tickets, notifications, Drive, assistant, reprises et dépendances |
| F — expérience/réception | UX01–15, CAP40 | navigation, responsive, 4 langues, thèmes, lecteurs d'écran, vrais appareils, panel |
Chaque lot reprend les preuves N0–N6/B7 et le dossier RECEPTION_FINALE_UIUX.md, sans les extrapoler à un nouveau SHA.

## Première vague exécutable
Workflow loyable-functional-conformity.yml : inventaire automatique des 40 CAP et 15 UX du cahier versionné, comparaison des listes d'actions Web/passerelle, inventaire des références de téléchargement et points d'accès critiques. Résultat = signal de présence, non certification. Banc Chromium isolé en parallèle : entrée locataire publique, QR bailleur mobile/desktop depuis le profil, PNG/PDF réellement téléchargés et QR décodé, QR universel, absence de QR et commande de génération, FAQ profil/widget, six routes locataire, export administration derrière parcours MFA simulé. Passerelle synthétique, pas de données clients ou de mutation hébergée ; les preuves AAL2 réellement vérifiées restent dans N1 Auth local, la qualification hébergée et Android demeurent distinctes. Rapports JSON et fichiers synthétiques archivés même en échec. Cette première vague n'épuise pas les 55 exigences : inventaire à réconcilier avec les preuves existantes et compléter par scénarios indépendants. Priorité QR/exports puis autres opérations.

## État initial vérifié par lecture du candidat b35b10f5
40 CAP, 15 UX, 43 actions client et 43 passerelle, aucune divergence de listes. Signaux présents pour entrée profil QR, PNG/PDF bailleur, PNG universel et action admin avec double revalidation. Fonctionnement effectif non encore prouvé sur ce candidat. Export admin réel exige nouveau backend LOYABLE qualifié et déployé ; aucune mutation hébergée ni promotion autorisée par cet audit. Domaine canonique et preview non vérifiés au moment du relevé. Aucun taux de conformité global déclaré.
