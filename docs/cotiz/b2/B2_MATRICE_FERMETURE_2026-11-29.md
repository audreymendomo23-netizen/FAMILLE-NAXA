# B2 — registre différentiel de fermeture et preuves (29 novembre 2026)
Référence normative CDC V2.1 §§6,7,9,10,11,12,24,33.4,33.5 et 33.9. Ce registre est un audit de critères regroupés, pas une couverture atomique exhaustive de tous les écrans/rôles/transitions. VERT = assertion prouvée dans le périmètre indiqué et SHA associé, pas équivalence à un lot complet ; JAUNE = candidat/partiel/preuve à compléter ; ROUGE = manque ou échec réel. Le statut de lot applique la conjonction des six portes du prompt maître. Aucun lot entier n'est VERT. Aucun déploiement ou migration hébergée autorisé. B3 fermé.
## Preuves de référence
- W30 : [46286939921](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46286939921), SHA 8f6ae2c, 3/3 jobs, 30/30 Web (20 B1 et 10 B2).
- W32 : [46288037549](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288037549), SHA 723a9a1, 3/3 jobs, [Web](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288037549/job/141425052673) 32/32 (20 B1 et 12 B2), aucune erreur. Le test de lecture étrangère de B2_11 a ensuite été rendu plus strict sur 05b5ec2 ; son nouveau résultat doit être suivi séparément.
- R37 : [46288135958](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288135958), SHA 05b5ec2, [job 141425349011](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288135958/job/141425349011), SUCCESS ; COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS et COTIZ_B1_B2_SQL_RESTORE_PASS_37_TABLES, 21 B1 + 16 B2. Pas d'objets binaires ni d'identités Auth réelles.
- A6 : Android build et six tests instrumentés dans campagnes générales terminées, dont PDF local, pas preuve de parcours financier natif complet.
- N0 : [46287321608](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46287321608) FAILURE, compilation du test Compose (pas de scénario métier exécuté). [46288135854](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288135854) correction relancée, non terminal au contrôle.
- W32b : [46288135967](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288135967), SHA 05b5ec2, 3/3 SUCCESS, Web 32/32, contrôle négatif explicite B2_11 acquis. W33 : [46288323913](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288323913), SHA 1a27318, 3/3 SUCCESS, Web 33/33, E13 acquis dans son périmètre. Les preuves précédentes ne sont pas reportées comme résultats du dernier SHA.
## Critères et écarts
| ID | Lot / référence | État | Preuve ou reste exact |
|---|---|---|---|
| B2-10.01 | Obligation indépendante de déclaration, FIN-01 | VERT | W32 B2_01/02 |
| B2-10.02 | Montants partiels, reste | VERT | W32 B2_02/06 |
| B2-10.03 | Montant/échéance variable par part gelée | VERT | W32 B2_12 |
| B2-10.04 | Arriérés et affichage retard | JAUNE | calcul/affichage, variantes de calendrier et parcours UI à qualifier |
| B2-10.05 | Cotisations anticipées, spéciales, exceptionnelles, solidarité, régularisation/restitution | JAUNE | W38 E17 : spéciale/exceptionnelle/solidarité avant gel, obligations distinctes sans nouveau tour ; anticipée/régularisation/restitution et comptes dédiés incomplets |
| B2-10.06 | Relances échéances | JAUNE | W38 E18 : relances internes calculées, lecture privée et dédupliquée, retrait après confirmation ; scheduler autonome/push et livraison hors app absents ; UI E21 en cours |
| B2-10.07 | Paiement groupé : total/allocation atomique, reste et rejeu | VERT | W32 B2_11 |
| B2-10.08 | Saisie groupée ergonomique Web/Android et offline FIN-05 | JAUNE | 0d08ca0 : allocation ergonomique Web/Android ; W41c E21 Chromium UI SUCCESS sur fc3711a ; Android et offline restent à qualifier |
| B2-11.01 | Déclaration cash/MM/banque sans transfert | VERT | W32 B2_02/10/11, méthode déclarée |
| B2-11.02 | Note de preuve distincte, confirmation humaine et refus auto-confirmation | VERT | W32 B2_02 |
| B2-11.03 | Contestation/rejet, expiration et résolution complète | JAUNE | W45 E24 et N 46292562868 verts : réouverture indépendante, preuve fraîche, rejet et refus de confirmer une contestation ; expiration non définie/construite. |
| B2-11.04 | ACL bucket privé et verrou scanner | VERT | W32 B2_09, verrou seul |
| B2-11.05 | Dépôt/lecture de pièces, analyse privée, intégrité, nettoyage et UI native | JAUNE | gateway candidate ; scanner approuvé non installé, pas d'activation |
| B2-12.01 | Référence unique, masquage et idempotence | VERT | W32 B2_02/11 |
| B2-12.02 | Rapprochement indépendant et écart conservé | VERT | W32 B2_03/06 |
| B2-12.03 | Plan de correction et résolution concordante | VERT | W32 B2_06 |
| B2-12.04 | Relevés, gravité, affectation, preuve de résolution, rapprochement global du lot | JAUNE | candidat 0accc4b + 4d916a3 : gravité, affectation habilitée, plan le plus récent et validation distincte ; E27 lancé. Relevés complets et rapprochement global du lot ouverts. |
| B2-12.05 | Confirmation API partenaire et règlements/remboursements documentaires | ROUGE / BLOQUÉ | intégration et autorisation fournisseur/juridique |
| B2-13.01 | Reçu privé et états réels, corrections | VERT | W32 B2_02/03 |
| B2-13.02 | Génération PDF native locale | VERT | A6 |
| B2-13.03 | Export depuis UI Web/Android et toutes dates/permissions | JAUNE | code candidat, recette complète FIN-12 absente |
| B2-14.01 | Création, parts multiples, gel et approbation indépendante | VERT | W32 B2_01/08/12 |
| B2-14.02 | Version de règlement, contrôle de l'approbateur | JAUNE | garde serveur, révocations et édition de plan à éprouver |
| B2-14.03 | Calendrier récurrent et variantes de cycles | ROUGE | non complet |
| B2-15.01 | Ordre fixe intégral avant ouverture | VERT | W32 B2_01 |
| B2-15.02 | Ordre négocié, permutation bilatérale et contrôle distinct | VERT | W32 B2_08 |
| B2-15.03 | Remise distincte de désignation | VERT | W32 B2_04/10, preuve textuelle synthétique |
| B2-15.04 | Preuve privée, accusé du bénéficiaire, report/remplacement/indisponibilité | JAUNE | W36 E10/E16 : accusé du bénéficiaire prouvé, idempotence et refus clôture avant accusé ; W45 E25 et N 46292562868 verts : report et validation indépendante, blocage de remise ; preuve privée/remplacement/indisponibilité complète ouverts |
| B2-15.05 | Vote collectif et conditionnel, critères publiés, quorum | ROUGE | non construits, gouvernance à intégrer |
| B2-16.01 | Figer liste/paramètres Draw et engagement | ROUGE / BLOQUÉ | revue spécialisée préalable §7.3 |
| B2-16.02 | Générateur, reproduction, PV/certificat, contestation et anti-relance | ROUGE / BLOQUÉ | revue préalable non fournie, moteur interdit avant revue |
| B2-16.03 | Refus d'ouverture mode non autorisé | VERT | W32 B2_04 (verrou, pas Draw) |
| B2-20.01 | Ledger source unique et écritures confirmation/contrepassation | VERT | W32 B2_03/11 |
| B2-20.02 | ACL append-only et restauration | VERT | R37 |
| B2-20.03 | Plan de comptes, écritures dépenses/pénalités/avances/restitutions | JAUNE | W36 E14/E15 : caisse et contrepassation ciblées prouvées ; plan de comptes complet et variantes non exhaustifs |
| B2-20.04 | États déclaré/confirmé distincts, pas custody | VERT | W32 B2_02/10 |
| B2-21.01 | Clôture cycle complète positive, gel et double validation | VERT | W32 B2_10 |
| B2-21.02 | Rapport immuable, archive et accès restreint | VERT | W32 B2_10 et R37 |
| B2-21.03 | Agrégats attendu/déclaré/confirmé/rapproché | VERT | W32 B2_10 (rapport) |
| B2-21.04 | Caisse, responsable, inventaires, soldes par caisse, journal de périodes | JAUNE | W36 E14/E15 : caisse, inventaire, solde, résolution et journal jour prouvés ; W41c E19 responsable délégué SUCCESS ; inventaire et droits exhaustifs à qualifier |
| B2-21.05 | Clôtures jour/semaine/mois et clôture conditionnelle | JAUNE | W36 E14 clôture jour et gel prouvés ; W41c E20 semaine/mois SUCCESS sur fixtures historiques, clôture conditionnelle absente |
| B2-21.06 | PDF clôture UI, rapports Android et litiges/votes/solidarité exhaustifs | JAUNE | ce86f48 : rapports de clôture cycle/caisse Android et caisse Web raccordés, test PDF additionnel lancé ; export UI et litiges/votes/solidarité exhaustifs ouverts |
| B2-22.01 | Dossier objectif, échéancier, règlement vérifié | VERT | W32 B2_04/07 (mécanisme documentaire partagé) |
| B2-22.02 | Catégorie, progression calculée | VERT | W33 E13 : catégorie scolaire et progression 200/500 sur règlement confirmé ; variantes exhaustives restent B2-22.03 |
| B2-22.03 | Contributeurs/bénéficiaires, accès/retrait documentaire, bilan et pièces | ROUGE | incomplet |
| B2-23.01 | Dossier, échéancier, paiements partiels | VERT | W32 B2_07 |
| B2-23.02 | Consentement/refus garant et garde de décision | VERT | W32 B2_07 (consentement testé) |
| B2-23.03 | Durée/version contrat, libération garantie | VERT | W45 E07 : durée/version, refus de libération par propriétaire, libération par contrôleur et état released ; R42 métadonnées restaurées. Contrat complet et conditions restent B2-23.04. |
| B2-23.04 | Conditions/coûts/commission, contrat complet, comité/vote, recouvrement | ROUGE | candidat 0accc4b : conditions/coûts/commission et recouvrement documentaires, arriérés échéancier, E26 lancé. Contrat complet et comité/vote non construits ; activité financière verrouillée. Statut rouge conservé tant que sous-ensemble non qualifié. |
| B2-24.01 | Confidentialité du dossier et choix d'examinateurs | JAUNE | 1a27318 impose second examinateur, rejeu nécessaire |
| B2-24.02 | Double décision concordante, montant, remise et accusé | VERT | W33 E13 : deux décisions concordantes, montant, refus de clôture avant remise/accusé, clôture positive ; quorum complet B2-24.04 |
| B2-24.03 | Désaccord et demande de recours | JAUNE | code candidat, résolution et scénario à compléter |
| B2-24.04 | Catégories minimisées, quorum et décision collective du règlement, pièces | ROUGE | modèle collectif complet absent |
| B2-X.01 | Isolation groupe / RLS et ACL tables B2 | VERT | W32 B2_05/09, R37 ; couverture exhaustive des rôles encore JAUNE |
| B2-X.02 | Restauration SQL 21+16 tables | VERT | R42 SUCCESS SHA ce86f48 : 21+21 tables, empreintes identiques, obligation spéciale et lecture restaurées ; Auth/Storage non couverts |
| B2-X.03 | Restauration Auth et objets Storage | ROUGE | absente |
| B2-X.04 | Qualification Android finance native réelle | VERT | N1 : chaîne native ciblée cotisation + preuve texte UI, confirmation/rapprochement via CotizApi et assertions SQL. Parcours autres acteurs/UI non couverts B2-X.05 |
| B2-X.05 | Parité Web/Android, navigation exhaustive, accessibilité FR/EN, offline | JAUNE | builds, navigation et tests ciblés ; pas preuve exhaustive |
| B2-X.06 | Absence de transfert/custody/activation crédit | VERT | W32 B2_02/09/10, code candidat et refus ; aucune prétention réglementaire |
| B2-X.07 | Intégration aux chemins actifs et environnement cible | JAUNE | overlay isolé, pas promotion, pas déploiement |
| B2-X.08 | Séparation abonnement/cotisations FIN-10 | JAUNE | aucun flux abonnement B2, qualification croisée B6 non faite |
## Portes par lot
P1 construction, P2 migrations laboratoire, P3 applicatif, P4 technique, P5 métier, P6 CI/non-régression exhaustive. V = vert, J = jaune, R = rouge. P2 V historique sur 16 tables SHA 723a9a1/05b5ec2 ; 1a27318 exige nouveau rejeu. P6 J pour tout lot faute de couverture exhaustive, même quand jobs du périmètre ciblé réussissent.
| Lot | P1 | P2 | P3 | P4 | P5 | P6 | Global |
|---|---|---|---|---|---|---|---|
| 10 | J | J | J | J | J | J | J |
| 11 | J | J | J | J | J | J | J |
| 12 | J | J | J | J | J | J | J |
| 13 | J | J | J | J | J | J | J |
| 14 | J | J | J | J | J | J | J |
| 15 | J | J | J | J | J | J | J |
| 16 | R | R | R | R | R | R | R |
| 20 | J | J | J | J | J | J | J |
| 21 | J | J | J | J | J | J | J |
| 22 | J | J | J | J | J | J | J |
| 23 | J | J | J | J | J | J | J |
| 24 | J | J | J | J | J | J | J |
Conclusion : NO-GO B2 intégral ; 0/12 verts, 11/12 partiels, 1/12 moteur non construit/bloqué. Ne pas assimiler couverture des scénarios à complétude du CDC. Aucun B3.

Contrôle terminal complémentaire : [46288135967](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288135967) sur 05b5ec2, 3/3 SUCCESS, Web 32/32, zéro échec (job 141425349895). Le contrôle négatif explicite d'accès étranger de B2_11 est donc acquis. Le dernier SHA 1a27318 et la relance Android native restent en cours au contrôle.

## 19 — preuves terminales et nouveau candidat
- W33 : [46288323913](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288323913), SHA 1a27318, 3/3 SUCCESS ; [job Web 141425932774](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288323913/job/141425932774) total 33, passed 33, failed [].
- N1 : [46288135854](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288135854), SHA 05b5ec2, job 141425348939 SUCCESS, 1 test Android sur émulateur API 35 et postconditions SQL ; marqueur COTIZ_B2_NATIVE_REAL_UI_DECLARATION_AND_RECONCILIATION_PASS. Ancien N0 échec clôturé dans ce périmètre. Pas d'assertion de parité exhaustive.
- W34 [46288992425](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288992425) sur 7ef0f59, contrats SUCCESS, Web/Android en cours. W35 [46289115662](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46289115662) et R41 [46289115666](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46289115666) sur cf480f1 lancés. W36 [46289224940](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46289224940) sur 0d08ca0 lancé. Pas de vert anticipé sur ces SHA.

Contrôle terminal R41 : [46289115666](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46289115666), SHA cf480f1, job 141428414811 SUCCESS. Marqueurs COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS et COTIZ_B1_B2_SQL_RESTORE_PASS_41_TABLES : 21 B1 + 20 B2, quatre nouvelles relations peuplées, empreintes identiques, contrôle RLS et archive caisse. Restauration SQL seulement ; pas d'objets Storage/Auth réels. Le SHA suivant 0d08ca0 reste à rejouer.

Contrôle terminal W34 : [46288992425](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46288992425) sur 7ef0f59, 2/3 jobs SUCCESS (Android/contrats), Web FAILURE 33/34 ; B2_14 b2_cash_propose retourne HTTP 400 request_refused. Audit contradictoire : les migrations ont réussi, 33 scénarios antérieurs passent ; la proposition de contrepassation contient une référence SQL non qualifiée kind alors que la fonction déclare une variable kind. Cause probable identifiée dans le code, à confirmer par rejeu (journal client générique ne distingue pas la sous-étape). [8b46783](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/8b467834ac912ec8d463a67c2164b1afbb151b0e) qualifie explicitement m.kind et toutes les colonnes de la sélection source ; diagnostic du stade advance/expense/reversal ajouté à E14 sans retrait d'assertion. [46289447156](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46289447156) relance corrective 36 scénarios, non terminale. W35/W36 encore en cours/queue. La recette caisse reste rouge tant que le rejeu ne réussit pas, la construction des critères 20.03/21.04/21.05 demeure jaune. R41 SUCCESS indépendant conservé, pas de qualification du dernier SHA anticipée.

## 20 — preuves nouvelles
W36 [46289447156](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46289447156) 3/3, Web 36/36 sur 8b46783. W38 [46290633367](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46290633367) Web 38/38, contrats verts, Android compilation échouée ; correction fc3711a et [rejeu 46290887770](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46290887770) lancé. R42 [46290745132](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46290745132) SUCCESS sur ce86f48. W40 [46290745077](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46290745077) et W41 [46290841302](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46290841302) non terminés. Matrice : 32 V / 20 J / 9 R, 61 critères, 0/12 lots verts. Aucun vert anticipé.


## 21 — résultats et candidat suivant
W41c [46290887770](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46290887770) SHA fc3711a, 3/3 SUCCESS, Web 41/41, E19/E20/E21 positifs, Android SUCCESS. R42 historique confirmé. [5184409](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/518440957b4836797a63fe2bce6b8cf35f4eb294) étend B2-10.04 (date Douala + E22), B2-13.03/B2-21.06 (PDF/date/devise/état + E23), B2-21.03 (agrégat déclaré et E10), B2-23.03 (E07 durée/version/libération) et B2-X.04 (test PDF natif). [cd89a04](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/cd89a04befdc1b7b83062bba032fe964b186c053) étend le rejeu natif et restauration SQL des nouvelles données. Runs [W43 46291954703](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46291954703), [N 46292005829](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292005829), [R 46292005827](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292005827) non terminaux à la rédaction. Aucun nouveau vert strict anticipé : 32 V /20 J /9 R (dont 3 explicitement bloqués) sur 61 ; 0/12 lots verts. Ne pas fusionner la preuve du verrou Draw avec celle du moteur, ni SQL avec Auth/Storage. Aucun B3 ni production.

Contrôle terminal complémentaire : [R42 renforcé 46292005827](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292005827), SHA cd89a04, job 141437474080 SUCCESS, marqueurs COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS et COTIZ_B1_B2_SQL_RESTORE_PASS_42_TABLES ; nouveau contrôle de l'agrégat déclaré archivé et durée/version de prêt préservées. Restauration des relations seulement. [W43 46291954703](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46291954703) job contrats 141437317738 SUCCESS : 69 contrats et 23 invariants offline, failed [] ; Web et Android non terminaux à ce contrôle. N 46292005829 en cours. Aucun vert anticipé.


## 22 — W43 contradictoire et W45 candidat
W43 [46291954703](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46291954703) : 43/43 assertions positives (E22/E23 et E07/E10 renforcés), mais Web FAILURE par garde obsolète de cardinalité 41 ; Android et contrats SUCCESS. Ne pas déclarer campagne entièrement verte. [38d1919](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/38d19193e12d52a5fa213ce8c22bd645be2ad1e4) remplace garde par vérification de tous les IDs enregistrés (45 distincts), construit B2-11.03 réouverture contestation avec preuve fraîche et contrôle indépendant, B2-15.04 report avec décision distincte et verrou de remise, renforce B2-11.05 gel de pièces pendant clôture. E24/E25 en qualification ; [10afaae](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/10afaae46fd79c455a5ca6454b0974618b7f7652) étend Android natif et restauration. [W45](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292447486) contrats SUCCESS, autres jobs non terminaux ; [N](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292562868) et [R](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292562884) lancés. 32 V /20 J /9 R sur 61, 0/12 lots verts. Report n'est ni remplacement ni replanification collective ; expiration non construite. Aucun B3 ni production.

Contrôle terminal complémentaire : [N précédent 46292005829](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292005829), SHA cd89a04, job 141437474028 SUCCESS, marqueur COTIZ_B2_NATIVE_REAL_UI_DECLARATION_AND_RECONCILIATION_PASS (reçu enrichi devise/échéance, pas nouveau report/contestation). [R 46292562884](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292562884), SHA 10afaae, job 141439239647 SUCCESS, COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS et COTIZ_B1_B2_SQL_RESTORE_PASS_42_TABLES : métadonnées de contestation/résolution et report restaurées, empreintes identiques ; ni Auth ni objets Storage. [W45 46292447486](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292447486), contrats 141438865836 SUCCESS 69/69 + 23/23, failed []. Web/Android et nouveau N 46292562868 non terminaux au contrôle. Jauge stricte inchangée.

## 23. B2 — W45 vert, conditions documentaires de prêt et affectation des écarts (29 novembre 2026)
HEAD de départ 9645abf. Reprise différentielle du CDC V2.1 §§9,11,33, de la matrice et des preuves selon prompt maître ; COTIZ exclusivement, main, laboratoire, sans production.
### 23.1 Preuves terminales et fermeture ciblée
- [W45 46292447486](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292447486), SHA 38d1919 : 3/3 SUCCESS, Web job 141438866071 total 45, passed 45, failed [], 25 B2 ; correction du registre exact validée. E07 durée/version du contrat et libération de garantie documentaire par contrôleur, refus propriétaire ; E24 contestation et E25 report positifs/négatifs. E22/E23 et E01–E21 rejoués.
- [N 46292562868](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292562868), SHA 10afaae, job 141439239816 SUCCESS, COTIZ_B2_NATIVE_REAL_UI_DECLARATION_AND_RECONCILIATION_PASS et COTIZ_B2_NATIVE_DISPUTE_AND_DEFERRAL_UI_PASS. UI membre et API contrôleur avec postconditions SQL. [R42 46292562884](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46292562884) déjà vert. Critère regroupé B2-23.03 passe JAUNE→VERT pour durée/version/libération dans son périmètre ; le dossier de crédit complet B2-23.04 reste ouvert. B2-11.03/15.04 restent jaunes (expiration, remplacement, preuve privée). Aucun lot complet clos.
### 23.2 Construction et corrections contradictoires
- [0accc4b](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/0accc4b8c6f2abf0a277996bc7712064c899ce4c) : CDC §11, B2-23.04 : conditions proposées, coût et commission XAF facultatifs non négatifs, recouvrement documentaire, champs privés réservés au propriétaire/examinateur, refus sur dossier non prêt, état financial_activity_enabled=false ; aucun calcul d'intérêt contractuel, aucun octroi ni perception. Échéanciers : retard et reste dû calculés au serveur selon date Douala, disparition après règlement confirmé. CDC §9.3, B2-12.04 : gravité low/medium/high/critical, responsable, échéance, historique append-only des plans, validation par contrôleur distinct du dernier auteur et du responsable, montant concordant. Valeurs conservatrices : gravité medium et auteur responsable si omis ; pas de seuil financier imposé. Interfaces Web/Android et gateway raccordées ; E26 et E27 ajoutés. Réutilisation du registre des écarts et du modèle dossier déjà présents (capitalisation ZIPPLE/LOYABLE documentée lors des passes précédentes), aucun portage nouveau ni donneur modifié.
- [622e08b](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/622e08bffe1a47d80269c9224a89cb5892a9e56c) : R42 enrichi avec conditions/coûts/commission/recouvrement et gravité/affectation, conservation vérifiée par assertions attendues et empreintes.
- [4d916a3](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/commit/4d916a3a5e2ca1140f446b6b2c1f0ac1643c1230) : contradiction repérée avant clôture : un simple membre actif pouvait être affecté sans accès au registre des écarts. Limitation aux responsables effectivement habilités (organisateur créateur ou contrôleur mandat actif), refus membre ordinaire ajouté à E27. Relance W47b. Huit écritures de fichiers sur trois commits techniques, vérifiées à l'identique avant avance non forcée de main ; 6 fichiers techniques distincts.
### 23.3 Campagnes et jauge
[W47 46293205289](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46293205289) sur 0accc4b : contrats SUCCESS, Web/Android non terminaux au contrôle. [R42 46293262091](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46293262091) sur 622e08b : lancé. [W47b 46293312623](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46293312623) sur 4d916a3 : lancé, 47 scénarios attendus (20 B1 +27 B2). Anciennes preuves distinctes de la nouvelle qualification. Jauge regroupée 33 V /19 J /9 R sur 61 (54,10 % V, contre 52,46 %), 0/12 lots verts. P1/P3/P4/P5/P6 restent partiels, P2 laboratoire uniquement. Restent calendrier, remplacement, vote/conditionnel, Draw revue spécialisée préalable, prêt contrat/comité, solidarité/recours, objectifs collectifs, clôture conditionnelle, API fournisseur autorisé, scanner privé, restauration Auth/Storage, parité/offline et promotion active. Aucun B3, déploiement, frais, migration hébergée ou activation financière.

Contrôle terminal complémentaire : [R42 renforcé 46293262091](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46293262091), SHA 622e08b, job 141441408006 SUCCESS, marqueurs COTIZ_BACKUP_GCM_MANIFEST_TAMPER_PASS et COTIZ_B1_B2_SQL_RESTORE_PASS_42_TABLES : conditions, coûts, commission, recouvrement et gravité/affectation restaurés sur fixtures, empreintes identiques. [W47b 46293312623](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46293312623), SHA 4d916a3, job contrats 141441568988 SUCCESS, 69/69 contrats + 23/23 invariants, failed []. Jobs Web et Android W47/W47b non terminaux au dernier contrôle. Jauge 33 V /19 J /9 R inchangée depuis §23.1 ; aucun nouveau vert anticipé. Aucun B3 ni production.
