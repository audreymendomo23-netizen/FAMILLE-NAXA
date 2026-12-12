# LOYABLE — Annexe de confidentialité Marketplace public Android
**12 décembre 2026 — document de contrôle et proposition d'actualisation, non publié.**
Référence : [politique 2026-11-v1 en français](2026-11-v1/privacy.fr.txt). Cette annexe ne modifie pas rétroactivement le texte versionné ni les acceptations enregistrées.

## Périmètre et information à intégrer avant publication
- La consultation publique, y compris depuis un espace connecté, utilise le catalogue public sans exiger de compte pour la lecture. Les filtres et la position volontaire servent à la recherche ; la saisie de données personnelles inutiles est déconseillée. Les données techniques nécessaires au service et à la sécurité peuvent être traitées. La consultation d'une fiche peut produire un événement de comptage ; il ne s'agit pas d'un nombre de visiteurs uniques.
- Seules les photos explicitement publiées d'une annonce visible sont accessibles par le service public. Aucune photo privée, pièce locative ni coordonnée non publiée ne doit être substituée ou affichée. Une localisation exacte n'est présentée que selon la configuration publique autorisée ; sinon la localisation approximative est utilisée lorsqu'elle est disponible.
- L'appel ouvre le composeur du téléphone ; l'utilisateur décide de passer l'appel. Le contact ou la demande de visite ouvre WhatsApp avec le numéro public et un message préparé (titre et zone de l'annonce, lien public si disponible). L'utilisateur décide de l'envoi. LOYABLE ne confirme pas automatiquement le rendez-vous et ne reçoit pas la conversation externe par cette action. WhatsApp et l'interlocuteur traitent les données sous leurs propres conditions. Les propositions structurées distinctes restent régies par les sections 4 et 13 de la politique.
- La liste et les filtres restent disponibles en mémoire pendant le retour à la consultation. Cette conservation d'interface ne constitue pas un engagement sur la durée de conservation des journaux serveur. Aucun nouveau registre de rendez-vous ni nouveau destinataire serveur n'est introduit par ce correctif.
- La politique complète, les durées et garanties effectives, les traductions et le registre des traitements doivent être revus avant publication de toute nouvelle version. Ne pas changer les empreintes ni les acceptations d'une version précédente.

## Contrôles et preuves
| Contrôle | Preuve | Statut |
| --- | --- | --- |
| Photos publiques et refus de photo non publiée | Run [48970231850](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48970231850), scénario public réussi sur fixture jetable | Vert isolé |
| Contact et visite | Intents interceptés vers composeur et WhatsApp, aucun appel ni message envoyé | Vert isolé |
| Retour à la même position | Scénario public : bouton et retour système | Vert isolé |
| Fiche et photos depuis accueils | 3 échecs de non-régression dans la campagne globale, correctif en qualification | Ouvert |
| Données et photos réellement hébergées, retrait d'annonce et contact sur appareil | Pas de preuve actuelle sur candidat commercial | Ouvert |
| Politique publique, traductions et validation de publication | Annexe interne uniquement | Ouvert |

Aucune donnée personnelle réelle, aucun numéro client ni secret dans ce document. Aucune modification des droits serveur, du backend ou des pages légales publiques. Une validation sur téléphone et sur environnement hébergé reste requise. Aucun feu vert commercial n'est donné.
