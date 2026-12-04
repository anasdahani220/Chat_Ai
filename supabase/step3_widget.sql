-- Étape 3 : widget pour les sites de la boutique (à exécuter une fois dans Supabase > SQL Editor)

-- 1. Réglages du widget dans les paramètres de la boutique
alter table shop_settings add column if not exists widget_enabled boolean not null default true;
alter table shop_settings add column if not exists widget_allowed_domains text not null default '';

-- 2. Messages échangés avec les visiteurs du site (sans compte)
create table if not exists widget_messages (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  sources jsonb,
  page_url text,
  created_at timestamptz not null default now()
);
create index if not exists widget_messages_visitor_idx on widget_messages (visitor_id, created_at);

-- Accès uniquement par le serveur (clé secrète) : aucune politique pour les clients
alter table widget_messages enable row level security;
