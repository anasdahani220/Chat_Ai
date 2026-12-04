-- Étape 4 : commandes (suivi, création dans le chat, confirmation COD). À exécuter une fois dans Supabase > SQL Editor.
create sequence if not exists order_number_seq start 10001;

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('NV-CMD-' || nextval('order_number_seq')),
  customer_name text not null,
  phone text not null,                 -- format 2126XXXXXXXX
  city text not null,
  address text not null,
  items jsonb not null default '[]',   -- [{ref, name, qty, price, color, size}]
  subtotal numeric(10, 2) not null,
  shipping numeric(10, 2) not null,
  total numeric(10, 2) not null,
  status text not null default 'en_attente'
    check (status in ('en_attente', 'confirmee', 'expediee', 'livree', 'annulee', 'retournee')),
  tracking_number text not null default '',
  source text not null default 'chat' check (source in ('chat', 'widget', 'admin')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_phone_idx on orders (phone);

-- Accès uniquement côté serveur (clé secrète) : RLS activé sans politique
alter table orders enable row level security;

-- Commandes de démonstration
insert into orders (customer_name, phone, city, address, items, subtotal, shipping, total, status, tracking_number, created_at) values
  ('Salma Benali', '212612345678', 'Casablanca', 'Bd Zerktouni, Maarif',
   '[{"ref":"NV-101","name":"Sac à main en cuir synthétique","qty":1,"price":249,"color":"Noir","size":""}]', 249, 20, 269, 'expediee', 'OZ-58213947', now() - interval '2 days'),
  ('Youssef Amrani', '212698765432', 'Agadir', 'Hay Dakhla, rue 12',
   '[{"ref":"NV-201","name":"Mocassins en daim","qty":1,"price":299,"color":"Camel","size":"39"},{"ref":"NV-301","name":"Montre bracelet métal","qty":1,"price":199,"color":"","size":""}]', 498, 0, 498, 'livree', 'OZ-58199012', now() - interval '6 days'),
  ('Salma Benali', '212612345678', 'Casablanca', 'Bd Zerktouni, Maarif',
   '[{"ref":"NV-103","name":"Pochette brodée","qty":2,"price":179,"color":"Beige","size":""}]', 358, 20, 378, 'en_attente', '', now() - interval '3 hours')
on conflict do nothing;
