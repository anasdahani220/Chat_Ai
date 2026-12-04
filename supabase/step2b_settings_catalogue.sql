-- Étape 2 (suite) : personnalisation de la boutique + catalogue (à exécuter une fois dans Supabase > SQL Editor)

-- 1. Paramètres de la boutique (une seule ligne)
create table if not exists shop_settings (
  id int primary key default 1 check (id = 1),
  shop_name text not null default 'Nova Store',
  welcome_message text not null default 'Comment puis-je vous aider ?',
  whatsapp text not null default '',
  opening_hours text not null default 'du lundi au samedi, de 9h à 19h',
  extra_instructions text not null default '',
  updated_at timestamptz not null default now()
);
insert into shop_settings (id) values (1) on conflict (id) do nothing;

alter table shop_settings enable row level security;
drop policy if exists "settings readable by signed-in users" on shop_settings;
create policy "settings readable by signed-in users" on shop_settings
  for select to authenticated using (true);

-- 2. Catalogue des produits
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  name text not null,
  price numeric(10, 2) not null,
  colors text not null default '',
  sizes text not null default '',
  description text not null default '',
  in_stock boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table products enable row level security;
drop policy if exists "products readable by signed-in users" on products;
create policy "products readable by signed-in users" on products
  for select to authenticated using (true);

-- 3. Catalogue de départ (repris de la FAQ Nova Store)
insert into products (ref, name, price, colors, sizes) values
  ('NV-101', 'Sac à main en cuir synthétique', 249, 'Noir, beige, marron', ''),
  ('NV-102', 'Pochette de soirée brodée', 179, 'Doré, argenté, noir', ''),
  ('NV-103', 'Sac à dos femme', 219, 'Noir, rose, gris', ''),
  ('NV-201', 'Mocassins en daim', 299, 'Beige, noir', '36 à 41'),
  ('NV-202', 'Babouches brodées traditionnelles', 159, 'Blanc, doré, bordeaux', '36 à 41'),
  ('NV-203', 'Baskets légères', 279, 'Blanc, noir', '36 à 42'),
  ('NV-301', 'Montre femme bracelet métal', 199, 'Doré, argenté', ''),
  ('NV-302', 'Parure de bijoux (collier + boucles)', 129, 'Doré', ''),
  ('NV-401', 'Lunch box bento 3 étages', 149, 'Rose, vert, gris', ''),
  ('NV-402', 'Set de 3 boîtes de rangement', 189, 'Blanc', ''),
  ('NV-501', 'Pack beauté (gel douche, parfum, gommage)', 149, 'Senteur rose', ''),
  ('NV-601', 'Set sac à main + mocassins assortis', 449, 'Beige, noir', '')
on conflict (ref) do nothing;
