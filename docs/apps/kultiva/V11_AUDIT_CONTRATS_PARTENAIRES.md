# AGRICOLTE — V11 : audit des contrats donneurs (lecture seule)
Date : 11 décembre 2026. Périmètre : branche AGRICOLTE, instantané 338f3f57b50a4f536deb2085d9ece79c2b01d3a2, et inventaire de branches FAMILLE-NAXA. Pas d'appel API ni de modification des donneurs.

| Donneur | Élément effectivement examiné | Conclusion |
|---|---|---|
| My NAXA | Donneur local `apps/kultiva/backend-candidate/donor/subscription-reconciliation.mjs` réutilisé par `subscription-candidate.mjs` (passe précédente), branche `work/my-naxa-loyable-identity-v2-20261208` repérée | Candidat rapprochement, pas preuve endpoint AGRICOLTE, enregistrement produit, identité centrale ou paiement. |
| JOBLY | Contrat AGRICOLTE `employment_referral`; dépôt séparé non inspecté dans cette passe | Contrat partenaire, cible et droits non attestés. |
| CAMPUS237 | Contrat AGRICOLTE `training_referral`; inventaire des chemins API/contract/integration dans instantané et main sans résultat exploitable | Ne prouve pas absence d'API dans les autres branches/dépôts. |
| COTIZ | Contrat AGRICOLTE `cooperative_referral`; branches cotiz-auth-only et cotiz-b1-closure repérées | Aucun contrat de référence inter-app attesté. |
| WIDEMEET | `apps/web/widemeet/src/room-api.mjs` au SHA 338f3f57b50a4f536deb2085d9ece79c2b01d3a2, `scripts/widemeet/integration-registry.mjs` | API room POST HTTPS avec bearer hex 64 caractères et app_id WIDEMEET, actions dont create/external-invite, aucun meeting_request signé au format AGRICOLTE établi. Ne pas réutiliser de JWT fixture sur cette API. Registre 315 entrées non évaluées sur SHA intégré ne prouve aucune compatibilité V11. |

## Conditions de raccordement réel
Pour chaque partenaire : SHA donneur, version du contrat, endpoint isolé approuvé (pas production), identité/service audience et scopes, mapping acteur/organisation/site, consentement/révocation, réponse et signature ou mécanisme de preuve convenu, idempotence, contrôle de flux, tests négatifs croisés et preuve de réception réelle. Pour My NAXA : inscription produit, catalogue et compte receveur approuvés, aucune activation/paiement automatique. Pas de suppositions sur prix, tokens ou URL.
La base SQLite locale de laboratoire n'est pas une migration Supabase ni un service multi-tenant de production. Les cinq parcours synthétiques restent candidats ; aucun partenaire distant homologué.

### Complément JOBLY — 11/12/2026
Dépôt kenzimayaka-glitch/Jobly main SHA 7d6b0411c2dc814f1b3ec88db9e660d8a912dfc2 inspecté en lecture seule : app/api/jobs/route.ts (auth utilisateur, profils, feed), app/partner/referral/page.tsx (parrainage commercial avec compte Supabase et code partenaire). Ces chemins ne démontrent pas un endpoint employment_referral signé pour AGRICOLTE ; ne pas détourner le parrainage commercial ni appeler une API réelle sans contrat et cible isolée approuvés.
