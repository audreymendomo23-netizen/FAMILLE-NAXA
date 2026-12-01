# ZIPPLE — Requalification B1 (01/12/2026)

Base restaurée : 86bfeca3b92a047b10f95dbebd20c0cf5942d06b. B1 historique vert isolé le 26/11 ; qualification du nouveau SHA à constater.

- Contrôle préalable : 186 actions exposées, 186 enregistrées sans doublon, vagues 50/50/50/36. Le contrôle CI compare aussi les ensembles exacts.
- Rejouer le socle, l'intégration SQL, l'adaptateur, l'administration, la pile locale réelle, la recette métier et le build Android hébergé. Les corrections restaurées API et navigateur restent à prouver ; le retry Gradle est borné à deux relances sur HTTP 429 et ne valide aucun échec.
- Aucune extension métier, aucun accès de production, aucune publication APK ou migration distante. Les preuves doivent concerner le même SHA ; les dépendances externes et la qualification physique restent distinctes. B1 en requalification, pas déclaré vert par cette modification.
