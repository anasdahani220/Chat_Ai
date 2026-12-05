-- Étape 4 (suite) : expédition Ozon Express (à exécuter une fois dans Supabase > SQL Editor)
alter table orders add column if not exists carrier_city_id int;
alter table orders add column if not exists shipped_at timestamptz;
