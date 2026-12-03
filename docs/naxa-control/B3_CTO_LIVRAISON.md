# B3 — Contrat de livraison CTO
Décision : les activités déclarées, KYC et paiements sont trois sources distinctes. Le CRM n'écrit ni compte client ni abonnement. Ne jamais compter une demande comme une activation payante. L'identité et l'origine sont serveur; un rapport par jour Afrique/Douala, actions multiples, transmission immuable, preuve terrain exigée. 
| Lot | Contrat | Sortie |
|---|---|---|
| B3-A | Rapport journalier et activités, idempotence, périmètre, liens lead/KYC | SQL + PWA + tests négatifs |
| B3-B | Preuve terrain distincte KYC, consentement, quota, reprise, correction/version, RM | preuve réelle et parcours navigateur |
| B3-C | Portefeuille canonique, attribution, échéance/72h, dormance 3/5 mois | adaptateurs produits, aucun faux statut |
| B3-D | Notifications CRM/Compliance, KPI cohorte, BI | outbox persistante, définitions, tests de doublon |
Invariants : ne pas utiliser téléphone/nom seul comme identité; lead candidat = activité de recrutement, pas un client; déduplication métier cross-canal et multi-solutions à construire; aucun KPI payant tiré du reporting. Les activités ne peuvent être soumises par l'admin à la place du CSO. Politique de correction managériale append-only et délégation à raccorder. Les champs source/catégorie/besoin détaillés et rendez-vous restent à enrichir selon Kobo v0.3. Les lots peuvent être développés sans modifier les autres produits, mais la clôture exige qualification sur SHA commun, preuve d'intégration de bout en bout et validation des règles. Aucune production dans ce lot.

Relevé ee2f1cc : 3/3 SUCCESS. B3-B preuve photo/GPS candidate et B3-C projection lecture construits dans l'incrément suivant ; stockage final, contrôle régional, adaptateurs de produit et tests REST/browser restent ouverts. Les seuils de fraîcheur 24 h et quota 30 photos sont des choix candidats à qualifier. Voir continuité §26.

Relevé ec4406e : 3/3 SUCCESS. Lot D : inbox persistante candidate, événements KYC et relances CRM, supervision déclarative par période ; paiement/activation, RM, objectifs et outbox externe restent ouverts. Voir §27.
