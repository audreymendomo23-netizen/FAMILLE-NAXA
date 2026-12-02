# LOYABLE — Configuration hébergée
Ne jamais publier les secrets. Les valeurs publiques client sont à récupérer dans le projet FAMILLE-NAXA, clé legacy anon (non service_role). Aucune modification des autres applications.

## Cloudflare Pages (Production)
- LOYABLE_AUTH_URL=https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth
- LOYABLE_PUBLIC_KEY=clé anon publique du projet
- VITE_LOYABLE_MARKETPLACE_URL=https://loyable-r0g.pages.dev
Puis redéployer et exécuter hosted-backend-smoke.mjs web.

## Android hébergé
LOYABLE_HOSTED_BUILD=true, LOYABLE_AUTH_URL et LOYABLE_PUBLIC_KEY identiques, LOYABLE_MARKETPLACE_URL=https://loyable.naxa.cm/marketplace pour livraison permanente ; preview https://loyable-r0g.pages.dev/marketplace seulement pour build hébergé sans signature permanente. La livraison signée refuse désormais une configuration absente ou un JWT non anon/du mauvais projet. La compilation de test isolée reste inchangée.

## Initialisation
Les 8 textes distincts version 2026-11-v1 sont déjà rédigés et validés rédactionnellement par le porteur. Publication en veille sur décision du porteur ; ne pas réécrire ni activer avant portes de publication. Suivre bootstrap-first-operator.sql avec identité Auth dédiée et nouveau mot de passe privé. Ne pas simuler le consentement ou l'enrôlement TOTP.

## Services externes
Les transports existants Gmail, FCM et NAXA ne sont pas des preuves de livraison. Vérifier les secrets côté serveur uniquement, configurer le transport et tester un destinataire de test autorisé. Gmail requiert fournisseur de jeton et rendu PDF local Chromium ; l'adresse Zoho seule n'est pas un jeton Gmail. FCM requiert compte de service du projet loyable-5a66e et appareil enrôlé. Les callbacks et transports NAXA exigent endpoints et secrets HMAC concordants. Google Drive OAuth réel et Gemini restent des qualifications distinctes. Aucun cron, aucun envoi réel ni activation IA ajouté dans ce bulk.


## Finalisation production — 02/12/2026 (plateforme, type, valeur)
### Cloudflare Pages → LOYABLE → Settings → Production
Conserver branche work/loyable-capitalisation-20261129, root apps/web/loyable, dist, build existant qualifié ; NODE_VERSION texte 22, SKIP_DEPENDENCY_INSTALL texte true. Runtime date 2026-12-01 (si proposée), nodejs_compat, Fail closed. Le relais v4 n'exige pas fetch_redirect_error ; pour l'enregistrement GET le code conserve cache:no-store, donc date >= 2024-11-11. Les valeurs LOYABLE_AUTH_URL et LOYABLE_PUBLIC_KEY publiques déjà communiquées sont inchangées.
- LOYABLE_MARKET_AI_GATEWAY_SECRET : Secret, nouvelle valeur aléatoire 32 octets hex, identique Supabase, rotation déjà déclarée effectuée et passage Gateway Pages qualifié ; ne pas renouveler sans incident. Ne jamais la coller dans le chat.
- LOYABLE_MARKET_AI_TURNSTILE_SECRET : Secret, valeur privée de widget Cloudflare Turnstile autorisant loyable-r0g.pages.dev (acquis), ajouter/vérifier loyable.naxa.cm pour le domaine canonique ; VITE_LOYABLE_MARKET_AI_TURNSTILE_SITE_KEY : texte, site key du même widget. Aucune clé fictive.
### Supabase → projet FAMILLE-NAXA → Edge Functions → Secrets
- LOYABLE_MARKET_AI_GATEWAY_SECRET : même nouvelle valeur que Cloudflare.
- LOYABLE_GEMINI_API_KEY : clé existante Google AI Studio ; ne pas renouveler sans motif. LOYABLE_GEMINI_ENABLED=true et LOYABLE_GEMINI_MODEL=gemini-3.5-flash-lite déclarés configurés ; Edge v11 ACTIVE et scénario Marketplace confirmé par porteur. Ne pas désactiver ou changer le modèle sans motif ; qualification canonique distincte.
- LOYABLE_RECORDING_BUCKET : loyable-recordings. LOYABLE_MEDIAMTX_PUBLIC_URL, LOYABLE_MEDIAMTX_AUTH_SECRET, LOYABLE_TURN_URLS, LOYABLE_TURN_SHARED_SECRET : services réels existants uniquement, ne pas inventer de valeur ou créer fournisseur payant.
- LOYABLE_NAXA_SUPPORT_CALLBACK_SECRET et LOYABLE_NAXA_SERVICES_CALLBACK_SECRET : secrets concordants des systèmes correspondants ; ne pas substituer au Gateway Secret.
### GitHub → FAMILLE-NAXA → Settings → Environments → loyable-signing
Secrets LOYABLE_SIGNING_KEYSTORE_B64 (PKCS12 existant encodé localement), LOYABLE_SIGNING_STORE_PASSWORD, LOYABLE_SIGNING_KEY_ALIAS (loyable), LOYABLE_SIGNING_KEY_PASSWORD, LOYABLE_PUBLIC_KEY (anon existante) ; variables LOYABLE_SIGNING_SHA1=B9:A6:13:99:39:A3:0B:A8:08:A0:09:8F:E7:BA:63:66:E2:EA:DE:44, LOYABLE_AUTH_URL=https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth, le workflow fixe LOYABLE_MARKETPLACE_URL=https://loyable.naxa.cm/marketplace (aucune variable Marketplace ancienne à recopier). Ne pas transmettre PKCS12/mots de passe au chat. Workflow manuel absent de main : qualification locale ou intégration approuvée, pas de fusion forcée. Firebase et OAuth clients existants conservés (voir LOYABLE_SIGNATURE_ANDROID.md).
### Porte de qualification authentifiée
0 opérateur, 0 compte et 0 texte légal approuvé constatés. Obtenir 8 textes approuvés (CGU et confidentialité FR/EN/Fulfulde/AR version 2026-11-v1) et identité de l'opérateur désigné, puis bootstrap prévu sans simuler consentement. Drive/Storage/FCM/mail/NAXA réels après accès et configuration, aucun cron ni envoi externe ajouté.

> Reprise 02/12 : juridique en veille, ne pas bootstrapper. La valeur VITE_LOYABLE_MARKETPLACE_URL Web historique est conservée dans ce guide à titre de configuration antérieure ; ne pas la confondre avec LOYABLE_MARKETPLACE_URL Android et ne pas changer la configuration Cloudflare sans vérifier le consommateur Web. Référence de preuve serveur : pg_net 125 (assetlinks), 127–130 (cf-relay-v4). Signature réelle à qualifier avec le script local.
