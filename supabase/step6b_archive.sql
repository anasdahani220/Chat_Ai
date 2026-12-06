-- Étape 6 (suite) : archivage des commandes terminées (à exécuter une fois dans Supabase > SQL Editor)
alter table orders add column if not exists archived_at timestamptz;
create index if not exists orders_archived_idx on orders (archived_at);
