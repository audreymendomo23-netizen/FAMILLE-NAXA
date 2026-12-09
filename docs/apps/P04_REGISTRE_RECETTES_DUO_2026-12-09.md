# P04 — registre atomique des recettes explicites du CDC

Référentiels épinglés par blob : Hôtel `fdf4c7b796cf8e72b3a1391a03b2e14da30bd01c`, Campus `989081065b8fe984b1f13f1680134f76eae1fb0a`. Extraction des critères explicites (une ligne par puce/numéro ; certaines puces restent composites), pas une preuve d'exhaustivité de toutes les obligations narratives. Toute ligne est à qualifier par preuve spécifique ; aucune couleur verte déduite du simple nombre de tests. C48 limité aux conséquences de recette, C50 critères stratégiques. La version V3.0.3 prévaut sur les anciennes formulations tarifaires/parentales. Les arbitrages légaux et commerciaux non validés sont hors activation.

## H14 — 19 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|
| H14-01 | 660 | Une chambre ne peut pas être vendue deux fois pour les mêmes dates ; une réservation hors connexion en conflit devient « à replacer » avec alerte au manager. | À rapprocher d'une preuve ciblée |
| H14-02 | 662 | Un check-out solde le compte du séjour, restitue la caution et passe la chambre à « libre sale ». | À rapprocher d'une preuve ciblée |
| H14-03 | 663 | Un ticket de Zipple mis sur la chambre apparaît dans son compte de séjour. | À rapprocher d'une preuve ciblée |
| H14-04 | 664 | Une femme de chambre ne voit que ses chambres ; un réceptionniste de jour ne peut pas modifier un tarif ; un agent de sécurité n'accède à aucune donnée financière. | À rapprocher d'une preuve ciblée |
| H14-05 | 666 | La clôture de nuit signale tout écart de caisse et produit le rapport du matin. | À rapprocher d'une preuve ciblée |
| H14-06 | 667 | Une chambre « hors service » disparaît des disponibilités à la vente aux dates indiquées. | À rapprocher d'une preuve ciblée |
| H14-07 | 668 | Un manager ne voit que son hôtel ; la direction voit tous les hôtels du groupe ; le client fidèle d'un hôtel est reconnu dans un autre hôtel du groupe. | À rapprocher d'une preuve ciblée |
| H14-08 | 670 | Un calendrier iCal importé crée des blocs d'indisponibilité ; l'export reflète les réservations de l'hôtel. | À rapprocher d'une preuve ciblée |
| H14-09 | 671 | La photo d'une pièce d'identité est chiffrée, n'est visible que des postes habilités et est supprimée après la durée réglée. | À rapprocher d'une preuve ciblée |
| H14-10 | 673 | L'IA propose un prix pour une date mais ne le change jamais sans validation du manager. | À rapprocher d'une preuve ciblée |
| H14-11 | 674 | Un accès créé par l'administration n'ouvre que les applications et les modules du palier choisi ; aucune inscription n'est possible depuis l'application. | À rapprocher d'une preuve ciblée |
| H14-12 | 676 | Un même SMS reçu deux fois ne crée qu'une opération ; un SMS contenant un OTP ou un PIN n'est ni stocké ni synchronisé ; un SMS partagé n'active jamais un abonnement. | À rapprocher d'une preuve ciblée |
| H14-13 | 678 | Hors connexion : toutes les fonctions locales marchent ; au retour du réseau, synchronisation sans doublon ; au-delà de la tolérance, accès restreint. | À rapprocher d'une preuve ciblée |
| H14-14 | 680 | Un point dont l'abonnement est échu ne peut ni lire ni écrire sur le serveur hors écran de paiement ; ses données et son export restent disponibles. | À rapprocher d'une preuve ciblée |
| H14-15 | 682 | Un APK modifié et signé avec une autre clé ne peut pas se synchroniser et l'administration est alertée ; une version inférieure à la version minimale est bloquée. | À rapprocher d'une preuve ciblée |
| H14-16 | 684 | Un troisième appareil ferme le plus ancien et notifie le propriétaire. | À rapprocher d'une preuve ciblée |
| H14-17 | 685 | Chaque export PDF et Excel porte le nom du point et la date. | À rapprocher d'une preuve ciblée |
| H14-18 | 686 | Le briefing du matin et celui du soir contiennent les chiffres clés de l'application. | À rapprocher d'une preuve ciblée |
| H14-19 | 687 | Les couleurs, le logo et la police de l'application correspondent à la charte de la section 15 ; chaque état de couleur (succès, alerte, avertissement) a une icône et un libellé ; le texte courant atteint un contraste de 4,5 : 1. | À rapprocher d'une preuve ciblée |

## H21 — 19 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|
| H21-01 | 1059 | Scanner le QR de deux chambres différentes affiche le bon établissement et le bon catalogue, sans révéler le séjour ou l'identité des occupants. | P04 QR SQLite : preuve ciblée à relever (pas UI/serveur déployé) |
| H21-02 | 1060 | Un QR révoqué/refait ne permet plus l'accès avec l'ancien jeton. | P04 QR SQLite : preuve ciblée à relever (pas UI/serveur déployé) |
| H21-03 | 1061 | Le portail présente exactement les quatre entrées prévues et aucune cinquième fonctionnalité. | P04 QR SQLite : preuve ciblée à relever (pas UI/serveur déployé) |
| H21-04 | 1062 | Les offres internes de l'hôtel ne sont pas dupliquées dans la liste des services externes. | À rapprocher d'une preuve ciblée |
| H21-05 | 1063 | Un service absent de l'hôtel peut être recherché dans les catalogues ZIPPLE/NAXA SERVICES ; un catalogue indisponible ou non synchronisé est présenté comme tel. | À rapprocher d'une preuve ciblée |
| H21-06 | 1064 | Les liens LOYABLE et pharmacie NAXA ouvrent leurs pages publiques ; aucun espace professionnel n'est accessible. | À rapprocher d'une preuve ciblée |
| H21-07 | 1067 | Les QR restaurant, bar et chambre ouvrent le bon point de service et le bon menu. | À rapprocher d'une preuve ciblée |
| H21-08 | 1068 | Un hôtel possédant restaurant et bar peut recevoir deux commandes indépendantes et les router vers les bonnes équipes. | À rapprocher d'une preuve ciblée |
| H21-09 | 1069 | Une commande ne crée qu'un seul ticket ; les retries et scans répétés ne produisent pas de doublons. | À rapprocher d'une preuve ciblée |
| H21-10 | 1070 | Une commande refusée ou annulée ne crée aucun paiement ni débit de folio. | À rapprocher d'une preuve ciblée |
| H21-11 | 1071 | L'imputation sur chambre exige séjour ouvert, référence unique, autorisation et confirmation NAXA HOTEL ; le débit n'est jamais exécuté deux fois. | À rapprocher d'une preuve ciblée |
| H21-12 | 1072 | Stock, recettes, prix, paiements et chiffre d'affaires restent dans le domaine ZIPPLE ; le PMS ne reçoit que les références et éléments autorisés nécessaires au folio. | À rapprocher d'une preuve ciblée |
| H21-13 | 1075 | Un hôtel NAXA HOTEL actif peut publier gratuitement ; abonnement échu, hôtel suspendu ou annonce rejetée masque les annonces selon les règles LOYABLE. | À rapprocher d'une preuve ciblée |
| H21-14 | 1076 | Un hôtel externe ne peut être créé/publié qu'après procédure administrative et paiement mensuel confirmé. | À rapprocher d'une preuve ciblée |
| H21-15 | 1077 | Une demande externe n'est jamais annoncée comme réservation confirmée avant vérification de la disponibilité. | À rapprocher d'une preuve ciblée |
| H21-16 | 1078 | Une panne d'intégration ne doit pas afficher une disponibilité temps réel fictive. | À rapprocher d'une preuve ciblée |
| H21-17 | 1081 | Tester les calculs de quantité, minimum de facturation, annuel à dix mensualités, changement de chambres et absence de rétroactivité. | À rapprocher d'une preuve ciblée |
| H21-18 | 1082 | Tester que NAXA SECURITY est inclus dans les deux formules ; les entitlements Premium étendent les capacités sans retirer le socle Essentiel. | À rapprocher d'une preuve ciblée |
| H21-19 | 1083 | Tester les événements fumée/incendie compatibles, l'autonomie locale du système certifié tiers et les alertes NAXA, sans prétendre remplacer le contrôleur matériel ou les secours humains. | À rapprocher d'une preuve ciblée |

## C32 — 102 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|
| C32-01 | 1671 | Une inscription existante est retrouvée sans créer un doublon. | À rapprocher d'une preuve ciblée |
| C32-02 | 1672 | Un matricule national existant est réutilisé. | À rapprocher d'une preuve ciblée |
| C32-03 | 1673 | Un transfert est régularisé dans le circuit officiel avant paiement réglementaire concerné. | À rapprocher d'une preuve ciblée |
| C32-04 | 1674 | Un bordereau contient les bonnes rubriques et montants. | À rapprocher d'une preuve ciblée |
| C32-05 | 1675 | Le parent peut charger une preuve et suivre son statut. | À rapprocher d'une preuve ciblée |
| C32-06 | 1676 | Une capture d'écran seule ne confirme pas automatiquement un encaissement. | À rapprocher d'une preuve ciblée |
| C32-07 | 1677 | Un paiement confirmé est imputé une seule fois. | À rapprocher d'une preuve ciblée |
| C32-08 | 1678 | Une transaction incertaine est mise en file humaine. | À rapprocher d'une preuve ciblée |
| C32-09 | 1679 | Un reçu officiel n'est jamais remplacé par un reçu interne. | À rapprocher d'une preuve ciblée |
| C32-10 | 1680 | L'inscription n'est confirmée qu'après satisfaction des conditions ou exonération autorisée. | À rapprocher d'une preuve ciblée |
| C32-11 | 1681 | Un parent peut inscrire plusieurs enfants avec des paiements distincts. | À rapprocher d'une preuve ciblée |
| C32-12 | 1682 | Les pièces et données sensibles ne sont visibles que par les rôles autorisés. | À rapprocher d'une preuve ciblée |
| C32-13 | 1686 | Chaque professeur dispose d'un compte personnel. | À rapprocher d'une preuve ciblée |
| C32-14 | 1687 | Le chef d'établissement affecte les classes, matières et périodes. | À rapprocher d'une preuve ciblée |
| C32-15 | 1688 | Le professeur ne voit que ses affectations. | À rapprocher d'une preuve ciblée |
| C32-16 | 1689 | Le programme applicable est visible par niveau et matière. | À rapprocher d'une preuve ciblée |
| C32-17 | 1690 | Le professeur prépare le cours dans l'application. | À rapprocher d'une preuve ciblée |
| C32-18 | 1691 | Le professeur peut enregistrer une capsule de préparation sans filmer les élèves. | À rapprocher d'une preuve ciblée |
| C32-19 | 1692 | Le parent voit le programme prévu du jour. | À rapprocher d'une preuve ciblée |
| C32-20 | 1693 | L'enseignant peut déclarer une absence liée au cours concerné. | À rapprocher d'une preuve ciblée |
| C32-21 | 1694 | Le censeur peut confirmer et affecter un remplaçant ou une activité de substitution. | À rapprocher d'une preuve ciblée |
| C32-22 | 1695 | Le parent voit le cours réellement en cours, le statut de l'enseignant et l'heure de mise à jour. | À rapprocher d'une preuve ciblée |
| C32-23 | 1696 | Une absence non confirmée n'est pas présentée comme un fait vérifié. | À rapprocher d'une preuve ciblée |
| C32-24 | 1700 | Une copie scannée est associée au bon élève et à la bonne évaluation. | À rapprocher d'une preuve ciblée |
| C32-25 | 1701 | Une page manquante ou un doublon est détecté. | À rapprocher d'une preuve ciblée |
| C32-26 | 1702 | Une note illisible ou hors barème est bloquée pour vérification. | À rapprocher d'une preuve ciblée |
| C32-27 | 1703 | Le professeur visualise la copie et la note extraite. | À rapprocher d'une preuve ciblée |
| C32-28 | 1704 | Aucune note n'est officielle sans le OK du professeur. | À rapprocher d'une preuve ciblée |
| C32-29 | 1705 | Le bulletin provisoire se met à jour après validation. | À rapprocher d'une preuve ciblée |
| C32-30 | 1706 | Le bouton DIFFUSER est bloqué tant que les éléments requis ne sont pas traités. | À rapprocher d'une preuve ciblée |
| C32-31 | 1707 | Les notes diffusées sont visibles uniquement aux tuteurs concernés. | À rapprocher d'une preuve ciblée |
| C32-32 | 1708 | Les parents reçoivent une notification de publication. | À rapprocher d'une preuve ciblée |
| C32-33 | 1709 | Une correction après diffusion conserve l'historique et notifie. | À rapprocher d'une preuve ciblée |
| C32-34 | 1710 | Un bulletin officiel peut être clôturé par la direction selon le circuit défini. | À rapprocher d'une preuve ciblée |
| C32-35 | 1714 | Un badge valide produit un événement d'arrivée ou de sortie. | À rapprocher d'une preuve ciblée |
| C32-36 | 1715 | Un badge révoqué est refusé. | À rapprocher d'une preuve ciblée |
| C32-37 | 1716 | La photo est présentée à l'agent pour contrôle visuel. | À rapprocher d'une preuve ciblée |
| C32-38 | 1717 | Le parent reçoit une alerte d'arrivée et de sortie lorsque le réseau permet la livraison. | À rapprocher d'une preuve ciblée |
| C32-39 | 1718 | En mode hors connexion, l'événement est conservé et la notification est marquée retardée après synchronisation. | À rapprocher d'une preuve ciblée |
| C32-40 | 1719 | Le QR n'expose pas de données personnelles lisibles. | À rapprocher d'une preuve ciblée |
| C32-41 | 1720 | Le double scan ou l'ordre incohérent est signalé. | À rapprocher d'une preuve ciblée |
| C32-42 | 1721 | Le retrait sécurisé refuse un code expiré, révoqué ou déjà utilisé. | À rapprocher d'une preuve ciblée |
| C32-43 | 1722 | Le parent ne reçoit pas de flux vidéo des caméras. | À rapprocher d'une preuve ciblée |
| C32-44 | 1726 | Seules les caméras autorisées et référencées peuvent être connectées. | À rapprocher d'une preuve ciblée |
| C32-45 | 1727 | Chaque caméra dispose d'une finalité et d'une zone documentées. | À rapprocher d'une preuve ciblée |
| C32-46 | 1728 | Les zones interdites ne peuvent pas être activées. | À rapprocher d'une preuve ciblée |
| C32-47 | 1729 | L'IA crée un événement potentiel et non une culpabilité. | À rapprocher d'une preuve ciblée |
| C32-48 | 1730 | Un humain qualifie l'alerte. | À rapprocher d'une preuve ciblée |
| C32-49 | 1731 | Aucun profil individuel ni score comportemental n'est produit. | À rapprocher d'une preuve ciblée |
| C32-50 | 1732 | Aucune reconnaissance faciale n'existe. | À rapprocher d'une preuve ciblée |
| C32-51 | 1733 | Aucune écoute audio discrète n'existe. | À rapprocher d'une preuve ciblée |
| C32-52 | 1734 | Aucune sanction ni action de police n'est déclenchée automatiquement. | À rapprocher d'une preuve ciblée |
| C32-53 | 1735 | L'accès aux images et extraits est journalisé. | À rapprocher d'une preuve ciblée |
| C32-54 | 1736 | Les règles de conservation sont appliquées et testées. | À rapprocher d'une preuve ciblée |
| C32-55 | 1737 | Le parent reçoit seulement une information pertinente autorisée concernant son enfant, jamais une image d'autres enfants. | À rapprocher d'une preuve ciblée |
| C32-56 | 1741 | Un parent accède seulement à la communauté d'une école où son lien est vérifié. | À rapprocher d'une preuve ciblée |
| C32-57 | 1742 | Les communautés d'établissements distincts sont cloisonnées. | À rapprocher d'une preuve ciblée |
| C32-58 | 1743 | Les annonces officielles sont distinctes des publications parentales. | À rapprocher d'une preuve ciblée |
| C32-59 | 1744 | Les signalements déclenchent un suivi traçable. | À rapprocher d'une preuve ciblée |
| C32-60 | 1745 | Les parents peuvent contester une décision de modération. | À rapprocher d'une preuve ciblée |
| C32-61 | 1746 | Les critiques légitimes ne sont pas supprimées uniquement pour protéger l'image de l'école. | À rapprocher d'une preuve ciblée |
| C32-62 | 1747 | Les photos et identifiants sensibles d'enfants sont interdits dans les espaces communautaires. | À rapprocher d'une preuve ciblée |
| C32-63 | 1751 | Une ressource sans droit de téléchargement n'est pas téléchargée. | À rapprocher d'une preuve ciblée |
| C32-64 | 1752 | Une ressource affiche source et licence. | À rapprocher d'une preuve ciblée |
| C32-65 | 1753 | Les liens morts sont détectés. | À rapprocher d'une preuve ciblée |
| C32-66 | 1754 | Une ressource proposée par IA passe en modération. | À rapprocher d'une preuve ciblée |
| C32-67 | 1755 | Un partenaire non vérifié ne peut pas publier. | À rapprocher d'une preuve ciblée |
| C32-68 | 1756 | Une publication payée expire selon la durée. | À rapprocher d'une preuve ciblée |
| C32-69 | 1757 | Une annonce destinée à un mineur exige la validation du tuteur pour candidature. | À rapprocher d'une preuve ciblée |
| C32-70 | 1758 | Le contenu sponsorisé est clairement identifié. | À rapprocher d'une preuve ciblée |
| C32-71 | 1762 | Un parent ne peut jamais accéder aux données d'un autre enfant. | À rapprocher d'une preuve ciblée |
| C32-72 | 1763 | Un professeur ne peut pas consulter finance ou santé sans habilitation spécifique. | À rapprocher d'une preuve ciblée |
| C32-73 | 1764 | Un directeur ne voit que son école. | À rapprocher d'une preuve ciblée |
| C32-74 | 1765 | Un promoteur ne voit que ses établissements et droits autorisés. | À rapprocher d'une preuve ciblée |
| C32-75 | 1766 | Les opérations hors connexion se synchronisent sans doublon. | À rapprocher d'une preuve ciblée |
| C32-76 | 1767 | Les conflits sont visibles et résolus selon règles explicites. | À rapprocher d'une preuve ciblée |
| C32-77 | 1768 | Les sauvegardes peuvent être restaurées. | À rapprocher d'une preuve ciblée |
| C32-78 | 1769 | Les permissions sont testées positivement et négativement. | À rapprocher d'une preuve ciblée |
| C32-79 | 1770 | Les journaux et les exports respectent les règles de conservation. | À rapprocher d'une preuve ciblée |
| C32-80 | 1771 | Les coûts et limites d'hébergement sont mesurés avant montée en charge. | À rapprocher d'une preuve ciblée |
| C32-81 | 1775 | Un prestataire ne peut pas activer une connexion sans vérification, contrat et autorisation explicite de l'établissement concerné. | À rapprocher d'une preuve ciblée |
| C32-82 | 1776 | Chaque identifiant API est dédié à un prestataire et à un périmètre d'établissement ; les scopes sont testés en autorisation et en refus. | À rapprocher d'une preuve ciblée |
| C32-83 | 1777 | Aucun secret API n'est embarqué dans l'application mobile parent ou transmis au terminal de l'élève. | À rapprocher d'une preuve ciblée |
| C32-84 | 1778 | Un événement de synchronisation invalide, non authentifié, dupliqué ou rejoué est rejeté ou traité de façon idempotente. | À rapprocher d'une preuve ciblée |
| C32-85 | 1779 | Une mise à jour reçue conserve la source, l'identifiant externe, la date d'émission, la date de réception et l'historique de version. | À rapprocher d'une preuve ciblée |
| C32-86 | 1780 | Le rapprochement élève ne peut pas s'appuyer uniquement sur le nom, la date de naissance ou un matricule non vérifié. | À rapprocher d'une preuve ciblée |
| C32-87 | 1781 | Un parent ne voit les données du système tiers qu'après authentification, association vérifiée et contrôle des droits de garde. | À rapprocher d'une preuve ciblée |
| C32-88 | 1782 | Un parent ne peut consulter que les catégories partagées par l'établissement et autorisées pour son lien avec l'enfant. | À rapprocher d'une preuve ciblée |
| C32-89 | 1783 | Les données d'un autre élève, d'une autre famille ou d'un autre établissement ne sont jamais accessibles par changement d'identifiant ou manipulation d'API. | À rapprocher d'une preuve ciblée |
| C32-90 | 1784 | Les données tierces affichent leur établissement source, leur prestataire et leur dernière date de synchronisation. | À rapprocher d'une preuve ciblée |
| C32-91 | 1785 | Une défaillance ou un retard de synchronisation est visible et n'est pas présenté comme une information en temps réel. | À rapprocher d'une preuve ciblée |
| C32-92 | 1786 | La révocation d'un connecteur coupe les nouveaux accès et flux ; le traitement des données déjà reçues suit la politique de conservation et les obligations applicables. | À rapprocher d'une preuve ciblée |
| C32-93 | 1787 | La fin d'un contrat, un incident sécurité ou une demande de retrait est traçable et déclenche les procédures prévues. | À rapprocher d'une preuve ciblée |
| C32-94 | 1791 | Un parent disposant d'un seul compte peut réunir plusieurs enfants provenant de plusieurs établissements, même si ceux-ci utilisent des logiciels scolaires différents. | À rapprocher d'une preuve ciblée |
| C32-95 | 1792 | L'accueil parent affiche clairement l'établissement et la source logicielle de chaque dossier. | À rapprocher d'une preuve ciblée |
| C32-96 | 1793 | Les vues et notifications rassemblent les informations autorisées sans mélanger les identités, les classes ou les établissements. | À rapprocher d'une preuve ciblée |
| C32-97 | 1794 | Les données externes peuvent être filtrées par enfant, établissement, période et catégorie. | À rapprocher d'une preuve ciblée |
| C32-98 | 1795 | Les informations absentes, non transmises, non autorisées ou indisponibles sont distinguées ; l'interface n'invente jamais une valeur. | À rapprocher d'une preuve ciblée |
| C32-99 | 1796 | Le statut de synchronisation est visible à l'endroit où une donnée périmée pourrait induire le parent en erreur. | À rapprocher d'une preuve ciblée |
| C32-100 | 1797 | Un parent peut signaler une erreur et suivre son traitement ; la correction métier est faite par le système source ou l'établissement habilité. | À rapprocher d'une preuve ciblée |
| C32-101 | 1798 | Le lien profond depuis une application partenaire n'ouvre aucune donnée avant authentification et contrôle d'accès CAMPUS237. | À rapprocher d'une preuve ciblée |
| C32-102 | 1799 | Les fonctions ACCESS/PREMIUM existantes ne sont pas altérées par l'ajout d'une source externe ; aucun supplément API côté parent n'est créé sans décision tarifaire explicite. | À rapprocher d'une preuve ciblée |

## C43 — 48 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|
| C43-01 | 2411 | Une association APE possède un compte institutionnel rattaché à une école. | À rapprocher d'une preuve ciblée |
| C43-02 | 2412 | Un parent ordinaire ne peut pas agir avec les permissions du bureau APE. | À rapprocher d'une preuve ciblée |
| C43-03 | 2413 | Un mandat expiré entraîne la révocation ou suspension des droits correspondants. | À rapprocher d'une preuve ciblée |
| C43-04 | 2414 | Le président ou membre autorisé crée une réunion physique, vidéo ou hybride. | À rapprocher d'une preuve ciblée |
| C43-05 | 2415 | Les invitations ne sont envoyées qu'aux groupes sélectionnés. | À rapprocher d'une preuve ciblée |
| C43-06 | 2416 | Un parent peut confirmer, décliner ou demander un autre créneau. | À rapprocher d'une preuve ciblée |
| C43-07 | 2417 | Une personne non invitée ne peut pas entrer dans une visioconférence confidentielle avec un lien transféré. | À rapprocher d'une preuve ciblée |
| C43-08 | 2418 | La salle d'attente et le contrôle d'accès sont opérationnels. | À rapprocher d'une preuve ciblée |
| C43-09 | 2419 | La feuille de présence conserve la distinction entre connexion technique et présence confirmée. | À rapprocher d'une preuve ciblée |
| C43-10 | 2420 | L'enregistrement est désactivé par défaut. | À rapprocher d'une preuve ciblée |
| C43-11 | 2421 | Un compte rendu validé ne peut pas être modifié silencieusement. | À rapprocher d'une preuve ciblée |
| C43-12 | 2422 | Une résolution peut générer des actions, responsables et échéances. | À rapprocher d'une preuve ciblée |
| C43-13 | 2423 | Un parent ne voit aucune convocation individuelle d'une autre famille. | À rapprocher d'une preuve ciblée |
| C43-14 | 2424 | L'APE ne consulte pas les dossiers individuels d'élèves par défaut. | À rapprocher d'une preuve ciblée |
| C43-15 | 2428 | Une convocation est adressée uniquement au tuteur habilité. | À rapprocher d'une preuve ciblée |
| C43-16 | 2429 | Elle peut être présentielle, vidéo ou hybride. | À rapprocher d'une preuve ciblée |
| C43-17 | 2430 | Le parent reçoit les informations d'accès et peut confirmer ou demander un report. | À rapprocher d'une preuve ciblée |
| C43-18 | 2431 | Le lien vidéo expiré ou utilisé hors droits est refusé. | À rapprocher d'une preuve ciblée |
| C43-19 | 2432 | Les rappels et accusés sont historisés. | À rapprocher d'une preuve ciblée |
| C43-20 | 2433 | Le compte rendu reste visible seulement aux personnes autorisées. | À rapprocher d'une preuve ciblée |
| C43-21 | 2434 | L'école suit les convocations en attente, tenues, reportées et clôturées. | À rapprocher d'une preuve ciblée |
| C43-22 | 2438 | L'élève conserve le même identifiant transversal CAMPUS237 au fil de son cursus, si son attribution et son usage sont légalement validés. | À rapprocher d'une preuve ciblée |
| C43-23 | 2439 | Le matricule national et les références locales restent séparés. | À rapprocher d'une preuve ciblée |
| C43-24 | 2440 | Une école ne peut pas écraser ou supprimer l'événement scolaire émis par une autre école. | À rapprocher d'une preuve ciblée |
| C43-25 | 2441 | Toute rectification est un événement complémentaire traçable et lié à l'original. | À rapprocher d'une preuve ciblée |
| C43-26 | 2442 | L'intégrité du livret peut être vérifiée. | À rapprocher d'une preuve ciblée |
| C43-27 | 2443 | Un parent autorisé peut demander un transfert. | À rapprocher d'une preuve ciblée |
| C43-28 | 2444 | Une école d'accueil ne reçoit aucun document avant autorisation et déclenchement effectif du transfert. | À rapprocher d'une preuve ciblée |
| C43-29 | 2445 | L'école d'accueil vérifie la provenance et les signatures. | À rapprocher d'une preuve ciblée |
| C43-30 | 2446 | Le transfert conserve l'historique et n'efface pas les données de l'école d'origine. | À rapprocher d'une preuve ciblée |
| C43-31 | 2447 | Les informations médicales, vidéosurveillance et messages communautaires ne sont pas inclus dans le livret. | À rapprocher d'une preuve ciblée |
| C43-32 | 2448 | Une demande légale de rectification, limitation ou effacement est traitée malgré le principe d'historique non modifiable en place. | À rapprocher d'une preuve ciblée |
| C43-33 | 2449 | Un QR de vérification ne révèle pas les notes à un utilisateur non autorisé. | À rapprocher d'une preuve ciblée |
| C43-34 | 2453 | Une école partenaire publie son profil et une campagne de rentrée. | À rapprocher d'une preuve ciblée |
| C43-35 | 2454 | Chaque offre possède une date de validité et un historique. | À rapprocher d'une preuve ciblée |
| C43-36 | 2455 | Une annonce expirée n'est plus présentée comme active. | À rapprocher d'une preuve ciblée |
| C43-37 | 2456 | Le parent recherche selon ses critères et peut poser une question conversationnelle. | À rapprocher d'une preuve ciblée |
| C43-38 | 2457 | L'IA ne crée aucun tarif, place, agrément ou service qui n'existe pas dans la fiche. | À rapprocher d'une preuve ciblée |
| C43-39 | 2458 | Les critères de comparaison sont visibles. | À rapprocher d'une preuve ciblée |
| C43-40 | 2459 | Un classement ne peut pas être acheté. | À rapprocher d'une preuve ciblée |
| C43-41 | 2460 | Le parent peut comparer plusieurs écoles. | À rapprocher d'une preuve ciblée |
| C43-42 | 2461 | Il peut réserver une visite présentielle. | À rapprocher d'une preuve ciblée |
| C43-43 | 2462 | L'école confirme, refuse ou propose un autre créneau. | P04 visite : règle candidate, transaction/notification à qualifier |
| C43-44 | 2463 | La visite est enregistrée et peut être suivie d'une préinscription. | À rapprocher d'une preuve ciblée |
| C43-45 | 2464 | Une simple recherche ne notifie pas l'école actuelle. | À rapprocher d'une preuve ciblée |
| C43-46 | 2465 | Une simple recherche ne transmet pas le livret scolaire. | À rapprocher d'une preuve ciblée |
| C43-47 | 2466 | Une visite ne vaut pas admission. | À rapprocher d'une preuve ciblée |
| C43-48 | 2467 | Le transfert du livret exige une démarche distincte et autorisée. | À rapprocher d'une preuve ciblée |

## C47 — 40 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|
| C47-01 | 2846 | Après validation, les notes alimentent le calcul pédagogique selon leurs statuts. | À rapprocher d'une preuve ciblée |
| C47-02 | 2847 | Après DIFFUSER, le rang provisoire est recalculé sans attendre le bulletin officiel. | À rapprocher d'une preuve ciblée |
| C47-03 | 2848 | Le parent peut consulter le rang de son enfant avant la remise du bulletin. | À rapprocher d'une preuve ciblée |
| C47-04 | 2849 | L'arrivée d'une nouvelle note diffusée peut faire évoluer le rang et la tendance. | À rapprocher d'une preuve ciblée |
| C47-05 | 2850 | Le parent ne peut jamais afficher les notes ou noms de ses camarades. | À rapprocher d'une preuve ciblée |
| C47-06 | 2851 | Les rangs affichent période, périmètre, couverture, date de calcul et statut provisoire. | À rapprocher d'une preuve ciblée |
| C47-07 | 2852 | Une comparaison non comparable entre niveaux est bloquée ou clairement normalisée. | À rapprocher d'une preuve ciblée |
| C47-08 | 2853 | Les ex æquo suivent une règle documentée. | À rapprocher d'une preuve ciblée |
| C47-09 | 2854 | Un bulletin officiel demeure distinct du rang provisoire. | À rapprocher d'une preuve ciblée |
| C47-10 | 2857 | La facture établissement applique les tranches marginales 30/20/10. | À rapprocher d'une preuve ciblée |
| C47-11 | 2858 | Le minimum de 15 000 FCFA est appliqué une seule fois à une école indépendante ou un groupe consolidé. | À rapprocher d'une preuve ciblée |
| C47-12 | 2859 | Les modules et comptes du personnel ne génèrent aucun supplément de licence par siège ou module. | À rapprocher d'une preuve ciblée |
| C47-13 | 2860 | Le calcul de groupe cumule les élèves actifs et ne compte pas deux fois le même élève dans l'organisation. | À rapprocher d'une preuve ciblée |
| C47-14 | 2861 | Deux enfants dans deux écoles produisent un seul Premium familial de deux enfants. | À rapprocher d'une preuve ciblée |
| C47-15 | 2862 | Les paliers 1 à 5 enfants et la formule 6+ donnent les montants exacts du chapitre 23.3. | À rapprocher d'une preuve ciblée |
| C47-16 | 2863 | Le prix annuel correspond exactement à sept mensualités. | À rapprocher d'une preuve ciblée |
| C47-17 | 2864 | ACCESS donne accès aux fonctions essentielles sans paiement Premium. | À rapprocher d'une preuve ciblée |
| C47-18 | 2865 | Le statut de payeur n'accorde pas de droits parentaux supplémentaires. | À rapprocher d'une preuve ciblée |
| C47-19 | 2868 | Toute séance non dispensée crée une tâche de rattrapage. | À rapprocher d'une preuve ciblée |
| C47-20 | 2869 | La tâche n'est clôturée qu'après cours réalisé ou décision documentée. | À rapprocher d'une preuve ciblée |
| C47-21 | 2870 | Le parent voit cours prévu, cours réel, remplacement confirmé et heure de mise à jour. | À rapprocher d'une preuve ciblée |
| C47-22 | 2871 | Le calendrier familial regroupe les enfants de plusieurs écoles. | À rapprocher d'une preuve ciblée |
| C47-23 | 2872 | Les conflits sont détectés sans déplacer automatiquement les rendez-vous. | À rapprocher d'une preuve ciblée |
| C47-24 | 2875 | Un parent ne voit que le bus affecté à son enfant et les trajets autorisés. | À rapprocher d'une preuve ciblée |
| C47-25 | 2876 | Le suivi en cours de route s'active après l'enregistrement de la montée. | À rapprocher d'une preuve ciblée |
| C47-26 | 2877 | Le parent voit une position fraîche ou un horodatage de dernière position, jamais une fausse position temps réel. | À rapprocher d'une preuve ciblée |
| C47-27 | 2878 | Le GPS est celui du véhicule, pas celui de l'enfant. | À rapprocher d'une preuve ciblée |
| C47-28 | 2879 | La position parentale cesse d'être accessible à la fin du trajet selon la politique. | À rapprocher d'une preuve ciblée |
| C47-29 | 2880 | Les montées et descentes sont horodatées et rattachées au trajet. | À rapprocher d'une preuve ciblée |
| C47-30 | 2881 | Les alertes de zone et retards sont testées avec perte de réseau et GPS. | À rapprocher d'une preuve ciblée |
| C47-31 | 2882 | L'absence de réseau affiche clairement l'état dégradé. | À rapprocher d'une preuve ciblée |
| C47-32 | 2885 | Le menu du lendemain est publié la veille sur le fil officiel COMMUNITY. | P04 menu : règle candidate, publication/outbox à qualifier |
| C47-33 | 2886 | Les parents concernés reçoivent la notification. | À rapprocher d'une preuve ciblée |
| C47-34 | 2887 | Une modification du menu crée une nouvelle version et une alerte. | P04 menu : règle candidate, publication/outbox à qualifier |
| C47-35 | 2888 | Les données médicales individuelles ne sont jamais publiées dans le forum. | P04 menu : règle candidate, publication/outbox à qualifier |
| C47-36 | 2891 | Learning Recovery propose une remédiation sans diagnostic ni décision automatique. | À rapprocher d'une preuve ciblée |
| C47-37 | 2892 | Skill Passport conserve la provenance et le statut de chaque compétence. | À rapprocher d'une preuve ciblée |
| C47-38 | 2893 | School Transparency n'expose que les indicateurs et pièces autorisés. | À rapprocher d'une preuve ciblée |
| C47-39 | 2894 | School Intelligence cite le périmètre, les filtres, les sources et l'heure de calcul. | À rapprocher d'une preuve ciblée |
| C47-40 | 2895 | Les réponses de l'assistant ne dépassent jamais les droits de l'utilisateur. | À rapprocher d'une preuve ciblée |

## C48 — 0 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|

## C49 — 20 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|
| C49-01 | 3090 | Un prestataire tiers vérifié peut obtenir un accès sandbox et intégrer l'API selon la documentation. | À rapprocher d'une preuve ciblée |
| C49-02 | 3091 | Une connexion de production exige un contrat valide et l'autorisation de l'établissement concerné. | À rapprocher d'une preuve ciblée |
| C49-03 | 3092 | Le même compte parent CAMPUS237 FAMILY peut regrouper un enfant provenant de CAMPUS237 SCHOOL et un autre enfant provenant d'un logiciel tiers connecté. | À rapprocher d'une preuve ciblée |
| C49-04 | 3093 | Un parent ne voit jamais les données d'un enfant simplement parce qu'il connaît son nom, son matricule ou son numéro. | À rapprocher d'une preuve ciblée |
| C49-05 | 3094 | Le lien parent-enfant provenant d'un système tiers doit être vérifié avant l'ouverture des données. | À rapprocher d'une preuve ciblée |
| C49-06 | 3095 | Les restrictions de garde et les habilitations de chaque tuteur s'appliquent également aux données tierces. | À rapprocher d'une preuve ciblée |
| C49-07 | 3096 | Un établissement peut autoriser certaines catégories de données et en refuser d'autres. | À rapprocher d'une preuve ciblée |
| C49-08 | 3097 | Chaque donnée externe visible indique sa source, son établissement émetteur et sa dernière date de synchronisation. | À rapprocher d'une preuve ciblée |
| C49-09 | 3098 | Une absence, une note ou un bulletin non publié à la source ne devient pas visible comme donnée publiée. | À rapprocher d'une preuve ciblée |
| C49-10 | 3099 | Un webhook non authentifié, expiré, rejoué ou mal formé est rejeté ou mis en quarantaine. | À rapprocher d'une preuve ciblée |
| C49-11 | 3100 | La répétition d'un même événement n'entraîne aucun doublon. | À rapprocher d'une preuve ciblée |
| C49-12 | 3101 | Un retard de synchronisation est signalé au parent et dans l'espace d'administration. | À rapprocher d'une preuve ciblée |
| C49-13 | 3102 | Un conflit d'identité ne fusionne pas automatiquement deux dossiers d'élèves. | À rapprocher d'une preuve ciblée |
| C49-14 | 3103 | Un parent ou un établissement ne peut pas accéder aux données d'un autre tenant en modifiant une référence d'API. | À rapprocher d'une preuve ciblée |
| C49-15 | 3104 | La révocation d'un connecteur stoppe les nouveaux flux et invalide ses credentials. | À rapprocher d'une preuve ciblée |
| C49-16 | 3105 | Les accès, exportations, erreurs et révocations sont enregistrés dans le journal d'audit. | À rapprocher d'une preuve ciblée |
| C49-17 | 3106 | Aucune donnée médicale détaillée, discipline confidentielle, message privé ou image de surveillance n'est partagée par défaut. | À rapprocher d'une preuve ciblée |
| C49-18 | 3107 | Le système fonctionne avec une synchronisation incrémentale et reprend après interruption sans perte ni doublon. | À rapprocher d'une preuve ciblée |
| C49-19 | 3108 | La donnée source et la donnée affichée peuvent être rapprochées à partir de leurs identifiants et de leur historique. | À rapprocher d'une preuve ciblée |
| C49-20 | 3109 | Les fonctions parentales essentielles restent accessibles selon la grille ACCESS/PREMIUM ; l'arrivée d'un connecteur externe ne modifie pas les droits légaux du parent ni les tarifs décidés en V3.0.3. | À rapprocher d'une preuve ciblée |

## C50 — 10 critères

| ID | Source ligne | Exigence | État |
|---|---:|---|---|
| C50-01 | 3293 | un parent peut suivre plusieurs enfants issus de plusieurs logiciels scolaires dans une seule application ; | À rapprocher d'une preuve ciblée |
| C50-02 | 3294 | le prestataire n'a pas à céder son logiciel ni à fusionner sa base dans CAMPUS237 ; | À rapprocher d'une preuve ciblée |
| C50-03 | 3295 | l'école garde le contrôle des catégories de données qu'elle autorise à partager ; | À rapprocher d'une preuve ciblée |
| C50-04 | 3296 | chaque donnée conserve sa provenance, son état de publication et sa fraîcheur ; | À rapprocher d'une preuve ciblée |
| C50-05 | 3297 | les parents ne reçoivent pas d'informations d'enfants auxquels ils ne sont pas rattachés ; | À rapprocher d'une preuve ciblée |
| C50-06 | 3298 | un incident chez un fournisseur n'expose pas les données d'autres fournisseurs ; | À rapprocher d'une preuve ciblée |
| C50-07 | 3299 | un connecteur peut être suspendu ou remplacé sans casser le compte familial ni effacer les historiques qui doivent légalement être conservés ; | À rapprocher d'une preuve ciblée |
| C50-08 | 3300 | les coûts, responsabilités et règles de facturation sont définis avant contrat ; | À rapprocher d'une preuve ciblée |
| C50-09 | 3301 | l'expérience parentale demeure simple malgré l'hétérogénéité des sources ; | À rapprocher d'une preuve ciblée |
| C50-10 | 3302 | les fonctions essentielles restent conformes au principe ACCESS et aucune évolution tarifaire n'est appliquée sans validation. | À rapprocher d'une preuve ciblée |

## Limites
Les statuts historiques par domaine et preuves P01/P02/P03 sont conservés dans la matrice de couverture ; ce registre ne remplace pas ces preuves. Une puce composite nécessite toutes ses assertions ; les traces de production, fournisseurs réels, identité et légal ne sont pas simulés comme réussis.


### P02/P04 — preuves finales du lot (09/12/2026)
[48333651283](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48333651283) SUCCESS 2/2 jobs (Hôtel 148408630218, Campus 148408630480). Journaux lus : chaque émulateur API 35 a réellement démarré, compilation et connectedDebugAndroidTest SUCCESS, contrôle XML 9/9 tests instrumentés sans échec ni skip par application, soit 18/18 (ScopedOutbox, CommandOutboxV2, NativeWorkspace). Le correctif de dépendances natives 4bb4bb23 est qualifié. P02 VERT sur périmètre laboratoire testé, opérationnel reste non qualifié : sessions et transport réels, hébergeur et références autoritaires absents. [48334428666](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/48334428666), job 148411399786, commit 0fba36a4 : 10/10 tests P04, zéro échec, journaux lus ; les huit tests du lot initial sont requalifiés, pas 18 tests distincts. Deux nouveaux tests SQLite : persistance/réouverture des propositions/acceptations de visite, rejeu et version refusés, isolation ; menu/outbox versionnés atomiquement, réouverture et rejeu sans doublon. P04 vert uniquement pour les dix recettes ciblées, PARTIEL pour le CDC et les 258 critères recensés. Les candidats de devis, QR, visite et menu n'impliquent pas une disponibilité/contractualisation hébergée, émission réelle de notification ou admission. Aucun déploiement/migration/APK publié. Les tests historiques restent acquis et les autres projets intacts.
