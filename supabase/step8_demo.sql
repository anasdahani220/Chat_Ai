-- Étape 8 : limites du mode démo (à exécuter une fois dans Supabase > SQL Editor)
create table if not exists demo_usage (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists demo_usage_visitor_idx on demo_usage (visitor_id);
create index if not exists demo_usage_ip_idx on demo_usage (ip_hash, created_at);
create index if not exists demo_usage_day_idx on demo_usage (created_at);
-- Accès uniquement par le serveur (clé secrète)
alter table demo_usage enable row level security;
