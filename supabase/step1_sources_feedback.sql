-- Étape 1 : sources sous chaque réponse + feedback (à exécuter une fois dans Supabase > SQL Editor)

-- 1. Nouvelles colonnes sur les messages
alter table messages add column if not exists sources jsonb;
alter table messages add column if not exists feedback smallint check (feedback in (-1, 1));

-- 2. Autoriser un utilisateur à noter uniquement les messages de ses propres conversations
--    (utile si la sécurité RLS est activée sur la table messages)
drop policy if exists "users can rate their own messages" on messages;
create policy "users can rate their own messages" on messages
  for update
  using (exists (
    select 1 from chat_sessions s
    where s.id = messages.session_id and s.user_id = auth.uid()
  ));

-- 3. Vérification : la colonne id doit être de type uuid
select column_name, data_type from information_schema.columns
where table_name = 'messages' and column_name in ('id', 'sources', 'feedback');
