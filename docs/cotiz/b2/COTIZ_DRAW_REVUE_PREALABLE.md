# COTIZ Draw — dossier de saisine pour revue cryptographique spécialisée
État : NON REVU / NON CERTIFIÉ / IMPLÉMENTATION BLOQUÉE. Ce document prépare la revue, ne constitue pas un protocole approuvé ni une implémentation, conformément au CDC §7.3 et au prompt maître. Aucun tirage officiel n'est activé.
## Questions à faire arbitrer par le spécialiste indépendant
- Format canonique et versionnement des paramètres, de la liste éligible et des parts ; liaison du règlement et de l'identité du cycle ; preuve d'intégrité publique sans données personnelles inutiles.
- Source d'entropie et engagement avant tirage ; résistance à la prédiction, à la sélection opportuniste d'une graine, à la manipulation par opérateur et à la répétition silencieuse ; gestion d'abandon, perte de secret et indisponibilité.
- Distribution non biaisée, reproductibilité exacte et protocole public de vérification, indépendamment du client ; traitement de plusieurs parts, exclusions, décès/remplacements et contestations.
- Menaces : responsable malveillant, serveur compromis, collusion, changements de membres concurrents, horodatage, rejeu, double déclenchement, fuite de graine, attaque sur la publication et preuves historiques.
- Rôles et quorum d'approbation selon règlement, autorisation d'exception, séparation de tâches, audit append-only, PV et certificat ; confidentialité, disponibilité et procédure de recours.
## Critères de sortie de revue
Rapport daté et signé ou attribution vérifiable au spécialiste ; choix techniques approuvés, paramètres et limites, modèle de menace et justification, vecteurs de test positifs/négatifs, exigences de vérification indépendante, règles de rotation et procédure de reprise ; toutes réserves majeures résolues avant implémentation. L'avis de l'agent de développement ne remplace pas la revue. Les choix d'algorithme, graine, engagement, permutation, preuve et reprise ne sont pas figés ici.
## Recettes à prévoir après autorisation
DRAW-01 à DRAW-05, reproductibilité depuis preuves publiées, intégrité de la liste gelée, changement concurrent refusé, égalité des chances selon parts/règlement, refus d'une seconde exécution sans procédure autorisée, conservation du résultat précédent, vérification indépendante, contestation et contrôle d'accès. Aucun test de verrou seul ne qualifie Draw.
