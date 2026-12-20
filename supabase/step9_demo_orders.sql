-- Étape 9 : commandes de démonstration (simulateur WhatsApp public) — à exécuter une fois dans Supabase > SQL Editor
alter table orders drop constraint if exists orders_source_check;
alter table orders add constraint orders_source_check check (source in ('chat', 'widget', 'admin', 'whatsapp', 'demo'));
