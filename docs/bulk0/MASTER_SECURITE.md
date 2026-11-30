# Sécurité — BULK 0
Date : 01/12/2026. Préparation uniquement. Les propositions ne valent ni autorisation ni qualification.

Règles de préparation : tenant/app/org/site/poste isolés, RBAC serveur, RLS deny-by-default, RPC et grants minimaux, Storage privé, aucune service_role client, sessions révocables et verrou local distinct, offline idempotent et conflits explicites, journal append-only, données synthétiques uniquement. Tests négatifs : autre app/org/site/rôle, ID deviné, accès direct RPC/Storage, token expiré/révoqué, rejeu, concurrence, restauration inter-tenant, fuite IA/PII. COTIZ KYC sous verrou et pas de custody; SECURITY aucune action matérielle réelle; WideMeet consentement. Statut : exigences de garde-fou documentées, pas d'audit SQL ni preuve d'exécution.
