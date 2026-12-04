-- Étape 4 (suite) : conversations WhatsApp (à exécuter une fois dans Supabase > SQL Editor)
create table if not exists whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  wa_message_id text unique,          -- identifiant Meta (évite de traiter deux fois le même message)
  phone text not null,                -- format 2126XXXXXXXX
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_messages_phone_idx on whatsapp_messages (phone, created_at desc);
alter table whatsapp_messages enable row level security;

alter table orders add column if not exists whatsapp_sent_at timestamptz;
alter table orders drop constraint if exists orders_source_check;
alter table orders add constraint orders_source_check check (source in ('chat', 'widget', 'admin', 'whatsapp'));
