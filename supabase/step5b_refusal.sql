-- Personnalisation : message quand l'information est absente (à exécuter une fois dans Supabase > SQL Editor)
-- Vide = message par défaut. {whatsapp} et {horaires} sont remplacés automatiquement.
alter table shop_settings add column if not exists refusal_message text not null default '';
