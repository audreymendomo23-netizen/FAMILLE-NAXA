-- Isolated native contract fixture based on hosted LOYABLE table shape (03/12).
-- Not a product migration, and not a replacement for the complete native app.
begin;
create table public.ly_auth_orgs(id uuid primary key,name text not null,active boolean not null default true);
create table public.ly_auth_accounts(
 id uuid primary key,auth_user_id uuid not null unique references auth.users(id),login_id text not null unique check(login_id ~ '^LY-[A-Z0-9]{4,12}$'),
 auth_alias text not null unique,org_id uuid not null references public.ly_auth_orgs(id),display_name text not null,
 role_code text not null check(role_code in ('owner','manager','concierge','associate','tenant','publisher','support')),
 active boolean not null default true,password_change_required boolean not null default true,
 locale text not null default 'fr' check(locale in ('fr','en','ff-CM','ar')),
 accepted_legal_documents text[] not null default '{}',reset_pending boolean not null default false,
 discovery_completed boolean not null default false,tour_completed boolean not null default false,unique(id,org_id)
);
alter table public.ly_auth_orgs enable row level security;
alter table public.ly_auth_accounts enable row level security;
revoke all on public.ly_auth_orgs,public.ly_auth_accounts from public,anon,authenticated;
grant select,insert,update,delete on public.ly_auth_orgs,public.ly_auth_accounts to service_role;
commit;
