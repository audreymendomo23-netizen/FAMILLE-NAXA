# BOOTIK Web/PWA — passage à Cloudflare Workers

Pages reste actif à https://bootik-d7k.pages.dev/ avec la dernière version saine 06e5e087fe2fb5e773aa5da6de49020ed76936ac (déploiement 21294dbd-b3e1-41c7-92f2-aca5534816ec). Ne pas couper Pages : son origine porte le stockage PWA, les sessions et la file locale qui ne sont pas transférés vers un autre domaine.

Cible parallèle : Worker bootik, https://bootik.naxa-home.workers.dev/. Seule cette origine, en mode Vite workers, active le proxy BOOTIK de même origine. Supabase et l'application Android ne changent pas. Les fichiers de contrôle Pages ne sont pas exposés dans les ressources statiques du Worker.

Construction depuis la racine, avec la branche work/bootik-workers-release-20261216 :
- node --test apps/web/bootik/tests/same-origin-proxy.test.mjs
- npm install --workspace @famille/bootik-web --include-workspace-root=false --ignore-scripts --no-audit --no-fund
- npm run build --workspace @famille/bootik-web -- --mode workers
- npx --yes wrangler@4.173.1 deploy --config wrangler.bootik.jsonc

Vérifier la révision déployée dans Cloudflare, l'accueil BOOTIK, le manifeste, le service worker et /bootik-api/healthz. Vérifier la connexion avec une fixture autorisée avant de la déclarer validée sur le nouveau domaine. Le test de santé ne constitue ni une connexion utilisateur ni une transaction. Avant tout changement d'adresse pour les utilisateurs existants, synchroniser les opérations PWA en attente sur Pages. Ne pas rediriger automatiquement cette origine pendant la qualification.
