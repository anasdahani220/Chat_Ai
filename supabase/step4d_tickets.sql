-- Étape 4 (suite) : bons de livraison / tickets Ozon Express (à exécuter une fois dans Supabase > SQL Editor)
alter table orders add column if not exists delivery_note_ref text not null default '';
