-- Photo de profil (image réduite stockée en data URL) — à exécuter dans Supabase › SQL Editor
alter table profiles add column if not exists avatar_url text;
