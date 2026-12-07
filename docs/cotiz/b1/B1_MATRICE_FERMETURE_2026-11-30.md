# B1 — matrice différentielle de fermeture, reprise 30 novembre 2026

Périmètre exclusif B1, 14 lots du registre §3–4.1, sans B2/B3 ni autorisation de déploiement. Vert = P1–P6 prouvées sur le périmètre autorisé ; un verrou juridique requis n'est pas un défaut d'implémentation, mais sa levée n'est pas prétendue. Les résultats historiques ne prouvent pas les nouveaux commits. Aucun dénominateur arbitraire ajouté.

## Références terminales
- Q1 : [B1 46415258080](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46415258080), 9c00753, contrats/Web/Android SUCCESS. E01–E20.
- N1 : [Android connecté 46284006556](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46284006556), ec65ee4, Auth/profil/brouillon/reconnexion et Room réel.
- R1 : [restauration B1 46283966708](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46283966708), 21 tables.
- R2 : [restauration SQL 46420649578](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46420649578), 50 tables B1+B2.
- R3 : [Auth/Storage 46419580290](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46419580290), données synthétiques.
- Q2 : [B1 46422747399](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46422747399), 38d410c, en cours au contrôle ; N2 [46422747429](https://github.com/audreymendomo23-netizen/FAMILLE-NAXA/actions/runs/46422747429), en cours.

## Fermeture par lot (preuves historiques vs reste précis)

| Lot | État strict | Preuves acquises | Reste à fermer / preuve discriminante |
|---|---|---|---|
| 01 Auth | J | Q1 E01,E03,E08,E09 ; N1 | Récupération complète avec revue NAXA et réinitialisation, CGU/PC réelles et distinction des surfaces publiques B4 ; rejet session révoquée. |
| 02 Sécurité locale | J | Q1 E04,E12 ; N1 | PIN/biométrie et politique appareil sur Android réel, persistance/choix, révocations et cas limites ; signature/version officielle condition livraison, non autorisée ici. |
| 03 Profil | J | Q1 E02 ; N1 | Avatar privé facultatif réellement déposé/lu et isolé, préférences et parité. |
| 04 KYC | J | Q1 E03/E10 verrou, MFA E04 ; construction 951aa1d et E21 6e5ee53 | E21 terminal, consultation UI des 4 pièces sur Web/Android, PDF Android actuellement première page, correction/remplacement sous conservation, GPS alternatif et décision/notification/recours/expiration ; conditions juridiques de collecte réelle maintenues. |
| 05 QR ID | J | Q1 E07/E11 | QR natif effectivement généré/décodé, expiration et partage sélectif vérifié sur Android, refus après révocation. |
| 06 Multi-tontines | J | Q1 E05/E06/E08/E15/E18–20 | Deux groupes simultanés, contexte et rôles indépendants, changement de groupe dans les deux UI, aucun accès financier hérité. |
| 07 Invitations et mandats | J | Q1 E06/E15/E18–20 | Parcours Android invitation/acceptation/révocation et variantes d'admission, refus/doublons/échéance, audit des mandats. |
| 08 Approbation NAXA | J | Q1 E04/E05 | Cycle complément/refus/reprise et partenaire : création agent, mandat représentant, suspension/résiliation avec historique ; distinguer fédération B4. |
| 09 RBAC | J | Q1 E04/E09/E15/E16/E20 | Catalogue personnalisé, incompatibilités, délégations, séparation des fonctions et audit des droits sensibles, tests négatifs réels. |
| 42 Langue/UI | J | Q1 navigation FR, builds | FR/EN complet, thème, réduction animations, accessibilité Web/Android ; voix Fulfulde B5 explicitement hors fermeture de B1. |
| 45 Support | J | Q1 E16 | FAQ et conversation agent affecté depuis les deux UI, transfert/révocation, administration NAXA ; intégrations futures séparées. |
| 46 Sécurité/restore | J | Q1 E09/E10, R1/R2/R3 | Rejouer RLS/restore après métadonnées KYC, consultation auditable E21, restauration du contenu et empreinte, politique accès/rectification ; aucun secret client. |
| 47 Offline | J | Q1 E13/E14/E17, N1 Room | 38d410c ajoute accusé perdu après vrai commit, rejeu unique et isolation Android ; résultat Q2/N2, interactions UI et droits réévalués à clôture. |
| 48 Socle | J | Q1 3/3, N1 | Parité active/candidat, navigation/installation et responsive, accessibilité et CI du SHA exact, gates de livraison séparés. |

## Règle de clôture
Ne pas figer le statut jaune par script : la décision est individuelle, avec références et limites résiduelles. Ne pas promouvoir un lot si une preuve exigée manque, même avec Q1 vert. Chaque prochaine passe doit partir des écarts ci-dessus, les réduire, puis modifier ce registre à preuve terminale. Les conditions d'activation réelles ne doivent pas être confondues avec la qualification laboratoire : les inventorier séparément et ne pas inventer une autorisation.

État strict initial et à ce contrôle : 0/14 V, 14 J, 0 R métier au niveau lot (des fonctions résiduelles restent non construites). Le passage B2 du 29 novembre était une dérogation et non une clôture. B2 mis en pause pendant la régularisation B1.


## Passe §64 — résultats par exigence et écarts restant (30 novembre)
| Lot | Nouvelle preuve terminale depuis §63 | Correction actuelle | Reste avant fermeture |
|---|---|---|---|
| 04 | E21 21/21 sur 38d410c : scanner réel, quatre fichiers privés, accès MFA/audit, recours et décision | 08bb2a9 remplacement versionné et PDF multipage ; e128db0 correctif de compilation | E21 enrichie/Android multipage terminales ; parcours UI KYC positif, GPS ponctuel sous verrou et alternative, notifications, expiration/suspension/réexamen, politique de conservation et autorisation réelle |
| 46 | E21 ACL/audit, SQL 46424116281 SUCCESS avec historique de versions | 98bacc8 qualification dédiée B1 Auth/Storage | 46424116367 terminal, droit d'accès/rectification et conservation, cible autorisée |
| 47 | E13 Web vrai commit/accusé perdu, Room connecté 46422747429 SUCCESS | 535a1b4 garde session, 0d7c083 formulaire local E22 et Compose | 46424511044/46424511049 terminaux, droits/revocation, cache autorisé et journal ; séparation offline des autres bulks |
Matrice stricte 0/14 V, 14 J : aucune promotion non prouvée. Priorités et réserves précédentes des 11 autres lots maintenues. Les workflows B2 automatiquement déclenchés ne constituent pas une reprise du développement B2. Voir continuité §64.

## Reprise intégrale B1 — branche dédiée (30 novembre 2026)
Périmètre 14 lots, sans modification métier B2–B6, sans publication ni migration hébergée. Contrôle terminal : 46424271319 SUCCESS (KYC/PDF), 46424116367 SUCCESS (Auth/Storage), 46424116281 SUCCESS (SQL historique). 46424511044 FAILURE : E22 Web timeout libellé exact du brouillon (article contenant aussi le bouton Abandonner) ; correction candidat/actif, libellé rendu séparément dans un span, assertion E22 non supprimée. 46424511049 FAILURE : classe B1NativeDraftUiTest absente du laboratoire ; correction de copie dans workflow natif, aucun test retiré. Correction Auth 8906057598d29284fcd2e5175d02eed9f02c2905 intégrée à cette branche, campagne dédiée 46426907982 non terminale au contrôle. Une campagne consolidée exécute contrats, Web, Android standard, Android connecté, SQL, Auth/Storage et deux jobs Auth ciblés, tous B1 et locaux. Preuves non anticipées.
Les 14 lots restent à statuer individuellement, 0/14 verts stricts au dernier registre : récupération complète, biométrie matérielle, avatar, cycle KYC résiduel, QR natif, multi-tontines, mandats, approbation, RBAC, langue/UI, support, sécurité/restauration, hors ligne et socle. Les résultats de la campagne ne suffiront pas seuls à clore les exigences non couvertes ; aucune dérogation aux critères. Branche cotiz-b1-closure-20261130, non fusionnée à main.

### Reconnexion locale et isolation de comptes — reprise B1
Campagne Auth ciblée 46426907982 : deux jobs SUCCESS sur 8906057 (Web et Android, inscription/connexion/révocation, refus et rotation). Le contrôle global 46427584901 présente contrats et restauration SQL SUCCESS, six jobs non terminaux au contrôle. Défaut identifié : connexion par mot de passe ne supprimait pas le coffre mémorisé du compte précédent ; correction Web/Android, suppression après identification réussie, boutons d'oubli désactivés durant la reprise. Nouvelles preuves Web AUTH06/07 : stockage chiffré sans secret en clair, mauvais secret, rechargement Chromium, rotation et effacement explicite ; Android : enrôlement PIN, recréation Activity, refus mauvais PIN, reconnexion réelle et disparition du verrou après logout. Paramètres PIN 4/5/60s exclusivement dans le laboratoire, aucune politique de production changée. Biométrie matérielle positive et récupération complète restent ouvertes. Aucun lot strict promu sur une recette non terminale, aucun autre bulk ni migration hébergée.

### Correction AUTH06 — retour d’erreur de déverrouillage Web
Campagne 46427584901 : 8/8 SUCCESS. Campagne 46428051560 : contrats, SQL, Web global, Android standard, Android connecté, Auth/Storage SUCCESS ; AUTH06 Web FAILURE (timeout sur role alert), Auth Android renforcé non terminal au contrôle. Cause probable identifiée dans le code : WebCrypto peut rejeter avec DOMException OperationError dont message est vide ; le gestionnaire affichait cette chaîne vide et omettait donc l’alerte. Correction active/candidat : normalisation de tout refus de déchiffrement en message explicite FR/EN, filet de sécurité pour messages vides, test E2E exige le message, maintien sur l’écran de connexion, zéro requête refresh avec mauvaise phrase et coffre inchangé. Aucun affaiblissement cryptographique ni suppression d’assertion. Rejeu B1 sur nouveau SHA requis. Aucun autre bulk modifié.

### Qualification générale verte et poursuite de fermeture stricte — 30 novembre
Campagne 46429253936 sur 153bfad : 8/8 jobs SUCCESS (contrats, SQL, Web global, Android standard et connecté, Auth Web et Android renforcé, Auth/Storage). AUTH06 corrigée et vérifiée. Lot 05 : le QR Android affichait le code brut dans un résultat générique et pouvait le conserver après révocation. Séparation du code, masquage après confirmation de révocation de ce partage ou expiration locale, tag de rendu et test natif réel : création Compose, décodage du bitmap rendu, consultation par un compte indépendant limitée à verified, révocation UI, disparition du code et refus serveur, assertion SQL. Identités synthétiques, sans preuve de KYC réel. Rejeu nécessaire ; partage avec nom, expiration serveur et autres réserves du registre restent à couvrir avant promotion stricte. 14 lots non déclarés clos par extrapolation. Aucun B2–B6, aucune fusion ou publication.

### Lot 05 — champs consentis et expiration serveur — 1er décembre

Le banc PostgreSQL 17.12 confirme sur `dfa6404faf1b732b1a8567c7ccd5e1b5aa5301d3` les réponses exactes `verified` et `verified` avec `name` lorsque le propriétaire l’autorise. Un lecteur COTIZ distinct obtient ces réponses avec sa session de test. Le SQL refuse la résolution d’un partage non révoqué dès son échéance, et le second partage reste consultable. Marqueur `COTIZ_B1_QR_SELECTIVE_FIELDS_AND_EXPIRY_PASS`. Les fixtures temporaires sont annulées avant la sauvegarde. [Recette SQL](qualification-restore/qr-contract.sql)

La preuve technique locale renforce P4 du lot 05. Le statut strict reste jaune sur les 14 lots B1. Le rendu et le parcours Android du QR au SHA courant, la sélection du nom depuis les deux interfaces et la chaîne Auth/Edge réelle de la nouvelle recette restent à qualifier. La fermeture intégrale de COTIZ requiert toujours le déblocage officiel et la qualification de bout en bout de DRAW (B2-16.01/02). Le registre B2 conserve ses 61 critères et Firebase reste réservé à B6.


### 3 décembre — preuve de déploiement du schéma B1
Les campagnes B1 47104386221 et 47105712353 sont terminales 8/8 SUCCESS, avec restauration du delta réel depuis l'ancien DDL et parité ACL/colonnes/index/contraintes. Migration hébergée 20261203130911 cotiz_b1_guarded_delta_invitation_mandate SUCCESS, précontrôle 20 relations vides/aucun objet, postcontrôle 21/21 RLS, zéro droit direct client, nouveau RPC documentaire, lien invitation et garde mandat actifs, deux buckets privés. Gateway cotiz-gateway v1 ACTIVE mais garde de lancement non levée ; pas de recette réseau hébergée ni collecte autorisée. P2 et sécurité du schéma renforcées. Les portes individuelles résiduelles ne sont pas automatiquement fermées ; registre 0/14 strict conservé. Voir continuité §70.


### 7 décembre — lot 05, fermeture des critères QR locaux existants
Sur 2309b7d (47773405427, 8/8 SUCCESS), rapport XML Android 16039402512 : disparition image/code après échéance au retour de veille et non-affichage d'une réponse tardive, 2/2. Sur 4b42be9 (47777883699), job android-live 146489423267 SUCCESS, quatre tests terminés et COTIZ_B1_NATIVE_QR_REAL_DECODE_REVOKE_PASS. La méthode qualifiée couvre deux QR simultanés, décodage de chacun, consentement nominatif explicite, révocation ciblée de l'ancien sans perte du courant ni de sa résolution, puis révocation du courant et refus serveur. E11 Web 22/22 historique et contrat SQL d'expiration dfa6404 conservés. **Critères locaux UI/consentement/révocation du lot 05 fermés dans ces périmètres.** Lot 05 reste J : cible hébergée et postflight complémentaire distincts, pas de promotion P1–P6. Les 14 lots et les portes B1/B2 restent inchangés ; aucun transfert, activation ou nouvelle exigence.

### 7 décembre — lot 42 langue/UI : correction de restauration de la préférence
1687aae2 corrige la reprise de la langue FR/EN enregistrée lors de login, déverrouillage local et rafraîchissement du profil Web sur les deux sources. AUTH03/AUTH06 enrichis (connexion et reprise après rechargement). Nouvelle qualification en cours sur beb5d4c : 47785536186. Le lot 42 reste J : résultat de la nouvelle CI, parité native et accessibilité exhaustive non prouvés. B1 précédent 47777883699 terminal 8/8 ; aucune clôture globale.
