# LOYABLE — Continuité design UI/UX
Date : 02/12/2026 — base ad27de6f8cc6b1dd44c453b7b498df2cd1203993.
## Décisions approuvées
- Exclusivement LOYABLE ; marketplace, client/locataire et parcours bailleur Web/Android. Aucun changement métier, backend ou contrat.
- Logo architectural bleu/orange fourni par le porteur, blob 45aefbbdf8816f635f9138c0955ef61a737ec0bc. Logo graphique en header/footer, pas de signature by NAXA. Copyright exact : Copyright © 2026 NAXA, All rights reserved.
- Manrope embarquée pour latin et Fulfulde, Noto Sans Arabic pour arabe ; titres 800 Web, gras natif personnalisé. OFL conservées. Couleurs bleu profond, jaune canari #FFD400. CTA Web jaune et texte blanc avec contour bleu foncé ; mode contraste renforcé bleu/blanc bord jaune. Les liens de navigation et actions textuelles explicites utilisent le même traitement jaune et blanc ; les listes de biens et liens de marque restent éditoriaux. Le contraste du blanc sur jaune seul est insuffisant : ne pas le considérer conforme sans mesure.
- Hero marketplace pleine largeur, image éditoriale existante en arrière-plan avec voile uniforme et texte lisible. Section Trouver plus facilement avant footer ; bouton relié à l'assistant existant. Widget flottant messagerie sans modification des API/consentements.
- Motion adaptée du système NAXA portal V4 (work/naxa-portal-motion-20261129, motion.mjs et motion.css) : IntersectionObserver .08, marge -5%, 180/440/760 ms, courbe .18,.72,.24,1, réduction mouvement. Pas de preuve de correspondance exacte au déploiement public. Contenu jamais masqué en attente JS.
## État de livraison
Code Web transversal et marketplace, polices et logo Web/Android et thème natif intégrés dans cette révision. Android conserve les couleurs d'action Material à contraste élevé bleu/blanc et accent canari, pas de remplacement global par blanc sur jaune. Pas de nouvelle fonctionnalité ni de recette. La qualification doit utiliser les workflows existants : build Web/Android, captures mobile/desktop, client/bailleur, FR/EN/FF/AR, RTL, clair/sombre, clavier et reduced motion, contraste CTA, navigation et assistant réel. Aucun résultat de CI ni déploiement certifié à la rédaction. Ne pas convertir en vert sans preuves.

### Correctif de cohérence visuelle
Uniformisation des liens de navigation, états actifs, actions secondaires et ordre du footer mobile ; correction de la spécificité du bouton de messagerie. Vérification de contraste et rendu sur appareils toujours à faire.
