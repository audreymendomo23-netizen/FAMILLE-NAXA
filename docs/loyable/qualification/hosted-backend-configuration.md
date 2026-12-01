# LOYABLE — Configuration hébergée
Ne jamais publier les secrets. Les valeurs publiques client sont à récupérer dans le projet FAMILLE-NAXA, clé legacy anon (non service_role). Aucune modification des autres applications.

## Cloudflare Pages (Production)
- LOYABLE_AUTH_URL=https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth
- LOYABLE_PUBLIC_KEY=clé anon publique du projet
- VITE_LOYABLE_MARKETPLACE_URL=https://loyable-r0g.pages.dev
Puis redéployer et exécuter hosted-backend-smoke.mjs web.

## Android hébergé
LOYABLE_HOSTED_BUILD=true, LOYABLE_AUTH_URL et LOYABLE_PUBLIC_KEY identiques, LOYABLE_MARKETPLACE_URL=https://loyable-r0g.pages.dev. La livraison signée refuse désormais une configuration absente ou un JWT non anon/du mauvais projet. La compilation de test isolée reste inchangée.

## Initialisation
Les textes légaux complets et réellement approuvés ne sont pas fournis par les fixtures. Préparer 8 textes distincts (terms/privacy × fr/en/ff-CM/ar) version 2026-11-v1 ; approbation explicite avant insertion approuvée. Suivre bootstrap-first-operator.sql avec identité Auth dédiée et nouveau mot de passe privé. Ne pas simuler le consentement ou l'enrôlement TOTP.

## Services externes
Les transports existants Gmail, FCM et NAXA ne sont pas des preuves de livraison. Vérifier les secrets côté serveur uniquement, configurer le transport et tester un destinataire de test autorisé. Gmail requiert fournisseur de jeton et rendu PDF local Chromium ; l'adresse Zoho seule n'est pas un jeton Gmail. FCM requiert compte de service du projet loyable-5a66e et appareil enrôlé. Les callbacks et transports NAXA exigent endpoints et secrets HMAC concordants. Google Drive OAuth réel et Gemini restent des qualifications distinctes. Aucun cron, aucun envoi réel ni activation IA ajouté dans ce bulk.
