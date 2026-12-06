-- Étape 6 : transporteurs (Ozon Express, Sendit, Ameex…). À exécuter une fois dans Supabase > SQL Editor.
create table if not exists carrier_accounts (
  carrier text primary key,                    -- 'ozon', 'sendit', …
  enabled boolean not null default true,
  is_default boolean not null default false,
  credentials text not null default '',        -- identifiants chiffrés (AES-256-GCM) côté serveur
  updated_at timestamptz not null default now()
);
-- Accès uniquement côté serveur (clé secrète) : RLS activé sans politique
alter table carrier_accounts enable row level security;

-- Transporteur utilisé pour chaque colis
alter table orders add column if not exists carrier text not null default '';
update orders set carrier = 'ozon' where carrier = '' and tracking_number <> '' and carrier_city_id is not null;
